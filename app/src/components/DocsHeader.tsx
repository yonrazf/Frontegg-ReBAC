import { fronteggBaseUrl } from "../fronteggConfig";

export function DocsHeader({
  userId,
  userName,
}: {
  userId: string;
  userName?: string;
}) {
  const handleSignOut = () => {
    const redirectUri = encodeURIComponent(window.location.origin);
    window.location.href = `${fronteggBaseUrl}/oauth/logout?post_logout_redirect_uri=${redirectUri}`;
  };

  return (
    <header className="docs-header">
      <h1>ReBAC Docs</h1>
      <div className="docs-header-actions">
        <span className="user-chip">
          {userName} · <code>{userId}</code>
        </span>
        <button type="button" className="sign-out-btn" onClick={handleSignOut}>
          Sign out
        </button>
      </div>
    </header>
  );
}
