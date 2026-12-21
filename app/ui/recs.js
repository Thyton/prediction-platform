import Link from "next/link";
import { Crest, LockIcon, pct } from "./cards";
import { LocalTime } from "./client";

// TipLab AI's calls as a clean list: who it backs, how sure, and one tap to
// the market. Locked rows (free members) show the game and an unlock button.

const cents = (p) => (p == null ? null : `${Math.round(p * 100)}¢`);

function Row({ r }) {
  if (r.locked) {
    return (
      <li className="rc locked">
        <Link href="/pricing" prefetch={false} className="rc-main">
          <span className="rc-ico"><LockIcon size={16} /></span>
          <span className="rc-t"><b>{r.match}</b><em>{r.league} · <LocalTime iso={r.startsAt} mode="short" /></em></span>
          <span className="rc-pro">Pro</span>
        </Link>
      </li>
    );
  }
  return (
    <li className="rc">
      <Link href={r.href} prefetch={false} className="rc-main">
        <Crest logo={r.logo} abbr={r.abbr} label={r.label} color={r.color} size={36} />
        <span className="rc-t"><b>{r.label} to win</b><em>{r.league} · {r.state === "in" ? "Live" : <LocalTime iso={r.startsAt} mode="short" />}</em></span>
        <span className="rc-v"><b>{pct(r.ai)}</b><small>{r.mk != null ? `market ${pct(r.mk)}` : "TipLab AI"}</small></span>
      </Link>
      {r.venue && r.venue.price != null && (
        <a className={"rc-trade v-" + r.venue.key} href={r.venue.url} target="_blank" rel="noopener noreferrer"><i /><span className="rc-vn">{r.venue.name} </span>{cents(r.venue.price)}</a>
      )}
    </li>
  );
}

export default function Recs({ recs, compact = false }) {
  const lockedN = [...recs.picks, ...recs.confident, ...recs.edges].filter((r) => r.locked).length;
  return (
    <div className="recs">
      {recs.picks.length > 0 && (
        <section className="rc-sec">
          <div className="rc-h"><h2>TipLab picks</h2><span>Passed every pick rule</span></div>
          <ul className="rc-list">{recs.picks.map((r) => <Row key={r.id} r={r} />)}</ul>
        </section>
      )}
      {recs.confident.length > 0 && (
        <section className="rc-sec">
          <div className="rc-h">
            <h2>AI&apos;s most confident</h2>
            {recs.sure?.n >= 20 && <span>{Math.round(recs.sure.rate * 100)}% right at 70%+ ({recs.sure.hits}/{recs.sure.n})</span>}
          </div>
          <ul className="rc-list">{recs.confident.map((r) => <Row key={r.id} r={r} />)}</ul>
        </section>
      )}
      {!compact && recs.edges.length > 0 && (
        <section className="rc-sec">
          <div className="rc-h"><h2>AI vs the market</h2><span>Biggest disagreements</span></div>
          <ul className="rc-list">{recs.edges.map((r) => <Row key={r.id} r={r} />)}</ul>
        </section>
      )}
      {!recs.picks.length && !recs.confident.length && !recs.edges.length && (
        <p className="rc-empty">No games in the next day and a half. New calls land as kickoffs get close.</p>
      )}
      {!recs.pro && lockedN > 0 && (
        <Link className="btn btn-block rc-cta" href="/pricing">Unlock {lockedN} more AI calls with Pro</Link>
      )}
    </div>
  );
}
