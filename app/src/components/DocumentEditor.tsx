import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { HiOutlineShare } from "react-icons/hi2";
import { UserPicker, type TeamUser } from "./UserPicker";

const ICON_SIZE = 18;
const VIEWPORT_MARGIN = 8;
const POPOVER_GAP = 4;

type DocumentEditorProps = {
  title: string;
  content: string;
  canWrite: boolean;
  saving: boolean;
  shareUserId: string;
  shareRole: "reader" | "writer";
  users: TeamUser[];
  isLoadingUsers: boolean;
  onTitleChange: (title: string) => void;
  onContentChange: (content: string) => void;
  onSave: () => void;
  onShareUserIdChange: (userId: string) => void;
  onShareRoleChange: (role: "reader" | "writer") => void;
  onShare: () => void;
};

function positionSharePopover(
  anchor: DOMRect,
  popover: HTMLElement,
): CSSProperties {
  const width = popover.offsetWidth;
  const height = popover.offsetHeight;

  let top = anchor.bottom + POPOVER_GAP;
  let left = anchor.right - width;

  if (left < VIEWPORT_MARGIN) {
    left = VIEWPORT_MARGIN;
  }
  if (left + width > window.innerWidth - VIEWPORT_MARGIN) {
    left = window.innerWidth - VIEWPORT_MARGIN - width;
  }
  if (top + height > window.innerHeight - VIEWPORT_MARGIN) {
    top = anchor.top - POPOVER_GAP - height;
  }
  if (top < VIEWPORT_MARGIN) {
    top = VIEWPORT_MARGIN;
  }

  return {
    position: "fixed",
    top,
    left,
    visibility: "visible",
  };
}

function useSharePopoverStyle(
  open: boolean,
  anchorRef: RefObject<HTMLDivElement | null>,
  popoverRef: RefObject<HTMLDivElement | null>,
) {
  const [style, setStyle] = useState<CSSProperties>({
    visibility: "hidden",
  });

  useLayoutEffect(() => {
    if (!open || !anchorRef.current || !popoverRef.current) return;

    const update = () => {
      if (!anchorRef.current || !popoverRef.current) return;
      setStyle(
        positionSharePopover(
          anchorRef.current.getBoundingClientRect(),
          popoverRef.current,
        ),
      );
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open, anchorRef, popoverRef]);

  return style;
}

export function DocumentEditor({
  title,
  content,
  canWrite,
  saving,
  shareUserId,
  shareRole,
  users,
  isLoadingUsers,
  onTitleChange,
  onContentChange,
  onSave,
  onShareUserIdChange,
  onShareRoleChange,
  onShare,
}: DocumentEditorProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const shareAnchorRef = useRef<HTMLDivElement>(null);
  const sharePopoverRef = useRef<HTMLDivElement>(null);
  const popoverStyle = useSharePopoverStyle(
    shareOpen,
    shareAnchorRef,
    sharePopoverRef,
  );

  useEffect(() => {
    if (!shareOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShareOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shareOpen]);

  useEffect(() => {
    if (!shareOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (shareAnchorRef.current?.contains(target)) return;
      if (sharePopoverRef.current?.contains(target)) return;
      setShareOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [shareOpen]);

  return (
    <div className="document-editor">
      <div className="document-editor-header">
        <input
          className="title-input"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          disabled={!canWrite}
          placeholder="Title"
        />
        {canWrite && (
          <div className="document-share-anchor" ref={shareAnchorRef}>
            <button
              type="button"
              className="document-share-btn"
              title="Share document"
              aria-expanded={shareOpen}
              aria-haspopup="dialog"
              onClick={() => setShareOpen((open) => !open)}
            >
              <HiOutlineShare size={ICON_SIZE} aria-hidden />
            </button>
            {shareOpen && (
              <div
                className="document-share-popover"
                ref={sharePopoverRef}
                style={popoverStyle}
                role="dialog"
                aria-label="Share document"
              >
                <h2>Share (ReBAC assignment)</h2>
                <p className="muted">
                  Grant a team member <code>viewer</code> or <code>editor</code>{" "}
                  on this document via the Management API.
                </p>
                <div className="share-row">
                  <UserPicker
                    users={users}
                    value={shareUserId}
                    onChange={onShareUserIdChange}
                    loading={isLoadingUsers}
                    clickOutsideBoundaryRef={sharePopoverRef}
                    onClickOutside={() => setShareOpen(false)}
                  />
                  <select
                    value={shareRole}
                    onChange={(e) =>
                      onShareRoleChange(e.target.value as "reader" | "writer")
                    }
                  >
                    <option value="reader">Reader (read)</option>
                    <option value="writer">Writer (read + write)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      onShare();
                      setShareOpen(false);
                    }}
                  >
                    Share
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <textarea
        className="content-input"
        value={content}
        onChange={(e) => onContentChange(e.target.value)}
        disabled={!canWrite}
        placeholder="Start writing…"
      />
      <div className="editor-footer">
        <div className="editor-actions">
          <button
            type="button"
            className="primary-btn"
            onClick={onSave}
            disabled={!canWrite || saving}
          >
            {saving ? "Saving…" : "Save"}
          </button>
          {!canWrite && (
            <span className="muted">View only (viewer relation)</span>
          )}
        </div>
      </div>
    </div>
  );
}
