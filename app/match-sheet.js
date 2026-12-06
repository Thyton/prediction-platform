"use client";
import { useEffect, useState } from "react";
import PickemButtons from "./pickem-buttons";

// The expandable match sheet. Tap a game row and it opens in place: score,
// status, team stat comparison and player leaders. One tap closes it again.
// Fetches on first open only; refreshes itself while open and the game is live.
function StatRows({ stats }) {
  if (!stats || stats.length < 2) return null;
  const [home, away] = stats;
  const names = home.stats.map((s) => s.name);
  const label = (n) => ({
    "fieldGoalsMade-fieldGoalsAttempted": "Field goals",
    "threePointFieldGoalsMade-threePointFieldGoalsAttempted": "Three pointers",
    "freeThrowsMade-freeThrowsAttempted": "Free throws",
  }[n] || n.replace(/-/g, " ").replace(/\b(\w)/g, (m) => m.toUpperCase()));
  return (
    <div className="sheet-stats">
      {names.map((n) => {
        const h = home.stats.find((x) => x.name === n);
        const a = away.stats.find((x) => x.name === n);
        return (
          <div key={n} className="sheet-statrow">
            <b>{h?.display}</b>
            <span>{label(n)}</span>
            <b>{a?.display}</b>
          </div>
        );
      })}
    </div>
  );
}

function Leaders({ leaders }) {
  if (!leaders?.length) return null;
  return (
    <div className="sheet-leaders">
      {leaders.map((block) => (
        <div key={block.team} className="sheet-leadercol">
          <p className="sheet-team">{block.team}</p>
          {block.stats.slice(0, 3).map((s) => (
            <div key={s.name} className="sheet-leader">
              <span className="sheet-statname">{s.name}</span>
              {s.top.map((a) => (
                <span key={a.name} className="sheet-player">
                  {a.headshot && <img src={a.headshot} alt="" width={18} height={18} />}
                  <b>{a.name}</b> <span>{a.value}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function MatchSheet({ game, open, onToggle }) {
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(false);
  const gid = game?.id;
  const live = game?.state === "in";
  // the sheet only exists for pre-game and live games; once finished the row
  // itself shows the score, and a pick call would be pointless
  const canPick = game && game.state !== "post" && !live;

  useEffect(() => {
    if (!open || !gid) return;
    let alive = true;
    async function tick() {
      try {
        setLoading(!d);
        const r = await fetch(`/api/game?id=${encodeURIComponent(gid)}`, { cache: "no-store" });
        if (!r.ok) throw new Error("no sheet");
        const j = await r.json();
        if (alive) setD(j);
      } catch {
        if (alive) setD(null);
      } finally {
        if (alive) setLoading(false);
      }
    }
    tick();
    // refresh while open and live
    const t = live ? setInterval(tick, 45000) : null;
    return () => { alive = false; if (t) clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, gid]);

  if (!game) return null;
  return (
    <>
      <button className={"sheet-toggle" + (open ? " on" : "")} onClick={onToggle} aria-expanded={open}>
        {open ? "× Hide" : "Details"}
      </button>
      {open && (
        <div className="sheet">
          {canPick && <PickemButtons gameId={gid} drawPossible={game?.drawPossible} />}
          {loading && !d && <p className="sheet-loading">Loading match details…</p>}
          {d && !d.error ? (
            <>
              <div className="sheet-score">
                <span className="sheet-side">
                  {d.away?.logo && <img src={d.away.logo} alt="" width={24} height={24} />}
                  {d.away?.name} <b>{d.away?.score}</b>
                </span>
                <span className="sheet-status">{d.status}</span>
                <span className="sheet-side">
                  {d.home?.logo && <img src={d.home.logo} alt="" width={24} height={24} />}
                  {d.home?.name} <b>{d.home?.score}</b>
                </span>
              </div>
              <StatRows stats={d.teamStats} />
              <Leaders leaders={d.leaders} />
            </>
          ) : (
            !loading && <p className="sheet-loading">Details unavailable for this one yet.</p>
          )}
        </div>
      )}
    </>
  );
}
