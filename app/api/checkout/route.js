import { NextResponse } from "next/server";
import { currentUser } from "../../../lib/session";
import { read, write } from "../../../lib/store";

// Pro yearly: $79, against $108 for twelve monthly payments
const YEAR_CENTS = 7900;

export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  const price = process.env.STRIPE_PRICE_ID?.trim();
  if (!key || !price) {
    // no Stripe configured yet: flip the account to pro so the flow is testable
    const db = await read();
    const u = db.users.find((x) => x.id === user.id);
    if (u) { u.pro = true; await write(db); }
    return NextResponse.json({ url: "/dashboard?upgraded=1", simulated: true });
  }

  const origin = new URL(req.url).origin;
  const plan = (await req.json().catch(() => ({})))?.plan === "year" ? "year" : "month";
  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][quantity]": "1",
    "metadata[plan]": plan,
    customer_email: user.email,
    client_reference_id: user.id,
    success_url: `${origin}/api/checkout/confirm?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing`,
  });
  if (plan === "year") {
    // the yearly plan sits on the same Stripe product as the monthly price
    const product = await fetch(`https://api.stripe.com/v1/prices/${price}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null)).then((p) => (typeof p?.product === "string" ? p.product : p?.product?.id)).catch(() => null);
    if (!product) return NextResponse.json({ error: "The yearly plan is unavailable right now. Monthly works." }, { status: 502 });
    body.set("line_items[0][price_data][currency]", "usd");
    body.set("line_items[0][price_data][unit_amount]", String(YEAR_CENTS));
    body.set("line_items[0][price_data][recurring][interval]", "year");
    body.set("line_items[0][price_data][product]", product);
  } else {
    body.set("line_items[0][price]", price);
  }

  let message = "Checkout is temporarily unavailable. Please try again shortly.";
  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    const session = await response.json().catch(() => null);
    if (response.ok && session?.url) return NextResponse.json({ url: session.url });

    const error = session?.error;
    console.error("Stripe checkout failed", response.status, response.headers.get("request-id"),
      error?.code, error?.message?.slice(0, 200));
    if (error?.code === "resource_missing") {
      message = "The payment plan is being updated. Please try again shortly.";
    }
  } catch (error) {
    console.error("Stripe checkout request failed", error.name, error.cause?.code);
  }
  return NextResponse.json({ error: message }, { status: 502 });
}
