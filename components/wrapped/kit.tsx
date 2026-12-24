"use client";

import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { PixelAvatar } from "@/components/PixelAvatar";
import { lookFor } from "@/lib/pixelAvatar";
import type { Athlete } from "@/lib/types";
import data from "@/lib/wrapped/season2.json";
import type { Sfx } from "./band";

export const D = data;
export type Name = "Dav" | "Philippe" | "Ryan" | "Jona" | "Alberto" | "Jamal" | "George" | "Jonah";
export type Row = (typeof data.table)[number];

/** One man's season, by the name he had when it ended. Exact match only. */
export function man(name: Name): Row {
  const row = data.table.find((r) => r.name === name);
  if (!row) throw new Error(`no ${name} in Season 2`);
  return row;
}

export const u = (n: number) => `calc(var(--u) * ${n})`;
export const num = (n: number) => n.toLocaleString("en-CA");

export const THEMES = {
  orange: { bg: "#ff4f14", fg: "#1a0802", ac: "#fff3df" },
  lime: { bg: "#d2ff35", fg: "#11160a", ac: "#4a1cf5" },
  violet: { bg: "#4a1cf5", fg: "#ffffff", ac: "#d2ff35" },
  pink: { bg: "#ff62b0", fg: "#22071a", ac: "#fff36b" },
  ink: { bg: "#0d0b12", fg: "#fff3df", ac: "#ff6a35" },
  cream: { bg: "#fff0d4", fg: "#17110a", ac: "#e03c00" },
  sky: { bg: "#27b8ff", fg: "#04131d", ac: "#fff36b" },
  gold: { bg: "#ffc21a", fg: "#1c1300", ac: "#4a1cf5" },
} as const;
export type Theme = keyof typeof THEMES;
export type Pattern = "rings" | "topo" | "stripes" | "sun" | "blob";

/** The live athletes and their kit, so photos and figures are the real ones. */
export const Cast = createContext<{ athletes: Athlete[]; loadouts: Record<string, Record<string, { item: string }>> }>({
  athletes: [], loadouts: {},
});
/** Shows the current slide's next step without a sound of its own. */
export const Reveal = createContext<() => void>(() => {});
/** How long a vote stays open. Ryan can close it sooner. */
export const VOTE_MS = 20_000;
/** This slide's vote while everybody watches together. Off when alone. */
export const Ballot = createContext<{ on: boolean; me: string | null; votes: Record<string, string>; total: number; score: string; cast: (n: Name) => void }>({
  on: false, me: null, votes: {}, total: 0, score: "", cast: () => {},
});
export const Play = createContext<(s: Sfx) => void>(() => {});

export function Face({ name, size, style }: { name: Name; size: number; style?: CSSProperties }) {
  const { athletes } = useContext(Cast);
  const id = man(name).id;
  const who = athletes.find((a) => a.id === id) ?? { id, name };
  return (
    <span className="block shrink-0" style={{ width: u(size), height: u(size), fontSize: u(size * 0.36), ...style }}>
      <Avatar athlete={who} className="h-full w-full" />
    </span>
  );
}

export function Fig({ name, size, crown = false, bob = 0 }: { name: Name; size: number; crown?: boolean; bob?: number }) {
  const { loadouts } = useContext(Cast);
  const worn = lookFor({ id: man(name).id, name }, loadouts);
  const look = crown ? { ...worn, prize: { item: "prize.crown" }, head: { item: "head.none" } } : worn;
  return (
    <span className="wr-bob block shrink-0" style={{ width: u(size), animationDelay: `${bob}ms` }}>
      <PixelAvatar loadout={look} flat gilded={crown} className="w-full" />
    </span>
  );
}

export function Big({ size = 15, children, color, delay = 0, style }: { size?: number; children: ReactNode; color?: string; delay?: number; style?: CSSProperties }) {
  return <h2 className="wr-big wr-up" style={{ fontSize: u(size), color, animationDelay: `${delay}ms`, ...style }}>{children}</h2>;
}
export function Num({ size = 46, children, color, delay = 0, style }: { size?: number; children: ReactNode; color?: string; delay?: number; style?: CSSProperties }) {
  return <p className="wr-num wr-pop" style={{ fontSize: u(size), color, animationDelay: `${delay}ms`, ...style }}>{children}</p>;
}
export function Body({ size = 5, children, delay = 120, mt = 4, style }: { size?: number; children: ReactNode; delay?: number; mt?: number; style?: CSSProperties }) {
  return <p className="wr-body wr-up" style={{ fontSize: u(size), marginTop: u(mt), animationDelay: `${delay}ms`, ...style }}>{children}</p>;
}

