"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import ProbChart from "./chart";
import { Crest, Edge, pct, teamVars } from "./cards";
import { LocalTime } from "./client";

// The home page's lead: a swipeable row of featured games, each with its two
// teams in their colours and the market's chart against TipLab AI. Arrows and
// dots on desktop, a swipe on a phone (CSS scroll snap does the work).

function Slide({ f, i }) {
  const c = f.card;
  const top = c.rows.find((r) => r.key === f.topKey) || c.rows[0];
  const teams = c.rows.filter((r) => r.key !== "draw");
  return (
    <Link className="fx-card" href={c.href} prefetch={false} draggable={false}>
      <div className="fx-main">
        <div className="fx-meta">
          <span>{c.league}</span><span className="sep">·</span>
          {c.state === "in" ? <span className="live-txt">Live</span> : <LocalTime iso={c.startsAt} mode="short" />}
          {c.kind === "pick" && <span className="st pick">{c.free ? "Free pick" : "TipLab pick"}</span>}
        </div>
        <h2 className="fx-title">
          {teams.map((r, k) => (
            <span key={r.key}>{k > 0 && <span className="vs"> vs </span>}{r.label}</span>
          ))}
        </h2>
        <div className={"fx-btns n" + c.rows.length}>
          {c.rows.map((r) => (
            <span key={r.key} className={"hb" + (r.color ? " has" : "") + (r.key === f.topKey ? " lead" : "")} style={teamVars(r.color)}>
              {r.key === "draw" ? <span className="crest draw">=</span> : <Crest logo={r.logo} abbr={r.abbr} label={r.label} color={r.color} size={26} />}
              <span className="nm">{r.short}</span>
              <b>{pct(r.ai)}</b>
            </span>
          ))}
        </div>
        <div className="fx-stats">
          <div><b className="ai">{pct(top.ai)}</b><span>TipLab AI</span></div>
          <div><b>{pct(top.mk)}</b><span>Market</span></div>
          {c.gap != null && <div className="fx-edge"><Edge gap={c.gap} /><span>on {top.short}</span></div>}
        </div>
        {f.track && (
          <div className="fx-rec">
            <span>When TipLab AI says {f.track.label}: <b>{f.track.hits} of {f.track.n} came true</b></span>
            <span className="fx-meter"><i style={{ width: `${Math.round(f.track.happened * 100)}%` }} /></span>
          </div>
        )}
      </div>
      <div className={"fx-chart" + (f.series ? "" : " no-series")}>
        {f.series ? (
          <>
            <ProbChart series={f.series} ai={top.ai} height={260} color={top.color?.fg} gid={`hg${i}`} />
            <div className="chart-key">
              <span><i className="l-mk" style={top.color ? { borderColor: top.color.fg } : undefined} />Market, {top.short}</span>
              <span><i className="l-ai" />TipLab AI</span>
            </div>
          </>
        ) : (
          <div className="fx-cmp">
            {c.rows.map((r) => (
              <div className="hc-row" key={r.key}>
                <span className="hc-l">{r.key === "draw" ? "Draw" : r.label}</span>
                <div className="hc-line"><span className="hc-bar ai"><i style={{ width: `${Math.round((r.ai ?? 0) * 100)}%` }} /></span><b className="ai">{pct(r.ai)}</b></div>
                <div className="hc-line"><span className="hc-bar mk"><i style={{ width: `${Math.round((r.mk ?? 0) * 100)}%`, ...(r.color ? { background: r.color.fg } : {}) }} /></span><b>{pct(r.mk)}</b></div>
              </div>
            ))}
            <div className="chart-key"><span><i className="sw ai" />TipLab AI</span><span><i className="sw mk" />Market</span></div>
          </div>
        )}
      </div>
    </Link>
  );
}

export default function Hero({ items }) {
  const track = useRef(null);
  const [at, setAt] = useState(0);
  const n = items?.length || 0;

  const go = useCallback((i) => {
    const el = track.current;
    if (!el) return;
    const k = (i + n) % n;
    el.scrollTo({ left: k * el.clientWidth, behavior: "smooth" });
  }, [n]);

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const onScroll = () => setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  if (!n) return null;
  const prev = items[(at - 1 + n) % n]?.card;
  const next = items[(at + 1) % n]?.card;
  const name = (c) => c.rows.filter((r) => r.key !== "draw").map((r) => r.short).join(" vs ");
  return (
    <section className="fx" aria-roledescription="carousel" aria-label="Featured games">
      <div className="fx-track" ref={track}>
        {items.map((f, i) => (
          <div className="fx-slide" key={f.card.id} aria-roledescription="slide" aria-label={`${i + 1} of ${n}`}>
            <Slide f={f} i={i} />
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="fx-nav">
          <button type="button" className="hn-side" onClick={() => go(at - 1)} aria-label="Previous game">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
            <span>{prev && name(prev)}</span>
          </button>
          <div className="hn-dots">
            {items.map((f, i) => (
              <button type="button" key={f.card.id} className={i === at ? "on" : ""} onClick={() => go(i)} aria-label={`Show game ${i + 1}`} />
            ))}
          </div>
          <button type="button" className="hn-side right" onClick={() => go(at + 1)} aria-label="Next game">
            <span>{next && name(next)}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        </div>
      )}
    </section>
  );
}
