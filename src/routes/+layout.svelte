
<script lang="ts">
import Blocks from "@lucide/svelte/icons/blocks";
import BookOpen from "@lucide/svelte/icons/book-open";
import GitBranch from "@lucide/svelte/icons/git-branch";
import Info from "@lucide/svelte/icons/info";
import LogIn from "@lucide/svelte/icons/log-in";
import Menu from "@lucide/svelte/icons/menu";
import Newspaper from "@lucide/svelte/icons/newspaper";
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
import { SITE } from "#lib/seo";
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
	const base =
		"inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors";
	if (isActive) {
		return `${base} text-foreground font-semibold bg-accent/60`;
	}
	return `${base} text-muted-foreground hover:text-foreground hover:bg-accent/40`;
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
    class="sticky top-0 z-50 border-b border-border/80 bg-background/90 backdrop-blur-md transition-colors"
  >
    <div
      class="mx-auto flex h-16 {containerMaxWidthClass} items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
    >
      <div class="flex min-w-0 items-center gap-6">
        <a
          class="group flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-2 focus-visible:outline-primary"
          href={localizeHref("/")}
          aria-label={m.nav_home_label()}
        >
          <span
            class="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-card p-1"
          >
            <img
              src="/logo-mark.png"
              alt="LightCMS logo"
              class="size-full object-contain"
              width="32"
              height="32"
            />
          </span>
          <span class="text-sm font-bold tracking-tight text-foreground">
            LightCMS
          </span>
        </a>

        <!-- Desktop primary links (>= 1024px) -->
        <nav class="hidden items-center gap-1 lg:flex" aria-label={m.nav_primary_label()}>

          <a
            class={getNavLinkClass(isCmsActive)}
            href={workspaceHref}
            aria-label={m.nav_cms_label()}
            aria-current={isCmsActive ? "page" : undefined}
          >
            {m.nav_cms()}
          </a>
          <a
            class={getNavLinkClass(isDocs)}
            href={localizeHref("/docs/getting-started-with-lightcms")}
            aria-label={m.nav_docs_label()}
            aria-current={isDocs ? "page" : undefined}
          >
            {m.nav_docs()}
          </a>
          <a
            class={getNavLinkClass(isHallOfFameActive)}
            href={localizeHref("/hall-of-fame")}
            aria-label="Hall of Fame"
            aria-current={isHallOfFameActive ? "page" : undefined}
          >
            Hall of Fame
          </a>
          <a
            class={getNavLinkClass(false)}
            href={SITE.blogUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {m.blog_banner_cta()}
          </a>
          <a
            class={getNavLinkClass(isAboutActive)}
            href={localizeHref("/about")}
            aria-label={m.nav_about_label()}
            aria-current={isAboutActive ? "page" : undefined}
          >
            {m.nav_about()}
          </a>
          <a
            class={getNavLinkClass(false)}
            href={SITE.repository}
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
        </nav>
      </div>

      <!-- Mobile & tablet actions (< 1024px): Open workspace button and mobile menu toggle -->
      <div class="flex shrink-0 items-center gap-2 lg:hidden">
        <a
          class="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          href={workspaceHref}
        >
          <span>{m.hero_cta_workspace()}</span>
          <GitBranch size={13} aria-hidden="true" />
        </a>

        <button
          bind:this={mobileMenuTrigger}
          type="button"
          class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-foreground transition-colors hover:bg-accent"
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

      <!-- Desktop right actions (>= 1024px) -->
      <div class="hidden items-center gap-1.5 lg:flex">
        <LanguageSwitcher />
        <ToggleMode />

        <span class="mx-1 h-4 w-px bg-border" aria-hidden="true"></span>

        <a
          class="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
          href="/auth"
          aria-label={m.auth_title()}
        >
          {#if session}
            <Avatar class="size-5 shrink-0 border border-border">
              <Avatar.Fallback class="bg-primary text-[10px] font-bold text-primary-foreground"
                >{userInitial}</Avatar.Fallback
              >
            </Avatar>
            <span>{m.auth_title()}</span>
          {:else}
            <LogIn size={15} aria-hidden="true" />
            <span>{m.error_sign_in()}</span>
          {/if}
        </a>

        <a
          class="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          href="/demo"
        >
          {m.hero_cta_demo()}
        </a>
      </div>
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
            class="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-accent"
            href={SITE.blogUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Newspaper size={16} class="text-primary" aria-hidden="true" />
            <span>{m.blog_banner_cta()}</span>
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
              class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-accent"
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
  <footer class="border-t border-border bg-card/40 py-12 text-xs text-muted-foreground sm:py-16">
    <div class="mx-auto {containerMaxWidthClass} space-y-10 px-4 sm:px-6 lg:px-8">
      <div class="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div class="space-y-4">
          <a href={localizeHref("/")} class="inline-flex items-center gap-2.5 text-sm font-bold text-foreground">
            <img
              src="/logo-mark.png"
              alt=""
              width="24"
              height="24"
              class="size-6 rounded-md object-contain"
            />
            <span>LightCMS</span>
          </a>
          <p class="max-w-xs text-xs leading-relaxed text-muted-foreground">
            Open source, Git based CMS for any static site generator.
          </p>
          <div class="flex flex-wrap items-center gap-3 pt-1">
            <Featured />
            <Carbonbadge />
          </div>
        </div>

        <div class="space-y-2.5">
          <h3 class="text-xs font-semibold text-foreground">Product</h3>
          <ul class="space-y-2">
            <li><a href="/demo" class="transition-colors hover:text-foreground">{m.hero_cta_demo()}</a></li>
            <li><a href={workspaceHref} class="transition-colors hover:text-foreground">{m.nav_cms()}</a></li>
            <li><a href="/auth" class="transition-colors hover:text-foreground">{m.auth_title()}</a></li>
            <li><a href={localizeHref("/about")} class="transition-colors hover:text-foreground">{m.nav_about()}</a></li>
            <li><a href="/privacy" class="transition-colors hover:text-foreground">{m.about_action_privacy()}</a></li>
          </ul>
        </div>

        <div class="space-y-2.5">
          <h3 class="text-xs font-semibold text-foreground">{m.nav_docs()}</h3>
          <ul class="space-y-2">
            <li><a href={localizeHref("/docs/getting-started-with-lightcms")} class="transition-colors hover:text-foreground">Getting started</a></li>
            <li><a href={localizeHref("/docs/how-to-start-a-blog")} class="transition-colors hover:text-foreground">How to start a blog</a></li>
            <li><a href={localizeHref("/docs/image-handling")} class="transition-colors hover:text-foreground">Image handling</a></li>
            <li><a href={localizeHref("/docs/self-hosting-lightcms")} class="transition-colors hover:text-foreground">Self-hosting guide</a></li>
            <li><a href={localizeHref("/docs/building-a-greener-web")} class="transition-colors hover:text-foreground">Greener web</a></li>
          </ul>
        </div>

        <div class="space-y-2.5">
          <h3 class="text-xs font-semibold text-foreground">Project</h3>
          <ul class="space-y-2">
            <li><a href={SITE.repository} target="_blank" rel="noopener noreferrer" class="transition-colors hover:text-foreground">GitHub</a></li>
            <li><a href="https://github.com/light-cms" target="_blank" rel="noopener noreferrer" class="transition-colors hover:text-foreground">Starter templates</a></li>
            <li><a href={localizeHref("/hall-of-fame")} class="transition-colors hover:text-foreground">Hall of Fame</a></li>
            <li><a href={SITE.blogUrl} target="_blank" rel="noopener noreferrer" class="transition-colors hover:text-foreground">{m.blog_banner_cta()}</a></li>
            <li><a href="https://newsy.lightcms.me" target="_blank" rel="noopener noreferrer" class="transition-colors hover:text-foreground">Newsy newsletters</a></li>
            <li><a href={SITE.contactFormUrl} target="_blank" rel="noopener noreferrer" class="transition-colors hover:text-foreground">{m.footer_contact()}</a></li>
          </ul>
        </div>
      </div>

      <div class="flex flex-col items-start justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span>LightCMS</span>
          <a href="/privacy" class="transition-colors hover:text-foreground">{m.about_action_privacy()}</a>
          <a href={`mailto:${SITE.contactEmail}`} class="transition-colors hover:text-foreground">{SITE.contactEmail}</a>
        </div>
        <div class="flex items-center gap-2">
          <LanguageSwitcher />
          <ToggleMode />
        </div>
      </div>
    </div>
  </footer>
</div>

<div style="display:none">
  {#each locales as locale (locale)}
    <a href={localizeHref(page.url.pathname, { locale })}>{locale}</a>
  {/each}
</div>
