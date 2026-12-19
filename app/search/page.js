import { searchAll } from "../../lib/board";
import { currentUser } from "../../lib/session";
import CardGrid from "../ui/card-grid";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search · TipLab" };

export default async function SearchPage({ searchParams }) {
  const sp = await searchParams;
  const q = String(sp?.q || "").slice(0, 80);
  const user = await currentUser();
  const cards = searchAll(q, user);
  return (
    <>
      <div className="page-head">
        <h1>{q ? `Results for "${q}"` : "Search"}</h1>
        <p>{q ? `${cards.length} ${cards.length === 1 ? "match" : "matches"} across games and world events.` : "Search teams, leagues and questions."}</p>
      </div>
      <form className="search search-page" action="/search" role="search">
        <input name="q" type="search" defaultValue={q} placeholder="Search teams, leagues, questions" aria-label="Search" autoFocus />
      </form>
      {q && <CardGrid cards={cards} empty="No matches. Try a team, a league or a word from a question." />}
    </>
  );
}
