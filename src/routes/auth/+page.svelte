<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import Copy from "@lucide/svelte/icons/copy";
import FingerprintPattern from "@lucide/svelte/icons/fingerprint-pattern";
import GitBranch from "@lucide/svelte/icons/git-branch";
import LogOut from "@lucide/svelte/icons/log-out";
import Mail from "@lucide/svelte/icons/mail";
import Pencil from "@lucide/svelte/icons/pencil";
import ShieldCheck from "@lucide/svelte/icons/shield-check";
import Trash2 from "@lucide/svelte/icons/trash-2";
import { Avatar, Button, Input, Label, Separator } from "bits-ui";
import { untrack } from "svelte";
import { fromAction } from "svelte/attachments";
import { superForm } from "sveltekit-superforms";
import { authClient, signIn, signOut } from "#lib/auth-client";
import * as m from "#lib/i18n/messages";
import { getAuthenticatorName } from "#lib/passkey";
import { goto } from "$app/navigation";
import { page } from "$app/state";
import type { PageData } from "./$types";

type PasskeySummary = {
	id: string;
	name?: string | null;
	aaguid?: string | null;
	backedUp?: boolean | null;
	createdAt?: Date | string | null;
};

type PasskeyError = {
	code?: string;
	message?: string;
};

let { data }: { data: PageData } = $props();
const nextPath = $derived(data.next ?? "/cms");
const authForm = untrack(() => superForm(data.form));
const {
	form: authValues,
	errors: authErrors,
	enhance: authEnhance,
	message: authMessage,
	submitting: authSubmitting,
} = authForm;

let isUsingPasskey = $state(false);
let copiedMcpUrl = $state(false);
let isAddingPasskey = $state(false);
let isSigningInWithGitHub = $state(false);
let passkeys = $state<PasskeySummary[]>([]);
let isLoadingPasskeys = $state(false);
let removingPasskeyId = $state<string | null>(null);
let savingPasskeyId = $state<string | null>(null);
let isNamingPasskey = $state(false);
let newPasskeyName = $state("");
let passkeyNameInput = $state<HTMLInputElement | null>(null);
let editingPasskeyId = $state<string | null>(null);
let editingPasskeyName = $state("");
let renamePasskeyInput = $state<HTMLInputElement | null>(null);
let passkeyError = $state<string | null>(null);
let passkeyNotice = $state<string | null>(null);
let conditionalPasskeyStarted = false;

const headingTitle = $derived(
	data.session ? m.auth_account_title() : m.auth_sign_in_title(),
);
const headingDesc = $derived(
	data.session ? m.auth_account_desc() : m.auth_sign_in_desc(),
);
const githubButtonText = $derived(
	isSigningInWithGitHub
		? m.auth_redirecting_github()
		: m.auth_continue_github(),
);
const passkeyButtonText = $derived(
	isUsingPasskey ? m.auth_authenticating_passkey() : m.auth_use_passkey(),
);
const submitButtonText = $derived(
	$authSubmitting ? m.auth_email_submitting() : m.auth_email_submit(),
);

const passkeyDateFormatter = new Intl.DateTimeFormat(undefined, {
	dateStyle: "medium",
});

async function copyMcpUrl(): Promise<void> {
	try {
		await navigator.clipboard.writeText("https://www.lightcms.me/mcp");
		copiedMcpUrl = true;
		window.setTimeout(() => {
			copiedMcpUrl = false;
		}, 2000);
	} catch {
		copiedMcpUrl = false;
	}
}

function describePasskeyError(error: PasskeyError | null | undefined): string {
	if (!error) {
		return m.auth_passkey_error();
	}

	if (
		error.code === "AUTH_CANCELLED" ||
		error.code === "REGISTRATION_CANCELLED"
	) {
		return m.auth_passkey_canceled();
	}

	return error.message || m.auth_passkey_error();
}

function getPasskeyLabel(passkey: PasskeySummary): string {
	return (
		passkey.name?.trim() ||
		getAuthenticatorName(passkey.aaguid) ||
		m.auth_passkey_unnamed()
	);
}

function formatPasskeyDate(
	createdAt: Date | string | null | undefined,
): string {
	if (!createdAt) {
		return "";
	}

	const date = createdAt instanceof Date ? createdAt : new Date(createdAt);
	if (Number.isNaN(date.getTime())) {
		return "";
	}

	return `${m.auth_passkey_created()} ${passkeyDateFormatter.format(date)}`;
}

