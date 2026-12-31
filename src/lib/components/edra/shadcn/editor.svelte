<script lang="ts">
import { cn } from "#lib/utils";
import TiptapContent from "../tiptap/components/TiptapContent.svelte";
import {
	Link,
	MathBlock,
	MathInline,
	TableColMenu,
	TableRowMenu,
} from "./components/menu/index";
import "./editor.css";
import { mode } from "mode-watcher";
import { setMermaidTheme } from "./components/mermaid/loader";

interface Props {
	class?: string;
}
const { class: className = "" }: Props = $props();

$effect(() => {
	if (mode.current === "dark") {
		setMermaidTheme("dark");
	} else {
		setMermaidTheme("default");
	}
});
</script>

<svelte:head>
  <link
    rel="stylesheet"
    href="https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css"
  />
</svelte:head>

<Link />
<MathBlock />
<MathInline />
<TableColMenu />
<TableRowMenu />
<TiptapContent class={cn("relative", className)} />
