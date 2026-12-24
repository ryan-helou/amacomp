"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WRAPPED_KEY } from "@/lib/wrapped/link";
import type { RoomView } from "@/lib/wrapped/room";

const moved = (a: RoomView, b: RoomView) => a.phase !== b.phase || a.at !== b.at || a.step !== b.step;

/** This phone's end of the shared show. `initial` is absent in the offline copy. */
export function useRoom(initial: RoomView | undefined, me: string | null, onShow: (now: RoomView) => void) {
  const [room, setRoom] = useState(initial ?? null);
  const [lost, setLost] = useState(false);
  const shown = useRef(initial ?? null);
  const newest = useRef(initial ?? null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clock = useRef({ rtt: Infinity, offset: 0 });
  // Where the remote is, ahead of what's on screen, so quick taps add up.
  const target = useRef({ at: initial?.at ?? 0, step: initial?.step ?? 0 });
  const sending = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const receive = useCallback((r: RoomView) => {
    const last = newest.current;
    if (last && r.boot === last.boot && r.rev < last.rev) return; // overtaken on the way
    newest.current = r;
    if (sending.current === 0) target.current = { at: r.at, step: r.step };
    const show = () => {
      const change = !shown.current || moved(shown.current, r);
      shown.current = r;
      setRoom(r);
      if (change) onShow(r);
    };
    clearTimeout(timer.current);
    const due = r.showAt - (Date.now() + clock.current.offset);
    if (due > 0 && shown.current && moved(shown.current, r)) timer.current = setTimeout(show, due);
    else show();
  }, [onShow]);

  const call = useCallback(async (body?: object) => {
    const t0 = Date.now();
    try {
      const res = await fetch(`/api/wrapped?k=${WRAPPED_KEY}${me ? `&who=${me}` : ""}`, {
        method: body ? "POST" : "GET", body: body && JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) throw new Error(String(res.status));
      const r = (await res.json()) as RoomView;
      const t1 = Date.now();
      // The quickest answer so far is the best reading of the server's clock.
      if (t1 - t0 <= clock.current.rtt) clock.current = { rtt: t1 - t0, offset: r.now - (t0 + t1) / 2 };
      if (body) sending.current = Math.max(0, sending.current - 1);
      receive(r);
      setLost(false);
    } catch {
      if (body) sending.current = Math.max(0, sending.current - 1);
      setLost(true);
    }
  }, [me, receive]);

  useEffect(() => {
    if (!initial) return;
    let stop = false;
    let next: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await call();
      if (!stop) next = setTimeout(loop, newest.current?.phase === "ended" ? 2500 : 350);
    };
    next = setTimeout(loop, 0);
    return () => { stop = true; clearTimeout(next); };
  }, [initial, call]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const post = useCallback((body: object) => {
    sending.current++;
    queue.current = queue.current.then(() => call(body));
  }, [call]);
  const send = useCallback((at: number, step: number, end: boolean) => {
    target.current = { at, step };
    post({ at, step, end });
  }, [post]);
  const cast = useCallback((at: number, pick: string) => post({ at, pick }), [post]);

  return { room, lost, send, cast, target };
}