function describePasskeyMeta(passkey: PasskeySummary): string {
	const parts: string[] = [];
	const authenticatorName = getAuthenticatorName(passkey.aaguid);

	if (passkey.name?.trim() && authenticatorName) {
		parts.push(authenticatorName);
	}

	parts.push(
		passkey.backedUp ? m.auth_passkey_synced() : m.auth_passkey_device_bound(),
	);

	const created = formatPasskeyDate(passkey.createdAt);
	if (created) {
		parts.push(created);
	}

	return parts.join(" · ");
}

async function refreshPasskeys() {
	isLoadingPasskeys = true;
	try {
		const result = await authClient.passkey.listUserPasskeys();
		if (result.error) {
			passkeyError = describePasskeyError(result.error);
			return;
		}
		passkeys = result.data ?? [];
	} catch (cause) {
		passkeyError =
			cause instanceof Error ? cause.message : m.auth_passkey_error();
	} finally {
		isLoadingPasskeys = false;
	}
}

async function startConditionalPasskey() {
	try {
		const conditionalSupported =
			typeof PublicKeyCredential !== "undefined" &&
			typeof PublicKeyCredential.isConditionalMediationAvailable ===
				"function" &&
			(await PublicKeyCredential.isConditionalMediationAvailable());

		if (!conditionalSupported) {
			return;
		}

		const result = await signIn.passkey({ autoFill: true });
		if (result.error) {
			return;
		}

		window.location.assign(
			(result.data as { url?: string } | null)?.url ?? nextPath,
		);
	} catch {
		// Conditional UI is best-effort; the passkey button surfaces real errors.
	}
}

async function signInWithGitHub() {
	if (isSigningInWithGitHub) return;
	isSigningInWithGitHub = true;
	try {
		await signIn.social({
			provider: "github",
			callbackURL: nextPath,
			errorCallbackURL: "/auth",
		});
	} finally {
		isSigningInWithGitHub = false;
	}
}

let _isLinkingGitHub = $state(false);
async function _linkGitHub() {
	_isLinkingGitHub = true;
	try {
		await authClient.linkSocial({
			provider: "github",
			callbackURL: "/cms",
			errorCallbackURL: "/auth",
		});
	} finally {
		_isLinkingGitHub = false;
	}
}

async function _signOutUser() {
	try {
		await signOut();
	} finally {
		await goto("/signout", { refreshAll: true });
	}
}

async function signInWithPasskey() {
	if (isUsingPasskey) return;
	isUsingPasskey = true;
	passkeyError = null;
	passkeyNotice = null;

	try {
		const result = await signIn.passkey({ autoFill: false });
		if (result.error) {
			passkeyError = describePasskeyError(result.error);
			return;
		}

		window.location.assign(
			(result.data as { url?: string } | null)?.url ?? nextPath,
		);
	} catch (cause) {
		passkeyError =
			cause instanceof Error ? cause.message : m.auth_passkey_error();
	} finally {
		isUsingPasskey = false;
	}
}

function openPasskeyForm() {
	if (isAddingPasskey) {
		return;
	}

	passkeyError = null;
	passkeyNotice = null;
	editingPasskeyId = null;
	editingPasskeyName = "";
	newPasskeyName = "";
	isNamingPasskey = true;
}

function closePasskeyForm() {
	if (isAddingPasskey) {
		return;
	}

	isNamingPasskey = false;
	newPasskeyName = "";
}

async function createPasskey() {
	if (isAddingPasskey) return;
	isAddingPasskey = true;
	passkeyError = null;
	passkeyNotice = null;

	try {
		const name = newPasskeyName.trim();
		const result = await authClient.passkey.addPasskey(
			name ? { name } : undefined,
		);
		if (result.error) {
			passkeyError = describePasskeyError(result.error);
			return;
		}

		isNamingPasskey = false;
		newPasskeyName = "";
		await refreshPasskeys();
		passkeyNotice = m.auth_passkey_added();
	} catch (cause) {
		passkeyError =
			cause instanceof Error ? cause.message : m.auth_passkey_error();
	} finally {
		isAddingPasskey = false;
	}
}

function startRenamingPasskey(passkey: PasskeySummary) {
	if (savingPasskeyId) {
		return;
	}

	passkeyError = null;
	passkeyNotice = null;
	isNamingPasskey = false;
	newPasskeyName = "";
	editingPasskeyId = passkey.id;
	editingPasskeyName = passkey.name?.trim() ?? "";
}

