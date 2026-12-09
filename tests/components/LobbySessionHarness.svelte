<script lang="ts">
  import { untrack } from "svelte";
  import type { Snippet } from "svelte";
  import { setQuizSession } from "@/lib/svelte/quizSession.svelte.js";
  import type { MockQuizSession } from "@/lib/svelte/mockQuizSession.svelte.js";

  const { session, children }: { session: MockQuizSession; children: Snippet } = $props();

  // WHY: docs/adr/0045-test-suite-rules.md
  untrack(() => setQuizSession(session));
</script>

{@render children()}
