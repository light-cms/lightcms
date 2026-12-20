
<script lang="ts">
import Blocks from "@lucide/svelte/icons/blocks";
import BookOpen from "@lucide/svelte/icons/book-open";
import GitBranch from "@lucide/svelte/icons/git-branch";
import Info from "@lucide/svelte/icons/info";
import LogIn from "@lucide/svelte/icons/log-in";
import Menu from "@lucide/svelte/icons/menu";
import Trophy from "@lucide/svelte/icons/trophy";
import X from "@lucide/svelte/icons/x";
import { injectSpeedInsights } from "@vercel/speed-insights/sveltekit-next";
import { ModeWatcher } from "mode-watcher";
import {
	getTextDirection,
	locales,
	localizeHref,
	resolveLocaleFromPathname,
	setLocale,
	stripLocaleFromPathname,
} from "#lib/i18n";
import * as m from "#lib/i18n/messages";
import { browser, dev } from "$app/env";
import "./layout.css";

import { Avatar } from "@skeletonlabs/skeleton-svelte";
import { mode } from "mode-watcher";
import { onMount, tick } from "svelte";
import { Toaster } from "svelte-sonner";
import { injectAnalytics } from "#lib/client/vercel-analytics.svelte";
import Carbonbadge from "#lib/components/custom/CarbonBadge.svelte";
import LanguageSwitcher from "#lib/components/custom/LanguageSwitcher.svelte";
import MetaTags from "#lib/components/custom/MetaTags.svelte";
import StarRepoDialog from "#lib/components/custom/StarRepoDialog.svelte";
import ToggleMode from "#lib/components/custom/ToggleMode.svelte";
import Featured from "#lib/components/Featured.svelte";
import {
	DEFAULT_THEME_ID,
	MODE_STORAGE_KEY,
	THEME_STORAGE_KEY,
} from "#lib/themes";
import {
	createGlobalTools,
	registerWebMcpTools,
	subscribeWebMcpLifecycle,
} from "#lib/webmcp";
import { goto } from "$app/navigation";
import { page } from "$app/state";

if (!dev) {
	injectAnalytics({ mode: "production" });
	injectSpeedInsights();
}
let { children, data } = $props();

const session = $derived(data.session);
const user = $derived(data.user);
const userInitial = $derived(
	(user?.name ?? user?.email ?? "U").charAt(0).toUpperCase(),
);
const currentPath = $derived(stripLocaleFromPathname(page.url.pathname));
const isDocs = $derived(currentPath.startsWith("/docs"));
const isCmsActive = $derived(currentPath.startsWith("/cms"));
const isAboutActive = $derived(currentPath === "/about");
const isHallOfFameActive = $derived(currentPath.startsWith("/hall-of-fame"));
const workspaceHref = $derived(session ? "/cms" : "/auth?next=%2Fcms");
const containerMaxWidthClass = $derived(
	isDocs ? "max-w-[1536px]" : "max-w-7xl",
);
const mainContainerClass = $derived(
	isDocs
		? "max-w-[1536px] px-4 sm:px-6 lg:px-8 py-4 sm:py-6"
		: "max-w-7xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-12",
);

function getNavLinkClass(isActive: boolean): string {
	const base = "btn btn-sm min-h-11 gap-2 rounded-xl px-3 text-xs font-bold";
	if (isActive) {
		return `${base} preset-tonal-primary text-primary`;
	}
	return `${base} hover:preset-tonal text-muted-foreground`;
}

$effect(() => {
	const locale = resolveLocaleFromPathname(page.url.pathname);
	setLocale(locale);
	if (browser) {
		document.documentElement.lang = locale;
		document.documentElement.dir = getTextDirection(locale);
	}
});

let posthogClient = $state<typeof import("posthog-js").default | undefined>(
	undefined,
);
let identifiedUserId: string | undefined;
let starDialogOpen = $state(false);
let mobileMenuOpen = $state(false);
let mobileMenuTrigger: HTMLButtonElement | undefined = $state();
let headerElement: HTMLElement | undefined = $state();
let firstMobileNavLink: HTMLAnchorElement | undefined = $state();

async function toggleMobileMenu(): Promise<void> {
	mobileMenuOpen = !mobileMenuOpen;
	if (mobileMenuOpen) {
		await tick();
		firstMobileNavLink?.focus();
	}
}

function handleWindowKeydown(event: KeyboardEvent): void {
	if (event.key === "Escape" && mobileMenuOpen) {
		mobileMenuOpen = false;
		mobileMenuTrigger?.focus();
	}
}

function handleWindowPointerdown(event: PointerEvent): void {
	if (!mobileMenuOpen || !headerElement) {
		return;
	}
	const target = event.target;
	if (target instanceof Node && !headerElement.contains(target)) {
		mobileMenuOpen = false;
	}
}

$effect(() => {
	if (page.url.pathname) {
		mobileMenuOpen = false;
	}
});