function cancelRenamingPasskey() {
	if (savingPasskeyId) {
		return;
	}

	editingPasskeyId = null;
	editingPasskeyName = "";
}

async function renamePasskey(id: string) {
	if (savingPasskeyId) return;

	const name = editingPasskeyName.trim();
	if (!name) {
		passkeyError = m.auth_passkey_name_required();
		return;
	}

	savingPasskeyId = id;
	passkeyError = null;
	passkeyNotice = null;

	try {
		const result = await authClient.passkey.updatePasskey({ id, name });
		if (result.error) {
			passkeyError = describePasskeyError(result.error);
			return;
		}

		editingPasskeyId = null;
		editingPasskeyName = "";
		await refreshPasskeys();
		passkeyNotice = m.auth_passkey_renamed();
	} catch (cause) {
		passkeyError =
			cause instanceof Error ? cause.message : m.auth_passkey_error();
	} finally {
		savingPasskeyId = null;
	}
}

async function removePasskey(id: string) {
	if (removingPasskeyId) return;
	removingPasskeyId = id;
	passkeyError = null;
	passkeyNotice = null;

	try {
		const result = await authClient.passkey.deletePasskey({ id });
		if (result.error) {
			passkeyError = describePasskeyError(result.error);
			return;
		}

		if (editingPasskeyId === id) {
			editingPasskeyId = null;
			editingPasskeyName = "";
		}

		await refreshPasskeys();
		passkeyNotice = m.auth_passkey_removed();
	} catch (cause) {
		passkeyError =
			cause instanceof Error ? cause.message : m.auth_passkey_error();
	} finally {
		removingPasskeyId = null;
	}
}

$effect(() => {
	if (!data.session) {
		passkeys = [];
		return;
	}

	void refreshPasskeys();
});

$effect(() => {
	if (data.session || conditionalPasskeyStarted) {
		return;
	}

	conditionalPasskeyStarted = true;
	void startConditionalPasskey();
});

$effect(() => {
	if (isNamingPasskey) {
		passkeyNameInput?.focus();
	}
});

$effect(() => {
	if (editingPasskeyId) {
		renamePasskeyInput?.focus();
	}
});
</script>

<svelte:head>
  <title>{m.auth_title()} | LightCMS</title>
</svelte:head>

<section
  class="flex min-h-[calc(100vh-12rem)] items-center justify-center py-6 sm:py-12"
