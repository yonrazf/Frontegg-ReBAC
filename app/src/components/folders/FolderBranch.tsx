import { useEffect, useRef, useState } from "react";
import type { Document } from "../../api";
import { DraggableDocItem, getDraggedDocId } from "../DraggableDocItem";
import {
  HiOutlineFolder,
  HiOutlineFolderOpen,
  HiOutlineFolderPlus,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineShare,
} from "react-icons/hi2";
import { UserPicker, type TeamUser } from "../UserPicker";
import { folderCanWrite, type FolderTreeNode } from "./folderTree";
import type { Folder } from "../../api";

const ICON_SIZE = 14;

export type FolderBranchProps = {
  node: FolderTreeNode;
  depth: number;
  folders: Folder[];
  documents: Document[];
  expandedFolderIds: Set<string>;
  activeFolderId: string | null;
  onFolderClick: (folder: Folder) => void;
  selectedId: string | null;
  openDocument: (id: string) => void;
  editingFolderId: string | null;
  setEditingFolderId: (id: string | null) => void;
  editingFolderTitle: string;
  setEditingFolderTitle: (title: string) => void;
  handleRenameFolder: (id: string) => void;
  handleNewDocument: (folderId?: string) => void;
  handleNewFolder: (parentFolderId?: string) => void;
  shareFolderId: string | null;
  setShareFolderId: (id: string | null) => void;
  shareFolderUserId: string;
  setShareFolderUserId: (id: string) => void;
  shareFolderRole: "reader" | "writer";
  setShareFolderRole: (role: "reader" | "writer") => void;
  handleShareFolder: () => void;
  handleMoveDocument: (documentId: string, folderId: string | null) => void;
  onExpandFolder: (folderId: string) => void;
  users: TeamUser[];
  isLoadingUsers: boolean;
};

export function FolderBranch({
  node,
  depth,
  folders,
  documents,
  expandedFolderIds,
  activeFolderId,
  onFolderClick,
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
  onExpandFolder,
  users,
  isLoadingUsers,
}: FolderBranchProps) {
  const { folder, children } = node;
  const folderDocs = documents.filter((d) => d.folderId === folder.id);
  const isExpanded = expandedFolderIds.has(folder.id);
  const isActive = activeFolderId === folder.id;
  const canWrite = folderCanWrite(folder);
  const shareRowRef = useRef<HTMLDivElement>(null);
  const isSharing = shareFolderId === folder.id && canWrite;
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!isSharing) return;
    const onPointerDown = (e: MouseEvent) => {
      if (shareRowRef.current?.contains(e.target as Node)) return;
      setShareFolderId(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isSharing, setShareFolderId]);

  const childProps: Omit<FolderBranchProps, "node" | "depth"> = {
    folders,
    documents,
    expandedFolderIds,
    activeFolderId,
    onFolderClick,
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
    onExpandFolder,
    users,
    isLoadingUsers,
  };

  return (
    <section
      key={folder.id}
      className="folder-section"
      style={{ marginLeft: depth ? `${depth * 0.75}rem` : undefined }}
    >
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
              onChange={(e) => setEditingFolderTitle(e.target.value)}
              autoFocus
              onBlur={() => setEditingFolderId(null)}
            />
          </form>
        ) : (
          <div
            className={`folder-row ${isActive ? "active" : ""} ${dragOver ? "drop-target" : ""}`}
            onClick={() => onFolderClick(folder)}
            onDragEnter={(e) => {
              if (!canWrite) return;
              e.preventDefault();
              setDragOver(true);
              if (!isExpanded) onExpandFolder(folder.id);
            }}
            onDragOver={(e) => {
              if (!canWrite) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setDragOver(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDragOver(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (!canWrite) return;
              const docId = getDraggedDocId(e.dataTransfer);
              if (!docId) return;
              const doc = documents.find((d) => d.id === docId);
              if (doc?.folderId === folder.id) return;
              handleMoveDocument(docId, folder.id);
            }}
          >
            <span className="folder-icon" aria-hidden>
              {isExpanded ? (
                <HiOutlineFolderOpen size={ICON_SIZE} />
              ) : (
                <HiOutlineFolder size={ICON_SIZE} />
              )}
            </span>
            <span className="folder-title">{folder.title}</span>
            {!canWrite && (
              <span className="folder-badge muted" title="Inherited read only">
                read
              </span>
            )}
            {canWrite && (
              <>
                <button
                  type="button"
                  className="icon-btn"
                  title="New document in folder"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNewDocument(folder.id);
                  }}
                >
                  <HiOutlinePlus size={ICON_SIZE} aria-hidden />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="New subfolder"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNewFolder(folder.id);
                  }}
                >
                  <HiOutlineFolderPlus size={ICON_SIZE} aria-hidden />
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
                  <HiOutlinePencilSquare size={ICON_SIZE} aria-hidden />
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
                  <HiOutlineShare size={ICON_SIZE} aria-hidden />
                </button>
              </>
            )}
          </div>
        )}
        {isSharing && (
          <div className="folder-share-row" ref={shareRowRef}>
            <UserPicker
              users={users}
              value={shareFolderUserId}
              onChange={setShareFolderUserId}
              loading={isLoadingUsers}
              clickOutsideBoundaryRef={shareRowRef}
              onClickOutside={() => setShareFolderId(null)}
            />
            <select
              value={shareFolderRole}
              onChange={(e) =>
                setShareFolderRole(e.target.value as "reader" | "writer")
              }
            >
              <option value="reader">Reader (read_folder)</option>
              <option value="writer">Writer (read + write_folder)</option>
            </select>
            <button type="button" onClick={handleShareFolder}>
              Share
            </button>
            <button type="button" onClick={() => setShareFolderId(null)}>
              Cancel
            </button>
          </div>
        )}
      </div>
      {isExpanded && (
        <>
          {children.map((child) => (
            <FolderBranch
              key={child.folder.id}
              node={child}
              depth={depth + 1}
              {...childProps}
            />
          ))}
          <ul className="doc-list nested">
            {folderDocs.map((doc) => (
              <li key={doc.id}>
                <DraggableDocItem
                  doc={doc}
                  selectedId={selectedId}
                  openDocument={openDocument}
                />
              </li>
            ))}
            {!folderDocs.length && !children.length && (
              <li className="muted">Empty folder</li>
            )}
          </ul>
        </>
      )}
    </section>
  );
}
