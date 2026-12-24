import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wrapped } from "@/components/wrapped/Wrapped";
import { getStore } from "@/lib/db";
import { currentAthlete } from "@/lib/session";
import { WRAPPED_KEY } from "@/lib/wrapped/link";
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
  if (k !== WRAPPED_KEY && !(await currentAthlete())) redirect("/wrapped/locked");
  const store = getStore();
  const [athletes, loadouts] = await Promise.all([store.listAthletes(), store.listLoadouts()]);
  return <Wrapped athletes={athletes} loadouts={loadouts} />;
}
