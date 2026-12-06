export function parseDistParam(
  raw: string | null,
  slots: number,
): number[] | null {
  if (!raw) return null;
  const parts = raw.split(",").map((v) => Math.max(0, parseInt(v, 10) || 0));
  while (parts.length < slots) parts.push(0);
  return parts.slice(0, slots);
}

export function defaultBotDistribution(
  slots: number,
  botCount: number,
): number[] {
  const counts = new Array(slots).fill(0);
  for (let i = 1; i <= botCount; i++) {
    if (i % 5 < 3) counts[0]++;
    else counts[1] = (counts[1] ?? 0) + 1;
  }
  return counts;
}

export function resolveBotDistribution(
  raw: string | null,
  slots: number,
  botCount: number,
): number[] {
  const counts =
    parseDistParam(raw, slots) ?? defaultBotDistribution(slots, botCount);
  let remaining = botCount;
  return counts.map((c) => {
    const used = Math.min(c, remaining);
    remaining -= used;
    return used;
  });
}

export function assignBotAnswers(
  counts: number[],
  answerValues: string[],
): string[] {
  const out: string[] = [];
  counts.forEach((c, slot) => {
    for (let k = 0; k < c; k++) out.push(answerValues[slot]);
  });
  return out;
}
