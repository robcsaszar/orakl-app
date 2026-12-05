export type Placement = "top" | "bottom";

export interface AnchoredInput {
  anchor: { top: number; bottom: number; left: number; right: number };
  panel: { width: number; height: number };
  viewport: { width: number; height: number };
  placement?: Placement;
  gap?: number;
  safezone?: number;
}

export interface AnchoredResult {
  top: number;
  left: number;
  placement: Placement;
}

export function computeAnchoredPosition(input: AnchoredInput): AnchoredResult {
  const gap = input.gap ?? 8;
  const safezone = input.safezone ?? 8;
  const preferred = input.placement ?? "bottom";
  const { anchor, panel, viewport } = input;

  const needed = panel.height + gap;
  const spaceBelow = viewport.height - anchor.bottom;
  const spaceAbove = anchor.top;

  let placement = preferred;
  if (
    preferred === "bottom" &&
    spaceBelow < needed &&
    spaceAbove > spaceBelow
  ) {
    placement = "top";
  } else if (
    preferred === "top" &&
    spaceAbove < needed &&
    spaceBelow > spaceAbove
  ) {
    placement = "bottom";
  }

  let top =
    placement === "bottom"
      ? anchor.bottom + gap
      : anchor.top - gap - panel.height;

  const anchorCenter = (anchor.left + anchor.right) / 2;
  let left = anchorCenter - panel.width / 2;
  left = Math.max(
    safezone,
    Math.min(left, viewport.width - panel.width - safezone),
  );
  top = Math.max(
    safezone,
    Math.min(top, viewport.height - panel.height - safezone),
  );

  return { top, left, placement };
}
