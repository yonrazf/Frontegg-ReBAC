import { config } from "./config";
import { listAllFolders } from "./folders";
import { cacheRelations, evictRelations } from "./relation-cache";
import { EntityTypeKey, RelationKey } from "./types";

type RelationAssignment = {
  subjectEntityTypeKey: EntityTypeKey;
  subjectKey: string;
  relationKey: RelationKey;
  targetEntityTypeKey: EntityTypeKey;
  targetKey: string;
};

let cachedVendorToken: { token: string; expiresAt: number } | null = null;

export async function getVendorToken(): Promise<string> {
  if (cachedVendorToken && cachedVendorToken.expiresAt > Date.now() + 60_000) {
    return cachedVendorToken.token;
  }

  const res = await fetch(`http://api.frontegg.com/auth/vendor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId: config.fronteggClientId,
      secret: config.fronteggClientSecret,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Frontegg vendor token failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { token: string; expiresIn?: number };
  cachedVendorToken = {
    token: data.token,
    expiresAt: Date.now() + (data.expiresIn ?? 3600) * 1000,
  };
  return data.token;
}

export async function entitlementsFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const token = await getVendorToken();
  const base = config.entitlementsApiBase.replace(/\/$/, "");
  return fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
}

function isBenignUnassignError(status: number, body: string): boolean {
  if (status === 404) return true;
  const lower = body.toLowerCase();
  return (
    lower.includes("not found") ||
    lower.includes("does not exist") ||
    lower.includes("no relation")
  );
}

function isBenignAssignError(status: number, body: string): boolean {
  const lower = body.toLowerCase();
  return (
    lower.includes("already exist") ||
    lower.includes("already assigned") ||
    lower.includes("duplicate")
  );
}

function sameAssignment(a: RelationAssignment, b: RelationAssignment): boolean {
  return (
    a.subjectEntityTypeKey === b.subjectEntityTypeKey &&
    a.subjectKey === b.subjectKey &&
    a.relationKey === b.relationKey &&
    a.targetEntityTypeKey === b.targetEntityTypeKey &&
    a.targetKey === b.targetKey
  );
}

export async function assignRelations(
  assignments: RelationAssignment[],
): Promise<void> {
  const res = await entitlementsFetch("/resources/relations/v1/assign", {
    method: "POST",
    body: JSON.stringify({ assignments }),
  });
  if (!res.ok) {
    const text = await res.text();
    if (isBenignAssignError(res.status, text)) {
      cacheRelations(assignments);
      return;
    }
    throw new Error(`Assign relations failed (${res.status}): ${text}`);
  }
  cacheRelations(assignments);
}

export async function assignRelationsWithRetry(
  assignments: RelationAssignment[],
  maxAttempts = 3,
): Promise<void> {
  let lastError: Error | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await assignRelations(assignments);
      return;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const retryable =
        lastError.message.includes("ER-00001") ||
        lastError.message.includes("(500)");
      if (!retryable || attempt === maxAttempts) throw lastError;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
}

export async function unassignRelations(
  assignments: RelationAssignment[],
): Promise<void> {
  const res = await entitlementsFetch("/resources/relations/v1/unassign", {
    method: "POST",
    body: JSON.stringify({ assignments }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Unassign relations failed (${res.status}): ${text}`);
  }
  evictRelations(assignments);
}

/** Unassign when missing tuples are OK (e.g. clearing before re-assign on move). */
export async function unassignRelationsSafe(
  assignments: RelationAssignment[],
): Promise<void> {
  if (!assignments.length) return;
  const res = await entitlementsFetch("/resources/relations/v1/unassign", {
    method: "POST",
    body: JSON.stringify({ assignments }),
  });
  if (!res.ok) {
    const text = await res.text();
    if (!isBenignUnassignError(res.status, text)) {
      console.warn(`Unassign relations warning (${res.status}): ${text}`);
    }
    return;
  }
  evictRelations(assignments);
}

export async function listFolderParentAssignmentsForDocument(
  documentId: string,
): Promise<RelationAssignment[]> {
  const matches: RelationAssignment[] = [];
  let offset = 0;
  const limit = 100;

  for (let page = 0; page < 20; page++) {
    const res = await entitlementsFetch(
      `/resources/relations/v1/assignments?limit=${limit}&offset=${offset}`,
    );
    if (!res.ok) {
      const text = await res.text();
      console.warn(`List assignments failed (${res.status}): ${text}`);
      break;
    }
    const data = (await res.json()) as {
      items?: RelationAssignment[];
      hasNext?: boolean;
    };
    for (const a of data.items ?? []) {
      if (
        a.targetEntityTypeKey === EntityTypeKey.DOCUMENT &&
        a.targetKey === documentId &&
        a.relationKey === RelationKey.PARENT &&
        a.subjectEntityTypeKey === EntityTypeKey.FOLDER
      ) {
        matches.push(a);
      }
    }
    if (!data.hasNext) break;
    offset += limit;
  }

  return matches;
}

