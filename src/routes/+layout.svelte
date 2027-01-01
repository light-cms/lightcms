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
import { Button, Popover, Separator } from "bits-ui";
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
import { browser } from "$app/env";
import "./layout.css";

import { mode } from "mode-watcher";
import { onMount } from "svelte";
import { Toaster } from "svelte-sonner";
import Carbonbadge from "#lib/components/custom/CarbonBadge.svelte";
import FeedbackPopover from "#lib/components/custom/FeedbackPopover.svelte";
import LanguageSwitcher from "#lib/components/custom/LanguageSwitcher.svelte";
import MetaTags from "#lib/components/custom/MetaTags.svelte";
import StarRepoDialog from "#lib/components/custom/StarRepoDialog.svelte";
import ToggleMode from "#lib/components/custom/ToggleMode.svelte";
import UserAvatar from "#lib/components/custom/UserAvatar.svelte";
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
import { asset } from "$app/paths";
import { page } from "$app/state";
import type { LayoutProps } from "./$types";

let { children, data }: LayoutProps = $props();

const session = $derived(data.session);
const user = $derived(data.user);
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
	const base = "btn btn-sm min-h-11 px-3 text-sm font-medium transition-colors";
	if (isActive) {
		return `${base} preset-tonal font-semibold text-surface-950-50`;
	}
	return `${base} text-surface-700-300 hover:preset-tonal hover:text-surface-950-50`;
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

$effect(() => {
	if (page.url.pathname) {
		mobileMenuOpen = false;
	}
});

