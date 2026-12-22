<script lang="ts">
import Calendar from "@lucide/svelte/icons/calendar";
import ChevronDown from "@lucide/svelte/icons/chevron-down";
import ChevronRight from "@lucide/svelte/icons/chevron-right";
import Plus from "@lucide/svelte/icons/plus";
import Trash2 from "@lucide/svelte/icons/trash-2";
import X from "@lucide/svelte/icons/x";
import { Button } from "bits-ui";
import { toast } from "svelte-sonner";

import type {
	FrontmatterRow,
	FrontmatterType,
} from "#lib/components/cms/frontmatter.types";

interface Props {
	rows: FrontmatterRow[];
	onchange?: () => void;
	hiddenKeys?: readonly string[];
}

let { rows = $bindable([]), onchange, hiddenKeys = [] }: Props = $props();

let isCollapsed = $state(false);
let newTagInputs = $state<Record<string, string>>({});

function isHiddenKey(keyName: string): boolean {
	const normalized = keyName.trim().toLowerCase();
	if (normalized.length === 0) {
		return false;
	}
	return hiddenKeys.some(
		(hiddenKey) => hiddenKey.trim().toLowerCase() === normalized,
	);
}

const visibleRows = $derived(rows.filter((row) => !isHiddenKey(row.key)));

function notifyChange(): void {
	if (onchange) {
		onchange();
	}
}

function handleKeyChange(
	row: FrontmatterRow,
	newKey: string,
	inputEl: HTMLInputElement,
): void {
	if (isHiddenKey(newKey)) {
		inputEl.value = row.key;
		toast.info("Preview image is edited in the Preview Image section above.");
		return;
	}
	row.key = newKey;
	notifyChange();
}

function isDuplicateKey(rowId: string, keyName: string): boolean {
	const normalized = keyName.trim().toLowerCase();
	if (normalized.length === 0) {
		return false;
	}
	return rows.some(
		(other) =>
			other.id !== rowId && other.key.trim().toLowerCase() === normalized,
	);
}

function handleTypeChange(
	row: FrontmatterRow,
	targetType: FrontmatterType,
): void {
	if (row.type === targetType) {
		return;
	}

	const prev = row.value;
	row.type = targetType;

	if (targetType === "string") {
		if (typeof prev === "object" && prev !== null) {
			row.value = JSON.stringify(prev);
		} else if (prev !== undefined && prev !== null) {
			row.value = String(prev);
		} else {
			row.value = "";
		}
	} else if (targetType === "number") {
		const parsed = Number(prev);
		if (Number.isNaN(parsed)) {
			row.value = 0;
		} else {
			row.value = parsed;
		}
	} else if (targetType === "boolean") {
		if (typeof prev === "string") {
			row.value = prev.trim().toLowerCase() === "true";
		} else {
			row.value = Boolean(prev);
		}
	} else if (targetType === "array") {
		if (Array.isArray(prev)) {
			row.value = prev.map((item) => String(item));
		} else if (typeof prev === "string" && prev.trim().length > 0) {
			row.value = prev
				.split(",")
				.map((segment) => segment.trim())
				.filter((segment) => segment.length > 0);
		} else {
			row.value = [];
		}
	} else if (targetType === "complex value") {
		if (typeof prev === "object" && prev !== null) {
			row.value = prev;
			row.rawComplexText = JSON.stringify(prev, null, 2);
		} else if (typeof prev === "string") {
			try {
				const parsed = JSON.parse(prev);
				row.value = parsed;
				row.rawComplexText = JSON.stringify(parsed, null, 2);
			} catch {
				row.value = {};
				row.rawComplexText = "{\n  \n}";
			}
		} else {
			row.value = {};
			row.rawComplexText = "{\n  \n}";
		}
	}

	notifyChange();
}

function handleStringValueChange(row: FrontmatterRow, value: string): void {
	row.value = value;
	notifyChange();
}

function handleNumberValueChange(row: FrontmatterRow, value: string): void {
	const parsed = parseFloat(value);
	if (Number.isNaN(parsed)) {
		row.value = 0;
	} else {
		row.value = parsed;
	}
	notifyChange();
}

