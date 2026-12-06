<!-- WHY: docs/adr/0040-sky-and-bird-rendering-rules.md -->
<script lang="ts">
  import Button from "@/lib/components/ui/Button.svelte";
  import Icon from "@/lib/components/ui/Icon.svelte";

  let {
    label,
    changed,
    onclick,
    tip = "Changed. Click to reset it.",
  }: {
    label: string;
    changed: boolean;
    onclick: () => void;
    tip?: string;
  } = $props();
</script>

<Button
  unstyled
  aria-label="Reset {label.toLowerCase()}"
  data-tooltip={changed ? tip : undefined}
  disabled={!changed}
  tabindex={changed ? 0 : -1}
  class="relative inline-flex size-4 shrink-0 items-center justify-center rounded-full text-primary transition-[opacity,scale] duration-150 ease-out before:absolute before:content-[''] [@media(pointer:coarse)]:before:-inset-3 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-secondary motion-reduce:transition-none {changed
    ? 'cursor-pointer opacity-100 hover:text-foreground'
    : 'pointer-events-none scale-50 opacity-0'}"
  onclick={(e: MouseEvent) => {
    // It sits inside the setting's label: the click is its own, not the setting's.
    e.preventDefault();
    e.stopPropagation();
    onclick();
  }}
>
  <Icon name="reset" usage="sky.setting-reset" size="xs" />
</Button>
