// A small probability chart in the Kalshi style: the market's chance over
// time as a line, TipLab AI's locked number as a dashed line, gridlines on the
// right. Pure SVG, renders on the server.

export default function ProbChart({ series, ai, height = 190 }) {
  if (!series || series.length < 2) return null;
  const W = 460, H = height, padR = 44, padT = 10, padB = 22;
  const vals = series.map((s) => s.p).concat(ai != null ? [ai] : []);
  let lo = Math.max(0, Math.floor((Math.min(...vals) - 0.06) * 20) / 20);
  let hi = Math.min(1, Math.ceil((Math.max(...vals) + 0.06) * 20) / 20);
  if (hi - lo < 0.2) { const mid = (hi + lo) / 2; lo = Math.max(0, mid - 0.1); hi = Math.min(1, mid + 0.1); }
  const t0 = new Date(series[0].t).getTime();
  const t1 = Math.max(new Date(series[series.length - 1].t).getTime(), t0 + 3600e3);
  const x = (t) => ((new Date(t).getTime() - t0) / (t1 - t0)) * (W - padR);
  const y = (p) => padT + (1 - (p - lo) / (hi - lo)) * (H - padT - padB);
  // a step line: the price held until the next snapshot
  let d = `M${x(series[0].t).toFixed(1)} ${y(series[0].p).toFixed(1)}`;
  for (let i = 1; i < series.length; i++) {
    d += ` H${x(series[i].t).toFixed(1)} V${y(series[i].p).toFixed(1)}`;
  }
  d += ` H${(W - padR).toFixed(1)}`;
  const ticks = [];
  for (let v = Math.ceil(lo * 10) / 10; v <= hi + 1e-9; v += 0.1) ticks.push(Math.round(v * 100) / 100);
  const last = series[series.length - 1];
  const fmt = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <svg className="pchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Market chance over time, with TipLab AI's locked number">
      {ticks.map((v) => (
        <g key={v}>
          <line x1="0" x2={W - padR} y1={y(v)} y2={y(v)} className="pc-grid" />
          <text x={W - padR + 8} y={y(v) + 4} className="pc-ax">{Math.round(v * 100)}%</text>
        </g>
      ))}
      {ai != null && <line x1="0" x2={W - padR} y1={y(ai)} y2={y(ai)} className="pc-ai" />}
      <path d={d} className="pc-mk" fill="none" />
      <circle cx={W - padR} cy={y(last.p)} r="4" className="pc-dot" />
      <text x="0" y={H - 4} className="pc-ax">{fmt(series[0].t)}</text>
      <text x={W - padR} y={H - 4} className="pc-ax" textAnchor="end">now</text>
    </svg>
  );
}
