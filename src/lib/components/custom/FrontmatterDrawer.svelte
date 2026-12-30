<script lang="ts">
import ArrowDown from "@lucide/svelte/icons/arrow-down";
import ArrowUp from "@lucide/svelte/icons/arrow-up";
import Calendar from "@lucide/svelte/icons/calendar";
import Check from "@lucide/svelte/icons/check";
import Code2 from "@lucide/svelte/icons/code-2";
import Copy from "@lucide/svelte/icons/copy";
import Plus from "@lucide/svelte/icons/plus";
import Search from "@lucide/svelte/icons/search";
import Settings2 from "@lucide/svelte/icons/settings-2";
import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
import Trash2 from "@lucide/svelte/icons/trash-2";
import X from "@lucide/svelte/icons/x";
import { Button, Dialog, Input, Tabs, Textarea } from "bits-ui";
import { toast } from "svelte-sonner";
import type { FrontmatterEntry } from "./frontmatter-drawer.types.ts";

interface Props {
	open?: boolean;
	entries?: FrontmatterEntry[];
	onchange?: () => void;
	/** Keys that are edited inline elsewhere, so the drawer hides them. */
	hiddenKeys?: readonly string[];
}

let {
	open = $bindable(false),
	entries = $bindable([]),
	onchange,
	hiddenKeys = [],
}: Props = $props();

function isHiddenKey(key: string): boolean {
	const normalized = key.trim().toLowerCase();
	return hiddenKeys.some(
		(hiddenKey) => hiddenKey.trim().toLowerCase() === normalized,
	);
}

let searchQuery = $state("");
let newFieldKey = $state("");
let newFieldValue = $state("");
let viewMode = $state<"fields" | "yaml">("fields");
let hasCopiedYaml = $state(false);

const animBackdrop =
	"transition transition-discrete opacity-0 starting:data-[state=open]:opacity-0 data-[state=open]:opacity-100";
const animDrawer =
	"transition transition-discrete opacity-0 translate-x-full starting:data-[state=open]:opacity-0 starting:data-[state=open]:translate-x-full data-[state=open]:opacity-100 data-[state=open]:translate-x-0";

const COMMON_SUGGESTIONS = [
	"title",
	"description",
	"date",
	"draft",
	"tags",
	"keywords",
	"author",
	"preview",
	"image",
	"weight",
] as const;

const unusedSuggestions = $derived.by(() => {
	const existingKeys = new Set(
		entries.map((entry) => entry.key.trim().toLowerCase()),
	);
	return COMMON_SUGGESTIONS.filter(
		(suggestion) =>
			!existingKeys.has(suggestion.toLowerCase()) && !isHiddenKey(suggestion),
	);
});

const visibleEntries = $derived.by(() =>
	entries
		.map((entry, index) => ({ entry, index }))
		.filter(({ entry }) => !isHiddenKey(entry.key)),
);

const filteredEntries = $derived.by(() => {
	const query = searchQuery.trim().toLowerCase();
	if (query.length === 0) {
		return visibleEntries;
	}
	return visibleEntries.filter(({ entry }) => {
		const keyMatches = entry.key.toLowerCase().includes(query);
		const valueMatches = entry.value.toLowerCase().includes(query);
		return keyMatches || valueMatches;
	});
});

function detectValueType(
	value: string,
): "boolean" | "number" | "array" | "object" | "date" | "string" {
	const trimmed = value.trim();
	if (trimmed === "true" || trimmed === "false") {
		return "boolean";
	}
	if (
		trimmed.length > 0 &&
		!Number.isNaN(Number(trimmed)) &&
		!trimmed.startsWith("0x")
	) {
		return "number";
	}
	if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
		return "array";
	}
	if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
		return "object";
	}
	if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
		return "date";
	}
	return "string";
}

function addField(keyToAdd?: string) {
	const resolvedKey = keyToAdd ?? newFieldKey;
	const key = resolvedKey.trim();
	if (key.length === 0) return;

	if (isHiddenKey(key)) {
		toast.info("That field is edited inline in the editor.");
		return;
	}

	const alreadyExists = entries.some(
		(entry) => entry.key.trim().toLowerCase() === key.toLowerCase(),
	);
	if (alreadyExists) {
		toast.error(`"${key}" already exists.`);
		return;
	}

	let initialValue = newFieldValue;
	if (keyToAdd !== undefined && newFieldValue.length === 0) {
		if (key === "draft") {
			initialValue = "false";
		} else if (key === "date") {
			initialValue = new Date().toISOString();
		} else if (key === "tags" || key === "keywords") {
			initialValue = "[]";
		}
	}

	entries = [...entries, { key, value: initialValue }];
	newFieldKey = "";
	newFieldValue = "";
	onchange?.();
}

