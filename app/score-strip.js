"use client";
import { useEffect, useState } from "react";
import { SPORT_LABEL } from "../lib/labels";

// The live scores strip. Scores used to be visible only inside open pick
// cards — with an empty board the site showed no live sport at all. This strip
// shows every in-play and just-finished game we track, picks or no picks, and
// refreshes itself. Never leaves the site for a score.
const REFRESH = 30000;

// Show the crest when we have one, the abbreviation when we don't — the
// app-style read is logo-first, name-second.
function TeamMark({ logo, abbr, name }) {
  return (
    <span className="tile-team">
      {logo
        ? <img src={logo} alt="" width={20} height={20} />
        : <span className="tile-abbr">{abbr || name.slice(0, 3).toUpperCase()}</span>}
      <span className="tile-name">{abbr && logo ? name : name}</span>
    </span>
  );
}

export default function ScoreStrip({ initial = [] }) {
  const [games, setGames] = useState(
    // seed tiles say WHICH games are live; scores arrive on the first poll
    // (the endpoint answers in well under a second and is server-cached)
    () => (initial || []).map((g) => ({
      id: g.id,
      sport: g.sport,
      league: g.league,
      home: g.home,
      away: g.away,
      homeAbbr: g.homeAbbr || "",
      awayAbbr: g.awayAbbr || "",
      homeLogo: g.homeLogo || "",
      awayLogo: g.awayLogo || "",
      hs: g.hs,
      as_: g.as_,
      state: g.state,
      clock: "",
      detail: g.state === "in" ? "Live" : "Full time",
      startsAt: g.startsAt,
    }))
  );
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    async function tick() {
      try {
        const r = await fetch("/api/scores", { cache: "no-store" });
        const j = await r.json();
        if (alive && Array.isArray(j.games)) setGames(j.games);
      } catch {
        /* keep the last good board */
      }
    }
    tick();
    const t = setInterval(tick, REFRESH);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (!games.length) return null; // nothing live and nothing just finished: stay quiet

  const live = games.filter((g) => g.state === "in");
  const done = games.filter((g) => g.state === "post");
  const shown = showAll ? games : [...live, ...done].slice(0, 10);
  const rest = games.length - shown.length;

  return (
    <div className="scorestrip">
      {shown.map((g) => (
        <article key={g.id} className={"scoretile" + (g.state === "in" ? " live" : "")}>
          <div className="scoretile-top">
            <span className="league">{SPORT_LABEL[g.sport] || g.league}</span>
            {g.state === "in" ? (
              <span className="live-pulse" title="in play" />
            ) : (
              <span className="scoretile-ft">FT</span>
            )}
          </div>
          <div className="scoretile-row">
            <TeamMark logo={g.awayLogo} abbr={g.awayAbbr} name={g.away} />
            <b>{g.as_ ?? "–"}</b>
          </div>
          <div className="scoretile-row">
            <TeamMark logo={g.homeLogo} abbr={g.homeAbbr} name={g.home} />
            <b>{g.hs ?? "–"}</b>
          </div>
          <div className="scoretile-clock">
            {g.state === "in" ? (g.clock || g.detail || "Live") : g.detail || "Full time"}
          </div>
        </article>
      ))}
      {rest > 0 && (
        <button className="scoretile more" onClick={() => setShowAll(true)}>
          +{rest} more
        </button>
      )}
    </div>
  );
}
