import Link from "next/link";
import { getRecord } from "../../lib/data";
import { LockIcon } from "../ui/cards";

export const metadata = {
  title: "TipLab Pro · every pick the moment it locks",
  description: "TipLab Pro: every pick hours before kickoff, live in-play signals and alerts. $9 a month, cancel any time.",
};

const CHECK = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export default function Pricing() {
  const rec = getRecord().forward;
  return (
    <section className="pricing">
      <div className="page-head center">
        <h1>Get every pick the moment it locks</h1>
        <p>TipLab AI&apos;s chance on every game and world event is free. Pro gets the picks first.</p>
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
            <li>{CHECK}Everything in Free</li>
            <li>{CHECK}Cancel any time from your account</li>
          </ul>
          <Link className="btn btn-block" href="/login?up=1&next=/dashboard">Get Pro</Link>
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

      <div className="proof">
        <div><b>{rec.graded}</b><span>picks graded in public</span></div>
        <div><b>{rec.correct}–{rec.wrong}</b><span>won, lost</span></div>
        <div><b>0</b><span>picks deleted or re-dated</span></div>
      </div>

      <div className="faq2">
        <details><summary>Can I check the record before I pay?</summary><p>Yes. Every pick is locked with its price before kickoff and graded after, wins and losses, on the <Link href="/record">record page</Link>. Pro only changes when you see a pick, never whether it counts.</p></details>
        <details><summary>Is TipLab a betting site?</summary><p>No. TipLab is research. It takes no bets and never holds your money. If you bet, only do it where it is legal for you.</p></details>
        <details><summary>How do I cancel?</summary><p>From your account page, any time.</p></details>
      </div>
    </section>
  );
}
