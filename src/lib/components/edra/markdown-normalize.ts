import type { JSONContent } from "@tiptap/core";
import type { NodeType, Schema } from "@tiptap/pm/model";

function isBlockNode(node: JSONContent, schema: Schema): boolean {
  if (!node.type) {
    return false;
  }
  return schema.nodes[node.type]?.isBlock ?? false;
}

function stripDisallowedMarks(
  node: JSONContent,
  schema: Schema,
  parentType: NodeType | null,
): JSONContent {
  if (!parentType || !node.marks || node.marks.length === 0) {
    return node;
  }

  const allowedMarks = node.marks.filter((mark) => {
    const markType = mark.type ? schema.marks[mark.type] : undefined;
    return markType ? parentType.allowsMarkType(markType) : false;
  });

  if (allowedMarks.length === node.marks.length) {
    return node;
  }

  const { marks: _removed, ...rest } = node;
  return allowedMarks.length > 0 ? { ...rest, marks: allowedMarks } : rest;
}

function trimBoundaryNewlines(
  inlineNodes: JSONContent[],
  trimStart: boolean,
  trimEnd: boolean,
): JSONContent[] {
  const result = inlineNodes.map((node) => ({ ...node }));

  if (
    trimStart &&
    result.length > 0 &&
    result[0].type === "text" &&
    typeof result[0].text === "string"
  ) {
    const trimmed = result[0].text.replace(/^\n+/, "");
    if (trimmed.length === 0) {
      result.shift();
    } else {
      result[0].text = trimmed;
    }
  }

  if (
    trimEnd &&
    result.length > 0
  ) {
    const lastNode = result[result.length - 1];
    if (lastNode?.type === "text" && typeof lastNode.text === "string") {
      const trimmed = lastNode.text.replace(/\n+$/, "");
      if (trimmed.length === 0) {
        result.pop();
      } else {
        lastNode.text = trimmed;
      }
    }
  }

  return result;
}

function splitInlineContainer(
  node: JSONContent,
  schema: Schema,
  parentType: NodeType | null,
): JSONContent[] {
  const children = node.content;
  if (!children || children.length === 0) {
    return [node];
  }

  if (!children.some((child) => isBlockNode(child, schema))) {
    return [node];
  }

  const output: JSONContent[] = [];
  let inlineRun: JSONContent[] = [];
  let precededByBlock = false;

  const flushInlineRun = (followedByBlock: boolean) => {
    const trimmed = trimBoundaryNewlines(inlineRun, precededByBlock, followedByBlock);
    if (trimmed.length > 0) {
      output.push({ ...node, content: trimmed });
    }
    inlineRun = [];
  };

  for (const child of children) {
    if (isBlockNode(child, schema)) {
      flushInlineRun(true);
      output.push(...normalizeBlockNode(child, schema, parentType));
      precededByBlock = true;
    } else {
      inlineRun.push(child);
    }
  }

  flushInlineRun(false);

  return output;
}

function normalizeCalloutChildren(
  children: JSONContent[],
  schema: Schema,
): { inside: JSONContent[]; lifted: JSONContent[] } {
  const inside: JSONContent[] = [];
  const lifted: JSONContent[] = [];

  for (const child of children) {
    if (child.type === "paragraph") {
      inside.push(child);
    } else if (child.type === "heading") {
      inside.push({
        type: "paragraph",
        content: child.content ?? [],
      });
    } else if (isBlockNode(child, schema)) {
      lifted.push(child);
    }
  }

  if (inside.length === 0) {
    inside.push({ type: "paragraph", content: [] });
  }

  return { inside, lifted };
}

function normalizeBlockChildren(
  children: JSONContent[],
  schema: Schema,
  parentType: NodeType | null,
): JSONContent[] {
  const normalized: JSONContent[] = [];
  for (const child of children) {
    normalized.push(...normalizeBlockNode(child, schema, parentType));
  }
  return normalized;
}

function normalizeBlockNode(
  node: JSONContent,
  schema: Schema,
  parentType: NodeType | null,
): JSONContent[] {
  const sanitized = stripDisallowedMarks(node, schema, parentType);
  if (!sanitized.type) {
    return [sanitized];
  }

  const nodeType = schema.nodes[sanitized.type] ?? null;
  if (nodeType?.inlineContent) {
    return splitInlineContainer(sanitized, schema, parentType);
  }

  if (!Array.isArray(sanitized.content)) {
    return [sanitized];
  }

  let children = normalizeBlockChildren(sanitized.content, schema, nodeType);

  if (sanitized.type === "listItem" || sanitized.type === "taskItem") {
    if (children.length === 0 || children[0]?.type !== "paragraph") {
      children = [{ type: "paragraph", content: [] }, ...children];
    }
    return [{ ...sanitized, content: children }];
  }

  if (sanitized.type === "callout") {
    const { inside, lifted } = normalizeCalloutChildren(children, schema);
    return [{ ...sanitized, content: inside }, ...lifted];
  }

  return [{ ...sanitized, content: children }];
}

export function normalizeParsedMarkdownDoc(doc: JSONContent, schema: Schema): JSONContent {
  if (!doc || typeof doc !== "object") {
    return doc;
  }
  const [normalized] = normalizeBlockNode(doc, schema, null);
  return normalized ?? doc;
}