function removeField(index: number) {
	entries = entries.filter((_, i) => i !== index);
	onchange?.();
}

function moveField(index: number, direction: "up" | "down") {
	// Swap slots in the visible list so hidden (inline) keys keep their position.
	const visibleIndexes = visibleEntries.map((item) => item.index);
	const currentPosition = visibleIndexes.indexOf(index);
	if (currentPosition === -1) return;

	let targetPosition = currentPosition + 1;
	if (direction === "up") {
		targetPosition = currentPosition - 1;
	}
	const targetIndex = visibleIndexes[targetPosition];
	if (targetIndex === undefined) return;

	const updated = [...entries];
	const current = updated[index];
	const target = updated[targetIndex];
	if (current === undefined || target === undefined) return;

	updated[index] = target;
	updated[targetIndex] = current;
	entries = updated;
	onchange?.();
}

function toggleBoolean(index: number) {
	const target = entries[index];
	if (target === undefined) return;
	const isCurrentlyTrue = target.value.trim().toLowerCase() === "true";
	target.value = isCurrentlyTrue ? "false" : "true";
	onchange?.();
}

function setDateNow(index: number) {
	const target = entries[index];
	if (target === undefined) return;
	target.value = new Date().toISOString();
	onchange?.();
}

const yamlPreview = $derived.by(() => {
	if (entries.length === 0) {
		return "# No frontmatter metadata defined\n";
	}
	const lines: string[] = ["---"];
	for (const entry of entries) {
		const trimmedKey = entry.key.trim();
		if (trimmedKey.length === 0) continue;

		const trimmedVal = entry.value.trim();
		const type = detectValueType(trimmedVal);

		if (type === "boolean" || type === "number") {
			lines.push(`${trimmedKey}: ${trimmedVal}`);
		} else if (type === "array") {
			try {
				const parsed = JSON.parse(trimmedVal);
				if (Array.isArray(parsed) && parsed.length > 0) {
					lines.push(`${trimmedKey}:`);
					for (const item of parsed) {
						const formattedItem =
							typeof item === "string" ? JSON.stringify(item) : String(item);
						lines.push(`  - ${formattedItem}`);
					}
				} else {
					lines.push(`${trimmedKey}: []`);
				}
			} catch {
				lines.push(`${trimmedKey}: ${trimmedVal}`);
			}
		} else if (type === "object") {
			lines.push(`${trimmedKey}: ${trimmedVal}`);
		} else {
			const needsQuotes =
				trimmedVal.includes("\n") ||
				trimmedVal.includes(":") ||
				trimmedVal.includes('"') ||
				trimmedVal.includes("#");
			if (needsQuotes) {
				lines.push(`${trimmedKey}: ${JSON.stringify(trimmedVal)}`);
			} else {
				lines.push(`${trimmedKey}: "${trimmedVal}"`);
			}
		}
	}
	lines.push("---");
	return lines.join("\n");
});