function handleBooleanValueChange(row: FrontmatterRow, checked: boolean): void {
	row.value = checked;
	notifyChange();
}

function handleComplexValueChange(row: FrontmatterRow, rawText: string): void {
	row.rawComplexText = rawText;
	try {
		row.value = JSON.parse(rawText);
	} catch {
		// Retain user text until valid JSON
	}
	notifyChange();
}

function handleSetDateNow(row: FrontmatterRow): void {
	row.value = new Date().toISOString();
	notifyChange();
}

function addField(): void {
	const newRow: FrontmatterRow = {
		id: crypto.randomUUID(),
		key: "",
		type: "string",
		value: "",
	};
	rows = [...rows, newRow];
	if (isCollapsed) {
		isCollapsed = false;
	}
	notifyChange();
}

function removeField(id: string): void {
	rows = rows.filter((r) => r.id !== id);
	notifyChange();
}

function getArrayItems(row: FrontmatterRow): string[] {
	if (Array.isArray(row.value)) {
		return row.value as string[];
	}
	return [];
}

function addArrayItem(row: FrontmatterRow): void {
	const currentInput = newTagInputs[row.id];
	if (!currentInput) {
		return;
	}
	const trimmed = currentInput.trim();
	if (trimmed.length === 0) {
		return;
	}

	const newItems = trimmed
		.split(",")
		.map((item) => item.trim())
		.filter((item) => item.length > 0);

	const existing = getArrayItems(row);
	row.value = [...existing, ...newItems];
	newTagInputs[row.id] = "";
	notifyChange();
}

function removeArrayItem(row: FrontmatterRow, itemIndex: number): void {
	const existing = getArrayItems(row);
	row.value = existing.filter((_, index) => index !== itemIndex);
	notifyChange();
}

function handleArrayKeyDown(e: KeyboardEvent, row: FrontmatterRow): void {
	if (e.key === "Enter" || e.key === ",") {
		e.preventDefault();
		addArrayItem(row);
	}
}
</script>

