import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, unseal } from "@/lib/seal";
import { WRAPPED_KEY } from "@/lib/wrapped/link";

/**
 * Season Wrapped quotes the group chat, so it opens with its link or from a
 * signed-in phone. That has to be decided here and not in the page: anything
 * the page's own route answers, even a redirect, names the script the whole
 * deck is in, and scripts are served to anybody who asks.
 */
export function proxy(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  if (searchParams.get("k") === WRAPPED_KEY || unseal(request.cookies.get(COOKIE)?.value)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/wrapped/locked", request.url));
}

export const config = { matcher: "/wrapped" };
