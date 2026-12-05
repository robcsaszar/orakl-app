<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLLabelAttributes } from "svelte/elements";
  import type { VariantProps } from "tailwind-variants";
  import { cn } from "tailwind-variants";
  import { checkboxOptionVariants } from "@/lib/constants/styles.constants";

  let {
    variant,
    locked = false,
    id,
    name,
    value,
    checked = $bindable(false),
    disabled = false,
    readonlyLocked = false,
    describedBy,
    onchange,
    class: className = "",
    children,
    ...props
  }: {
    variant?: VariantProps<typeof checkboxOptionVariants>["variant"];
    locked?: boolean;
    id?: string;
    name?: string;
    value?: string;
    checked?: boolean;
    disabled?: boolean;
    readonlyLocked?: boolean;
    describedBy?: string;
    onchange?: (e: Event & { currentTarget: HTMLInputElement }) => void;
    class?: string;
    children?: Snippet;
  } & Omit<HTMLLabelAttributes, "for" | "onchange"> = $props();
</script>

<label
  for={id}
  class={cn(checkboxOptionVariants({ variant, locked, class: className }))}
  {...props}
>
  {#if id}
    <input
      {id}
      {name}
      {value}
      type="checkbox"
      class="sr-only"
      bind:checked
      {disabled}
      aria-describedby={describedBy}
      aria-disabled={readonlyLocked || undefined}
      onclick={readonlyLocked ? (e) => e.preventDefault() : undefined}
      {onchange}
    />
  {/if}
  {@render children?.()}
</label>
