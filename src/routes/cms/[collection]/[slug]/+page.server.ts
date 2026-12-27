import { error, redirect } from "@sveltejs/kit";
import { superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";
import { z } from "zod";
import { createDefaultFrontMatter } from "#lib/components/cms/frontmatter.types";
import { buildEntrySchema } from "#lib/schemas/entry";
import {
  EntryNotFoundError,
  type FrontMatter,
  getCollectionEntry,
  resolvePreviewBranch,
} from "#lib/server/cms";
import { getConfiguredCollection } from "#lib/server/cms-context";
import { normalizeFolder, resolveEntryPath } from "#lib/server/paths";
import type { PageServerLoad } from "./$types";

const INLINE_FRONTMATTER_KEYS = new Set(["title", "slug", "description", "date", "draft", "tags"]);

const RESERVED_FRONTMATTER_KEYS = new Set(["body", "__proto__", "constructor", "prototype"]);

function isAdditionalFrontMatterKey(key: string): boolean {
  const normalized = key.trim().toLowerCase();
  return (
    normalized.length > 0 &&
    !INLINE_FRONTMATTER_KEYS.has(normalized) &&
    !RESERVED_FRONTMATTER_KEYS.has(normalized)
  );
}

function toEntryValue(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return String(value);
  }
  return "";
}

function serializeAdditionalFrontMatter(frontMatter: FrontMatter): string {
  const entries = Object.entries(frontMatter)
    .filter(([key]) => isAdditionalFrontMatterKey(key))
    .map(([key, value]) => ({ key, value: toEntryValue(value) }));
  return JSON.stringify(entries);
}

function buildEditorSchema(
  collection: Parameters<typeof buildEntrySchema>[0],
  options?: { skipRequired?: boolean },
) {
  return z.object({
    ...buildEntrySchema(collection, options).shape,
    additionalFrontMatter: z.string().default("[]"),
  });
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
  if (!locals.session) {
    throw redirect(302, "/auth");
  }

  const { collection, ctx, query, selection } = await getConfiguredCollection(
    locals.session.userId,
    url,
    params.collection,
  );

  const folder = normalizeFolder(url.searchParams.get("folder") ?? "");
  const schema = buildEditorSchema(collection);

  if (params.slug === "new") {
    const emptyFormData = buildEmptyFormData(collection);
    const form = await superValidate(emptyFormData, zod4(schema));
    form.errors = {};

    const initialFrontMatter = createDefaultFrontMatter();
    for (const field of collection.fields) {
      if (field.required && field.name !== "body" && field.name !== "slug") {
        if (!(field.name in initialFrontMatter)) {
          initialFrontMatter[field.name] = emptyFormData[field.name];
        }
      }
    }

    const previewBranch = await resolvePreviewBranch(ctx, selection.branch);

    return {
      isNew: true,
      query,
      collection,
      selection,
      previewBranch,
      folder,
      primaryField: collection.view?.primary ?? collection.fields[0].name,
      entry: {
        slug: String(emptyFormData.slug),
        path: resolveEntryPath(collection.path, folder, `${params.slug}.md`),
        body: "",
        frontMatter: initialFrontMatter as FrontMatter,
      },
      form,
    };
  }

  let entry: Awaited<ReturnType<typeof getCollectionEntry>>;
  try {
    entry = await getCollectionEntry(collection, params.slug, ctx, folder);
  } catch (cause) {
    if (cause instanceof EntryNotFoundError) {
      throw error(404, cause.message);
    }
    throw cause;
  }
  if (!entry.frontMatter.slug) {
    entry.frontMatter.slug = entry.slug;
  }
  const formData = {
    slug: entry.slug,
    body: entry.body,
    ...flattenFrontMatter(collection, entry.frontMatter),
    additionalFrontMatter: serializeAdditionalFrontMatter(entry.frontMatter),
  };
  const form = await superValidate(formData, zod4(schema));

  const previewBranch = await resolvePreviewBranch(ctx, selection.branch);

  return {
    isNew: false,
    query,
    collection,
    selection,
    previewBranch,
    folder,
    primaryField: collection.view?.primary ?? collection.fields[0].name,
    entry,
    form,
  };
};

function buildEmptyFormData(collection: {
  fields: { name: string; type: string; required?: boolean; list?: boolean }[];
}): Record<string, unknown> {
  // Default new-entry date as UTC — matches the ISO 8601 UTC storage format
  // and the UTC-only semantics used for <input type="datetime-local"> here.
  const localNow = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

  const data: Record<string, unknown> = {
    slug: Math.floor(Date.now() / 1000).toString(),
    body: "",
  };

  for (const field of collection.fields) {
    if (field.name === "body" || field.name === "slug") continue;
    if (field.list) {
      data[field.name] = [];
      continue;
    }
    switch (field.type) {
      case "checkbox":
        data[field.name] = false;
        break;
      case "datetime":
        data[field.name] = field.required ? localNow : "";
        break;
      case "number":
        data[field.name] = field.required ? 0 : "";
        break;
      case "json":
        data[field.name] = "";
        break;
      default:
        data[field.name] = "";
    }
  }

  return data;
}
function toDatetimeLocal(value: string): string {
  const spaceUtcMatch = value.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::\d{2})? UTC$/);
  if (spaceUtcMatch) {
    const [, y, m, d, h, min] = spaceUtcMatch;
    const utcDate = new Date(`${y}-${m}-${d}T${h}:${min}:00Z`);
    if (!Number.isNaN(utcDate.getTime())) {
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${y}-${m}-${d}T${pad(utcDate.getUTCHours())}:${pad(utcDate.getUTCMinutes())}`;
    }
  }

  const dateObj = new Date(value);
  if (!Number.isNaN(dateObj.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${dateObj.getUTCFullYear()}-${pad(dateObj.getUTCMonth() + 1)}-${pad(dateObj.getUTCDate())}T${pad(dateObj.getUTCHours())}:${pad(dateObj.getUTCMinutes())}`;
  }

  return value.length >= 16 ? value.slice(0, 16) : value;
}
function flattenFrontMatter(
  collection: { fields: { name: string; type: string; list?: boolean }[] },
  frontMatter: FrontMatter,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of collection.fields) {
    if (field.name === "body" || field.name === "slug") continue;
    const value = frontMatter[field.name];
    if (value === undefined || value === null) {
      if (field.list) {
        result[field.name] = [];
      } else if (field.type === "checkbox") {
        result[field.name] = false;
      } else {
        result[field.name] = "";
      }
      continue;
    }
    if (field.type === "datetime" && typeof value === "string") {
      result[field.name] = toDatetimeLocal(value);
      continue;
    }
    if (field.type === "json") {
      if (typeof value === "string") {
        result[field.name] = value;
      } else {
        try {
          result[field.name] = JSON.stringify(value, null, 2);
        } catch {
          result[field.name] = value;
        }
      }
      continue;
    }
    if (field.type === "number") {
      result[field.name] = value;
      continue;
    }
    if (field.list && Array.isArray(value)) {
      result[field.name] = value;
      continue;
    }
    if (field.list && typeof value === "string") {
      result[field.name] = [value];
      continue;
    }
    if (field.type === "checkbox") {
      result[field.name] = Boolean(value);
      continue;
    }
    result[field.name] = value;
  }
  return result;
}