function identifyCurrentUser() {
	if (!posthogClient) {
		return;
	}

	const persistedDistinctId = posthogClient.get_distinct_id();
	const isPersistedIdentified =
		posthogClient.get_property("$user_state") === "identified";

	if (!user) {
		if (isPersistedIdentified) {
			posthogClient.reset();
		}
		identifiedUserId = undefined;
		return;
	}

	if (
		user.id === identifiedUserId &&
		isPersistedIdentified &&
		persistedDistinctId === user.id
	) {
		return;
	}

	const switchedUser =
		(Boolean(identifiedUserId) && identifiedUserId !== user.id) ||
		(isPersistedIdentified && persistedDistinctId !== user.id);

	if (switchedUser) {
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

function isAppRoute(pathname: string): boolean {
	const stripped = stripLocaleFromPathname(pathname);
	return (
		stripped.startsWith("/cms") ||
		stripped.startsWith("/auth") ||
		stripped.startsWith("/github")
	);
}

$effect(() => {
	identifyCurrentUser();
});

$effect(() => {
	if (!posthogClient) {
		return;
	}
	if (isAppRoute(page.url.pathname)) {
		posthogClient.startSessionRecording();
	} else {
		posthogClient.stopSessionRecording();
	}
});

function _dismissStarDialog() {
	localStorage.setItem("lightcms-star-dialog-dismissed", "true");
	starDialogOpen = false;
}
</script>

<ModeWatcher
  defaultTheme={DEFAULT_THEME_ID}
  modeStorageKey={MODE_STORAGE_KEY}
  themeStorageKey={THEME_STORAGE_KEY}
/>
<Toaster theme={mode.current} />
<StarRepoDialog bind:open={starDialogOpen} />

<MetaTags />

<div
  class="min-h-screen bg-surface-50-950 text-surface-950-50 transition-colors duration-300"
>
  <a
    class="btn preset-filled-primary-500 fixed left-4 top-2 z-50 min-h-11 -translate-y-20 text-sm font-bold shadow-xl transition-transform focus:translate-y-0"
    href="#main-content"
  >
    {m.skip_to_content()}
  </a>
  <header
    class="sticky top-0 z-50 border-b border-surface-200-800 bg-surface-50-950/90 backdrop-blur-md transition-colors"
  >
    <div
      class="mx-auto flex h-16 {containerMaxWidthClass} items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
    >
      <div class="flex min-w-0 items-center gap-6">
        <a
          class="group flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-2 focus-visible:outline-primary-500"
          href={localizeHref("/")}
          aria-label={m.nav_home_label()}
        >
          <span
            class="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-surface-200-800 bg-surface-100-900 p-1"
          >
            <img
              src={asset("logo-mark.png")}
              alt="LightCMS logo"
              class="size-full object-contain"
              width="32"
              height="32"
            />
          </span>
          <span class="text-sm font-bold tracking-tight text-surface-950-50">
            LightCMS
          </span>
        </a>

        <!-- Desktop primary links (>= 1024px) -->
        <nav
          class="hidden items-center gap-1 lg:flex"
          aria-label={m.nav_primary_label()}
        >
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
            href={localizeHref("/docs")}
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
        <Button.Root
          class="btn btn-sm preset-filled-primary-500 min-h-11 gap-1.5 text-xs font-semibold"
          href={workspaceHref}
        >
          <span>{m.hero_cta_workspace()}</span>
          <GitBranch size={13} aria-hidden="true" />
        </Button.Root>

        <Popover.Root bind:open={mobileMenuOpen}>
          <Popover.Trigger
            class="btn btn-sm preset-outlined-surface-200-800 bg-surface-100-900 min-h-11 min-w-11 gap-1.5 px-2.5 hover:preset-tonal"
            aria-label="Toggle navigation menu"
          >
            {#if mobileMenuOpen}
              <X size={18} aria-hidden="true" />
            {:else}
              <Menu size={18} aria-hidden="true" />
            {/if}
            <span class="hidden text-xs font-semibold sm:inline">Menu</span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              id="mobile-nav-menu"
              side="bottom"
              align="end"
              sideOffset={8}
              class="card border border-surface-200-800 bg-surface-50-950 z-50 w-[min(calc(100vw-2rem),22rem)] p-3 shadow-xl outline-none lg:hidden"
            >
              <nav
                aria-label={m.nav_primary_label()}
                class="flex flex-col space-y-1.5"
              >
                <Button.Root
                  class={`btn min-h-11 justify-start gap-2.5 px-3 py-2 text-sm font-semibold ${isCmsActive ? "preset-tonal-primary" : "hover:preset-tonal"}`}
                  href={workspaceHref}
                  aria-current={isCmsActive ? "page" : undefined}
                >
                  <Blocks
                    size={16}
                    class="text-primary-500"
                    aria-hidden="true"
                  />
                  <span>{m.nav_cms()}</span>
                </Button.Root>
                <Button.Root
                  class={`btn min-h-11 justify-start gap-2.5 px-3 py-2 text-sm font-semibold ${isDocs ? "preset-tonal-primary" : "hover:preset-tonal"}`}
                  href={localizeHref("/docs")}
                  aria-current={isDocs ? "page" : undefined}
                >
                  <BookOpen
                    size={16}
                    class="text-primary-500"
                    aria-hidden="true"
                  />
                  <span>{m.nav_docs()}</span>
                </Button.Root>
                <Button.Root
                  class={`btn min-h-11 justify-start gap-2.5 px-3 py-2 text-sm font-semibold ${isHallOfFameActive ? "preset-tonal-primary" : "hover:preset-tonal"}`}
                  href={localizeHref("/hall-of-fame")}
                  aria-label="Hall of Fame"
                  aria-current={isHallOfFameActive ? "page" : undefined}
                >
                  <Trophy
                    size={16}
                    class="text-primary-500"
                    aria-hidden="true"
                  />
                  <span>Hall of Fame</span>
                </Button.Root>
                <Button.Root
                  class="btn min-h-11 justify-start gap-2.5 px-3 py-2 text-sm font-semibold hover:preset-tonal"
                  href={SITE.blogUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Newspaper
                    size={16}
                    class="text-primary-500"
                    aria-hidden="true"
                  />
                  <span>{m.blog_banner_cta()}</span>
                </Button.Root>
                <Button.Root
                  class={`btn min-h-11 justify-start gap-2.5 px-3 py-2 text-sm font-semibold ${isAboutActive ? "preset-tonal-primary" : "hover:preset-tonal"}`}
                  href={localizeHref("/about")}
                  aria-current={isAboutActive ? "page" : undefined}
                >
                  <Info size={16} class="text-primary-500" aria-hidden="true" />
                  <span>{m.nav_about()}</span>
                </Button.Root>
                <div
                  class="flex flex-wrap items-center justify-between gap-2 border-t border-surface-200-800 pt-3"
                >
                  <div class="flex flex-wrap items-center gap-2">
                    <LanguageSwitcher />
                    <ToggleMode />
                  </div>
                  <Button.Root
                    class="btn btn-sm preset-outlined-surface-200-800 bg-surface-100-900 min-h-11 gap-2 px-3.5 text-xs font-semibold hover:preset-tonal"
                    href="/auth"
                  >
                    {#if session}
                      <span>{m.auth_title()}</span>
                    {:else}
                      <LogIn size={14} aria-hidden="true" />
                      <span>{m.error_sign_in()}</span>
                    {/if}
                  </Button.Root>
                </div>
              </nav>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      <div class="hidden items-center gap-1.5 lg:flex">
        <LanguageSwitcher />
        <ToggleMode />

        <Separator.Root orientation="vertical" class="vr mx-1 h-4" decorative />

        <Button.Root
          class="btn btn-sm min-h-11 gap-2 px-3 text-sm font-medium text-surface-700-300 hover:preset-tonal hover:text-surface-950-50"
          href="/auth"
          aria-label={m.auth_title()}
        >
          {#if session}
            <UserAvatar
              {user}
              class="size-5 rounded-full"
              fallbackClass="preset-filled-primary-500 text-[10px]"
            />
            <span>{m.auth_title()}</span>
          {:else}
            <LogIn size={15} aria-hidden="true" />
            <span>{m.error_sign_in()}</span>
          {/if}
        </Button.Root>

        <Button.Root
          class="btn btn-sm preset-filled-primary-500 min-h-11 px-4 text-sm font-semibold"
          href="/demo"
        >
          {m.hero_cta_demo()}
        </Button.Root>
      </div>
    </div>
  </header>
  <div class="relative">
    <main
      id="main-content"
      class="mx-auto w-full {mainContainerClass} relative z-10"
    >
      {@render children()}
    </main>
  </div>
  <footer
    class="border-t border-surface-200-800 bg-surface-100-900/50 py-12 text-xs text-surface-700-300 sm:py-16"
  >
    <div
      class="mx-auto {containerMaxWidthClass} space-y-10 px-4 sm:px-6 lg:px-8"
    >
      <div
        class="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]"
      >
        <div class="space-y-4">
          <Button.Root
            href={localizeHref("/")}
            aria-label={m.nav_home_label()}
            class="inline-flex min-h-11 items-center gap-2.5 text-sm font-bold text-surface-950-50"
          >
            <img
              src={asset("logo-mark.png")}
              alt="LightCMS logo"
              width="24"
              height="24"
              class="size-6 rounded-md object-contain"
            />
            <span aria-hidden="true">LightCMS</span>
          </Button.Root>
          <p class="max-w-xs text-xs leading-relaxed text-surface-700-300">
            Open source, Git based CMS for static site generators.
          </p>
          <div class="flex flex-wrap items-center gap-3 pt-1">
            <Featured />
            <Carbonbadge />
          </div>
        </div>

        <div class="space-y-1.5">
          <h3 class="text-xs font-semibold text-surface-950-50">Product</h3>
          <ul class="space-y-0">
            <li>
              <Button.Root
                href="/demo"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                {m.hero_cta_demo()}
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href={workspaceHref}
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                {m.nav_cms()}
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="/auth"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                {m.auth_title()}
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href={localizeHref("/about")}
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                {m.nav_about()}
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="/privacy"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                {m.about_action_privacy()}
              </Button.Root>
            </li>
          </ul>
        </div>

        <div class="space-y-1.5">
          <h3 class="text-xs font-semibold text-surface-950-50">
            {m.nav_docs()}
          </h3>
          <ul class="space-y-0">
            <li>
              <Button.Root
                href="https://blogs.lightcms.me/getting-started-with-lightcms/"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                Getting started
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="https://blogs.lightcms.me/blog/how-to-start-a-blog/"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                How to start a blog
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="https://blogs.lightcms.me/guides/self-hosting-lightcms"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                Self hosting guide
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href={localizeHref("/docs/building-a-greener-web")}
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                Greener web
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="https://blogs.lightcms.me"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                LightCMS Blogs
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="https://newsy.lightcms.me"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                Newsy
              </Button.Root>
            </li>
          </ul>
        </div>

        <div class="space-y-1.5">
          <h3 class="text-xs font-semibold text-surface-950-50">Project</h3>
          <ul class="space-y-0">
            <li>
              <Button.Root
                href={SITE.repository}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                GitHub
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="https://github.com/light-cms"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                Starter templates
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href={localizeHref("/hall-of-fame")}
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                Hall of Fame
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href={SITE.blogUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                {m.blog_banner_cta()}
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href="https://newsy.lightcms.me"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                Newsy newsletters
              </Button.Root>
            </li>
            <li>
              <Button.Root
                href={SITE.contactFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 min-w-11 items-center transition-colors hover:text-surface-950-50"
              >
                {m.footer_contact()}
              </Button.Root>
            </li>
          </ul>
        </div>
      </div>

      <div
        class="flex flex-col items-start justify-between gap-4 border-t border-surface-200-800 pt-6 sm:flex-row sm:items-center"
      >
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span>LightCMS</span>
          <Button.Root
            href="/privacy"
            class="inline-flex min-h-11 items-center transition-colors hover:text-surface-950-50"
          >
            {m.about_action_privacy()}
          </Button.Root>
          <Button.Root
            href={`mailto:${SITE.contactEmail}`}
            class="inline-flex min-h-11 items-center transition-colors hover:text-surface-950-50"
          >
            {SITE.contactEmail}
          </Button.Root>
        </div>
        <div class="flex items-center gap-2">
          <FeedbackPopover />
          <LanguageSwitcher />
          <ToggleMode />
        </div>
      </div>
    </div>
  </footer>
</div>

<div class="hidden">
  {#each locales as locale (locale)}
    <Button.Root href={localizeHref(page.url.pathname, { locale })}>
      {locale}
    </Button.Root>
  {/each}
</div>
