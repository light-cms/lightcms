import type { PageLoad } from "./$types";

export const prerender = true;

const demoBody = `## Try the editor

This is the same editor used inside LightCMS, loaded with a sample post. Type, format text, and test changes right here. Nothing leaves your browser.

> Select text to open the formatting menu, or drag the handle beside a block to reorder sections.

### What you can try

- **Rich text** with headings, lists, and links
- **Raw markdown** using the toggle in the top bar
- **Frontmatter** editing for structured metadata
- Local grammar and spelling checks with Harper

1. Click anywhere in the post
2. Make a change
3. Press **Save** to see the status update

| Feature | Available |
| --- | --- |
| Rich text | Yes |
| Markdown | Yes |
| Frontmatter | Yes |

\`\`\`ts
const post = {
  title: "Hello, LightCMS",
  draft: false,
};
\`\`\`

- [x] Edit this post
- [ ] Publish your first post
`;

export const load: PageLoad = () => {
  return {
    file: {
      path: "posts/hello-lightcms.md",
      filename: "hello-lightcms.md",
      extension: "md",
      sha: "d3a0c0f7e1b2a3c4d5e6f708192a3b4c5d6e7f80",
      isMarkdown: true,
      frontMatter: {
        title: "Hello, LightCMS",
        description: "A sample post for trying the LightCMS editor.",
        image: "/og-image.png",
        date: "2026-10-22",
        author: "LightCMS Team",
        tags: ["demo", "editor"],
        draft: false,
      },
      body: demoBody,
      rawContent: demoBody,
    },
    repository: "lightcms/demo",
    branch: "main",
  };
};
