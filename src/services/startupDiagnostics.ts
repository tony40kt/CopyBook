import { Capacitor } from "@capacitor/core";
import { Clipboard } from "@capacitor/clipboard";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";

export type DiagnosticLevel = "info" | "warn" | "error";

export interface DiagnosticEntry {
  ts: string;
  level: DiagnosticLevel;
  stage: string;
  event: string;
  message?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

interface JsLogStore {
  current: DiagnosticEntry[];
  archive: DiagnosticEntry[];
}

const JS_LOG_STORAGE_KEY = "copybook_startup_diag_js_v1";
const MAX_CURRENT_BYTES = 48 * 1024;
const MAX_ARCHIVE_BYTES = 48 * 1024;
const MAX_ENTRIES_PER_BUCKET = 240;
const NATIVE_LOG_FILE = "startup-native.log";
const NATIVE_LOG_ARCHIVE_FILE = "startup-native.log.1";

let isWriting = false;
let globalHandlersInstalled = false;

function getNowIso(): string {
  return new Date().toISOString();
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return '"[unserializable]"';
  }
}

function byteLengthOfText(value: string): number {
  return new TextEncoder().encode(value).length;
}

function sanitizeUrlLikeText(input: string): string {
  // 移除 query/hash，避免記錄完整 URL。
  return input.replace(/https?:\/\/[^\s"')]+/gi, (rawUrl) => {
    try {
      const parsed = new URL(rawUrl);
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return "[redacted-url]";
    }
  });
}

function sanitizeSensitiveText(input: string): string {
  let value = sanitizeUrlLikeText(input);
  value = value.replace(
    /(api[_-]?key|token|password|secret|authorization)\s*[:=]\s*[^\s,;]+/gi,
    "$1=[redacted]"
  );
  value = value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]");
  if (value.length > 420) {
    value = `${value.slice(0, 420)}…[truncated]`;
  }
  return value;
}

function sanitizeMetadata(
  metadata?: Record<string, unknown>
): Record<string, string | number | boolean | null> | undefined {
  if (!metadata) return undefined;
  const sanitized: Record<string, string | number | boolean | null> = {};
  for (const [key, val] of Object.entries(metadata)) {
    if (typeof val === "string") {
      sanitized[key] = sanitizeSensitiveText(val);
      continue;
    }
    if (typeof val === "number" || typeof val === "boolean" || val === null) {
      sanitized[key] = val;
      continue;
    }
    sanitized[key] = sanitizeSensitiveText(safeStringify(val));
  }
  return sanitized;
}

function emptyStore(): JsLogStore {
  return { current: [], archive: [] };
}

