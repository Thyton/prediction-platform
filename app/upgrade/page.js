"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { trackEvent } from "../ui/pixels";

// One stop between "Get Pro" and Stripe: starts checkout straight away, or
// sends a signed-out visitor to create an account first and back here.
export default function UpgradePage() {
  const [err, setErr] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/checkout", { method: "POST" });
        if (r.status === 401) { window.location.replace("/login?up=1&next=/upgrade"); return; }
        const d = await r.json();
        if (!r.ok || !d.url) throw new Error(d.error || "Checkout is unavailable right now.");
        trackEvent("start_checkout");
        window.location.replace(d.url);
      } catch (e) {
        setErr(e.message);
      }
    })();
  }, []);
  return (
    <section className="page-head center" style={{ minHeight: "50vh", display: "grid", placeContent: "center", gap: 12 }}>
      <h1>{err ? "Checkout didn't open" : "Opening secure checkout…"}</h1>
      <p>{err || "Payments are handled by Stripe. TipLab never sees your card."}</p>
      {err && <Link className="btn" href="/pricing">Back to Pro</Link>}
    </section>
  );
}
