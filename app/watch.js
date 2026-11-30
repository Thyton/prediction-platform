"use client";
import { useEffect, useState } from "react";

// Kickoff in the reader's own clock, with the zone named so it can't be misread.
function kickoff(start) {
  const d = new Date(start || "");
  if (Number.isNaN(d.getTime())) return "";
  const t = d.toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
  return t;
}

// Never "unknown": before kickoff say when it starts; after kickoff with no
// feed, say so plainly and when to look again.
function waiting(start) {
  const k = kickoff(start);
  const future = k && new Date(start).getTime() > Date.now();
  if (future) return `Starts ${k} — check back at kickoff.`;
  if (k) return "Score feed not in yet — check back in a few minutes.";
  return "Score feed not in yet — check back at kickoff.";
}

// In-card live score. Opens in place and polls while open, so watching a game
// never means leaving TipLab.
export default function Watch({ gameId, start, home, away }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    async function tick() {
      try {
        const r = await fetch(`/api/score?id=${encodeURIComponent(gameId)}&start=${encodeURIComponent(start || "")}`, { cache: "no-store" });
        const j = await r.json();
        if (alive) setD(j);
      } catch {
        if (alive) setD({ state: "unknown" });
      }
    }
    tick();
    const t = setInterval(tick, 20000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [open, gameId, start]);

  const live = d?.state === "in";
  const finished = d?.state === "post";

  return (
    <span className="watcher">
      <button className={"watch" + (live ? " on" : "")} onClick={() => setOpen((v) => !v)}>
        {open ? "× Score" : live ? "● LIVE" : "▶ Score"}
      </button>
      {open && (
        <div className="scorepad">
          {d ? (
            <>
              <div className="scoreline">
                <span>{away}</span>
                {/* away score sits beside the away name, home beside home */}
                <b>{d.state === "in" || d.state === "post" ? `${d.as_ ?? "–"} : ${d.hs ?? "–"}` : "– : –"}</b>
                <span>{home}</span>
              </div>
              <p className="scorenode">
                {finished
                  ? "Full time — see the result below."
                  : live
                    ? `${d.clock || ""}${d.period ? ` · ${d.period === 1 ? "1st" : d.period === 2 ? "2nd" : d.period === 3 ? "3rd" : d.period + "th"}` : ""}`
                    : waiting(start)}
              </p>
              {live && (
                <div className="bar"><div style={{ width: `${Math.round((d.progress || 0) * 100)}%` }} /></div>
              )}
            </>
          ) : (
            <p className="scorenode">Loading score…</p>
          )}
        </div>
      )}
    </span>
  );
}
