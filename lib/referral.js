// Invite friends. Server-only.
//   friend signs up with your link -> they get 3 days of Pro free
//   5 friends who actually play (3+ calls each) -> you get 1 month of Pro free
//   any friend who goes Pro -> you get 1 month of Pro free
// A month goes on as free Pro time, or as a $9 credit on the bill for members
// who already pay. Rewards are logged on the account so each is given once.
import crypto from "node:crypto";

export const FRIEND_DAYS = 3;
export const GOAL = 5;
export const ACTIVE_CALLS = 3;
const MONTH_CENTS = 900;

export const refCode = (id) => crypto.createHash("sha256").update(`tl-ref:${id}`).digest("hex").slice(0, 8);
export const findByCode = (db, code) => (code && /^[0-9a-f]{8}$/.test(code) ? db.users.find((u) => refCode(u.id) === code) : null);

export function extendPro(u, days, now = Date.now()) {
  const base = Math.max(now, u.proUntil ? new Date(u.proUntil).getTime() : 0);
  u.proUntil = new Date(base + days * 864e5).toISOString();
}

const active = (f) => (Array.isArray(f.pickem) ? f.pickem.length : 0) >= ACTIVE_CALLS;

// one free month: Pro time for free members, a bill credit for paying ones
async function giveMonth(u, reason) {
  u.refLog = [...(u.refLog || []), { at: new Date().toISOString(), reason }].slice(-50);
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (u.pro && u.stripeCustomer && key) {
    try {
      const r = await fetch(`https://api.stripe.com/v1/customers/${u.stripeCustomer}/balance_transactions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ amount: String(-MONTH_CENTS), currency: "usd", description: `TipLab referral: ${reason}` }),
      });
      if (r.ok) { u.refCredits = (u.refCredits || 0) + 1; return "credit"; }
    } catch { /* fall back to Pro time */ }
  }
  extendPro(u, 30);
  return "time";
}

/** After a friend's call: has their referrer reached the next 5? Mutates db users. */
export async function checkJoinGoal(db, friend) {
  if (!friend?.referredBy) return null;
  const ref = db.users.find((u) => u.id === friend.referredBy);
  if (!ref) return null;
  const n = db.users.filter((f) => f.referredBy === ref.id && active(f)).length;
  const due = Math.floor(n / GOAL) - (ref.refJoinMonths || 0);
  if (due <= 0) return null;
  ref.refJoinMonths = (ref.refJoinMonths || 0) + due;
  for (let i = 0; i < due; i++) await giveMonth(ref, `${GOAL} friends joined`);
  return ref.id;
}

/** After a friend's first payment. */
export async function rewardPaid(db, friend) {
  if (!friend?.referredBy || friend.refPaidRewarded) return null;
  const ref = db.users.find((u) => u.id === friend.referredBy);
  friend.refPaidRewarded = true;
  if (!ref) return null;
  await giveMonth(ref, "a friend went Pro");
  return ref.id;
}

export function referralStats(db, user) {
  const friends = db.users.filter((f) => f.referredBy === user.id);
  const act = friends.filter(active).length;
  return {
    code: refCode(user.id),
    joined: friends.length,
    active: act,
    toNext: GOAL - (act % GOAL),
    paid: friends.filter((f) => f.refPaidRewarded).length,
    months: (user.refLog || []).length,
  };
}
