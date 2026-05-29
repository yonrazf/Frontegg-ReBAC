import { useCallback, useEffect, useState } from "react";
import { useTeamActions, useTeamState } from "@frontegg/react";
import {
  createDocument,
  createFolder,
  getDocument,
  listDocuments,
  listFolders,
  renameFolder,
  saveDocument,
  shareDocument,
  shareFolder,
  moveDocumentToFolder,
  type Document,
  type DocumentPermissions,
  type Folder,
} from "../api";
import { DocsHeader } from "./DocsHeader";
import { DocsSidebar } from "./DocsSidebar";
import { DocumentEditor } from "./DocumentEditor";
import type { TeamUser } from "./UserPicker";
import {
  expandFolderInSet,
  isDescendantFolder,
  toggleFolderInSet,
} from "./folders/folderTree";

export function DocsWorkspace({
  userId,
  userName,
}: {
  userId: string;
  userName?: string;
}) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [permissions, setPermissions] = useState<DocumentPermissions | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareUserId, setShareUserId] = useState("");
  const [shareRole, setShareRole] = useState<"reader" | "writer">("reader");
  const [saving, setSaving] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderTitle, setEditingFolderTitle] = useState("");
  const [shareFolderId, setShareFolderId] = useState<string | null>(null);
  const [shareFolderUserId, setShareFolderUserId] = useState("");
  const [shareFolderRole, setShareFolderRole] = useState<"reader" | "writer">(
    "reader",
  );

  const { loadUsers } = useTeamActions();
  const {
    loaders: { USERS: isLoadingUsers },
    users,
  } = useTeamState();

  const teamUsers: TeamUser[] = (users ?? []).map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
  }));

  useEffect(() => {
    loadUsers({ pageOffset: 0 });
  }, [loadUsers]);

  const refreshList = useCallback(async () => {
    setError(null);
    const [docs, flds] = await Promise.all([listDocuments(), listFolders()]);
    setDocuments(docs);
    setFolders(flds);
    return docs;
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listDocuments(), listFolders()])
      .then(([docs, flds]) => {
        if (!cancelled) {
          setDocuments(docs);
          setFolders(flds);
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);


  const handleExpandFolder = useCallback(
    (folderId: string) => {
      setExpandedFolderIds((prev) =>
        expandFolderInSet(folderId, folders, prev),
      );
    },
    [folders],
  );

  const handleMoveDocument = async (
    documentId: string,
    folderId: string | null,
  ) => {
    const doc = documents.find((d) => d.id === documentId);
    if (!doc || (doc.folderId ?? null) === folderId) return;

    setError(null);
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === documentId
          ? {
              ...d,
              folderId: folderId ?? undefined,
              updatedAt: new Date().toISOString(),
            }
          : d,
      ),
    );
    if (folderId) {
      setExpandedFolderIds((prev) =>
        expandFolderInSet(folderId, folders, prev),
      );
    }
    try {
      await moveDocumentToFolder(documentId, folderId);
      await refreshList();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to move document");
      await refreshList();
    }
  };


  const openDocument = async (id: string) => {
    setError(null);
    setLoading(true);
    try {
      const { document, permissions: perms } = await getDocument(id);
      setSelectedId(id);
      setTitle(document.title);
      setContent(document.content);
      setPermissions(perms);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to open document");
    } finally {
      setLoading(false);
    }
  };

  const handleNewDocument = async (folderId?: string) => {
    setError(null);
    try {
      const { document } = await createDocument("Untitled document", folderId);
      await refreshList();
      await openDocument(document.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create document");
    }
  };

  const handleFolderClick = useCallback(
    (folder: Folder) => {
      const willCollapse = expandedFolderIds.has(folder.id);
      setExpandedFolderIds((prev) =>
        toggleFolderInSet(folder.id, folders, prev),
      );
      if (willCollapse) {
        setActiveFolderId((current) =>
          current === folder.id ||
          (current !== null &&
            isDescendantFolder(current, folder.id, folders))
            ? (folder.parentFolderId ?? null)
            : current,
        );
      } else {
        setActiveFolderId(folder.id);
      }
    },
    [expandedFolderIds, folders],
  );

  const handleNewFolder = async (parentFolderId?: string) => {
    setError(null);
    try {
      await createFolder("Untitled folder", parentFolderId);
      await refreshList();
      if (parentFolderId) {
        setExpandedFolderIds((prev) =>
          expandFolderInSet(parentFolderId, folders, prev),
        );
        setActiveFolderId(parentFolderId);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create folder");
    }
  };

  const handleRenameFolder = async (id: string) => {
    if (!editingFolderTitle.trim()) return;
    setError(null);
    try {
      await renameFolder(id, editingFolderTitle.trim());
      setEditingFolderId(null);
      setEditingFolderTitle("");
      await refreshList();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to rename folder");
    }
  };

  const handleShareFolder = async () => {
    if (!shareFolderId || !shareFolderUserId.trim()) return;
    setError(null);
    try {
      await shareFolder(
        shareFolderId,
        shareFolderUserId.trim(),
        shareFolderRole,
      );
      setShareFolderId(null);
      setShareFolderUserId("");
      setShareFolderRole("reader");
      alert(`Folder shared as ${shareFolderRole}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to share folder");
    }
  };

  const handleSave = async () => {
    if (!selectedId || !permissions?.write_doc) return;
    setSaving(true);
    setError(null);
    try {
      const { document } = await saveDocument(selectedId, { title, content });
      setTitle(document.title);
      setContent(document.content);
      await refreshList();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    if (!selectedId || !shareUserId.trim()) return;
    setError(null);
    try {
      await shareDocument(selectedId, shareUserId.trim(), shareRole);
      setShareUserId("");
      alert(`Shared as ${shareRole}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to share");
    }
  };

  const canWrite = permissions?.write_doc ?? false;

  return (
    <div className="docs-app">
      <DocsHeader userId={userId} userName={userName} />

      {error && <div className="error-banner">{error}</div>}

      <div className="docs-layout">
        <DocsSidebar
          handleMoveDocument={handleMoveDocument}
          loading={loading}
          documents={documents}
          folders={folders}
          selectedId={selectedId}
          openDocument={openDocument}
          onNewDocument={() => handleNewDocument()}
          onNewFolder={() => handleNewFolder()}
          folderBranchProps={{
            folders,
            documents,
            expandedFolderIds,
            activeFolderId,
            onFolderClick: handleFolderClick,
            selectedId,
            openDocument,
            editingFolderId,
            setEditingFolderId,
            editingFolderTitle,
            setEditingFolderTitle,
            handleRenameFolder,
            handleNewDocument,
            handleNewFolder,
            shareFolderId,
            setShareFolderId,
            shareFolderUserId,
            setShareFolderUserId,
            shareFolderRole,
            setShareFolderRole,
            handleShareFolder,
            handleMoveDocument,
            onExpandFolder: handleExpandFolder,
            users: teamUsers,
            isLoadingUsers: !!isLoadingUsers,
          }}
        />

        <main className="docs-editor">
          {!selectedId ? (
            <p className="muted">Select or create a document.</p>
          ) : (
            <DocumentEditor
              title={title}
              content={content}
              canWrite={canWrite}
              saving={saving}
              shareUserId={shareUserId}
              shareRole={shareRole}
              users={teamUsers}
              isLoadingUsers={!!isLoadingUsers}
              onTitleChange={setTitle}
              onContentChange={setContent}
              onSave={handleSave}
              onShareUserIdChange={setShareUserId}
              onShareRoleChange={setShareRole}
              onShare={handleShare}
            />
          )}
        </main>
      </div>
    </div>
  );
}
