import { Avatar as MeltAvatar } from "melt/builders";
import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { describe, expect, it } from "vite-plus/test";
import { AVATAR_CONTEXT_KEY } from "./context";
import { Avatar } from "./index";

describe("Avatar SSR", () => {
  it("renders Avatar.Root, Avatar.Fallback, and Avatar.Image without throwing", () => {
    const rootResult = render(Avatar.Root, {
      props: {
        src: "https://example.com/avatar.png",
      },
    });
    expect(rootResult.body).toContain('data-slot="avatar"');

    const avatar = new MeltAvatar({
      src: () => "https://example.com/avatar.png",
    });
    const context = new Map<unknown, unknown>([[AVATAR_CONTEXT_KEY, avatar]]);

    const fallbackChildren = createRawSnippet(() => ({
      render: () => "<span>AB</span>",
    }));
    const fallbackResult = render(Avatar.Fallback, {
      props: {
        class: "custom-fallback",
        children: fallbackChildren,
      },
      context,
    });
    expect(fallbackResult.body).toContain('data-slot="avatar-fallback"');
    expect(fallbackResult.body).toContain("data-melt-avatar-fallback");
    expect(fallbackResult.body).toContain("AB");

    const imageResult = render(Avatar.Image, {
      props: {
        alt: "User avatar",
      },
      context,
    });
    expect(imageResult.body).toContain('data-slot="avatar-image"');
    expect(imageResult.body).toContain("data-melt-avatar-image");
    expect(imageResult.body).toContain('src="https://example.com/avatar.png"');
    expect(imageResult.body).toContain('alt="User avatar"');
  });
});
