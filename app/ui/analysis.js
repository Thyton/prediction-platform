import Link from "next/link";
import { pct, Edge } from "./cards";

// TipLab AI's analysis of one forecast: its chance as a ring, how sure it is,
// how often that level has come true, and what went into the number.
// Safe in server and client components.

export function Ring({ value, size = 112, stroke = 10, color = "#8f9bff", label }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value ?? 0));
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${pct(value)}${label ? ` ${label}` : ""}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="ring-bg" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={color} strokeLinecap="round"
          strokeDasharray={`${(v * c).toFixed(1)} ${c.toFixed(1)}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="ring-in"><b>{pct(value)}</b>{label && <span>{label}</span>}</div>
    </div>
  );
}

export function ConfDots({ level }) {
  return (
    <span className={"conf-dots l" + level} aria-hidden="true"><i /><i /><i /></span>
  );
}

const ICON = {
  price: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></svg>,
  rating: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.6 5.4 5.9.9-4.3 4.1 1 5.9L12 16.6l-5.2 2.7 1-5.9L3.5 9.3l5.9-.9z" /></svg>,
  home: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></svg>,
  news: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9h10M7 13h10M7 17h6" /></svg>,
  lock: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
};

/**
 * props: label (the side TipLab AI favours), ai, mk, word ("market" | "crowd"),
 * conf ({level, word}), track ({label, n, hits, happened} | null),
 * inputs: [{icon, text}]
 */
// noTip: the game failed the tip rule, so this is a lean, never a pick.
export default function Analysis({ label, ai, mk, word = "market", vsLabel, conf, track, inputs = [], reasons = null, color, noTip = false }) {
  if (ai == null) return null;
  return (
    <section className="panel an">
      <div className="an-head">
        <span className="an-tag">TipLab AI analysis</span>
        {conf && !noTip && <span className="an-conf"><ConfDots level={conf.level} />{conf.word} confidence</span>}
        {noTip && <span className="an-conf an-notip">No tip</span>}
      </div>
      <div className="an-top">
        <Ring value={ai} color={color || "#8f9bff"} label="chance" />
        <div className="an-say">
          <span className="an-l">{noTip ? "TipLab AI leans to" : "TipLab AI pick"}</span>
          <b className="an-pick">{label}</b>
          {mk != null && (
            <span className="an-vs">{vsLabel || (word === "crowd" ? "Crowd" : "Market")} {pct(mk)} {noTip ? <span className="an-warn">{Math.abs(ai - mk) > 0.15 ? "Too far from the market to trust" : "Not sure enough to tip"}</span> : <Edge gap={ai - mk} word={word} />}</span>
          )}
        </div>
      </div>
      {track && (
        <div className="an-track">
          <div className="an-track-h">
            <span>When TipLab AI says {track.label}</span>
            <b>{track.hits} of {track.n} came true</b>
          </div>
          <div className="an-meter"><i style={{ width: `${Math.round(track.happened * 100)}%` }} /></div>
          <Link className="an-more" href="/record">See every graded forecast</Link>
        </div>
      )}
      {reasons?.length > 0 && (
        <div className="why an-why">
          <h3>Top reasons</h3>
          <ul>{reasons.map((r) => <li key={r}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg><span>{r}</span></li>)}</ul>
        </div>
      )}
      {!reasons?.length && inputs.length > 0 && (
        <ul className="an-in">
          {inputs.map((x) => <li key={x.text}>{ICON[x.icon] || ICON.rating}<span>{x.text}</span></li>)}
        </ul>
      )}
    </section>
  );
}

/** "Said vs happened": TipLab AI's calibration, one pair of bars per confidence level. */
export function Calibration({ rows }) {
  const shown = rows.filter((r) => r.n > 0);
  if (!shown.length) return null;
  return (
    <div className="calib" role="img" aria-label="How often TipLab AI's numbers came true, by level">
      {shown.map((r) => (
        <div className="cb" key={r.key}>
          <div className="cb-bars">
            <span className="cb-said" style={{ height: `${Math.round((r.said ?? 0) * 100)}%` }} title={`Said ${pct(r.said)}`} />
            <span className="cb-hap" style={{ height: `${Math.round((r.happened ?? 0) * 100)}%` }} title={`Happened ${pct(r.happened)}`} />
          </div>
          <span className="cb-l">{r.label}</span>
        </div>
      ))}
    </div>
  );
}
