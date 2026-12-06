export const metadata = { title: "Method — TipLab" };

// Visual pipeline: 7 steps as a vertical flow, each reduced to its number,
// a bold claim and a single supporting stat. The long prose moved into
// details/summary so readers who want depth can open it — the page scans
// first, reads second.
const STEPS = [
  {
    n: "1", tag: "PRICE", title: "The market is the baseline",
    stat: "12", statLabel: "books on major US sports",
    body: "Live prices across every book we can read, margin stripped out. That implied probability is the number the model has to beat.",
  },
  {
    n: "2", tag: "RATINGS", title: "Team strength, learned daily",
    stat: "500+", statLabel: "teams rated across sports",
    body: "Every settled result moves both teams' ratings — winner up, loser down, margin scaling the move. Retrained on finals each day.",
  },
  {
    n: "3", tag: "EDGE", title: "Only real agreement ships",
    stat: "88%", statLabel: "win rate at 70%+ conviction (replay)",
    body: "A pick exists only when the market favourite clears 70% model probability, is priced 2.00 or shorter, and beats the de-vigged price by 4.5% or more.",
    more: "Tennis and esports: same 70% floor with a 16–34-point rating gap, price written 7% below our own probability. Tennis is never tipped off a single book's quote.",
  },
  {
    n: "4", tag: "INTEGRITY", title: "Thin markets flagged, not hidden",
    stat: "1-book", statLabel: "games carry a visible warning",
    body: "One book quoting, or a lopsided price, means less scrutiny on a match — those games show a warning instead of a silent tip.",
  },
  {
    n: "5", tag: "STAKING", title: "Flat 1u, so accuracy is readable",
    stat: "1u", statLabel: "per pick, no exceptions",
    body: "A winning record can't be faked by staking only the long prices.",
  },
  {
    n: "6", tag: "GRADING", title: "Locked, then graded in public",
    stat: "100%", statLabel: "of picks stay visible, win or lose",
    body: "Every pick stores its lock time; nothing is published after kickoff. Final score arrives, the grade is permanent.",
  },
  {
    n: "7", tag: "LIVE", title: "In-play signals for members",
    stat: "20s", statLabel: "score refresh while live",
    body: "The desk watches the game and calls the moment: get in while the live price beats yours, hold when leading, get out when the window closes.",
  },
];

export default function Method() {
  return (
    <>
      <section className="hero" style={{ paddingBottom: 24 }}>
        <p className="eyebrow">METHOD</p>
        <h1>How a pick is made —<br /><em>and how it can be wrong.</em></h1>
        <p className="lede">
          Market-aware, no black box. Seven steps, every pick.
        </p>
      </section>

      <ol className="steps">
        {STEPS.map((s) => (
          <li key={s.n} className="step">
            <span className="step-n">{s.n}</span>
            <div className="step-main">
              <p className="eyebrow">{s.tag}</p>
              <h3>{s.title}</h3>
              <p className="step-body">{s.body}</p>
              {s.more && (
                <details className="step-more">
                  <summary>The tennis & esports rules</summary>
                  <p>{s.more}</p>
                </details>
              )}
            </div>
            <div className="step-stat">
              <strong>{s.stat}</strong>
              <span>{s.statLabel}</span>
            </div>
          </li>
        ))}
      </ol>

      <section className="cards" style={{ marginTop: 28 }}>
        <article>
          <p className="eyebrow">HONEST LIMITS</p>
          <h3>What this is not</h3>
          <p>Not financial advice, not a guarantee. Accuracy isn't profit — the price you take still matters.</p>
        </article>
        <article>
          <p className="eyebrow">DATA</p>
          <h3>Where numbers come from</h3>
          <p>Public sports feeds (ESPN, bo3, a multi-book odds aggregator) plus our own ratings. Research service — no wagers taken, no bookmaker affiliation.</p>
        </article>
      </section>
    </>
  );
}
