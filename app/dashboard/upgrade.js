"use client";
import { useState } from "react";
import { trackEvent } from "../ui/pixels";

// A plain form post returned JSON into the browser; this actually navigates
// to Stripe once the session is created.
export default function Upgrade() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/checkout", { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not start checkout.");
      trackEvent("start_checkout");
      window.location.href = d.url;
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <>
      <button className="btn" onClick={go} disabled={busy} style={{ marginTop: 8 }}>
        {busy ? "Opening secure checkout…" : "Get Pro · $9 a month"}
      </button>
      <a className="up-year" href="/upgrade?plan=year">or $79 a year, save $29</a>
      {err && <p className="err">{err}</p>}
    </>
  );
}
