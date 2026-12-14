import { isLeftIn, potluckHost } from "./left";

let failed = 0;
function check(what: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}${ok ? "" : ` — got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`);
  if (!ok) failed++;
}
const K = "2026-08-03";
console.log("\nan athlete who left is greyed from his season on");
check("Jonah in Season 1 is not greyed", isLeftIn("Jonah", "2026-09-20", K), false);
check("Jonah in Season 2 is greyed", isLeftIn("Jonah", "2026-11-15", K), true);
check("Jonah in Season 3 is back (out for S2 only)", isLeftIn("Jonah", "2026-12-20", K), false);
check("Jona is someone else", isLeftIn("Jona", "2026-11-15", K), false);
console.log("\nthe All window doesn't freeze the Board");
{
  // The Board's All window ends on 9999-12-31; this ran ~3 s a row before.
  const t = performance.now();
  for (let i = 0; i < 24; i++) isLeftIn("Jonah", "9999-12-31", K);
  const ms = performance.now() - t;
  check(`24 rows on All take under 20 ms (took ${ms.toFixed(1)} ms)`, ms < 20, true);
  check("…and Jonah, back since S3, isn't greyed on All", isLeftIn("Jonah", "9999-12-31", K), false);
}

console.log("\nsomeone out for the season doesn't host its potluck");
{
  const row = (name: string, points: number) => ({ athlete: { name }, points });
  const s2 = [row("Dav", 1278), row("George", 846), row("Alberto", 845), row("Jonah", 652)];
  check("Season 2: Alberto, not Jonah", potluckHost(s2, 2)?.athlete.name, "Alberto");
  check("Season 1: Jonah still could have", potluckHost([row("Ryan", 1583), row("Jonah", 913)], 1)?.athlete.name, "Jonah");
  check("nobody who scored 0", potluckHost([row("Dav", 10), row("Jona", 5), row("George", 0)], 2)?.athlete.name, "Jona");
}

console.log("\nJamal is out for Season 3 only");
{
  check("S2 week: not greyed", isLeftIn("Jamal", "2026-11-15", K), false);
  check("S3 week: greyed", isLeftIn("Jamal", "2026-12-13", K), true);
  check("S3 season window: greyed", isLeftIn("Jamal", "2027-01-31", K), true);
  check("S4 week: back to normal", isLeftIn("Jamal", "2027-02-14", K), false);
  check("Jonah is back in S3", isLeftIn("Jonah", "2026-12-20", K), false);
  check("…and still greyed looking back at S2", isLeftIn("Jonah", "2026-11-15", K), true);
  const row = (name: string, points: number) => ({ athlete: { name }, points });
  check("S3 potluck skips Jamal", potluckHost([row("Dav", 300), row("George", 120), row("Jamal", 18)], 3)?.athlete.name, "George");
  check("S4 potluck could be Jamal", potluckHost([row("Dav", 300), row("Jamal", 18)], 4)?.athlete.name, "Jamal");
}

if (failed) { console.error(`\n${failed} failing.`); process.exit(1); }
console.log("\nAll left tests passed.");
