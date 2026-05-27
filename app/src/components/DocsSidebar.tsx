import type { Document, Folder } from "../api";
import { FolderBranch, type FolderBranchProps } from "./folders/FolderBranch";
import { buildFolderTree } from "./folders/folderTree";

type DocsSidebarProps = {
  loading: boolean;
  documents: Document[];
  folders: Folder[];
  selectedId: string | null;
  openDocument: (id: string) => void;
  onNewDocument: () => void;
  onNewFolder: () => void;
  folderBranchProps: Omit<FolderBranchProps, "node" | "depth">;
};

export function DocsSidebar({
  loading,
  documents,
  folders,
  selectedId,
  openDocument,
  onNewDocument,
  onNewFolder,
  folderBranchProps,
}: DocsSidebarProps) {
  const unfiled = documents.filter((d) => !d.folderId);

  return (
    <aside className="docs-sidebar">
      <div className="sidebar-actions">
        <button type="button" className="primary-btn" onClick={onNewDocument}>
          + New document
        </button>
        <button type="button" className="secondary-btn" onClick={onNewFolder}>
          + New folder
        </button>
      </div>

      {loading && !documents.length && !folders.length ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          {buildFolderTree(folders).map((node) => (
            <FolderBranch
              key={node.folder.id}
              node={node}
              depth={0}
              {...folderBranchProps}
            />
          ))}

          {unfiled.length > 0 && (
            <section className="documents-section">
              <h3 className="sidebar-heading">Unfiled documents</h3>
              <ul className="doc-list">
                {unfiled.map((doc) => (
                  <li key={doc.id}>
                    <button
                      type="button"
                      className={
                        selectedId === doc.id ? "doc-item active" : "doc-item"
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
  );
}
