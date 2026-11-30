// Shared bits for the 1200x630 share cards (template: app/opengraph-image.js).
// Server only. Remote logos are inlined with a short timeout so a slow CDN can
// never turn a share preview into a 500 — the card simply drops the logo.
export const OG_SIZE = { width: 1200, height: 630 };
export const C = { bg: "#060e1a", glow: "#16345c", ink: "#f5f7fb", accent: "#57e0af", muted: "#93a2b8", dim: "#64748b", bad: "#ff6b6b" };

export async function inlineImage(url, ms = 2500) {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    const r = await fetch(url, { signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const type = r.headers.get("content-type") || "image/png";
    if (!/^image\/(png|jpe?g|gif|webp)/.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 600_000) return null;
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export function frameStyle() {
  return {
    width: "100%", height: "100%", display: "flex", flexDirection: "column",
    justifyContent: "space-between", padding: 72, background: C.bg,
    backgroundImage: `radial-gradient(circle at 78% -10%, ${C.glow} 0, ${C.bg} 55%)`,
    color: C.ink, fontFamily: "sans-serif",
  };
}

export function clip(s, n) {
  const v = String(s || "");
  return v.length > n ? v.slice(0, n - 1) + "…" : v;
}
