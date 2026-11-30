import { NextResponse } from "next/server";
import { currentUser } from "../../../../lib/session";
import { read, write } from "../../../../lib/store";

// Toggle the daily digest. Opt-in only: on means the member ticked it.
export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { digest } = await req.json().catch(() => ({}));
  const db = await read();
  const me = db.users.find((u) => u.id === user.id);
  if (!me) return NextResponse.json({ error: "Account missing." }, { status: 404 });
  // an explicit tick is the opt-in; record when it happened
  const on = digest === true;
  me.digest = on;
  me.digestOptIn = on;
  if (on) me.digestOptInAt = new Date().toISOString();
  else me.digestOptOutAt = new Date().toISOString();
  await write(db);
  return NextResponse.json({ digest: me.digest });
}
