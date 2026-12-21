import { currentUser } from "../../lib/session";
import { isPro } from "../../lib/access";
import { sportsCards } from "../../lib/board";
import { liveContext } from "../../lib/live";
import LiveScores from "../ui/livescores";
import GameGrid from "../ui/game-grid";

// Live: every game in play with its score, what the AI said before kickoff
// and whether that call is winning, then what starts next.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Live scores and AI calls · TipLab",
  description: "Every game in play, its score, and whether TipLab AI's pre-game call is winning.",
};

export default async function LivePage() {
  const user = await currentUser();
  const now = Date.now();
  const ctx = liveContext(user, { from: -30, to: 1 }, now);
  const soon = sportsCards(user, now).filter((c) => c.state !== "in" && new Date(c.startsAt).getTime() < now + 6 * 3600e3);
  return (
    <div className="live-page">
      <div className="page-head"><h1>Live</h1><p>Scores as they happen, next to what TipLab AI called before kickoff.</p></div>
      <LiveScores ctx={ctx} mode="page" />
      <section className="ls-sec">
        <div className="rail-head"><h2>Starting soon</h2></div>
        {soon.length ? <GameGrid cards={soon} page={12} pro={isPro(user)} /> : <p className="rc-empty">Nothing else starts in the next 6 hours.</p>}
      </section>
    </div>
  );
}
