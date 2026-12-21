import Link from "next/link";
import { LocalTime } from "./client";
import { CATEGORY_LABEL } from "../../lib/labels";

// Market cards, built to read like Polymarket: teams with their colours and
// one number each, two big buttons, one line of meta. Everything else is on
// the detail page. Safe in server and client components (no server imports).

export const pct = (v) => (v == null || Number.isNaN(Number(v)) ? "–" : `${Math.round(Number(v) * 100)}%`);

export function money(v) {
  if (v == null) return null;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M`;
  if (v >= 1e3) return `$${Math.round(v / 1e3)}K`;
  return `$${Math.round(v)}`;
}

const IC = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const CAT_ICON = {
  politics: <svg {...IC}><path d="M3 10h18L12 4z" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></svg>,
  world: <svg {...IC}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>,
  economy: <svg {...IC}><path d="M3 19h18" /><path d="M5 15l4-4 3 3 6-7" /><path d="M14 7h4v4" /></svg>,
  crypto: <svg {...IC}><circle cx="12" cy="12" r="9" /><path d="M9.5 7.5v9M9.5 8h4a2 2 0 0 1 0 4h-4h4.5a2 2 0 0 1 0 4H9.5" /></svg>,
  tech: <svg {...IC}><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /></svg>,
  culture: <svg {...IC}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>,
  science: <svg {...IC}><circle cx="12" cy="12" r="1.6" /><ellipse cx="12" cy="12" rx="9.5" ry="4" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(60 12 12)" /></svg>,
};

export function LockIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function CatIcon({ category, big }) {
  return <span className={`mc-ico cat-${category}${big ? " big" : ""}`}>{CAT_ICON[category] || CAT_ICON.world}</span>;
}

/** A team's logo, or its abbreviation on a tile in the team's colour. */
export function Crest({ logo, abbr, label, color, size = 28 }) {
  if (logo) return <img className="crest-img" src={logo} alt="" width={size} height={size} loading="lazy" />;
  const txt = String(abbr || label || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase();
  const style = { width: size, height: size };
  if (color) Object.assign(style, { background: color.solid, color: color.on });
  return <span className="crest" style={style} aria-hidden="true">{txt}</span>;
}

/** Inline style that hands a team colour to a button. */
export const teamVars = (color) => (color ? { "--tb": color.bg, "--tf": color.fg } : undefined);

// Half-circle gauge like Polymarket's: the arc is TipLab AI, the tick is the crowd.
export function Gauge({ ai, mk, size = 58 }) {
  const v = ai ?? mk;
  if (v == null) return null;
  const pt = (x, r) => {
    const t = Math.PI - Math.max(0, Math.min(1, x)) * Math.PI;
    return [32 + r * Math.cos(t), 34 - r * Math.sin(t)];
  };
  const arc = "M6 34 A26 26 0 0 1 58 34";
  const tick = ai != null && mk != null;
  const [x1, y1] = tick ? pt(mk, 20) : [0, 0];
  const [x2, y2] = tick ? pt(mk, 31) : [0, 0];
  return (
    <div className="gauge" style={{ width: size }} role="img" aria-label={`TipLab AI ${pct(ai)}, crowd ${pct(mk)}`}>
      <svg viewBox="0 0 64 44" aria-hidden="true">
        <path d={arc} className="g-bg" fill="none" strokeWidth="5" strokeLinecap="round" />
        <path d={arc} className={v >= 0.5 ? "g-hi" : "g-lo"} fill="none" strokeWidth="5" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(0.5, Math.round(v * 100))} 100`} />
        {tick && <line x1={x1} y1={y1} x2={x2} y2={y2} className="g-mk" strokeWidth="2" strokeLinecap="round" />}
        <text x="32" y="33" textAnchor="middle" className="g-pc">{pct(v)}</text>
      </svg>
      <span className="g-lb">chance</span>
    </div>
  );
}

export function Edge({ gap, word = "market" }) {
  if (gap == null) return null;
  const pts = Math.round(gap * 100);
  if (Math.abs(pts) < 1) return <span className="edge" title={`TipLab AI agrees with the ${word}`}>AI = {word}</span>;
  return (
    <span className={"edge" + (Math.abs(pts) >= 5 ? " big" : "")} title={`TipLab AI is ${Math.abs(pts)} points ${pts > 0 ? "above" : "below"} the ${word}`}>
      AI {pts > 0 ? "+" : "−"}{Math.abs(pts)}
    </span>
  );
}

function Status({ c }) {
  if (c.result === "correct") return <span className="st won">Won</span>;
  if (c.result === "wrong") return <span className="st lost">Lost</span>;
  if (c.result === "push") return <span className="st">Push</span>;
  if (c.locked) return <span className="st pro"><LockIcon size={11} />Pro</span>;
  if (c.kind === "pick" && c.free) return <span className="st pick">Free pick</span>;
  if (c.kind === "pick") return <span className="st pick">TipLab pick</span>;
  return null;
}

