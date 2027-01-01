### Be strict at code review and always follow the standard code quality guidelines

no sloppy ternary operators use of or operator and operator unnecessaryly
follow all the best practices in code. code quality is paramount.

[sveltekit](https://svelte.dev/docs/kit/llms.txt)
[tiptap editor](https://raw.githubusercontent.com/ueberdosis/tiptap/refs/heads/main/skills/tiptap/SKILL.md)
[better-auth](https://better-auth.com/docs/beta/llms.txt)
[drizzle](https://orm.drizzle.team/llms-full.txt)
[probot](https://gitmcp.io/probot/probot)
[octokit](https://lobehub.com/skills/agentskillexchange-skills-octokit-javascript-github-sdk-rest-graphql-app-automation/skill.md)
[octokit](https://deepwiki.com/octokit/octokit.js)
[github-app](https://market.lobehub.com/s/skills/phrazzld-spellbook-github-app-scaffold)
[github-app](https://probot-probot.mintlify.app/mcp)
[bits-ui](https://www.bits-ui.com/llms.txt)
[skeleton ui](https://www.skeleton.dev/llms-svelte.txt)
[orpc](https://orpc.dev/llms.txt)
[vercel](https://vercel.com/llms.txt)
[posthog](https://posthog.com/llms.txt)
[vite](https://vite.dev/llms.txt)
[turborepo](https://turborepo.dev/llms.txt)
[ai-sdk](https://ai-sdk.dev/llms.txt)

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

Don't look into version control history for code review. Only look into the current code and follow the best practices in code. Do not suggest any code that has been deleted.

Don't assume anything about the code. Always ask for clarification if you are not sure about the code. Do not make any assumptions.
