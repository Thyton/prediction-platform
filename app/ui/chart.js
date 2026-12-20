// The probability chart, Kalshi style: the market's chance over time as a
// line in the team's colour with a soft fill under it, TipLab AI's locked
// number as a dashed line with its own label, gridlines and axis on the right.
// Pure SVG; safe in server and client components. `gid` keeps the gradient id
// unique when several charts share a page.

export default function ProbChart({ series, ai, height = 220, width = 520, color, gid = "pc" }) {
  if (!series || series.length < 2) return null;
  const W = width, H = height, padR = 52, padT = 14, padB = 24;
  const line = color || "#f4f5f7";
  const vals = series.map((s) => s.p).concat(ai != null ? [ai] : []);
  let lo = Math.max(0, Math.floor((Math.min(...vals) - 0.06) * 20) / 20);
  let hi = Math.min(1, Math.ceil((Math.max(...vals) + 0.06) * 20) / 20);
  if (hi - lo < 0.2) { const mid = (hi + lo) / 2; lo = Math.max(0, mid - 0.1); hi = Math.min(1, mid + 0.1); }
  const t0 = new Date(series[0].t).getTime();
  const t1 = Math.max(new Date(series[series.length - 1].t).getTime(), t0 + 3600e3);
  const xr = W - padR - 6;
  const x = (t) => ((new Date(t).getTime() - t0) / (t1 - t0)) * xr;
  const y = (p) => padT + (1 - (p - lo) / (hi - lo)) * (H - padT - padB);
  // a step line: the price held until the next snapshot
  let d = `M0 ${y(series[0].p).toFixed(1)}`;
  for (let i = 1; i < series.length; i++) d += ` H${x(series[i].t).toFixed(1)} V${y(series[i].p).toFixed(1)}`;
  d += ` H${xr.toFixed(1)}`;
  const area = `${d} V${H - padB} H0 Z`;
  const ticks = [];
  const step = hi - lo > 0.45 ? 0.2 : 0.1;
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  const last = series[series.length - 1];
  const fmt = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const aiY = ai != null ? y(ai) : null;
  const mkY = y(last.p);
  // keep the two end labels from sitting on top of each other
  const clash = aiY != null && Math.abs(aiY - mkY) < 16;
  const aiLabelY = clash ? (aiY < mkY ? mkY - 17 : mkY + 17) : aiY;
  return (
    <svg className="pchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Market chance over time, with TipLab AI's locked number">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={line} stopOpacity="0.22" />
          <stop offset="1" stopColor={line} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1="0" x2={xr} y1={y(v)} y2={y(v)} className="pc-grid" />
          <text x={W - 4} y={y(v) + 4} className="pc-ax" textAnchor="end">{Math.round(v * 100)}%</text>
        </g>
      ))}
      <path d={area} fill={`url(#${gid})`} />
      {aiY != null && <line x1="0" x2={xr} y1={aiY} y2={aiY} className="pc-ai" />}
      <path d={d} fill="none" stroke={line} strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx={xr} cy={mkY} r="5" fill={line} className="pc-dot" />
      {aiY != null && (
        <g>
          <rect x={xr - 66} y={aiLabelY - 10} width="58" height="20" rx="6" className="pc-tag" />
          <text x={xr - 37} y={aiLabelY + 4} textAnchor="middle" className="pc-tag-t">AI {Math.round(ai * 100)}%</text>
        </g>
      )}
      <text x="0" y={H - 6} className="pc-ax">{fmt(series[0].t)}</text>
      <text x={xr} y={H - 6} className="pc-ax" textAnchor="end">Now</text>
    </svg>
  );
}
