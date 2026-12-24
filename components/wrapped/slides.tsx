"use client";

/* eslint-disable @next/next/no-img-element -- local cutouts, next/image adds nothing here */
import { useContext, useEffect, useState, type ReactNode } from "react";
import type { Sfx } from "./band";
import { Ballot, Big, Body, Bubble, Burst, Count, D, Face, Fig, Num, Play, Reveal, THEMES, VOTE_MS, man, num, u, type Name, type Pattern, type Theme } from "./kit";

export interface Slide {
  id: string;
  chapter: string;
  theme: Theme;
  bg: Pattern;
  /** Makes the slide a vote: everybody picks at step 0, step 1 gives it away. */
  answer?: Name;
  /** Extra taps on this slide before it moves on. */
  steps?: number;
  /** The sound at each step, 0 being the slide's own arrival. */
  sfx?: Partial<Record<number, Sfx>>;
  render: (step: number) => ReactNode;
}

const hrs = (min: number) => Math.round(min / 6) / 10;
const ALL: Name[] = ["Dav", "Philippe", "Ryan", "Jona", "Alberto", "Jamal", "George", "Jonah"];

/** A ranked list of the lads with a bar each. */
function Bars({ rows, color, ink, unit = "" }: { rows: { name: Name; v: number; label?: string }[]; color: string; ink: string; unit?: string }) {
  const top = Math.max(...rows.map((r) => r.v), 1);
  return (
    <div style={{ marginTop: u(5) }}>
      {rows.map((r, i) => (
        <div key={r.name} className="wr-up flex items-center" style={{ gap: u(2.4), marginTop: u(1.7), animationDelay: `${i * 70}ms` }}>
          <Face name={r.name} size={8.6} />
          <div className="min-w-0 flex-1">
            <div className="wr-body flex justify-between" style={{ fontSize: u(3.9) }}><span>{r.name}</span><span className="tabular-nums">{r.label ?? `${num(r.v)}${unit}`}</span></div>
            <div style={{ height: u(2.4), marginTop: u(0.6), background: `${ink}26` }}>
              <div className="wr-grow-x h-full" style={{ width: `${(r.v / top) * 100}%`, background: color, animationDelay: `${160 + i * 70}ms` }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Weekly totals as columns, with the 100-point quota drawn across them. */
function Weeks({ name, color, ink, max }: { name: Name; color: string; ink: string; max: number }) {
  const weeks = man(name).weeks;
  return (
    <div className="relative flex items-end" style={{ height: u(50), gap: u(1.4), marginTop: u(6) }}>
      <div className="absolute inset-x-0" style={{ bottom: `${(100 / max) * 100}%`, borderTop: `2px dashed ${ink}`, opacity: 0.6 }} />
      {weeks.map((w, i) => (
        <div key={i} className="relative flex h-full flex-1 flex-col justify-end text-center">
          <span className="wr-num wr-up" style={{ fontSize: u(5), animationDelay: `${300 + i * 90}ms`, marginBottom: u(0.8) }}>{w}</span>
          <div className="wr-grow-y" style={{ height: `${Math.max(1, (w / max) * 88)}%`, background: color, animationDelay: `${i * 90}ms` }} />
        </div>
      ))}
    </div>
  );
}

/** The vote is open: the time left, and how many are in. */
function Open() {
  const { me, votes, total } = useContext(Ballot);
  return (
    <div style={{ marginTop: u(4) }}>
      <div style={{ height: u(2), background: "rgba(127,127,127,.35)" }}><div className="wr-count h-full" style={{ background: "currentColor", animationDuration: `${VOTE_MS}ms` }} /></div>
      <Body size={4.2} mt={2} delay={0}>{me && votes[me] ? "Locked in." : "Vote now."} {Object.keys(votes).length} of {total} are in.</Body>
    </div>
  );
}

/** How the vote went, and how this phone is doing. */
function Said({ answer }: { answer: Name }) {
  const { me, votes, score } = useContext(Ballot);
  const right = ALL.filter((v) => votes[v] === answer);
  const mine = me ? votes[me] : undefined;
  return (
    <div className="wr-up" style={{ marginTop: u(3) }}>
      <div className="wr-body flex items-center" style={{ fontSize: u(4), gap: u(1.4) }}>
        {right.map((v) => <Face key={v} name={v} size={8} />)}<span>{right.length === 0 ? "Nobody got it." : "got it."}</span>
      </div>
      <p className="wr-body" style={{ fontSize: u(4), marginTop: u(1.6) }}>{!mine ? "You didn’t vote." : mine === answer ? "You did too." : `You said ${mine}.`} {score}</p>
    </div>
  );
}

const Results = ({ answer }: { answer: Name }) => (useContext(Ballot).on ? <Said answer={answer} /> : null);

/** All eight faces, to vote with. Alone, any of them turns the card over. */
function Pick() {
  const { on, me, votes, cast } = useContext(Ballot);
  const play = useContext(Play);
  const reveal = useContext(Reveal);
  return (
    <>
      <div className="grid grid-cols-4" style={{ gap: `${u(2)} ${u(2)}`, marginTop: u(4) }}>
        {ALL.map((n) => {
          const mine = on && !!me && votes[me] === n;
          return (
            <button key={n} type="button" aria-pressed={mine} className="flex flex-col items-center" style={{ gap: u(0.8), padding: `${u(1.4)} 0`, borderRadius: u(3), background: mine ? "#fff" : "transparent", color: mine ? "#11160a" : "inherit" }}
              onClick={(e) => { e.stopPropagation(); play("pop"); if (on) cast(n); else reveal(); }}>
              <Face name={n} size={11} /><span className="wr-body" style={{ fontSize: u(3.4) }}>{n}</span>
            </button>
          );
        })}
      </div>
      {on && <Open />}
    </>
  );
}

/** Who wrote it? Tap a face. A wrong one is out; the right one gets confetti. */
function Guess({ title, about, answer, options, step, after }: { title: string; about: string; answer: Name; options: Name[]; step: number; after: string }) {
  const play = useContext(Play);
  const [wrong, setWrong] = useState<Name[]>([]);
  const reveal = useContext(Reveal);
  const { on, me, votes, cast } = useContext(Ballot);
  const mine = me ? votes[me] : undefined;
  const done = step > 0;
  return (
    <>
      {done && <Burst />}
      <Body size={4.2} mt={0}>Who wrote this title?</Body>
      <div className="wr-pop" style={{ background: "#fff", color: "#14100c", borderRadius: u(4), padding: u(5), marginTop: u(4), borderLeft: `${u(2)} solid #ff4f14` }}>
        <p className="wr-body" style={{ fontSize: u(3.4), opacity: 0.65 }}>{about}</p>
        <p className="wr-big" style={{ fontSize: u(title.length > 30 ? 7.6 : 9.4), marginTop: u(1.6), lineHeight: 1 }}>{title}</p>
      </div>
      <div className="grid grid-cols-2" style={{ gap: u(3), marginTop: u(6) }}>
        {options.map((n) => {
          const out = wrong.includes(n) || (done && n !== answer);
          return (
            <button
              key={n}
              type="button"
              disabled={out || done}
              onClick={(e) => {
                e.stopPropagation();
                if (on) { cast(n); play("pop"); } else if (n === answer) { reveal(); play("ding"); } else { setWrong((w) => [...w, n]); play("buzz"); }
              }}
              className={`flex items-center ${wrong.includes(n) ? "wr-shake" : ""}`}
              style={{ gap: u(2.6), padding: u(2.4), borderRadius: u(12), background: done && n === answer ? "#d2ff35" : on && !done && mine === n ? "#fff" : "rgba(255,255,255,.2)", color: (done && n === answer) || (on && !done && mine === n) ? "#11160a" : "inherit", opacity: out ? 0.28 : 1 }}
            >
              <Face name={n} size={13} />
              <span className="wr-body" style={{ fontSize: u(4.6) }}>{n}</span>
            </button>
          );
        })}
      </div>
      <div style={{ minHeight: u(18) }}>
        {done && <Body size={4.8} delay={0}>{after}</Body>}
        {on && !done && <Open />}
        {on && done && <Said answer={answer} />}
      </div>
    </>
  );
}

const guess = (id: string, chapter: string, theme: Theme, g: Omit<Parameters<typeof Guess>[0], "step">): Slide => ({
  id, chapter, theme, bg: "blob", steps: 1, answer: g.answer, render: (step) => <Guess {...g} step={step} />,
});

const LANE: Record<Name, string> = {
  Dav: "#ffc21a", Philippe: "#27b8ff", Ryan: "#ff4f14", Jona: "#d2ff35", Alberto: "#ff62b0", Jamal: "#1fd38a", George: "#a98bff", Jonah: "#9aa3ad",
};

/** The season as a race: nine Sundays, the table reshuffling at each. */
function Race() {
  const [w, setW] = useState(0);
  const last = D.race.length - 1;
  useEffect(() => {
    if (w >= last) return;
    const t = setTimeout(() => setW(w + 1), w === 0 ? 1200 : 1000);
    return () => clearTimeout(t);
  }, [w, last]);
  const pts = D.race[w].pts as Record<Name, number>;
  const order = [...ALL].sort((a, b) => pts[b] - pts[a]);
  return (
    <>
      <div className="flex items-end justify-between"><Big size={11}>The race</Big><Num size={15} color={THEMES.ink.ac}>Week {w + 1}</Num></div>
      <div className="relative" style={{ height: u(98), marginTop: u(5) }}>
        {ALL.map((n) => (
          <div key={n} className="wr-lane absolute inset-x-0 flex items-center" style={{ height: u(11), gap: u(2), transform: `translateY(calc(var(--u) * ${order.indexOf(n) * 12.2}))` }}>
            <Face name={n} size={9.6} />
            <div className="relative h-full flex-1">
              <div className="wr-bar absolute inset-y-0 left-0" style={{ width: `${(pts[n] / 1290) * 100}%`, background: LANE[n], borderRadius: `0 ${u(2)} ${u(2)} 0` }} />
              <span className="wr-num absolute inset-y-0 left-0 flex items-center" style={{ fontSize: u(6), paddingLeft: u(2), textShadow: "0 0 6px #000, 0 0 3px #000, 0 1px 2px #000" }}>{n} {Math.round(pts[n])}</span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

const CREW: [Name, string, string][] = [
  ["Jonah", "The Retired Legend", "Retired in November. Got stronger."],
  ["George", "The Recording Artist", "Four titles about banana pudding."],
  ["Jamal", "No Prep, No Gel", "Ran to buy a bike, rode it 40 km that day."],
  ["Alberto", "The 100.1 Percenter", `${man("Alberto").sets} gym sets. ${man("Alberto").bike} km of bike.`],
  ["Jona", "The Ghost Rider", "102.9 km without leaving the house."],
  ["Ryan", "The Frequent Flyer", "Italy, Turkey, China, third place."],
  ["Philippe", "The Mad Scientist", "Rides: “W8 Thu · Z2 45′”. Runs: “Morning Run”."],
  ["Dav", "The DNF Champion", "Ran into his own mother."],
];

const GEORGE: [string, string][] = [
  ["Afternoon Ride of DOOM", "Oct 5"], ["I love banana pudding 😋😋", "Oct 11"], ["Happy thanks giving, I love banana pudding 🍌", "Oct 12"],
  ["Laced up for the last 4 pts", "Oct 25"], ["I need some banana pudding", "Oct 31"], ["Where can I get some banana pudding", "Nov 1"], ["I’m tired boss", "Nov 8"], ["Im just trying to survive", "Nov 15"],
  ["It’s over bro 😭✌️", "Nov 22"], ["It’s not over", "Nov 22"], ["I thought I had that dog in me", "Nov 27"],
];

const BENEVA: { names: Name[]; what: string; note: string }[] = [
  { names: ["Dav"], what: "32.1 km", note: "“DNF 😔”" },
  { names: ["Philippe"], what: "21.8 km", note: "“Morning Run”" },
  { names: ["Jona"], what: "21.3 km", note: "“Beneva Half marathon 👀”" },
  { names: ["Jonah"], what: "21.1 km", note: "“Half-Marathon”" },
  { names: ["Ryan"], what: "0.75 km swim", note: "Open water. In Italy." },
  { names: ["George", "Jamal"], what: "8 km bike", note: "“Morning Ride next to the marathon”" },
];

const cols = (name: Name) => man(name).weeks;

export const SLIDES: Slide[] = [
  { id: "sessions", chapter: "The numbers", theme: "orange", bg: "rings", steps: 1, render: (s) => (
    <>
      <Body size={5.4} mt={0}>In {D.days} days, eight guys logged</Body>
      <Num size={62}><Count to={D.totals.sessions} /></Num>
      <Big size={13}>sessions.</Big>
      {s > 0 && <Body size={5.6}>Not one day off. Every single day of Season 2, at least one of you was suffering. {D.activeDays} for {D.days}.</Body>}
    </>
  ) },
  { id: "distance", chapter: "The numbers", theme: "lime", bg: "topo", steps: 1, render: (s) => (
    <>
      <Num size={52}><Count to={D.totals.km} /></Num>
      <Big size={13}>kilometres.</Big>
      <svg viewBox="0 0 100 34" className="w-full" style={{ marginTop: u(5) }} fill="none" aria-hidden>
        <path className="wr-draw" pathLength={1} d="M94 24 C74 2 54 34 38 16 S14 8 6 14" stroke={THEMES.lime.ac} strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="94" cy="24" r="3" fill={THEMES.lime.fg} /><circle cx="6" cy="14" r="3" fill={THEMES.lime.fg} />
      </svg>
      <div className="wr-body flex justify-between" style={{ fontSize: u(4) }}><span>Vancouver</span><span>Montreal</span></div>
      {s > 0 && <Body size={5.2}>Enough to go from Montreal to Vancouver in a straight line, and keep going into the ocean. Which for some of you would be the first swim of the season.</Body>}
    </>
  ) },
  { id: "swim", chapter: "The numbers", theme: "sky", bg: "stripes", steps: 1, sfx: { 1: "sad" }, render: (s) => {
    const rows = [...D.table].sort((a, b) => b.swim - a.swim);
    return (
      <>
        <Big size={11.5}>Kilometres swum, in a triathlon league</Big>
        <Bars rows={rows.filter((r) => r.swim > 0).map((r) => ({ name: r.name as Name, v: r.swim }))} color={THEMES.sky.fg} ink={THEMES.sky.fg} unit=" km" />
        {s > 0 && (
          <div className="wr-pop flex items-center" style={{ gap: u(2.5), marginTop: u(6), background: THEMES.sky.fg, color: "#fff", borderRadius: u(5), padding: u(3.6) }}>
            {(["George", "Jamal", "Jonah"] as Name[]).map((n) => <Face key={n} name={n} size={14} />)}
            <p className="wr-body" style={{ fontSize: u(4.6) }}>Zero metres. Not one wet toe.</p>
          </div>
        )}
      </>
    );
  } },
  { id: "whoosh", chapter: "The numbers", theme: "ink", bg: "rings", steps: 2, sfx: { 2: "horn" }, render: (s) => (
    <>
      <Num size={50} color={THEMES.ink.ac}><Count to={D.totals.whoosh} /></Num>
      <Big size={11}>MyWhoosh rides.</Big>
      <Body size={5}>Bruges. Paris. Tokyo. Downtown LA. The Hudayriyat Outer Loop, five separate times.</Body>
      {s > 0 && <Body size={5} style={{ color: THEMES.ink.ac }}>On November 14, Jamal picked a new exotic destination.</Body>}
      {s > 1 && (
        <div className="wr-pop flex items-center" style={{ gap: u(3), marginTop: u(5), background: "#fff", color: "#14100c", borderRadius: u(4), padding: u(4), borderLeft: `${u(2)} solid #ff4f14` }}>
          <Face name="Jamal" size={17} />
          <div><p className="wr-big" style={{ fontSize: u(7.2), lineHeight: 1 }}>MyWhoosh - Montreal</p><p className="wr-body" style={{ fontSize: u(4), marginTop: u(1.4) }}>From his house. In Montreal.</p></div>
        </div>
      )}
    </>
  ) },
  guess("g-mom", "Guess who", "violet", { title: "Found my mom on the street", about: "Run · 1.0 km · October 24", answer: "Dav", options: ["Alberto", "Dav", "Jamal", "George"], after: "Dav. One kilometre, 4.1 points, one mom." }),
  guess("g-bread", "Guess who", "pink", { title: "Deposited the 🍞 at the 🏦", about: "Ride · 2.4 km · October 6", answer: "Alberto", options: ["Philippe", "George", "Alberto", "Jona"], after: `Alberto. That errand was 16% of his entire season on a bike: ${man("Alberto").bike} km.` }),
  guess("g-slides", "Guess who", "orange", { title: "Evening Run in slides", about: "Run · 1.0 km · November 8", answer: "Jona", options: ["Jona", "George", "Jonah", "Philippe"], after: "Jona. Sandals. Six minutes. It put him on 100.1 for the week." }),
  { id: "album", chapter: "Guess who", theme: "ink", bg: "blob", render: () => (
    <>
      <div className="flex items-end" style={{ gap: u(4) }}>
        <div className="wr-pop flex shrink-0 items-center justify-center overflow-hidden" style={{ width: u(28), height: u(28), background: "linear-gradient(140deg,#ff4f14,#ff62b0 55%,#4a1cf5)" }}>
          <img src="/george.webp" alt="George" className="h-full object-contain" style={{ padding: u(2) }} />
        </div>
        <div><p className="wr-body" style={{ fontSize: u(3.6), opacity: 0.8 }}>Album of the season</p><Big size={8.4}>Season 2 (George’s Version)</Big></div>
      </div>
      <ol style={{ marginTop: u(4) }}>
        {GEORGE.map(([t, d], i) => (
          <li key={t} className="wr-up wr-body flex items-baseline" style={{ gap: u(3), fontSize: u(4.1), padding: `${u(1.15)} 0`, borderBottom: "1px solid #ffffff24", animationDelay: `${200 + i * 120}ms` }}>
            <span className="tabular-nums" style={{ width: u(5), opacity: 0.6 }}>{i + 1}</span><span className="flex-1">{t}</span><span style={{ fontSize: u(3.3), opacity: 0.65 }}>{d}</span>
          </li>
        ))}
      </ol>
      <Body size={4.4} mt={3} delay={1400}>All real titles. In order. It has an arc.</Body>
    </>
  ) },
  { id: "race", chapter: "The race", theme: "ink", bg: "rings", render: () => <Race /> },
  { id: "beneva", chapter: "The race", theme: "cream", bg: "topo", steps: 2, sfx: { 1: "roll", 2: "horn" }, render: (s) => (
    <>
      <Big size={8.2}>Sunday, October 11</Big>
      <Body size={4.6} mt={2}>Marathon day. The biggest day of the season: {D.topDay.pts} points.</Body>
      <div style={{ marginTop: u(2.5) }}>
        {BENEVA.map((r, i) => (
          <div key={r.what} className="wr-up flex items-center" style={{ gap: u(2.6), padding: `${u(1.1)} 0`, borderBottom: "1px solid #17110a2b", animationDelay: `${i * 160}ms` }}>
            <span className="flex">{r.names.map((n, k) => <Face key={n} name={n} size={10} style={k ? { marginLeft: u(-3) } : undefined} />)}</span>
            <span className="wr-num" style={{ fontSize: u(7.4), minWidth: u(24) }}>{r.what}</span>
            <span className="wr-body flex-1" style={{ fontSize: u(3.5) }}>{r.note}</span>
          </div>
        ))}
      </div>
      {s > 0 && <Body size={4.8} mt={3}>And Alberto, who titled his “Montréal Beneva Half Marathon”:</Body>}
      {s > 1 && <div className="flex items-center" style={{ gap: u(4), marginTop: u(2) }}><Face name="Alberto" size={13} /><Num size={17} color={THEMES.cream.ac}>256 metres</Num></div>}
    </>
  ) },
  { id: "ryan3", chapter: "The race", theme: "orange", bg: "sun", steps: 1, sfx: { 1: "sad" }, render: (s) => (
    <>
      <Face name="Ryan" size={18} />
      <Big size={10} style={{ marginTop: u(4) }}>Most sessions: {man("Ryan").sessions}.</Big>
      <Big size={10} delay={200} style={{ marginTop: u(2.4) }}>Most hours: {hrs(man("Ryan").minutes)}.</Big>
      <Big size={10} delay={400} style={{ marginTop: u(2.4) }}>Longest streak: {man("Ryan").streak} days.</Big>
      <Big size={10} delay={600} style={{ marginTop: u(2.4) }}>Defending champion.</Big>
      {s > 0 && <><Num size={42} color={THEMES.orange.ac} style={{ marginTop: u(4) }}>3rd</Num><Body size={5}>He also built the app.</Body></>}
    </>
  ) },
  { id: "minimum", chapter: "The awards", theme: "violet", bg: "stripes", steps: 2, answer: "George", sfx: { 1: "roll", 2: "horn" }, render: (s) => (
    <>
      <Big size={s > 0 ? 12 : 9.6}>The Bare Minimum Award</Big>
      <Body size={4.7} mt={3}>Quota is 100. Here are eight straight weeks from one man.{s > 0 ? "" : " Who?"}</Body>
      <div className="grid grid-cols-4" style={{ gap: u(2.4), marginTop: u(5) }}>
        {cols("George").slice(0, 8).map((w, i) => <span key={i} className="wr-num wr-pop text-center" style={{ fontSize: u(9.5), padding: `${u(3.4)} 0`, background: "#ffffff24", borderRadius: u(2), animationDelay: `${i * 110}ms` }}>{w}</span>)}
      </div>
      {s === 0 && <Pick />}
      {s > 0 && <div className="wr-pop flex items-center" style={{ gap: u(4), marginTop: u(5) }}><Face name="George" size={22} /><Big size={13} color={THEMES.violet.ac}>George.</Big></div>}
      {s === 1 && <Results answer="George" />}
      {s > 1 && <><Burst /><Body size={5}>Eight quotas, eight for eight. Total points wasted: {Math.round(cols("George").slice(0, 8).reduce((t, w) => t + w - 100, 0) * 10) / 10}. That isn’t lazy. That’s precision.</Body></>}
    </>
  ) },
  { id: "pushups", chapter: "The awards", theme: "ink", bg: "sun", steps: 2, sfx: { 1: "roll", 2: "ding" }, render: (s) => (
    <>
      <Big size={11.5}>Photo finish of the season</Big>
      <Body size={5}>Sunday, November 15, 11 PM. Jamal is on 101.6. Alberto is on 100.5.</Body>
      {s > 0 && (
        <div className="wr-pop" style={{ background: "#fff", color: "#14100c", borderRadius: u(4), padding: u(5), marginTop: u(5), borderLeft: `${u(2)} solid #ff4f14` }}>
          <div className="wr-body flex items-center" style={{ gap: u(3), fontSize: u(3.8) }}><Face name="Alberto" size={11} />Alberto · Gym · 11:03 PM</div>
          <p className="wr-big" style={{ fontSize: u(7), lineHeight: 1.02, marginTop: u(3) }}>2 sets of pushups to beat Jamal for the week</p>
        </div>
      )}
      {s > 1 && <div className="flex justify-between" style={{ marginTop: u(6) }}><div><Num size={21} color={THEMES.lime.bg}>102.5</Num><Body size={4.4} mt={1}>Alberto</Body></div><div className="text-right"><Num size={21}>101.6</Num><Body size={4.4} mt={1}>Jamal, asleep</Body></div></div>}
    </>
  ) },
  { id: "georgesunday", chapter: "The awards", theme: "cream", bg: "blob", steps: 4, sfx: { 2: "sad", 4: "horn" }, render: (s) => {
    const at = [40.8, 51.5, 74.8, 74.8, 100.8][s];
    return (
      <>
        <Big size={10}>George vs. Sunday, November 22</Big>
        <div className="flex items-center" style={{ gap: u(3), marginTop: u(3) }}>
          <Num key={at} size={25} color={THEMES.cream.ac}>{at}</Num>
          <div className="flex-1" style={{ height: u(5), background: "#17110a26" }}><div className="wr-bar h-full" style={{ width: `${Math.min(100, at)}%`, background: THEMES.cream.ac }} /></div>
        </div>
        <div className="flex flex-col">
          {s === 0 && <Body size={5}>Six days gone. He wakes up on Sunday needing 59.2 points.</Body>}
          {s > 0 && <Bubble who="8 AM, 10.3 km ride">It’s over bro 😭✌️</Bubble>}
          {s > 1 && <Bubble who="3 PM, 20.0 km ride" right tone="#d2ff35">It’s not over</Bubble>}
          {s > 2 && <Bubble who="Dav, 8:14 PM">George where are the 28 sets</Bubble>}
          {s > 2 && <Bubble who="George, 8:30 PM" right tone="#d2ff35" delay={420}>Trust bro ima 24 sets of five push ups. The Jamal special</Bubble>}
          {s > 3 && <Bubble who="12:53 AM, 26 sets logged" right tone="#ffc21a">Two weeks till the season ends</Bubble>}
        </div>
        {s > 3 && <Burst />}
      </>
    );
  } },
  { id: "jona", chapter: "The awards", theme: "lime", bg: "sun", steps: 1, sfx: { 1: "horn" }, render: (s) => (
    <>
      <Big size={11.5}>Comeback of the season</Big>
      <div className="flex items-center" style={{ gap: u(3), marginTop: u(3) }}><Face name="Jona" size={15} /><p className="wr-body" style={{ fontSize: u(4.8) }}>Jona, week by week. The dashed line is quota.</p></div>
      <Weeks name="Jona" color={THEMES.lime.ac} ink={THEMES.lime.fg} max={330} />
      {s > 0 && <><Burst /><Body size={4.9}>Two weeks out with a bad shoulder, then the biggest week in league history. Nearly a third of his season in seven days, including 102.9 km on a trainer. Three hours and fifty minutes. Indoors.</Body></>}
    </>
  ) },
  { id: "yappers", chapter: "The finish", theme: "cream", bg: "blob", steps: 2, answer: "Philippe", sfx: { 1: "horn" }, render: (s) => s === 0 ? (
    <>
      <Big size={11.5}>Who never shuts up?</Big>
      <Body size={4.8}>You covered {num(D.totals.km)} km and sent {num(D.totals.messages)} messages in the group chat. Who sent the most?</Body>
      <Pick />
    </>
  ) : (
    <>
      <Big size={11}>The real leaderboard</Big>
      <Body size={4.5} mt={2.5}>You covered {num(D.totals.km)} km and sent {num(D.totals.messages)} messages.</Body>
      <Bars rows={[...D.table].sort((a, b) => b.messages - a.messages).map((r) => ({ name: r.name as Name, v: r.messages }))} color={THEMES.cream.ac} ink={THEMES.cream.fg} />
      {s === 1 && <Results answer="Philippe" />}
      {s > 1 && <Body size={4.6}>Phil: {num(man("Philippe").messages)} messages, {num(Math.round(man("Philippe").pts))} points. Jamal scored nine points per message. Efficiency king.</Body>}
    </>
  ) },
  { id: "crew", chapter: "The finish", theme: "sky", bg: "topo", render: () => (
    <>
      <Big size={9.6}>Your training personality</Big>
      <div style={{ marginTop: u(3) }}>
        {CREW.map(([n, title, line], i) => (
          <div key={n} className="wr-up flex items-center" style={{ gap: u(3), padding: `${u(1.3)} 0`, borderBottom: "1px solid #04131d30", animationDelay: `${i * 260}ms` }}>
            <Face name={n} size={12.5} />
            <div className="min-w-0 flex-1"><p className="wr-big" style={{ fontSize: u(5.6), lineHeight: 1 }}>{title}</p><p className="wr-body" style={{ fontSize: u(3.6), marginTop: u(0.8) }}>{n}. {line}</p></div>
          </div>
        ))}
      </div>
    </>
  ) },
  { id: "podium", chapter: "The finish", theme: "ink", bg: "sun", steps: 3, sfx: { 0: "roll", 1: "ding", 2: "roll", 3: "horn" }, render: (s) => (
    <>
      <Big size={12} style={{ textAlign: "center" }}>The Season 2 podium</Big>
      <div className="flex items-end justify-center" style={{ gap: u(2), marginTop: u(6), height: u(104) }}>
        {([["Philippe", 2, 24, "#cdd4da", 1], ["Dav", 1, 38, "#ffc21a", 3], ["Ryan", 3, 16, "#d3915c", 0]] as [Name, number, number, string, number][]).map(([n, place, h, c, at]) => (
          <div key={n} className="flex flex-1 flex-col items-center justify-end">
            {s >= (at === 0 ? 0 : at === 1 ? 1 : 3) && <div className="wr-pop flex flex-col items-center"><Fig name={n} size={place === 1 ? 30 : 23} crown={place === 1} /><p className="wr-body" style={{ fontSize: u(4.4) }}>{n}</p><p className="wr-num" style={{ fontSize: u(8), margin: `${u(1)} 0 ${u(1.6)}` }}>{man(n).pts}</p></div>}
            <div className="wr-num flex w-full justify-center" style={{ height: u(h), background: c, color: "#17110a", fontSize: u(14), paddingTop: u(2.4) }}>{place}</div>
          </div>
        ))}
      </div>
      <Body size={5} style={{ textAlign: "center", minHeight: u(7) }}>{s === 0 ? "Third place, the man who made the app." : s === 1 ? "Second, and first in messages." : s === 2 ? "And your Season 2 champion…" : "Dav. By 159.7 points."}</Body>
      {s === 3 && <Burst />}
    </>
  ) },
  { id: "dnf", chapter: "The finish", theme: "orange", bg: "topo", steps: 2, sfx: { 2: "horn" }, render: (s) => (
    <>
      <Body size={5.2} mt={0}>The highest-scoring session of the entire season:</Body>
      <div className="wr-pop" style={{ background: "#fff", color: "#14100c", borderRadius: u(4), padding: u(5), marginTop: u(5) }}>
        <div className="wr-body flex items-center" style={{ gap: u(3), fontSize: u(3.8) }}><Face name="Dav" size={12} />Dav · Run · October 11</div>
        <p className="wr-big" style={{ fontSize: u(17), marginTop: u(3) }}>{D.topSession.title}</p>
        <div className="wr-num flex justify-between whitespace-nowrap" style={{ fontSize: u(9), marginTop: u(4) }}><span>{D.topSession.km} km</span><span>3:11 h</span><span>{D.topSession.pts} pts</span></div>
      </div>
      {s > 0 && <Big size={14} style={{ marginTop: u(7) }}>He didn’t finish.</Big>}
      {s > 1 && <><Burst /><Big size={14} color={THEMES.orange.ac} style={{ marginTop: u(2) }}>He won.</Big></>}
    </>
  ) },
  { id: "receipt", chapter: "The finish", theme: "pink", bg: "stripes", render: () => (
    <div className="wr-up" style={{ background: "#fffdf6", color: "#17110a", padding: `${u(6)} ${u(5)}`, fontFamily: "var(--font-mono-face)", fontSize: u(3.6), lineHeight: 1.45, transform: "rotate(-1.4deg)" }}>
      <p className="wr-big text-center" style={{ fontSize: u(12) }}>HOSHI</p>
      <p className="text-center">Wed Dec 23, 7:00 PM<br />Party of 8, under “David”<br />2 booths</p>
      <div style={{ borderTop: "2px dashed #17110a", margin: `${u(3)} 0`, paddingTop: u(3) }}>
        {[["1 sushi, champion’s portion", "Dav"], ["1 bill for the above", "George"], ["1 all you can eat wasabi", "George"], ["1 trout, under $125", "Phil"], ["1 ride to Sherbylove", "Phil"], ["1 banana pudding", "sold out"], ["26 sets of push-ups", "to go"]].map(([a, b]) => (
          <div key={a} className="flex justify-between" style={{ gap: u(3), padding: `${u(0.9)} 0` }}><span>{a}</span><b className="shrink-0">{b}</b></div>
        ))}
      </div>
      <div className="flex justify-between" style={{ borderTop: "2px dashed #17110a", paddingTop: u(3), fontSize: u(4.6) }}><b>WINNER EATS FREE</b><b>DAV</b></div>
      <p className="text-center" style={{ marginTop: u(4) }}>“I’ll pay for Dav. Because he’s my pookie.”<br />George, in the group chat, in writing</p>
    </div>
  ) },
];