<div class="space-y-3 font-sans">
  <div class="flex items-center justify-between">
    <button
      type="button"
      class="group inline-flex items-center gap-2 py-1 text-xs font-bold tracking-wider uppercase text-surface-700-300 hover:text-surface-950-50 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500 rounded"
      onclick={() => (isCollapsed = !isCollapsed)}
      aria-expanded={!isCollapsed}
    >
      {#if isCollapsed}
        <ChevronRight size={14} class="text-surface-700-300 group-hover:text-surface-950-50 transition-colors" />
      {:else}
        <ChevronDown size={14} class="text-surface-700-300 group-hover:text-surface-950-50 transition-colors" />
      {/if}
      <span>FRONTMATTER ({visibleRows.length})</span>
    </button>
  </div>

  {#if !isCollapsed}
    <div class="space-y-2.5">
      {#each visibleRows as row (row.id)}
        {const duplicate = $derived(isDuplicateKey(row.id, row.key))}
        {const isDateKey = $derived(row.key.trim().toLowerCase() === "date")}

        <div class="card preset-outlined-surface-200-800 group flex flex-col gap-2 p-2.5 shadow-2xs sm:flex-row sm:items-center">
          <div class="w-full sm:w-48 sm:shrink-0">
            <input
              type="text"
              value={row.key}
              placeholder="key"
              aria-label="Frontmatter key name"
              class="input field-xs h-9 font-mono font-semibold {duplicate ? 'ring-error-500!' : ''}"
              oninput={(e) => handleKeyChange(row, e.currentTarget.value, e.currentTarget)}
            />
            {#if duplicate}
              <p class="mt-1 text-[10px] text-error-500">Duplicate key name</p>
            {/if}
          </div>
          <div class="relative w-full sm:w-40 sm:shrink-0">
            <select
              value={row.type}
              aria-label={`Type for ${row.key || "field"}`}
              onchange={(e) => handleTypeChange(row, e.currentTarget.value as FrontmatterType)}
              class="select field-xs h-9 appearance-none pl-2.5 pr-8 font-mono"
            >
              <option value="string">string</option>
              <option value="number">number</option>
              <option value="boolean">boolean</option>
              <option value="array">array</option>
              <option value="complex value">complex value</option>
            </select>
            <ChevronDown
              size={14}
              aria-hidden="true"
              class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-surface-700-300"
            />
          </div>
          <div class="min-w-0 flex-1">
            {#if row.type === "string"}
              <div class="flex items-center gap-1.5">
                <input
                  type="text"
                  value={typeof row.value === "string" ? row.value : String(row.value ?? "")}
                  placeholder="value"
                  aria-label={`Value for ${row.key || "field"}`}
                  class="input field-xs h-9"
                  oninput={(e) => handleStringValueChange(row, e.currentTarget.value)}
                />
                {#if isDateKey}
                  <button
                    type="button"
                    class="btn btn-sm preset-outlined-surface-200-800 h-9 shrink-0 gap-1 text-[11px]"
                    title="Set to current date and time"
                    onclick={() => handleSetDateNow(row)}
                  >
                    <Calendar size={12} />
                    <span>Now</span>
                  </button>
                {/if}
              </div>
            {:else if row.type === "number"}
              <input
                type="number"
                value={row.value}
                placeholder="0"
                aria-label={`Numeric value for ${row.key || "field"}`}
                class="input field-xs h-9 w-full font-mono sm:w-44"
                oninput={(e) => handleNumberValueChange(row, e.currentTarget.value)}
              />
            {:else if row.type === "boolean"}
              <label class="flex h-9 cursor-pointer items-center gap-2 px-1">
                <input
                  id={`field-bool-${row.id}`}
                  type="checkbox"
                  class="checkbox"
                  checked={Boolean(row.value)}
                  onchange={(e) => handleBooleanValueChange(row, e.currentTarget.checked)}
                />
                <span class="font-mono text-xs select-none opacity-80">
                  {#if row.value}
                    true
                  {:else}
                    false
                  {/if}
                </span>
              </label>
            {:else if row.type === "array"}
              {const items = $derived(getArrayItems(row))}
              <div class="space-y-2 py-1">
                {#if items.length > 0}
                  <div class="flex flex-wrap items-center gap-1.5">
                    {#each items as item, itemIndex (itemIndex)}
                      <span class="badge preset-tonal gap-1.5 font-mono text-xs">
                        <span>{item}</span>
                        <button
                          type="button"
                          class="hover:text-error-500 transition-colors"
                          onclick={() => removeArrayItem(row, itemIndex)}
                          title={`Remove ${item}`}
                          aria-label={`Remove ${item}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    {/each}
                  </div>
                {/if}

                <div class="flex items-center gap-1.5">
                  <input
                    type="text"
                    bind:value={newTagInputs[row.id]}
                    placeholder="add item..."
                    aria-label={`Add item to ${row.key || "array"}`}
                    class="input field-xs h-7 w-48 font-mono"
                    onkeydown={(e) => handleArrayKeyDown(e, row)}
                  />
                  <button
                    type="button"
                    class="btn btn-xs preset-tonal"
                    onclick={() => addArrayItem(row)}
                  >
                    add item
                  </button>
                </div>
              </div>
            {:else if row.type === "complex value"}
              <textarea
                rows={3}
                value={row.rawComplexText ?? JSON.stringify(row.value, null, 2)}
                placeholder="&#123; ... &#125;"
                aria-label={`Complex JSON value for ${row.key || "field"}`}
                class="textarea field-xs min-h-18 font-mono"
                oninput={(e) => handleComplexValueChange(row, e.currentTarget.value)}
              ></textarea>
            {/if}
          </div>
          <div class="flex shrink-0 items-center justify-end">
            <Button.Root
              type="button"
              class="btn-icon btn-icon-sm hover:preset-tonal-error text-surface-700-300 hover:text-error-500"
              onclick={() => removeField(row.id)}
              title="Delete field"
              aria-label={`Delete ${row.key || "field"}`}
            >
              <Trash2 size={15} />
            </Button.Root>
          </div>
        </div>
      {/each}

      <div>
        <Button.Root
          type="button"
          class="btn btn-sm border border-dashed border-surface-300-700 hover:preset-tonal text-xs font-medium"
          onclick={addField}
        >
          <Plus size={14} />
          <span>Add field</span>
        </Button.Root>
      </div>
    </div>
  {/if}
</div>
