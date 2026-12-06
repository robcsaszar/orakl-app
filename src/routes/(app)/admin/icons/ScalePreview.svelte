<script lang="ts">
  import { setContext, type Snippet } from "svelte";
  import { ICON_SCALE_CONTEXT, type IconScale } from "$lib/icons";

  let { scale, children }: { scale: () => IconScale; children: Snippet } = $props();

  // svelte-ignore state_referenced_locally
  setContext(ICON_SCALE_CONTEXT, scale);
</script>

{@render children()}
