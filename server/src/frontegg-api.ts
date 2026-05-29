import { config } from "./config";
import { cacheRelations, evictRelations } from "./relation-cache";
import { EntityTypeKey, RelationKey } from "./types";

export type RelationAssignment = {
  subjectEntityTypeKey: EntityTypeKey;
  subjectKey: string;
  relationKey: RelationKey;
  targetEntityTypeKey: EntityTypeKey;
  targetKey: string;
  activeFrom?: string;
  activeUntil?: string;
};

function assignmentKey(a: RelationAssignment): string {
  return `${a.subjectEntityTypeKey}:${a.subjectKey}:${a.relationKey}:${a.targetEntityTypeKey}:${a.targetKey}`;
}

let cachedVendorToken: { token: string; expiresAt: number } | null = null;

export class FronteggApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly fronteggTraceId?: string;

  constructor(
    message: string,
    status: number,
    body: string,
    fronteggTraceId?: string,
  ) {
    super(message);
    this.name = "FronteggApiError";
    this.status = status;
    this.body = body;
    this.fronteggTraceId = fronteggTraceId;
  }
}

export function getFronteggTraceId(res: Response): string | undefined {
  return (
    res.headers.get("frontegg-trace-id") ??
    res.headers.get("x-frontegg-trace-id") ??
    undefined
  );
}

/** JSON body for Express error responses (includes fronteggTraceId when present). */
export function fronteggErrorResponse(
  err: unknown,
  fallbackMessage: string,
): { status: number; body: { message: string; fronteggTraceId?: string } } {
  if (err instanceof FronteggApiError) {
    const status =
      err.status >= 400 && err.status < 600 ? err.status : 502;
    return {
      status,
      body: {
        message: err.message,
        ...(err.fronteggTraceId
          ? { fronteggTraceId: err.fronteggTraceId }
          : {}),
      },
    };
  }
  return {
    status: 500,
    body: {
      message: err instanceof Error ? err.message : fallbackMessage,
    },
  };
}

function throwFronteggApiError(
  res: Response,
  body: string,
  label: string,
): never {
  const fronteggTraceId = getFronteggTraceId(res);
  throw new FronteggApiError(
    `${label} (${res.status}): ${body}`,
    res.status,
    body,
    fronteggTraceId,
  );
}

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
    throwFronteggApiError(res, text, "Frontegg vendor token failed");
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

function isFolderParentAssignment(a: RelationAssignment): boolean {
  return (
    a.subjectEntityTypeKey === EntityTypeKey.FOLDER &&
    a.targetEntityTypeKey === EntityTypeKey.DOCUMENT &&
    a.relationKey === RelationKey.PARENT
  );
}

/** Frontegg often returns ER-00001 when MySQL hits uq_vendor_subject_relation_target. */
function isMaskedDuplicateOnFolderParent(
  status: number,
  body: string,
  assignments: RelationAssignment[],
): boolean {
  if (assignments.length !== 1 || !isFolderParentAssignment(assignments[0])) {
    return false;
  }
  const lower = body.toLowerCase();
  return lower.includes("er-00001") || status === 409;
}

function isBenignAssignError(
  status: number,
  body: string,
  assignments: RelationAssignment[],
): boolean {
  const lower = body.toLowerCase();
  if (
    lower.includes("already exist") ||
    lower.includes("already assigned") ||
    lower.includes("duplicate entry") ||
    lower.includes("uq_vendor_subject_relation_target") ||
    lower.includes("relation_assignments.uq_")
  ) {
    return true;
  }
  try {
    const flat = JSON.stringify(JSON.parse(body)).toLowerCase();
    if (
      flat.includes("duplicate") ||
      flat.includes("uq_vendor_subject_relation_target")
    ) {
      return true;
    }
  } catch {
    /* non-JSON body */
  }
  return isMaskedDuplicateOnFolderParent(status, body, assignments);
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
    if (isBenignAssignError(res.status, text, assignments)) {
      const traceId = getFronteggTraceId(res);
      console.info(
        `Assign relations: already present (idempotent)${traceId ? ` frontegg-trace-id=${traceId}` : ""}`,
      );
      cacheRelations(assignments);
      return;
    }
    throwFronteggApiError(res, text, "Assign relations failed");
  }
  cacheRelations(assignments);
}

/** POST /resources/relations/v1/unassign — deletes rows from relation_assignments (204 = success). */
export async function deleteRelationAssignments(
  assignments: RelationAssignment[],
): Promise<void> {
  if (!assignments.length) return;

  const res = await entitlementsFetch("/resources/relations/v1/unassign", {
    method: "POST",
    body: JSON.stringify({ assignments }),
  });
  const text = await res.text();

  if (res.ok || res.status === 204 || res.status === 201) {
    evictRelations(assignments);
    return;
  }
  if (isBenignUnassignError(res.status, text)) {
    evictRelations(assignments);
    return;
  }
  throwFronteggApiError(res, text, "Delete relation assignments failed");
}

function hasFolderParentTo(
  assignments: RelationAssignment[],
  folderId: string,
): boolean {
  return assignments.some(
    (a) =>
      isFolderParentAssignment(a) &&
      a.subjectKey === folderId,
  );
}

/** @deprecated Use deleteRelationAssignments */
export async function unassignRelations(
  assignments: RelationAssignment[],
): Promise<void> {
  return deleteRelationAssignments(assignments);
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
      throwFronteggApiError(res, text, "List relation assignments failed");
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

/** Fallback tuple when list misses a stale parent (do not include the target folder). */
function folderParentClearList(
  documentId: string,
  knownOldFolderId: string | null,
): RelationAssignment[] {
  if (!knownOldFolderId) return [];
  return [folderDocumentAssignment(knownOldFolderId, documentId)];
}

/** Delete stale folder→document parents, then assign the new folder if needed. */
export async function syncDocumentFolderParent(
  documentId: string,
  newFolderId: string | null,
  knownOldFolderId: string | null,
): Promise<void> {
  const existing = await listFolderParentAssignmentsForDocument(documentId);

  const toDelete = new Map<string, RelationAssignment>();
  for (const a of folderParentClearList(documentId, knownOldFolderId)) {
    toDelete.set(assignmentKey(a), a);
  }
  for (const a of existing) {
    if (newFolderId && a.subjectKey === newFolderId) continue;
    toDelete.set(assignmentKey(a), a);
  }

  if (toDelete.size) {
    const assignments = [...toDelete.values()];
    console.log(
      `Unassigning ${assignments.length} folder→document parent relation(s) for ${documentId}`,
      assignments.map((a) => a.subjectKey).join(", "),
    );
    await deleteRelationAssignments(assignments);

    const remaining = await listFolderParentAssignmentsForDocument(documentId);
    const failed = assignments.filter((a) =>
      remaining.some((r) => assignmentKey(r) === assignmentKey(a)),
    );
    if (failed.length) {
      console.warn(
        `Frontegg unassign did not remove ${failed.length} relation(s) for ${documentId} (assign may be skipped or idempotent):`,
        failed.map((a) => a.subjectKey).join(", "),
      );
    }
  }

  if (!newFolderId) return;

  const afterClear = await listFolderParentAssignmentsForDocument(documentId);
  if (hasFolderParentTo(afterClear, newFolderId)) {
    console.info(
      `Folder parent ${newFolderId}→${documentId} already exists in Frontegg; skipping assign`,
    );
    cacheRelations([folderDocumentAssignment(newFolderId, documentId)]);
    return;
  }

  await assignRelations([
    folderDocumentAssignment(newFolderId, documentId),
  ]);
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
