import Link from "next/link";

export const metadata = { title: "Pricing — TipLab" };

// Decision-first: two plan cards side by side, the comparison table under
// them for people who want the detail. Price is the headline, not a table row.
export default function Pricing() {
  return (
    <>
      <section className="hero narrow" style={{ maxWidth: 640, paddingBottom: 24 }}>
        <p className="eyebrow">PRICING</p>
        <h1>Free picks.<br /><em>Pro signals.</em></h1>
        <p className="lede">
          The picks and the graded record are free forever. Pro adds the live in-game layer.
        </p>
      </section>

      <section style={{ maxWidth: 720, margin: "0 auto" }}>
        <div className="plans">
          <div className="plan">
            <p className="plan-name">FREE</p>
            <p className="plan-price">$0</p>
            <ul className="plan-list">
              <li>Every released pick</li>
              <li>Full graded record</li>
              <li>Pick&apos;em + leaderboard</li>
              <li>Prediction markets</li>
            </ul>
            <Link className="btn btn-ghost" href="/start">Start free →</Link>
          </div>
          <div className="plan plan-pro">
            <p className="plan-flag">FOUNDING PRICE — FOR LIFE</p>
            <p className="plan-name">PRO</p>
            <p className="plan-price">$9<span>/mo</span></p>
            <ul className="plan-list">
              <li><b>Everything in Free</b></li>
              <li>All live in-play signals</li>
              <li>Browser alerts when a signal fires</li>
              <li>Cancel anytime via Stripe</li>
            </ul>
            <Link className="btn" href="/login?up=1">Go Pro →</Link>
          </div>
        </div>

        <table style={{ marginTop: 28 }}>
          <thead>
            <tr><th>What</th><th>Free</th><th>Pro</th></tr>
          </thead>
          <tbody>
            <tr><td>Every released pick</td><td>✓</td><td>✓</td></tr>
            <tr><td>Full graded record, wins and losses</td><td>✓</td><td>✓</td></tr>
            <tr><td>Integrity alerts</td><td>✓</td><td>✓</td></tr>
            <tr><td>Track picks and keep your own record</td><td>✓</td><td>✓</td></tr>
            <tr><td>Live in-play signals</td><td>Newest only</td><td>All of them</td></tr>
            <tr><td>Browser alerts when a signal fires</td><td>—</td><td>✓</td></tr>
          </tbody>
        </table>
        <p className="muted-note" style={{ textAlign: "center", marginTop: 14 }}>
          Not a bookmaker. No money wagered on your behalf.
        </p>
      </section>
    </>
  );
}
