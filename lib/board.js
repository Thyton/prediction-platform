// The board: every forecast on the site shaped into one card format.
// Server-only (reads data/ through lib/data and lib/world).
import { getLive, getLedger, getGames, getOutlook } from "./data";
import { getWorld } from "./world";
import { SPORT_LABEL, DRAW_SPORTS } from "./labels";

const LABEL_KEY = { home: "home", away: "away", draw: "draw" };
const num = (v) => (v == null || Number.isNaN(Number(v)) ? null : Number(v));

function side(g, key) {
  if (key === "draw") return { label: "Draw", logo: null, abbr: "X" };
  return key === "home"
    ? { label: g.home, logo: g.homeLogo || null, abbr: g.homeAbbr || g.home }
    : { label: g.away, logo: g.awayLogo || null, abbr: g.awayAbbr || g.away };
}

// Order the outcome rows the way fans read a fixture: soccer lists the home
// side first with the draw in the middle, everything else is "away at home".
function orderKeys(keys) {
  if (keys.includes("draw")) return ["home", "draw", "away"].filter((k) => keys.includes(k));
  return ["away", "home"].filter((k) => keys.includes(k));
}

/** A published pick, open or graded. Its numbers are the pick's own (two-way). */
export function pickCard(p) {
  const pickKey = p.side === "home" ? "home" : "away";
  const ai = num(p.modelProb);
  const mk = p.modelPriced ? null : num(p.marketProb);
  const graded = ["correct", "wrong", "push"].includes(p.result);
  const rows = orderKeys(["home", "away"]).map((k) => {
    const s = side(p, k);
    const mine = k === pickKey;
    return {
      key: k, label: s.label, logo: s.logo, abbr: s.abbr,
      ai: ai == null ? null : mine ? ai : 1 - ai,
      mk: mk == null ? null : mine ? mk : 1 - mk,
      top: mine, pick: mine,
    };
  });
  return {
    kind: "pick", id: p.gameId, href: `/p/${encodeURIComponent(p.gameId)}`,
    sport: p.sport, league: SPORT_LABEL[p.sport] || p.league, startsAt: p.startsAt,
    lockTs: p.lockTs, rows, ai, mk, gap: ai != null && mk != null ? ai - mk : null,
    noDraw: DRAW_SPORTS.has(p.sport), result: graded ? p.result : null,
    units: graded ? Number(p.profitUnits) : null, final: p.final || null,
    title: `${pickKey === "home" ? p.home : p.away} to beat ${pickKey === "home" ? p.away : p.home}`,
  };
}

/** TipLab AI's locked number on any game (engine/outlook.py), joined with the fixture. */
export function gameCard(g, o, { unlocked = false } = {}) {
  if (!g || !o || !o.p || (!o.lockTs && !unlocked)) return null;
  const keys = (o.keys || []).filter((k) => LABEL_KEY[k]);
  const topI = o.p.indexOf(Math.max(...o.p));
  const topKey = o.keys[topI];
  const rows = orderKeys(keys).map((k) => {
    const i = o.keys.indexOf(k);
    const s = side(g, k);
    return { key: k, label: s.label, logo: s.logo, abbr: s.abbr, ai: num(o.p[i]), mk: o.m ? num(o.m[i]) : null, top: k === topKey, pick: false };
  });
  const top = rows.find((r) => r.top) || rows[0];
  return {
    kind: "game", id: g.id, href: `/p/${encodeURIComponent(g.id)}`,
    sport: g.sport, league: SPORT_LABEL[g.sport] || g.league, startsAt: g.startsAt, state: g.state,
    lockTs: o.lockTs || null, rows, ai: top.ai, mk: top.mk, gap: top.ai != null && top.mk != null ? top.ai - top.mk : null,
    title: keys.includes("draw") ? `${g.home} vs ${g.away}` : `${g.away} at ${g.home}`,
    topLabel: top.label,
    // locked from ratings alone, before any market price existed: the gap to a
    // later market price is real but says little, so it never leads the board
    blind: o.basis === "ratings",
  };
}

