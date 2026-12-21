import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { currentUser } from "../../../../lib/session";
import { read, write } from "../../../../lib/store";
import { rewardPaid } from "../../../../lib/referral";

// Stripe sends the browser back here with the session id. We verify with Stripe
// directly (server-side, secret key) and grant Pro. No webhook required.
export const dynamic = "force-dynamic";

export async function GET(req) {
  const url = new URL(req.url);
  const sessionId = url.searchParams.get("session_id");
  const user = await currentUser();
  if (!sessionId || !user) redirect("/dashboard");

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) redirect("/dashboard?upgraded=1");

  let paid = false;
  let sub = null;
  let customer = null;
  let plan = null;
  try {
    const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (r.ok) {
      const s = await r.json();
      // a session id only upgrades the member who started it
      paid = (s.payment_status === "paid" || s.status === "complete") && (!s.client_reference_id || s.client_reference_id === user.id);
      sub = s.subscription;
      plan = s.metadata?.plan === "year" ? "year" : "month";
      customer = s.customer;
    }
  } catch {
    /* fall through to dashboard */
  }

  if (paid) {
    const db = await read();
    const u = db.users.find((x) => x.id === user.id);
    if (u) {
      u.pro = true;
      if (plan) u.plan = plan;
      u.stripeSub = sub || u.stripeSub;
      // the portal needs this to find their subscription; the webhook may be unregistered
      u.stripeCustomer = customer || u.stripeCustomer;
      await rewardPaid(db, u);
      await write(db);
    }
  }
  redirect("/dashboard?upgraded=1");
}
