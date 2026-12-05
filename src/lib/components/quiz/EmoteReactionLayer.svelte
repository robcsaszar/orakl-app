<script module lang="ts">
  export const LONG_PRESS_MS = 500;
  export const DOUBLE_TAP_MS = 300;
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "$lib/components/ui/Button.svelte";
  import { cn } from "tailwind-variants";
  import { MediaQuery } from "svelte/reactivity";
  import EmotePetal from "./EmotePetal.svelte";
  import SentEmote from "./SentEmote.svelte";

  let {
    pickedEmotes,
    emoteSrc,
    emoteStillSrc = emoteSrc,
    emoteTitle = (id: string) => id,
    activeEmotes,
    canEmote,
    onSend,
    intermission = false,
    mode = "overlay",
    children,
  }: {
    pickedEmotes: string[];
    emoteSrc: (emoteId: string) => string;
    emoteStillSrc?: (emoteId: string) => string;
    emoteTitle?: (emoteId: string) => string;
    activeEmotes: {
      uid: string;
      playerId: string;
      emoteId: string;
      offsetX: number;
      offsetY: number;
    }[];
    canEmote: boolean;
    onSend: (emoteId: string, offsetX: number, offsetY: number) => void;
    intermission?: boolean;
    // WHY: docs/adr/0042-interface-component-rules.md
    mode?: "overlay" | "wrapper";
    children: Snippet;
  } = $props();

  let areaEl = $state<HTMLDivElement | undefined>(undefined);
  let emoteMenu = $state<{ x: number; y: number } | null>(null);
  let hoverIndex = $state<number | null>(null);
  let longPressTimer: ReturnType<typeof setTimeout> | null = null;
  let pressStart: { x: number; y: number } | null = null;
  // WHY: docs/adr/0042-interface-component-rules.md
  let keepOnRelease = false;
  let swallowClick: AbortController | null = null;
  const MOVE_CANCEL_PX = 10;
  const DOUBLE_TAP_SLOP_PX = 30;
  let lastTap: { x: number; y: number; at: number } | null = null;
  const FAN_ARC_DEG = 140;
  const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
  const srcOf = (emoteId: string) =>
    reducedMotion.current ? emoteStillSrc(emoteId) : emoteSrc(emoteId);
  // WHY: docs/adr/0042-interface-component-rules.md
  const coarsePointer = new MediaQuery("(pointer: coarse)");
  const petalSize = $derived(coarsePointer.current ? 64 : 48);
  const emoteSize = $derived(coarsePointer.current ? 80 : 56);
  const fanRadiusPx = $derived(coarsePointer.current ? 112 : 88);
  const hitRadiusPx = $derived(coarsePointer.current ? 50 : 38);

  $effect(() => {
    if (!canEmote) emoteMenu = null;
  });

  // WHY: docs/adr/0042-interface-component-rules.md
  $effect(() => {
    if (!emoteMenu) return;
    const dismissIfNoPick = (e: PointerEvent) => {
      // WHY: docs/adr/0042-interface-component-rules.md
      if ((e.target as Element | null)?.closest?.("[data-emote-fan]")) return;
      if (keepOnRelease) {
        keepOnRelease = false;
        return;
      }
      if (hoverIndex === null) emoteMenu = null;
      hoverIndex = null;
    };
    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener("pointerup", dismissIfNoPick, { signal });
    window.addEventListener("pointercancel", dismissIfNoPick, { signal });
    return () => {
      listeners.abort();
    };
  });

  function clamp01(n: number): number {
    return Math.min(1, Math.max(0, n));
  }

  function pointToFraction(clientX: number, clientY: number): { x: number; y: number } | null {
    if (!areaEl) return null;
    const rect = areaEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  }

  function openEmoteMenu(clientX: number, clientY: number) {
    if (!canEmote) return;
    const point = pointToFraction(clientX, clientY);
    if (point) emoteMenu = point;
  }

  function cancelLongPress() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    pressStart = null;
  }

  function handlePointerDown(e: PointerEvent) {
    if (!canEmote || (e.pointerType === "mouse" && e.button !== 0)) return;
    // WHY: docs/adr/0042-interface-component-rules.md
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const tap = lastTap;
    lastTap = null;
    if (
      tap &&
      Date.now() - tap.at <= DOUBLE_TAP_MS &&
      Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= DOUBLE_TAP_SLOP_PX
    ) {
      openForTap(e.clientX, e.clientY);
      return;
    }
    pressStart = { x: e.clientX, y: e.clientY };
    const { clientX, clientY } = e;
    longPressTimer = setTimeout(() => {
      longPressTimer = null;
      openEmoteMenu(clientX, clientY);
    }, LONG_PRESS_MS);
  }

  // WHY: docs/adr/0042-interface-component-rules.md
  function wrapperPointerDown(e: PointerEvent) {
    if (!canEmote || emoteMenu || (e.pointerType === "mouse" && e.button !== 0)) return;
    pressStart = { x: e.clientX, y: e.clientY };
    const { clientX, clientY } = e;
    longPressTimer = setTimeout(() => {
      longPressTimer = null;
      openForTap(clientX, clientY);
    }, LONG_PRESS_MS);
  }

  function openForTap(clientX: number, clientY: number) {
    openEmoteMenu(clientX, clientY);
    if (!emoteMenu || !areaEl) return;
    keepOnRelease = true;
    const stop = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
    };
    swallowClick = new AbortController();
    areaEl.addEventListener("click", stop, { capture: true, once: true, signal: swallowClick.signal });
  }

  function wrapperPointerUp(e: PointerEvent) {
    cancelLongPress();
    if (emoteMenu) updateHoverFromPoint(e.clientX, e.clientY);
    if (emoteMenu && hoverIndex !== null) {
      // WHY: docs/adr/0042-interface-component-rules.md
      keepOnRelease = false;
      pickEmote(pickedEmotes[hoverIndex]);
    }
    hoverIndex = null;
    dropSwallow();
  }

  // WHY: docs/adr/0042-interface-component-rules.md
  function dropSwallow() {
    const swallow = swallowClick;
    swallowClick = null;
    if (swallow) setTimeout(() => swallow.abort(), 0);
  }

  function wrapperPointerCancel() {
    cancelLongPress();
    keepOnRelease = false;
    dropSwallow();
  }

  function wrapperContextMenu(e: MouseEvent) {
    if (!canEmote) return;
    // WHY: docs/adr/0042-interface-component-rules.md
    if ((e.target as Element | null)?.closest("a, button, input, select, textarea, label"))
      return;
    e.preventDefault();
    cancelLongPress();
    if (!emoteMenu) {
      openEmoteMenu(e.clientX, e.clientY);
      keepOnRelease = !!emoteMenu;
    }
  }

  function fanOffset(index: number, total: number): { dx: number; dy: number } {
    const angleDeg =
      total <= 1 ? -90 : -90 - FAN_ARC_DEG / 2 + (index / (total - 1)) * FAN_ARC_DEG;
    const angle = (angleDeg * Math.PI) / 180;
    return {
      dx: Math.round(Math.cos(angle) * fanRadiusPx),
      dy: Math.round(Math.sin(angle) * fanRadiusPx),
    };
  }

  function iconScreenPos(dx: number, dy: number): { x: number; y: number } | null {
    if (!areaEl || !emoteMenu) return null;
    const rect = areaEl.getBoundingClientRect();
    return {
      x: rect.left + emoteMenu.x * rect.width + dx,
      y: rect.top + emoteMenu.y * rect.height + dy,
    };
  }

  function updateHoverFromPoint(clientX: number, clientY: number) {
    if (!emoteMenu) {
      hoverIndex = null;
      return;
    }
    let closest: number | null = null;
    let closestDist = hitRadiusPx;
    for (let i = 0; i < pickedEmotes.length; i++) {
      const { dx, dy } = fanOffset(i, pickedEmotes.length);
      const pos = iconScreenPos(dx, dy);
      if (!pos) continue;
      const dist = Math.hypot(clientX - pos.x, clientY - pos.y);
      if (dist <= closestDist) {
        closestDist = dist;
        closest = i;
      }
    }
    hoverIndex = closest;
  }

  function handlePointerMove(e: PointerEvent) {
    if (emoteMenu) {
      updateHoverFromPoint(e.clientX, e.clientY);
      return;
    }
    if (!pressStart) return;
    const dx = e.clientX - pressStart.x;
    const dy = e.clientY - pressStart.y;
    if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) cancelLongPress();
  }

  function handlePointerUp(e: PointerEvent) {
    lastTap = longPressTimer ? { x: e.clientX, y: e.clientY, at: Date.now() } : null;
    cancelLongPress();
    dropSwallow();
    // WHY: docs/adr/0042-interface-component-rules.md
    if (keepOnRelease) return;
    if (emoteMenu) {
      const emoteId = hoverIndex !== null ? pickedEmotes[hoverIndex] : undefined;
      if (emoteId) pickEmote(emoteId);
      else emoteMenu = null;
    }
    hoverIndex = null;
  }

  function handlePointerCancel() {
    cancelLongPress();
    dropSwallow();
    lastTap = null;
    emoteMenu = null;
    hoverIndex = null;
  }

  // WHY: docs/adr/0042-interface-component-rules.md
  function handleContextMenu(e: MouseEvent) {
    e.preventDefault();
    if (!canEmote || emoteMenu) return;
    cancelLongPress();
    openEmoteMenu(e.clientX, e.clientY);
    keepOnRelease = !!emoteMenu;
  }

  // WHY: docs/adr/0042-interface-component-rules.md
  function pickEmote(emoteId: string) {
    if (!emoteMenu) return;
    onSend(emoteId, emoteMenu.x, emoteMenu.y);
    emoteMenu = null;
    keepOnRelease = false;
  }
