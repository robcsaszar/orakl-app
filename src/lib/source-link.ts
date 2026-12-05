export const MAX_LABEL_LENGTH = 80;

export interface SourceLink {
  url: string;
  label: string;
  fullLabel: string;
}

interface SourceLike {
  url: string;
  label?: string | null;
}

function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

// WHY: docs/adr/0037-game-and-question-rules.md
export function toSourceLink(
  source: SourceLike | null | undefined,
): SourceLink | null {
  if (!source || !isHttpsUrl(source.url)) return null;

  let hostname: string;
  try {
    hostname = new URL(source.url).hostname;
  } catch {
    hostname = source.url;
  }

  // WHY: docs/adr/0037-game-and-question-rules.md
  const fullLabel = source.label?.trim() || hostname;
  const label =
    fullLabel.length > MAX_LABEL_LENGTH
      ? `${fullLabel.slice(0, MAX_LABEL_LENGTH)}…`
      : fullLabel;

  return { url: source.url, label, fullLabel };
}
