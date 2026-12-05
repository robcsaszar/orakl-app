<!-- WHY: docs/adr/0040-sky-and-bird-rendering-rules.md -->
<script lang="ts">
import type { SkyPhase } from "@orakl/shared";
  import Background from "$lib/components/Background.svelte";
  import DynamicBackground from "$lib/components/DynamicBackground.svelte";
  import { daySeed } from "@/lib/birds/seed";
  import { windFor } from "@/lib/sky-wind";

  let { phase, dynamic }: { phase: SkyPhase; dynamic: boolean } = $props();

  const seed = daySeed(new Date());
  const wind = $derived(windFor(seed, phase));

  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  const birds = __FEATURE_BIRDS__ ? import("$lib/components/Birds.svelte") : null;
</script>

<Background timeOfDay={phase} {wind} {seed} />
{#if birds}
  {#await birds then { default: Birds }}
    <Birds timeOfDay={phase} />
  {:catch}
    <!-- WHY: docs/adr/0040-sky-and-bird-rendering-rules.md -->
  {/await}
{/if}
{#if dynamic}
  <DynamicBackground />
{/if}
