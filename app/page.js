import Link from "next/link";
import { getRecord } from "../lib/data";
import { pickCards, gameCards, eventCards, sportsCards, edgeList } from "../lib/board";
import { currentUser } from "../lib/session";
import { isPro } from "../lib/access";
import CardGrid from "./ui/card-grid";
import { LockIcon, pct } from "./ui/cards";
import { CATEGORY_LABEL } from "../lib/labels";
import { proofStats } from "../lib/proof";
import { gameStats, deckCards, XP, LEVELS } from "../lib/game";
import Deck from "./ui/deck";
import Recs from "./ui/recs";
import { DailyPick } from "./ui/insight";
import WhyTipLab from "./ui/why";
import { dailyPick } from "../lib/daily";
import LiveScores from "./ui/livescores";
import { liveContext } from "../lib/live";
import { redirect } from "next/navigation";
import { aiRecs } from "../lib/recs";
import { confidentCalls, aiParlays } from "../lib/parlay";
import { Calibration } from "./ui/analysis";

export const dynamic = "force-dynamic";

const TITLES = { picks: "TipLab picks", live: "Live now" };

function Arrow({ up }) {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {up ? <path d="M7 17L17 7M9 7h8v8" /> : <path d="M7 7l10 10M17 9v8H9" />}
    </svg>
  );
}

const sinceDay = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");

function ProofMini({ s }) {
  if (!s.graded) return null;
  return (
    <section className="side-box pm-box">
      <div className="side-head"><h2>Why TipLab AI</h2><Link href="/record">Record</Link></div>
      {s.confident.n >= 20 && (
        <div className="pm-big"><b>{Math.round(s.confident.rate * 100)}%</b><span>right when the AI is 70%+ sure<small>{s.confident.hits} of {s.confident.n} since {sinceDay(s.since)}</small></span></div>
      )}
      <Calibration rows={s.rows} />
      <div className="pf-key"><span><i className="k-said" />AI said</span><span><i className="k-hap" />Came true</span></div>
      <p className="side-note">{(s.graded + s.open).toLocaleString("en-US")} forecasts locked before kickoff. Never edited.</p>
    </section>
  );
}

function PicksBox({ picks, record, pro }) {
  const locked = picks.filter((c) => c.locked).length;
  return (
    <section className="side-box">
      <div className="side-head"><h2>TipLab picks</h2><Link href="/?c=picks">See all</Link></div>
      {picks.length === 0 && <p className="side-empty">No open picks right now.</p>}
      <ol className="rank">
        {picks.slice(0, 4).map((c, i) => (
          <li key={c.id}>
            <Link href={c.href} prefetch={false}>
              <span className="rk-n">{i + 1}</span>
              <span className="rk-t"><span className="rk-q">{c.title}</span><em>{c.league}</em></span>
              {c.locked ? (
                <span className="rk-v lock"><LockIcon size={13} /><small>Pro</small></span>
              ) : (
                <span className="rk-v"><b>{pct(c.ai)}</b><small className={c.result === "correct" ? "up" : c.result === "wrong" ? "down" : ""}>{c.result === "correct" ? "Won" : c.result === "wrong" ? "Lost" : c.state === "in" ? "Live" : c.free ? "Free" : "TipLab AI"}</small></span>
              )}
            </Link>
          </li>
        ))}
      </ol>
      {!pro && locked > 0 && (
        <Link className="btn btn-block" href="/pricing">Unlock {locked} {locked === 1 ? "pick" : "picks"} with Pro</Link>
      )}
      <p className="side-note">Record {record.correct}–{record.wrong}, every pick graded in public. <Link href="/record">See the record</Link></p>
    </section>
  );
}

function EdgesBox({ list }) {
  if (!list.length) return null;
  return (
    <section className="side-box">
      <div className="side-head"><h2>Biggest AI edges</h2><span className="side-sub">AI vs market</span></div>
      <ol className="rank">
        {list.map((c, i) => {
          const pts = Math.round((c.gap || 0) * 100);
          return (
            <li key={c.id}>
              <Link href={c.href} prefetch={false}>
                <span className="rk-n">{i + 1}</span>
                <span className="rk-t"><span className="rk-q">{c.kind === "event" ? c.title : `${c.topLabel} to win`}</span><em>{c.kind === "event" ? CATEGORY_LABEL[c.category] : c.league}</em></span>
                <span className="rk-v"><b>{pct(c.ai)}</b><small className={pts > 0 ? "up" : "down"}><Arrow up={pts > 0} />{Math.abs(pts)} pts</small></span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const cat = ["picks", "live"].includes(sp?.c) ? sp.c : "trending";
  const user = await currentUser();
  const pro = isPro(user);
  const record = getRecord().forward;
  const picks = pickCards(user);

  if (cat === "picks") {
    return (
      <div className="recs-page">
        <div className="page-head">
          <h1>Today&apos;s AI calls</h1>
          <p>{pro ? "Everything the AI recommends, the moment it locks." : "Free: the top 2 of each list. Pro: all of them."} Picks record {record.correct}–{record.wrong}. <Link href="/record">See every result</Link></p>
        </div>
        <Recs recs={aiRecs(user)} />
      </div>
    );
  }

  if (cat === "live") redirect("/live");

  const proof = proofStats();
  const stats = user ? gameStats(user) : null;
  const called = new Set((Array.isArray(user?.pickem) ? user.pickem : []).map((p) => p.gameId));
  const deck = deckCards(user, 30).filter((c) => !called.has(c.id));
  const top = confidentCalls(6);
  const nCalls = pro ? 0 : confidentCalls(50).length;
  const nParlays = pro ? 0 : aiParlays().length;
  return (
    <>
      <LiveScores ctx={liveContext(user, { from: -6, to: 1 })} mode="rail" />
      <DailyPick daily={dailyPick(user)} />
      {!pro && nCalls > 2 && (
        <Link className="k-upsell" href="/pricing" prefetch={false}>
          <span>Pro today: <b>{nCalls} AI calls</b>{nParlays > 0 && <> · <b>{nParlays} AI parlays</b></>}</span>
          <span className="k-up-cta">Unlock</span>
        </Link>
      )}
      <section className="home2">
        <div className="h2-main">
          <div className="sec-row k-sec">
            <h2>Top AI calls</h2>
            <div className="sec-links"><Link href="/games">All games</Link></div>
          </div>
          <p className="k-legend">The % is TipLab AI&apos;s chance. The ¢ is the price on Kalshi: a winning share pays $1.</p>
          <CardGrid cards={top} page={6} />
          <div className="sec-row k-sec">
            <h2>Play: call today&apos;s games</h2>
          </div>
          <Deck
            items={deck}
            signedIn={Boolean(user)}
            pro={pro}
            stats={stats && { xp: stats.xp, streak: stats.streak, today: stats.today }}
            points={XP}
            levels={LEVELS}
          />
        </div>
        <aside className="h2-side">
          <PicksBox picks={picks} record={record} pro={pro} />
          <EdgesBox list={edgeList(3)} />
          <ProofMini s={proof} />
        </aside>
      </section>
      <WhyTipLab />
      <div className="sec-row k-sec">
        <h2>World events</h2>
        <div className="sec-links"><Link href="/markets">See all</Link></div>
      </div>
      <CardGrid cards={eventCards().filter((e) => e.locked).slice(0, 6)} page={6} />
    </>
  );
}
