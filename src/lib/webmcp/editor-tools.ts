import type { WebMCP } from "webmcp-types";
import { createWebMcpError, truncateString, WEBMCP_MAX_OUTPUT_CHARS } from "./registry";

export type EditorViewMode = "rich" | "markdown" | "raw";

export interface EditorStateSnapshot {
  path: string;
  filename: string;
  repository: string;
  branch: string | null;
  isMarkdown: boolean;
  mode: EditorViewMode;
  hasUnsavedChanges: boolean;
  wordCount: number;
  requiredFields: readonly string[];
  frontmatter: Record<string, unknown>;
  body: string;
}

export interface EditorUpdateInput {
  frontmatter?: Record<string, unknown>;
  mode?: "rich" | "markdown";
  body?: string;
  appendBody?: string;
}

export interface EditorSaveResult {
  ok: boolean;
  error?: string;
}

export interface EditorToolsDeps {
  isDemo?: boolean;
  canDraftWithAi: () => boolean;
  getSnapshot: () => EditorStateSnapshot;
  applyUpdate: (update: EditorUpdateInput) => Promise<EditorStateSnapshot>;
  generateDraft: (
    prompt: string,
    insertMode: "append" | "replace",
  ) => Promise<{
    addedChars: number;
    snapshot: EditorStateSnapshot;
  }>;
  saveEntry: () => Promise<EditorSaveResult>;
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.floor(value);
  if (rounded < min) {
    return min;
  }
  if (rounded > max) {
    return max;
  }
  return rounded;
}

function fitFrontmatterForBudget(
  frontmatter: Record<string, unknown>,
  maxFrontmatterChars: number,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(frontmatter)) {
    const candidateValue = typeof val === "string" ? truncateString(val, 160) : val;
    const candidate = { ...result, [key]: candidateValue };
    if (JSON.stringify(candidate).length > maxFrontmatterChars) {
      break;
    }
    result[key] = candidateValue;
  }
  return result;
}

