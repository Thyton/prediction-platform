"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { fmtTime, SPORT_LABEL, byKickoff, GAME_DONE } from "../lib/labels";
import MatchSheet from "./match-sheet";

// Every tracked game, not a slice of it. Filters are client-side so switching
// sport or day never costs a round trip — the list is already in the payload.
const TOP = ["nba", "nfl", "nhl", "mlb", "ncaab", "ncaaf", "epl"];
const PAGE = 120;
const DONE = GAME_DONE;

function dayKey(iso) {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const that = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((that - today) / 864e5);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff < 0) return `Back ${-diff}d`;
  return `In ${diff}d`;
}

export default function GamesExplore({ games }) {
  const [sport, setSport] = useState("all");
  const [live, setLive] = useState(false);
  // which match sheet is open (one at a time — tap to expand, tap to close)
  const [openId, setOpenId] = useState(null);
  const [limit, setLimit] = useState(PAGE);
  // the collector snapshot doesn't carry scores; the scores API does. Merge it
  // in so in-play rows show real numbers instead of dashes (30s poll, shared
  // with the strip's endpoint).
  const [scores, setScores] = useState({});

  useEffect(() => {
    let alive = true;
    async function tick() {
      try {
        const r = await fetch("/api/scores", { cache: "no-store" });
        const j = await r.json();
        if (!alive || !Array.isArray(j.games)) return;
        const m = {};
        for (const g of j.games) m[g.id] = g;
        setScores(m);
      } catch { /* keep whatever we have */ }
    }
    tick();
    const t = setInterval(tick, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const sports = useMemo(() => {
    const counts = {};
    for (const g of games) counts[g.sport] = (counts[g.sport] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [games]);

  const rows = useMemo(() => {
    let out = games;
    if (sport !== "all") out = out.filter((g) => g.sport === sport);
    if (live) out = out.filter((g) => g.state === "in");
    return byKickoff(out);
  }, [games, sport, live]);
  const shown = useMemo(() => rows.slice(0, limit), [rows, limit]);

  const groups = useMemo(() => {
    const m = new Map();
    for (const g of shown) {
      const k = g.state === "in" ? "In play" : DONE.has(g.state) ? "Finished" : dayKey(g.startsAt);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(g);
    }
    return [...m.entries()];
  }, [shown]);

  return (
    <>
      <div className="filters">
        <button className={"chip" + (sport === "all" ? " on" : "")} onClick={() => { setSport("all"); setLimit(PAGE); }}>
          All <span>{games.length}</span>
        </button>
        {sports.map(([s, n]) => {
          // sports with a real league get a hub page; tennis/esports/ufc stay
          // as plain filters because there is no standings table behind them
          const hasHub = !["atp", "wta", "ufc", "esports"].includes(s);
          const cls = "chip" + (sport === s ? " on" : "");
          return hasHub ? (
            <Link key={s} href={`/sport/${s}`} className={cls}>
              {SPORT_LABEL[s] || s} <span>{n}</span>
            </Link>
          ) : (
            <button key={s} className={cls} onClick={() => { setSport(s); setLimit(PAGE); }}>
              {SPORT_LABEL[s] || s} <span>{n}</span>
            </button>
          );
        })}
      </div>
      <p className="muted-note" style={{ marginTop: 10 }}>
        <label className="inline-check">
          <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> In play only
        </label>
        <span style={{ marginLeft: 12 }}>Showing {shown.length} of {rows.length}</span>
      </p>

      {groups.length ? (
        groups.map(([label, list]) => (
          <div key={label}>
            <p className="daygroup">{label} <span>{list.length}</span></p>
            <div className="gamelists">
              {list.map((g) => {
                const h2h = g.markets?.h2h;
                const price = h2h ? Number(h2h.bestOdds) : g.price;
                const books = h2h ? String(h2h.bookCount) : g.books;
                const espnOnly = (h2h && h2h.source === "espn-fallback") || g.oddsSource === "espn-fallback";
                const liveGame = g.state === "in";
                const done = DONE.has(g.state);
                const sc = scores[g.id];
                const open = openId === g.id;
                return (
                  <div key={g.id} className={"gamecell" + (liveGame ? " live" : "") + (open ? " open" : "")}>
                    <div
                      className={"gamerow" + (liveGame ? " live" : "")}
                      role="button"
                      tabIndex={0}
                      onClick={() => setOpenId(open ? null : g.id)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(open ? null : g.id); } }}
                    >
                      <span className="leaguemark">{SPORT_LABEL[g.sport] || g.league}</span>
                      <span className="matchside">
                        <span className="teamline">
                          {g.awayLogo ? <img src={g.awayLogo} alt="" width={22} height={22} /> : <span className="teamdot" />}
                          <span className="teamname">{g.away}</span>
                        </span>
                        <span className="teamline">
                          {g.homeLogo ? <img src={g.homeLogo} alt="" width={22} height={22} /> : <span className="teamdot" />}
                          <span className="teamname">{g.home}</span>
                        </span>
                      </span>
                      <span className="matchstatus">
                        {liveGame || done ? (
                          <>
                            <b className="scoreline">{(sc ? sc.as_ : g.as_) ?? "–"} : {(sc ? sc.hs : g.hs) ?? "–"}</b>
                            <small className={"clock" + (liveGame ? " on" : "")}>{liveGame ? (sc?.clock || "LIVE") : "FT"}</small>
                          </>
                        ) : (
                          <>
                            <b className="kick">{fmtTime(g.startsAt)}</b>
                            {g.ai ? (
                              <small className="aihint" title="TipLab AI's favourite and its probability">AI {Math.round(g.ai.p * 100)}% {g.ai.who}</small>
                            ) : price ? (
                              <small className="oddshint">Price {price.toFixed(2)}{espnOnly ? ", one book" : ""}</small>
                            ) : null}
                          </>
                        )}
                      </span>
                    </div>
                    {open && <MatchSheet game={g} open={open} onToggle={() => setOpenId(null)} />}
                  </div>
                );
              })}
            </div>
          </div>
        ))
      ) : (
        <div className="empty">Nothing matches that filter right now.</div>
      )}
      {rows.length > shown.length && (
        <p style={{ marginTop: 18 }}>
          <button className="btn btn-ghost" onClick={() => setLimit((n) => n + PAGE * 2)}>
            Show more games ({rows.length - shown.length} left)
          </button>
        </p>
      )}
    </>
  );
}
