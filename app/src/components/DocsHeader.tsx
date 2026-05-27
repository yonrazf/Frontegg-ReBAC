export function DocsHeader({
  userId,
  userName,
}: {
  userId: string;
  userName?: string;
}) {
  return (
    <header className="docs-header">
      <h1>ReBAC Docs</h1>
      <span className="user-chip">
        {userName} · <code>{userId}</code>
      </span>
    </header>
  );
}
