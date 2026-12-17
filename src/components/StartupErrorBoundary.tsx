import React from "react";
import {
  copyDiagnosticsToClipboard,
  getCombinedDiagnosticsText,
  logBreadcrumb,
} from "../services/startupDiagnostics";

interface StartupErrorBoundaryProps {
  children: React.ReactNode;
}

interface StartupErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class StartupErrorBoundary extends React.Component<
  StartupErrorBoundaryProps,
  StartupErrorBoundaryState
> {
  constructor(props: StartupErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: "",
    };
  }

  static getDerivedStateFromError(error: Error): StartupErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "React root render failed",
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    logBreadcrumb("react.root", "error_boundary_caught", {
      level: "error",
      message: error?.message || "Unknown render error",
      metadata: {
        componentStack: errorInfo?.componentStack || "[missing-component-stack]",
      },
    });
  }

  private copyDiagnostics = async () => {
    try {
      const text = await getCombinedDiagnosticsText();
      const copied = await copyDiagnosticsToClipboard(text);
      logBreadcrumb("react.root", copied ? "fallback_diagnostics_copied" : "fallback_copy_failed", {
        level: copied ? "info" : "warn",
      });
    } catch {
      // Do not let the diagnostic fallback create another render/runtime failure.
    }
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="app">
        <section className="selector-card">
          <h2>⚠️ 啟動失敗</h2>
          <p>CopyBook 在啟動畫面遇到錯誤，診斷日誌可複製後提供給開發者。</p>
          <p style={{ fontSize: "0.9rem", color: "var(--muted)", wordBreak: "break-word" }}>
            {this.state.message}
          </p>
          <div className="controls-row" style={{ marginTop: 12 }}>
            <button type="button" className="secondary" onClick={this.copyDiagnostics}>
              複製診斷日誌
            </button>
            <button type="button" className="secondary" onClick={() => window.location.reload()}>
              重新嘗試
            </button>
          </div>
        </section>
      </main>
    );
  }
}
