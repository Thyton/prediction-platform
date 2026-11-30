import { read } from "../../../lib/store";
import { send, digestEmail, followedToday } from "../../../lib/email";
import { getLive, getRecord, topPicks } from "../../../lib/data";

// Morning digest to members who haven't opted out. Called by the runner with
// the shared secret, so it can't be triggered by the public.
// Mass send is OFF unless DIGEST_LIVE=1 is set on the project (Marco's call):
// until then this answers with a dry run — who would get it and what it says.
export const dynamic = "force-dynamic";

export async function POST(req) {
  const secret = process.env.ALERT_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }
  const picks = getLive().picks || [];
  if (!picks.length) return Response.json({ sent: 0, reason: "empty-board" });

  const record = getRecord().forward;
  const top = topPicks(3);
  const db = await read();
  const to = db.users.filter((u) => u.verified && u.digest !== false).slice(0, 500);
  if (process.env.DIGEST_LIVE !== "1") {
    const m = digestEmail(top, record);
    return Response.json({ sent: 0, dryRun: true, wouldSend: to.length, subject: m.subject, text: m.text });
  }

  let sent = 0;
  for (const u of to) {
    const mail = digestEmail(top, record);
    const mine = followedToday(picks, u.teams);
    if (mine.length) {
      // a member's own teams come first — this is the bookmark loop paying off
      const line = mine.map((p) => `${p.match}`).join(", ");
      mail.subject = `${mine.length} pick${mine.length === 1 ? "" : "s"} on teams you follow`;
      mail.text = `You follow ${line}.

` + mail.text;
      mail.html = `<p style="font-family:system-ui,Arial,sans-serif;font-size:14px">You follow ${line.replace(/[&<>"]/g, "")}.</p>` + mail.html;
    }
    if ((await send({ to: u.email, ...mail })).sent) sent++;
  }
  return Response.json({ sent, of: to.length });
}
