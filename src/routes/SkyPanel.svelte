<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "@/lib/components/ui/Button.svelte";
  import Card from "@/lib/components/ui/Card.svelte";
  import Tabs from "@/lib/components/ui/Tabs.svelte";
  import SkyBarTool from "./SkyBarTool.svelte";
  import SkyHistory from "./SkyHistory.svelte";
  import SkySave from "./SkySave.svelte";
  import { skyHint, skyView, steadySliders } from "./sky-panel.svelte";

  const toggle = (view: "history" | "save") => (skyView.view = skyView.view === view ? "settings" : view);

  interface Mode {
    key: string;
    label: string;
  }

  let {
    mode,
    modes,
    onmode,
    open = $bindable(true),
    wide = false,
    savedNote = false,
    tools,
    children,
  }: {
    mode: Mode;
    modes: Mode[];
    onmode?: (key: string) => void;
    open?: boolean;
    wide?: boolean;
    savedNote?: boolean;
    tools: Snippet;
    children: Snippet;
  } = $props();
</script>

{#if !open}
  <Button variant="outline" intent="compact" radius="rounded" class="fixed bottom-4 left-4 z-50 bg-background/95 font-serif text-base" onclick={() => (open = true)}>
    {mode.label}
  </Button>
{:else}
  <Card
    padding="none"
    variant="ground"
    role="region"
    aria-label="{mode.label} controls"
    tabindex={-1}
    class="fixed z-50 gap-0 overflow-hidden border-secondary/40 bg-background/95 font-sans shadow-2xl backdrop-blur-md focus-visible:outline-hidden max-sm:inset-x-0 max-sm:bottom-0 max-sm:h-[50dvh] max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 sm:bottom-4 sm:left-4 sm:h-[min(56rem,calc(100dvh-2rem))] sm:max-w-[calc(100vw-2rem)] {wide
      ? 'sm:w-[64rem]'
      : 'sm:w-[36rem]'}"
  >
    <Tabs
      tabs={modes.length ? modes : [mode]}
      selected={mode.key}
      onSelect={(key) => onmode?.(key)}
      label="Which part of the sky to change"
      class="min-h-0 flex-1 gap-0 pt-2 max-sm:pt-1"
      bleed="pl-2 max-sm:pl-1"
      panelClass="flex min-h-0 flex-1 flex-col"
    >
      {#snippet aside()}
        <div class="flex items-center pr-3 max-sm:pr-1.5" role="toolbar" aria-label="{mode.label} tools">
          {@render tools()}
          <span class="mx-1 h-5 w-px bg-secondary/20 max-sm:hidden" aria-hidden="true"></span>
          <SkyBarTool name="revisions" usage="sky.panel-bar" label="History of the whole sky" onclick={() => toggle("history")} pressed={skyView.view === "history"} />
          <SkyBarTool name="upload" usage="sky.panel-bar" label="Save and share the whole sky" onclick={() => toggle("save")} pressed={skyView.view === "save"} />
          <span class="mx-1 h-5 w-px bg-secondary/20 max-sm:hidden" aria-hidden="true"></span>
          <SkyBarTool name="dismiss" usage="sky.panel-bar" label="Hide the controls (Esc)" onclick={() => (open = false)} />
        </div>
      {/snippet}
      {#snippet panel()}
        {#if skyView.view === "history"}
          <SkyHistory />
        {:else if skyView.view === "save"}
          <SkySave />
        {:else}
          <!-- WHY: docs/adr/0040-sky-and-bird-rendering-rules.md -->
          <div class="contents [&_input[type=range]]:touch-pan-y" use:steadySliders>
            {@render children()}
          </div>
        {/if}
      {/snippet}
    </Tabs>

    <!-- WHY: docs/adr/0040-sky-and-bird-rendering-rules.md -->
    <p class="flex h-[calc(2lh+1rem)] shrink-0 items-start gap-3 border-t border-secondary/15 px-6 py-2 text-xs leading-relaxed text-foreground-darker max-sm:px-4" aria-live="off">
      <span class="line-clamp-2 min-w-0 flex-1">
      {#if skyHint.text}
        {skyHint.text}
      {:else}
        <span class="[@media(pointer:coarse)]:hidden">Point at a setting to see what it does.</span>
        <span class="[@media(pointer:fine)]:hidden">Hold a finger on a setting to see what it does.</span>
      {/if}
      </span>
      <span class="shrink-0 font-mono text-xs transition-opacity duration-300 {savedNote ? 'opacity-100' : 'opacity-0'}" aria-hidden="true">saved</span>
    </p>
  </Card>
{/if}
