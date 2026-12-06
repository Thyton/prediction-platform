import { NextResponse } from "next/server";
import { read } from "../../../lib/store";
import { getGames, getLedger } from "../../../lib/data";

// GET -> Pick'em leaderboard. Scans every member's own picks, grades the
// settled ones against the games snapshot (same logic as /api/pickem/mine),
// ranks by win rate with a minimum of 5 settled picks to appear. Emails are
// masked (m***@gmail.com) — this route is public.
export async function GET() {
  const db = await read();
  const games = new Map(getGames().map((g) => [g.id, g]));
  const ledger = new Map(getLedger().map((i) => [i.gameId, i]));
  const now = Date.now();

  const rows = [];
  for (const u of db.users || []) {
    const mine = Array.isArray(u.pickem) ? u.pickem : [];
    if (!mine.length) continue;
    let settled = 0;
    let won = 0;
    let streak = 0;
    let streakKind = null;
    // grade oldest-first so the streak reads chronologically
    const chrono = [...mine].sort((a, b) => (a.ts || "").localeCompare(b.ts || ""));
    for (const p of chrono) {
      const g = games.get(p.gameId);
      const desk = ledger.get(p.gameId);
      const done = g && (g.state === "post" || (desk && desk.result));
      if (!done) continue;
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
      if (!winner && !deskResult) continue;
      const correct = winner === p.side;
      if (correct) won += 1;
      settled += 1;
      const kind = deskResult === "push" ? "push" : correct ? "w" : "l";
      if (kind !== "push") {
        if (kind === streakKind) streak += 1;
        else { streakKind = kind; streak = 1; }
      }
    }
    if (settled >= 5) {
      const [name] = String(u.email || "").split("@");
      rows.push({
        user: `${(name || "member").slice(0, 12)}…`,
        settled,
        won,
        winPct: Math.round((won / settled) * 1000) / 10,
        streak: streak > 1 ? `${streak}${streakKind === "w" ? "W" : "L"}` : null,
      });
    }
  }
  rows.sort((a, b) => b.winPct - a.winPct || b.settled - a.settled);
  return NextResponse.json({ rows: rows.slice(0, 25) });
}