function readStore(): JsLogStore {
  try {
    const raw = localStorage.getItem(JS_LOG_STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as JsLogStore;
    if (!Array.isArray(parsed?.current) || !Array.isArray(parsed?.archive)) {
      return emptyStore();
    }
    return parsed;
  } catch {
    return emptyStore();
  }
}

function persistStore(store: JsLogStore): void {
  localStorage.setItem(JS_LOG_STORAGE_KEY, JSON.stringify(store));
}

function trimToLimits(entries: DiagnosticEntry[], maxBytes: number): DiagnosticEntry[] {
  const cloned = [...entries];
  while (cloned.length > MAX_ENTRIES_PER_BUCKET) {
    cloned.shift();
  }

  while (cloned.length > 1 && byteLengthOfText(JSON.stringify(cloned)) > maxBytes) {
    cloned.shift();
  }
  return cloned;
}

function reportLoggerInternalError(source: string, error: unknown): void {
  // 避免遞迴把 logger 自己錯誤再寫回 logger。
  console.warn(`[startup-diagnostics] ${source} failed`, error);
}

export function logBreadcrumb(
  stage: string,
  event: string,
  options?: {
    level?: DiagnosticLevel;
    message?: string;
    metadata?: Record<string, unknown>;
  }
): void {
  if (isWriting) return;

  try {
    isWriting = true;
    const entry: DiagnosticEntry = {
      ts: getNowIso(),
      level: options?.level ?? "info",
      stage,
      event,
      message: options?.message ? sanitizeSensitiveText(options.message) : undefined,
      metadata: sanitizeMetadata(options?.metadata),
    };

    const store = readStore();
    const nextCurrent = trimToLimits([...store.current, entry], MAX_CURRENT_BYTES);

    let archive = store.archive;
    if (byteLengthOfText(JSON.stringify(nextCurrent)) >= MAX_CURRENT_BYTES) {
      archive = trimToLimits(store.current, MAX_ARCHIVE_BYTES);
    }

    persistStore({
      current: nextCurrent,
      archive,
    });
  } catch (error) {
    reportLoggerInternalError("logBreadcrumb", error);
  } finally {
    isWriting = false;
  }
}

export function installGlobalErrorDiagnostics(): void {
  if (globalHandlersInstalled) return;
  globalHandlersInstalled = true;

  window.addEventListener("error", (event) => {
    logBreadcrumb("js.window", "error", {
      level: "error",
      message: event.message || "Unknown window error",
      metadata: {
        filename: event.filename ? sanitizeSensitiveText(event.filename) : "unknown",
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    let reason = "Unknown rejection";
    try {
      if (typeof event.reason === "string") reason = event.reason;
      else if (event.reason instanceof Error) reason = event.reason.message;
      else reason = safeStringify(event.reason);
    } catch {
      reason = "[unavailable-rejection-reason]";
    }

    logBreadcrumb("js.window", "unhandled_rejection", {
      level: "error",
      message: reason,
    });
  });
}

export function getJsDiagnosticEntries(): DiagnosticEntry[] {
  const store = readStore();
  return [...store.archive, ...store.current];
}

export function clearJsDiagnostics(): void {
  localStorage.removeItem(JS_LOG_STORAGE_KEY);
}

async function readNativeLogFile(fileName: string): Promise<string> {
  try {
    const result = await Filesystem.readFile({
      path: fileName,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    return typeof result.data === "string" ? result.data : "";
  } catch {
    return "";
  }
}

export async function getNativeIosDiagnosticsText(): Promise<string> {
  if (Capacitor.getPlatform() !== "ios") return "";

  try {
    const [archive, current] = await Promise.all([
      readNativeLogFile(NATIVE_LOG_ARCHIVE_FILE),
      readNativeLogFile(NATIVE_LOG_FILE),
    ]);

    return [archive, current].filter(Boolean).join("\n");
  } catch (error) {
    reportLoggerInternalError("getNativeIosDiagnosticsText", error);
    return "";
  }
}

export async function clearNativeIosDiagnostics(): Promise<void> {
  if (Capacitor.getPlatform() !== "ios") return;

  for (const path of [NATIVE_LOG_FILE, NATIVE_LOG_ARCHIVE_FILE]) {
    try {
      await Filesystem.deleteFile({
        path,
        directory: Directory.Documents,
      });
    } catch {
      // file may not exist, ignore
    }
  }
}

function formatEntry(entry: DiagnosticEntry): string {
  const meta = entry.metadata ? ` meta=${safeStringify(entry.metadata)}` : "";
  const msg = entry.message ? ` msg=${entry.message}` : "";
  return `${entry.ts} [${entry.level}] ${entry.stage}.${entry.event}${msg}${meta}`;
}

export async function getCombinedDiagnosticsText(): Promise<string> {
  const jsEntries = getJsDiagnosticEntries();
  const jsText = jsEntries.map(formatEntry).join("\n");
  const nativeText = await getNativeIosDiagnosticsText();

  const blocks = [
    "=== CopyBook Startup Diagnostics ===",
    `generatedAt=${getNowIso()}`,
    "privacy=on-device-only,no-auto-upload,sensitive-fields-redacted",
    "",
    "--- JS breadcrumbs ---",
    jsText || "(no JS diagnostics yet)",
    "",
    "--- iOS native breadcrumbs ---",
    nativeText || "(no native iOS diagnostics yet, or not running on iOS)",
  ];

  return blocks.join("\n");
}

export async function copyDiagnosticsToClipboard(text: string): Promise<boolean> {
  try {
    await Clipboard.write({ string: text });
    return true;
  } catch {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      reportLoggerInternalError("copyDiagnosticsToClipboard", error);
      return false;
    }
  }
}

export async function shareDiagnosticsText(text: string): Promise<boolean> {
  try {
    if (typeof navigator.share !== "function") return false;
    await navigator.share({
      title: "CopyBook 啟動診斷日誌",
      text,
    });
    return true;
  } catch {
    return false;
  }
}
