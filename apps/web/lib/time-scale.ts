// Maps years to positions on a horizontal axis. Long empty stretches are folded into a short break,
// so a kingdom of 770 BCE and a dynasty of 1428 can share one readable chart.
export type YearSpan = { from: number; to: number };

export type TimeScale = {
  /** Position of a year, from 0 to 100 (percent of the axis). */
  position: (year: number) => number;
  ticks: { year: number; at: number }[];
  /** Middle of each folded stretch, in percent, and how many years it hides. */
  breaks: { at: number; years: number }[];
};

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];
const MAX_INTERVALS = 5;
const BREAK_WIDTH = 14;
const MIN_GAP_YEARS = 150;

const covered = (spans: YearSpan[]) => spans.reduce((sum, s) => sum + (s.to - s.from), 0);

/** Joins spans that overlap or lie within `gap` years of each other. */
function cluster(spans: YearSpan[], gap: number): YearSpan[] {
  const out: YearSpan[] = [];
  for (const s of [...spans].sort((a, b) => a.from - b.from)) {
    const last = out.at(-1);
    if (last && s.from - last.to <= gap) last.to = Math.max(last.to, s.to);
    else out.push({ ...s });
  }
  return out;
}

export function makeTimeScale(spans: YearSpan[]): TimeScale | null {
  if (spans.length === 0) return null;
  const min = Math.min(...spans.map((s) => s.from));
  const max = Math.max(...spans.map((s) => s.to));
  const raw = cluster(spans, Math.max(MIN_GAP_YEARS, (max - min) * 0.25));
  const length = Math.max(covered(raw), 1);
  const step = STEPS.find((s) => length / s <= MAX_INTERVALS) ?? STEPS.at(-1)!;
  // Round every piece out to whole steps; pieces that now touch become one.
  const pieces = cluster(
    raw.map(({ from, to }) => {
      const start = Math.floor(from / step) * step;
      return { from: start, to: Math.max(Math.ceil(to / step) * step, start + step) };
    }),
    0,
  );

  const total = covered(pieces);
  const usable = 100 - BREAK_WIDTH * (pieces.length - 1);
  let at = 0;
  const placed = pieces.map((p) => {
    const width = ((p.to - p.from) / total) * usable;
    const piece = { ...p, at, width };
    at += width + BREAK_WIDTH;
    return piece;
  });

  const position = (year: number) => {
    const piece = placed.findLast((p) => year >= p.from) ?? placed[0]!;
    const share = (year - piece.from) / (piece.to - piece.from);
    return piece.at + Math.min(1, Math.max(0, share)) * piece.width;
  };
  const ticks = placed.flatMap((p) =>
    Array.from({ length: Math.round((p.to - p.from) / step) + 1 }, (_, i) => {
      const year = p.from + i * step;
      return { year, at: position(year) };
    }),
  );
  const breaks = placed.slice(1).map((p, i) => ({
    at: p.at - BREAK_WIDTH / 2,
    years: p.from - placed[i]!.to,
  }));
  return { position, ticks, breaks };
}

/** Axis label of a year. There is no year 0, so the tick that falls there reads 1. */
export const yearLabel = (year: number) => (year < 0 ? `${-year} TCN` : String(year || 1));
