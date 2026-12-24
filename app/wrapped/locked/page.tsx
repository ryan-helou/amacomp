import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "AmaComp Wrapped", robots: { index: false, follow: false } };

export default function Locked() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-6">
      <h1 className="stamp text-3xl text-ink">This one’s for the lads</h1>
      <p className="text-ink-2">Sign in to AmaComp first, or ask one of them for the link.</p>
      <Link href="/" className="accent-fill eyebrow rounded-xl px-5 py-4">Open AmaComp</Link>
    </main>
  );
}
