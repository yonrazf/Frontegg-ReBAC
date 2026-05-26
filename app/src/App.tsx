import { useCallback, useEffect, useState } from "react";
import {
  useAuth,
  useAuthUserOrNull,
  useLoginWithRedirect,
  useTeamActions,
  useTeamState,
} from "@frontegg/react";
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
  type Document,
  type DocumentPermissions,
  type Folder,
} from "./api";
import "./App.css";

function App() {
  const { isAuthenticated } = useAuth();
  const user = useAuthUserOrNull();
  const loginWithRedirect = useLoginWithRedirect();

  useEffect(() => {
    if (!isAuthenticated) {
      loginWithRedirect();
    }
  }, [isAuthenticated, loginWithRedirect]);

  if (!isAuthenticated || !user) {
    return (
      <div className="docs-app">
        <p className="muted">Signing you in…</p>
      </div>
    );
  }

  return <DocsWorkspace userId={user.id} userName={user.name ?? user.email} />;
}

function UserPicker({
  users,
  value,
  onChange,
  loading,
}: {
  users: { id: string; name?: string; email: string }[];
  value: string;
  onChange: (userId: string) => void;
  loading?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = users.find((u) => u.id === value);

  return (
    <div className="user-picker">
      <button
        type="button"
        className="user-picker-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        {loading ? (
          "Loading users…"
        ) : selected ? (
          <>
            <span className="user-picker-name">{selected.name || "Unnamed"}</span>
            <span className="user-picker-email">{selected.email}</span>
          </>
        ) : (
          "Select a user…"
        )}
      </button>
      {open && (
        <ul className="user-picker-dropdown">
          {users.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                className={`user-picker-option${u.id === value ? " selected" : ""}`}
                onClick={() => {
                  onChange(u.id);
                  setOpen(false);
                }}
              >
                <span className="user-picker-name">{u.name || "Unnamed"}</span>
                <span className="user-picker-email">{u.email}</span>
              </button>
            </li>
          ))}
          {!users.length && (
            <li className="user-picker-empty">No users found</li>
          )}
        </ul>
      )}
    </div>
  );
}

