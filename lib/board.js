// The board: every forecast on the site shaped into one card format.
// Server-only (reads data/ through lib/data and lib/world). Pick numbers are
// stripped here, on the server, for anyone who may not see them yet, so they
// never reach the browser.
import fs from "node:fs";
import path from "node:path";
import { getLive, getLedger, getGames, getOutlook } from "./data";
import { getWorld } from "./world";
import { SPORT_LABEL, DRAW_SPORTS } from "./labels";
import { canSeePick, freePickId } from "./access";
import { teamColor } from "./teamcolor";
import { venuesFor } from "./venues";

const LABEL_KEY = { home: "home", away: "away", draw: "draw" };

// Live price per side from Kalshi (else Polymarket), and how far it has moved
// since TipLab AI locked its number. Shown like an exchange: 88¢ ▲4.
function addPrices(id, rows) {
  const v = venuesFor(id)[0];
  if (!v) return rows;
  for (const r of rows) {
    const px = v.p?.[r.key];
    // a 1¢ / 99¢ market is all but settled: it says nothing useful next to a forecast
    if (px == null || px <= 0.03 || px >= 0.97) continue;
    r.px = px;
    r.venue = v.name;
    if (r.mk != null) r.mv = Math.round((px - r.mk) * 100);
  }
  return rows;
}
const num = (v) => (v == null || Number.isNaN(Number(v)) ? null : Number(v));

// US pro leagues read best by nickname on a button ("Hornets"); college teams
// by school ("Maine", not "Bears": dozens of schools share a nickname);
// elsewhere the club name, or its abbreviation when the name is long.
const NICKNAME = new Set(["nba", "nfl", "nhl", "mlb", "wnba"]);
const COLLEGE = new Set(["ncaab", "ncaaf", "wncaab"]);
function buttonLabel(label, abbr, sport, loc) {
  const name = String(label || "").trim();
  if (COLLEGE.has(sport)) return loc && loc.length <= 22 ? loc : name;
  if (NICKNAME.has(sport) && name.includes(" ")) {
    const last = name.split(/\s+/).pop();
    return /^(state|city|united|fc)$/i.test(last) ? abbr || name : last;
  }
  if (name.length <= 14) return name;
  return abbr && abbr.length <= 5 ? abbr : name.split(/\s+/)[0];
}

function side(g, key, cg = g) {
  if (key === "draw") return { label: "Draw", short: "Draw", logo: null, abbr: "X", color: null };
  const home = key === "home";
  const label = home ? g.home : g.away;
  const abbr = (home ? g.homeAbbr : g.awayAbbr) || null;
  return {
    label, abbr: abbr || label, logo: (home ? g.homeLogo : g.awayLogo) || null,
    short: buttonLabel(label, abbr, g.sport, home ? g.homeLoc : g.awayLoc), color: teamColor(cg, key),
  };
}

// two teams with the same nickname ("Lions" vs "Lions") fall back to abbreviations
function dedupeShort(rows) {
  const teams = rows.filter((r) => r.key !== "draw");
  if (teams.length === 2 && teams[0].short === teams[1].short) {
    // "Eagles" vs "Eagles": use the place instead ("Toccoa Falls" vs "Winthrop")
    const nick = teams[0].short;
    for (const r of teams) {
      const place = String(r.label || "").replace(new RegExp(`\\s+${nick}$`), "").trim();
      r.short = place && place !== r.label && place.length <= 18 ? place : r.label;
    }
  }
  return rows;
}

function gameIndex() {
  return new Map(getGames().map((g) => [g.id, g]));
}

// Soccer lists the home side first with the draw in the middle; everything
// else reads "away at home".
function orderKeys(keys) {
  if (keys.includes("draw")) return ["home", "draw", "away"].filter((k) => keys.includes(k));
  return ["away", "home"].filter((k) => keys.includes(k));
}

