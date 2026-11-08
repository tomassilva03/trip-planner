import { NextResponse } from "next/server";

/** Protected by the proxy: returns 401 without a session. */
export function GET() {
  return NextResponse.json({ ok: true });
}
