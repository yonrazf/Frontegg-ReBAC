import type { Folder } from "../../api";

export type FolderTreeNode = { folder: Folder; children: FolderTreeNode[] };

export function buildFolderTree(folders: Folder[]): FolderTreeNode[] {
  const byParent = new Map<string | undefined, Folder[]>();
  for (const folder of folders) {
    const key = folder.parentFolderId;
    const list = byParent.get(key) ?? [];
    list.push(folder);
    byParent.set(key, list);
  }
  const visit = (parentId: string | undefined): FolderTreeNode[] =>
    (byParent.get(parentId) ?? []).map((folder) => ({
      folder,
      children: visit(folder.id),
    }));
  return visit(undefined);
}

export function folderCanWrite(folder: Folder): boolean {
  return folder.permissions?.write_folder ?? false;
}

export function ancestorFolderIds(
  folderId: string,
  folders: Folder[],
): string[] {
  const ids: string[] = [];
  let current = folders.find((f) => f.id === folderId);
  while (current?.parentFolderId) {
    ids.push(current.parentFolderId);
    current = folders.find((f) => f.id === current!.parentFolderId);
  }
  return ids;
}

export function isDescendantFolder(
  folderId: string,
  ancestorId: string,
  folders: Folder[],
): boolean {
  let current = folders.find((f) => f.id === folderId);
  while (current?.parentFolderId) {
    if (current.parentFolderId === ancestorId) return true;
    current = folders.find((f) => f.id === current!.parentFolderId);
  }
  return false;
}

export function expandFolderInSet(
  folderId: string,
  folders: Folder[],
  expanded: Set<string>,
): Set<string> {
  const next = new Set(expanded);
  next.add(folderId);
  for (const id of ancestorFolderIds(folderId, folders)) {
    next.add(id);
  }
  return next;
}

export function toggleFolderInSet(
  folderId: string,
  folders: Folder[],
  expanded: Set<string>,
): Set<string> {
  const next = new Set(expanded);
  if (next.has(folderId)) {
    next.delete(folderId);
    for (const f of folders) {
      if (isDescendantFolder(f.id, folderId, folders)) {
        next.delete(f.id);
      }
    }
  } else {
    return expandFolderInSet(folderId, folders, next);
  }
  return next;
}
