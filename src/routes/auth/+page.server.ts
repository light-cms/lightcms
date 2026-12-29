import { fail } from "@sveltejs/kit";
import { message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";
import { z } from "zod";
import { getAuth } from "#lib/server/auth";

import type { Actions, PageServerLoad } from "./$types";

const authFormSchema = z.object({
  email: z.string().trim().min(1, "Enter an email address."),
});

function resolvePostAuthDestination(url: URL): string {
  if (url.searchParams.has("sig")) {
    return `/auth/consent${url.search}`;
  }
  const next = url.searchParams.get("next");
  if (next?.startsWith("/cms")) {
    return next;
  }
  if (next && /^\/github\/setup\?installation_id=[1-9][0-9]*$/.test(next)) {
    return next;
  }
  return "/cms";
}

export const load: PageServerLoad = async ({ url }) => {
  return {
    next: resolvePostAuthDestination(url),
    form: await superValidate(zod4(authFormSchema), { id: "auth-magic-link" }),
  };
};

export const actions = {
  default: async (event: { request: Request; url: URL }) => {
    const form = await superValidate(event.request, zod4(authFormSchema), {
      id: "auth-magic-link",
    });

    if (!form.valid) {
      return fail(400, { form });
    }

    const safeNext = resolvePostAuthDestination(event.url);
    const auth = getAuth();
    try {
      await auth.api.signInMagicLink({
        body: {
          email: form.data.email,
          callbackURL: safeNext,
          newUserCallbackURL: safeNext,
        },
        headers: event.request.headers,
      });
    } catch (cause) {
      console.error("Failed to send magic link:", cause);
      return message(form, "Failed to send magic link", { status: 500 });
    }

    return message(form, "Check your inbox for a secure sign in link.");
  },
} satisfies Actions;
