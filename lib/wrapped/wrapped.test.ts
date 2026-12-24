/**
 * The deck mixes numbers read from season2.json with jokes that have a number
 * typed into them. This ties each typed one back to the data, so regenerating
 * the file can't leave a slide telling a stale story.
 */
import { readFileSync } from "node:fs";
import data from "./season2.json";

let failed = 0;
function check(what: string, ok: boolean) {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
}
const deck = readFileSync(new URL("../../components/wrapped/slides.tsx", import.meta.url), "utf8");
const says = (what: string, text: string) => check(`${what}: "${text}"`, deck.includes(text));
const man = (name: string) => data.table.find((r) => r.name === name)!;
const r1 = (n: number) => Math.round(n * 10) / 10;

console.log("\nthe frozen season adds up");
check("eight lads, best first", data.table.length === 8 && data.table.every((r, i, a) => !i || a[i - 1].pts >= r.pts));
check("their sessions make the total", data.table.reduce((s, r) => s + r.sessions, 0) === data.totals.sessions);
check("each man's weeks make his points", data.table.every((r) => Math.abs(r.weeks.reduce((s, w) => s + w, 0) - r.pts) < 0.6));
check("every day had a leader", Object.values(data.led).reduce((s, n) => s + n, 0) === data.days);
check("the race ends on the final table", data.table.every((r) => Math.abs((data.race.at(-1)!.pts as Record<string, number>)[r.name] - r.pts) < 0.11));

console.log("\nwhat the slides say is what happened");
check("Jona's last week is the biggest of the season", man("Jona").weeks[8] === Math.max(...data.table.flatMap((r) => r.weeks)));
check("George never beat quota by more than 2.6", man("George").weeks.slice(0, 8).every((w) => w >= 100 && w <= 102.6));
check("they sent more messages than they covered km", data.totals.messages > data.totals.km);
says("the winning margin", `By ${r1(man("Dav").pts - man("Philippe").pts)} points`);
says("the photo finish, Alberto", `>${man("Alberto").weeks[5]}<`);
says("the photo finish, Jamal", `>${man("Jamal").weeks[5]}<`);
says("Alberto before the push-ups", `Alberto is on ${r1(man("Alberto").weeks[5] - 2)}`);
says("George's Sunday ends where his week did", `74.8, ${man("George").weeks[6]}][s]`);
check("the dry three never swam", ["George", "Jamal", "Jonah"].every((n) => man(n).swim === 0) && data.table.filter((r) => r.swim === 0).length === 3);
check("Ryan: most sessions, most minutes, longest streak, third", (["sessions", "minutes", "streak"] as const).every((k) => man("Ryan")[k] === Math.max(...data.table.map((r) => r[k]))) && data.table[2].name === "Ryan");

if (failed) { console.error(`\n${failed} failed`); process.exit(1); }
console.log("\nall good");