export function createEditorTools(deps: EditorToolsDeps): WebMCP.ModelContextTool[] {
  const getEditorStateTool: WebMCP.ModelContextTool = {
    name: "get_editor_state",
    description:
      "Reads the active file metadata, frontmatter, editor mode, unsaved status, and paginated body content. Use when inspecting the currently open entry or file.",
    inputSchema: {
      type: "object",
      properties: {
        body_offset: {
          type: "integer",
          minimum: 0,
          description: "Character offset into the document body (defaults to 0)",
        },
        body_limit: {
          type: "integer",
          minimum: 1,
          maximum: 900,
          description: "Maximum body characters to return up to 900 (defaults to 700)",
        },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        filename: { type: "string" },
        repository: { type: "string" },
        branch: { type: ["string", "null"] },
        is_markdown: { type: "boolean" },
        mode: { type: "string", enum: ["rich", "markdown", "raw"] },
        has_unsaved_changes: { type: "boolean" },
        word_count: { type: "integer" },
        required_fields: {
          type: "array",
          items: { type: "string" },
        },
        frontmatter: { type: "object" },
        body_excerpt: { type: "string" },
        body_length: { type: "integer" },
        body_truncated: { type: "boolean" },
        next_offset: { type: ["integer", "null"] },
      },
      required: [
        "path",
        "filename",
        "repository",
        "is_markdown",
        "mode",
        "has_unsaved_changes",
        "word_count",
        "required_fields",
        "frontmatter",
        "body_excerpt",
        "body_length",
        "body_truncated",
        "next_offset",
      ],
    },
    annotations: {
      readOnlyHint: true,
      untrustedContentHint: true,
    },
    execute(input) {
      const snapshot = deps.getSnapshot();
      const bodyLength = snapshot.body.length;
      const offset = clampInt(input.body_offset, 0, 0, bodyLength);
      let limit = clampInt(input.body_limit, 700, 1, 900);

      const safeFrontmatter = snapshot.isMarkdown
        ? fitFrontmatterForBudget(snapshot.frontmatter, 420)
        : {};

      const buildResponse = (excerptLimit: number) => {
        const end = Math.min(bodyLength, offset + excerptLimit);
        const excerpt = snapshot.body.slice(offset, end);
        const truncated = end < bodyLength;
        return {
          path: snapshot.path,
          filename: snapshot.filename,
          repository: snapshot.repository,
          branch: snapshot.branch,
          is_markdown: snapshot.isMarkdown,
          mode: snapshot.mode,
          has_unsaved_changes: snapshot.hasUnsavedChanges,
          word_count: snapshot.wordCount,
          required_fields: [...snapshot.requiredFields],
          frontmatter: safeFrontmatter,
          body_excerpt: excerpt,
          body_length: bodyLength,
          body_truncated: truncated,
          next_offset: truncated ? end : null,
        };
      };

      let payload = buildResponse(limit);
      while (JSON.stringify(payload).length > WEBMCP_MAX_OUTPUT_CHARS && limit > 0) {
        limit = Math.max(0, limit - 100);
        payload = buildResponse(limit);
      }

      return payload;
    },
  };

  const updateEditorContentTool: WebMCP.ModelContextTool = {
    name: "update_editor_content",
    description:
      "Updates frontmatter values, switches editor view mode, or replaces or appends body content in the active draft. Use when editing the currently open post or file before saving.",
    inputSchema: {
      type: "object",
      properties: {
        frontmatter: {
          type: "object",
          description: "Key-value frontmatter updates to merge into existing metadata",
        },
        mode: {
          type: "string",
          enum: ["rich", "markdown"],
          description: "Optional editor mode switch for Markdown files",
        },
        body: {
          type: "string",
          description: "Full replacement text for the document body",
        },
        append_body: {
          type: "string",
          description: "Text to append to the end of the current document body",
        },
      },
    },
    async execute(input) {
      const snapshot = deps.getSnapshot();
      const mode = input.mode;
      if (mode !== undefined) {
        if (mode !== "rich" && mode !== "markdown") {
          let modeLabel = JSON.stringify(mode);
          if (typeof mode === "string") {
            modeLabel = mode;
          }
          return createWebMcpError(`Unsupported editor mode "${modeLabel}".`, "INVALID_MODE", true);
        }
        if (!snapshot.isMarkdown) {
          return createWebMcpError(
            "Rich text and markdown modes are only available for Markdown files.",
            "UNSUPPORTED_MODE",
            true,
          );
        }
      }

      if (input.body !== undefined && input.append_body !== undefined) {
        return createWebMcpError(
          "Provide either body or append_body, not both.",
          "CONFLICTING_BODY_INPUT",
          true,
        );
      }

      const frontmatterUpdates =
        typeof input.frontmatter === "object" &&
        input.frontmatter !== null &&
        !Array.isArray(input.frontmatter)
          ? (input.frontmatter as Record<string, unknown>)
          : undefined;

      if (frontmatterUpdates && !snapshot.isMarkdown) {
        return createWebMcpError(
          "Frontmatter updates are only supported on Markdown files.",
          "FRONTMATTER_UNSUPPORTED",
          true,
        );
      }

      const hasBody = typeof input.body === "string";
      const hasAppend = typeof input.append_body === "string";
      if (!frontmatterUpdates && mode === undefined && !hasBody && !hasAppend) {
        return createWebMcpError(
          "Provide at least one field to update (frontmatter, mode, body, or append_body).",
          "EMPTY_UPDATE",
          true,
        );
      }

      const nextSnapshot = await deps.applyUpdate({
        frontmatter: frontmatterUpdates,
        mode: mode as "rich" | "markdown" | undefined,
        body: hasBody ? (input.body as string) : undefined,
        appendBody: hasAppend ? (input.append_body as string) : undefined,
      });

      return {
        status: "updated",
        path: nextSnapshot.path,
        mode: nextSnapshot.mode,
        has_unsaved_changes: nextSnapshot.hasUnsavedChanges,
        word_count: nextSnapshot.wordCount,
        updated_keys: frontmatterUpdates ? Object.keys(frontmatterUpdates) : [],
      };
    },
  };

  const draftEditorContentTool: WebMCP.ModelContextTool = {
    name: "draft_editor_content",
    description:
      "Generates AI-drafted text from a prompt and inserts it into the active editor draft without saving. Use when the user asks to write or expand draft content using AI.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: {
          type: "string",
          description: "Instructions for the content to generate",
        },
        insert_mode: {
          type: "string",
          enum: ["append", "replace"],
          description: "Whether to append to or replace existing body content (defaults to append)",
        },
      },
      required: ["prompt"],
    },
    async execute(input, { signal }) {
      if (!deps.canDraftWithAi()) {
        return createWebMcpError(
          "AI content generation is not configured for this editor view.",
          "AI_UNAVAILABLE",
          false,
        );
      }

      const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
      if (prompt.length === 0) {
        return createWebMcpError("Prompt is required for AI drafting.", "MISSING_PROMPT", true);
      }

      const insertMode = input.insert_mode === "replace" ? "replace" : "append";
      if (signal.aborted) {
        return createWebMcpError("AI drafting cancelled.", "CANCELLED", true);
      }

      try {
        const { addedChars, snapshot } = await deps.generateDraft(prompt, insertMode);
        return {
          status: "drafted",
          insert_mode: insertMode,
          added_chars: addedChars,
          word_count: snapshot.wordCount,
          has_unsaved_changes: snapshot.hasUnsavedChanges,
        };
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "AI drafting failed.";
        return createWebMcpError(message, "AI_DRAFT_FAILED", true);
      }
    },
  };

  const saveEditorEntryTool: WebMCP.ModelContextTool = {
    name: "save_editor_entry",
    description:
      "Validates required frontmatter fields and saves the active editor draft to the repository. Use when the user confirms they are ready to commit or save their edits.",
    inputSchema: {
      type: "object",
      properties: {},
    },
    ...(deps.isDemo ? {} : { annotations: { consequentialHint: true } }),
    async execute(_input, { signal }) {
      if (signal.aborted) {
        return createWebMcpError("Save cancelled.", "CANCELLED", true);
      }

      const result = await deps.saveEntry();
      if (!result.ok) {
        const message = result.error ?? "Save failed.";
        const isMissingField = message.toLowerCase().includes("required");
        return createWebMcpError(
          message,
          isMissingField ? "MISSING_REQUIRED_FIELD" : "SAVE_FAILED",
          true,
        );
      }

      const snapshot = deps.getSnapshot();
      return {
        status: "saved",
        path: snapshot.path,
        has_unsaved_changes: snapshot.hasUnsavedChanges,
      };
    },
  };

  return [getEditorStateTool, updateEditorContentTool, draftEditorContentTool, saveEditorEntryTool];
}
