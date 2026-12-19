import Link from "next/link";
import { getWorld, getWorldRecord, CATEGORY_LABEL, CATEGORY_ORDER } from "../../lib/world";
import { eventCards } from "../../lib/board";
import { EventCard } from "../ui/cards";
import { Board } from "../ui/client";

// World events: politics, world affairs, the economy, crypto, tech, culture,
// science. The crowd's price comes from Polymarket; TipLab AI's number is a
// locked forecast from engine/forecast.py, graded when the question resolves.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "World events: AI odds next to the crowd · TipLab",
  description:
    "Politics, the economy, crypto, tech and culture. TipLab AI's chance next to the prediction-market crowd, locked with a timestamp and graded in public.",
};

export default function MarketsPage() {
  const world = getWorld();
  const rec = getWorldRecord();
  const cards = eventCards();
  const items = cards.map((c) => ({ key: c.id, cat: c.category, node: <EventCard c={c} /> }));
  const cats = [["all", "All"], ...CATEGORY_ORDER.filter((c) => cards.some((x) => x.category === c)).map((c) => [c, CATEGORY_LABEL[c]])];
  const withAi = cards.filter((c) => c.locked).length;

  return (
    <>
      <section className="intro">
        <div>
          <h1>World events</h1>
          <p>TipLab AI reads the news and gives its own chance, next to what the Polymarket crowd is paying.</p>
        </div>
        <div className="pstats">
          <span className="pstat"><b>{world.rows.length}</b> questions</span>
          <span className="pstat"><b>{withAi}</b> with an AI forecast</span>
          <span className="pstat"><b>{rec.graded}</b> graded</span>
        </div>
      </section>
      <Board items={items} cats={cats} page={30} />
      <p className="muted-note" style={{ marginTop: 18, textAlign: "center" }}>
        Crowd prices from Polymarket. TipLab offers no trading. <Link href="/record#world">World-events scorecard</Link>
      </p>
    </>
  );
}
