import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { read, write } from "../../../../lib/store";

// Verify an email with a single-use token. The token is consumed on use
// (cleared, so a leaked link can't be replayed after verification), and a
// successful verify signs the member in — they just proved ownership of the
// mailbox, that is exactly the credential a session needs.
export async function GET(req) {
  const t = new URL(req.url).searchParams.get("t");
  if (!t) return NextResponse.redirect(new URL("/login?verify=missing", req.url));
  const db = await read();
  const user = db.users.find((u) => u.verifyToken === t);
  if (!user) return NextResponse.redirect(new URL("/dashboard?verify=used", req.url));
  const hashless = (u) => {
    const { verifyToken, ...rest } = u;
    return rest;
  };
  const i = db.users.findIndex((u) => u.id === user.id);
  const token = crypto.randomBytes(24).toString("hex");
  db.users[i] = { ...hashless(user), verified: true, sessions: [...(user.sessions || []).slice(-4), token] };
  await write(db);
  const res = NextResponse.redirect(new URL("/dashboard?verified=1", req.url));
  res.cookies.set("sid", token, {
    httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}

export async function POST() {
  const db = await read();
  return NextResponse.json({ users: db.users.length });
}
