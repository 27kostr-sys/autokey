// Key system + progression logic. Pure TypeScript, no React Native imports,
// so it can be tested on its own and reused later in the dispatch platform.

export type KeySystem = {
  id?: number;
  name: string;          // e.g. "Ford 10-cut" (your label)
  keyBlank: string;      // e.g. blank / keyway number
  spaces: number;        // total cut positions on the key, e.g. 10
  minDepth: number;      // shallowest depth number, e.g. 1
  maxDepth: number;      // deepest depth number, e.g. 4
  macs: number;          // max adjacent cut spec (0 = no limit)
  // Cut positions (1-based) each lock actually uses
  doorPositions: number[];
  ignitionPositions: number[];
  trunkPositions: number[];
  notes: string;
};

/** A cut is a known depth number, or null for unknown ("?"). */
export type Pattern = (number | null)[];

/** Parse "1-6", "2,3,5-8", "" into a sorted list of positions. */
export function parsePositions(text: string, spaces: number): number[] {
  const out = new Set<number>();
  for (const part of text.split(",").map(s => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      const a = Number(m[1]), b = Number(m[2]);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i);
    } else if (/^\d+$/.test(part)) {
      out.add(Number(part));
    }
  }
  return [...out].filter(p => p >= 1 && p <= spaces).sort((a, b) => a - b);
}

/** Turn [1,2,3,5,7,8] into "1-3, 5, 7-8". */
export function formatPositions(list: number[]): string {
  const s = [...list].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    parts.push(i === j ? `${s[i]}` : `${s[i]}-${s[j]}`);
    i = j;
  }
  return parts.join(", ");
}

/** Parse "3?42??1" or "3 ? 4 2" into a pattern of the system's length. */
export function parsePattern(text: string, spaces: number): Pattern {
  const chars = text.replace(/[\s,-]/g, "").split("");
  const p: Pattern = [];
  for (let i = 0; i < spaces; i++) {
    const c = chars[i];
    p.push(c && /\d/.test(c) ? Number(c) : null);
  }
  return p;
}

export function patternToString(p: Pattern): string {
  return p.map(c => (c === null ? "?" : String(c))).join("");
}

/** Which locks use a given position. */
export function locksForPosition(sys: KeySystem, pos: number) {
  return {
    door: sys.doorPositions.includes(pos),
    ignition: sys.ignitionPositions.includes(pos),
    trunk: sys.trunkPositions.includes(pos),
  };
}

/** Positions not read by the given lock (what's still unknown after decoding it). */
export function positionsNotIn(sys: KeySystem, used: number[]): number[] {
  const all = Array.from({ length: sys.spaces }, (_, i) => i + 1);
  return all.filter(p => !used.includes(p));
}

/** Check a full bitting against depth range and MACS. Returns problems found. */
export function validateBitting(sys: KeySystem, bitting: number[]): string[] {
  const problems: string[] = [];
  bitting.forEach((d, i) => {
    if (d < sys.minDepth || d > sys.maxDepth)
      problems.push(`Position ${i + 1}: depth ${d} is outside ${sys.minDepth}-${sys.maxDepth}`);
    if (sys.macs > 0 && i > 0 && Math.abs(d - bitting[i - 1]) > sys.macs)
      problems.push(`Positions ${i}-${i + 1}: jump ${bitting[i - 1]}→${d} breaks MACS ${sys.macs}`);
  });
  return problems;
}

/** How many candidates a pattern would make, before MACS filtering. */
export function rawCandidateCount(sys: KeySystem, p: Pattern): number {
  const depths = sys.maxDepth - sys.minDepth + 1;
  return p.reduce<number>((n, c) => (c === null ? n * depths : n), 1);
}

export type ProgressionResult = {
  bittings: string[];   // e.g. ["3142", ...]
  total: number;        // how many valid candidates exist
  truncated: boolean;   // true if more exist than `limit`
};

/**
 * Fill every "?" with each allowed depth, keep only bittings that pass
 * the depth range and MACS. Depth-first with MACS pruning, so it stays fast.
 */
export function generateProgression(
  sys: KeySystem,
  p: Pattern,
  limit = 500
): ProgressionResult {
  const bittings: string[] = [];
  let total = 0;
  const cur: number[] = [];

  const okNext = (prev: number | undefined, d: number) =>
    d >= sys.minDepth &&
    d <= sys.maxDepth &&
    (prev === undefined || sys.macs <= 0 || Math.abs(d - prev) <= sys.macs);

  const walk = (i: number) => {
    if (i === p.length) {
      total++;
      if (bittings.length < limit) bittings.push(cur.join(""));
      return;
    }
    const prev = i > 0 ? cur[i - 1] : undefined;
    const options =
      p[i] === null
        ? Array.from({ length: sys.maxDepth - sys.minDepth + 1 }, (_, k) => sys.minDepth + k)
        : [p[i] as number];
    for (const d of options) {
      if (!okNext(prev, d)) continue;
      cur.push(d);
      walk(i + 1);
      cur.pop();
    }
  };

  walk(0);
  return { bittings, total, truncated: total > bittings.length };
}
