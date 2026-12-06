<script lang="ts">
  import type { Snippet } from "svelte";
  import { Spring } from "svelte/motion";

  let {
    dx,
    dy,
    index,
    size,
    reducedMotion,
    children,
  }: {
    dx: number;
    dy: number;
    index: number;
    size: number;
    reducedMotion: boolean;
    children: Snippet;
  } = $props();

  const spring = new Spring({ x: 0, y: 0, scale: 0 });

  const staggerMs = $derived(index * 20);

  // WHY: docs/adr/0042-interface-component-rules.md
  $effect(() => {
    spring.stiffness = reducedMotion ? 1 : 0.12;
    spring.damping = reducedMotion ? 1 : 0.42;
  });

  let staggerTimer: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    if (reducedMotion) {
      spring.set({ x: dx, y: dy, scale: 1 }, { instant: true });
      return;
    }
    staggerTimer = setTimeout(() => {
      staggerTimer = null;
      spring.target = { x: dx, y: dy, scale: 1 };
    }, staggerMs);
    return () => {
      if (staggerTimer) {
        clearTimeout(staggerTimer);
        staggerTimer = null;
      }
    };
  });
</script>

<div
  class="pointer-events-auto absolute"
  data-stagger-ms={staggerMs}
  style="left:{-size / 2}px;top:{-size / 2}px;width:{size}px;height:{size}px;transform:translate({spring.current.x}px, {spring.current.y}px) scale({spring.current.scale})"
>
  {@render children()}
</div>
