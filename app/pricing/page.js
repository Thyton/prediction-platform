import Link from "next/link";
import { getRecord } from "../../lib/data";
import { LockIcon } from "../ui/cards";
import { currentUser } from "../../lib/session";
import WhyTipLab from "../ui/why";

export const metadata = {
  title: "TipLab Pro · every pick the moment it locks",
  description: "TipLab Pro: every pick hours before kickoff, live in-play signals and alerts. $9 a month, cancel any time.",
};

const CHECK = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export const dynamic = "force-dynamic";

export default async function Pricing() {
  const rec = getRecord().forward;
  const user = await currentUser();
  return (
    <section className="pricing">
      <div className="page-head center">
        <h1>Get every pick first</h1>
        <p>The AI&apos;s numbers and the game are free. Pro gets the picks before the price moves.</p>
      </div>

      <div className="plans">
        <div className="plan plan-pro">
          <div className="pro-tag"><LockIcon size={12} /> TipLab Pro</div>
          <h2>Pro</h2>
          <p className="price"><b>$9</b><span> a month</span></p>
          <ul>
            <li>{CHECK}<span><b>Every pick the moment it locks</b>, hours before kickoff</span></li>
            <li>{CHECK}Live in-play signals: hold, get in, get out</li>
            <li>{CHECK}Browser and email alerts when a signal fires</li>
            <li>{CHECK}One tap to the market on Kalshi or Polymarket</li>
            <li>{CHECK}Everything in Free</li>
            <li>{CHECK}Cancel any time from your account</li>
          </ul>
          {user?.pro
            ? <Link className="btn btn-block" href="/dashboard">You&apos;re on Pro. See today&apos;s AI calls</Link>
            : <Link className="btn btn-block" href="/login?up=1&next=/dashboard">Get Pro</Link>}
          <p className="fine">Founding price for the first 500 members, kept for life.</p>
        </div>
        <div className="plan">
          <h2>Free</h2>
          <p className="price"><b>$0</b></p>
          <ul>
            <li>{CHECK}TipLab AI&apos;s chance on every game and question</li>
            <li>{CHECK}One free pick every day</li>
            <li>{CHECK}Every other pick at kickoff</li>
            <li>{CHECK}Your own calls and the leaderboard</li>
            <li>{CHECK}The full public record</li>
          </ul>
          <Link className="btn btn-ghost btn-block" href="/start">Sign up free</Link>
        </div>

      </div>

      <WhyTipLab />

      <div className="addons">
        <h2>Add-ons <span>coming soon</span></h2>
        <div className="ad-grid">
          <div className="ad"><b>Phone alerts</b><span>Push and Telegram the second a pick locks</span><em>$3/mo</em></div>
          <div className="ad"><b>Esports pack</b><span>Every map, series and player market</span><em>$5/mo</em></div>
          <div className="ad"><b>World events pack</b><span>Deeper AI reads on politics, crypto and the economy</span><em>$5/mo</em></div>
          <div className="ad"><b>Bankroll tracker</b><span>Track your trades and your edge over time</span><em>$2/mo</em></div>
        </div>
      </div>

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
