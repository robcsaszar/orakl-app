<!-- WHY: docs/adr/0040-sky-and-bird-rendering-rules.md -->
<script lang="ts">
  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import BirdControls from "./BirdControls.svelte";
  import CloudControls from "./CloudControls.svelte";
  import SkyColourControls from "./SkyColourControls.svelte";
  import StarControls from "./StarControls.svelte";
  import { keepNow, skyTabs } from "./sky-panel.svelte";

  const MODES = [
    { key: "sky", label: "Sky" },
    { key: "stars", label: "Stars" },
    { key: "clouds", label: "Clouds" },
    ...(__FEATURE_BIRDS__ ? [{ key: "birds", label: "Birds" }] : []),
  ];

  const asked = (key: string) => page.url.searchParams.has(key);
  let mode = $state(asked("clouds") ? "clouds" : __FEATURE_BIRDS__ && asked("birds") ? "birds" : asked("stars") ? "stars" : asked("sky") ? "sky" : "clouds");
  let open = $state(true);
  const onmode = (key: string) => (mode = key);

  for (const { key } of MODES) {
    const named = page.url.searchParams.get(key);
    if (named) skyTabs[key] = named;
  }
  $effect(() => {
    const tab = skyTabs[mode];
    const url = new URL(location.href);
    for (const { key } of MODES) url.searchParams.delete(key);
    url.searchParams.set(mode, tab ?? "");
    const next = `${url.pathname}${url.search.replace(/=(?=&|$)/g, "")}${url.hash}`;
    let again: ReturnType<typeof setTimeout> | undefined;
    const write = () => {
      if (next === `${location.pathname}${location.search}${location.hash}`) return;
      try {
        replaceState(next, page.state);
      } catch {
        // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
        again = setTimeout(write, 50);
      }
    };
    // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    again = setTimeout(write, 0);
    return () => clearTimeout(again);
  });
</script>

<svelte:window onpagehide={keepNow} />

<SkyColourControls shown={mode === "sky"} bind:open modes={MODES} {onmode} />
<StarControls shown={mode === "stars"} bind:open modes={MODES} {onmode} />
<CloudControls shown={mode === "clouds"} bind:open modes={MODES} {onmode} />
{#if __FEATURE_BIRDS__}
  <BirdControls shown={mode === "birds"} bind:open modes={MODES} {onmode} />
{/if}
