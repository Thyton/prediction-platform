import { NextResponse } from "next/server";
import { currentUser } from "../../../lib/session";
import { planInfo } from "../../../lib/plan";

// Tiny signed-in check for the header, so pages can stay cached.
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  const plan = planInfo(user);
  return NextResponse.json(
    user ? { signedIn: true, pro: Boolean(user.pro), owner: Boolean(user.owner), email: user.email, plan: plan.name } : { signedIn: false },
    { headers: { "cache-control": "no-store" } }
  );
}
