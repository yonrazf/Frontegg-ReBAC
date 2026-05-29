import { ContextHolder } from "@frontegg/rest-api";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

function authHeaders(): HeadersInit {
  const token = ContextHolder.for("entitlements").getAccessToken();
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...init?.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const payload = data as { message?: string; fronteggTraceId?: string };
    const base =
      payload.message ?? `Request failed (${res.status})`;
    throw new Error(
      payload.fronteggTraceId
        ? `${base} (frontegg-trace-id: ${payload.fronteggTraceId})`
        : base,
    );
  }
  return data as T;
}

export type Document = {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  folderId?: string;
  updatedAt: string;
};

export type DocumentPermissions = { read_doc: boolean; write_doc: boolean };

export async function listDocuments(): Promise<Document[]> {
  const data = await apiFetch<{ documents: Document[] }>("/api/documents");
  return data.documents;
}

export async function getDocument(id: string): Promise<{
  document: Document;
  permissions: DocumentPermissions;
}> {
  return apiFetch(`/api/documents/${id}`);
}

export async function createDocument(
  title: string,
  folderId?: string,
): Promise<{
  document: Document;
  permissions: DocumentPermissions;
}> {
  return apiFetch("/api/documents", {
    method: "POST",
    body: JSON.stringify({ title, folderId }),
  });
}

export async function saveDocument(
  id: string,
  patch: { title?: string; content?: string },
): Promise<{ document: Document; permissions: DocumentPermissions }> {
  return apiFetch(`/api/documents/${id}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export async function shareDocument(
  id: string,
  userId: string,
  role: "reader" | "writer",
): Promise<void> {
  await apiFetch(`/api/documents/${id}/share`, {
    method: "POST",
    body: JSON.stringify({ userId, role }),
  });
}

export type FolderPermissions = {
  read_folder: boolean;
  write_folder: boolean;
};

export type Folder = {
  id: string;
  title: string;
  parentFolderId?: string;
  ownerId: string;
  updatedAt: string;
  permissions?: FolderPermissions;
};

export async function listFolders(): Promise<Folder[]> {
  const data = await apiFetch<{ folders: Folder[] }>("/api/folders");
  return data.folders;
}

export async function getFolder(id: string): Promise<{
  folder: Folder;
  permissions: FolderPermissions;
}> {
  return apiFetch(`/api/folders/${id}`);
}

export async function createFolder(
  title: string,
  parentFolderId?: string,
): Promise<{
  folder: Folder;
  permissions: FolderPermissions;
}> {
  return apiFetch("/api/folders", {
    method: "POST",
    body: JSON.stringify({ title, parentFolderId }),
  });
}

export async function renameFolder(
  id: string,
  title: string,
): Promise<{ folder: Folder; permissions: FolderPermissions }> {
  return apiFetch(`/api/folders/${id}`, {
    method: "PUT",
    body: JSON.stringify({ title }),
  });
}

export async function shareFolder(
  id: string,
  userId: string,
  role: "reader" | "writer" = "reader",
): Promise<void> {
  await apiFetch(`/api/folders/${id}/share`, {
    method: "POST",
    body: JSON.stringify({ userId, role }),
  });
}

export async function moveDocumentToFolder(
  id: string,
  folderId: string | null,
): Promise<{ document: Document; permissions: DocumentPermissions }> {
  return apiFetch(`/api/documents/${id}/folder`, {
    method: "PATCH",
    body: JSON.stringify({ folderId }),
  });
}
