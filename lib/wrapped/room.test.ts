import { LEAD_MS, look, move, newRoom, SHOW_NIGHT_ENDS, vote } from "./room";

let failed = 0;
function check(what: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}${ok ? "" : ` — got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`);
  if (!ok) failed++;
}
const T = SHOW_NIGHT_ENDS - 3_600_000;
const go = (at: number, step = 0, end = false) => ({ at, step, end });

console.log("\nwaiting for Ryan");
{
  const r = newRoom(T);
  check("on the night, the link waits", look(r, T).hold, true);
  check("the morning after, it plays alone", look(r, SHOW_NIGHT_ENDS).hold, false);
  look(r, T, "George"); look(r, T, "Jona"); look(r, T, "Somebody");
  check("only the eight can join", look(r, T).joined, ["Jona", "George"]);
  check("a phone that went quiet has left", look(r, T + 60_000).joined, []);
}
console.log("\nthe show");
{
  const r = newRoom(T);
  move(r, go(5), T);
  const v = look(r, T + 200);
  check("phones hear before it is time", [v.phase, v.at, v.showAt - v.now], ["live", 5, LEAD_MS - 200]);
  vote(r, 5, "Phil", "Dav"); vote(r, 5, "Jamal", "Nobody"); vote(r, 4, "Jamal", "Dav");
  check("no stray votes", look(r, T).votes, {});
  vote(r, 5, "Jamal", "Dav"); vote(r, 5, "Jamal", "George");
  check("you can change your mind", look(r, T).votes, { 5: { Jamal: "George" } });
  move(r, go(5, 1), T); vote(r, 5, "Jamal", "Dav");
  check("not once the answer is up", look(r, T).votes, { 5: { Jamal: "George" } });
  const before = r.rev; move(r, go(6), T);
  check("news is numbered", r.rev, before + 1);
  check("a long pause for sushi is fine", look(r, T + 40 * 60_000).phase, "live");
  check("a show left overnight lets go", look(r, T + 50 * 60_000).phase, "ended");
  move(r, go(3), T); vote(r, 3, "Jona", "Dav"); move(r, go(1), T + 9000);
  check("back to the top is a new game", [look(r, T).phase, look(r, T).votes, r.started - T], ["live", {}, 9000]);
  move(r, go(21, 0, true), T);
  check("the last slide ends it", look(r, T).phase, "ended");
}
if (failed) { console.error(`\n${failed} failed`); process.exit(1); }
console.log("\nall good");
