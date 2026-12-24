/**
 * Freezes Season 2 into lib/wrapped/season2.json for the Wrapped deck.
 *
 * Read-only against the database. The season is over, so the deck reads a
 * snapshot rather than live rows: nobody can edit a session at the table and
 * change the punchline.
 *
 *   DATABASE_PUBLIC_URL=… npx tsx scripts/wrapped-s2.ts
 */
import fs from "node:fs";
import pg from "pg";
import { activityPoints, standingsForRange, unscoredGymIds } from "../lib/scoring";
import { addDays } from "../lib/dates";
import { BIBLE_FROM } from "../lib/bible";
import type { Activity, Athlete, Settings } from "../lib/types";

const FROM = "2026-10-05";
const TO = "2026-12-06";
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dow = (d: string) => DOW[new Date(`${d}T12:00:00Z`).getUTCDay()];
const r1 = (n: number) => Math.round(n * 10) / 10;

// Titles nobody typed: Strava's and Garmin's defaults, in English and French.
const DEFAULT_TITLE =
  /^((Morning|Lunch|Afternoon|Evening|Night) (Run|Ride|Swim|Weight Training)|(Course à pied|Vélo|Velo|Sortie vélo|Entraînement aux poids|Run) (du|le|en|de|dans).*)$/;

// Counted from the AMACOMP group chat, 5 Oct – 6 Dec. Counts only.
const MESSAGES: Record<string, number> = {
  Philippe: 1078, Dav: 976, Ryan: 553, George: 458, Alberto: 456, Jona: 163, Jonah: 118, Jamal: 102,
};

