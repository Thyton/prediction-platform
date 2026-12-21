// Shared data access. Everything the site shows is built by engine/cycle.py.
import fs from "node:fs";
import path from "node:path";

const DATA = path.join(process.cwd(), "data");

export { fmtTime, SPORT_LABEL } from "./labels";

function read(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8"));
  } catch {
    return fallback;
  }
}

export function getLive() {
  return read("state.json", { picks: [], alerts: [], record: null, generatedAt: null });
}

export function getGames() {
  return read("games.json", { games: [] }).games || [];
}

export function getLedger() {
  const led = read("ledger.json", { items: [] });
  return led.items || [];
}

export function readBacktest() {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, "backtest.json"), "utf8")).items || [];
  } catch {
    return [];
  }
}

// What the replay actually covered, so the page can qualify its own numbers.
export function backtestMeta() {
  const items = readBacktest();
  return { sports: new Set(items.map((i) => i.sport)).size, graded: items.length };
}

// Graded outcomes only. `forward` is the real published record (picks locked
// live, graded as games settle); `backtest` is a replay and never mixed into it.
function tally(items) {
  // pushes (draws) settle the stake but are neither a win nor a loss
  const graded = items.filter((i) => ["correct", "wrong", "push"].includes(i.result));
  const won = graded.filter((i) => i.result === "correct").length;
  const last = graded.slice(-50);
  return {
    graded: graded.length,
    correct: won,
    wrong: graded.filter((i) => i.result === "wrong").length,
    push: graded.filter((i) => i.result === "push").length,
    accuracy: graded.length ? won / graded.length : null,
    rolling: last.length ? last.filter((i) => i.result === "correct").length / last.length : null,
    units: Math.round(graded.reduce((a, i) => a + (i.profitUnits || 0), 0) * 100) / 100,
  };
}

// Current run of the same outcome, newest backwards. A push breaks nothing —
// it settles the stake back, so it neither extends nor ends a streak.
export function streakOf(items) {
  const graded = items
    .filter((i) => ["correct", "wrong", "push"].includes(i.result))
    .sort((a, b) => new Date(a.settledAt || 0) - new Date(b.settledAt || 0));
  let kind = null;
  let n = 0;
  for (let k = graded.length - 1; k >= 0; k--) {
    const r = graded[k].result;
    if (r === "push") continue;
    if (kind === null) kind = r;
    if (r !== kind) break;
    n++;
  }
  return { kind, n };
}


// The desk's strongest open picks for a newcomer: games not yet started,
// highest model probability first, soonest breaking ties. Falls back to every
// open pick, soonest first, when nothing upcoming is left on the board.
export function topPicks(n = 3, now = Date.now()) {
  const picks = getLive().picks || [];
  const t = (p) => new Date(p.startsAt).getTime();
  const upcoming = picks
    .filter((p) => t(p) > now)
    .sort((a, b) => (b.modelProb || 0) - (a.modelProb || 0) || t(a) - t(b));
  if (upcoming.length) return upcoming.slice(0, n);
  return [...picks].sort((a, b) => t(a) - t(b)).slice(0, n);
}

export function getForwardRecord() {
  const items = getLedger();
  return { ...tally(items), recent: tally(items) && items.filter((i) => i.result).slice(-25).reverse() };
}

// Per-sport forward performance — the shape of the record, not just the total.
// Public on purpose: a sport we are cold on should be visible, not averaged away.
export function getBySport() {
  const rows = {};
  for (const i of getLedger()) {
    if (!i.result) continue;
    const s = i.sport || "other";
    const d = (rows[s] = rows[s] || { sport: s, w: 0, l: 0, p: 0, units: 0 });
    if (i.result === "push") d.p++;
    else if (i.result === "correct") d.w++;
    else d.l++;
    d.units += i.profitUnits || 0;
  }
  return Object.values(rows)
    .map((d) => {
      const scored = d.w + d.l;
      return { ...d, units: Math.round(d.units * 100) / 100, accuracy: scored ? d.w / scored : null };
    })
    .sort((a, b) => b.w + b.l - (a.w + a.l));
}


// Combined totals across both sources, carried explicitly so callers can label them.
export function getRecord() {
  const forward = tally(getLedger());
  const backtest = tally(readBacktest());
  const graded = [...readBacktest(), ...getLedger()].filter((i) =>
    ["correct", "wrong", "push"].includes(i.result)
  );
  return {
    graded: forward.graded + backtest.graded,
    correct: forward.correct + backtest.correct,
    wrong: forward.wrong + backtest.wrong,
    accuracy: graded.length ? (forward.correct + backtest.correct) / graded.length : null,
    rolling: forward.rolling,
    units: Math.round((forward.units + backtest.units) * 100) / 100,
    forward,
    backtest,
    recent: graded.slice(-50).reverse(),
  };
}

// Only genuine anomalies by default — thin alone is a caution, so listing every
// thin market drowned the tab. Counts are carried so nothing is hidden.
export function getIntegrity() {
  const all = getLive().alerts || [];
  return {
    high: all.filter((a) => a.severity >= 2).slice(0, 40),
    watch: all.filter((a) => a.severity < 2).slice(0, 40),
    total: all.length,
  };
}

// Premium live board — in-play get-in / exit signals, written by engine/live.py
export function getSignals() {
  return read("live.json", { signals: [] }).signals || [];
}

// Prediction-market questions (Polymarket + Kalshi), written by engine/markets.py
export function getMarkets() {
  return read("markets.json", { markets: [], generatedAt: null });
}



// TipLab AI's number on every tracked game (engine/outlook.py), keyed by game id.
export function getOutlook() {
  const o = read("outlook.json", { games: [] });
  return new Map((o.games || []).map((g) => [g.id, g]));
}

// Running totals for the all-games forecasts (engine/outlook.py).
export function getOutlookRecord() {
  const r = read("outlook_record.json", null);
  if (!r || !r.graded) return { graded: 0, open: r?.open || 0, since: r?.since || null, recent: [], buckets: {}, bySport: {} };
  const w = r.withMarket || {};
  return {
    since: r.since, graded: r.graded, open: r.open || 0, hits: r.hits,
    hitRate: r.hits / r.graded,
    brierAi: w.n ? w.brierAiSum / w.n : null,
    brierMarket: w.n ? w.brierMarketSum / w.n : null,
    marketN: w.n || 0, hitsAi: w.hitsAi || 0, hitsMarket: w.hitsMarket || 0,
    buckets: r.buckets || {}, bySport: r.bySport || {}, recent: r.recent || [],
  };
}

// Upcoming games where TipLab AI's locked number sits furthest from the
// market's, joined with the game's names and logos. Picks are left out (they
// have their own row); games without a market price are left out too.
export function topAiCalls(n = 8, skip = new Set(), now = Date.now()) {
  const o = read("outlook.json", { games: [] });
  const games = new Map(getGames().map((g) => [g.id, g]));
  const rows = [];
  for (const r of o.games || []) {
    if (!r.lockTs || !r.p || !r.m || skip.has(r.id)) continue;
    const g = games.get(r.id);
    if (!g || new Date(g.startsAt).getTime() <= now) continue;
    const i = r.keys.indexOf(r.call);
    rows.push({ ...g, keys: r.keys, call: r.call, ai: r.p[i], market: r.m[i], probs: r.p, mprobs: r.m, lockTs: r.lockTs, gap: r.p[i] - r.m[i] });
  }
  rows.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  return rows.slice(0, n);
}

// Recent favourite / other prices per game (engine/lines.py), for movement checks.
export function getLineHistory() {
  return read("line_history.json", {});
}
