import Link from "next/link";
import { proofStats } from "../../lib/proof";

// What TipLab does that a typical tip service doesn't, each line backed by
// something on the site a visitor can check for themselves.
const ICON = {
  lock: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
  shield: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>,
  scale: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v16M5 20h14M6 8h12M6 8l-3 6a3 3 0 0 0 6 0zM18 8l-3 6a3 3 0 0 0 6 0z" /></svg>,
  gift: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="5" rx="1" /><path d="M5 13v7h14v-7M12 8v12M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0" /></svg>,
  list: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>,
  tag: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.3" /></svg>,
};

export default function WhyTipLab() {
  const p = proofStats();
  const sure = p.confident;
  const items = [
    ["lock", "Every call on the record", `${p.graded} AI calls locked before the result and graded after. Nothing deleted.`],
    ["list", "The reasons, not just a pick", "Each call shows its top reasons and how often the AI is right at that level."],
    ["shield", "Integrity check on every game", "We flag unusual price moves, the usual warning sign of a fixed game."],
    ["scale", "AI next to the real money", "The AI's chance beside live Kalshi and Polymarket prices, so you see where it disagrees."],
    ["gift", "A free AI pick every day", "One full call with its reasons, free, every day."],
    ["tag", "$9 a month", "AI tip apps like Rithmm charge $29.99 to $99.99 a month."],
  ];
  return (
    <section className="whyt">
      <div className="whyt-head">
        <h2>Why TipLab</h2>
        {sure.n >= 20 && <p><b>{Math.round(sure.rate * 100)}%</b> right when the AI is 70%+ sure ({sure.hits} of {sure.n}). <Link href="/record">Check every result</Link></p>}
      </div>
      <div className="whyt-grid">
        {items.map(([ic, h, t]) => (
          <div key={h} className="whyt-i"><span className="whyt-ic">{ICON[ic]}</span><div><b>{h}</b><span>{t}</span></div></div>
        ))}
      </div>
    </section>
  );
}
