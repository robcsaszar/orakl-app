<script lang="ts">
  import { untrack } from "svelte";
  import type { Snippet } from "svelte";
  import { setSoloSession } from "@/lib/svelte/soloSession.svelte.js";
  import type { SoloModeStore } from "@/lib/soloMode.store.js";

  const { session, children }: { session: SoloModeStore; children: Snippet } =
    $props();

  // WHY: docs/adr/0045-test-suite-rules.md
  untrack(() => setSoloSession(session));
</script>

{@render children()}
