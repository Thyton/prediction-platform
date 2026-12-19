import Link from "next/link";
import { notFound } from "next/navigation";
import { findForecast, gameCards, marketSeries, pickCards } from "../../../lib/board";
import { SPORT_LABEL, DRAW_SPORTS, whyLine, CATEGORY_LABEL } from "../../../lib/labels";
import { currentUser } from "../../../lib/session";
import { isPro } from "../../../lib/access";
import { isFollowing } from "../../../lib/userstats";
import { LocalTime } from "../../ui/client";
import { Crest, CatIcon, GameCard, Edge, LockIcon, money, pct } from "../../ui/cards";
import ProbChart from "../../ui/chart";
import FollowButton from "../../follow-button";
import ShareButton from "../../share-button";
import PickemButtons from "../../pickem-buttons";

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

function Outcomes({ rows, word }) {
  return (
    <section className="panel">
      <h2>Outcomes</h2>
      <div className="otable">
        <div className="otr oth"><span>Outcome</span><span>TipLab AI</span><span>{word === "crowd" ? "Crowd" : "Market"}</span></div>
        {rows.map((r) => (
          <div className="otr" key={r.key}>
            <div className="ol">
              {r.logo !== undefined && (r.key === "draw" ? <span className="crest draw">=</span> : <Crest logo={r.logo} abbr={r.abbr} label={r.label} />)}
              <span>{r.label}</span>
            </div>
            <div className="ov ai"><span className="pbar"><i style={{ width: `${Math.round((r.ai ?? 0) * 100)}%` }} /></span><b>{pct(r.ai)}</b></div>
            <div className="ov"><b>{pct(r.mk)}</b></div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProPanel() {
  return (
    <section className="panel pro-panel">
      <div className="pro-tag"><LockIcon size={12} /> TipLab Pro</div>
      <h3>Every pick the moment it locks</h3>
      <ul>
        <li>All TipLab picks, hours before kickoff</li>
        <li>Live in-play signals with alerts</li>
        <li>Cancel any time</li>
      </ul>
      <Link className="btn btn-block" href="/pricing">Get Pro · $9 a month</Link>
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
            <div className="dp-chance">
              <div><b className="ai">{pct(c.ai)}</b><span>TipLab AI{c.binary ? "" : `, ${c.focusLabel}`}</span></div>
              <div><b>{pct(c.mk)}</b><span>Crowd now</span></div>
              <div className="dp-edge"><Edge gap={c.gap} word="crowd" /></div>
            </div>
            <Outcomes rows={rows} word="crowd" />
            <section className="panel">
              <h2>About this forecast</h2>
              <p>{eventWhy(row)} Graded when the question resolves, and the crowd gets a score too.</p>
            </section>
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
            {trade && (
              <section className="panel">
                <h2>Trade this question</h2>
                <p className="muted-s">The crowd price comes from Polymarket. TipLab never holds your money.</p>
                <a className="btn btn-block" href={trade} target="_blank" rel="sponsored noopener">Open on Polymarket</a>
              </section>
            )}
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

  return (
    <article className="dp">
      <nav className="crumbs"><Link href="/games">Sports</Link><span>›</span><Link href={`/games?l=${encodeURIComponent(SPORT_LABEL[sport] || g.league)}`}>{SPORT_LABEL[sport] || g.league}</Link></nav>
      <div className="dp-grid">
        <div className="dp-main">
          <header className="dp-head">
            <div className="dp-logos">
              <Crest logo={g.awayLogo} abbr={g.awayAbbr} label={g.away} size={40} />
              <Crest logo={g.homeLogo} abbr={g.homeAbbr} label={g.home} size={40} />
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
              <p>It was locked <LocalTime iso={g.lockTs} /> with its price. Pro members see the side and the numbers now. Everyone else sees it at kickoff, and the result goes on the public record either way.</p>
              <Link className="btn" href="/pricing">Unlock with Pro · $9 a month</Link>
              {free && <p className="muted-s">Today&apos;s free pick: <Link href={free.href}>{free.title}</Link></p>}
            </section>
          ) : c ? (
            <>
              <div className="dp-chance">
                <div><b className="ai">{pct(c.ai)}</b><span>TipLab AI, {top?.label}</span></div>
                <div><b>{pct(c.mk)}</b><span>Market</span></div>
                <div className="dp-edge">{graded ? <span className={"st " + (g.result === "correct" ? "won" : "lost")}>{g.profitUnits > 0 ? "+" : ""}{Number(g.profitUnits).toFixed(2)}u</span> : <Edge gap={c.gap} />}</div>
              </div>
              {series && (
                <section className="panel">
                  <ProbChart series={series} ai={top.ai} />
                  <div className="chart-key"><span><i className="l-mk" />Market, {top.label}</span><span><i className="l-ai" />TipLab AI, locked</span></div>
                </section>
              )}
              <Outcomes rows={rows} word="market" />
              <section className="panel">
                <h2>About this forecast</h2>
                {isPick ? (
                  <p>{whyLine(g)}{DRAW_SPORTS.has(sport) ? " Percentages leave the draw out, and a draw grades as a loss." : ""}</p>
                ) : (
                  <p>TipLab AI&apos;s chance on every outcome, locked before kickoff and graded after. It isn&apos;t a pick: picks need a bigger gap over the market.</p>
                )}
              </section>
            </>
          ) : (
            <section className="panel"><p>TipLab AI hasn&apos;t locked a number on this game yet. It does so up to three days before kickoff.</p></section>
          )}
        </div>

        <aside className="dp-side">
          {upcoming && !locked && (
            <section className="panel" id="call">
              <h2>Your call</h2>
              <p className="muted-s">Pick a side before kickoff. It&apos;s graded like the AI&apos;s and puts you on the leaderboard.</p>
              <PickemButtons gameId={gid} drawPossible={g.drawPossible ?? DRAW_SPORTS.has(sport)} />
            </section>
          )}
          {(isPick && !locked && upcoming) || following ? (
            <section className="panel"><FollowButton gameId={g.gameId} following={following} /></section>
          ) : null}
          <section className="panel">
            <ShareButton path={`/p/${encodeURIComponent(gid)}`} text={locked ? `${title}: TipLab has a pick` : `${title}: TipLab AI ${pct(c?.ai)}${c?.mk != null ? `, market ${pct(c.mk)}` : ""}`} />
          </section>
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
