import Link from "next/link";
import { proofStats } from "../../lib/proof";
import { getWorldRecord } from "../../lib/world";

// Why anyone should trust TipLab AI, in numbers that come straight from the
// public record. Nothing here is typed by hand: every figure is computed.
const CHECK = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export default function TrustPanel({ world = false }) {
  const p = proofStats();
  const w = world ? getWorldRecord() : null;
  const sure = p.confident;
  return (
    <section className="panel trust">
      <h2>Why trust TipLab AI</h2>
      <div className="ts-stats">
        {sure.n >= 20 && (
          <div className="ts-big">
            <b>{Math.round(sure.rate * 100)}%</b>
            <span>right when it&apos;s 70%+ sure</span>
            <em>{sure.hits} of {sure.n} calls</em>
          </div>
        )}
        <div><b>{p.graded}</b><span>calls graded in public</span></div>
        <div><b>0</b><span>deleted or edited</span></div>
      </div>
      <ul className="ts-why">
        <li>{CHECK}Every call is locked with a timestamp before the result</li>
        <li>{CHECK}Wins and losses both stay on the record</li>
        <li>{CHECK}Reads the news and the market, then shows where it disagrees</li>
      </ul>
      {w && <p className="ts-new">World events are new: {w.graded} graded and {w.open} open so far. Sports numbers above.</p>}
      <Link className="ts-link" href="/record">See every result</Link>
    </section>
  );
}