/** A sports or esports game: a published pick or TipLab AI's number on it. */
// a market move since the AI locked, exchange style: ▲4 / ▼3
export function Move({ v }) {
  if (v == null || v === 0) return null;
  return <span className={"mv " + (v > 0 ? "up" : "dn")}>{v > 0 ? "▲" : "▼"}{Math.abs(v)}</span>;
}

// "AI +6 vs market": how far TipLab's number sits from the exchange price
function KEdge({ gap }) {
  if (gap == null) return null;
  const pts = Math.round(gap * 100);
  if (Math.abs(pts) < 2) return <span className="k-edge">Agrees with market</span>;
  return <span className={"k-edge" + (pts > 0 ? " up" : "")}>AI {pts > 0 ? "+" : "−"}{Math.abs(pts)} vs market</span>;
}

// Kalshi-style game card: matchup title, one row per side with the
// exchange price in grey and TipLab AI's chance in the pill on the right.
export function GameCard({ c }) {
  if (!c) return null;
  const live = c.state === "in";
  const priced = c.rows.some((r) => r.px != null);
  const sides = c.rows.filter((r) => r.key !== "draw");
  const title = sides.length === 2 ? `${sides[0].short || sides[0].label} vs ${sides[1].short || sides[1].label}` : c.title;
  const venue = c.rows.find((r) => r.venue)?.venue;
  return (
    <Link className={"mc gc k" + (c.locked ? " is-locked" : "")} href={c.href} prefetch={false}>
      <div className="k-head">
        <div className="k-t">
          <h3>{title}</h3>
          <span className="gc-meta">
            {live && <span className="live-dot" aria-label="Live" />}
            {live ? <span className="live-txt">Live</span> : <LocalTime iso={c.startsAt} mode="short" />}
            <span className="sep">·</span><span>{c.league}</span>
          </span>
        </div>
        <Status c={c} />
      </div>
      <div className="k-rows">
        {c.rows.map((r) => (
          <div key={r.key} className={"k-row" + (r.top ? " lead" : "")}>
            {r.key === "draw" ? <span className="crest draw" aria-hidden="true">=</span> : <Crest logo={r.logo} abbr={r.abbr} label={r.label} color={r.color} size={24} />}
            <span className="nm" title={r.label}>{r.short || r.label}</span>
            {!c.locked && r.px != null ? (
              <span className="k-px" title={`${venue} price`}>{Math.round(r.px * 100)}¢<Move v={r.mv} /></span>
            ) : <span />}
            {c.locked ? (
              <span className="k-pill lock"><LockIcon size={13} /></span>
            ) : (
              <span className={"k-pill" + (r.pick || (r.top && c.kind !== "pick") ? " on" : "")} title="TipLab AI chance">{pct(r.ai ?? r.mk)}</span>
            )}
          </div>
        ))}
      </div>
      <div className="k-foot">
        <span>{c.locked ? "Pro pick · unlock to see it" : priced ? `TipLab AI · ${venue} price` : "TipLab AI chance"}</span>
        {!c.locked && c.kind !== "pick" && !c.blind && <KEdge gap={c.gap} />}
      </div>
    </Link>
  );
}

/** A world-event question. */
export function EventCard({ c }) {
  const shown = c.binary ? [] : c.outcomes.slice(0, 2);
  const vol = money(c.volume);
  return (
    <Link className="mc ec" href={c.href} prefetch={false}>
      <div className="mc-head">
        <CatIcon category={c.category} />
        <h3 className="mc-q">{c.title}</h3>
        {c.binary && <Gauge ai={c.ai} mk={c.mk} />}
      </div>
      {c.binary ? (
        <div className="mc-yn">
          <span className="yes">Yes</span>
          <span className="no">No</span>
        </div>
      ) : (
        <div className="mc-list">
          {shown.map((o) => (
            <div key={o.id} className="mc-line">
              <span className="nm">{o.label}</span>
              <b>{pct(o.ai ?? o.crowd)}</b>
              <span className="y">Yes</span>
              <span className="n">No</span>
            </div>
          ))}
        </div>
      )}
      <div className="mc-foot">
        <span className="gc-meta">{vol && <><span>{vol} Vol.</span><span className="sep">·</span></>}<span>{CATEGORY_LABEL[c.category] || c.category}</span></span>
        {c.locked ? <Edge gap={c.gap} word="crowd" /> : null}
      </div>
    </Link>
  );
}

export function AnyCard({ c }) {
  if (!c) return null;
  if (c.kind === "pro") return <ProCard />;
  return c.kind === "event" ? <EventCard c={c} /> : <GameCard c={c} />;
}

/** The upgrade card that sits in the grid among the forecasts. */
export function ProCard() {
  return (
    <Link className="mc procard" href="/pricing" prefetch={false}>
      <div className="pro-tag"><LockIcon size={12} /> TipLab Pro</div>
      <h3>Get every pick before kickoff</h3>
      <p>Free members get one pick a day. Pro gets all of them the moment they lock.</p>
      <span className="pro-cta">Get Pro · $9 a month</span>
    </Link>
  );
}
