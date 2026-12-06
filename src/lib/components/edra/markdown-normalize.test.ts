import { getSchema } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { MarkdownManager } from "@tiptap/markdown";
import { EditorState } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { describe, expect, it } from "vite-plus/test";
import { normalizeParsedMarkdownDoc } from "./markdown-normalize";
import { LinkExtended } from "./tiptap/extensions/link/LinkExtended";

const extensions = [
  StarterKit.configure({
    link: false,
  }),
  LinkExtended,
  Image,
  TaskList,
  TaskItem.configure({ nested: true }),
];

const schema = getSchema(extensions);
const markdownManager = new MarkdownManager({ extensions });

function parseAndCheck(markdown: string) {
  const rawJson = markdownManager.parse(markdown);
  const normalizedJson = normalizeParsedMarkdownDoc(rawJson, schema);
  const doc = schema.nodeFromJSON(normalizedJson);
  doc.check();
  return { rawJson, normalizedJson, doc };
}

describe("normalizeParsedMarkdownDoc", () => {
  it("unwraps linked images and avoids attaching link marks to block image nodes", () => {
    const { normalizedJson, doc } = parseAndCheck(
      "[![thumb](https://example.com/a.png)](https://example.com)",
    );

    expect(normalizedJson).toEqual({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: {
            src: "https://example.com/a.png",
            title: null,
            alt: "thumb",
            href: "https://example.com",
          },
        },
      ],
    });
    expect(doc.childCount).toBe(1);
    expect(doc.firstChild?.type.name).toBe("image");
  });

  it("splits paragraphs containing an image and text so text edits do not fail contentMatchAt", () => {
    const { doc } = parseAndCheck("![alt](https://example.com/a.png)\nsome teh typo");

    let from = -1;
    let to = -1;
    doc.descendants((node, pos) => {
      if (node.isText && node.text?.includes("teh")) {
        const offset = node.text.indexOf("teh");
        from = pos + offset;
        to = from + 3;
      }
    });

    expect(from).toBeGreaterThan(-1);
    const state = EditorState.create({ doc, schema });
    const nextTr = state.tr.insertText("the", from, to);
    expect(nextTr.doc.textBetween(0, nextTr.doc.content.size, " ")).toContain("some the typo");
  });

  it("splits inline text before and after an image inside the same paragraph", () => {
    const { normalizedJson } = parseAndCheck("Hello ![alt](https://example.com/a.png) world");

    expect(normalizedJson.content).toEqual([
      {
        type: "paragraph",
        content: [{ type: "text", text: "Hello " }],
      },
      {
        type: "image",
        attrs: {
          src: "https://example.com/a.png",
          title: null,
          alt: "alt",
        },
      },
      {
        type: "paragraph",
        content: [{ type: "text", text: " world" }],
      },
    ]);
  });

  it("extracts block images out of headings without violating heading content", () => {
    const { normalizedJson } = parseAndCheck("# Title ![alt](https://example.com/a.png)");

    expect(normalizedJson.content).toEqual([
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "Title " }],
      },
      {
        type: "image",
        attrs: {
          src: "https://example.com/a.png",
          title: null,
          alt: "alt",
        },
      },
    ]);
  });

  it("preserves a leading paragraph in list items when a list item contains an image", () => {
    const { doc } = parseAndCheck("- ![alt](https://example.com/a.png)\n  item text");
    expect(doc.firstChild?.type.name).toBe("bulletList");
  });

  it("keeps empty doc content array unchanged", () => {
    const rawJson = markdownManager.parse("");
    const normalizedJson = normalizeParsedMarkdownDoc(rawJson, schema);
    expect(normalizedJson).toEqual({ type: "doc", content: [] });
  });
});
