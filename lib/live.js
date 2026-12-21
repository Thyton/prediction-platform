// What TipLab AI said before kickoff, keyed by game id, for the live
// scoreboard. Server-only. Locked picks stay hidden for those who can't see them.
import { getGames, getOutlook } from "./data";
import { gameCard, pickCards } from "./board";
import { SPORT_LABEL } from "./labels";

export function liveContext(user, { from = -8, to = 24 } = {}, now = Date.now()) {
  const outlook = getOutlook();
  const picks = new Map(pickCards(user, now).map((c) => [c.id, c]));
  const out = {};
  for (const g of getGames()) {
    const t = new Date(g.startsAt).getTime();
    if (!(t > now + from * 3600e3 && t < now + to * 3600e3)) continue;
    const c = picks.get(g.id) || gameCard(g, outlook.get(g.id), { unlocked: true });
    const top = c && !c.locked ? c.rows.find((r) => r.top) || c.rows[0] : null;
    out[g.id] = {
      id: g.id, href: `/p/${encodeURIComponent(g.id)}`, sport: g.sport,
      league: SPORT_LABEL[g.sport] || g.league, startsAt: g.startsAt, state: g.state,
      home: g.home, away: g.away, homeLogo: g.homeLogo || null, awayLogo: g.awayLogo || null,
      homeAbbr: g.homeAbbr || null, awayAbbr: g.awayAbbr || null,
      mapScore: g.mapScore || null,
      side: top?.key || null, label: top?.short || null, ai: top?.ai ?? null,
      pick: c?.kind === "pick", locked: Boolean(c?.locked),
    };
  }
  return out;
}
