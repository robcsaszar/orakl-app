<!-- WHY: docs/adr/0040-sky-and-bird-rendering-rules.md -->
<script lang="ts">
  import ConfirmButton from "@/lib/components/ui/ConfirmButton.svelte";
  import Icon from "@/lib/components/ui/Icon.svelte";
  import { hinted } from "./sky-panel.svelte";

  let {
    what,
    changed,
    onReset,
  }: {
    what: string;
    changed: boolean;
    onReset: () => void;
  } = $props();
</script>

<span
  class="flex transition-opacity duration-150 motion-reduce:transition-none {changed ? '' : 'pointer-events-none opacity-40'}"
  inert={!changed}
  use:hinted={what ? `Resets every setting on this tab: ${what}. The other tabs stay as they are.` : "This tab has no settings to reset."}
>
  <ConfirmButton label="Reset all" confirmLabel="Reset this tab?" confirmVariant="danger" iconPosition="left" revealDelay={0} duration={4000} onConfirm={onReset} class="gap-1.5 rounded-lg px-2 py-2 font-mono text-xs font-normal">
    {#snippet icon()}<Icon name="reset" usage="sky.reset-all" size="xs" />{/snippet}
    {#snippet confirmIcon()}<Icon name="confirm" usage="sky.reset-all-confirm" size="xs" />{/snippet}
  </ConfirmButton>
</span>