/** A published pick. `locked` hides the side and the numbers (Pro only until kickoff). */
export function pickCard(p, { locked = false, free = false, games = null } = {}) {
  const pickKey = p.side === "home" ? "home" : "away";
  const fixture = (games || gameIndex()).get(p.gameId) || p;
  const ai = num(p.modelProb);
  const mk = p.modelPriced ? null : num(p.marketProb);
  const graded = ["correct", "wrong", "push"].includes(p.result);
  const rows = orderKeys(["home", "away"]).map((k) => {
    const s = side(p, k, fixture);
    const mine = k === pickKey;
    return {
      key: k, label: s.label, short: s.short, logo: s.logo, abbr: s.abbr, color: s.color,
      ai: locked || ai == null ? null : mine ? ai : 1 - ai,
      mk: locked || mk == null ? null : mine ? mk : 1 - mk,
      top: !locked && mine, pick: !locked && mine,
    };
  });
  dedupeShort(rows);
  if (!locked && !graded) addPrices(p.gameId, rows);
  return {
    kind: "pick", id: p.gameId, href: `/p/${encodeURIComponent(p.gameId)}`,
    sport: p.sport, league: SPORT_LABEL[p.sport] || p.league, startsAt: p.startsAt, state: p.state,
    lockTs: p.lockTs, rows, locked, free,
    ai: locked ? null : ai, mk: locked ? null : mk,
    gap: !locked && ai != null && mk != null ? ai - mk : null,
    noDraw: DRAW_SPORTS.has(p.sport), result: graded ? p.result : null,
    units: graded ? Number(p.profitUnits) : null, final: p.final || null,
    title: locked
      ? `${p.away} at ${p.home}`
      : `${pickKey === "home" ? p.home : p.away} to beat ${pickKey === "home" ? p.away : p.home}`,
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
    return { key: k, label: s.label, short: s.short, logo: s.logo, abbr: s.abbr, color: s.color, ai: num(o.p[i]), mk: o.m ? num(o.m[i]) : null, top: k === topKey, pick: false };
  });
  dedupeShort(rows);
  if (!["post", "finished", "defwin"].includes(g.state)) addPrices(g.id, rows);
  const top = rows.find((r) => r.top) || rows[0];
  return {
    kind: "game", id: g.id, href: `/p/${encodeURIComponent(g.id)}`,
    sport: g.sport, league: SPORT_LABEL[g.sport] || g.league, startsAt: g.startsAt, state: g.state,
    lockTs: o.lockTs || null, rows, ai: top.ai, mk: top.mk, gap: top.ai != null && top.mk != null ? top.ai - top.mk : null,
    title: keys.includes("draw") ? `${g.home} vs ${g.away}` : `${g.away} at ${g.home}`,
    topLabel: top.label,
    // locked from ratings alone, before any market price existed: the gap to a
    // later market price says little, so it never leads the board
    blind: o.basis === "ratings",
  };
}

/** A world-event question. */
export function eventCard(row) {
  const withAi = row.outcomes.filter((o) => o.ai != null);
  const pool = withAi.length ? withAi : row.outcomes;
  const lead = pool.reduce((a, b) => ((b.ai ?? b.crowd) > (a.ai ?? a.crowd) ? b : a), pool[0]);
  const binary = row.kind === "binary";
  const focus = binary ? row.outcomes[0] : lead;
  const ai = focus ? num(focus.ai) : null;
  const mk = focus ? num(focus.crowd) : null;
  return {
    kind: "event", id: row.id, href: `/p/${encodeURIComponent(row.id)}`,
    category: row.category, title: row.title, endsAt: row.endsAt, binary,
    outcomes: [...row.outcomes].sort((a, b) => (b.ai ?? b.crowd) - (a.ai ?? a.crowd)),
    focusLabel: binary ? "Yes" : focus?.label, ai, mk, mkLock: focus?.crowdAtLock ?? null,
    // the forecast's claim is its gap to the crowd when it locked; the crowd
    // can move a lot after that, and that move is not TipLab AI's edge
    gap: ai != null && (focus?.crowdAtLock ?? mk) != null ? ai - (focus.crowdAtLock ?? mk) : null,
    locked: Boolean(row.forecast), lockTs: row.forecast?.lockTs || null,
    volume: num(row.volume24h), source: row.source || "polymarket", sourceSlug: row.sourceSlug || null,
  };
}

/** Open picks, soonest first, each shaped for this person. */
export function pickCards(user, now = Date.now()) {
  const free = freePickId(now);
  const games = gameIndex();
  return [...(getLive().picks || [])]
    .filter((p) => new Date(p.startsAt).getTime() > now - 3 * 3600e3)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
    .map((p) => pickCard(p, { locked: !canSeePick(user, p, now, free), free: p.gameId === free, games }));
}

// Upcoming games with a locked AI number and a market price, biggest gap first.
export function gameCards({ skip = new Set(), now = Date.now(), withMarket = true } = {}) {
  const outlook = getOutlook();
  // a game with a published pick never shows as a plain game: its AI number
  // would give the pick away before kickoff
  const picks = new Set((getLive().picks || []).map((p) => p.gameId));
  const out = [];
  for (const g of getGames()) {
    if (skip.has(g.id) || picks.has(g.id)) continue;
    if (new Date(g.startsAt).getTime() <= now) continue;
    const c = gameCard(g, outlook.get(g.id));
    if (!c || (withMarket && c.mk == null) || c.blind) continue;
    out.push(c);
  }
  return out.sort((a, b) => Math.abs(b.gap ?? 0) - Math.abs(a.gap ?? 0));
}

