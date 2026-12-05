// WHY: docs/adr/0037-game-and-question-rules.md

const ESCAPE_RE = /[&<>"']/g;
const ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(text: string): string {
  return text.replace(ESCAPE_RE, (char) => ESCAPE_MAP[char] ?? char);
}

// WHY: docs/adr/0037-game-and-question-rules.md
const SPAN_RE =
  /\*\*(?!\s)(.+?)(?<!\s)\*\*|(?<![A-Za-z0-9])__(?!\s)(.+?)(?<!\s)__(?![A-Za-z0-9])|\*(?!\s)(.+?)(?<!\s)\*|(?<![A-Za-z0-9])_(?!\s)(.+?)(?<!\s)_(?![A-Za-z0-9])/g;

const NESTED_ITALIC_RE =
  /\*(?!\s)(.+?)(?<!\s)\*|(?<![A-Za-z0-9])_(?!\s)(.+?)(?<!\s)_(?![A-Za-z0-9])/g;

function renderNestedItalic(text: string): string {
  let out = "";
  let lastIndex = 0;

  for (const match of text.matchAll(NESTED_ITALIC_RE)) {
    const index = match.index ?? 0;
    out += escapeHtml(text.slice(lastIndex, index));
    const inner = match[1] ?? match[2] ?? "";
    out += `<em>${escapeHtml(inner)}</em>`;
    lastIndex = index + match[0].length;
  }

  out += escapeHtml(text.slice(lastIndex));
  return out;
}

export function renderNoteHtml(note: string): string {
  let out = "";
  let lastIndex = 0;

  for (const match of note.matchAll(SPAN_RE)) {
    const index = match.index ?? 0;
    out += escapeHtml(note.slice(lastIndex, index));

    const [, boldStar, boldUnderscore, italicStar, italicUnderscore] = match;
    if (boldStar !== undefined) {
      out += `<strong>${renderNestedItalic(boldStar)}</strong>`;
    } else if (boldUnderscore !== undefined) {
      out += `<strong>${renderNestedItalic(boldUnderscore)}</strong>`;
    } else if (italicStar !== undefined) {
      out += `<em>${escapeHtml(italicStar)}</em>`;
    } else if (italicUnderscore !== undefined) {
      out += `<em>${escapeHtml(italicUnderscore)}</em>`;
    }

    lastIndex = index + match[0].length;
  }

  out += escapeHtml(note.slice(lastIndex));
  return out;
}
