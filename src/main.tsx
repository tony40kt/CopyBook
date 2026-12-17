import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import StartupErrorBoundary from "./components/StartupErrorBoundary";
import {
  installGlobalErrorDiagnostics,
  logBreadcrumb,
} from "./services/startupDiagnostics";

logBreadcrumb("js.bootstrap", "start");
installGlobalErrorDiagnostics();

const container = document.getElementById("root");
if (!container) {
  logBreadcrumb("js.bootstrap", "missing_root_container", {
    level: "error",
    message: "找不到 #root 容器，無法啟動 CopyLand。",
  });
  throw new Error("找不到 #root 容器，無法啟動 CopyLand。");
}

try {
  ReactDOM.createRoot(container).render(
    <React.StrictMode>
      <StartupErrorBoundary>
        <App />
      </StartupErrorBoundary>
    </React.StrictMode>
  );
  logBreadcrumb("js.bootstrap", "react_root_render_called");
} catch (error) {
  logBreadcrumb("js.bootstrap", "react_root_render_failed", {
    level: "error",
    message: error instanceof Error ? error.message : String(error),
  });
  throw error;
}
