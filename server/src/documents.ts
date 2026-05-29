import { randomUUID } from "crypto";

export type DocRecord = {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  folderId?: string;
  updatedAt: string;
};

const documents = new Map<string, DocRecord>();

export function getDocument(id: string): DocRecord | undefined {
  return documents.get(id);
}

export function listAllDocuments(): DocRecord[] {
  console.log("list all documents");
  console.log(documents);
  return [...documents.values()].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function createDocument(
  ownerId: string,
  title: string,
  folderId?: string,
): DocRecord {
  const id = `doc_${randomUUID().slice(0, 8)}`;
  console.log("create document", id, title, folderId);
  const doc: DocRecord = {
    id,
    title,
    content: "",
    ownerId,
    folderId,
    updatedAt: new Date().toISOString(),
  };
  
  documents.set(id, doc);
  return doc;
}

export function updateDocument(
  id: string,
  patch: { title?: string; content?: string; folderId?: string | null },
): DocRecord | undefined {
  const doc = documents.get(id);
  if (!doc) return undefined;
  if (patch.title !== undefined) doc.title = patch.title;
  if (patch.content !== undefined) doc.content = patch.content;
  if (patch.folderId !== undefined) {
    doc.folderId = patch.folderId ?? undefined;
  }
  doc.updatedAt = new Date().toISOString();
  return doc;
}
