<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import Monitor from "@lucide/svelte/icons/monitor";
import Moon from "@lucide/svelte/icons/moon";
import Sun from "@lucide/svelte/icons/sun";
import {
	mode,
	resetMode,
	setMode,
	setTheme,
	theme,
	userPrefersMode,
} from "mode-watcher";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#lib/components/ui/dropdown-menu";
import * as m from "#lib/i18n/messages";
import type { ModePreference } from "#lib/themes";
import {
	APP_THEMES,
	getThemeById,
	normalizeModePreference,
	normalizeThemeId,
} from "#lib/themes";

const resolvedMode = $derived(mode.current ?? "light");
const preferredMode = $derived(
	normalizeModePreference(userPrefersMode.current),
);
const activeThemeId = $derived(normalizeThemeId(theme.current));
const activeTheme = $derived(getThemeById(activeThemeId));

const isResolvedDark = $derived(resolvedMode === "dark");
const isSystemPreference = $derived(preferredMode === "system");

function selectModePreference(next: ModePreference): void {
	if (next === "system") {
		resetMode();
		return;
	}
	setMode(next);
}

function selectTheme(id: string): void {
	setTheme(id);
}

function isPreferred(value: ModePreference): boolean {
	return preferredMode === value;
}

function isActiveTheme(id: string): boolean {
	return activeThemeId === id;
}

const triggerLabel = $derived(
	`Appearance: ${activeTheme.label}, ${preferredMode} mode`,
);
</script>

<DropdownMenu>
  <DropdownMenuTrigger
    aria-label={triggerLabel}
    title="Change appearance"
    class="btn btn-sm min-h-11 min-w-11 gap-2 text-xs font-semibold hover:preset-tonal"
  >
    <span class="relative flex size-4 items-center justify-center" aria-hidden="true">
      {#if isSystemPreference}
        <Monitor size={16} />
      {:else if isResolvedDark}
        <Moon size={16} />
      {:else}
        <Sun size={16} />
      {/if}
    </span>
    <span class="max-w-24 truncate capitalize">{activeTheme.label}</span>
  </DropdownMenuTrigger>
  <DropdownMenuContent
    align="end"
    class="max-h-96 w-60 overflow-y-auto border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
  >
    <DropdownMenuGroup>
      <DropdownMenuLabel>{m.mode_label()}</DropdownMenuLabel>
      <DropdownMenuItem
        onSelect={() => selectModePreference("light")}
        class="cursor-pointer justify-between text-xs"
      >
        <span class="flex items-center gap-2">
          <Sun size={14} aria-hidden="true" />
          <span>{m.mode_light()}</span>
        </span>
        {#if isPreferred("light")}
          <Check size={14} aria-hidden="true" />
        {/if}
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={() => selectModePreference("dark")}
        class="cursor-pointer justify-between text-xs"
      >
        <span class="flex items-center gap-2">
          <Moon size={14} aria-hidden="true" />
          <span>{m.mode_dark()}</span>
        </span>
        {#if isPreferred("dark")}
          <Check size={14} aria-hidden="true" />
        {/if}
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={() => selectModePreference("system")}
        class="cursor-pointer justify-between text-xs"
      >
        <span class="flex items-center gap-2">
          <Monitor size={14} aria-hidden="true" />
          <span>{m.mode_system()}</span>
        </span>
        {#if isPreferred("system")}
          <Check size={14} aria-hidden="true" />
        {/if}
      </DropdownMenuItem>
    </DropdownMenuGroup>
    <DropdownMenuSeparator />
    <DropdownMenuGroup>
      <DropdownMenuLabel>{m.theme_label()}</DropdownMenuLabel>
      {#each APP_THEMES as item (item.id)}
        <DropdownMenuItem
          onSelect={() => selectTheme(item.id)}
          title={item.description}
          class="cursor-pointer justify-between text-xs"
        >
          <span class="flex min-w-0 flex-1 items-center gap-2">
            <span
              class="size-3 shrink-0 rounded-full border border-surface-300-700"
              style="background-color: var(--color-primary-500)"
              data-theme={item.id}
              aria-hidden="true"
            ></span>
            <span class="truncate">{item.label}</span>
          </span>
          {#if isActiveTheme(item.id)}
            <Check size={14} aria-hidden="true" />
          {/if}
        </DropdownMenuItem>
      {/each}
    </DropdownMenuGroup>
  </DropdownMenuContent>
</DropdownMenu>
