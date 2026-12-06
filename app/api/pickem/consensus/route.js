import { NextResponse } from "next/server";
import { read } from "../../../../lib/store";

// GET ?ids=a,b,c -> consensus counts per game: how many members called each
// side. The Action-Network "X% of users picked Y" social-proof mechanic,
// sourced from our own members' Pick'em calls. Public, aggregated only.
export async function GET(req) {
  const ids = (new URL(req.url).searchParams.get("ids") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);
  if (!ids.length) return NextResponse.json({ consensus: {} });
  const want = new Set(ids);
  const db = await read();
  const counts = {};
  for (const u of db.users || []) {
    const mine = Array.isArray(u.pickem) ? u.pickem : [];
    for (const p of mine) {
      if (!want.has(p.gameId)) continue;
      const c = (counts[p.gameId] = counts[p.gameId] || { home: 0, away: 0, draw: 0, total: 0 });
      if (c[p.side] !== undefined) {
        c[p.side] += 1;
        c.total += 1;
      }
    }
  }
  return NextResponse.json({ consensus: counts });
}
