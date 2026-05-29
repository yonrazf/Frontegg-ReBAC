import { useState } from "react";
import type { Document, Folder } from "../api";
import { DraggableDocItem, getDraggedDocId } from "./DraggableDocItem";
import { FolderBranch, type FolderBranchProps } from "./folders/FolderBranch";
import { buildFolderTree } from "./folders/folderTree";

export type DocsSidebarProps = {
  handleMoveDocument: (documentId: string, folderId: string | null) => void;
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
  handleMoveDocument,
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
  const [unfiledDragOver, setUnfiledDragOver] = useState(false);
  const showUnfiledSection = folders.length > 0 || unfiled.length > 0;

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

          {showUnfiledSection && (
            <section
              className={`documents-section ${unfiledDragOver ? "drop-target" : ""}`}
              onDragEnter={(e) => {
                e.preventDefault();
                setUnfiledDragOver(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setUnfiledDragOver(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setUnfiledDragOver(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setUnfiledDragOver(false);
                const docId = getDraggedDocId(e.dataTransfer);
                if (!docId) return;
                const doc = documents.find((d) => d.id === docId);
                if (!doc?.folderId) return;
                handleMoveDocument(docId, null);
              }}
            >
              <h3 className="sidebar-heading">Unfiled documents</h3>
              {unfiled.length > 0 ? (
                <ul className="doc-list">
                  {unfiled.map((doc) => (
                    <li key={doc.id}>
                      <DraggableDocItem
                        doc={doc}
                        selectedId={selectedId}
                        openDocument={openDocument}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted unfiled-drop-hint">
                  Drop documents here to unfile
                </p>
              )}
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
