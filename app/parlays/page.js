import Link from "next/link";
import { aiParlays } from "../../lib/parlay";
import { currentUser } from "../../lib/session";
import { isPro } from "../../lib/access";
import { Crest, LockIcon, pct } from "../ui/cards";
import { LocalTime } from "../ui/client";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "AI parlays · TipLab",
  description: "Parlays built each day from TipLab AI's most confident calls, with the AI's combined chance next to the market's.",
};

const x = (v) => (v == null ? "–" : `${v.toFixed(v >= 10 ? 0 : 1)}x`);

function Parlay({ p, open }) {
  const up = p.edge >= 0.02;
  return (
    <article className="pl">
      <div className="pl-head">
        <div><h2>{p.name}</h2><span>{p.legs.length} legs · {p.blurb}</span></div>
        <div className="pl-num"><b>{pct(p.ai)}</b><small>AI chance</small></div>
      </div>
      <div className="pl-legs">
        {p.legs.map((l) => (open ? (
          <Link key={l.id} href={l.href} prefetch={false} className="pl-leg">
            <Crest logo={l.logo} abbr={l.abbr} label={l.team} color={l.color} size={24} />
            <span className="pl-t"><b>{l.team} to win</b><small>vs {l.vs} · {l.league} · <LocalTime iso={l.startsAt} mode="short" /></small></span>
            <span className="pl-px">{Math.round(l.px * 100)}¢</span>
            <span className="k-pill on">{pct(l.ai)}</span>
          </Link>
        ) : (
          <div key={l.id} className="pl-leg locked">
            <span className="crest" aria-hidden="true" />
            <span className="pl-t"><b className="blur">Hidden team to win</b><small>{l.league} · <LocalTime iso={l.startsAt} mode="short" /></small></span>
            <span className="k-pill lock"><LockIcon size={13} /></span>
          </div>
        )))}
      </div>
      <div className="pl-foot">
        <span>Market {pct(p.mk)} · pays about {x(p.pays)}</span>
        <span className={"k-edge" + (up ? " up" : "")}>{Math.abs(p.edge) < 0.02 ? "Agrees with market" : `AI ${up ? "+" : "−"}${Math.abs(Math.round(p.edge * 100))} vs market`}</span>
      </div>
      {!open && <Link className="btn btn-block" href="/pricing" prefetch={false}><LockIcon size={14} /> Unlock the legs with Pro</Link>}
    </article>
  );
}

export default async function Parlays() {
  const user = await currentUser();
  const pro = isPro(user);
  const list = aiParlays();
  return (
    <section className="pl-page">
      <div className="page-head">
        <h1>AI parlays</h1>
        <p>Built every day from the AI&apos;s most confident calls on games in the next 48 hours.{pro ? "" : " The legs are for Pro members."}</p>
      </div>
      {list.length === 0 && <p className="side-empty">Not enough confident calls right now. New parlays come as games get priced.</p>}
      <div className="pl-grid">{list.map((p) => <Parlay key={p.name} p={p} open={pro} />)}</div>
      <p className="pl-note">The AI chance multiplies each leg&apos;s chance and assumes the games don&apos;t affect each other. The payout uses current exchange prices, before fees. Research, not betting advice.</p>
    </section>
  );
}