function identifyCurrentUser() {
	if (!posthogClient) {
		return;
	}

	if (!user) {
		if (identifiedUserId) {
			posthogClient.reset();
			identifiedUserId = undefined;
		}
		return;
	}

	if (user.id === identifiedUserId) {
		return;
	}

	if (identifiedUserId) {
		posthogClient.reset();
	}

	posthogClient.identify(user.id, {
		email: user.email,
		name: user.name,
	});
	identifiedUserId = user.id;
}

onMount(() => {
	const unregisterGlobalTools = registerWebMcpTools(
		createGlobalTools({
			getDocsSections: () => page.data.sections,
			getLocale: () => resolveLocaleFromPathname(page.url.pathname),
			getCurrentSearch: () => page.url.search,
			localizePath: (path) => localizeHref(path),
			navigate: async (url) => {
				await goto(url);
			},
		}),
	);
	const unsubscribeLifecycle = subscribeWebMcpLifecycle({});

	return () => {
		unregisterGlobalTools();
		unsubscribeLifecycle();
	};
});

onMount(async () => {
	const { isPostHogInitialized } = await import("../hooks.client");
	if (isPostHogInitialized()) {
		posthogClient = (await import("posthog-js")).default;
		identifyCurrentUser();
	}

	const dismissed = localStorage.getItem("lightcms-star-dialog-dismissed");
	if (!dismissed) {
		setTimeout(() => {
			starDialogOpen = true;
		}, 3000);
	}
});

$effect(() => {
	identifyCurrentUser();
});

function _dismissStarDialog() {
	localStorage.setItem("lightcms-star-dialog-dismissed", "true");
	starDialogOpen = false;
}
</script>

<svelte:window onkeydown={handleWindowKeydown} onpointerdown={handleWindowPointerdown} />

<ModeWatcher defaultTheme={DEFAULT_THEME_ID} modeStorageKey={MODE_STORAGE_KEY} themeStorageKey={THEME_STORAGE_KEY} />
<Toaster theme={mode.current} />
<StarRepoDialog bind:open={starDialogOpen} />

<MetaTags />

