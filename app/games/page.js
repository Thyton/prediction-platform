import { getGames } from "../../lib/data";
import { sportsCards } from "../../lib/board";
import GameGrid from "../ui/game-grid";

// Every game TipLab is tracking that is live or still to come, as cards.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sports: AI odds on every game · TipLab",
  description: "Every game TipLab tracks, with TipLab AI's chance next to the market's. Live first, then by kickoff.",
};

export default function GamesPage() {
  const games = getGames();
  const cards = sportsCards();
  const live = cards.filter((c) => c.state === "in").length;
  return (
    <>
      <section className="intro">
        <div>
          <h1>Sports</h1>
          <p>TipLab AI&apos;s chance on every game, next to the market&apos;s. Tap one for the breakdown and make your own call.</p>
        </div>
        <div className="pstats">
          {live > 0 && <span className="pstat"><span className="dot" style={{ background: "var(--live)", boxShadow: "0 0 0 3px rgba(255,77,77,.2)" }} /><b>{live}</b> live</span>}
          <span className="pstat"><b>{cards.length}</b> games with AI odds</span>
          <span className="pstat"><b>{new Set(games.map((g) => g.sport)).size}</b> competitions</span>
        </div>
      </section>
      <GameGrid cards={cards} />
    </>
  );
}
