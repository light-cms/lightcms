import type { Extensions } from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Mathematics from "@tiptap/extension-mathematics";
import Subscript from "@tiptap/extension-subscript";
import SuperScript from "@tiptap/extension-superscript";
import TextAlign from "@tiptap/extension-text-align";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import Typography from "@tiptap/extension-typography";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { normalizeParsedMarkdownDoc } from "./markdown-normalize.ts";
import strings from "./strings.ts";
import { InlineAutocomplete } from "./tiptap/extensions/autocomplete/index.ts";
import {
  Audio,
  ColorHighlighter,
  LinkExtended,
  SelectAcrossAtoms,
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "./tiptap/index.ts";

const MarkdownNormalized = Markdown.extend({
  onBeforeCreate(event) {
    this.parent?.(event);
    const manager = this.editor.markdown;
    if (!manager) {
      return;
    }

    const schema = this.editor.schema;
    const originalParse = manager.parse.bind(manager);
    manager.parse = (markdown: string) =>
      normalizeParsedMarkdownDoc(originalParse(markdown), schema);

    if (
      this.editor.options.content &&
      typeof this.editor.options.content === "object" &&
      !Array.isArray(this.editor.options.content) &&
      this.editor.options.content.type === "doc"
    ) {
      this.editor.options.content = normalizeParsedMarkdownDoc(this.editor.options.content, schema);
    }
  },
});

export interface DefaultExtensionsOptions {
  undoRedo?: boolean;
}

export function getDefaultExtensions(options: DefaultExtensionsOptions = {}): Extensions {
  const { undoRedo = true } = options;
  return [
    StarterKit.configure({
      undoRedo: undoRedo ? undefined : false,
      orderedList: {
        HTMLAttributes: {
          class: "list-decimal",
        },
      },
      bulletList: {
        HTMLAttributes: {
          class: "list-disc",
        },
      },
      heading: {
        levels: [1, 2, 3, 4],
      },
      link: false,
      codeBlock: false,
    }),
    LinkExtended.configure({
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      HTMLAttributes: {
        target: "_blank",
        rel: "noopener noreferrer nofollow",
      },
    }),
    Audio,
    CharacterCount,
    Highlight.configure({
      multicolor: true,
    }),
    Placeholder.configure({
      emptyEditorClass: "is-empty",
      placeholder: ({ node }) => {
        if (node.type.name === "heading") {
          return strings.editor.headingPlaceholder;
        }
        if (node.type.name === "paragraph") {
          return strings.editor.paragraphPlaceholder;
        }
        return "";
      },
    }),
    Color,
    Subscript,
    SuperScript,
    Typography,
    ColorHighlighter,
    TextStyle,
    FontSize,
    TextAlign.configure({
      types: ["heading", "paragraph"],
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    // SearchAndReplace,
    Table,
    TableHeader,
    TableRow,
    TableCell,
    MarkdownNormalized,
    Mathematics.configure({
      // Options for the KaTeX renderer. See here: https://katex.org/docs/options.html
      katexOptions: {
        throwOnError: true, // don't throw an error if the LaTeX code is invalid
        macros: {
          "\\R": "\\mathbb{R}", // add a macro for the real numbers
          "\\N": "\\mathbb{N}", // add a macro for the natural numbers
        },
      },
    }),
    SelectAcrossAtoms,
    InlineAutocomplete,
  ] as Extensions;
}

export default getDefaultExtensions();