async function copyYaml() {
	try {
		await navigator.clipboard.writeText(yamlPreview);
		hasCopiedYaml = true;
		toast.success("YAML copied to clipboard");
		setTimeout(() => {
			hasCopiedYaml = false;
		}, 2000);
	} catch {
		toast.error("Failed to copy YAML");
	}
}
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay
      class="fixed inset-0 z-50 bg-surface-50-950/50 backdrop-blur-xs {animBackdrop}"
    />
    <Dialog.Content
      class="card bg-surface-50-950 fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-lg flex-col rounded-none border-l border-surface-200-800 shadow-2xl outline-none sm:max-w-xl {animDrawer}"
    >
      <!-- Header -->
      <header class="flex items-center justify-between border-b border-surface-200-800 px-6 py-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <Settings2 size={18} class="text-primary-600-400" />
            <Dialog.Title class="text-base font-bold text-surface-950-50">
              Additional Fields
            </Dialog.Title>
            <span class="badge preset-tonal font-mono text-[10px]">
              {visibleEntries.length}
              {visibleEntries.length === 1 ? "field" : "fields"}
            </span>
          </div>
          <Dialog.Description class="text-xs opacity-75">
            Extra YAML metadata beyond the inline fields
          </Dialog.Description>
        </div>

        <div class="flex items-center gap-2">
          <Tabs.Root
            value={viewMode}
            onValueChange={(value) => {
              if (value === "fields" || value === "yaml") {
                viewMode = value;
              }
            }}
          >
            <Tabs.List class="mb-0 flex gap-2 border-b border-surface-200-800">
              <Tabs.Trigger
                value="fields"
                class="btn -mb-px gap-1 rounded-none border-b-2 border-transparent text-xs data-[state=active]:border-surface-950-50 hover:preset-tonal"
              >
                <SlidersHorizontal size={12} />
                Fields
              </Tabs.Trigger>
              <Tabs.Trigger
                value="yaml"
                class="btn -mb-px gap-1 rounded-none border-b-2 border-transparent text-xs data-[state=active]:border-surface-950-50 hover:preset-tonal"
              >
                <Code2 size={12} />
                YAML
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>

          <Dialog.Close
            class="btn-icon btn-icon-sm hover:preset-tonal"
            aria-label="Close frontmatter drawer"
          >
            <X size={16} />
          </Dialog.Close>
        </div>
      </header>

      {#if viewMode === "fields" && visibleEntries.length >= 4}
        <div class="border-b border-surface-200-800 px-6 py-2.5">
          <div class="relative">
            <Search size={14} class="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-60" />
            <Input.Root
              bind:value={searchQuery}
              placeholder="Filter fields by key or value..."
              class="input field-xs pl-8 font-mono"
            />
          </div>
        </div>
      {/if}

      <!-- Drawer Body -->
      <div class="flex-1 overflow-y-auto px-6 py-5 space-y-5">
        {#if viewMode === "fields"}
          <!-- Suggested Fields Chips -->
          {#if unusedSuggestions.length > 0}
            <div class="space-y-2">
              <span class="text-[11px] font-semibold uppercase tracking-wider opacity-70">
                Suggested Additional Fields
              </span>
              <div class="flex flex-wrap gap-1.5">
                {#each unusedSuggestions as suggestion}
                  <Button.Root
                    type="button"
                    class="chip preset-outlined-surface-200-800 hover:preset-tonal-primary font-mono text-xs"
                    onclick={() => addField(suggestion)}
                  >
                    <Plus size={11} />
                    {suggestion}
                  </Button.Root>
                {/each}
              </div>
            </div>
          {/if}

          <!-- Fields List -->
          <div class="space-y-3">
            {#if filteredEntries.length === 0}
              <div
                class="card border border-dashed border-surface-300-700 p-6 text-center text-xs opacity-70"
              >
                {#if searchQuery.trim().length > 0}
                  No fields match "{searchQuery}"
                {:else}
                  No additional fields yet. Add one below.
                {/if}
              </div>
            {:else}
              {#each filteredEntries as { entry, index }, position (index)}
                {const valType = $derived(detectValueType(entry.value))}
                <div class="card preset-outlined-surface-200-800 p-3.5 space-y-2.5">
                  <!-- Row 1: Key, Type Pill, Actions -->
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 flex-1 min-w-0">
                      <Input.Root
                        value={entry.key}
                        placeholder="Key name"
                        class="input field-xs font-mono font-semibold max-w-50"
                        oninput={(event) => {
                          const nextKey = event.currentTarget.value;
                          const normalizedKey = nextKey.trim().toLowerCase();
                          const isDuplicate = entries.some(
                            (other, otherIndex) =>
                              otherIndex !== index &&
                              other.key.trim().toLowerCase() === normalizedKey,
                          );

                          if (isHiddenKey(nextKey) || isDuplicate) {
                            event.currentTarget.value = entry.key;
                            toast.info(
                              isHiddenKey(nextKey)
                                ? "That field is edited inline in the editor."
                                : `"${nextKey}" already exists.`,
                            );
                            return;
                          }

                          entry.key = nextKey;
                          onchange?.();
                        }}
                      />
                      <span
                        class="badge preset-outlined-surface-200-800 text-[10px] font-mono uppercase shrink-0"
                      >
                        {valType}
                      </span>
                    </div>

                    <div class="flex items-center gap-1 shrink-0">
                      <Button.Root
                        type="button"
                        class="btn-icon btn-icon-xs hover:preset-tonal"
                        disabled={position === 0}
                        onclick={() => moveField(index, "up")}
                        title="Move up"
                      >
                        <ArrowUp size={12} />
                      </Button.Root>
                      <Button.Root
                        type="button"
                        class="btn-icon btn-icon-xs hover:preset-tonal"
                        disabled={position === filteredEntries.length - 1}
                        onclick={() => moveField(index, "down")}
                        title="Move down"
                      >
                        <ArrowDown size={12} />
                      </Button.Root>
                      <Button.Root
                        type="button"
                        class="btn-icon btn-icon-xs hover:preset-tonal-error text-error-500"
                        onclick={() => removeField(index)}
                        title="Remove field"
                      >
                        <Trash2 size={12} />
                      </Button.Root>
                    </div>
                  </div>

                  <!-- Row 2: Value Input with Type Helpers -->
                  <div class="space-y-1.5">
                    {#if valType === "boolean"}
                      <div class="flex items-center gap-2">
                        <Button.Root
                          type="button"
                          class="btn btn-sm font-mono font-bold shrink-0 {entry.value
                            .trim()
                            .toLowerCase() === 'true'
                            ? 'preset-filled'
                            : 'preset-tonal'}"
                          onclick={() => toggleBoolean(index)}
                        >
                          {entry.value.trim().toLowerCase() === "true" ? "true" : "false"}
                        </Button.Root>
                        <Input.Root
                          bind:value={entry.value}
                          onValueChange={() => onchange?.()}
                          placeholder="true or false"
                          class="input field-xs font-mono flex-1"
                        />
                      </div>
                    {:else if valType === "date"}
                      <div class="flex items-center gap-2">
                        <Input.Root
                          bind:value={entry.value}
                          onValueChange={() => onchange?.()}
                          placeholder="YYYY-MM-DDTHH:mm:ssZ"
                          class="input field-xs font-mono flex-1"
                        />
                        <Button.Root
                          type="button"
                          class="btn btn-xs preset-outlined-surface-200-800 gap-1 shrink-0"
                          onclick={() => setDateNow(index)}
                          title="Set to current date and time"
                        >
                          <Calendar size={12} />
                          Now
                        </Button.Root>
                      </div>
                    {:else if entry.value.length > 70 || entry.value.includes("\n")}
                      <Textarea.Root
                        bind:value={entry.value}
                        onValueChange={() => onchange?.()}
                        placeholder="Value..."
                        rows={3}
                        class="textarea field-xs font-mono resize-y"
                      />
                    {:else}
                      <Input.Root
                        bind:value={entry.value}
                        onValueChange={() => onchange?.()}
                        placeholder="Value..."
                        class="input field-xs font-mono"
                      />
                    {/if}
                  </div>
                </div>
              {/each}
            {/if}
          </div>

          <!-- Add Field Form -->
          <div class="card border border-dashed border-surface-300-700 p-4 space-y-3">
            <div class="text-xs font-bold flex items-center gap-1.5">
              <Plus size={14} class="text-primary-600-400" />
              Add Custom Field
            </div>
            <div class="space-y-2">
              <Input.Root
                bind:value={newFieldKey}
                placeholder="Field key (e.g. author, image, weight)"
                class="input field-xs font-mono"
                onkeydown={(event) => {
                  if (event.key === "Enter" && newFieldKey.trim().length > 0) {
                    event.preventDefault();
                    addField();
                  }
                }}
              />
              <Input.Root
                bind:value={newFieldValue}
                placeholder="Field value..."
                class="input field-xs font-mono"
                onkeydown={(event) => {
                  if (event.key === "Enter" && newFieldKey.trim().length > 0) {
                    event.preventDefault();
                    addField();
                  }
                }}
              />
              <Button.Root
                type="button"
                class="btn btn-sm preset-outlined-surface-200-800 w-full gap-1.5 font-semibold"
                onclick={() => addField()}
                disabled={newFieldKey.trim().length === 0}
              >
                <Plus size={14} /> Add Field
              </Button.Root>
            </div>
          </div>
        {:else}
          <!-- YAML Mode -->
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium opacity-75">Generated YAML preview</span>
              <Button.Root
                type="button"
                class="btn btn-xs preset-outlined-surface-200-800 gap-1.5"
                onclick={copyYaml}
              >
                {#if hasCopiedYaml}
                  <Check size={12} class="text-success-500" />
                  Copied
                {:else}
                  <Copy size={12} />
                  Copy YAML
                {/if}
              </Button.Root>
            </div>
            <pre
              class="card preset-tonal p-4 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap select-all"
              >{yamlPreview}</pre>
          </div>
        {/if}
      </div>

      <!-- Footer -->
      <footer class="flex items-center justify-between border-t border-surface-200-800 px-6 py-3.5">
        <span class="text-[11px] opacity-70">Changes sync automatically</span>
        <Button.Root
          type="button"
          class="btn btn-sm preset-filled font-semibold"
          onclick={() => (open = false)}
        >
          Done
        </Button.Root>
      </footer>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