</script>

<style>
  .emote-area {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    /* Without this, the browser treats a moving touch as a page-scroll
       gesture and fires pointercancel on us mid-drag, killing the fan. */
    touch-action: none;
  }
</style>

<div
  bind:this={areaEl}
  class={cn("relative", [intermission ? "blur-sm pointer-events-none select-none" : ""])}
  role="presentation"
  oncontextmenu={mode === "wrapper" ? wrapperContextMenu : handleContextMenu}
  onpointerdown={mode === "wrapper" ? wrapperPointerDown : undefined}
  onpointermove={mode === "wrapper" ? handlePointerMove : undefined}
  onpointerup={mode === "wrapper" ? wrapperPointerUp : undefined}
  onpointercancel={mode === "wrapper" ? wrapperPointerCancel : undefined}
  style={mode === "wrapper" && canEmote ? "-webkit-touch-callout: none" : undefined}
>
  {#each activeEmotes as emote (emote.uid)}
    <div
      class="pointer-events-none absolute z-20"
      style="top:calc({emote.offsetY * 100}% - {emoteSize}px);left:calc({emote.offsetX * 100}% - {emoteSize / 2}px)"
    >
      <SentEmote src={srcOf(emote.emoteId)} size={emoteSize} reducedMotion={reducedMotion.current} />
    </div>
  {/each}

  {#if canEmote && mode === "overlay"}
    <!-- WHY: docs/adr/0042-interface-component-rules.md -->
    <div
      class="emote-area absolute inset-0 z-20"
      role="presentation"
      aria-hidden="true"
      onpointerdown={handlePointerDown}
      onpointermove={handlePointerMove}
      onpointerup={handlePointerUp}
      onpointercancel={handlePointerCancel}
      oncontextmenu={handleContextMenu}
    ></div>
  {/if}

  {#if emoteMenu}
    <button
      type="button"
      class="fixed inset-0 z-30 cursor-default"
      aria-label="Dismiss emote menu"
      onclick={() => (emoteMenu = null)}
    ></button>
    <div data-emote-fan class="pointer-events-none absolute z-40" style="left:{emoteMenu.x * 100}%;top:{emoteMenu.y * 100}%">
      {#each pickedEmotes as emoteId, i (emoteId)}
        {@const { dx, dy } = fanOffset(i, pickedEmotes.length)}
        <EmotePetal {dx} {dy} index={i} size={petalSize} reducedMotion={reducedMotion.current}>
          <Button
            unstyled
            onclick={() => pickEmote(emoteId)}
            class={cn(
              "p-1 transition-transform hover:-translate-y-1.5 hover:scale-125 active:scale-90",
              hoverIndex === i ? "-translate-y-1.5 scale-125" : "",
            )}
            aria-label={`Send ${emoteTitle(emoteId)}`}
          >
            <img
              src={srcOf(emoteId)}
              alt=""
              width={petalSize}
              height={petalSize}
              class="max-w-none"
              style="width:{petalSize}px;height:{petalSize}px"
              draggable="false"
            />
          </Button>
        </EmotePetal>
      {/each}
    </div>
  {/if}

  {@render children()}
</div>
