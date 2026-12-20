import { canSeePick } from "../../../lib/access";
import { read, write } from "../../../lib/store";
import { send, digestEmail, followedToday, digestAudience } from "../../../lib/email";
import { unsubUrl } from "../../../lib/unsub";
import { getLive, getRecord, topPicks } from "../../../lib/data";

// Morning digest to members who explicitly opted in. Called by the runner with
// the shared secret, so it can't be triggered by the public.
// Mass send is OFF unless DIGEST_LIVE=1 is set on the project (Marco's call):
// until then this answers with a dry run — who would get it and what it says.
export const dynamic = "force-dynamic";

export async function POST(req) {
  const secret = process.env.ALERT_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }
  // without the secret the unsubscribe links can't be signed — never mail then
  if (!secret) return Response.json({ sent: 0, reason: "no-secret" }, { status: 500 });
  const check = new URL(req.url).searchParams.get("check") === "1";
  const picks = getLive().picks || [];
  if (!check && !picks.length) return Response.json({ sent: 0, reason: "empty-board" });

  const record = getRecord().forward;
  const top = topPicks(8);
  const db = await read();
  // one per member per UTC day, whatever calls this and however often: the
  // runner's own date stamp does not survive between CI runs
  const today = new Date().toISOString().slice(0, 10);
  const audience = digestAudience(db.users);
  const to = audience.filter((u) => u.digestSentOn !== today).slice(0, 500);
  if (check) {
    // auth + audience check for the runner's log; sends nothing
    return Response.json({ ok: true, live: process.env.DIGEST_LIVE === "1", optedIn: audience.length, dueToday: to.length });
  }
  if (process.env.DIGEST_LIVE !== "1") {
    const m = digestEmail(top.slice(0, 3), record);
    return Response.json({ sent: 0, dryRun: true, wouldSend: to.length, subject: m.subject, text: m.text });
  }

  let sent = 0;
  for (const u of to) {
    const link = unsubUrl(u.id);
    // free members get the picks they may see (the free pick); Pro gets them all
    const theirs = (u.pro ? top : top.filter((p) => canSeePick(u, p))).slice(0, 3);
    const mail = digestEmail(theirs, record, link);
    mail.headers = { "List-Unsubscribe": `<${link}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
    const mine = followedToday(picks, u.teams);
    if (mine.length) {
      // a member's own teams come first — this is the bookmark loop paying off
      const line = mine.map((p) => `${p.match}`).join(", ");
      mail.subject = `${mine.length} pick${mine.length === 1 ? "" : "s"} on teams you follow`;
      mail.text = `You follow ${line}.

` + mail.text;
      mail.html = `<p style="font-family:system-ui,Arial,sans-serif;font-size:14px">You follow ${line.replace(/[&<>"]/g, "")}.</p>` + mail.html;
    }
    if ((await send({ to: u.email, ...mail })).sent) {
      sent++;
      u.digestSentOn = today;
      if (sent % 10 === 0) await write(db);
    }
  }
  if (sent) await write(db);
  return Response.json({ sent, of: to.length });
}
