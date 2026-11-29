import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import RootApp from "./auth/RootApp.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { installGlobalErrorHandlers } from "./lib/errorReport";
import { installErrorTracking } from "./features/telemetry/track";
import { initPwa } from "./features/pwa/pwa";
import "./qelvaris-redesign.css";
import "./glass-theme.css";
import "./qv-compact.css"; // QV-COMPACT: sabse last

installGlobalErrorHandlers();
installErrorTracking();
initPwa();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary scope="root">
      <RootApp />
    </ErrorBoundary>
  </React.StrictMode>
);
