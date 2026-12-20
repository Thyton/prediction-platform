// Who sees which pick, and when.
//
// TipLab Pro sees every pick the moment it is locked. Everyone else sees one
// free pick a day (the next one to kick off), and every other pick at kickoff.
// Nothing is hidden from the record: lock time, price and result stay public,
// so the forward record can still be checked by anyone.
//
// Turn the paywall off with PICKS_PAYWALL=0 on the project (every pick free).
import { getLive } from "./data";

export const PAYWALL = process.env.PICKS_PAYWALL !== "0";

const started = (p, now) => new Date(p.startsAt).getTime() <= now;

/** The id of today's free pick: the open pick that kicks off next. */
export function freePickId(now = Date.now()) {
  const open = (getLive().picks || [])
    .filter((p) => !started(p, now) && !p.result)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  return open[0]?.gameId || null;
}

/** True when this person may see this pick's side and numbers now. */
export function canSeePick(user, p, now = Date.now(), free = freePickId(now)) {
  if (!PAYWALL) return true;
  if (user?.pro) return true;
  if (!p || p.result || started(p, now)) return true;
  return p.gameId === free;
}

export function isPro(user) {
  return Boolean(user?.pro);
}
