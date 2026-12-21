// What TipLab AI recommends today, for the member area and the Picks tab, so
// a member always has calls to look at even on days with no released pick.
//   picks     - released TipLab picks (passed the pick rules, graded in public)
//   confident - games starting in the next 36 hours where the AI is 70%+ sure
//   edges     - games where the AI and the market disagree the most
// Server-only. Free members see the first two of each list; Pro sees all.
import { TIP_MAX_SPLIT } from "./tiprule";
import { pickCards, gameCards } from "./board";
import { venuesFor, allVenues } from "./venues";
import { proofStats, trackFor } from "./proof";
import { isPro } from "./access";

const FREE_ROWS = 2;

function row(c, venues, proof, locked) {
  const top = c.rows.find((r) => r.top) || c.rows[0];
  return {
    id: c.id, href: c.href, league: c.league, startsAt: c.startsAt, state: c.state,
    label: top.label, short: top.short, logo: top.logo, abbr: top.abbr, color: top.color,
    ai: top.ai, mk: top.mk, gap: c.gap, match: c.title,
    venues: venuesFor(c.id, venues).map((v) => ({ key: v.key, name: v.name, url: v.url, price: v.p?.[top.key] ?? null })),
    track: trackFor(top.ai, proof),
    locked,
  };
}

// a locked row keeps the game but not the side or the numbers
const hide = (r) => ({ ...r, label: null, short: null, ai: null, mk: null, gap: null, venues: [], track: null, logo: null, color: null });

export function aiRecs(user, now = Date.now()) {
  const pro = isPro(user);
  const venues = allVenues();
  const proof = proofStats();
  const soon = (c) => {
    const t = new Date(c.startsAt).getTime();
    return t > now && t < now + 36 * 3600e3;
  };
  const picks = pickCards(user, now)
    .filter((c) => !c.result && new Date(c.startsAt).getTime() > now - 3 * 3600e3)
    .map((c) => (c.locked ? hide(row(c, venues, proof, true)) : row(c, venues, proof, false)));
  const pickIds = new Set(picks.map((p) => p.id));
  const games = gameCards({ now }).filter((c) => soon(c) && !c.blind && !pickIds.has(c.id) && c.ai != null);
  const topAi = (c) => (c.rows.find((r) => r.top) || c.rows[0]).ai ?? 0;
  const confident = games.filter((c) => topAi(c) >= 0.7 && Math.abs(c.gap ?? 1) <= TIP_MAX_SPLIT).sort((a, b) => topAi(b) - topAi(a)).slice(0, 12);
  const used = new Set(confident.map((c) => c.id));
  const edges = games.filter((c) => !used.has(c.id) && Math.abs(c.gap ?? 0) >= 0.06 && Math.abs(c.gap) <= TIP_MAX_SPLIT)
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 8);
  const gate = (list) => list.map((c, i) => (pro || i < FREE_ROWS ? row(c, venues, proof, false) : hide(row(c, venues, proof, true))));
  return {
    pro,
    picks,
    confident: gate(confident),
    edges: gate(edges),
    sure: proof.confident,
  };
}
