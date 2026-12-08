<script lang="ts">
import { hasPower } from "@orakl/shared";
import type { SkyPhase } from "@orakl/shared";
  import type { Snippet } from "svelte";
  import { onMount } from "svelte";
  import { afterNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import type { LayoutData } from "./$types";
  import "@/styles/global.css";
  import "$lib/styles/fonts.css";
  
  import { subscribeSkyPhase } from "@/lib/sky-phase";
  import {
    recordNavigation,
    recordRoute,
  } from "@/lib/svelte/route-history.svelte.js";
  import { setPowerUser } from "@/lib/svelte/powerUser.svelte.js";
  
  import { Toaster } from "svelte-sonner";
  import IconDraftBar from "$lib/components/admin/IconDraftBar.svelte";
  import Tooltip from "$lib/components/ui/Tooltip.svelte";
  import FeedbackWidget from "./FeedbackWidget.svelte";

  let { children, data }: { children: Snippet; data: LayoutData } = $props();

  // WHY: docs/adr/0044-route-and-page-rules.md
  setPowerUser(() => hasPower(data.user, "is-power-user"));

  afterNavigate(({ type, from, to }) => {
    if (to?.url.pathname) recordRoute(to.url.pathname);
    recordNavigation({
      type,
      from: from?.url.pathname ?? null,
      to: to?.url.pathname ?? null,
    });
  });

  // WHY: docs/adr/0044-route-and-page-rules.md
  // svelte-ignore state_referenced_locally
  let livePhase = $state<SkyPhase>(data.theme.phase);

  onMount(() => subscribeSkyPhase((p) => (livePhase = p)));

  const faviconHref = import.meta.env.DEV ? "/favicon-dev.svg" : "/favicon.svg";

  // WHY: docs/adr/0044-route-and-page-rules.md
  const skyLayer = __FEATURE_SKY__
    ? import("$lib/components/SkyLayer.svelte")
    : null;

  // WHY: docs/adr/0044-route-and-page-rules.md
  const skyControls = $derived(
    __FEATURE_SKY__ &&
      (page.url.searchParams.has("sky") || page.url.searchParams.has("stars") || page.url.searchParams.has("clouds") || (__FEATURE_BIRDS__ && page.url.searchParams.has("birds")))
      ? import("./SkyControls.svelte")
      : null,
  );
</script>

<svelte:head>
  <link rel="icon" type="image/svg+xml" href={faviconHref} />
</svelte:head>

<div class="fixed inset-0 isolate overflow-hidden pointer-events-none" aria-hidden="true">
  {#if skyLayer}
    {#await skyLayer then { default: SkyLayer }}
      <SkyLayer phase={livePhase} dynamic={data.theme.mode === "dynamic"} />
    {:catch}
    {/await}
  {/if}
  <div class="bg-noise-10 absolute inset-0 z-30 opacity-50"></div>
</div>

<div class="relative z-10">
  {@render children()}
</div>
{#if skyControls}
  {#await skyControls then { default: SkyControls }}
    <SkyControls />
  {:catch}
  {/await}
{/if}
<Toaster position="bottom-right" theme="dark" />
<Tooltip />
{#if data.iconScaleDraft || (data.iconDrafts && Object.keys(data.iconDrafts).length > 0)}
  <IconDraftBar />
{/if}
{#if data.feedbackWidgetEnabled}
  <FeedbackWidget />
{/if}
