import { config } from "./config";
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

function isBenignAssignError(status: number, body: string): boolean {
  const lower = body.toLowerCase();
  return (
    lower.includes("already exist") ||
    lower.includes("already assigned") ||
    lower.includes("duplicate")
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
    throwFronteggApiError(res, text, "Assign relations failed");
  }
  cacheRelations(assignments);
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
    throwFronteggApiError(res, text, "Unassign relations failed");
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
      const traceId = getFronteggTraceId(res);
      console.warn(
        `Unassign relations warning (${res.status})${traceId ? ` frontegg-trace-id=${traceId}` : ""}: ${text}`,
      );
    }
    return;
  }
  evictRelations(assignments);
}

function folderParentClearList(
  documentId: string,
  knownOldFolderId: string | null,
  newFolderId: string | null,
): RelationAssignment[] {
  const toClear = new Map<string, RelationAssignment>();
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
  return [...toClear.values()];
}

/** Unassign old/target folder parents, then assign the new folder (no retry). */
export async function syncDocumentFolderParent(
  documentId: string,
  newFolderId: string | null,
  knownOldFolderId: string | null,
): Promise<void> {
  const toClear = folderParentClearList(
    documentId,
    knownOldFolderId,
    newFolderId,
  );
  if (toClear.length) {
    await unassignRelationsSafe(toClear);
  }
  if (!newFolderId) return;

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
