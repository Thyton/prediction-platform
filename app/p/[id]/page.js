import Link from "next/link";
import { tipFor, TipBox } from "../../ui/tip";
import { notFound } from "next/navigation";
import { findForecast, gameCards, marketSeries, pickCards } from "../../../lib/board";
import { SPORT_LABEL, DRAW_SPORTS, whyLine, CATEGORY_LABEL } from "../../../lib/labels";
import { currentUser } from "../../../lib/session";
import { isPro } from "../../../lib/access";
import { isFollowing } from "../../../lib/userstats";
import { LocalTime } from "../../ui/client";
import { Crest, CatIcon, GameCard, Edge, LockIcon, Move, money, pct } from "../../ui/cards";
import ProbChart from "../../ui/chart";
import FollowButton from "../../follow-button";
import ShareButton from "../../share-button";
import PickemButtons from "../../pickem-buttons";
import Analysis from "../../ui/analysis";
import TradePanel from "../../ui/trade";
import TrustPanel from "../../ui/trust";
import { IntegrityPanel } from "../../ui/insight";
import { gameInsight } from "../../../lib/insight";
import { AppsRow } from "../../ui/apps";
import { venuesFor } from "../../../lib/venues";
import { trackFor, confidence } from "../../../lib/proof";
import { getOutlook, getGames } from "../../../lib/data";

const NO_HOME = new Set(["esports", "atp", "wta", "ufc"]);

// One forecast: the page every card opens, and the landing page for a shared
// link. A pick, TipLab AI's number on a game, or a world question.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const hit = findForecast(decodeURIComponent(id), null);
  if (!hit) return { title: "Forecast not found · TipLab" };
  const c = hit.card;
  const title = hit.kind === "event" ? hit.raw.title : c?.title || `${hit.raw.away} at ${hit.raw.home}`;
  const nums = c && c.ai != null ? `TipLab AI ${pct(c.ai)}${c.mk != null ? `, ${hit.kind === "event" ? "crowd" : "market"} ${pct(c.mk)}` : ""}. ` : "";
  return { title: `${title} · TipLab`, description: `${nums}Locked before it happens, graded in public.` };
}

function Outcomes({ rows, word, now = false }) {
  const priced = rows.some((r) => r.px != null);
  const mkWord = word === "crowd" ? "Crowd" : "Market";
  return (
    <section className="panel">
      <h2>Outcomes</h2>
      <div className={"xt" + (priced ? " priced" : "")}>
        <div className="xt-r xt-h"><span /><span>TipLab AI</span>{priced ? <span>Price now</span> : <span>{mkWord}{now ? " now" : ""}</span>}</div>
        {rows.map((r) => (
          <div className={"xt-r" + (r.top ? " lead" : "")} key={r.key}>
            <div className="ol">
              {r.logo !== undefined && (r.key === "draw" ? <span className="crest draw">=</span> : <Crest logo={r.logo} abbr={r.abbr} label={r.label} color={r.color} />)}
              <span>{r.label}</span>
            </div>
            <b className="xt-ai">{pct(r.ai)}</b>
            {!priced && <span className="xt-mk">{pct(r.mk)}</span>}
            {priced && (
              <span className={"px" + (r.px != null && r.ai != null && r.ai - r.px >= 0.03 ? " val" : "")}>
                {r.px != null ? `${Math.round(r.px * 100)}¢` : "–"}<Move v={r.mv} />
              </span>
            )}
          </div>
        ))}
      </div>
      {priced && <p className="xt-note">Price: what one share pays $1 if it happens, on {rows.find((r) => r.venue)?.venue}. ▲▼ is the move since TipLab AI locked.</p>}
    </section>
  );
}

function ProPanel() {
  return (
    <section className="panel pro-panel">
      <div className="pro-tag"><LockIcon size={12} /> TipLab Pro</div>
      <h3>Every AI call, every day</h3>
      <ul>
        <li>All of today&apos;s AI calls, not just 2</li>
        <li>Every TipLab pick the moment it locks</li>
        <li>Daily AI parlays, every leg</li>
        <li>Cancel any time</li>
      </ul>
      <Link className="btn btn-block" href="/pricing" prefetch={false}>Get Pro · from $6.58 a month</Link>
    </section>
  );
}

