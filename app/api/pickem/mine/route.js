import { NextResponse } from "next/server";
import { currentUser } from "../../../../lib/session";
import { read } from "../../../../lib/store";
import { getGames } from "../../../../lib/data";
import { getLedger } from "../../../../lib/data";

// GET -> the member's own Pick'em picks, joined against the current games and
// the graded ledger where a pick landed on a desk-picked game. Results are
// computed live from game scores — no separate grading pipeline needed.
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ picks: [] });
  const db = await read();
  const u = db.users.find((x) => x.id === user.id);
  if (!u) return NextResponse.json({ picks: [] });
  const mine = Array.isArray(u.pickem) ? u.pickem : [];
  const games = new Map(getGames().map((g) => [g.id, g]));
  const ledger = new Map(getLedger().map((i) => [i.gameId, i]));
  const now = Date.now();

  const picks = mine.map((p) => {
    const g = games.get(p.gameId);
    const desk = ledger.get(p.gameId);
    const started = g ? new Date(g.startsAt).getTime() <= now : false;
    const done = g && (g.state === "post" || (desk && desk.result));
    let result = null;
    let correct = null;
    if (done && g) {
      const hs = Number(g.hs ?? g.homeScore);
      const as_ = Number(g.as_ ?? g.awayScore);
      if (Number.isFinite(hs) && Number.isFinite(as_)) {
        const winner = hs > as_ ? "home" : as_ > hs ? "away" : "draw";
        correct = winner === p.side;
        result = correct ? "correct" : p.side === "draw" ? "push" : "wrong";
      } else if (desk && desk.result) {
        // fall back to the desk ledger for games games.json no longer carries
        const side =
          desk.side === "home" ? "home" : desk.side === "away" ? "away" : "draw";
        correct = side === p.side;
        result = desk.result === "push" ? "push" : correct ? "correct" : "wrong";
      }
    }
    return {
      gameId: p.gameId,
      side: p.side,
      ts: p.ts,
      match: g?.match || desk?.match || p.gameId,
      league: g?.league || desk?.league || "",
      sport: g?.sport || desk?.sport || "",
      startsAt: g?.startsAt || desk?.startsAt || null,
      started,
      settled: Boolean(result),
      result,
      correct,
    };
  });
  picks.sort((a, b) => (a.startsAt || "").localeCompare(b.startsAt || ""));
  return NextResponse.json({ picks });
}
