import { render } from "svelte/server";
import { describe, expect, it } from "vite-plus/test";
import AvatarSsrFixture from "./avatar-ssr-fixture.svelte";

describe("Avatar SSR", () => {
  it("renders Avatar.Root, Avatar.Fallback, and Avatar.Image with bits-ui without throwing", () => {
    const result = render(AvatarSsrFixture, {
      props: {
        src: "https://example.com/avatar.png",
        alt: "User avatar",
        fallbackText: "AB",
      },
    });

    expect(result.body).toContain('data-slot="avatar"');
    expect(result.body).toContain("data-avatar-root");
    expect(result.body).toContain('data-slot="avatar-fallback"');
    expect(result.body).toContain("data-avatar-fallback");
    expect(result.body).toContain("AB");
    expect(result.body).toContain('data-slot="avatar-image"');
    expect(result.body).toContain("data-avatar-image");
    expect(result.body).toContain('src="https://example.com/avatar.png"');
    expect(result.body).toContain('alt="User avatar"');
  });
});
