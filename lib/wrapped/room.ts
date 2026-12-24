/**
 * Watching Wrapped together. One room, held in this server's memory: Ryan's
 * phone says which slide it is and when to show it, and every other phone asks
 * a few times a second. `showAt` is a little in the future so that they all
 * have the news before the moment comes, and change at once.
 */
import data from "./season2.json";

export const NAMES: string[] = data.table.map((r) => r.name);
/** Until the morning after the dinner the link waits for Ryan. After that it
 *  plays on its own, unless he has a show running. */
export const SHOW_NIGHT_ENDS = Date.parse("2026-12-24T06:00:00-05:00");
export const LEAD_MS = 700;
const IDLE_MS = 45 * 60_000; // a show nobody has moved in this long is over
const GONE_MS = 12_000; // a phone not heard from in this long has left

export type Phase = "waiting" | "live" | "ended";
export interface Room {
  boot: number; rev: number; phase: Phase; at: number; step: number; showAt: number; touched: number; started: number;
  seen: Record<string, number>;
  votes: Record<number, Record<string, string>>;
}
/** What a phone is told. */
export interface RoomView {
  boot: number; rev: number; phase: Phase; at: number; step: number; showAt: number; now: number; started: number;
  /** Phones wait for Ryan even though he hasn't started. */
  hold: boolean;
  joined: string[];
  /** By slide, then by voter. */
  votes: Record<number, Record<string, string>>;
}

export function newRoom(now: number): Room {
  return { boot: now, rev: 0, phase: "waiting", at: 0, step: 0, showAt: 0, touched: now, started: now, seen: {}, votes: {} };
}

export function look(room: Room, now: number, who?: string | null): RoomView {
  if (who && NAMES.includes(who)) room.seen[who] = now;
  if (room.phase === "live" && now - room.touched > IDLE_MS) { room.phase = "ended"; room.rev++; }
  return {
    boot: room.boot, rev: room.rev, phase: room.phase, at: room.at, step: room.step, showAt: room.showAt, now, started: room.started,
    hold: room.phase === "waiting" && now < SHOW_NIGHT_ENDS,
    joined: NAMES.filter((n) => now - (room.seen[n] ?? -Infinity) < GONE_MS),
    votes: room.votes,
  };
}

export function move(room: Room, to: { at: number; step: number; end: boolean }, now: number): void {
  // From the top is a new game: no votes, and the clock at zero.
  if (room.phase !== "live" || (to.at === 1 && to.step === 0)) { room.votes = {}; room.started = now; }
  Object.assign(room, { phase: to.end ? "ended" : "live", at: to.at, step: to.step, showAt: now + LEAD_MS, touched: now, rev: room.rev + 1 });
}

/** Counts until the answer is up. */
export function vote(room: Room, at: number, who: string, pick: string): void {
  if (room.phase !== "live" || room.at !== at || room.step > 0 || !NAMES.includes(who) || !NAMES.includes(pick)) return;
  (room.votes[at] ??= {})[who] = pick;
  room.rev++;
}

const held = globalThis as { wrappedRoom?: Room };
export const theRoom = (): Room => (held.wrappedRoom ??= newRoom(Date.now()));
export const lookNow = (): RoomView => look(theRoom(), Date.now());
