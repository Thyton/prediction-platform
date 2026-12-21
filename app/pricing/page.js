import Link from "next/link";
import { getRecord } from "../../lib/data";
import { currentUser } from "../../lib/session";
import WhyTipLab from "../ui/why";

export const metadata = {
  title: "TipLab Pro · every pick the moment it locks",
  description: "TipLab Pro: every AI call, every pick the moment it locks, and daily AI parlays. $9 a month or $79 a year, cancel any time.",
};

const CHECK = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export const dynamic = "force-dynamic";

export default async function Pricing() {
  const rec = getRecord().forward;
  const user = await currentUser();
  const pro = Boolean(user?.pro && !user?.proFree);
  return (
    <section className="pricing">
      <div className="page-head center">
        <h1>TipLab Pro</h1>
        <p>Every AI call, every pick and every parlay, before the price moves.</p>
      </div>

      <div className="plans k-plans">
        <div className="plan plan-pro">
          <div className="pro-tag">Best value</div>
          <h2>Pro yearly</h2>
          <p className="price"><b>$79</b><span> a year</span></p>
          <p className="fine-up">$6.58 a month. Save $29 on monthly.</p>
          {pro
            ? <Link className="btn btn-block" href="/dashboard">You&apos;re on Pro</Link>
            : <Link className="btn btn-block" href="/upgrade?plan=year" prefetch={false}>Get Pro yearly</Link>}
        </div>
        <div className="plan">
          <h2>Pro monthly</h2>
          <p className="price"><b>$9</b><span> a month</span></p>
          <p className="fine-up">Founding price, kept for life. Cancel any time.</p>
          {pro
            ? <Link className="btn btn-ghost btn-block" href="/dashboard">See today&apos;s AI calls</Link>
            : <Link className="btn btn-ghost btn-block" href="/upgrade?plan=month" prefetch={false}>Get Pro monthly</Link>}
        </div>
      </div>

      <div className="k-gets">
        <h2>What Pro gets you</h2>
        <ul>
          <li>{CHECK}<span><b>Every AI call, every day.</b> All of the AI&apos;s confident calls and its biggest disagreements with the market, not just the top 2.</span></li>
          <li>{CHECK}<span><b>Every TipLab pick the moment it locks,</b> hours before kickoff and before the price moves.</span></li>
          <li>{CHECK}<span><b>AI parlays.</b> Daily doubles and trebles built from the AI&apos;s most confident calls, with the AI&apos;s chance next to the market&apos;s. <Link href="/parlays">See today&apos;s</Link></span></li>
          <li>{CHECK}<span><b>Top reasons and an integrity check</b> on every call.</span></li>
          <li>{CHECK}<span><b>Cancel any time</b> from your account. Payments by Stripe.</span></li>
        </ul>
      </div>

      <div className="cmp">
        <div className="cmp-r cmp-h"><span /><b>Free</b><b>Pro</b></div>
        <div className="cmp-r"><span>Free AI pick of the day</span><i>✓</i><i>✓</i></div>
        <div className="cmp-r"><span>TipLab AI on every game</span><i>✓</i><i>✓</i></div>
        <div className="cmp-r"><span>Reasons and integrity check</span><i>✓</i><i>✓</i></div>
        <div className="cmp-r"><span>Today&apos;s AI calls</span><em>Top 2</em><i>All</i></div>
        <div className="cmp-r"><span>TipLab picks</span><em>1 a day</em><i>All, when they lock</i></div>
        <div className="cmp-r"><span>AI parlays</span><em>Preview</em><i>Every leg</i></div>
      </div>

      <p className="inv-promo">Invite friends: <b>every friend who goes Pro gets you a month free</b>. <Link href="/dashboard#invite">Get your link</Link></p>

      <WhyTipLab />

      <div className="proof">
        <div><b>{rec.graded}</b><span>picks graded in public</span></div>
        <div><b>{rec.correct}–{rec.wrong}</b><span>won, lost</span></div>
        <div><b>0</b><span>picks deleted or re-dated</span></div>
      </div>

      <div className="faq2">
        <details><summary>Can I check the record before I pay?</summary><p>Yes. Every pick is locked with its price before kickoff and graded after, wins and losses, on the <Link href="/record">record page</Link>. Pro only changes when you see a pick, never whether it counts.</p></details>
        <details><summary>Is TipLab a betting site?</summary><p>No. TipLab is research. It takes no bets and never holds your money. The trade buttons open Kalshi or Polymarket, where you trade in your own account, only where it is legal for you.</p></details>
        <details><summary>How do I cancel?</summary><p>From your account page, any time.</p></details>
      </div>
    </section>
  );
}