function eventWhy(row) {
  const f = row.forecast;
  if (!f) return "Crowd price only for now. TipLab AI hasn't locked a number on this one yet.";
  const withAi = row.outcomes.filter((o) => o.ai != null);
  const lead = withAi.reduce((a, b) => (b.ai > a.ai ? b : a), withAi[0]);
  if (!lead) return "";
  const pts = Math.round((lead.ai - lead.crowd) * 100);
  const on = row.kind === "multi" ? ` on ${lead.label}` : "";
  const read = f.headlines ? ` It read ${f.headlines} recent ${f.headlines === 1 ? "headline" : "headlines"} before locking.` : "";
  if (pts === 0) return `TipLab AI agrees with the crowd${on}.${read}`;
  return `TipLab AI is ${Math.abs(pts)} ${Math.abs(pts) === 1 ? "point" : "points"} ${pts > 0 ? "above" : "below"} the crowd${on}.${read}`;
}

function tradeUrl(c) {
  if (!c.sourceSlug || c.source !== "polymarket") return null;
  const ref = process.env.POLYMARKET_REF ? `?${process.env.POLYMARKET_REF}` : "";
  return `https://polymarket.com/event/${c.sourceSlug}${ref}`;
}

export default async function ForecastPage({ params }) {
  const { id } = await params;
  const user = await currentUser();
  const pro = isPro(user);
  const hit = findForecast(decodeURIComponent(id), user);
  if (!hit) notFound();
  const c = hit.card;

  // ── a world question ──
  if (hit.kind === "event") {
    const row = hit.raw;
    const f = row.forecast;
    const rows = c.outcomes.map((o) => ({ key: o.id, label: o.label, ai: o.ai, mk: o.crowd }));
    const trade = tradeUrl(c);
    const aiCall = c.ai != null ? (

              <section className="panel ai-call">
                <span className="an-tag">TipLab AI predicts</span>
                <div className="ac-pick"><b>{c.binary ? (c.ai >= 0.5 ? "Yes" : "No") : c.focusLabel}</b><span>{pct(c.binary ? Math.max(c.ai, 1 - c.ai) : c.ai)}</span></div>
                {c.mk != null && (
                  <p className="ac-vs">Crowd now {pct(c.binary && c.ai < 0.5 ? 1 - c.mk : c.mk)}. {Math.abs(Math.round((c.ai - c.mk) * 100)) >= 3
                    ? `TipLab AI is ${Math.abs(Math.round((c.ai - c.mk) * 100))} points ${c.ai > c.mk ? "higher" : "lower"} on ${c.binary ? "Yes" : c.focusLabel}.`
                    : "TipLab AI and the crowd agree."}</p>
                )}
                <details className="ac-trade">
                  <summary>Trade it in your app <span>Optional</span></summary>
                  {trade && <a className="app-chip" style={{ "--c": "#4c82fb" }} href={trade} target="_blank" rel="sponsored noopener"><i />Polymarket</a>}
                  <AppsRow venues={trade ? [{ key: "pm", url: trade }] : []} match={row.title} />
                  <p className="muted-s">You trade in your own account. TipLab never holds your money.</p>
                </details>
              </section>
    ) : null;
    return (
      <article className="dp">
        <nav className="crumbs"><Link href="/markets">World events</Link><span>›</span><Link href={`/markets?c=${row.category}`}>{CATEGORY_LABEL[row.category]}</Link></nav>
        <div className="dp-grid">
          <div className="dp-main">
            <header className="dp-head">
              <CatIcon category={row.category} big />
              <div>
                <h1>{row.title}</h1>
                <div className="dp-meta">
                  {c.volume ? <span>{money(c.volume)} vol</span> : null}
                  <span>Ends <LocalTime iso={row.endsAt} mode="date" /></span>
                  {f && <span>Locked <LocalTime iso={f.lockTs} /></span>}
                </div>
              </div>
            </header>
            {c.ai != null ? (
              <Analysis
                label={c.binary ? "Yes" : c.focusLabel}
                ai={c.ai}
                mk={c.mkLock ?? c.mk}
                word="crowd"
                vsLabel={c.mkLock != null ? "Crowd at lock" : "Crowd"}
                conf={confidence(c.binary ? Math.max(c.ai, 1 - c.ai) : c.ai)}
                track={null}
                inputs={[
                  ...(f?.headlines ? [{ icon: "news", text: `Read ${f.headlines} recent headlines` }] : []),
                  { icon: "price", text: "Crowd price from Polymarket" },
                  { icon: "lock", text: "Locked with a timestamp, graded when it resolves" },
                ]}
              />
            ) : (
              <section className="panel"><p>{eventWhy(row)}</p></section>
            )}
            {aiCall && <div className="only-mob">{aiCall}</div>}
            <Outcomes rows={rows} word="crowd" now />
            {f && f.sources.length > 0 && (
              <section className="panel">
                <h2>Headlines it read</h2>
                <ul className="srcs2">
                  {f.sources.map((s) => (
                    <li key={s.url}><a href={s.url} target="_blank" rel="nofollow noopener noreferrer">{s.title}</a>{s.source && <small>{s.source}</small>}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <aside className="dp-side">
            {aiCall && <div className="only-desk">{aiCall}</div>}
            {c.ai == null && trade && (
              <section className="panel">
                <h2>Trade this question</h2>
                <a className="btn btn-block" href={trade} target="_blank" rel="sponsored noopener">Open on Polymarket</a>
              </section>
            )}
            <TrustPanel world />
            <section className="panel">
              <ShareButton path={`/p/${encodeURIComponent(row.id)}`} text={`${row.title} TipLab AI ${pct(c.ai)}, crowd ${pct(c.mk)}`} />
            </section>
            {!pro && <ProPanel />}
          </aside>
        </div>
      </article>
    );
  }

  // ── a game or a pick ──
  const g = hit.raw;
  const isPick = hit.kind === "pick";
  const locked = Boolean(hit.locked);
  const graded = isPick && ["correct", "wrong", "push"].includes(g.result);
  const sport = g.sport;
  const gid = c?.id || g.id || g.gameId;
  const upcoming = new Date(g.startsAt).getTime() > Date.now();
  const following = isPick && isFollowing(user, g.gameId);
  const rows = c ? c.rows : [];
  const top = rows.find((r) => r.top) || rows[0];
  const series = !locked && top ? marketSeries(gid, top.key) : null;
  const free = isPick && !locked ? null : pickCards(user).find((p) => p.free && !p.locked);
  const more = gameCards().filter((x) => x.sport === sport && x.id !== gid).slice(0, 3);
  const title = DRAW_SPORTS.has(sport) ? `${g.home} vs ${g.away}` : `${g.away} at ${g.home}`;
  const ol = getOutlook().get(gid);
  const fixture = getGames().find((x) => x.id === gid);
  const books = Number(fixture?.markets?.h2h?.bookCount || g.bookCount || 0) || 0;
  const depth = ol?.depth || null;
  const insight = gameInsight(gid);
  const inputs = [
    { icon: "price", text: books ? `Prices from ${books} ${books === 1 ? "bookmaker" : "bookmakers"}` : "Market prices" },
    { icon: "rating", text: depth ? `Team ratings from ${depth}+ games each` : "Team ratings from every result" },
    ...(NO_HOME.has(sport) ? [] : [{ icon: "home", text: `Home advantage, tuned for ${SPORT_LABEL[sport] || g.league}` }]),
    { icon: "lock", text: "Locked before kickoff, can't be edited" },
  ];

  return (
    <article className="dp">
      <nav className="crumbs"><Link href="/games">Sports</Link><span>›</span><Link href={`/games?l=${encodeURIComponent(SPORT_LABEL[sport] || g.league)}`}>{SPORT_LABEL[sport] || g.league}</Link></nav>
      <div className="dp-grid">
        <div className="dp-main">
          <header className="dp-head">
            <div className="dp-logos">
              {(rows.length ? rows.filter((r) => r.key !== "draw") : [
                { key: "away", logo: g.awayLogo, abbr: g.awayAbbr, label: g.away },
                { key: "home", logo: g.homeLogo, abbr: g.homeAbbr, label: g.home },
              ]).map((r) => <Crest key={r.key} logo={r.logo} abbr={r.abbr} label={r.label} color={r.color} size={40} />)}
            </div>
            <div>
              <h1>{title}</h1>
              <div className="dp-meta">
                <LocalTime iso={g.startsAt} />
                {isPick && !graded && <span className="st pick">{locked ? "Pro pick" : c?.free ? "Free pick" : "TipLab pick"}</span>}
                {graded && <span className={"st " + (g.result === "correct" ? "won" : g.result === "wrong" ? "lost" : "")}>{g.result === "correct" ? "Won" : g.result === "wrong" ? "Lost" : "Push"}</span>}
                {c?.lockTs && <span>Locked <LocalTime iso={c.lockTs} /></span>}
              </div>
            </div>
          </header>

          {locked ? (
            <section className="panel locked-panel">
              <LockIcon size={22} />
              <h2>TipLab has a pick on this game</h2>
              <p>Pro members see it now. Everyone else sees it at kickoff.</p>
              <Link className="btn" href="/pricing">Unlock with Pro · $9 a month</Link>
              {free && <p className="muted-s">Today&apos;s free pick: <Link href={free.href}>{free.title}</Link></p>}
            </section>
          ) : c ? (
            <>
              {graded && (
                <div className="dp-result"><span className={"st " + (g.result === "correct" ? "won" : "lost")}>{g.result === "correct" ? "Won" : g.result === "wrong" ? "Lost" : "Push"} · {g.profitUnits > 0 ? "+" : ""}{Number(g.profitUnits).toFixed(2)} units</span></div>
              )}
              {!graded && <TipBox t={tipFor(c)} track={trackFor(tipFor(c)?.ai)} />}
              <Analysis
                label={top?.label}
                ai={top?.ai}
                mk={top?.mk}
                conf={confidence(top?.ai)}
                track={trackFor(top?.ai)}
                inputs={inputs}
                reasons={insight?.reasons?.filter((r) => !r.startsWith("When TipLab AI is"))}
                color={top?.color?.fg}
                noTip={tipFor(c)?.level === "none"}
              />
              {!graded && <IntegrityPanel insight={insight} />}
              {series && (
                <section className="panel">
                  <div className="only-desk"><ProbChart series={series} ai={top.ai} height={300} width={820} color={top.color?.fg} gid="dpc" /></div>
                  <div className="only-mob"><ProbChart series={series} ai={top.ai} height={250} width={420} color={top.color?.fg} gid="dpm" /></div>
                  <div className="chart-key"><span><i className="l-mk" style={top.color ? { borderColor: top.color.fg } : undefined} />Market, {top.label}</span><span><i className="l-ai" />TipLab AI, locked</span></div>
                </section>
              )}
              <Outcomes rows={rows} word="market" />
              {isPick && DRAW_SPORTS.has(sport) && <p className="dp-note">Picks are to win in regular time. A draw grades as a loss.</p>}
              {!graded && <TradePanel venues={venuesFor(gid)} rows={rows} />}
            </>
          ) : (
            <section className="panel"><p>TipLab AI hasn&apos;t locked a number on this game yet. It does so up to three days before kickoff.</p></section>
          )}
        </div>

        <aside className="dp-side">
          {upcoming && !locked && (
            <section className="panel" id="call">
              <h2>Your call</h2>
              <p className="muted-s">Pick a side before kickoff and go on the leaderboard.</p>
              <PickemButtons gameId={gid} drawPossible={g.drawPossible ?? DRAW_SPORTS.has(sport)} teams={rows.length ? rows.map((r) => ({ key: r.key, short: r.short, label: r.label, color: r.color })) : null} />
            </section>
          )}
          {(isPick && !locked && upcoming) || following ? (
            <section className="panel"><FollowButton gameId={g.gameId} following={following} /></section>
          ) : null}
          <section className="panel">
            <ShareButton path={`/p/${encodeURIComponent(gid)}`} text={locked ? `${title}: TipLab has a pick` : `${title}: TipLab AI ${pct(c?.ai)}${c?.mk != null ? `, market ${pct(c.mk)}` : ""}`} />
          </section>
          <TrustPanel />
          {!pro && <ProPanel />}
        </aside>
      </div>

      {more.length > 0 && (
        <section className="dp-related">
          <div className="sec-row"><h2>More {SPORT_LABEL[sport] || "games"}</h2><div className="sec-links"><Link href="/games">All games</Link></div></div>
          <div className="grid">{more.map((x) => <GameCard key={x.id} c={x} />)}</div>
        </section>
      )}
    </article>
  );
}
