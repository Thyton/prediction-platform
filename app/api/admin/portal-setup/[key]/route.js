import { NextResponse } from "next/server";

// One-off admin: turns on the Stripe customer portal configuration so paying
// members can cancel. Guarded by ADMIN_KEY. Safe to call more than once.
// GET /api/admin/portal-setup/<ADMIN_KEY>
export const dynamic = "force-dynamic";

export async function GET(req, ctx) {
  const { key: seg } = (await ctx?.params) || {};
  if (!process.env.ADMIN_KEY || seg !== process.env.ADMIN_KEY) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return NextResponse.json({ error: "no stripe key" }, { status: 500 });

  const call = async (path, form) => {
    const r = await fetch(`https://api.stripe.com/v1${path}`, {
      method: form ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: form ? new URLSearchParams(form) : undefined,
    });
    if (!r.ok) {
      const detail = await r.json().catch(() => null);
      console.error("Stripe portal setup failed", r.status, r.headers.get("request-id"), detail?.error?.code);
      throw new Error("Stripe rejected the portal setup request");
    }
    return r.json();
  };

  try {
    const configured = process.env.STRIPE_PORTAL_CONFIG?.trim();
    const path = "/billing_portal/configurations";
    const active = configured
      ? [await call(`${path}/${encodeURIComponent(configured)}`)]
      : (await call(`${path}?active=true&limit=100`)).data;
    if (active.some((config) => config.active && config.features?.subscription_cancel?.enabled)) {
      return NextResponse.json({ portal: "already" });
    }
    if (configured) {
      return NextResponse.json({ error: "The selected configuration needs cancellation enabled." }, { status: 409 });
    }

    const made = await call("/billing_portal/configurations", {
      "business_profile[headline]": "TipLab",
      "business_profile[privacy_policy_url]": `${new URL(req.url).origin}/privacy`,
      "business_profile[terms_of_service_url]": `${new URL(req.url).origin}/terms`,
      "features[customer_update][enabled]": "true",
      "features[customer_update][allowed_updates][]": "email",
      "features[invoice_history][enabled]": "true",
      "features[payment_method_update][enabled]": "true",
      "features[subscription_cancel][enabled]": "true",
      "features[subscription_cancel][mode]": "at_period_end",
    });
    return NextResponse.json({ portal: "created", id: made.id });
  } catch (e) {
    console.error("Portal setup request failed", e.name);
    return NextResponse.json({ error: "Unable to configure the billing portal." }, { status: 502 });
  }
}
