"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Crest, pct } from "./cards";

// Live scores with what TipLab AI said before kickoff, refreshed every 30
// seconds. mode "page" is the full Live tab, "rail" the strip on For you.

function useScores(initial) {
  const [games, setGames] = useState(initial || []);
  const [loaded, setLoaded] = useState(Boolean(initial?.length));
  useEffect(() => {
    let live = true;
    const pull = () => fetch("/api/scores", { cache: "no-store" }).then((r) => r.json())
      .then((d) => { if (live) { setGames(d.games || []); setLoaded(true); } }).catch(() => live && setLoaded(true));
    pull();
    const t = setInterval(pull, 30e3);
    return () => { live = false; clearInterval(t); };
  }, []);
  return [games, loaded];
}

// how the AI's side is doing: winning, losing or level (live), right or wrong (final)
function verdict(g, c) {
  if (!c?.side) return null;
  const diff = c.side === "home" ? g.hs - g.as_ : c.side === "away" ? g.as_ - g.hs : -Math.abs(g.hs - g.as_);
  if (g.state === "post") {
    const right = c.side === "draw" ? g.hs === g.as_ : diff > 0;
    return right ? { k: "ok", t: "AI called it" } : { k: "no", t: "AI missed" };
  }
  if (c.side === "draw") return g.hs === g.as_ ? { k: "ok", t: "Level, as called" } : { k: "no", t: "Not level" };
  return diff > 0 ? { k: "ok", t: "AI side winning" } : diff < 0 ? { k: "no", t: "AI side losing" } : { k: "eq", t: "Level" };
}

function Score({ g, c, compact }) {
  const v = verdict(g, c);
  const lead = g.hs === g.as_ ? null : g.hs > g.as_ ? "home" : "away";
  const body = (
    <>
      <div className="ls-top">
        <span className="ls-lg">{c?.league || g.league}</span>
        {g.state === "in" ? <span className="ls-clk"><i />{g.detail || g.clock || "Live"}</span> : <span className="ls-fin">Final</span>}
      </div>
      {[["away", g.away, g.awayLogo, g.awayAbbr, g.as_], ["home", g.home, g.homeLogo, g.homeAbbr, g.hs]].map(([k, nm, logo, ab, sc]) => (
        <div key={k} className={"ls-row" + (lead === k ? " lead" : "")}>
          <Crest logo={logo} abbr={ab} label={nm} size={compact ? 22 : 26} />
          <span className="nm">{nm}</span>
          {c?.side === k && <span className="ls-tag">AI</span>}
          <b>{sc}</b>
        </div>
      ))}
      {c && (
        <div className="ls-ai">
          {c.locked ? <span className="ls-lock">Pick locked · Pro</span>
            : c.side ? <span>AI {c.side === "draw" ? "Draw" : c.label} <b>{pct(c.ai)}</b>{c.pick && <em> · Pick</em>}</span>
              : <span>No AI call</span>}
          {v && !c.locked && <span className={"ls-v " + v.k}>{v.t}</span>}
        </div>
      )}
    </>
  );
  return c ? <Link className={"ls" + (compact ? " sm" : "")} href={c.href} prefetch={false}>{body}</Link> : <div className={"ls" + (compact ? " sm" : "")}>{body}</div>;
}

export default function LiveScores({ ctx = {}, mode = "page" }) {
  const [games, loaded] = useScores();
  const live = games.filter((g) => g.state === "in");
  // only games TipLab tracks, most important first: picks, then games with an AI call
  const rank = (g) => (ctx[g.id]?.pick ? 0 : ctx[g.id]?.side ? 1 : ctx[g.id] ? 2 : 3);
  live.sort((a, b) => rank(a) - rank(b));
  if (mode === "rail") {
    const list = live.filter((g) => ctx[g.id]).slice(0, 12);
    if (!list.length) return null;
    return (
      <section className="ls-rail">
        <div className="rail-head"><h2><i className="dot-live" />Live now</h2><Link href="/live">All {live.length} live</Link></div>
        <div className="ls-strip">{list.map((g) => <Score key={g.id} g={g} c={ctx[g.id]} compact />)}</div>
      </section>
    );
  }
  const finals = games.filter((g) => g.state === "post" && ctx[g.id]?.side)
    .sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt))).slice(0, 12);
  const called = finals.filter((g) => verdict(g, ctx[g.id])?.k === "ok").length;
  return (
    <>
      <section className="ls-sec">
        <div className="rail-head"><h2><i className="dot-live" />In play {loaded && <span className="cnt">{live.length}</span>}</h2><span className="ls-note">Scores refresh every 30s</span></div>
        {!loaded ? <div className="ls-grid">{[0, 1, 2].map((i) => <div key={i} className="ls skel" />)}</div>
          : live.length ? <div className="ls-grid">{live.map((g) => <Score key={g.id} g={g} c={ctx[g.id]} />)}</div>
            : <p className="rc-empty">Nothing in play right now. The next games are below.</p>}
      </section>
      {finals.length > 0 && (
        <section className="ls-sec">
          <div className="rail-head"><h2>Just finished</h2><span className="ls-note">AI called {called} of {finals.length}</span></div>
          <div className="ls-grid">{finals.map((g) => <Score key={g.id} g={g} c={ctx[g.id]} />)}</div>
        </section>
      )}
    </>
  );
}
