import { randomUUID } from "crypto";
import { listReadableDocumentIdsByFolderId } from "./entitlements";
import { getDocument } from "./documents";
import { DocRecord } from "./documents";

interface FolderRecord {
  id: string;
  title: string;
  parentFolderId?: string;
  ownerId: string;
  updatedAt: string;
}

const folders = new Map<string, FolderRecord>();

export function getFolder(id: string): FolderRecord | undefined {
  return folders.get(id);
}

export function listAllFolders(): FolderRecord[] {
  return [...folders.values()].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function createFolder(
  ownerId: string,
  title: string,
  parentFolderId?: string,
): FolderRecord {
  const id = `folder_${randomUUID().slice(0, 8)}`;
  const folder: FolderRecord = {
    id,
    title,
    parentFolderId,
    ownerId,
    updatedAt: new Date().toISOString(),
  };
  console.log("create folder", id, title, parentFolderId);
  folders.set(id, folder);
  return folder;
}

export function updateFolder(
  id: string,
  patch: { title?: string },
): FolderRecord | undefined {
  const folder = folders.get(id);
  if (!folder) {
    return undefined;
  }
  if (patch.title !== undefined) folder.title = patch.title;
  folder.updatedAt = new Date().toISOString();
  return folder;
}

export async function getFolderDocumentIds(id: string): Promise<string[]> {
  let documentIds = await listReadableDocumentIdsByFolderId(id);
  return documentIds;
}
