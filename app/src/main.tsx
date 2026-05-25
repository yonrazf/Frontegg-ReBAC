import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { FronteggProvider } from "@frontegg/react";

const contextOptions = {
  baseUrl: "https://eu-dev.yonraz.sabich.dev",
  appId: "618f4858-8f13-4845-ab07-25b8ed077e22",
};

const authOptions = {
  keepSessionAlive: true,
  hostedLoginOptions: { loadUserOnFirstLoad: true },
};

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("#root element not found");
const root = ReactDOM.createRoot(rootEl);
root.render(
  <FronteggProvider
    contextOptions={contextOptions}
    hostedLoginBox={true}
    authOptions={authOptions}
    appName="entitlements"
  >
    <App />
  </FronteggProvider>,
);
