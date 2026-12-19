import Link from "next/link";
import { LocalTime } from "./client";
import { CATEGORY_LABEL } from "../../lib/labels";

// The board's cards. A card shows the question, one number per outcome and
// the gap to the market. Everything else waits on the detail page.

export const pct = (v) => (v == null || Number.isNaN(Number(v)) ? "–" : `${Math.round(Number(v) * 100)}%`);

const IC = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const CAT_ICON = {
  politics: <svg {...IC}><path d="M3 10h18L12 4z" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></svg>,
  world: <svg {...IC}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>,
  economy: <svg {...IC}><path d="M3 19h18" /><path d="M5 15l4-4 3 3 6-7" /><path d="M14 7h4v4" /></svg>,
  crypto: <svg {...IC}><circle cx="12" cy="12" r="9" /><path d="M9.5 7.5v9M9.5 8h4a2 2 0 0 1 0 4h-4h4.5a2 2 0 0 1 0 4H9.5M11 6v2M11 16v2" /></svg>,
  tech: <svg {...IC}><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /></svg>,
  culture: <svg {...IC}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>,
  science: <svg {...IC}><circle cx="12" cy="12" r="1.6" /><ellipse cx="12" cy="12" rx="9.5" ry="4" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(120 12 12)" /></svg>,
};

export function CatIcon({ category }) {
  return <span className={`eico cat-${category}`}>{CAT_ICON[category] || CAT_ICON.world}</span>;
}

export function Crest({ logo, abbr, label }) {
  if (logo) return <img src={logo} alt="" width={22} height={22} loading="lazy" />;
  const txt = String(abbr || label || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase();
  return <span className="crest" aria-hidden="true">{txt}</span>;
}

// Half-circle gauge: the arc is TipLab AI, the white tick is the crowd.
export function Gauge({ ai, mk }) {
  const v = ai ?? mk;
  if (v == null) return null;
  const point = (x, r) => {
    const t = Math.PI - Math.max(0, Math.min(1, x)) * Math.PI;
    return [39 + r * Math.cos(t), 42 - r * Math.sin(t)];
  };
  const arc = "M7 42 A32 32 0 0 1 71 42";
  const [x1, y1] = mk != null && ai != null ? point(mk, 25) : [0, 0];
  const [x2, y2] = mk != null && ai != null ? point(mk, 39) : [0, 0];
  return (
    <div className="gauge" role="img" aria-label={`${ai != null ? `TipLab AI ${pct(ai)}` : ""}${ai != null && mk != null ? ", " : ""}${mk != null ? `crowd ${pct(mk)}` : ""}`}>
      <svg viewBox="0 0 78 52" aria-hidden="true">
        <path d={arc} className="g-bg" fill="none" strokeWidth="7" strokeLinecap="round" />
        <path d={arc} className="g-ai" fill="none" strokeWidth="7" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(0.5, Math.round(v * 100))} 100`} style={ai == null ? { stroke: "#d7deea" } : undefined} />
        {ai != null && mk != null && <line x1={x1} y1={y1} x2={x2} y2={y2} className="g-mk" strokeWidth="2.4" strokeLinecap="round" />}
        <text x="39" y="40" textAnchor="middle" className="g-pc">{pct(v)}</text>
        <text x="39" y="51" textAnchor="middle" className="g-lb">{ai != null ? "AI chance" : "crowd"}</text>
      </svg>
    </div>
  );
}

export function Edge({ gap }) {
  if (gap == null) return null;
  const pts = Math.round(gap * 100);
  if (pts === 0) return <span className="edge">AI = market</span>;
  return <span className={"edge" + (Math.abs(pts) >= 5 ? " big" : "")}>AI {pts > 0 ? "+" : "−"}{Math.abs(pts)}</span>;
}

function Rows({ rows, small }) {
  return (
    <div className={"orows" + (small ? " sm" : "")}>
      {rows.map((r) => (
        <div key={r.key ?? r.id} className={"orow" + (r.top ? " top" : "")}>
          <span className="fill" style={{ width: `${Math.round((r.ai ?? r.mk ?? 0) * 100)}%` }} />
          {r.logo !== undefined && <Crest logo={r.logo} abbr={r.abbr} label={r.label} />}
          <span className="nm">{r.label}</span>
          <span className="pc">{pct(r.ai ?? r.mk)}</span>
        </div>
      ))}
    </div>
  );
}

/** A sports or esports game: a published pick or TipLab AI's number on it. */
export function GameCard({ c }) {
  if (!c) return null;
  const badge = c.result === "correct" ? <span className="badge won">Won</span>
    : c.result === "wrong" ? <span className="badge lost">Lost</span>
      : c.result === "push" ? <span className="badge soft">Push</span>
        : c.state === "in" ? <span className="badge live">Live</span>
          : c.kind === "pick" ? <span className="badge">TipLab pick</span> : null;
  return (
    <Link className="card" href={c.href} prefetch={false}>
      <div className="card-meta">
        <span className="lg">{c.league}</span>
        <LocalTime iso={c.startsAt} mode="short" />
        {badge}
      </div>
      <Rows rows={c.rows} />
      <div className="card-foot">
        {c.result ? (
          <span>Final <b>{c.final}</b> · <b>{c.units > 0 ? "+" : ""}{Number(c.units).toFixed(2)}</b> units</span>
        ) : (
          <span>Market <b>{pct(c.mk)}</b>{c.noDraw ? " · draw not counted" : ""}</span>
        )}
        {!c.result && !c.blind && <Edge gap={c.gap} />}
      </div>
    </Link>
  );
}

/** A world-event question. */
export function EventCard({ c }) {
  const shown = c.binary ? [] : c.outcomes.slice(0, 3).map((o, i) => ({ ...o, key: o.id, top: i === 0, mk: o.crowd }));
  const more = c.binary ? 0 : c.outcomes.length - shown.length;
  return (
    <Link className="card" href={c.href} prefetch={false}>
      <div className="card-meta">
        <span className="lg">{CATEGORY_LABEL[c.category] || c.category}</span>
        <span className="when">Ends <LocalTime iso={c.endsAt} mode="date" /></span>
        {!c.locked && <span className="badge soft">AI soon</span>}
      </div>
      <div className="ehead">
        <CatIcon category={c.category} />
        <h3 className="eq">{c.title}</h3>
        {c.binary && <Gauge ai={c.ai} mk={c.mk} />}
      </div>
      {!c.binary && <Rows rows={shown} small />}
      {c.binary && (
        <div className="yn">
          <span className="y">Yes <b>{pct(c.ai ?? c.mk)}</b></span>
          <span className="n">No <b>{100 - Math.round((c.ai ?? c.mk) * 100)}%</b></span>
        </div>
      )}
      <div className="card-foot">
        <span>Crowd <b>{pct(c.mk)}</b>{more > 0 ? ` · ${more} more` : ""}</span>
        <Edge gap={c.gap} />
      </div>
    </Link>
  );
}

export function AnyCard({ c }) {
  if (!c) return null;
  return c.kind === "event" ? <EventCard c={c} /> : <GameCard c={c} />;
}
