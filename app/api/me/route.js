import { NextResponse } from "next/server";
import { currentUser } from "../../../lib/session";

// Tiny signed-in check for the header, so pages can stay cached.
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  return NextResponse.json(
    user ? { signedIn: true, pro: Boolean(user.pro), owner: Boolean(user.owner) } : { signedIn: false },
    { headers: { "cache-control": "no-store" } }
  );
}
