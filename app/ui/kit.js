// Inline SVG only: the deploy script ships text files, so no binary assets.
export function Mark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <rect x="9" y="8.5" width="9.5" height="4" fill="#ffd84a" />
      <rect x="1" y="12" width="24" height="2" fill="#eaf0fa" />
      <path d="M4 2.5H14L9 11.5Z" fill="#5b84ff" />
      <circle cx="18.5" cy="18.5" r="4" fill="#0a111d" stroke="#eaf0fa" strokeWidth="2" />
    </svg>
  );
}

const S = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

export const IconHome = () => (<svg {...S}><path d="M3 18h18" /><path d="M7 4h6l-3 6z" fill="currentColor" stroke="none" /><circle cx="16" cy="13" r="2.6" /><path d="M3 10h18" strokeWidth="1.2" opacity=".5" /></svg>);
export const IconGames = () => (<svg {...S}><circle cx="12" cy="12" r="9" /><path d="M12 3v18M3.6 9h16.8M3.6 15h16.8" strokeWidth="1.4" /></svg>);
export const IconWorld = () => (<svg {...S}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" strokeWidth="1.4" /></svg>);
export const IconRecord = () => (<svg {...S}><path d="M5 20V10M12 20V4M19 20v-7" strokeWidth="2.6" /></svg>);
export const IconPlay = () => (<svg {...S}><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="15.5" cy="11.2" r=".9" fill="currentColor" /><circle cx="17.6" cy="13.6" r=".9" fill="currentColor" /></svg>);
export const IconLive = () => (<svg {...S}><circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none" /><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10" /></svg>);
export const IconYou = () => (<svg {...S}><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" /></svg>);
export const IconLock = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);

// The probability ruler. Every forecast on the site is drawn on this one
// scale: a cobalt marker for TipLab's AI, a ring for the market or the crowd,
// and a highlighter band for the gap between them. Values are 0..1.
const pct = (v) => Math.max(0, Math.min(100, Math.round(Number(v) * 1000) / 10));

export function Ruler({ ai, market, small, dark, scale = true, marketWord = "market" }) {
  const hasAi = ai != null && !Number.isNaN(Number(ai));
  const hasMk = market != null && !Number.isNaN(Number(market));
  if (!hasAi && !hasMk) return null;
  const a = hasAi ? pct(ai) : null;
  const m = hasMk ? pct(market) : null;
  const label = [
    hasAi ? `TipLab AI ${Math.round(a)} percent` : null,
    hasMk ? `${marketWord} ${Math.round(m)} percent` : null,
  ].filter(Boolean).join(", ");
  return (
    <div className={"ruler" + (small ? " sm" : "") + (dark ? " on-dark" : "")} role="img" aria-label={label}>
      <div className="ruler-track">
        {hasAi && hasMk && Math.abs(a - m) >= 0.5 && (
          <span className="ruler-gap" style={{ left: `${Math.min(a, m)}%`, width: `${Math.abs(a - m)}%` }} />
        )}
        {hasMk && <span className="ruler-mk" style={{ left: `${m}%` }} />}
        {hasAi && <span className="ruler-ai" style={{ left: `${a}%` }} />}
      </div>
      {scale && !small && (
        <div className="ruler-scale" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
      )}
    </div>
  );
}

export function Legend({ marketWord = "Market" }) {
  return (
    <p className="legend">
      <span><i className="k-ai" />TipLab AI</span>
      <span><i className="k-mk" />{marketWord}</span>
      <span><i className="k-gap" />the gap between them</span>
    </p>
  );
}
