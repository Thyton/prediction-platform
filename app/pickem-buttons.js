"use client";
import { useEffect, useState } from "react";

// Pick'em buttons inside the match sheet: your call, one tap, free. Changeable
// until kickoff. The server enforces the cutoff; this just renders state.
export default function PickemButtons({ gameId, drawPossible }) {
  const [mine, setMine] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [crowd, setCrowd] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/pickem/mine", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!alive) return;
        const hit = (j.picks || []).find((p) => p.gameId === gameId && !p.settled);
        setMine(hit ? hit.side : null);
      })
      .catch(() => {});
    // the crowd's split — the "58% of members picked home" social proof line
    fetch(`/api/pickem/consensus?ids=${encodeURIComponent(gameId)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (alive && j.consensus && j.consensus[gameId]) setCrowd(j.consensus[gameId]);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [gameId]);

  async function pick(side) {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameId, side }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "failed");
      setMine(side);
    } catch (e) {
      setErr(e.message === "Sign in first." ? "Sign in to lock your call." : e.message);
    } finally {
      setBusy(false);
    }
  }

  const opts = [
    ["away", "Away"],
    ...(drawPossible ? [["draw", "Draw"]] : []),
    ["home", "Home"],
  ];
  return (
    <div className="pickem">
      <p className="pickem-label">Your call — beat the desk:</p>
      <div className="pickem-row">
        {opts.map(([side, label]) => (
          <button
            key={side}
            className={"chip" + (mine === side ? " on" : "")}
            disabled={busy}
            onClick={() => pick(side)}
          >
            {label}
          </button>
        ))}
      </div>
      {err && <p className="pickem-err">{err}</p>}
      {crowd && crowd.total > 0 && (
        <p className="pickem-crowd">
          {crowd.total} member call{crowd.total > 1 ? "s" : ""} —{" "}
          {crowd.home ? `${Math.round((crowd.home / crowd.total) * 100)}% home` : ""}
          {crowd.away ? `${crowd.home ? ", " : ""}${Math.round((crowd.away / crowd.total) * 100)}% away` : ""}
          {crowd.draw ? `${crowd.home || crowd.away ? ", " : ""}${Math.round((crowd.draw / crowd.total) * 100)}% draw` : ""}
        </p>
      )}
      {mine && !err && <p className="pickem-ok">Locked. Good luck.</p>}
    </div>
  );
}
