import { seasonByNumber } from "./season";
import type { DayKey } from "./dates";

/**
 * Athletes who have stopped playing, and the season they're out from.
 *
 * Ryan, 2026-11-16: "jonah is no longer playing with us", then "keep him but
 * make him grayed on leaderboards for s2 (keep him in s1), and also ofc for the
 * main week list make him greyed". So he stays on every list, scored as
 * before, just drawn greyed in any window that reaches into that season.
 *
 * Keyed by EXACT name, like TRIPS in lib/away — Jona and Jonah are two people.
 */
export const LEFT_FROM_SEASON: Record<string, number> = { Jonah: 2 };

/** Whether to grey this athlete in a window ending on `rangeEnd`. */
export function isLeftIn(name: string, rangeEnd: DayKey, seasonStart: DayKey): boolean {
  const from = LEFT_FROM_SEASON[name];
  if (from === undefined) return false;
  // Compare against the day that season opens — never ask which season the
  // window's end falls in. The Board's "All" window ends on 9999-12-31, and
  // walking out to that season took seconds per row: Ryan, 2026-11-29, "when
  // i click all … it freezes".
  return rangeEnd >= seasonByNumber(from, seasonStart).start;
}

/** The classes that grey a row out. */
export const LEFT_ROW = "opacity-40 grayscale";

/** Whether he was out for season `n` (so not in its final reckoning). */
export function isOutForSeason(name: string, n: number): boolean {
  const from = LEFT_FROM_SEASON[name];
  return from !== undefined && n >= from;
}

/**
 * Who hosts a season's potluck: the last athlete on the table who scored,
 * skipping anyone out for that season. Ryan, 2026-12-05: "no it wont be jonah
 * hes out for the season". Null when fewer than two scored.
 */
export function potluckHost<T extends { athlete: { name: string }; points: number }>(
  table: T[],
  seasonNumber: number,
): T | null {
  const scored = table.filter((s) => s.points > 0 && !isOutForSeason(s.athlete.name, seasonNumber));
  return scored.length > 1 ? scored[scored.length - 1] : null;
}
