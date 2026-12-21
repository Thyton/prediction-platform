import { NextResponse } from "next/server";
import { checkJoinGoal, ACTIVE_CALLS } from "../../../lib/referral";
import { currentUser } from "../../../lib/session";
import { read, write } from "../../../lib/store";
import { getGames } from "../../../lib/data";
import { aiSide, gameStats } from "../../../lib/game";

// POST { gameId, side: "home"|"away"|"draw" } -> save the member's own call on
// any tracked game (Pick'em). One pick per game, changeable until kickoff.
// Nothing is wagered: this is the free engagement loop — beat-the-desk pride
// plus a leaderboard, the proven daily-return mechanic (SharpSide, Captain
// Picks, BettingPros all run on it).
export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { gameId, side } = await req.json().catch(() => ({}));
  if (!gameId || !["home", "away", "draw"].includes(side || "")) {
    return NextResponse.json({ error: "gameId and side (home|away|draw) required." }, { status: 400 });
  }
  const games = getGames();
  const g = games.find((x) => x.id === gameId);
  if (!g) return NextResponse.json({ error: "Unknown game." }, { status: 404 });

  const now = new Date();
  const start = new Date(g.startsAt);
  if (Number.isNaN(start.getTime())) {
    return NextResponse.json({ error: "Game has no start time." }, { status: 400 });
  }
  if (start <= now) {
    return NextResponse.json({ error: "Too late — this game already started." }, { status: 409 });
  }
  if (side === "draw" && !g.drawPossible) {
    return NextResponse.json({ error: "No draw in this sport." }, { status: 400 });
  }

  const db = await read();
  const u = db.users.find((x) => x.id === user.id);
  if (!u) return NextResponse.json({ error: "Account missing." }, { status: 404 });
  const picks = Array.isArray(u.pickem) ? u.pickem : [];
  // TipLab AI's side at the moment of the call: being right against it scores a bonus
  const ai = aiSide(gameId);
  u.pickem = [
    { gameId, side, ts: now.toISOString(), ...(ai ? { ai } : {}) },
    ...picks.filter((p) => p.gameId !== gameId),
  ].slice(0, 600);
  if (u.referredBy && picks.length < ACTIVE_CALLS && u.pickem.length >= ACTIVE_CALLS) await checkJoinGoal(db, u);
  await write(db);
  const stats = gameStats(u);
  return NextResponse.json({ ok: true, gameId, side, ai, xp: stats.xp, level: stats.level, streak: stats.streak });
}