/** A world-event question. */
export function eventCard(row) {
  const withAi = row.outcomes.filter((o) => o.ai != null);
  const pool = withAi.length ? withAi : row.outcomes;
  const lead = pool.reduce((a, b) => ((b.ai ?? b.crowd) > (a.ai ?? a.crowd) ? b : a), pool[0]);
  const binary = row.kind === "binary";
  const yes = row.outcomes[0];
  const focus = binary ? yes : lead;
  const ai = focus ? num(focus.ai) : null;
  const mk = focus ? num(focus.crowd) : null;
  return {
    kind: "event", id: row.id, href: `/p/${encodeURIComponent(row.id)}`,
    category: row.category, title: row.title, endsAt: row.endsAt, binary,
    outcomes: [...row.outcomes].sort((a, b) => (b.ai ?? b.crowd) - (a.ai ?? a.crowd)),
    focusLabel: binary ? "Yes" : focus?.label, ai, mk,
    gap: ai != null && mk != null ? ai - mk : null,
    locked: Boolean(row.forecast), lockTs: row.forecast?.lockTs || null,
  };
}

// Every open pick, newest kickoff first.
export function openPicks(now = Date.now()) {
  return [...(getLive().picks || [])]
    .filter((p) => new Date(p.startsAt).getTime() > now - 3 * 3600e3)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
}

// Upcoming games with a locked AI number and a market price, biggest gap first.
export function gameCards({ skip = new Set(), now = Date.now(), withMarket = true } = {}) {
  const outlook = getOutlook();
  const out = [];
  for (const g of getGames()) {
    if (skip.has(g.id)) continue;
    if (new Date(g.startsAt).getTime() <= now) continue;
    const c = gameCard(g, outlook.get(g.id));
    if (!c || (withMarket && c.mk == null) || c.blind) continue;
    out.push(c);
  }
  return out.sort((a, b) => Math.abs(b.gap ?? 0) - Math.abs(a.gap ?? 0));
}

// World-event cards: questions with an AI forecast first, biggest gap first.
export function eventCards() {
  const world = getWorld();
  const cards = world.rows.map(eventCard);
  return cards.sort((a, b) => {
    if (a.locked !== b.locked) return a.locked ? -1 : 1;
    return Math.abs(b.gap ?? 0) - Math.abs(a.gap ?? 0);
  });
}

// One forecast by id, whatever kind it is: a pick, an event, or a game.
export function findForecast(id) {
  const open = (getLive().picks || []).find((p) => p.gameId === id);
  if (open) return { kind: "pick", raw: open, card: pickCard(open), open: true };
  const done = getLedger().find((p) => p.gameId === id);
  if (done) return { kind: "pick", raw: done, card: pickCard(done), open: false };
  const world = getWorld();
  const row = world.rows.find((r) => r.id === id);
  if (row) return { kind: "event", raw: row, card: eventCard(row) };
  const g = getGames().find((x) => x.id === id);
  if (g) {
    const c = gameCard(g, getOutlook().get(id), { unlocked: true });
    return { kind: "game", raw: g, card: c };
  }
  return null;
}

// The sports grid: every game that is live or still to come and has an AI
// number, live first, then by kickoff. Published picks replace their game.
export function sportsCards(now = Date.now()) {
  const outlook = getOutlook();
  const picks = new Map(openPicks(now).map((p) => [p.gameId, pickCard(p)]));
  const out = [];
  for (const g of getGames()) {
    const live = g.state === "in";
    if (!live && new Date(g.startsAt).getTime() <= now) continue;
    if (["post", "finished", "defwin"].includes(g.state)) continue;
    const c = picks.get(g.id) || gameCard(g, outlook.get(g.id), { unlocked: true });
    if (!c) continue;
    out.push({ ...c, state: g.state });
  }
  return out.sort((a, b) => {
    const la = a.state === "in", lb = b.state === "in";
    if (la !== lb) return la ? -1 : 1;
    return new Date(a.startsAt) - new Date(b.startsAt);
  });
}
