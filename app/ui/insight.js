import Link from "next/link";
import { Crest, pct } from "./cards";
import { LocalTime } from "./client";
import Countdown from "./countdown";
import { tipFor, TipPrice } from "./tip";

// The pieces that make a TipLab call trustworthy at a glance: the reasons
// behind it and a check on the game's prices.

const CHECK = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const WARN = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17.5v.01" /></svg>;
const SHIELD = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>;

export function IntegrityBadge({ status }) {
  if (!status || status === "none") return null;
  return (
    <span className={"ig-badge " + status}>{SHIELD}{status === "clear" ? "Integrity check: clear" : "Integrity check: watch"}</span>
  );
}

export function Reasons({ insight, title = "Top reasons" }) {
  if (!insight?.reasons?.length) return null;
  return (
    <div className="why">
      <h3>{title}</h3>
      <ul>{insight.reasons.map((r) => <li key={r}>{CHECK}<span>{r}</span></li>)}</ul>
    </div>
  );
}

export function IntegrityPanel({ insight }) {
  const ig = insight?.integrity;
  if (!ig || ig.status === "none") return null;
  return (
    <section className={"panel ig " + ig.status}>
      <div className="ig-head"><h2>{SHIELD}Integrity check</h2><span className={"ig-state " + ig.status}>{ig.status === "clear" ? "Clear" : "Watch"}</span></div>
      <ul>
        {ig.checks.map((c) => <li key={c.text} className={c.ok ? "ok" : "no"}>{c.ok ? CHECK : WARN}<span>{c.text}</span></li>)}
      </ul>
      <p className="ig-note">TipLab watches every game&apos;s prices for the moves that usually come before a fixed or compromised result. A clear check lowers the risk; it can&apos;t rule it out.</p>
    </section>
  );
}

/** The free AI pick of the day: one card, one number, one reason. */
export function DailyPick({ daily }) {
  if (!daily) return null;
  const { card: c, insight } = daily;
  const top = c.rows.find((r) => r.pick) || c.rows.find((r) => r.top) || c.rows[0];
  const other = c.rows.find((r) => r !== top && r.key !== "draw");
  const headline = top.key === "draw" ? `Draw: ${c.title}` : `${top.short || top.label} to beat ${other?.short || other?.label}`;
  const reason = insight?.reasons?.[0];
  const clear = insight?.integrity?.status === "clear";
  return (
    <Link href={c.href} prefetch={false} className="daily k-daily">
      <div className="kd-top">
        <span className="kd-tag"><i />Free AI pick today</span>
        <span className="kd-lock"><Countdown iso={c.startsAt} /></span>
      </div>
      <div className="kd-main">
        <Crest logo={top.logo} abbr={top.abbr} label={top.label} color={top.color} size={40} />
        <div className="kd-say">
          <b>{headline}</b>
          <span>{c.league} · <LocalTime iso={c.startsAt} mode="short" /></span>
        </div>
        <div className="kd-pct"><b>{pct(top.ai)}</b><small>TipLab AI</small></div>
      </div>
      {(reason || clear) && (
        <div className="kd-why">
          {reason && <span>{CHECK}{reason}</span>}
          {clear && <span className="kd-ig">{SHIELD}Integrity check clear</span>}
        </div>
      )}
      <div className="kd-foot"><TipPrice t={tipFor(c)} /><span className="kd-cta">See all reasons</span></div>
    </Link>
  );
}
