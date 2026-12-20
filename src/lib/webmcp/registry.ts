import type { WebMCP } from "webmcp-types";

export const WEBMCP_MAX_OUTPUT_CHARS = 1500;

export interface WebMcpErrorPayload {
  error: string;
  code: string;
  retryable: boolean;
  suggestion?: string;
}

let unsavedChangesChecker: (() => boolean) | null = null;

/**
 * Registers the active editor's unsaved-changes check so navigation tools
 * can protect uncommitted edits before changing routes.
 */
export function setEditorUnsavedGuard(checker: () => boolean): () => void {
  unsavedChangesChecker = checker;
  return () => {
    if (unsavedChangesChecker === checker) {
      unsavedChangesChecker = null;
    }
  };
}

/**
 * Returns whether an active editor currently has uncommitted changes.
 */
export function hasActiveUnsavedEditorChanges(): boolean {
  if (!unsavedChangesChecker) {
    return false;
  }
  return unsavedChangesChecker();
}

/**
 * Builds a structured native WebMCP error object instead of throwing,
 * so the consuming agent receives actionable guidance rather than OperationError.
 */
export function createWebMcpError(
  error: string,
  code: string,
  retryable: boolean,
  suggestion?: string,
): WebMcpErrorPayload {
  if (suggestion && suggestion.length > 0) {
    return { error, code, retryable, suggestion };
  }
  return { error, code, retryable };
}

/**
 * Truncates text cleanly without exceeding a character limit.
 */
export function truncateString(value: string, maxLength: number): string {
  if (maxLength <= 0) {
    return "";
  }
  if (value.length <= maxLength) {
    return value;
  }
  if (maxLength <= 3) {
    return value.slice(0, maxLength);
  }
  return `${value.slice(0, maxLength - 3)}...`;
}

/**
 * Fits an array-backed response payload within the 1,500-character WebMCP budget
 * by trimming trailing items if the serialized JSON would exceed maxChars.
 */
export function fitArrayPayloadToBudget<T extends Record<string, unknown>, TItem>(
  buildPayload: (items: TItem[]) => T,
  items: TItem[],
  maxChars = WEBMCP_MAX_OUTPUT_CHARS,
): T {
  let candidate = [...items];
  while (candidate.length > 0) {
    const payload = buildPayload(candidate);
    if (JSON.stringify(payload).length <= maxChars) {
      return payload;
    }
    candidate = candidate.slice(0, candidate.length - 1);
  }
  return buildPayload([]);
}

/**
 * Checks whether the browser runtime exposes WebMCP tool registration on document.modelContext.
 */
export function isWebMcpSupported(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const modelContext = document.modelContext;
  if (!modelContext) {
    return false;
  }
  return typeof modelContext.registerTool === "function";
}

/**
 * Registers WebMCP tools with a shared AbortController and returns an unmount cleanup callback.
 */
export function registerWebMcpTools(tools: readonly WebMCP.ModelContextTool[]): () => void {
  if (!isWebMcpSupported() || !document.modelContext) {
    return () => {};
  }

  const controller = new AbortController();
  const registrationPromises: Promise<void>[] = [];

  for (const tool of tools) {
    registrationPromises.push(
      Promise.resolve(
        document.modelContext.registerTool(tool, {
          signal: controller.signal,
        }),
      ),
    );
  }

  if (typeof document.modelContext.waitForToolsUntil === "function") {
    try {
      document.modelContext.waitForToolsUntil(Promise.all(registrationPromises));
    } catch {
      // Ignore if document is no longer active or permissions policy restricts waitForToolsUntil
    }
  }

  return () => {
    controller.abort();
  };
}

/**
 * Subscribes to WebMCP toolactivated and toolcancel lifecycle events on document.modelContext.
 */
export function subscribeWebMcpLifecycle(handlers: {
  onActivated?: (toolName: string) => void;
  onCancel?: (toolName: string) => void;
}): () => void {
  if (typeof document === "undefined" || !document.modelContext) {
    return () => {};
  }

  const modelContext = document.modelContext;
  const handleActivated = (event: WebMCP.ToolActivatedEvent) => {
    handlers.onActivated?.(event.toolName);
  };
  const handleCancel = (event: WebMCP.ToolCancelEvent) => {
    handlers.onCancel?.(event.toolName);
  };

  modelContext.addEventListener("toolactivated", handleActivated);
  modelContext.addEventListener("toolcancel", handleCancel);

  return () => {
    modelContext.removeEventListener("toolactivated", handleActivated);
    modelContext.removeEventListener("toolcancel", handleCancel);
  };
}
