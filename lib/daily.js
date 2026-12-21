// The free AI pick of the day: one call everyone can see, so there is always
// a reason to come back. An official TipLab pick when one is open; otherwise
// the AI's strongest call on a major game starting in the next 24 hours.
import { TIP_MIN_AI, TIP_MAX_SPLIT } from "./tiprule";
import { pickCards, gameCards } from "./board";
import { freePickId } from "./access";
import { allVenues } from "./venues";
import { gameInsight } from "./insight";

const TIER = { nfl: 4, nba: 4, ucl: 4, epl: 3, nhl: 3, laliga: 3, seriea: 3, bundesliga: 3, ligue1: 3, ncaaf: 2, ncaab: 2, mlb: 3, mls: 2 };

export function dailyPick(user, now = Date.now()) {
  const fid = freePickId(now);
  const official = fid && pickCards(user, now).find((c) => c.id === fid && !c.locked);
  if (official) return { kind: "pick", card: official, insight: gameInsight(official.id, { now }) };
  const venues = allVenues();
  const soon = gameCards({ now }).filter((c) => {
    const t = new Date(c.startsAt).getTime();
    return t > now + 15 * 60e3 && t < now + 24 * 3600e3 && !c.blind && c.rows.length === 2 && c.ai != null && c.ai >= TIP_MIN_AI && c.ai <= 0.9 && c.gap != null && Math.abs(c.gap) <= TIP_MAX_SPLIT;
  });
  if (!soon.length) return null;
  const score = (c) => (TIER[c.sport] || 1) * 10 + (venues[c.id] ? 5 : 0) + c.ai * 10;
  const card = soon.sort((a, b) => score(b) - score(a))[0];
  return { kind: "ai", card, insight: gameInsight(card.id, { now }) };
}
