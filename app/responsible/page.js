import Link from "next/link";

export const metadata = {
  title: "Use it responsibly · TipLab",
  description: "TipLab is a forecasting and research service for adults. How to use it safely, and where to get help.",
};

export default function Responsible() {
  return (
    <section className="hero" style={{ maxWidth: 720 }}>
      <p className="eyebrow">Use it responsibly</p>
      <h1 style={{ fontSize: "clamp(30px, 4.6vw, 46px)" }}>Forecasts are for thinking, not chasing.</h1>
      <div style={{ display: "grid", gap: 14, fontSize: 16.5, color: "var(--ink-2)" }}>
        <p>
          TipLab is for adults (18+). It publishes probabilities and grades them in public. It does not take bets
          or hold money. Its tips are the AI&apos;s opinion, never a promise: only use money you can afford to lose.
        </p>
        <p>
          <b>A forecast misses by design.</b> A 75% forecast should be wrong about one time in four. Judge it over
          many results on the <Link href="/record">track record</Link>, never on one game.
        </p>
        <p>
          <b>If you bet</b>, only do it where it is legal for you, set a limit before you start, never bet money you
          need, and never try to win back losses.
        </p>
        <p>
          <b>If betting stops being fun</b>, talk to someone. In the US call or text 1-800-GAMBLER. In the UK call the
          National Gambling Helpline on 0808 8020 133 or visit GamCare. Elsewhere, Gambling Therapy offers free
          support in many languages at gamblingtherapy.org.
        </p>
        <p>
          You can delete your TipLab account at any time by writing to{" "}
          <a href="mailto:support@pinzak.com">support@pinzak.com</a>.
        </p>
      </div>
    </section>
  );
}
