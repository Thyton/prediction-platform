import { pickCards, sportsCards, eventCards } from "../../lib/board";
import { currentUser } from "../../lib/session";
import { isPro } from "../../lib/access";
import CardGrid from "../ui/card-grid";

// Every forecast in one place: picks, games and world events, filtered by topic.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Explore: every AI forecast · TipLab",
  description: "Sports, esports and world events with TipLab AI's chance next to the market's. Filter by league or topic.",
};

export default async function ExplorePage() {
  const user = await currentUser();
  const picks = pickCards(user).filter((c) => !c.result);
  const pickIds = new Set(picks.map((c) => c.id));
  const games = sportsCards(user).filter((c) => !pickIds.has(c.id) && !c.blind);
  const events = eventCards();
  const cards = [];
  for (let i = 0; i < Math.max(games.length, events.length); i++) {
    if (games[i]) cards.push(games[i]);
    if (events[i] && i % 2 === 0) cards.push(events[i]);
  }
  const placed = new Set(cards.map((c) => c.id));
  cards.push(...events.filter((e) => !placed.has(e.id)));
  return (
    <>
      <div className="page-head"><h1>Explore</h1><p>{picks.length + cards.length} forecasts · AI vs market</p></div>
      <CardGrid cards={[...picks, ...cards]} page={24} proEvery={isPro(user) ? 0 : 12} chips />
    </>
  );
}
