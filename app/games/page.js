import { sportsCards } from "../../lib/board";
import { currentUser } from "../../lib/session";
import { isPro } from "../../lib/access";
import { GROUPS } from "../../lib/sports";
import { liveContext } from "../../lib/live";
import { CAT_ICONS, CAT_COLORS } from "../ui/caticons";
import LiveScores from "../ui/livescores";
import GameGrid from "../ui/game-grid";

// Every game TipLab tracks that is live or still to come, as cards. ?s= picks
// a sport group from the category rail (NFL, Soccer, Esports...).
export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }) {
  const s = (await searchParams)?.s;
  const label = GROUPS[s]?.label || "Sports";
  return {
    title: `${label}: AI odds on every game · TipLab`,
    description: `Every ${label === "Sports" ? "" : label + " "}game TipLab tracks, with TipLab AI's chance next to the market's. Live first, then by kickoff.`,
  };
}

const EMPTY = {
  esports: "Esports tips are coming soon. TipLab AI is learning CS2, Dota 2, LoL and Valorant teams from thousands of past matches, and goes live here once it passes the same tests as sports.",
};

export default async function GamesPage({ searchParams }) {
  const sp = await searchParams;
  const user = await currentUser();
  const group = GROUPS[sp?.s] ? sp.s : null;
  const all = sportsCards(user);
  const cards = group ? all.filter((c) => GROUPS[group].sports.includes(c.sport)) : all;
  const leagues = new Set(cards.map((c) => c.league));
  const initial = sp?.l && leagues.has(sp.l) ? sp.l : "all";
  const Ic = group && CAT_ICONS[group];
  const ctx = liveContext(user, { from: -6, to: 1 });
  if (group) for (const id of Object.keys(ctx)) if (!GROUPS[group].sports.includes(ctx[id].sport)) delete ctx[id];
  return (
    <>
      <div className="page-head sport-head">
        {Ic && <span className="sport-ic" style={{ "--c": CAT_COLORS[group] }}><Ic /></span>}
        <div>
          <h1>{initial !== "all" ? initial : group ? GROUPS[group].label : "Sports"}</h1>
          <p>{cards.length} {cards.length === 1 ? "game" : "games"} · the % is TipLab AI&apos;s chance, the ¢ is the price on Kalshi</p>
        </div>
      </div>
      <LiveScores ctx={ctx} mode="rail" />
      {cards.length ? (
        <GameGrid key={(group || "all") + initial} cards={cards} initial={initial} pro={isPro(user)} />
      ) : (
        <p className="rc-empty">{EMPTY[group] || "No games here right now. New ones land as they're scheduled."}</p>
      )}
    </>
  );
}
