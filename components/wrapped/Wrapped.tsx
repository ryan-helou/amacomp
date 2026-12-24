"use client";

/* eslint-disable @next/next/no-img-element -- local cutout */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Athlete } from "@/lib/types";
import { WRAPPED_PATH } from "@/lib/wrapped/link";
import { Band, type Sfx } from "./band";
import { Backdrop, Big, Body, Burst, Cast, Face, Fig, Play, Reveal, THEMES, u, type Name } from "./kit";
import { SLIDES } from "./slides";

const CREW: Name[] = ["Dav", "Philippe", "Ryan", "Jona", "Alberto", "Jamal", "George", "Jonah"];
const LAST = SLIDES.length + 1; // 0 is the cover, then the slides, then the ending

const CHAPTERS = SLIDES.reduce<{ name: string; at: number }[]>((out, s, i) => {
  if (out.at(-1)?.name !== s.chapter) out.push({ name: s.chapter, at: i + 1 });
  return out;
}, []);

export function Wrapped({ athletes, loadouts }: { athletes: Athlete[]; loadouts: Record<string, Record<string, { item: string }>> }) {
  const [pos, setPos] = useState({ at: 0, step: 0 });
  const [sound, setSound] = useState(false);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const band = useRef<Band | null>(null);
  const cast = useMemo(() => ({ athletes, loadouts }), [athletes, loadouts]);
  const play = useCallback((s: Sfx) => band.current?.play(s), []);

  const go = useCallback((at: number, step = 0) => {
    const next = Math.max(0, Math.min(LAST, at));
    setPos({ at: next, step });
    const slide = SLIDES[next - 1];
    play(slide?.sfx?.[step] ?? "pop");
  }, [play]);
  const reveal = useCallback(() => setPos((p) => ({ ...p, step: p.step + 1 })), []);
  const forward = useCallback(() => {
    const steps = SLIDES[pos.at - 1]?.steps ?? 0;
    if (pos.step < steps) go(pos.at, pos.step + 1);
    else if (pos.at < LAST) go(pos.at + 1);
  }, [pos, go]);
  const back = useCallback(() => {
    if (pos.step > 0) go(pos.at, pos.step - 1);
    else if (pos.at > 0) go(pos.at - 1);
  }, [pos, go]);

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

  const slide = SLIDES[pos.at - 1];
  const cover = pos.at === 0;
  const end = pos.at === LAST;
  const theme = slide?.theme ?? (cover ? "orange" : "violet");
  const t = THEMES[theme];
  const pill = { fontSize: u(4.6), padding: `${u(3.8)} ${u(5)}`, borderRadius: u(12) };

  return (
    <Cast.Provider value={cast}>
      <Play.Provider value={play}><Reveal.Provider value={reveal}>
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

            {cover && (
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
                <img src="/lads.webp" alt="The lads" className="wr-pop mx-auto min-h-0 object-contain" style={{ maxHeight: u(72) }} />
                <Big size={15} color={t.ac} style={{ marginTop: u(3) }}>See you in Season 3.</Big>
                <Body size={4.8} mt={2.5}>“Season 3 is gonna be a movie.” George, December 2</Body>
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
                  <button type="button" aria-expanded={menu} style={{ padding: `${u(2.6)} ${u(4)} ${u(2.6)} 0` }} onClick={(e) => { e.stopPropagation(); setMenu(!menu); }}>{menu ? "Close" : `${slide?.chapter ?? "The end"} ▾`}</button>
                  <button type="button" style={{ padding: `${u(2.6)} 0 ${u(2.6)} ${u(4)}` }} onClick={(e) => { e.stopPropagation(); setMusic(!sound); }}>{sound ? "Sound on" : "Sound off"}</button>
                </div>
              </div>
            )}

            {menu && (
              <nav aria-label="Chapters" className="absolute inset-0 z-20 flex flex-col justify-center" style={{ background: "#0d0b12f5", color: "#fff3df", padding: "16cqw 7cqw 6cqw" }} onClick={(e) => e.stopPropagation()}>
                {CHAPTERS.map((c) => <button key={c.at} type="button" className="wr-big text-left" style={{ fontSize: u(9), padding: `${u(2.3)} 0` }} onClick={() => { setMenu(false); go(c.at); }}>{c.name}</button>)}
              </nav>
            )}
          </div>
        </main>
      </Reveal.Provider></Play.Provider>
    </Cast.Provider>
  );
}