function DocsWorkspace({
  userId,
  userName,
}: {
  userId: string;
  userName?: string;
}) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const { loadUsers } = useTeamActions();
  const {
    loaders: { USERS: isLoadingUsers },
    users,
  } = useTeamState();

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

  const handleNewFolder = async () => {
    setError(null);
    try {
      await createFolder("Untitled folder");
      await refreshList();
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
      await shareFolder(shareFolderId, shareFolderUserId.trim());
      setShareFolderId(null);
      setShareFolderUserId("");
      alert("Folder shared");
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
      <header className="docs-header">
        <h1>ReBAC Docs</h1>
        <span className="user-chip">
          {userName} · <code>{userId}</code>
        </span>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <div className="docs-layout">
        <aside className="docs-sidebar">
          <div className="sidebar-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => handleNewDocument()}
            >
              + New document
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={handleNewFolder}
            >
              + New folder
            </button>
          </div>

          {loading && !documents.length && !folders.length ? (
            <p className="muted">Loading…</p>
          ) : (
            <>
              {folders.map((folder) => {
                const folderDocs = documents.filter(
                  (d) => d.folderId === folder.id,
                );
                const isExpanded = activeFolderId === folder.id;
                return (
                  <section key={folder.id} className="folder-section">
                    <div className="folder-item">
                      {editingFolderId === folder.id ? (
                        <form
                          className="folder-rename-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleRenameFolder(folder.id);
                          }}
                        >
                          <input
                            value={editingFolderTitle}
                            onChange={(e) =>
                              setEditingFolderTitle(e.target.value)
                            }
                            autoFocus
                            onBlur={() => setEditingFolderId(null)}
                          />
                        </form>
                      ) : (
                        <div
                          className={`folder-row ${isExpanded ? "active" : ""}`}
                          onClick={() =>
                            setActiveFolderId(isExpanded ? null : folder.id)
                          }
                        >
                          <span className="folder-icon">
                            {isExpanded ? "📂" : "📁"}
                          </span>
                          <span className="folder-title">{folder.title}</span>
                          <button
                            type="button"
                            className="icon-btn"
                            title="New document in folder"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNewDocument(folder.id);
                            }}
                          >
                            +
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Rename"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingFolderId(folder.id);
                              setEditingFolderTitle(folder.title);
                            }}
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Share folder"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShareFolderId(folder.id);
                            }}
                          >
                            🔗
                          </button>
                        </div>
                      )}
                      {shareFolderId === folder.id && (
                        <div className="folder-share-row">
                          <UserPicker
                            users={(users ?? []).map((u) => ({
                              id: u.id,
                              name: u.name,
                              email: u.email,
                            }))}
                            value={shareFolderUserId}
                            onChange={setShareFolderUserId}
                            loading={!!isLoadingUsers}
                          />
                          <button type="button" onClick={handleShareFolder}>
                            Share
                          </button>
                          <button
                            type="button"
                            onClick={() => setShareFolderId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                    {isExpanded && (
                      <ul className="doc-list nested">
                        {folderDocs.map((doc) => (
                          <li key={doc.id}>
                            <button
                              type="button"
                              className={
                                selectedId === doc.id
                                  ? "doc-item active"
                                  : "doc-item"
                              }
                              onClick={() => openDocument(doc.id)}
                            >
                              <span className="doc-title">{doc.title}</span>
                              <span className="doc-meta">{doc.id}</span>
                            </button>
                          </li>
                        ))}
                        {!folderDocs.length && (
                          <li className="muted">Empty folder</li>
                        )}
                      </ul>
                    )}
                  </section>
                );
              })}

              {documents.filter((d) => !d.folderId).length > 0 && (
                <section className="documents-section">
                  <h3 className="sidebar-heading">Unfiled documents</h3>
                  <ul className="doc-list">
                    {documents
                      .filter((d) => !d.folderId)
                      .map((doc) => (
                        <li key={doc.id}>
                          <button
                            type="button"
                            className={
                              selectedId === doc.id
                                ? "doc-item active"
                                : "doc-item"
                            }
                            onClick={() => openDocument(doc.id)}
                          >
                            <span className="doc-title">{doc.title}</span>
                            <span className="doc-meta">{doc.id}</span>
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              )}

              {!documents.length && !folders.length && (
                <p className="muted">No documents yet — create one.</p>
              )}
            </>
          )}
        </aside>

        <main className="docs-editor">
          {!selectedId ? (
            <p className="muted">Select or create a document.</p>
          ) : (
            <>
              <input
                className="title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={!canWrite}
                placeholder="Title"
              />
              <textarea
                className="content-input"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                disabled={!canWrite}
                placeholder="Start writing…"
              />
              <div className="editor-actions">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleSave}
                  disabled={!canWrite || saving}
                >
                  {saving ? "Saving…" : "Save"}
                </button>
                {!canWrite && (
                  <span className="muted">View only (viewer relation)</span>
                )}
              </div>

              {canWrite && (
                <section className="share-panel">
                  <h2>Share (ReBAC assignment)</h2>
                  <p className="muted">
                    Grant a team member <code>viewer</code> or{" "}
                    <code>editor</code> on this document via the Management API.
                  </p>
                  <div className="share-row">
                    <UserPicker
                      users={(users ?? []).map((u) => ({
                        id: u.id,
                        name: u.name,
                        email: u.email,
                      }))}
                      value={shareUserId}
                      onChange={setShareUserId}
                      loading={!!isLoadingUsers}
                    />
                    <select
                      value={shareRole}
                      onChange={(e) =>
                        setShareRole(e.target.value as "reader" | "writer")
                      }
                    >
                      <option value="reader">Reader (read)</option>
                      <option value="writer">Writer (read + write)</option>
                    </select>
                    <button type="button" onClick={handleShare}>
                      Share
                    </button>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
