<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "tailwind-variants";

  let {
    value,
    label,
    class: className = "",
    barClass = "",
    ...props
  }: {
    value: number;
    label: string;
    class?: string;
    barClass?: string;
  } & HTMLAttributes<HTMLDivElement> = $props();

  const clamped = $derived(Math.max(0, Math.min(100, value)));
</script>

<!-- WHY: docs/adr/0042-interface-component-rules.md -->
<div
  role="progressbar"
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={Math.round(clamped)}
  aria-label={label}
  class={cn("relative h-2 w-full overflow-hidden rounded-full bg-secondary/25", className)}
  {...props}
>
  <div
    aria-hidden="true"
    class={cn(
      "absolute inset-0 origin-left rounded-full bg-secondary transition-transform duration-300 ease-ease-in-out-quart",
      barClass,
    )}
    style:transform="scaleX({clamped / 100})"
  ></div>
</div>
