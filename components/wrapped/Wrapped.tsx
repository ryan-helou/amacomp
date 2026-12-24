"use client";

/* eslint-disable @next/next/no-img-element -- local cutout */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Athlete } from "@/lib/types";
import { WRAPPED_PATH } from "@/lib/wrapped/link";
import type { RoomView } from "@/lib/wrapped/room";
import { Band, type Sfx } from "./band";
import { Backdrop, Ballot, Big, Body, Burst, Cast, Face, Fig, Play, Reveal, THEMES, VOTE_MS, u, type Name } from "./kit";
import { SLIDES } from "./slides";
import { useRoom } from "./useRoom";

const CREW: Name[] = ["Dav", "Philippe", "Ryan", "Jona", "Alberto", "Jamal", "George", "Jonah"];
const LAST = SLIDES.length + 1; // 0 is the cover, then the slides, then the ending

/** Right answers so far, out of the votes that have been given away. */
function scoreOf(who: string, votes: RoomView["votes"], at: number, step: number) {
  let right = 0, of = 0;
  SLIDES.forEach((s, i) => {
    if (!s.answer || i + 1 > at || (i + 1 === at && step === 0)) return;
    of++;
    if (votes[i + 1]?.[who] === s.answer) right++;
  });
  return { right, of };
}

const CHAPTERS = SLIDES.reduce<{ name: string; at: number }[]>((out, s, i) => {
  if (out.at(-1)?.name !== s.chapter) out.push({ name: s.chapter, at: i + 1 });
  return out;
}, []);

/**
 * Two ways to watch. Together: Ryan (`host`) has the remote and every other
 * phone shows what his says, when it says (lib/wrapped/room). Alone: your own
 * taps, which is also what everybody gets once the show has been played.
 */
