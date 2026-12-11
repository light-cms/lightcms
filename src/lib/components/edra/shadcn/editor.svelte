<script lang="ts">
import TiptapContent from "../tiptap/components/TiptapContent.svelte";
import { cn } from "#lib/utils";
import { Link, MathBlock, MathInline, TableColMenu, TableRowMenu } from "./components/menu/index";
import "./editor.css";
import mermaid from "mermaid";
import { mode } from "mode-watcher";

interface Props {
	class?: string;
}
const { class: className = "" }: Props = $props();

mermaid.initialize({
	startOnLoad: false,
	theme: mode.current === "dark" ? "dark" : "default",
	securityLevel: "loose",
	fontFamily: "inherit",
});
</script>

<Link />
<MathBlock />
<MathInline />
<TableColMenu />
<TableRowMenu />
<TiptapContent class={cn('relative', className)} />
