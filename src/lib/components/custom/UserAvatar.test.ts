import { render } from "svelte/server";
import { describe, expect, it } from "vite-plus/test";
import UserAvatar from "./UserAvatar.svelte";

describe("UserAvatar", () => {
  it("renders the GitHub avatar image when user.image is present", () => {
    const result = render(UserAvatar, {
      props: {
        user: {
          name: "Octocat",
          email: "octocat@github.com",
          image: "https://avatars.githubusercontent.com/u/583231?v=4",
        },
        class: "size-10 rounded-xl",
      },
    });

    expect(result.body).toContain('src="https://avatars.githubusercontent.com/u/583231?v=4"');
    expect(result.body).toContain('alt="Octocat"');
    expect(result.body).toContain("O");
  });

  it("renders only the fallback initial when user.image is missing or blank", () => {
    const result = render(UserAvatar, {
      props: {
        user: {
          name: "Octocat",
          email: "octocat@github.com",
          image: "   ",
        },
      },
    });

    expect(result.body).not.toContain("<img");
    expect(result.body).toContain("O");
  });
});
