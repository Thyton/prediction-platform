import { NextResponse } from "next/server";
import { currentUser } from "../../../../lib/session";
import { read, write } from "../../../../lib/store";
import { getLive, getLedger } from "../../../../lib/data";

// POST -> copy the desk: track every open pick that hasn't started, at a flat
// 1u stake, in one tap. Additive and idempotent: picks already tracked keep
// their own stake; nothing is ever untracked here.
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const now = Date.now();
  const known = new Set(getLedger().map((i) => i.gameId));
  const open = (getLive().picks || []).filter(
    (p) => known.has(p.gameId) && new Date(p.startsAt).getTime() > now && !p.result
  );

  const db = await read();
  const u = db.users.find((x) => x.id === user.id);
  if (!u) return NextResponse.json({ error: "Account missing." }, { status: 404 });
  const follows = Array.isArray(u.follows) ? u.follows : [];
  const have = new Set(follows.map((f) => f.gameId));
  const ts = new Date().toISOString();
  const add = open.filter((p) => !have.has(p.gameId)).map((p) => ({ gameId: p.gameId, ts, stake: 1 }));
  if (add.length) {
    u.follows = [...add, ...follows].slice(0, 400);
    await write(db);
  }
  return NextResponse.json({ added: add.length, tracking: open.length });
}
