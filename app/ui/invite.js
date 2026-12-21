"use client";
import { useEffect, useState } from "react";

// Invite box actions: share sheet on phones, copy everywhere else.
export function InviteShare({ url }) {
  const [done, setDone] = useState(false);
  async function share() {
    const text = "I use TipLab for AI sports picks. Join with my link and get a free AI pick every day.";
    try {
      if (navigator.share) { await navigator.share({ title: "TipLab", text, url }); return; }
    } catch { /* closed the sheet: fall through to copy */ }
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2500); } catch {}
  }
  return (
    <div className="inv-link">
      <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Your invite link" />
      <button type="button" className="btn" onClick={share}>{done ? "Copied" : "Share"}</button>
    </div>
  );
}

// First visit with ?r=CODE: remember the invite for sign-up, and say what it gets them.
export function RefBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      const code = new URLSearchParams(window.location.search).get("r");
      if (code && /^[0-9a-f]{8}$/.test(code)) {
        document.cookie = `tl_ref=${code}; path=/; samesite=lax; max-age=${60 * 60 * 24 * 30}`;
        setShow(true);
      }
    } catch {}
  }, []);
  if (!show) return null;
  return (
    <div className="ref-banner">
      <span>A friend invited you to TipLab. Sign up free and get <b>an AI pick every day</b>.</span>
      <a className="btn btn-sm" href="/login?up=1&next=/dashboard">Sign up free</a>
      <button type="button" aria-label="Close" onClick={() => setShow(false)}>×</button>
    </div>
  );
}
