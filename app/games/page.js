import { getGames, SPORT_LABEL } from "../../lib/data";
import GamesExplore from "../games-explore";
import ScoreStrip from "../score-strip";
import { byKickoff } from "../../lib/labels";

// Standalone every-game browser. The homepage carries the same component inside
// a tab, but that is hidden until the tab is clicked — this route is linkable,
// indexable and reaches the whole tracked slate.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "All games — TipLab",
  description: "Every fixture TipLab is tracking, filterable by competition, with the current market price.",
};

export default function GamesPage() {
  const games = getGames();
  // only the fields the list renders — the full ESPN record is heavy
  const rows = byKickoff(games).map((g) => ({
    id: g.id,
    sport: g.sport,
    league: g.league,
    match: g.match,
    startsAt: g.startsAt,
    state: g.state,
    price: g.markets?.h2h ? Number(g.markets.h2h.bestOdds) : null,
    books: g.markets?.h2h ? String(g.markets.h2h.bookCount) : null,
    oddsSource: g.markets?.h2h?.source || null,
    home: g.home,
    away: g.away,
    homeId: g.homeId,
    awayId: g.awayId,
    homeAbbr: g.homeAbbr,
    awayAbbr: g.awayAbbr,
    homeLogo: g.homeLogo,
    awayLogo: g.awayLogo,
  }));

  return (
    <>
      <section className="hero narrow" style={{ paddingBottom: 18 }}>
        <p className="eyebrow">EVERY FIXTURE</p>
        <h1>What we are watching</h1>
        <p className="lede">
          Every game the desk tracks, across {new Set(games.map((g) => g.sport)).size} competitions —
          live scores first, then everything on today's slate. Filter by sport or jump to a team.
        </p>
      </section>
      <section>
        <ScoreStrip />
        <GamesExplore games={rows} />
      </section>
    </>
  );
}
