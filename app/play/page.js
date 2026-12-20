import { currentUser } from "../../lib/session";
import { gameStats, deckCards, XP, LEVELS } from "../../lib/game";
import { isPro } from "../../lib/access";
import Deck from "../ui/deck";

// Beat the AI: the swipe deck on its own page. Right = with the AI, left =
// against it. Points for every call, more for being right, a bonus for being
// right against the AI.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Beat the AI · TipLab",
  description: "Swipe through today's games. Go with TipLab AI or against it, keep your streak, climb the levels.",
};

export default async function PlayPage() {
  const user = await currentUser();
  const stats = user ? gameStats(user) : null;
  const called = new Set((Array.isArray(user?.pickem) ? user.pickem : []).map((p) => p.gameId));
  const deck = deckCards(user, 30).filter((c) => !called.has(c.id));
  return (
    <div className="play-solo">
      <Deck items={deck} signedIn={Boolean(user)} pro={isPro(user)} stats={stats && { xp: stats.xp, streak: stats.streak, today: stats.today }} points={XP} levels={LEVELS} title="Beat the AI" />
      <section className="play-how" aria-label="Scoring">
        <div><b>+{XP.call}</b><span>Every call</span></div>
        <div><b>+{XP.right}</b><span>Get it right</span></div>
        <div className="hl"><b>+{XP.beatAi}</b><span>Right against the AI</span></div>
      </section>
    </div>
  );
}
