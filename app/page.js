import Link from "next/link";
import { getRecord, getGames, getSignals, getOutlookRecord } from "../lib/data";
import { getWorld, getWorldRecord, CATEGORY_LABEL, CATEGORY_ORDER } from "../lib/world";
import { openPicks, pickCard, gameCards, eventCards } from "../lib/board";
import { currentUser } from "../lib/session";
import { AnyCard } from "./ui/cards";
import { Board } from "./ui/client";
import LiveBoard from "./live-board";
import ScoreStrip from "./score-strip";

export const dynamic = "force-dynamic";

const HOME_GAMES = 60;

export default async function Home() {
  const record = getRecord();
  const games = getGames();
  const signals = getSignals();
  const world = getWorld();
  const worldRecord = getWorldRecord();
  const outlookRecord = getOutlookRecord();
  const user = await currentUser();

  const picks = openPicks().map(pickCard);
  const gameList = gameCards({ skip: new Set(picks.map((c) => c.id)) }).slice(0, HOME_GAMES);
  const events = eventCards();

  // "Top": the picks, then the biggest AI-versus-market gaps, sports and world
  // questions taking turns so the first screen shows the whole range.
  const sportsQ = [...picks, ...gameList.slice(0, 12)];
  const worldQ = events.filter((e) => e.locked).slice(0, 12);
  const top = [];
  for (let i = 0; i < Math.max(sportsQ.length, worldQ.length); i++) {
    if (sportsQ[i]) top.push(sportsQ[i]);
    if (worldQ[i]) top.push(worldQ[i]);
  }
  const topIds = new Set(top.map((c) => c.id));
  const sportCat = (c) => (c.sport === "esports" ? "esports" : "sports");
  const items = [
    ...top.map((c) => ({ c, isTop: true })),
    ...[...gameList, ...events].filter((c) => !topIds.has(c.id)).map((c) => ({ c, isTop: false })),
  ].map(({ c, isTop }) => ({
    key: c.id,
    cat: c.kind === "event" ? c.category : sportCat(c),
    also: [...(isTop ? ["top"] : []), ...(c.kind === "pick" ? ["picks"] : [])],
    node: <AnyCard c={c} />,
  }));
  const has = (cat) => items.some((i) => i.cat === cat || i.also.includes(cat));
  const cats = [
    ["top", "Top"],
    ...(picks.length ? [["picks", "Picks"]] : []),
    ["sports", "Sports"],
    ...(has("esports") ? [["esports", "Esports"]] : []),
    ...CATEGORY_ORDER.filter(has).map((c) => [c, CATEGORY_LABEL[c]]),
  ];

  const fwd = record.forward;
  const liveSeeds = games
    .filter((g) => g.state === "in")
    .slice(0, 24)
    .map((g) => ({
      id: g.id, sport: g.sport, league: g.league, home: g.home, away: g.away,
      homeAbbr: g.homeAbbr, awayAbbr: g.awayAbbr, homeLogo: g.homeLogo, awayLogo: g.awayLogo,
      hs: null, as_: null, state: g.state, startsAt: g.startsAt,
    }));

  return (
    <>
      <section className="intro">
        <div>
          <h1>AI odds on everything.</h1>
          <p>
            TipLab AI&apos;s chance next to the market&apos;s, for sports, esports and world events.{" "}
            <b>Locked before, graded in public.</b>
          </p>
        </div>
        <div className="pstats">
          <span className="pstat"><span className="dot" /><b>{games.length}</b> games</span>
          <span className="pstat"><b>{world.rows.length}</b> world questions</span>
          <span className="pstat"><b>{fwd.graded + worldRecord.graded + outlookRecord.graded}</b> graded</span>
        </div>
      </section>

      <Board
        items={items}
        cats={cats}
        empty={{ picks: "No open picks right now. Picks only go out when the AI beats the market by enough." }}
      />
      <p className="muted-note" style={{ marginTop: 14, textAlign: "center" }}>
        <Link href="/games">All {games.length} games</Link> · <Link href="/markets">All {world.rows.length} world questions</Link>
      </p>

      {liveSeeds.length > 0 && (
        <section className="sec">
          <div className="sec-head"><h2>Live now</h2><Link href="/games">All scores</Link></div>
          <div style={{ marginTop: 12 }}><ScoreStrip initial={liveSeeds} /></div>
          {signals.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <LiveBoard signals={signals} pro={Boolean(user?.pro)} signedIn={Boolean(user)} />
            </div>
          )}
        </section>
      )}

      <section className="sec">
        <div className="sec-head"><h2>How it works</h2><Link href="/method">The method</Link></div>
        <ol className="steps">
          <li><b>The market sets the line</b><span>Bookmaker odds for sports, crowd prices for world events.</span></li>
          <li><b>TipLab AI gives its own number</b><span>Team ratings for sports. A model reading the news for world events.</span></li>
          <li><b>Locked, then graded</b><span>Timestamped before it happens, scored after. Losses stay up.</span></li>
        </ol>
      </section>

      <section className="sec">
        <div className="sec-head"><h2>The record</h2><Link href="/record">Every result</Link></div>
        <div className="recband">
          <div><b>{fwd.graded}</b><span>picks graded</span></div>
          <div><b>{fwd.correct}–{fwd.wrong}</b><span>won, lost</span></div>
          <div><b>{outlookRecord.open + outlookRecord.graded}</b><span>game forecasts locked</span></div>
          <div><b>{worldRecord.open + worldRecord.graded}</b><span>world forecasts locked</span></div>
        </div>
      </section>

      <section className="cta-band">
        <div>
          <h2>Keep your own record against the AI</h2>
          <p>Track picks, make your own calls, see who&apos;s better. Free.</p>
        </div>
        <Link className="btn" href="/start">Start free</Link>
      </section>
    </>
  );
}
