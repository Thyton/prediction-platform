export const metadata = { title: "Terms — TipLab" };

export default function Terms() {
  return (
    <section className="hero narrow" style={{ maxWidth: 640 }}>
      <p className="eyebrow">Terms</p>
      <h1 style={{ fontSize: "1.6rem" }}>Terms of service</h1>
      <div style={{ color: "var(--muted)", fontSize: 15, display: "grid", gap: 14 }}>
        <p><strong style={{color:"var(--ink)"}}>1. What TipLab is.</strong> A forecasting and research service for adults (18+). We publish data-driven probabilities for sports, esports and world events. We are not a bookmaker, exchange or prediction market, and we do not accept wagers or hold money.</p>
        <p><strong style={{color:"var(--ink)"}}>2. Not advice.</strong> Forecasts, tips, picks, parlays and entry prices are informational: they are TipLab AI&apos;s opinion. Nothing on TipLab is financial or betting advice, and no outcome is guaranteed. Past performance does not predict future results.</p>
        <p><strong style={{color:"var(--ink)"}}>3. Your responsibility.</strong> Any bet you place is your own decision at your own risk. You must be of legal gambling age in your jurisdiction and follow its laws. TipLab takes no responsibility for losses.</p>
        <p><strong style={{color:"var(--ink)"}}>4. Subscriptions.</strong> Pro costs $9 a month or $79 a year, billed by Stripe. It renews automatically each month or year until you cancel. You can cancel any time from your account page (Manage subscription); Stripe shows the exact end date before you confirm. No refunds for partial periods. Free Pro months earned by inviting friends are added as free time, or as a credit on your next bill if you already pay.</p>
        <p><strong style={{color:"var(--ink)"}}>5. Accuracy.</strong> Our full record, wins and losses alike, is published at /record. We do not delete or re-date results. The record is split in two: a <em>forward</em> record of picks released and graded live, and a <em>backtest</em> of the same rules replayed over earlier days. Backtest picks are labelled and never counted as live performance.</p>
        <p><strong style={{color:"var(--ink)"}}>6. Live games.</strong> Tips are made before kickoff. TipLab does not give in-game signals. Live scores and prices come from third-party feeds that can lag or fail.</p>
        <p><strong style={{color:"var(--ink)"}}>7. Changes.</strong> Material changes to these terms will be posted on this page.</p>
        <p><strong style={{color:"var(--ink)"}}>8. Who you are dealing with.</strong> TipLab is operated by Pinzak Network. Contact: <a href="mailto:support@pinzak.com">support@pinzak.com</a>. Governing law: England &amp; Wales. No company number is given while TipLab trades as a beta.</p>
        <p><em>Last updated 19 December 2026.</em></p>
      </div>
    </section>
  );
}
