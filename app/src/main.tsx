import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { FronteggProvider } from "@frontegg/react";
import { fronteggAppId, fronteggBaseUrl } from "./fronteggConfig";

const contextOptions = {
  baseUrl: fronteggBaseUrl,
  appId: fronteggAppId,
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
