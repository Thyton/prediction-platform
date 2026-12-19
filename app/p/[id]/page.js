import Link from "next/link";
import { notFound } from "next/navigation";
import { findForecast, gameCards } from "../../../lib/board";
import { SPORT_LABEL, DRAW_SPORTS, whyLine } from "../../../lib/labels";
import { CATEGORY_LABEL } from "../../../lib/world";
import { currentUser } from "../../../lib/session";
import { isFollowing } from "../../../lib/userstats";
import { LocalTime } from "../../ui/client";
import { IconLock } from "../../ui/kit";
import { Crest, CatIcon, GameCard, pct } from "../../ui/cards";
import FollowButton from "../../follow-button";
import ShareButton from "../../share-button";
import Watch from "../../watch";
import PickemButtons from "../../pickem-buttons";

// One forecast, public: the landing page for a shared link and for every card
// on the board. A pick, TipLab AI's number on a game, or a world question.
export const dynamic = "force-dynamic";

function titleOf(hit) {
  if (hit.kind === "event") return hit.raw.title;
  if (hit.kind === "pick") return hit.card.title;
  const g = hit.raw;
  return DRAW_SPORTS.has(g.sport) ? `${g.home} vs ${g.away}` : `${g.away} at ${g.home}`;
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const hit = findForecast(decodeURIComponent(id));
  if (!hit) return { title: "Forecast not found · TipLab" };
  const c = hit.card;
  const head = hit.kind === "pick"
    ? `${hit.raw.result === "correct" ? "WON: " : hit.raw.result === "wrong" ? "LOST: " : ""}${titleOf(hit)}`
    : titleOf(hit);
  const nums = c && c.ai != null
    ? `TipLab AI ${pct(c.ai)}${c.mk != null ? `, ${hit.kind === "event" ? "crowd" : "market"} ${pct(c.mk)}` : ""}. `
    : "";
  return {
    title: `${head} · TipLab`,
    description: `${nums}Locked before it happens, graded in public.`,
  };
}

function Gap({ gap, word }) {
  if (gap == null) return null;
  const pts = Math.round(gap * 100);
  return (
    <div className="bigstat gap">
      <b>{pts > 0 ? "+" : pts < 0 ? "−" : ""}{Math.abs(pts)}</b>
      <span>Gap, points</span>
    </div>
  );
}

