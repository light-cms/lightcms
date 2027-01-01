<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import ExternalLink from "@lucide/svelte/icons/external-link";
import ShieldAlert from "@lucide/svelte/icons/shield-alert";
import ShieldCheck from "@lucide/svelte/icons/shield-check";
import { Button, Checkbox, Input, Label } from "bits-ui";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();

const SCOPE_LABELS: Record<string, string> = {
	openid: "Verify your LightCMS identity",
	profile: "Read your basic profile name",
	email: "Read your email address",
	offline_access: "Maintain access when you are away (refresh tokens)",
	"mcp:tools":
		"List, search, read, and edit LightCMS docs and connected repositories via MCP",
};

function describeScope(scope: string): string {
	return SCOPE_LABELS[scope] ?? `Access scope "${scope}"`;
}
</script>

<svelte:head>
  <title>Authorize LightCMS</title>
</svelte:head>

<div class="mx-auto max-w-lg py-10">
  <div
    class="card preset-outlined-surface-200-800 bg-surface-100-900 p-6 sm:p-8 space-y-6 shadow-sm"
  >
    {#if !data.valid}
      <div class="flex items-start gap-3">
        <span
          class="grid size-10 shrink-0 place-items-center rounded-xl preset-tonal-error"
        >
          <ShieldAlert size={20} />
        </span>
        <div class="space-y-1">
          <h1 class="text-xl font-bold text-surface-950-50">
            Authorization Unavailable
          </h1>
          <p class="text-sm text-surface-700-300">{data.error}</p>
        </div>
      </div>
      <div>
        <Button.Root href="/cms" class="btn preset-outlined-surface-200-800">
          Return to LightCMS
        </Button.Root>
      </div>
    {:else}
      <header class="space-y-2">
        <div
          class="badge preset-tonal-primary gap-2 px-3 py-1 text-xs font-bold"
        >
          <ShieldCheck size={14} />
          <span>Authorization Request</span>
        </div>
        <h1 class="text-2xl font-black tracking-tight text-surface-950-50">
          {data.clientName
            ? `${data.clientName} requests access`
            : "Application requests access"}
        </h1>
        <p class="text-sm text-surface-700-300 leading-relaxed">
          {#if data.clientName && data.clientIdHost}
            The application identifies itself as
            <strong class="text-surface-950-50">{data.clientName}</strong>
            (<span class="font-mono text-xs">
              {data.clientIdHost}
            </span>).
          {:else if data.clientIdHost}
            Client host:
            <span class="font-mono text-xs text-surface-950-50">
              {data.clientIdHost}
            </span>.
          {:else}
            Client ID: <span class="font-mono text-xs text-surface-950-50">
              {data.clientId}
            </span>.
          {/if}
          {#if data.userEmail}
            Signed in as <strong class="text-surface-950-50">
              {data.userEmail}
            </strong>.
          {/if}
        </p>
      </header>

      <div
        class="rounded-xl border border-surface-200-800 bg-surface-200-800/40 p-4 text-xs space-y-1.5"
      >
        <div class="text-surface-700-300">
          Authorization response will be sent to:
        </div>
        <div class="font-mono font-semibold text-surface-950-50 break-all">
          {data.redirectTarget}
        </div>
        {#if data.clientUri || data.tosUri || data.policyUri}
          <div class="flex flex-wrap gap-3 pt-1">
            {#if data.clientUri}
              <a
                href={data.clientUri}
                target="_blank"
                rel="noopener noreferrer"
                class="anchor inline-flex items-center gap-1"
              >
                Website <ExternalLink size={11} />
              </a>
            {/if}
            {#if data.policyUri}
              <a
                href={data.policyUri}
                target="_blank"
                rel="noopener noreferrer"
                class="anchor inline-flex items-center gap-1"
              >
                Privacy Policy <ExternalLink size={11} />
              </a>
            {/if}
            {#if data.tosUri}
              <a
                href={data.tosUri}
                target="_blank"
                rel="noopener noreferrer"
                class="anchor inline-flex items-center gap-1"
              >
                Terms <ExternalLink size={11} />
              </a>
            {/if}
          </div>
        {/if}
      </div>

      {#if form?.error}
        <div
          class="card preset-tonal-error border border-error-300-700 p-3 text-xs font-semibold"
          role="alert"
        >
          {form.error}
        </div>
      {/if}

      <form method="POST" class="space-y-5">
        <Input.Root type="hidden" name="oauth_query" value={data.oauthQuery} />

        {#if data.scopes.length > 0}
          <div class="space-y-2.5">
            <h2
              class="text-xs font-bold uppercase tracking-wider text-surface-700-300"
            >
              Requested Permissions
            </h2>
            <ul class="space-y-2">
              {#each data.scopes as scope (scope)}
                <li
                  class="flex items-start gap-2.5 rounded-lg border border-surface-200-800 bg-surface-50-950/60 p-3"
                >
                  <Checkbox.Root
                    id={`scope-${scope}`}
                    name="scopes"
                    value={scope}
                    checked={true}
                    class="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border border-surface-400-600 bg-surface-50-950 transition-colors data-[state=checked]:border-primary-500 data-[state=checked]:bg-primary-500 data-[state=checked]:text-primary-contrast-500"
                  >
                    {#snippet children({ checked })}
                      {#if checked}
                        <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                      {/if}
                    {/snippet}
                  </Checkbox.Root>
                  <Label.Root
                    for={`scope-${scope}`}
                    class="text-sm leading-snug cursor-pointer"
                  >
                    <span class="block font-medium text-surface-950-50">
                      {describeScope(scope)}
                    </span>
                    <span
                      class="block font-mono text-[11px] text-surface-700-300"
                    >
                      {scope}
                    </span>
                  </Label.Root>
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        <footer
          class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2"
        >
          <Button.Root
            type="submit"
            name="decision"
            value="deny"
            class="btn preset-outlined-surface-200-800"
          >
            Deny
          </Button.Root>
          <Button.Root
            type="submit"
            name="decision"
            value="approve"
            class="btn preset-filled font-bold"
          >
            Approve Access
          </Button.Root>
        </footer>
      </form>
    {/if}
  </div>
</div>
