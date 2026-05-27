import { useEffect, useRef, useState, type RefObject } from "react";

export type TeamUser = { id: string; name?: string; email: string };

export function UserPicker({
  users,
  value,
  onChange,
  loading,
  onClickOutside,
  clickOutsideBoundaryRef,
}: {
  users: TeamUser[];
  value: string;
  onChange: (userId: string) => void;
  loading?: boolean;
  onClickOutside?: () => void;
  clickOutsideBoundaryRef?: RefObject<HTMLElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = users.find((u) => u.id === value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target)) return;
      setOpen(false);
      if (clickOutsideBoundaryRef?.current?.contains(target)) return;
      onClickOutside?.();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open, onClickOutside, clickOutsideBoundaryRef]);

  return (
    <div className="user-picker" ref={rootRef}>
      <button
        type="button"
        className="user-picker-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        {loading ? (
          "Loading users…"
        ) : selected ? (
          <>
            <span className="user-picker-name">
              {selected.name || "Unnamed"}
            </span>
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