function Outcomes({ rows, word }) {
  return (
    <div className="panel">
      <h2>Every outcome</h2>
      <div className="otable">
        {rows.map((r) => (
          <div className="otr" key={r.key}>
            <div className="ol">
              {r.logo !== undefined && <Crest logo={r.logo} abbr={r.abbr} label={r.label} />}
              <span>{r.label}</span>
            </div>
            <div className="bars">
              <div className="pbar ai"><i style={{ width: `${Math.round((r.ai ?? 0) * 100)}%` }} /></div>
              <div className="pbar mk"><i style={{ width: `${Math.round((r.mk ?? 0) * 100)}%` }} /></div>
            </div>
            <div className="ov"><b>{pct(r.ai)}</b>{word === "crowd" ? "crowd" : "mkt"} {pct(r.mk)}</div>
          </div>
        ))}
      </div>
      <div className="keyline">
        <span><i style={{ background: "var(--cobalt)" }} />TipLab AI</span>
        <span><i style={{ background: "#d7deea" }} />{word === "crowd" ? "Crowd (Polymarket)" : "Market (bookmakers)"}</span>
      </div>
    </div>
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
  const read = f.headlines
    ? ` It read ${f.headlines} recent ${f.headlines === 1 ? "headline" : "headlines"} before locking.`
    : " It found no fresh headlines, so it stayed close to the crowd.";
  if (pts === 0) return `TipLab AI agrees with the crowd${on}.${read}`;
  return `TipLab AI is ${Math.abs(pts)} ${Math.abs(pts) === 1 ? "point" : "points"} ${pts > 0 ? "above" : "below"} the crowd${on}.${read}`;
}

export default async function ForecastPage({ params }) {
  const { id } = await params;
  const hit = findForecast(decodeURIComponent(id));
  if (!hit) notFound();
  const user = await currentUser();
  const c = hit.card;
  const title = titleOf(hit);

  if (hit.kind === "event") {
    const row = hit.raw;
    const f = row.forecast;
    const rows = c.outcomes.map((o) => ({ key: o.id, label: o.label, ai: o.ai, mk: o.crowd }));
    return (
      <article className="dt">
        <Link className="back" href="/markets">‹ World events</Link>
        <div className="dt-head">
          <CatIcon category={row.category} />
          <h1>{title}</h1>
        </div>
        <div className="dt-meta">
          <span>{CATEGORY_LABEL[row.category] || row.category}</span>
          <span>Ends <LocalTime iso={row.endsAt} mode="date" /></span>
          {f && <span className="lk"><IconLock /> Locked <LocalTime iso={f.lockTs} /></span>}
        </div>
        <p className="dt-q">{c.binary ? "Chance it happens" : <>Chance of <b>{c.focusLabel}</b></>}</p>
        <div className="dt-big">
          <div className="bigstat ai"><b>{pct(c.ai)}</b><span>TipLab AI</span></div>
          <div className="bigstat"><b>{pct(c.mk)}</b><span>Crowd now</span></div>
          <Gap gap={c.gap} word="crowd" />
        </div>
        {!c.binary && <Outcomes rows={rows} word="crowd" />}
        <div className="panel">
          <h2>Why this number</h2>
          <p>{eventWhy(row)}</p>
          <p style={{ color: "var(--muted)", fontSize: 14 }}>Graded when the question resolves. Both TipLab AI and the crowd get a score.</p>
        </div>
        {f && f.sources.length > 0 && (
          <div className="panel">
            <h2>Headlines it read</h2>
            <ul className="srcs2">
              {f.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="nofollow noopener noreferrer">{s.title}</a>
                  {s.source && <small>{s.source}</small>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="dt-actions">
          <ShareButton path={`/p/${encodeURIComponent(row.id)}`} text={`${title} TipLab AI ${pct(c.ai)}, crowd ${pct(c.mk)}`} />
          {!user && <Link className="btn" href="/start">Start free</Link>}
        </div>
      </article>
    );
  }

  const g = hit.raw;
  const isPick = hit.kind === "pick";
  const graded = isPick && ["correct", "wrong", "push"].includes(g.result);
  const trackable = isPick && hit.open && !graded && new Date(g.startsAt).getTime() > Date.now();
  const following = isPick && isFollowing(user, g.gameId);
  const sport = g.sport;
  const upcoming = new Date(g.startsAt).getTime() > Date.now();
  const rows = c ? c.rows : [];
  const topRow = rows.find((r) => r.top) || rows[0];
  const more = gameCards({ skip: new Set([c?.id]) }).filter((x) => x.sport === sport).slice(0, 3);

  return (
    <article className="dt">
      <Link className="back" href="/">‹ All forecasts</Link>
      <div className="dt-head">
        <div className="dt-logos">
          <Crest logo={g.awayLogo} abbr={g.awayAbbr} label={g.away} />
          <Crest logo={g.homeLogo} abbr={g.homeAbbr} label={g.home} />
        </div>
        <h1>{title}</h1>
      </div>
      <div className="dt-meta">
        <span>{SPORT_LABEL[sport] || g.league}</span>
        <LocalTime iso={g.startsAt} />
        {isPick && !graded && <span className="badge" style={{ marginLeft: 0 }}>TipLab pick</span>}
        {graded && <span className={"badge " + (g.result === "correct" ? "won" : g.result === "wrong" ? "lost" : "soft")} style={{ marginLeft: 0 }}>{g.result === "correct" ? "Won" : g.result === "wrong" ? "Lost" : "Push"}</span>}
        {c?.lockTs && <span className="lk"><IconLock /> Locked <LocalTime iso={c.lockTs} />{isPick ? ` at ${Number(g.price).toFixed(2)}` : ""}</span>}
      </div>

      {c ? (
        <>
          <p className="dt-q">Chance of <b>{topRow?.key === "draw" ? "a draw" : `${topRow?.label} winning`}</b></p>
          <div className="dt-big">
            <div className="bigstat ai"><b>{pct(c.ai)}</b><span>TipLab AI</span></div>
            <div className="bigstat"><b>{pct(c.mk)}</b><span>Market</span></div>
            {graded ? (
              <div className={"bigstat " + (g.result === "correct" ? "won" : g.result === "wrong" ? "lost" : "")}>
                <b>{g.profitUnits > 0 ? "+" : ""}{Number(g.profitUnits).toFixed(2)}</b>
                <span>Units, final {g.final}</span>
              </div>
            ) : (
              <Gap gap={c.gap} word="market" />
            )}
          </div>
          <Outcomes rows={rows} word="market" />
          <div className="panel">
            <h2>{isPick ? "Why it's a pick" : "About this number"}</h2>
            {isPick ? (
              <p>
                {whyLine(g)}
                {DRAW_SPORTS.has(sport) ? " These percentages leave the draw out, and a draw grades as a loss." : ""}
              </p>
            ) : (
              <p>
                TipLab AI&apos;s chance on every outcome, locked before kickoff and graded after. It isn&apos;t a pick:
                picks need a bigger gap over the market.
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="panel"><p>TipLab AI hasn&apos;t locked a number on this game yet. It does so up to three days before kickoff.</p></div>
      )}

      {upcoming && (
        <div className="panel">
          <h2>Your call</h2>
          <p style={{ color: "var(--muted)", fontSize: 14 }}>Pick a side before kickoff. It&apos;s graded like the AI&apos;s, and you go on the leaderboard.</p>
          <PickemButtons gameId={c?.id || g.id} drawPossible={g.drawPossible ?? DRAW_SPORTS.has(sport)} />
        </div>
      )}

      <div className="dt-actions">
        {(trackable || following) && <FollowButton gameId={g.gameId} following={following} />}
        <ShareButton path={`/p/${encodeURIComponent(c?.id || g.id)}`} text={`${title}: TipLab AI ${pct(c?.ai)}${c?.mk != null ? `, market ${pct(c.mk)}` : ""}`} />
        {!graded && <Watch gameId={c?.id || g.id} start={g.startsAt} home={g.home} away={g.away} />}
        {!user && <Link className="btn" href="/start">Start free</Link>}
      </div>

      {more.length > 0 && (
        <section className="dt-related">
          <div className="sec-head"><h2>More {SPORT_LABEL[sport] || "games"}</h2><Link href="/games">All games</Link></div>
          <div className="board">{more.map((x) => <GameCard key={x.id} c={x} />)}</div>
        </section>
      )}
    </article>
  );
}
