import Link from "next/link";

export const metadata = {
  title: "Pricing · TipLab",
  description: "Every forecast and the full record are free. Pro adds live in-game signals and alerts for $9 a month.",
};

export default function Pricing() {
  return (
    <>
      <section className="hero narrow">
        <p className="eyebrow">Pricing</p>
        <h1>Free forecasts. Pro live signals.</h1>
        <p className="lede">
          Every forecast and the full graded record are free. Pro adds the live layer during games.
        </p>
      </section>

      <section style={{ maxWidth: 760 }}>
        <div className="plans">
          <div className="plan">
            <p className="plan-name">Free</p>
            <p className="plan-price">$0</p>
            <ul className="plan-list">
              <li>Every sports, esports and world-event forecast</li>
              <li>The full graded record, losses included</li>
              <li>Track picks and keep your own record</li>
              <li>Call any game and climb the leaderboard</li>
              <li>The newest live signal</li>
            </ul>
            <Link className="btn btn-ghost" href="/start">Start free</Link>
          </div>
          <div className="plan plan-pro">
            <p className="plan-flag">First 500 keep this price for life</p>
            <p className="plan-name">Pro</p>
            <p className="plan-price">$9<span> a month</span></p>
            <ul className="plan-list">
              <li>Everything in Free</li>
              <li>Every live in-game signal: hold, get in, get out</li>
              <li>Browser and email alerts when a signal fires</li>
              <li>Cancel any time in two clicks</li>
            </ul>
            <Link className="btn" href="/login?up=1&next=/dashboard">Go Pro</Link>
          </div>
        </div>

        <table style={{ marginTop: 32 }}>
          <thead>
            <tr><th>What you get</th><th>Free</th><th>Pro</th></tr>
          </thead>
          <tbody>
            <tr><td>All forecasts and the AI-versus-market gap</td><td className="yes">Yes</td><td className="yes">Yes</td></tr>
            <tr><td>Full graded record</td><td className="yes">Yes</td><td className="yes">Yes</td></tr>
            <tr><td>Thin-price and line-move alerts on games</td><td className="yes">Yes</td><td className="yes">Yes</td></tr>
            <tr><td>Your own tracked record and the leaderboard</td><td className="yes">Yes</td><td className="yes">Yes</td></tr>
            <tr><td>Live in-game signals</td><td>Newest only</td><td className="yes">All of them</td></tr>
            <tr><td>Alerts when a signal fires</td><td className="no">No</td><td className="yes">Yes</td></tr>
          </tbody>
        </table>
        <p className="muted-note" style={{ marginTop: 16 }}>
          Payments run on Stripe. TipLab is not a bookmaker and never holds or wagers your money. 18+.
        </p>
      </section>
    </>
  );
}
