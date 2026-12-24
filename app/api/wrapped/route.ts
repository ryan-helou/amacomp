import { NextResponse } from "next/server";
import { currentAthlete, isAdmin } from "@/lib/session";
import { WRAPPED_KEY } from "@/lib/wrapped/link";
import { look, move, theRoom, vote } from "@/lib/wrapped/room";

export const dynamic = "force-dynamic";

const no = (status: number) => NextResponse.json({ error: "no" }, { status });

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (q.get("k") !== WRAPPED_KEY) return no(404);
  return NextResponse.json(look(theRoom(), Date.now(), q.get("who")));
}

export async function POST(request: Request) {
  const q = new URL(request.url).searchParams;
  if (q.get("k") !== WRAPPED_KEY) return no(404);
  const body = (await request.json().catch(() => null)) as { at?: unknown; step?: unknown; end?: unknown; pick?: unknown } | null;
  const at = Number(body?.at);
  if (!Number.isInteger(at) || at < 1 || at > 99) return no(400);
  if (typeof body?.pick === "string") {
    vote(theRoom(), at, q.get("who") ?? "", body.pick);
  } else {
    // Only Ryan has the remote.
    if (!isAdmin(await currentAthlete())) return no(403);
    const step = Number(body?.step);
    if (!Number.isInteger(step) || step < 0 || step > 9) return no(400);
    move(theRoom(), { at, step, end: body?.end === true }, Date.now());
  }
  return NextResponse.json(look(theRoom(), Date.now(), q.get("who")));
}
