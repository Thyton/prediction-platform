import Link from "next/link";
import { Ruler, Legend } from "../ui/kit";

export const metadata = {
  title: "How TipLab works: the method and its limits",
  description: "How TipLab AI makes a forecast for sports, esports and world events, how each one is locked and graded, and where it can be wrong.",
};

// The method page is the spec. Numbers here must match engine/model.py and
// engine/forecast.py, not a memory of them.
const SPORTS = [
  ["Start from the market", "Bookmaker prices for the game are the baseline. The bookmaker's margin is stripped out to get a fair probability for each side. That is the number to beat."],
  ["Rate every team", "Each team has a rating that moves after every result, more after a big win or loss. Soccer also accounts for the draw. Tennis and esports, which often have no price, are rated from results alone."],
  ["Blend, then compare", "TipLab AI's number is 55% market and 45% ratings, so the model can disagree but never runs away from a real price. The highlighted gap on the ruler is that disagreement."],
  ["Only publish real disagreement", "A pick goes out only when the favourite is priced at 2.00 or shorter, TipLab AI rates it at least 4.5 points above the fair price (7.5 when only one or two bookmakers quote), both teams have at least 4 rated games, and its probability sits between 70% and 85%. When the model prefers the underdog, the game is not tipped."],
  ["Lock, grade, learn", "Each pick is timestamped with its price before kickoff and graded at one flat unit after the final. A draw grades as a loss. Every result feeds back into the ratings, and a competition that keeps losing raises its own bar once it has 20 graded picks."],
];

const WORLD = [
  ["Pick the questions", "The most traded open questions on Polymarket across politics, world affairs, the economy, crypto, tech, culture and science. Questions about deaths, crimes and private lives are left out."],
  ["Read the news", "For each question TipLab collects up to six recent headlines from the last three weeks."],
  ["Ask the model", "A language model gets the question, the deadline, the crowd's current price and those headlines, and returns its own probability for each outcome plus which headlines it leaned on. It never writes text that gets published."],
  ["Blend and lock", "The published number is half crowd price, half model. It is locked with a timestamp and never edited. A question can get a fresh forecast after a week, saved as a new entry."],
  ["Score both", "When the question resolves, TipLab AI and the crowd (at its price when TipLab locked) are both scored with the Brier score. Lower is better, and both scores are public."],
];

export default function Method() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">How it works</p>
        <h1>How a forecast is made, and how it can be wrong.</h1>
        <p className="lede">
          Two engines, one rule: the market is the baseline, TipLab AI says where it disagrees, and every
          forecast is locked before the event and graded after it.
        </p>
      </section>

      <section style={{ maxWidth: 560 }}>
        <h2 style={{ fontSize: 20 }}>Reading the ruler</h2>
        <p className="muted-note" style={{ marginTop: 8 }}>
          Every forecast is drawn on the same 0 to 100% scale. In this example TipLab AI says 72% and the market says 64%.
        </p>
        <Ruler ai={0.72} market={0.64} />
        <Legend />
      </section>

      <section>
        <div className="section-head"><h2>Sports and esports</h2><Link href="/games">See the games</Link></div>
        <ol className="steps">
          {SPORTS.map(([title, body], i) => (
            <li className="step" key={title}>
              <span className="step-n">{i + 1}</span>
              <div className="step-main"><h3>{title}</h3><p className="step-body">{body}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="section-head"><h2>World events</h2><Link href="/markets">See the questions</Link></div>
        <ol className="steps">
          {WORLD.map(([title, body], i) => (
            <li className="step" key={title}>
              <span className="step-n">{i + 1}</span>
              <div className="step-main"><h3>{title}</h3><p className="step-body">{body}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="section-head"><h2>Honest limits</h2></div>
        <div className="cards">
          <article>
            <h3>A probability is not a promise</h3>
            <p>A 75% forecast should miss about one time in four. Judge TipLab on many forecasts, not one.</p>
          </article>
          <article>
            <h3>Thin prices are flagged</h3>
            <p>When only one bookmaker quotes a game, the price says less. Those picks say so, and need a bigger gap to be published at all.</p>
          </article>
          <article>
            <h3>Hit rate is not profit</h3>
            <p>Short prices pay little. The track record shows units as well as wins, and the break-even rate at the prices taken.</p>
          </article>
          <article>
            <h3>Where the data comes from</h3>
            <p>Public sports feeds (ESPN, bo3.gg), bookmaker prices, Polymarket and Google News. TipLab has no bookmaker or market affiliation.</p>
          </article>
        </div>
      </section>
    </>
  );
}
