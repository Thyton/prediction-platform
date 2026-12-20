// "Beat the AI": the free game. Members call games before kickoff; calls are
// graded like TipLab AI's. Points, levels, streaks and badges come from the
// member's own calls (user.pickem) — nothing is wagered. Server-only.
import { getGames, getLedger, getOutlook } from "./data";
import { gradeUserPick } from "./pickem";
import { gameCards, pickCards, marketSeries } from "./board";
import { venuesFor, allVenues } from "./venues";
import { trackFor, proofStats } from "./proof";

export const XP = { call: 10, right: 20, beatAi: 30 };

export const LEVELS = [
  [0, "Rookie"], [100, "Fan"], [300, "Analyst"], [700, "Sharp"], [1500, "Pro"], [3000, "Oracle"],
];

export function levelFor(xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
  const floor = LEVELS[i][0];
  const next = LEVELS[i + 1]?.[0] ?? null;
  return {
    n: i + 1, name: LEVELS[i][1], floor, next,
    progress: next ? (xp - floor) / (next - floor) : 1,
  };
}

/** TipLab AI's side on a game right now ("home" | "away" | "draw"), or null. */
export function aiSide(gameId) {
  const o = getOutlook().get(gameId);
  if (!o || !o.p || !o.keys) return null;
  if (o.call) return o.call;
  return o.keys[o.p.indexOf(Math.max(...o.p))] || null;
}

const day = (ts) => String(ts || "").slice(0, 10);

/** Points, level, play streak and badges for one member. */
export function gameStats(user, now = Date.now()) {
  const mine = Array.isArray(user?.pickem) ? user.pickem : [];
  const games = new Map(getGames().map((g) => [g.id, g]));
  const ledger = new Map(getLedger().map((i) => [i.gameId, i]));
  let xp = 0, settled = 0, right = 0, beatAi = 0, today = 0;
  const todayKey = day(new Date(now).toISOString());
  const days = new Set();
  const recent = [];
  for (const p of mine) {
    xp += XP.call;
    if (p.ts) days.add(day(p.ts));
    if (day(p.ts) === todayKey) today++;
    const r = gradeUserPick(p, games, ledger);
    if (r.settled && r.result !== "push") {
      settled++;
      if (r.correct) {
        right++;
        xp += XP.right;
        // right where TipLab AI called the other side
        if (p.ai && p.ai !== p.side) { beatAi++; xp += XP.beatAi; }
      }
    }
    if (recent.length < 8) {
      const g = games.get(p.gameId);
      recent.push({ gameId: p.gameId, side: p.side, ai: p.ai || null, match: g?.match || p.gameId, settled: r.settled, correct: !!r.correct });
    }
  }
  // play streak: days in a row with at least one call, ending today or yesterday
  let streak = 0;
  const d = new Date(now);
  if (!days.has(day(d.toISOString()))) d.setUTCDate(d.getUTCDate() - 1);
  while (days.has(day(d.toISOString()))) { streak++; d.setUTCDate(d.getUTCDate() - 1); }
  const badges = [
    { id: "first", name: "First call", got: mine.length >= 1 },
    { id: "ten", name: "10 calls", got: mine.length >= 10 },
    { id: "five-right", name: "5 right", got: right >= 5 },
    { id: "beat", name: "Beat the AI", got: beatAi >= 1 },
    { id: "streak3", name: "3-day streak", got: streak >= 3 },
    { id: "streak7", name: "7-day streak", got: streak >= 7 },
  ];
  return { xp, level: levelFor(xp), streak, today, calls: mine.length, settled, right, beatAi, badges, recent };
}

// leagues people know first, then everything else
const PRIORITY = ["nfl", "nba", "epl", "ucl", "laliga", "nhl", "seriea", "bundesliga", "ligue1", "ncaaf", "uel", "mlb", "mls", "ncaab"];

/** Today's challenge: five games starting in the next day and a half, well-known leagues first, one per league where possible. */
export function challengeGames(n = 5, now = Date.now()) {
  const soon = gameCards({ now }).filter((c) => {
    const t = new Date(c.startsAt).getTime();
    return t > now + 15 * 60e3 && t < now + 36 * 3600e3 && c.rows.length <= 3;
  });
  const rank = (c) => {
    const i = PRIORITY.indexOf(c.sport);
    return i < 0 ? PRIORITY.length : i;
  };
  soon.sort((a, b) => rank(a) - rank(b) || new Date(a.startsAt) - new Date(b.startsAt));
  const out = [];
  const seen = new Set();
  for (const c of soon) {
    if (out.length >= n) break;
    if (seen.has(c.sport)) continue;
    seen.add(c.sport);
    out.push(c);
  }
  for (const c of soon) {
    if (out.length >= n) break;
    if (!out.includes(c)) out.push(c);
  }
  out.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  return out.map((c) => {
    const top = c.rows.find((r) => r.top) || c.rows[0];
    return {
      id: c.id, league: c.league, startsAt: c.startsAt, href: c.href,
      rows: c.rows.map((r) => ({ key: r.key, label: r.label, short: r.short, logo: r.logo, abbr: r.abbr, color: r.color, ai: r.ai })),
      aiKey: top.key, ai: top.ai, aiLabel: top.label,
    };
  });
}

const slim = (r) => ({ key: r.key, label: r.label, short: r.short, logo: r.logo, abbr: r.abbr, color: r.color, ai: r.ai, mk: r.mk });

/**
 * The swipe deck: two-sided games starting in the next two days, each with
 * TipLab AI's side, the market's price history and where it can be traded.
 * A pick this person can see leads. Plain data, safe to hand to the client.
 */
export function deckCards(user, n = 24, now = Date.now()) {
  const venues = allVenues();
  const proof = proofStats();
  const shape = (c, extra = {}) => {
    const top = c.rows.find((r) => r.top) || c.rows[0];
    return {
      id: c.id, href: c.href, league: c.league, sport: c.sport, startsAt: c.startsAt,
      rows: c.rows.map(slim), aiKey: top.key, ai: top.ai, mk: top.mk, aiLabel: top.label, aiShort: top.short,
      series: marketSeries(c.id, top.key), venues: venuesFor(c.id, venues), track: trackFor(top.ai, proof),
      ...extra,
    };
  };
  const soon = (c) => {
    const t = new Date(c.startsAt).getTime();
    return t > now + 10 * 60e3 && t < now + 48 * 3600e3;
  };
  const picks = pickCards(user, now).filter((c) => !c.locked && !c.result && soon(c) && c.rows.length === 2);
  const games = gameCards({ now }).filter((c) => soon(c) && c.rows.length === 2 && !c.blind && c.state !== "in");
  const rank = (c) => {
    const i = PRIORITY.indexOf(c.sport);
    return (i < 0 ? PRIORITY.length : i) - (venues[c.id] ? 100 : 0);
  };
  games.sort((a, b) => rank(a) - rank(b) || new Date(a.startsAt) - new Date(b.startsAt));
  // mix leagues: never more than two in a row from the same one
  const mixed = [];
  const pool = [...games];
  while (pool.length && mixed.length < n) {
    const last = mixed.slice(-2).map((c) => c.sport);
    const i = pool.findIndex((c) => !(last.length === 2 && last.every((s) => s === c.sport)));
    mixed.push(pool.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return [...picks.map((c) => shape(c, { pick: true, free: !!c.free })), ...mixed.map((c) => shape(c))].slice(0, n);
}
