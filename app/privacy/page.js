export const metadata = { title: "Privacy — TipLab" };

export default function Privacy() {
  return (
    <section className="hero narrow" style={{ maxWidth: 640 }}>
      <p className="eyebrow">Privacy</p>
      <h1 style={{ fontSize: "1.6rem" }}>Privacy policy</h1>
      <div style={{ color: "var(--muted)", fontSize: 15, display: "grid", gap: 14 }}>
        <p><strong style={{color:"var(--ink)"}}>What we collect.</strong> Only your email address and password (stored as a salted hash). We never see or store your card details — payments run entirely on Stripe.</p>
        <p><strong style={{color:"var(--ink)"}}>What we don&apos;t do.</strong> No data selling. No betting platform can access your TipLab account.</p>
        <p><strong style={{color:"var(--ink)"}}>Where you came from.</strong> If you arrive from a link with campaign tags or a partner code, a first-party cookie remembers those labels for 30 days so a sign-up can be credited to the post, ad or creator that sent you. It holds only the labels, never anything about you.</p>
        <p><strong style={{color:"var(--ink)"}}>Advertising cookies.</strong> Off unless you allow them. If we run ads on Meta, TikTok or Google, the site asks first; say no and nothing loads. You can change your mind by clearing this site&apos;s data in your browser.</p>
        <p><strong style={{color:"var(--ink)"}}>Page measurement.</strong> We use Vercel Analytics, which is first-party and cookieless. It counts page views and referrers in aggregate; it does not fingerprint you or follow you to other sites.</p>
        <p><strong style={{color:"var(--ink)"}}>Emails.</strong> Used for sign-in, password resets, subscription receipts and — for Pro members — pick alerts if you enable them. You can request deletion any time by replying to any TipLab email.</p>
        <p><strong style={{color:"var(--ink)"}}>Data sources.</strong> Scores and prices come from public sports feeds (ESPN and bo3.gg), bookmaker prices, Polymarket and Google News. Ratings and forecasts are computed by TipLab.</p>
        <p><strong style={{color:"var(--ink)"}}>Contact.</strong> Data controller: Pinzak Network. Write to <a href="mailto:privacy@pinzak.com">privacy@pinzak.com</a> for access, correction or deletion.</p>
        <p><em>Last updated 19 December 2026.</em></p>
      </div>
    </section>
  );
}
