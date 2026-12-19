import { sportsCards } from "../../lib/board";
import { currentUser } from "../../lib/session";
import { isPro } from "../../lib/access";
import GameGrid from "../ui/game-grid";

// Every game TipLab is tracking that is live or still to come, as cards.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sports: AI odds on every game · TipLab",
  description: "Every game TipLab tracks, with TipLab AI's chance next to the market's. Live first, then by kickoff.",
};

export default async function GamesPage({ searchParams }) {
  const sp = await searchParams;
  const user = await currentUser();
  const cards = sportsCards(user);
  const leagues = new Set(cards.map((c) => c.league));
  const initial = sp?.l && leagues.has(sp.l) ? sp.l : "all";
  return (
    <>
      <div className="page-head">
        <h1>{initial === "all" ? "Sports" : initial}</h1>
        <p>TipLab AI&apos;s chance on {cards.length} games, next to the market&apos;s. Live games first, then by kickoff.</p>
      </div>
      <GameGrid key={initial} cards={cards} initial={initial} pro={isPro(user)} />
    </>
  );
}
