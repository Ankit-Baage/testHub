import { NextResponse } from "next/server";

/**
 * Next.js 16 renamed `middleware` to `proxy`.
 * Phase 1 keeps this hook intentionally small; Phase 2 adds role-based
 * route checks here and keeps all authorization in the backend as well.
 */
export function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
