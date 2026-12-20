// Team colours for cards and buttons, from data/team_colors.json
// (engine/teamcolors.py, ESPN's public team lists). Server-only.
//
// ESPN gives a primary and an alternate colour. On a dark card we want one
// that is neither near-black nor near-white, then a lighter version of it for
// text so it stays readable. Teams with no usable colour get null and the card
// falls back to neutral greys.
import fs from "node:fs";
import path from "node:path";

let _colors = null;
function colors() {
  if (_colors) return _colors;
  try {
    _colors = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "team_colors.json"), "utf8"));
  } catch {
    _colors = {};
  }
  return _colors;
}

const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
function lum(c) {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const mix = (c, t, k) => c.map((v, i) => v + (t[i] - v) * k);

/** {fg, bg, solid, on} for one team's colour pair, or null. */
export function tint(pair) {
  if (!Array.isArray(pair)) return null;
  const usable = pair
    .filter((h) => typeof h === "string" && /^[0-9a-f]{6}$/i.test(h))
    .map(rgb)
    .filter((c) => {
      const L = lum(c);
      return L > 0.03 && L < 0.75;
    });
  if (!usable.length) return null;
  const base = usable[0];
  // text colour: lift towards white until it reads on a near-black card
  let fg = base;
  for (let k = 0.12; lum(fg) < 0.28 && k <= 0.9; k += 0.12) fg = mix(base, [255, 255, 255], k);
  const [r, g, b] = base.map(Math.round);
  return {
    fg: hex(fg),
    bg: `rgba(${r}, ${g}, ${b}, 0.2)`,
    solid: hex(base),
    on: lum(base) > 0.4 ? "#0e0f12" : "#ffffff",
  };
}

/** The colours of the home or away side of a game row (needs _path and the ESPN ids). */
export function teamColor(g, key) {
  if (!g || !g._path || (key !== "home" && key !== "away")) return null;
  const id = key === "home" ? g.homeId : g.awayId;
  if (!id) return null;
  return tint(colors()[`${g._path}:${id}`]);
}