>
  <div
    class="card preset-outlined-surface-200-800 bg-surface-100-900 relative w-full max-w-md space-y-6 rounded-3xl p-6 shadow-2xl backdrop-blur-2xl sm:p-8"
  >
    <div class="text-center">
      <span
        class="inline-flex size-12 items-center justify-center rounded-2xl preset-tonal-primary ring-1 ring-primary-500/30"
      >
        <ShieldCheck size={24} />
      </span>
      <h1 class="mt-4 text-2xl font-bold tracking-tight text-surface-950-50">
        {headingTitle}
      </h1>
      <p class="mt-1.5 text-xs text-surface-700-300">
        {headingDesc}
      </p>
    </div>

    {#if page.url.searchParams.get("error")}
      {const authError = $derived(page.url.searchParams.get("error"))}
      <div
        class="card preset-tonal-error rounded-2xl border border-error-300-700 p-4 text-xs font-medium"
        role="alert"
      >
        {#if authError === "account_not_linked"}
          An account already exists with this email address. Automatic account linking is now enabled—please click Continue with GitHub again to link your accounts.
        {:else}
          Authentication error: {authError}. Please try again.
        {/if}
      </div>
    {/if}

    {#if data.session && data.user}
      <div
        class="card preset-tonal flex items-center gap-3.5 p-4"
      >
        <Avatar.Root class="size-10 shrink-0 rounded-xl">
          <Avatar.Fallback class="preset-tonal-primary font-extrabold"
            >{(data.user.name ?? data.user.email ?? "U").charAt(0).toUpperCase()}</Avatar.Fallback
          >
        </Avatar.Root>
        <div class="min-w-0 flex-1">
          <p
            class="text-[11px] font-semibold tracking-wide opacity-70 uppercase"
          >
            {m.auth_signed_in_as()}
          </p>
          <p class="truncate text-sm font-bold">
            {data.user.email ?? data.user.name ?? "LightCMS user"}
          </p>
        </div>
      </div>
      <div class="card preset-tonal flex items-center gap-3.5 p-4">
        <div class="min-w-0 flex-1">
          <p class="text-[11px] font-semibold tracking-wide opacity-70 uppercase">
            https://www.lightcms.me/mcp
          </p>
        </div>
        <Button.Root
          type="button"
          class="btn btn-sm preset-outlined-surface-200-800 gap-2 text-xs font-semibold hover:preset-tonal"
          aria-label={copiedMcpUrl ? "MCP URL copied" : "Copy MCP URL"}
          onclick={copyMcpUrl}
        >
          {#if copiedMcpUrl}
            <Check size={15} />
            Copied
          {:else}
            <Copy size={15} />
            Copy
          {/if}
        </Button.Root>
      </div>
      <div class="space-y-2.5 pt-2">
        <a
          href="/cms"
          class="btn preset-filled w-full gap-2 font-semibold shadow-xs"
        >
          <GitBranch size={16} /> {m.auth_go_to_cms()}
        </a>

        <div class="grid grid-cols-2 gap-2">
          <Button.Root
            type="button"
            class="btn btn-sm preset-outlined-surface-200-800 gap-2 text-xs font-semibold hover:preset-tonal"
            disabled={isAddingPasskey}
            onclick={openPasskeyForm}
          >
            <FingerprintPattern size={15} />
            {m.auth_add_passkey()}
          </Button.Root>
          <Button.Root
            type="button"
            class="btn btn-sm preset-filled-error-500 gap-2 text-xs font-semibold"
            onclick={_signOutUser}
          >
            <LogOut size={15} /> {m.auth_sign_out()}
          </Button.Root>
        </div>

        {#if isNamingPasskey}
          <form
            class="card preset-outlined-surface-200-800 space-y-2 p-3"
            onsubmit={(event) => {
              event.preventDefault();
              void createPasskey();
            }}
          >
            <Label.Root class="label" for="passkey-name">
              <span class="label-text font-semibold">{m.auth_passkey_name_label()}</span>
              <Input.Root
                id="passkey-name"
                class="input"
                bind:ref={passkeyNameInput}
                bind:value={newPasskeyName}
                placeholder={m.auth_passkey_name_placeholder()}
                autocomplete="off"
                maxlength={64}
                disabled={isAddingPasskey}
              />
            </Label.Root>
            <div class="flex items-center justify-end gap-2">
              <Button.Root
                type="button"
                class="btn btn-sm hover:preset-tonal text-xs font-semibold"
                disabled={isAddingPasskey}
                onclick={closePasskeyForm}
              >
                {m.auth_cancel_passkey_name()}
              </Button.Root>
              <Button.Root
                type="submit"
                class="btn btn-sm preset-filled text-xs font-semibold"
                disabled={isAddingPasskey}
              >
                {isAddingPasskey
                  ? m.auth_adding_passkey()
                  : m.auth_create_passkey()}
              </Button.Root>
            </div>
          </form>
        {/if}
      </div>

      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <p
            class="text-[11px] font-semibold tracking-wide opacity-70 uppercase"
          >
            {m.auth_passkeys_title()}
          </p>
          {#if passkeys.length > 0}
            <span class="badge preset-tonal font-semibold">
              {passkeys.length}
            </span>
          {/if}
        </div>
        {#if isLoadingPasskeys && passkeys.length === 0}
          <p class="text-xs opacity-70">
            {m.auth_passkeys_loading()}
          </p>
        {:else if passkeys.length === 0}
          <p class="text-xs opacity-70">
            {m.auth_passkeys_empty()}
          </p>
        {:else}
          <ul
            class="card preset-outlined-surface-200-800 divide-y divide-surface-200-800 overflow-hidden"
            aria-busy={isLoadingPasskeys}
          >
            {#each passkeys as passkey (passkey.id)}
              <li class="px-3 py-2.5">
                {#if editingPasskeyId === passkey.id}
                  <form
                    class="flex items-center gap-2"
                    onsubmit={(event) => {
                      event.preventDefault();
                      void renamePasskey(passkey.id);
                    }}
                  >
                    <Input.Root
                      bind:ref={renamePasskeyInput}
                      bind:value={editingPasskeyName}
                      aria-label={m.auth_rename_passkey()}
                      autocomplete="off"
                      maxlength={64}
                      class="input field-sm flex-1"
                      disabled={savingPasskeyId === passkey.id}
                    />
                    <Button.Root
                      type="submit"
                      class="btn btn-sm preset-filled text-xs font-semibold"
                      disabled={savingPasskeyId === passkey.id ||
                        !editingPasskeyName.trim()}
                    >
                      {m.auth_save_passkey_name()}
                    </Button.Root>
                    <Button.Root
                      type="button"
                      class="btn btn-sm hover:preset-tonal text-xs font-semibold"
                      disabled={savingPasskeyId === passkey.id}
                      onclick={cancelRenamingPasskey}
                    >
                      {m.auth_cancel_passkey_name()}
                    </Button.Root>
                  </form>
                {:else}
                  <div class="flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="truncate text-xs font-semibold">
                        {getPasskeyLabel(passkey)}
                      </p>
                      <p class="truncate text-[11px] opacity-70">
                        {describePasskeyMeta(passkey)}
                      </p>
                    </div>
                    <div class="flex shrink-0 items-center gap-1">
                      <Button.Root
                        type="button"
                        class="btn-icon btn-icon-sm hover:preset-tonal"
                        aria-label={m.auth_rename_passkey()}
                        disabled={savingPasskeyId === passkey.id}
                        onclick={() => startRenamingPasskey(passkey)}
                      >
                        <Pencil size={14} />
                      </Button.Root>
                      <Button.Root
                        type="button"
                        class="btn-icon btn-icon-sm hover:preset-tonal-error text-error-500"
                        disabled={removingPasskeyId === passkey.id}
                        aria-label={m.auth_remove_passkey()}
                        onclick={() => removePasskey(passkey.id)}
                      >
                        <Trash2 size={14} />
                      </Button.Root>
                    </div>
                  </div>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    {:else}
      <div class="grid gap-3 pt-2">
        <Button.Root
          type="button"
          class="btn btn-lg preset-filled w-full justify-center gap-2.5 text-sm font-semibold shadow-xs"
          disabled={isSigningInWithGitHub}
          onclick={signInWithGitHub}
        >
          <GitBranch size={18} /> {githubButtonText}
        </Button.Root>
        <Button.Root
          type="button"
          class="btn btn-lg preset-outlined-surface-200-800 w-full justify-center gap-2.5 text-sm font-semibold hover:preset-tonal"
          disabled={isUsingPasskey}
          onclick={signInWithPasskey}
        >
          <FingerprintPattern size={18} />
          {passkeyButtonText}
        </Button.Root>
      </div>

      <div class="relative my-6 flex items-center justify-center">
        <div class="absolute inset-0 flex items-center">
          <Separator.Root class="hr w-full" decorative />
        </div>
        <span
          class="relative bg-surface-100-900 px-3 text-[11px] font-semibold tracking-wider opacity-70 uppercase"
        >
          {m.auth_magic_link_separator()}
        </span>
      </div>

      <form
        class="space-y-4"
        method="POST"
        {@attach fromAction(authEnhance)}
        aria-busy={$authSubmitting}
      >
        <div class="grid gap-2">
          <Label.Root class="label-text font-semibold" for="magic-link-email">{m.auth_email_label()}</Label.Root>
          <div class="field-group grid-cols-[auto_1fr]">
            <span class="label label-text preset-tonal w-auto" aria-hidden="true">
              <Mail size={16} />
            </span>
            <Input.Root
              id="magic-link-email"
              name="email"
              autocomplete="email webauthn"
              type="email"
              placeholder="you@example.com"
              required
              class="input"
              value={$authValues.email ?? ""}
              oninput={(e) => {
                $authValues.email = (e.currentTarget as HTMLInputElement).value;
              }}
            />
          </div>
        </div>
        {#if $authErrors.email}
          <p class="text-xs font-medium text-error-500">
            {Array.isArray($authErrors.email) ? $authErrors.email[0] : $authErrors.email}
          </p>
        {/if}
        <Button.Root
          class="btn preset-outlined-surface-200-800 w-full font-semibold hover:preset-tonal"
          type="submit"
          disabled={$authSubmitting}
        >
          {submitButtonText}
        </Button.Root>
      </form>
    {/if}

    {#if passkeyError}
      <div class="card preset-tonal-error p-3 text-sm font-medium" role="alert">
        {passkeyError}
      </div>
    {/if}

    {#if passkeyNotice}
      <div class="card preset-tonal p-3 text-sm font-medium" role="status">
        {passkeyNotice}
      </div>
    {/if}

    {#if $authMessage}
      <div class="card preset-tonal p-3 text-sm font-medium" role="status">
        {$authMessage}
      </div>
    {/if}
  </div>
</section>
