<script lang="ts">
  import { cn } from "tailwind-variants";
  import Switch from "./Switch.svelte";

  let {
    label,
    description,
    checked = false,
    disabled = false,
    size = "default",
    class: className = "",
    onchange,
  }: {
    label: string;
    description?: string;
    checked?: boolean;
    disabled?: boolean;
    size?: "default" | "sm";
    class?: string;
    onchange?: (checked: boolean) => void;
  } = $props();
</script>

<div class={cn("flex items-center justify-between gap-3", className)}>
  <!-- WHY: docs/adr/0042-interface-component-rules.md -->
  <button
    type="button"
    tabindex="-1"
    aria-hidden="true"
    {disabled}
    class="flex min-w-0 flex-col items-start text-left cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-50"
    onclick={() => onchange?.(!checked)}
  >
    <span class={size === "sm" ? "font-mono text-xs" : "text-lg"}>{label}</span>
    {#if description}
      <span class={cn("text-foreground-darker", size === "sm" ? "text-[11px] leading-snug" : "text-sm")}>{description}</span>
    {/if}
  </button>
  <Switch label={description ? `${label}. ${description}` : label} {checked} {disabled} {onchange} />
</div>
