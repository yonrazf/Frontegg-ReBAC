import { useEffect } from "react";
import {
  useAuth,
  useAuthUserOrNull,
  useLoginWithRedirect,
} from "@frontegg/react";
import { DocsWorkspace } from "./components/DocsWorkspace";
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

export default App;