/** Counts up to a number. The final value is what a screen reader gets. */
export function Count({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100);
      setN(Math.round(to * (1 - (1 - p) ** 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span aria-label={num(to)}>{num(n)}</span>;
}

export function Bubble({ who, children, delay = 0, right = false, tone = "#ffffff" }: { who: string; children: ReactNode; delay?: number; right?: boolean; tone?: string }) {
  return (
    <div className="wr-up" style={{ animationDelay: `${delay}ms`, alignSelf: right ? "flex-end" : "flex-start", maxWidth: "88%", marginTop: u(2.6) }}>
      <p className="wr-body" style={{ fontSize: u(3.1), opacity: 0.75, textAlign: right ? "right" : "left", padding: `0 ${u(3)}` }}>{who}</p>
      <p className="wr-body" style={{ fontSize: u(4.7), background: tone, color: "#14100c", borderRadius: u(5), padding: `${u(2.6)} ${u(4)}` }}>{children}</p>
    </div>
  );
}

const PIECES = Array.from({ length: 46 }, (_, i) => {
  const r = (k: number) => { const x = Math.sin((i + 1) * 12.9898 * (k + 1)) * 43758.5453; return x - Math.floor(x); };
  return { left: Math.round(r(0) * 100), w: 1.4 + Math.round(r(1) * 18) / 10, d: Math.round(r(2) * 900), t: 2100 + Math.round(r(3) * 1900), c: i % 5 };
});
export function Burst() {
  const colors = ["#ff4f14", "#d2ff35", "#ff62b0", "#27b8ff", "#ffc21a"];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {PIECES.map((p, i) => (
        <span key={i} className="wr-confetti" style={{ left: `${p.left}%`, width: u(p.w), height: u(p.w * 1.7), background: colors[p.c], animationDuration: `${p.t}ms`, animationDelay: `${p.d}ms` }} />
      ))}
    </div>
  );
}

export function Backdrop({ kind, theme }: { kind: Pattern; theme: Theme }) {
  const t = THEMES[theme];
  const common = { "aria-hidden": true, className: "pointer-events-none absolute inset-0 overflow-hidden" } as const;
  if (kind === "stripes")
    return <div {...common}><div className="wr-march absolute inset-y-0 left-0" style={{ width: "200%", opacity: 0.1, background: `repeating-linear-gradient(115deg, ${t.fg} 0 5cqw, transparent 5cqw 12.5cqw)` }} /></div>;
  if (kind === "sun")
    return <div {...common}><div className="wr-spin absolute" style={{ inset: "-60%", opacity: 0.13, background: `repeating-conic-gradient(${t.fg} 0deg 7deg, transparent 7deg 20deg)` }} /></div>;
  if (kind === "blob")
    return (
      <div {...common}>
        <div className="wr-pulse absolute" style={{ width: "95cqw", height: "95cqw", right: "-38cqw", top: "-26cqw", background: t.ac, opacity: 0.2, borderRadius: "38% 62% 55% 45% / 52% 40% 60% 48%" }} />
        <div className="wr-pulse absolute" style={{ width: "80cqw", height: "80cqw", left: "-36cqw", bottom: "-30cqw", background: t.fg, opacity: 0.12, borderRadius: "60% 40% 44% 56% / 42% 58% 42% 58%", animationDelay: "-2s" }} />
      </div>
    );
  // Lane rings, or the wobbly contour lines off a climb.
  const lines = Array.from({ length: 13 }, (_, i) => i + 1);
  return (
    <div {...common}>
      <svg viewBox="0 0 100 180" preserveAspectRatio="xMidYMid slice" className={`h-full w-full ${kind === "topo" ? "wr-pulse" : ""}`} fill="none" stroke={t.fg} opacity={0.16}>
        {kind === "rings"
          ? lines.map((i) => <rect key={i} x={50 - i * 9} y={150 - i * 7} width={i * 18} height={i * 14} rx={i * 7} strokeWidth="1.5" />)
          : lines.map((i) => <path key={i} strokeWidth=".9" d={`M${50 - i * 8} 40 C${40 - i * 8} ${40 - i * 9} ${64 + i * 3} ${30 - i * 7} ${58 + i * 7} ${46 + i * 2} S${70 + i * 5} ${70 + i * 8} ${48} ${62 + i * 8} S${54 - i * 9} ${66 + i * 3} ${50 - i * 8} 40Z`} />)}
      </svg>
    </div>
  );
}
