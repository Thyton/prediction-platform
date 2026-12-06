// Pick'em server helpers — shared grading logic for the member's own calls.
// Games carry scores only in the live snapshot (hs/as_), the ledger carries
// desk results; a user pick is graded against whichever settles first.
import { read } from "./store";
import { getGames, getLedger } from "./data";

export function gradeUserPick(p, games, ledger) {
  const g = games.get(p.gameId);
  const desk = ledger.get(p.gameId);
  const done = g && (g.state === "post" || (desk && desk.result));
  if (!done) return { settled: false };
  let winner = null;
  let deskResult = null;
  if (g) {
    const hs = Number(g.hs ?? g.homeScore);
    const as_ = Number(g.as_ ?? g.awayScore);
    if (Number.isFinite(hs) && Number.isFinite(as_)) {
      winner = hs > as_ ? "home" : as_ > hs ? "away" : "draw";
    }
  }
  if (!winner && desk && desk.result) {
    winner = desk.side === "home" ? "home" : desk.side === "away" ? "away" : "draw";
    deskResult = desk.result;
  }
  if (!winner && !deskResult) return { settled: false };
  const correct = winner === p.side;
  return {
    settled: true,
    result: deskResult === "push" ? "push" : correct ? "correct" : "wrong",
    correct,
  };
}

export function pickemSummary(user) {
  const mine = Array.isArray(user?.pickem) ? user.pickem : [];
  if (!mine.length) return { total: 0, settled: 0, won: 0, accuracy: null, open: [] };
  const games = new Map(getGames().map((g) => [g.id, g]));
  const ledger = new Map(getLedger().map((i) => [i.gameId, i]));
  let settled = 0;
  let won = 0;
  const open = [];
  for (const p of mine) {
    const g = games.get(p.gameId);
    const r = gradeUserPick(p, games, ledger);
    if (r.settled) {
      settled++;
      if (r.correct) won++;
    } else {
      open.push({ ...p, match: g?.match || p.gameId, startsAt: g?.startsAt });
    }
  }
  return {
    total: mine.length,
    settled,
    won,
    accuracy: settled ? won / settled : null,
    open: open.slice(0, 10),
  };
}

// Public leaderboard rows, masked emails, minimum sample enforced.
export async function leaderboardRows(minSettled = 5, limit = 25) {
  const db = await read();
  const games = new Map(getGames().map((g) => [g.id, g]));
  const ledger = new Map(getLedger().map((i) => [i.gameId, i]));
  const rows = [];
  for (const u of db.users || []) {
    const mine = Array.isArray(u.pickem) ? u.pickem : [];
    if (!mine.length) continue;
    let settled = 0;
    let won = 0;
    for (const p of mine) {
      const r = gradeUserPick(p, games, ledger);
      if (r.settled) {
        settled++;
        if (r.correct) won++;
      }
    }
    if (settled >= minSettled) {
      const [name] = String(u.email || "").split("@");
      rows.push({
        user: `${(name || "member").slice(0, 12)}…`,
        settled,
        won,
        winPct: Math.round((won / settled) * 1000) / 10,
      });
    }
  }
  rows.sort((a, b) => b.winPct - a.winPct || b.settled - a.settled);
  return rows.slice(0, limit);
}
