import { recordLine } from "./labels";
// Outbound email. Uses Resend when RESEND_API_KEY is set; otherwise returns the
// message so the caller can surface it (beta mode: links are shown on screen).
const FROM = process.env.EMAIL_FROM || "TipLab <noreply@tiplab.io>";
// tiplab.io has no inbound mailbox, so a reply to the sender bounces. Point
// replies at a box that a human actually reads.
const REPLY_TO = process.env.EMAIL_REPLY_TO || "support@pinzak.com";

export function configured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function send({ to, subject, text, html, headers }) {
  if (!configured()) return { sent: false, reason: "no-provider" };
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, text, html, ...(headers ? { headers } : {}) }),
    });
    return { sent: r.ok, status: r.status };
  } catch (e) {
    return { sent: false, reason: String(e.message).slice(0, 120) };
  }
}

export function resetEmail(link, minutes) {
  return {
    subject: "Reset your TipLab password",
    text: `Someone asked to reset the password for this TipLab account.\n\nOpen this link to set a new one (valid ${minutes} minutes):\n${link}\n\nIf it wasn't you, ignore this email.`,
  };
}

export function welcomeEmail(link) {
  return {
    subject: "You're in — TipLab",
    text: `Your TipLab account is ready.\n\nToday's board: ${link}\n\nPicks are free during beta. We publish the price and the reasoning, then grade every result in public — including the losses.\n\nReply to this email any time.`,
  };
}

// Daily digest: what the desk published, so there is a reason to open the site.
export function digestEmail(picks, record, unsub = "") {
  // picks arrive already ranked (topPicks): the three strongest open picks.
  const top = picks.slice(0, 3);
  const SITE = "https://tiplab.io";
  const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const when = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
  };
  const line = recordLine(record);
  const item = (p, i) => {
    const pick = p.side === "home" ? p.home : p.away;
    const price = `${Number(p.price).toFixed(2)}${p.modelPriced ? " (model price)" : ""}`;
    return { pick, price, i: i + 1, url: `${SITE}/p/${encodeURIComponent(p.gameId)}`, p };
  };
  const rows = top.map(item);
  const text = [
    `Today's top ${rows.length} on the TipLab desk:`,
    "",
    ...rows.map((r) => `${r.i}. ${r.pick} @ ${r.price} — ${(r.p.modelProb * 100).toFixed(0)}% model\n   ${r.p.match} · ${when(r.p.startsAt)}\n   ${r.url}`),
    "",
    `${line}. Every pick is locked before kickoff and graded in public.`,
    `${SITE}/record`,
    "",
    "Tap Track on any pick to put it in your own record.",
    "",
    "You get this because you ticked \u201cEmail me the daily top 3\u201d.",
    `Unsubscribe in one click: ${unsub || `${SITE}/dashboard`}`,
  ].join("\n");
  const html = `<div style="font-family:system-ui,Arial,sans-serif;max-width:560px;color:#111">
<p style="font-size:15px;margin:0 0 12px">Today's top ${rows.length} on the TipLab desk</p>
${rows.map((r) => `<div style="border:1px solid #ddd;border-radius:10px;padding:12px 14px;margin:0 0 10px">
<div style="font-size:12px;color:#666">#${r.i} · ${esc(r.p.match)} · ${esc(when(r.p.startsAt))}</div>
<div style="font-size:16px;font-weight:700;margin:4px 0">${esc(r.pick)} @ ${esc(r.price)}</div>
<div style="font-size:13px;color:#444">Model ${(r.p.modelProb * 100).toFixed(0)}% · <a href="${r.url}">Track it →</a></div>
</div>`).join("\n")}
<p style="font-size:14px;margin:14px 0 4px"><b>${esc(line)}</b>. Every pick locked before kickoff, graded in public. <a href="${SITE}/record">See the record →</a></p>
<p style="font-size:12px;color:#888">You get this because you ticked “Email me the daily top 3”. <a href="${unsub || `${SITE}/dashboard`}" style="color:#888">Unsubscribe in one click</a>.</p>
</div>`;
  const first = rows[0];
  return {
    subject: first
      ? `Top ${rows.length} today: ${first.pick} @ ${Number(first.p.price).toFixed(2)}${rows.length > 1 ? ` + ${rows.length - 1} more` : ""}`
      : "Today's TipLab desk",
    text,
    html,
  };
}

// Picks that involve a team the member follows, for the digest's first line.
// Matching on the team name is enough: the collector writes the display name
// into every pick, and a team follow stores exactly that name.
export function followedToday(picks, teams) {
  const wanted = new Set((teams || []).map((t) => String(t.team || "").toLowerCase()));
  if (!wanted.size) return [];
  return picks.filter(
    (p) => wanted.has(String(p.home || "").toLowerCase()) || wanted.has(String(p.away || "").toLowerCase())
  );
}

// Who the digest may go to: verified members with an explicit, recorded
// opt-in. Silence is not consent — a member who never ticked the box is out.
export function digestAudience(users) {
  return (users || []).filter((u) => u.verified && u.digestOptIn === true && u.digest !== false);
}
