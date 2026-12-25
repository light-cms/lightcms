import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { isTableGripSelected } from "./dom-utils";

class FakeNode {
  parentElement: FakeElement | null = null;
}

class FakeElement extends FakeNode {
  constructor(
    // private readonly tagName: string,
    private readonly selectedSelectors: Set<string> = new Set(),
  ) {
    super();
  }

  closest(selector: string): FakeElement | null {
    const tags = selector.split(",").map((part) => part.trim().toUpperCase());
    const findMatch = (node: FakeElement | null): FakeElement | null => {
      if (!node) return null;
      if (tags.includes(node.tagName)) return node;
      return findMatch(node.parentElement);
    };
    return findMatch(this);
  }

  querySelector(selector: string): object | null {
    return this.selectedSelectors.has(selector) ? {} : null;
  }
}

const originalElement = globalThis.Element;

beforeEach(() => {
  Object.assign(globalThis, { Element: FakeElement });
});

afterEach(() => {
  Object.assign(globalThis, { Element: originalElement });
});

describe("isTableGripSelected", () => {
  it("returns false for null or undefined", () => {
    expect(isTableGripSelected(null)).toBe(false);
    expect(isTableGripSelected(undefined)).toBe(false);
  });

  it("handles non-Element Text nodes inside a paragraph outside a table without throwing", () => {
    const paragraph = new FakeElement("P");
    const textNode = new FakeNode();
    textNode.parentElement = paragraph;

    expect(isTableGripSelected(textNode as unknown as Node)).toBe(false);
  });

  it("handles non-Element Text nodes with no parentElement", () => {
    const detachedText = new FakeNode();

    expect(isTableGripSelected(detachedText as unknown as Node)).toBe(false);
  });

  it("returns false for a Text node inside a cell with no selected grip", () => {
    const cell = new FakeElement("TD");
    const paragraph = new FakeElement("P");
    paragraph.parentElement = cell;
    const textNode = new FakeNode();
    textNode.parentElement = paragraph;

    expect(isTableGripSelected(textNode as unknown as Node)).toBe(false);
  });

  it("returns true for a Text node inside a cell with a selected column grip", () => {
    const cell = new FakeElement("TH", new Set(["a.grip-column.selected"]));
    const paragraph = new FakeElement("P");
    paragraph.parentElement = cell;
    const textNode = new FakeNode();
    textNode.parentElement = paragraph;

    expect(isTableGripSelected(textNode as unknown as Node)).toBe(true);
  });

  it("returns true for an Element inside a cell with a selected row grip", () => {
    const cell = new FakeElement("TD", new Set(["a.grip-row.selected"]));
    const paragraph = new FakeElement("P");
    paragraph.parentElement = cell;

    expect(isTableGripSelected(paragraph as unknown as Node)).toBe(true);
  });
});
