<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import type { IconUsage } from "$lib/icon-usages";
  import type { RoleName } from "$lib/icons";
  import Icon from "./Icon.svelte";
  import Popover from "./Popover.svelte";

  let {
    id,
    icon,
    usage,
    ariaLabel,
    title,
    buttonClass = "",
    shine = false,
    placement = "bottom",
    open = $bindable(false),
    children,
  }: {
    id: string;
    icon: RoleName;
    usage: IconUsage;
    ariaLabel: string;
    title?: string;
    buttonClass?: string;
    shine?: boolean;
    placement?: "top" | "bottom";
    open?: boolean;
    children?: Snippet;
  } = $props();

  let trigger = $state<HTMLElement | null>(null);
  // WHY: docs/adr/0042-interface-component-rules.md
  let applied = false;

  function panelEl() {
    return document.getElementById(id);
  }

  $effect(() => {
    const el = panelEl();
    if (!el) return;
    if (open && !applied) {
      el.showPopover?.();
      applied = true;
    } else if (!open && applied) {
      el.hidePopover?.();
      applied = false;
    }
  });

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") open = false;
  }
  // WHY: docs/adr/0042-interface-component-rules.md
  function onOutsideClick(e: MouseEvent) {
    if (!open) return;
    const target = e.target as Node | null;
    if (trigger?.contains(target) || panelEl()?.contains(target)) return;
    open = false;
  }
</script>

<svelte:window onkeydown={onKeydown} onclick={onOutsideClick} />

<span bind:this={trigger} class="inline-flex items-center">
  <Button
    unstyled
    type="button"
    aria-label={ariaLabel}
    aria-controls={id}
    aria-expanded={open}
    data-shine={shine ? "true" : undefined}
    onclick={() => (open = !open)}
    class={buttonClass}
  >
    <Icon name={icon} {usage} size="sm" />
  </Button>
</span>
<Popover
  {id}
  anchorEl={trigger}
  {title}
  {placement}
  onClose={() => (open = false)}
>
  {@render children?.()}
</Popover>