// World-event cards: questions with an AI forecast first, biggest gap first.
export function eventCards() {
  const cards = getWorld().rows.map(eventCard);
  return cards.sort((a, b) => {
    if (a.locked !== b.locked) return a.locked ? -1 : 1;
    return Math.abs(b.gap ?? 0) - Math.abs(a.gap ?? 0);
  });
}

// The sports grid: live first, then by kickoff. Published picks replace their game.
export function sportsCards(user, now = Date.now()) {
  const outlook = getOutlook();
  const picks = new Map(pickCards(user, now).map((c) => [c.id, c]));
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

/** The biggest disagreements between TipLab AI and the market right now. */
export function edgeList(n = 6) {
  // an edge is where TipLab AI rates its own call higher than the market does
  // past 15 points apart the market has usually known something the AI didn't
  const games = gameCards().filter((c) => (c.gap ?? 0) >= 0.04 && c.gap <= 0.15).slice(0, n);
  const events = eventCards().filter((c) => c.locked && (c.gap ?? 0) >= 0.04 && c.gap <= 0.15).slice(0, n);
  return [...games, ...events].sort((a, b) => b.gap - a.gap).slice(0, n);
}

// ── market history for charts ───────────────────────────────────────────────
let _hist = null;
function history() {
  if (_hist) return _hist;
  try {
    _hist = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "line_history.json"), "utf8"));
  } catch {
    _hist = {};
  }
  return _hist;
}

/**
 * The market's chance for one side over time, from the stored odds snapshots
 * (no-margin two-way price). Only for sports with no draw: a two-way price
 * would overstate a soccer side.
 */
export function marketSeries(gameId, sideKey) {
  const g = getGames().find((x) => x.id === gameId);
  if (!g || DRAW_SPORTS.has(g.sport)) return null;
  const h2h = g.markets?.h2h;
  const rows = history()[gameId];
  if (!h2h || !rows || rows.length < 2) return null;
  const favSide = h2h.favSide || (h2h.outcome === g.home ? "home" : "away");
  const pts = rows
    .filter((r) => r[1] > 1 && r[2] > 1)
    .map(([t, fav, other]) => {
      const pf = 1 / fav, po = 1 / other;
      const favP = pf / (pf + po);
      return { t, p: sideKey === favSide ? favP : 1 - favP };
    });
  return pts.length >= 2 ? pts : null;
}

/** What leads the home page: picks this person can see, then the biggest edges, charts first. */
export function featuredList(user, n = 6, now = Date.now()) {
  const visible = pickCards(user, now).filter((c) => !c.locked && !c.result && new Date(c.startsAt).getTime() > now);
  const pool = [...visible, ...gameCards().slice(0, 30)];
  const shaped = pool.map((c) => {
    const top = c.rows.find((r) => r.top) || c.rows[0];
    return { card: c, series: marketSeries(c.id, top.key), topKey: top.key };
  });
  const withChart = shaped.filter((f) => f.series);
  const rest = shaped.filter((f) => !f.series);
  // a visible pick always leads, chart or not
  const lead = shaped.find((f) => f.card.kind === "pick");
  const out = lead ? [lead] : [];
  for (const f of [...withChart, ...rest]) {
    if (out.length >= n) break;
    if (!out.includes(f)) out.push(f);
  }
  return out;
}

/** The first of featuredList, for pages that show one. */
export function featured(user, now = Date.now()) {
  return featuredList(user, 1, now)[0] || null;
}

// One forecast by id, whatever kind it is: a pick, an event, or a game.
export function findForecast(id, user, now = Date.now()) {
  const free = freePickId(now);
  const open = (getLive().picks || []).find((p) => p.gameId === id);
  if (open) {
    const locked = !canSeePick(user, open, now, free);
    return { kind: "pick", raw: open, card: pickCard(open, { locked, free: id === free }), open: true, locked };
  }
  const done = getLedger().find((p) => p.gameId === id);
  if (done) return { kind: "pick", raw: done, card: pickCard(done), open: false, locked: false };
  const row = getWorld().rows.find((r) => r.id === id);
  if (row) return { kind: "event", raw: row, card: eventCard(row) };
  const g = getGames().find((x) => x.id === id);
  if (g) return { kind: "game", raw: g, card: gameCard(g, getOutlook().get(id), { unlocked: true }) };
  return null;
}

/** Search across games and world questions. */
export function searchAll(q, user) {
  const needle = String(q || "").trim().toLowerCase();
  if (needle.length < 2) return [];
  const sports = sportsCards(user).filter((c) =>
    [c.title, c.league, ...c.rows.map((r) => r.label)].join(" ").toLowerCase().includes(needle));
  const events = eventCards().filter((c) =>
    [c.title, c.category, ...c.outcomes.map((o) => o.label)].join(" ").toLowerCase().includes(needle));
  return [...events, ...sports].slice(0, 60);
}
