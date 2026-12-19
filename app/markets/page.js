import Link from "next/link";
import { getWorldRecord, CATEGORY_LABEL, CATEGORY_ORDER } from "../../lib/world";
import { eventCards } from "../../lib/board";
import CardGrid from "../ui/card-grid";

// World events: politics, world affairs, the economy, crypto, tech, culture,
// science. The crowd's price comes from Polymarket; TipLab AI's number is a
// locked forecast from engine/forecast.py, graded when the question resolves.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "World events: AI odds next to the crowd · TipLab",
  description:
    "Politics, the economy, crypto, tech and culture. TipLab AI's chance next to the prediction-market crowd, locked with a timestamp and graded in public.",
};

export default async function MarketsPage({ searchParams }) {
  const sp = await searchParams;
  const all = eventCards();
  const cats = CATEGORY_ORDER.filter((c) => all.some((x) => x.category === c));
  const cat = cats.includes(sp?.c) ? sp.c : "all";
  const cards = cat === "all" ? all : all.filter((c) => c.category === cat);
  const rec = getWorldRecord();
  return (
    <>
      <div className="page-head">
        <h1>{cat === "all" ? "World events" : CATEGORY_LABEL[cat]}</h1>
        <p>TipLab AI reads the news and gives its own chance, next to the Polymarket crowd. {rec.graded ? `${rec.graded} graded so far.` : "Graded when each question resolves."}</p>
      </div>
      <div className="chips">
        <Link href="/markets" className={cat === "all" ? "on" : ""}>All</Link>
        {cats.map((c) => <Link key={c} href={`/markets?c=${c}`} className={cat === c ? "on" : ""}>{CATEGORY_LABEL[c]}</Link>)}
      </div>
      <CardGrid key={cat} cards={cards} page={30} />
    </>
  );
}