async function main() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_PUBLIC_URL, ssl: { rejectUnauthorized: false } });
  await db.connect();
  await db.query("BEGIN TRANSACTION READ ONLY");
  const q = async (sql: string) => (await db.query(sql)).rows;
  const athleteRows = await q("select id, name from athletes order by name");
  const rows = await q(`select id, athlete_id, sport, km::float8 km, to_char(occurred_on,'YYYY-MM-DD') d, note, source,
    points::float8 points, elevation_m::float8 elev, open_water, treadmill, sets, moving_seconds, local_hour,
    to_char(created_at,'YYYY-MM-DD"T"HH24:MI:SS.US') created from activities`);
  const bible = await q("select athlete_id, to_char(day,'YYYY-MM-DD') d from bible_days");
  const settings = (await q("select data from settings where id = 1"))[0].data as Settings;
  await db.query("ROLLBACK");
  await db.end();

  const athletes = athleteRows.map((a) => ({ id: a.id, name: a.name })) as unknown as Athlete[];
  const name = new Map(athletes.map((a) => [a.id, a.name]));
  const ticked = new Set(bible.map((b) => `${b.athlete_id}|${b.d}`));
  const all: Activity[] = rows.map((r) => ({
    id: r.id, athleteId: r.athlete_id, sport: r.sport, km: r.km, occurredOn: r.d, note: r.note, source: r.source,
    points: r.points, elevationM: r.elev, openWater: r.open_water, treadmill: r.treadmill, sets: r.sets,
    movingSeconds: r.moving_seconds, localHour: r.local_hour, createdAt: r.created,
    bibleMissing: r.source !== "admin" && r.source !== "excuse" && r.d >= BIBLE_FROM && !ticked.has(`${r.athlete_id}|${r.d}`),
  }));
  const capped = unscoredGymIds(all);
  const pts = (a: Activity) => activityPoints(a, settings, capped);
  const acts = all.filter((a) => a.occurredOn >= FROM && a.occurredOn <= TO && a.source !== "excuse");
  const sum = (list: Activity[], f: (a: Activity) => number) => list.reduce((s, a) => s + f(a), 0);
  const sport = (list: Activity[], s: string) => list.filter((a) => a.sport === s);
  const days: string[] = [];
  for (let d = FROM; d <= TO; d = addDays(d, 1)) days.push(d);
  const mondays = days.filter((d) => dow(d) === "Mon");

  const table = standingsForRange(athletes, all, settings, [FROM, TO]).map((s) => {
    const mine = acts.filter((a) => a.athleteId === s.athlete.id);
    let run = 0;
    let streak = 0;
    for (const d of days) {
      run = mine.some((a) => a.occurredOn === d) ? run + 1 : 0;
      streak = Math.max(streak, run);
    }
    return {
      id: s.athlete.id, name: s.athlete.name, pts: r1(s.points), sessions: mine.length,
      swim: r1(sum(sport(mine, "swim"), (a) => a.km)), bike: r1(sum(sport(mine, "bike"), (a) => a.km)),
      run: r1(sum(sport(mine, "run"), (a) => a.km)), sets: sum(mine, (a) => a.sets ?? 0),
      minutes: Math.round(sum(mine, (a) => a.movingSeconds ?? 0) / 60),
      climb: Math.round(sum(mine, (a) => a.elevationM ?? 0)),
      days: new Set(mine.map((a) => a.occurredOn)).size, streak,
      night: mine.filter((a) => a.source === "strava" && a.localHour != null && (a.localHour >= 21 || a.localHour < 4)).length,
      defaults: mine.filter((a) => a.source === "strava" && DEFAULT_TITLE.test((a.note ?? "").trim())).length,
      bible: bible.filter((b) => b.athlete_id === s.athlete.id && b.d >= BIBLE_FROM && b.d <= TO).length,
      messages: MESSAGES[s.athlete.name] ?? 0,
      weeks: mondays.map((m) => r1(standingsForRange(athletes, all, settings, [m, addDays(m, 6)]).find((x) => x.athlete.id === s.athlete.id)!.points)),
    };
  });

  // The table at the end of every day, for the race and the days in front.
  const total = new Map(athletes.map((a) => [a.name, 0]));
  const led: Record<string, number> = {};
  const swaps: { day: string; name: string }[] = [];
  const race: { day: string; pts: Record<string, number> }[] = [];
  for (const d of days) {
    for (const a of acts) if (a.occurredOn === d) total.set(name.get(a.athleteId)!, total.get(name.get(a.athleteId)!)! + pts(a));
    const top = [...total].sort((x, y) => y[1] - x[1])[0][0];
    led[top] = (led[top] ?? 0) + 1;
    if (swaps.at(-1)?.name !== top) swaps.push({ day: d, name: top });
    if (dow(d) === "Sun") race.push({ day: d, pts: Object.fromEntries([...total].map(([n, v]) => [n, r1(v)])) });
  }

  const titles = new Map<string, number>();
  for (const a of acts) if (a.note) titles.set(a.note, (titles.get(a.note) ?? 0) + 1);
  const whoosh = acts.filter((a) => /^MyWhoosh/.test(a.note ?? ""));
  const day = (d: string) => sum(acts.filter((a) => a.occurredOn === d), pts);
  const topDay = [...days].sort((x, y) => day(y) - day(x))[0];
  const topSession = [...acts].sort((x, y) => pts(y) - pts(x))[0];

  const out = {
    from: FROM, to: TO, days: days.length,
    activeDays: days.filter((d) => acts.some((a) => a.occurredOn === d)).length,
    totals: {
      sessions: acts.length, points: Math.round(sum(acts, pts)), minutes: Math.round(sum(acts, (a) => a.movingSeconds ?? 0) / 60),
      km: Math.round(sum(acts.filter((a) => a.sport !== "gym"), (a) => a.km)), climb: Math.round(sum(acts, (a) => a.elevationM ?? 0)),
      sets: sum(acts, (a) => a.sets ?? 0), swims: sport(acts, "swim").length, rides: sport(acts, "bike").length,
      runs: sport(acts, "run").length, gyms: sport(acts, "gym").length, whoosh: whoosh.length,
      whooshClimb: Math.round(sum(whoosh, (a) => a.elevationM ?? 0)),
      messages: Object.values(MESSAGES).reduce((s, n) => s + n, 0),
    },
    table, race, led, swaps,
    dow: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => ({ day: d, pts: Math.round(sum(acts.filter((a) => dow(a.occurredOn) === d), pts)) })),
    hours: Array.from({ length: 24 }, (_, h) => acts.filter((a) => a.localHour === h).length),
    titles: [...titles].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([title, plays]) => ({ title, plays })),
    topDay: { day: topDay, pts: r1(day(topDay)) },
    topSession: { name: name.get(topSession.athleteId)!, title: topSession.note, pts: r1(pts(topSession)), km: r1(topSession.km) },
  };
  fs.writeFileSync("lib/wrapped/season2.json", `${JSON.stringify(out, null, 1)}\n`);
  console.log(`${out.totals.sessions} sessions, ${table.map((t) => `${t.name} ${t.pts}`).join(", ")}`);
  const best = all.length && mondaysAll(all).map((m) => standingsForRange(athletes, all, settings, [m, addDays(m, 6)])[0]).sort((x, y) => y.points - x.points)[0];
  if (best) console.log(`biggest week on record: ${best.athlete.name} ${r1(best.points)}`);
}

function mondaysAll(all: Activity[]): string[] {
  return [...new Set(all.map((a) => a.occurredOn))].filter((d) => dow(d) === "Mon" && d >= "2026-08-03" && d <= TO);
}

void main();
