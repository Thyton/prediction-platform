import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser } from "../../../lib/session";
import { read, write } from "../../../lib/store";

// Credits a new member to the campaign, post or creator that brought them.
// The browser calls this once after sign-in when the site's own first-touch
// cookie exists. Only labels are stored (source, medium, campaign, content,
// term, ref, landing page, date), and only on accounts created in the last
// week that have no source yet. The sign-up and sign-in routes are untouched.
const KEYS = ["source", "medium", "campaign", "content", "term", "ref", "landing", "at"];
const WEEK = 7 * 864e5;

function labels(raw) {
  try {
    const o = JSON.parse(decodeURIComponent(raw || ""));
    const out = {};
    for (const k of KEYS) {
      if (o && typeof o[k] === "string" && o[k]) out[k] = o[k].replace(/[^\w .:/-]/g, "").slice(0, 80);
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

export async function POST() {
  const me = await currentUser();
  if (!me) return NextResponse.json({ stored: false }, { status: 401 });
  const src = labels((await cookies()).get("tl_src")?.value);
  const age = Date.now() - new Date(me.created || 0).getTime();
  if (!src || me.src || !(age < WEEK)) {
    return NextResponse.json({ stored: false, done: true });
  }
  const db = await read();
  const u = db.users.find((x) => x.id === me.id);
  if (!u || u.src) return NextResponse.json({ stored: false, done: true });
  u.src = src;
  await write(db);
  return NextResponse.json({ stored: true, done: true, isNew: age < 2 * 3600e3 });
}
