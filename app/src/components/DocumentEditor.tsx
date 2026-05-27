import { UserPicker, type TeamUser } from "./UserPicker";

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
  return (
    <div className="document-editor">
      <input
        className="title-input"
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        disabled={!canWrite}
        placeholder="Title"
      />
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

        {canWrite && (
          <section className="share-panel">
            <h2>Share (ReBAC assignment)</h2>
            <p className="muted">
              Grant a team member <code>viewer</code> or <code>editor</code> on
              this document via the Management API.
            </p>
            <div className="share-row">
              <UserPicker
                users={users}
                value={shareUserId}
                onChange={onShareUserIdChange}
                loading={isLoadingUsers}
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
              <button type="button" onClick={onShare}>
                Share
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
