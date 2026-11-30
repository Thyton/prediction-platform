import { digestEmail, digestAudience } from "../../../../../lib/email";
import { getRecord, topPicks } from "../../../../../lib/data";
import { read } from "../../../../../lib/store";

// Read-only preview of tomorrow's digest with today's data. Sends nothing.
// GET /api/admin/digest-preview/<ADMIN_KEY>            -> the HTML email
// GET /api/admin/digest-preview/<ADMIN_KEY>?format=json -> subject, text, recipient count
export const dynamic = "force-dynamic";

export async function GET(req, ctx) {
  const { key } = (await ctx?.params) || {};
  if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const mail = digestEmail(topPicks(3), getRecord().forward, "https://tiplab.io/api/digest/unsubscribe?u=PREVIEW&t=PREVIEW");
  if (new URL(req.url).searchParams.get("format") === "json") {
    const db = await read();
    const audience = digestAudience(db.users).length;
    return Response.json({ subject: mail.subject, text: mail.text, audience, live: process.env.DIGEST_LIVE === "1" });
  }
  return new Response(`<!doctype html><title>${mail.subject.replace(/[<>&]/g, "")}</title>${mail.html}`, {
    headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}