<div class="min-h-screen bg-background text-foreground transition-colors duration-300">
  <a
    class="fixed left-4 top-2 z-50 inline-flex min-h-11 -translate-y-20 items-center rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-xl transition-transform focus:translate-y-0"
    href="#main-content">{m.skip_to_content()}</a
  >
  <header
    bind:this={headerElement}
    class="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md transition-colors"
  >
    <div
      class="mx-auto flex h-16 {containerMaxWidthClass} items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8"
    >
      <a
        class="group flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-1 py-1 focus-visible:outline-2 focus-visible:outline-primary sm:gap-2.5"
        href={localizeHref("/")}
        aria-label={m.nav_home_label()}
      >
        <span
          class="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-card p-1"
        >
          <img
            src="/logo-mark.png"
            alt="LightCMS logo"
            class="size-full object-contain"
            width="36"
            height="36"
          />
        </span>
        <span
          class="text-xs font-black tracking-wide uppercase text-foreground sm:text-sm"
          >LightCMS</span
        >
      </a>

      <!-- Mobile & tablet actions (< 1024px): Open workspace button and mobile menu toggle -->
      <div class="flex shrink-0 items-center gap-2 lg:hidden">
        <a
          class="btn btn-sm min-h-11 gap-1.5 bg-primary px-3 text-xs font-bold text-primary-foreground"
          href={workspaceHref}
        >
          <span>{m.hero_cta_workspace()}</span>
          <GitBranch size={13} aria-hidden="true" />
        </a>

        <button
          bind:this={mobileMenuTrigger}
          type="button"
          class="btn btn-sm min-h-11 min-w-11 gap-1.5 preset-outlined-surface-200-800 bg-card px-2.5 text-foreground hover:preset-tonal"
          onclick={toggleMobileMenu}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-menu"
        >
          {#if mobileMenuOpen}
            <X size={18} aria-hidden="true" />
          {:else}
            <Menu size={18} aria-hidden="true" />
          {/if}
          <span class="hidden text-xs font-semibold sm:inline">Menu</span>
        </button>
      </div>

      <!-- Desktop nav (>= 1024px) -->
      <nav class="hidden items-center gap-1.5 lg:flex xl:gap-2" aria-label={m.nav_primary_label()}>
        <a
          class={getNavLinkClass(isCmsActive)}
          href={workspaceHref}
          aria-label={m.nav_cms_label()}
          aria-current={isCmsActive ? "page" : undefined}
        >
          <Blocks size={15} aria-hidden="true" />
          <span>{m.nav_cms()}</span>
        </a>
        <a
          class={getNavLinkClass(isDocs)}
          href={localizeHref("/docs/getting-started-with-lightcms")}
          aria-label={m.nav_docs_label()}
          aria-current={isDocs ? "page" : undefined}
        >
          <BookOpen size={15} aria-hidden="true" />
          <span>{m.nav_docs()}</span>
        </a>
        <a
          class={getNavLinkClass(isHallOfFameActive)}
          href={localizeHref("/hall-of-fame")}
          aria-label="Hall of Fame"
          aria-current={isHallOfFameActive ? "page" : undefined}
        >
          <Trophy size={15} aria-hidden="true" />
          <span>Hall of Fame</span>
        </a>
        <a
          class={getNavLinkClass(isAboutActive)}
          href={localizeHref("/about")}
          aria-label={m.nav_about_label()}
          aria-current={isAboutActive ? "page" : undefined}
        >
          <Info size={15} aria-hidden="true" />
          <span>{m.nav_about()}</span>
        </a>

        <span class="vr mx-1 h-5" aria-hidden="true"></span>

        <a
          class="btn btn-sm min-h-11 gap-2 bg-primary px-3.5 text-xs font-bold text-primary-foreground"
          href="/auth"
          aria-label={m.auth_title()}
        >
          {#if session}
            <Avatar class="size-5 shrink-0 border border-primary-foreground/20">
              <Avatar.Fallback class="bg-primary-foreground text-xs font-black text-primary"
                >{userInitial}</Avatar.Fallback
              >
            </Avatar>
            <span>{m.auth_title()}</span>
          {:else}
            <LogIn size={15} aria-hidden="true" />
            <span>{m.error_sign_in()}</span>
          {/if}
        </a>

        <LanguageSwitcher />
        <ToggleMode />
      </nav>
    </div>

    <!-- Mobile & tablet dropdown panel -->
    {#if mobileMenuOpen}
      <nav
        id="mobile-nav-menu"
        aria-label={m.nav_primary_label()}
        class="border-t border-border bg-background px-4 py-3 sm:px-6 lg:hidden"
      >
        <div class="flex flex-col space-y-1.5">
          <a
            bind:this={firstMobileNavLink}
            class={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-accent ${isCmsActive ? "bg-primary/10 text-primary" : ""}`}
            href={workspaceHref}
            aria-current={isCmsActive ? "page" : undefined}
          >
            <Blocks size={16} class="text-primary" aria-hidden="true" />
            <span>{m.nav_cms()}</span>
          </a>
          <a
            class={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-accent ${isDocs ? "bg-primary/10 text-primary" : ""}`}
            href={localizeHref("/docs/getting-started-with-lightcms")}
            aria-current={isDocs ? "page" : undefined}
          >
            <BookOpen size={16} class="text-primary" aria-hidden="true" />
            <span>{m.nav_docs()}</span>
          </a>
          <a
            class={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-accent ${isHallOfFameActive ? "bg-primary/10 text-primary" : ""}`}
            href={localizeHref("/hall-of-fame")}
            aria-label="Hall of Fame"
            aria-current={isHallOfFameActive ? "page" : undefined}
          >
            <Trophy size={16} class="text-primary" aria-hidden="true" />
            <span>Hall of Fame</span>
          </a>
          <a
            class={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-accent ${isAboutActive ? "bg-primary/10 text-primary" : ""}`}
            href={localizeHref("/about")}
            aria-current={isAboutActive ? "page" : undefined}
          >
            <Info size={16} class="text-primary" aria-hidden="true" />
            <span>{m.nav_about()}</span>
          </a>
          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-3">
            <div class="flex flex-wrap items-center gap-2">
              <LanguageSwitcher />
              <ToggleMode />
            </div>
            <a
              class="btn btn-sm min-h-11 gap-2 preset-outlined-surface-200-800 px-3.5 text-xs font-semibold hover:preset-tonal"
              href="/auth"
            >
              {#if session}
                <span>{m.auth_title()}</span>
              {:else}
                <LogIn size={14} aria-hidden="true" />
                <span>{m.error_sign_in()}</span>
              {/if}
            </a>
          </div>
        </div>
      </nav>
    {/if}
  </header>
  <div class="relative">
    <main
      id="main-content"
      class="mx-auto w-full {mainContainerClass} relative z-10"
    >
      {@render children()}
    </main>
  </div>
  <footer class="border-t border-border bg-muted/20 py-8 text-center text-xs text-muted-foreground">
    <div class="mx-auto flex {containerMaxWidthClass} flex-col items-center justify-between gap-4 px-4 sm:px-6 lg:flex-row lg:px-8">
      <div class="flex items-center gap-2 font-bold text-foreground">
        <img
          src="/logo-mark.png"
          alt=""
          width="20"
          height="20"
          class="size-5 rounded-sm object-contain"
        />
        <span>LightCMS</span>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium sm:gap-x-3">
        <a href={localizeHref("/docs/getting-started-with-lightcms")} class="inline-flex min-h-11 items-center px-2 transition-colors hover:text-foreground">{m.nav_docs()}</a>
        <a href={localizeHref("/about")} class="inline-flex min-h-11 items-center px-2 transition-colors hover:text-foreground">{m.nav_about()}</a>
        <a href="https://github.com/light-cms" target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center px-2 transition-colors hover:text-foreground">GitHub</a>
        <a href="https://app.youform.com/forms/smwrhikc" target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center px-2 transition-colors hover:text-foreground">{m.footer_contact()}</a>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-3"><Featured /> <Carbonbadge /></div>
    </div>
  </footer>
</div>

<div style="display:none">
  {#each locales as locale (locale)}
    <a href={localizeHref(page.url.pathname, { locale })}>{locale}</a>
  {/each}
</div>
