// AI parlays: two or three of the AI's most confident calls on games that
// start soon, priced on an exchange. Server-only.
//   AI chance  = product of the AI's chances (assumes the games are independent)
//   market     = product of the exchange prices; it pays about 1 / market
import { gameCards } from "./board";
import { noTipReason } from "./tiprule";

const HOURS = 48;

// the side TipLab AI favours, if it is a team (never a draw) and priced
function lead(c) {
  const r = [...c.rows].filter((x) => x.ai != null).sort((a, b) => b.ai - a.ai)[0];
  if (!r || r.key === "draw" || r.px == null) return null;
  return r;
}

/** Games where the AI is most sure, priced on an exchange, starting soon. */
export function confidentCalls(limit = 6, now = Date.now()) {
  return gameCards({ now })
    .filter((c) => {
      const t = new Date(c.startsAt).getTime();
      const r = lead(c);
      return r && !noTipReason(r.ai, r.mk ?? r.px) && t > now + 15 * 60e3 && t < now + HOURS * 3600e3;
    })
    .sort((a, b) => lead(b).ai - lead(a).ai)
    .slice(0, limit);
}

function build(name, blurb, cards) {
  if (cards.length < 2) return null;
  const legs = cards.map((c) => {
    const r = lead(c);
    const other = c.rows.find((x) => x !== r && x.key !== "draw");
    return {
      id: c.id, href: c.href, league: c.league, startsAt: c.startsAt,
      team: r.short || r.label, vs: other ? other.short || other.label : "",
      logo: r.logo, abbr: r.abbr, color: r.color, ai: r.ai, px: r.px, venue: r.venue,
    };
  });
  const ai = legs.reduce((p, l) => p * l.ai, 1);
  const mk = legs.reduce((p, l) => p * l.px, 1);
  return { name, blurb, legs, ai, mk, pays: mk > 0 ? 1 / mk : null, edge: ai - mk };
}

export function aiParlays(now = Date.now()) {
  const calls = confidentCalls(12, now);
  const value = calls.filter((c) => lead(c).ai - lead(c).px >= 0.03);
  const out = [
    build("Safest double", "The AI's two most confident calls", calls.slice(0, 2)),
    build("Safest treble", "The AI's three most confident calls", calls.slice(0, 3)),
    build("Value treble", "Confident calls the market prices too low", value.slice(0, 3)),
  ].filter(Boolean);
  // never show the same set of legs twice
  const seen = new Set();
  return out.filter((p) => {
    const k = p.legs.map((l) => l.id).sort().join("|");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
