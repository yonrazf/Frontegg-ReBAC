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

export async function assignRelations(
  assignments: RelationAssignment[],
): Promise<void> {
  const res = await entitlementsFetch("/resources/relations/v1/assign", {
    method: "POST",
    body: JSON.stringify({ assignments }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Assign relations failed (${res.status}): ${text}`);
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
    throw new Error(`Unassign relations failed (${res.status}): ${text}`);
  }
  evictRelations(assignments);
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
