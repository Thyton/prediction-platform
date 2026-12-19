import Link from "next/link";
import { getRecord } from "../lib/data";
import { pickCards, gameCards, eventCards, sportsCards, edgeList, featured } from "../lib/board";
import { currentUser } from "../lib/session";
import { isPro } from "../lib/access";
import CardGrid from "./ui/card-grid";
import ProbChart from "./ui/chart";
import { Crest, Edge, LockIcon, pct } from "./ui/cards";
import { LocalTime } from "./ui/client";
import { CATEGORY_LABEL } from "../lib/labels";

export const dynamic = "force-dynamic";

const TITLES = { picks: "TipLab picks", live: "Live now" };

function Featured({ f }) {
  if (!f) return null;
  const c = f.card;
  const top = c.rows.find((r) => r.top) || c.rows[0];
  return (
    <Link className="feat" href={c.href} prefetch={false}>
      <div className="feat-main">
        <div className="mc-meta">
          <span className="lg">{c.league}</span><span className="dot" /><LocalTime iso={c.startsAt} mode="short" />
          {c.kind === "pick" && <span className="st pick">{c.free ? "Free pick" : "TipLab pick"}</span>}
        </div>
        <h2 className="feat-title">{c.rows.filter((r) => r.key !== "draw").map((r) => r.label).join(" vs ")}</h2>
        <div className="feat-rows">
          {c.rows.map((r) => (
            <div key={r.key} className={"feat-row" + (r.top ? " top" : "")}>
              {r.key === "draw" ? <span className="crest draw">=</span> : <Crest logo={r.logo} abbr={r.abbr} label={r.label} size={30} />}
              <span className="nm">{r.label}</span>
              <span className="pc">{pct(r.ai)}</span>
            </div>
          ))}
        </div>
        <div className="feat-stats">
          <div><b className="ai">{pct(top.ai)}</b><span>TipLab AI</span></div>
          <div><b>{pct(top.mk)}</b><span>Market</span></div>
          <div><Edge gap={c.gap} /></div>
        </div>
      </div>
      <div className="feat-chart">
        {f.series ? (
          <>
            <ProbChart series={f.series} ai={top.ai} height={250} />
            <div className="chart-key"><span><i className="l-mk" />Market, {top.label}</span><span><i className="l-ai" />TipLab AI, locked</span></div>
          </>
        ) : (
          <div className="feat-big"><b>{pct(top.ai)}</b><span>TipLab AI on {top.label}</span></div>
        )}
      </div>
    </Link>
  );
}

function Edges({ list }) {
  if (!list.length) return null;
  return (
    <section>
      <div className="sec-row"><h2>Biggest AI edges</h2><div className="sec-links"><span className="sec-note">Where TipLab AI and the market disagree most</span></div></div>
      <div className="edge-strip">
        {list.map((c) => {
          const word = c.kind === "event" ? "Crowd" : "Market";
          const mk = c.kind === "event" ? c.mkLock ?? c.mk : c.mk;
          return (
            <Link key={c.id} className="ecard" href={c.href} prefetch={false}>
              <span className="ec-meta">{c.kind === "event" ? CATEGORY_LABEL[c.category] : c.league}</span>
              <span className="ec-t">{c.kind === "event" ? c.title : `${c.topLabel} to win`}</span>
              <span className="ec-nums">
                <span><b className="ai">{pct(c.ai)}</b>TipLab AI</span>
                <span><b>{pct(mk)}</b>{word}</span>
                <Edge gap={c.gap} word={word.toLowerCase()} />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function Side({ picks, record, pro }) {
  const visible = picks.filter((c) => !c.locked);
  const locked = picks.length - visible.length;
  return (
    <aside className="rail">
      <section className="side-box">
        <div className="side-head"><h2>TipLab picks</h2><Link href="/?c=picks">All</Link></div>
        {picks.length === 0 && <p className="side-empty">No open picks. They go out when the AI beats the market by enough.</p>}
        <ol className="side-list">
          {picks.slice(0, 4).map((c) => (
            <li key={c.id}>
              <Link href={c.href} prefetch={false}>
                <span className="sl-t">{c.locked ? c.title : c.title}</span>
                {c.locked ? <span className="sl-lock"><LockIcon size={12} /> Pro</span> : <span className="sl-v">{pct(c.ai)}</span>}
              </Link>
            </li>
          ))}
        </ol>
        {!pro && locked > 0 && (
          <Link className="btn btn-block" href="/pricing">Unlock {locked} {locked === 1 ? "pick" : "picks"} with Pro</Link>
        )}
        <p className="side-note" style={{ marginTop: "auto" }}>Record {record.correct}–{record.wrong} · every pick graded in public · <Link href="/record">see all</Link></p>
      </section>
    </aside>
  );
}

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const cat = ["picks", "live"].includes(sp?.c) ? sp.c : "trending";
  const user = await currentUser();
  const pro = isPro(user);
  const record = getRecord().forward;
  const picks = pickCards(user);

  if (cat !== "trending") {
    const cards = cat === "picks" ? picks : sportsCards(user).filter((c) => c.state === "in");
    return (
      <>
        <div className="page-head">
          <h1>{TITLES[cat]}</h1>
          {cat === "picks" && (
            <p>
              Picks go out only when TipLab AI beats the market by enough. {pro ? "You see every pick the moment it locks." : "One pick a day is free. Pro sees the rest the moment they lock."}{" "}
              Record {record.correct}–{record.wrong}, <Link href="/record">every result in public</Link>.
            </p>
          )}
        </div>
        <CardGrid
          cards={cards}
          proEvery={!pro && cat === "picks" ? 3 : 0}
          empty={cat === "picks" ? "No open picks right now. They go out when the AI beats the market by enough." : "Nothing in play right now."}
        />
      </>
    );
  }

  const f = featured(user);
  const games = gameCards().filter((c) => c.id !== f?.card.id).slice(0, 40);
  const events = eventCards();
  // trending: picks first, then sports and world taking turns
  const sportsQ = [...picks.filter((c) => c.id !== f?.card.id), ...games];
  const worldQ = events.filter((e) => e.locked);
  const cards = [];
  for (let i = 0; i < Math.max(sportsQ.length, worldQ.length); i++) {
    if (sportsQ[i]) cards.push(sportsQ[i]);
    if (worldQ[i]) cards.push(worldQ[i]);
  }
  cards.push(...events.filter((e) => !e.locked));

  return (
    <>
      <section className="top-row">
        <Featured f={f} />
        <Side picks={picks} record={record} pro={pro} />
      </section>
      <Edges list={edgeList(4)} />
      <div className="sec-row">
        <h2>All forecasts</h2>
        <div className="sec-links">
          <Link href="/games">Sports</Link>
          <Link href="/markets">World events</Link>
        </div>
      </div>
      <CardGrid cards={cards} page={24} proEvery={pro ? 0 : 12} />
    </>
  );
}
