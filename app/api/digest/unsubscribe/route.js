import { read, write } from "../../../../lib/store";
import { unsubValid } from "../../../../lib/unsub";

// One-click unsubscribe from the daily digest.
// GET  (the link in the email)            -> switches it off, shows a page.
// POST (mail apps' List-Unsubscribe-Post) -> switches it off, plain 200.
// No sign-in needed; the signed token is the proof. Writes no cookies.
export const dynamic = "force-dynamic";

async function optOut(req) {
  const q = new URL(req.url).searchParams;
  const id = q.get("u") || "";
  if (!unsubValid(id, q.get("t"))) return { ok: false, status: 400 };
  const db = await read();
  const u = db.users.find((x) => x.id === id);
  if (!u) return { ok: true, status: 200 }; // account gone: nothing left to mail
  if (u.digestOptIn !== false || u.digest !== false) {
    u.digestOptIn = false;
    u.digest = false;
    u.digestOptOutAt = new Date().toISOString();
    await write(db);
  }
  return { ok: true, status: 200 };
}

function page(title, body, status) {
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<div style="font-family:system-ui,Arial,sans-serif;max-width:480px;margin:60px auto;padding:0 20px;color:#111;line-height:1.5">
<p style="font-weight:800;letter-spacing:2px">TIP<span style="color:#1aa37a">LAB</span></p>
<h1 style="font-size:22px">${title}</h1><p>${body}</p>
<p><a href="https://tiplab.io/">Back to the board →</a></p></div>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function GET(req) {
  const r = await optOut(req);
  if (!r.ok) return page("That link didn't work", "The unsubscribe link is incomplete or was changed. You can switch the daily email off from your dashboard instead.", 400);
  return page("You're unsubscribed", "You won't get the TipLab daily email any more. Changed your mind? Tick \u201cEmail me the daily board\u201d on your dashboard.", 200);
}

export async function POST(req) {
  const r = await optOut(req);
  return new Response(r.ok ? "unsubscribed" : "invalid link", { status: r.status });
}