export function Wrapped({ athletes, loadouts, room: initial, host = false, me: known = null }: {
  athletes: Athlete[]; loadouts: Record<string, Record<string, { item: string }>>; room?: RoomView; host?: boolean; me?: Name | null;
}) {
  const [solo, setSolo] = useState({ at: 0, step: 0 });
  const [alone, setAlone] = useState(false);
  const [me, setMe] = useState<Name | null>(known);
  const [nudge, setNudge] = useState(0);
  const [sound, setSound] = useState(false);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const band = useRef<Band | null>(null);
  const cast = useMemo(() => ({ athletes, loadouts }), [athletes, loadouts]);
  const play = useCallback((s: Sfx) => band.current?.play(s), []);
  const soundOf = useCallback((at: number, step: number) => play(SLIDES[at - 1]?.sfx?.[step] ?? "pop"), [play]);

  const onShow = useCallback((r: RoomView) => {
    setMenu(false);
    if (r.phase === "waiting") return;
    soundOf(r.at, r.step);
    if (r.phase === "ended") setSolo({ at: LAST, step: 0 }); // from here everybody has his own
  }, [soundOf]);
  const { room, lost, send, cast: castVote, target } = useRoom(initial, me, onShow);
  const together = !!room && !alone && (room.phase === "live" || room.hold);
  const live = together && room.phase === "live";
  const at = live ? room.at : together ? 0 : solo.at;
  const step = live ? room.step : together ? 0 : solo.step;
  const pos = useMemo(() => ({ at, step }), [at, step]);
  const driving = live && host;
  const locked = together && !host;

  const go = useCallback((at: number, step = 0) => {
    const next = Math.max(0, Math.min(LAST, at));
    if (locked) { setNudge((n) => n + 1); return; }
    if (driving) { send(Math.max(1, next), step, next === LAST); return; }
    setSolo({ at: next, step });
    if (next === 0) setAlone(false);
    soundOf(next, step);
  }, [locked, driving, send, soundOf]);
  const reveal = useCallback(() => setSolo((p) => ({ ...p, step: p.step + 1 })), []);
  const forward = useCallback(() => {
    const from = driving ? target.current : pos;
    const steps = SLIDES[from.at - 1]?.steps ?? 0;
    if (from.step < steps) go(from.at, from.step + 1);
    else if (from.at < LAST) go(from.at + 1);
  }, [pos, go, driving, target]);
  const back = useCallback(() => {
    const from = driving ? target.current : pos;
    if (from.step > 0) go(from.at, from.step - 1);
    else if (from.at > 0) go(from.at - 1);
  }, [pos, go, driving, target]);
  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(t);
  }, [nudge]);
  // Nobody's phone falls asleep in the middle of it.
  useEffect(() => {
    if (!together || !me) return;
    let lock: WakeLockSentinel | null = null;
    let off = false;
    const hold = () => {
      if (document.hidden) return;
      navigator.wakeLock?.request("screen").then((l) => { if (off) void l.release(); else lock = l; }, () => {});
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { off = true; void lock?.release(); document.removeEventListener("visibilitychange", hold); };
  }, [together, me]);

  const setMusic = useCallback((on: boolean) => {
    band.current ??= new Band();
    if (on) band.current.start(); else band.current.stop();
    setSound(on);
  }, []);
  useEffect(() => () => band.current?.stop(), []);
  // Locked phone or switched app: the band stops with it.
  useEffect(() => {
    const onHide = () => { if (document.hidden) { band.current?.stop(); setSound(false); } };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
      if (menu || (e.target instanceof HTMLElement && e.target.closest("button, a") && (e.key === " " || e.key === "Enter"))) return;
      if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") { e.preventDefault(); forward(); }
      if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [forward, back, menu]);

  async function share() {
    const url = `${window.location.origin}${WRAPPED_PATH}`;
    try {
      if (navigator.share) await navigator.share({ title: "AmaComp Season 2 Wrapped", url });
      else { await navigator.clipboard.writeText(url); setCopied(true); }
    } catch { /* closed the share sheet */ }
  }

  const cover = pos.at === 0 || (together && !me);
  const end = !cover && pos.at === LAST;
  const slide = cover ? undefined : SLIDES[pos.at - 1];
  const here = room?.votes[pos.at] ?? {};
  const mine = me ? scoreOf(me, room?.votes ?? {}, pos.at, pos.step) : null;
  const ballot = {
    on: together, me, votes: here, total: Math.max(room?.joined.length ?? 0, Object.keys(here).length),
    score: mine && mine.of > 1 ? `That’s ${mine.right} of ${mine.of}.` : "",
    cast: (n: Name) => castVote(pos.at, n),
  };
  // A vote closes when everybody is in, or when the time is up.
  const open = driving && pos.step === 0 && !!slide?.answer;
  const allIn = open && ballot.total > 0 && Object.keys(here).length >= ballot.total;
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => go(at, 1), allIn ? 900 : VOTE_MS);
    return () => clearTimeout(t);
  }, [open, allIn, at, go]);
  const played = CREW.filter((n) => Object.values(room?.votes ?? {}).some((v) => v[n])).map((n) => ({ n, ...scoreOf(n, room?.votes ?? {}, LAST, 0) }));
  const top = Math.max(...played.map((p) => p.right)), low = Math.min(...played.map((p) => p.right));
  const names = (score: number) => played.filter((p) => p.right === score).map((p) => p.n).join(" and ");
  const clock = room ? Math.max(0, Math.floor((room.now - room.started) / 1000)) : 0;
  const lobby = !!room && cover && (together || host);
  const theme = slide?.theme ?? (cover ? "orange" : "violet");
  const t = THEMES[theme];
  const pill = { fontSize: u(4.6), padding: `${u(3.8)} ${u(5)}`, borderRadius: u(12) };

  return (
    <Cast.Provider value={cast}>
      <Play.Provider value={play}><Reveal.Provider value={reveal}><Ballot.Provider value={ballot}>
        <main className="wr" style={{ background: `color-mix(in srgb, ${t.bg} 45%, #08070b)` }}>
          <div
            className="wr-stage"
            style={{ background: t.bg, color: t.fg }}
            onClick={(e) => {
              if (cover || menu) return;
              const box = e.currentTarget.getBoundingClientRect();
              if (e.clientX - box.left < box.width * 0.27) back();
              else if (!end) forward();
            }}
          >
            <Backdrop key={`bg-${pos.at}`} kind={slide?.bg ?? "sun"} theme={theme} />

            {lobby && (
              <div className="wr-slide">
                <Big size={16.4} style={{ whiteSpace: "nowrap" }}>Season 2</Big>
                <Big size={16.4} color={t.ac} delay={140}>Wrapped</Big>
                <Body size={5} mt={4}>{!me ? "Tap your face to get in." : host ? `${room.joined.length} of ${CREW.length} are in.` : "You’re in. Ryan starts it, and it plays on every phone at once."}</Body>
                <div className="grid grid-cols-4" style={{ gap: `${u(3.4)} ${u(2)}`, margin: `${u(5)} 0` }}>
                  {CREW.map((n) => {
                    const here = n === me || room.joined.includes(n);
                    return (
                      <button key={n} type="button" disabled={host} aria-pressed={n === me} className="flex flex-col items-center" style={{ gap: u(1.4) }} onClick={() => setMe(n)}>
                        <Face name={n} size={16} style={{ borderRadius: "50%", outline: here ? `${u(1)} solid ${t.ac}` : undefined, opacity: here || !me ? 1 : 0.35 }} />
                        <span className="wr-body" style={{ fontSize: u(3.7) }}>{n}</span>
                      </button>
                    );
                  })}
                </div>
                {host && (
                  <div className="flex" style={{ gap: u(3) }}>
                    <button type="button" className="wr-body flex-1" style={{ ...pill, background: t.fg, color: t.ac }} onClick={() => { setAlone(false); setMusic(true); send(1, 0, false); }}>Start for everyone</button>
                    <button type="button" className="wr-body" style={{ ...pill, border: `2px solid ${t.fg}` }} onClick={() => { setAlone(true); setSolo({ at: 1, step: 0 }); }}>Just me</button>
                  </div>
                )}
                {lost && <Body size={4} mt={3}>No connection. Trying again.</Body>}
              </div>
            )}

            {cover && !lobby && (
              <div className="wr-slide">
                <Body size={5} mt={0}>AmaComp</Body>
                <Big size={16.4} style={{ marginTop: u(2), whiteSpace: "nowrap" }}>Season 2</Big>
                <Big size={16.4} color={t.ac} delay={140}>Wrapped</Big>
                <div className="grid grid-cols-4" style={{ gap: u(2), margin: `${u(7)} 0 ${u(5)}` }}>{CREW.map((n, i) => <Fig key={n} name={n} size={19} bob={i * -190} />)}</div>
                <Body size={5} mt={0}>Eight guys. Sixty-three days. Zero mercy.</Body>
                <div className="flex" style={{ gap: u(3), marginTop: u(6) }}>
                  <button type="button" className="wr-body flex-1" style={{ ...pill, background: t.fg, color: t.ac }} onClick={() => { setMusic(true); go(1); }}>Play with sound</button>
                  <button type="button" className="wr-body" style={{ ...pill, border: `2px solid ${t.fg}` }} onClick={() => go(1)}>Play quiet</button>
                </div>
              </div>
            )}

            {slide && <div key={slide.id} className="wr-slide">{slide.render(pos.step)}</div>}

            {end && (
              <div className="wr-slide" style={{ justifyContent: "flex-end" }}>
                <Burst />
                <img src="/lads.webp" alt="The lads" className="wr-pop mx-auto min-h-0 object-contain" style={{ maxHeight: u(66) }} />
                <Big size={15} color={t.ac} style={{ marginTop: u(3) }}>See you in Season 3.</Big>
                {played.length > 1 ? (
                  <Body size={4.8} mt={2.5}>Best guesser: {names(top)}, {top} of {played[0].of}.{low < top ? ` Worst: ${names(low)}, ${low} of ${played[0].of}. Dessert is on you.` : ""}</Body>
                ) : <Body size={4.8} mt={2.5}>“Season 3 is gonna be a movie.” George, December 2</Body>}
                <div className="flex" style={{ marginTop: u(3) }}>{CREW.map((n, i) => <Face key={n} name={n} size={12} style={i ? { marginLeft: u(-1.6) } : undefined} />)}</div>
                <div className="flex" style={{ gap: u(3), marginTop: u(5) }}>
                  <button type="button" className="wr-body flex-1" style={{ ...pill, background: t.ac, color: THEMES.lime.fg }} onClick={(e) => { e.stopPropagation(); void share(); }}>{copied ? "Link copied" : "Send it to the lads"}</button>
                  <button type="button" className="wr-body" style={{ ...pill, border: "2px solid #fff" }} onClick={(e) => { e.stopPropagation(); go(0); }}>Replay</button>
                </div>
              </div>
            )}

            {!cover && (
              <div className="absolute inset-x-0 top-0 z-30" style={{ padding: "calc(env(safe-area-inset-top) + 3cqw) 5cqw 0" }}>
                <div aria-hidden className="flex" style={{ gap: u(0.8) }}>
                  {CHAPTERS.map((c, i) => {
                    const to = CHAPTERS[i + 1]?.at ?? LAST;
                    const done = Math.max(0, Math.min(1, (pos.at - c.at + 1) / (to - c.at)));
                    return <span key={`${c.name}-${c.at}`} className="overflow-hidden" style={{ flex: to - c.at, height: u(1.1), borderRadius: u(1), background: `${t.fg}40` }}><span className="wr-bar block h-full" style={{ width: `${done * 100}%`, background: t.fg }} /></span>;
                  })}
                </div>
                <div className="wr-body flex items-center justify-between" style={{ fontSize: u(3.6) }}>
                  <button type="button" aria-expanded={menu} style={{ padding: `${u(2.6)} ${u(4)} ${u(2.6)} 0` }} onClick={(e) => { e.stopPropagation(); if (locked) go(0); else setMenu(!menu); }}>{menu ? "Close" : `${slide?.chapter ?? "The end"}${locked ? "" : " ▾"}`}</button>
                  {together && <span aria-live="polite">{lost ? "Reconnecting" : host ? `${room.joined.length} in · ${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, "0")} of 10:00` : ""}</span>}
                  <button type="button" style={{ padding: `${u(2.6)} 0 ${u(2.6)} ${u(4)}` }} onClick={(e) => { e.stopPropagation(); setMusic(!sound); }}>{sound ? "Sound on" : "Sound off"}</button>
                </div>
              </div>
            )}

            {nudge > 0 && !cover && (
              <p key={nudge} role="status" className="wr-body wr-pop absolute inset-x-0 z-30 text-center" style={{ bottom: "calc(env(safe-area-inset-bottom) + 4cqw)", fontSize: u(4.4), pointerEvents: "none" }}>
                <span style={{ background: "#0d0b12", color: "#fff3df", borderRadius: u(8), padding: `${u(2.4)} ${u(5)}` }}>Nice try. Ryan has the remote.</span>
              </p>
            )}

            {menu && (
              <nav aria-label="Chapters" className="absolute inset-0 z-20 flex flex-col justify-center" style={{ background: "#0d0b12f5", color: "#fff3df", padding: "16cqw 7cqw 6cqw" }} onClick={(e) => e.stopPropagation()}>
                {CHAPTERS.map((c) => <button key={c.at} type="button" className="wr-big text-left" style={{ fontSize: u(9), padding: `${u(2.3)} 0` }} onClick={() => { setMenu(false); go(c.at); }}>{c.name}</button>)}
              </nav>
            )}
          </div>
        </main>
      </Ballot.Provider></Reveal.Provider></Play.Provider>
    </Cast.Provider>
  );
}
