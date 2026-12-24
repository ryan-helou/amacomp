import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { Name } from "@/components/wrapped/kit";
import { Wrapped } from "@/components/wrapped/Wrapped";
import { getStore } from "@/lib/db";
import { currentAthlete, isAdmin } from "@/lib/session";
import { WRAPPED_KEY } from "@/lib/wrapped/link";
import { lookNow, NAMES } from "@/lib/wrapped/room";
import "./wrapped.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "AmaComp Season 2 Wrapped",
  description: "Eight guys. Sixty-three days. Zero mercy.",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string | string[] }> }) {
  const { k } = await searchParams;
  // proxy.ts has already turned strangers away; this is for a signed cookie
  // whose athlete no longer exists.
  const athlete = await currentAthlete();
  if (k !== WRAPPED_KEY && !athlete) redirect("/wrapped/locked");
  const store = getStore();
  const [athletes, loadouts] = await Promise.all([store.listAthletes(), store.listLoadouts()]);
  const me = athlete && NAMES.includes(athlete.name) ? (athlete.name as Name) : null;
  return <Wrapped athletes={athletes} loadouts={loadouts} room={lookNow()} host={isAdmin(athlete)} me={me} />;
}
