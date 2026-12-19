"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "./ui/pixels";

// "+ Track" works signed in or out. Signed out, the tap carries the pick into
// signup and back: /login?up=1&track=<id>&next=<pick page>, and the login page
// tracks it the moment the account exists.
export default function FollowButton({ gameId, following, stake, next }) {
  const [on, setOn] = useState(Boolean(following));
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function toggle(e) {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    const r = await fetch("/api/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameId, stake }),
    }).catch(() => null);
    setBusy(false);
    if (r && r.ok) {
      const d = await r.json();
      setOn(d.following);
      if (d.following) trackEvent("track_pick");
      router.refresh();
    } else if (r && r.status === 401) {
      const back = next || `/p/${encodeURIComponent(gameId)}`;
      router.push(`/login?up=1&track=${encodeURIComponent(gameId)}&next=${encodeURIComponent(back)}`);
    }
  }

  return (
    <button
      className={"follow" + (on ? " on" : "")}
      onClick={toggle}
      disabled={busy}
      title={on ? "Stop tracking this pick" : "Track this pick in your record"}
    >
      {busy ? "…" : on ? "✓ Tracking" : "+ Track"}
    </button>
  );
}
