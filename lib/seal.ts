import { createHmac, timingSafeEqual } from "node:crypto";

/** The signed cookie, on its own so proxy.ts can check one without the database. */
export const COOKIE = "amagoh_athlete";

function secret(): string {
  return process.env.SESSION_SECRET || "amagoh-dev-secret";
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function seal(athleteId: string): string {
  return `${athleteId}.${sign(athleteId)}`;
}

export function unseal(raw: string | undefined): string | null {
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  if (i <= 0) return null;
  const id = raw.slice(0, i);
  const mac = Buffer.from(raw.slice(i + 1));
  const expected = Buffer.from(sign(id));
  if (mac.length !== expected.length) return null;
  return timingSafeEqual(mac, expected) ? id : null;
}
