<script lang="ts">
import ExternalLink from "@lucide/svelte/icons/external-link";
import ShieldAlert from "@lucide/svelte/icons/shield-alert";
import ShieldCheck from "@lucide/svelte/icons/shield-check";
import type { ActionData, PageData } from "./$types";

let { data, form }: { data: PageData; form?: ActionData } = $props();

const SCOPE_LABELS: Record<string, string> = {
  openid: "Verify your LightCMS identity",
  profile: "Read your basic profile name",
  email: "Read your email address",
  offline_access: "Maintain access when you are away (refresh tokens)",
  "mcp:tools": "List, search, read, and edit LightCMS docs and connected repositories via MCP",
};

function describeScope(scope: string): string {
  return SCOPE_LABELS[scope] ?? `Access scope "${scope}"`;
}
</script>

<svelte:head>
  <title>Authorize Application | LightCMS</title>
</svelte:head>

<div class="mx-auto max-w-lg py-10">
  <div class="card preset-outlined-surface-200-800 bg-card p-6 sm:p-8 space-y-6 shadow-sm">
    {#if !data.valid}
      <div class="flex items-start gap-3">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <ShieldAlert size={20} />
        </span>
        <div class="space-y-1">
          <h1 class="text-xl font-bold text-foreground">Authorization Unavailable</h1>
          <p class="text-sm text-muted-foreground">{data.error}</p>
        </div>
      </div>
      <div>
        <a href="/cms" class="btn preset-outlined-surface-200-800">Return to LightCMS</a>
      </div>
    {:else}
      <header class="space-y-2">
        <div class="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          <ShieldCheck size={14} />
          <span>Authorization Request</span>
        </div>
        <h1 class="text-2xl font-black tracking-tight text-foreground">
          {data.clientName ? `${data.clientName} requests access` : "Application requests access"}
        </h1>
        <p class="text-sm text-muted-foreground leading-relaxed">
          {#if data.clientName && data.clientIdHost}
            The application identifies itself as <strong class="text-foreground">{data.clientName}</strong>
            (<span class="font-mono text-xs">{data.clientIdHost}</span>).
          {:else if data.clientIdHost}
            Client host: <span class="font-mono text-xs text-foreground">{data.clientIdHost}</span>.
          {:else}
            Client ID: <span class="font-mono text-xs text-foreground">{data.clientId}</span>.
          {/if}
          {#if data.userEmail}
            Signed in as <strong class="text-foreground">{data.userEmail}</strong>.
          {/if}
        </p>
      </header>

      <div class="rounded-xl border border-border bg-muted/40 p-4 text-xs space-y-1.5">
        <div class="text-muted-foreground">Authorization response will be sent to:</div>
        <div class="font-mono font-semibold text-foreground break-all">{data.redirectTarget}</div>
        {#if data.clientUri || data.tosUri || data.policyUri}
          <div class="flex flex-wrap gap-3 pt-1">
            {#if data.clientUri}
              <a
                href={data.clientUri}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-primary hover:underline"
              >
                Website <ExternalLink size={11} />
              </a>
            {/if}
            {#if data.policyUri}
              <a
                href={data.policyUri}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-primary hover:underline"
              >
                Privacy Policy <ExternalLink size={11} />
              </a>
            {/if}
            {#if data.tosUri}
              <a
                href={data.tosUri}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-primary hover:underline"
              >
                Terms <ExternalLink size={11} />
              </a>
            {/if}
          </div>
        {/if}
      </div>

      {#if form?.error}
        <div class="rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive" role="alert">
          {form.error}
        </div>
      {/if}

      <form method="POST" class="space-y-5">
        <input type="hidden" name="oauth_query" value={data.oauthQuery} />

        {#if data.scopes.length > 0}
          <div class="space-y-2.5">
            <h2 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Requested Permissions
            </h2>
            <ul class="space-y-2">
              {#each data.scopes as scope (scope)}
                <li class="flex items-start gap-2.5 rounded-lg border border-border/70 bg-background/60 p-3">
                  <input
                    type="checkbox"
                    id={`scope-${scope}`}
                    name="scopes"
                    value={scope}
                    checked
                    class="checkbox mt-0.5"
                  />
                  <label for={`scope-${scope}`} class="text-sm leading-snug cursor-pointer">
                    <span class="block font-medium text-foreground">{describeScope(scope)}</span>
                    <span class="block font-mono text-[11px] text-muted-foreground">{scope}</span>
                  </label>
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        <footer class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
          <button
            type="submit"
            name="decision"
            value="deny"
            class="btn preset-outlined-surface-200-800"
          >
            Deny
          </button>
          <button
            type="submit"
            name="decision"
            value="approve"
            class="btn preset-filled font-bold"
          >
            Approve Access
          </button>
        </footer>
      </form>
    {/if}
  </div>
</div>