function folderParentKeys(assignments: RelationAssignment[]): Set<string> {
  return new Set(
    assignments.map((a) => `${a.subjectKey}:${a.targetKey}`),
  );
}

/** Clear folder→document parent links, then assign the new folder if any. */
export async function syncDocumentFolderParent(
  documentId: string,
  newFolderId: string | null,
  knownOldFolderId: string | null,
): Promise<void> {
  const toClear = new Map<string, RelationAssignment>();

  for (const a of await listFolderParentAssignmentsForDocument(documentId)) {
    toClear.set(`${a.subjectKey}:${a.targetKey}`, a);
  }
  for (const folder of listAllFolders()) {
    toClear.set(
      `${folder.id}:${documentId}`,
      folderDocumentAssignment(folder.id, documentId),
    );
  }
  if (knownOldFolderId) {
    toClear.set(
      `${knownOldFolderId}:${documentId}`,
      folderDocumentAssignment(knownOldFolderId, documentId),
    );
  }
  if (newFolderId) {
    toClear.set(
      `${newFolderId}:${documentId}`,
      folderDocumentAssignment(newFolderId, documentId),
    );
  }

  if (toClear.size) {
    await unassignRelationsSafe([...toClear.values()]);
  }
  if (!newFolderId) return;

  const desired = folderDocumentAssignment(newFolderId, documentId);
  try {
    await assignRelationsWithRetry([desired]);
    return;
  } catch (err) {
    const existing = await listFolderParentAssignmentsForDocument(documentId);
    const keys = folderParentKeys(existing);
    if (keys.size === 1 && keys.has(`${newFolderId}:${documentId}`)) {
      cacheRelations([desired]);
      return;
    }
    if (existing.some((a) => sameAssignment(a, desired))) {
      cacheRelations([desired]);
      return;
    }
    throw err;
  }
}

export function userWriterAssignment(
  userId: string,
  documentId: string,
): RelationAssignment {
  return {
    subjectEntityTypeKey: EntityTypeKey.USER,
    subjectKey: userId,
    relationKey: RelationKey.WRITER,
    targetEntityTypeKey: EntityTypeKey.DOCUMENT,
    targetKey: documentId,
  };
}

export function userReaderAssignment(
  userId: string,
  documentId: string,
): RelationAssignment {
  return {
    subjectEntityTypeKey: EntityTypeKey.USER,
    subjectKey: userId,
    relationKey: RelationKey.READER,
    targetEntityTypeKey: EntityTypeKey.DOCUMENT,
    targetKey: documentId,
  };
}

export function folderReaderAssignment(
  userId: string,
  folderId: string,
): RelationAssignment {
  return {
    subjectEntityTypeKey: EntityTypeKey.USER,
    subjectKey: userId,
    relationKey: RelationKey.READER,
    targetEntityTypeKey: EntityTypeKey.FOLDER,
    targetKey: folderId,
  };
}

export function folderWriterAssignment(
  userId: string,
  folderId: string,
): RelationAssignment {
  return {
    subjectEntityTypeKey: EntityTypeKey.USER,
    subjectKey: userId,
    relationKey: RelationKey.WRITER,
    targetEntityTypeKey: EntityTypeKey.FOLDER,
    targetKey: folderId,
  };
}

export function folderDocumentAssignment(
  folderId: string,
  documentId: string,
): RelationAssignment {
  return {
    subjectEntityTypeKey: EntityTypeKey.FOLDER,
    subjectKey: folderId,
    relationKey: RelationKey.PARENT,
    targetEntityTypeKey: EntityTypeKey.DOCUMENT,
    targetKey: documentId,
  };
}

export function folderParentAssignment(
  parentFolderId: string,
  childFolderId: string,
): RelationAssignment {
  return {
    subjectEntityTypeKey: EntityTypeKey.FOLDER,
    subjectKey: parentFolderId,
    relationKey: RelationKey.PARENT,
    targetEntityTypeKey: EntityTypeKey.FOLDER,
    targetKey: childFolderId,
  };
}
