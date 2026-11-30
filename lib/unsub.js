import crypto from "node:crypto";

// Signed one-click unsubscribe links for the digest. The signature is an HMAC
// of the member id under the server secret, so a link can only switch off the
// member it was mailed to and can't be guessed for anyone else.
const SITE = "https://tiplab.io";

function key() {
  const s = process.env.ALERT_SECRET || "";
  return s ? `${s}:digest-unsubscribe:v1` : "";
}

export function unsubToken(userId) {
  const k = key();
  if (!k || !userId) return "";
  return crypto.createHmac("sha256", k).update(String(userId)).digest("hex").slice(0, 40);
}

export function unsubUrl(userId) {
  const t = unsubToken(userId);
  return t ? `${SITE}/api/digest/unsubscribe?u=${encodeURIComponent(userId)}&t=${t}` : "";
}

export function unsubValid(userId, token) {
  const want = unsubToken(userId);
  const got = String(token || "");
  if (!want || got.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got));
}
