import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "../../lib/session";
import { planInfo } from "../../lib/plan";
import { gameStats } from "../../lib/game";
import { personalRecord } from "../../lib/userstats";
import { read } from "../../lib/store";
import { referralStats } from "../../lib/referral";
import { InviteShare } from "../ui/invite";
import { AppChooser } from "../ui/apps";
import SignOut from "../dashboard/signout";
import DigestToggle from "../dashboard/digest-toggle";
import ChangePassword from "./password";

// Account: who you are, your plan and billing, invites, settings, log out.
export const dynamic = "force-dynamic";
export const metadata = { title: "Your account · TipLab" };

const CHECK = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const day = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "–");

function Buy() {
  return (
    <div className="ac-buy">
      <Link className="ac-opt best" href="/upgrade?plan=year" prefetch={false}>
        <span className="ac-o-tag">Best value</span>
        <b>Pro yearly · $79</b>
        <small>$6.58 a month, save $29</small>
      </Link>
      <Link className="ac-opt" href="/upgrade?plan=month" prefetch={false}>
        <b>Pro monthly · $9</b>
        <small>Cancel any time</small>
      </Link>
    </div>
  );
}

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const plan = planInfo(user);
  const g = gameStats(user);
  const rec = personalRecord(user);
  const ref = referralStats(await read(), user);
  const inviteUrl = `https://tiplab.io/?r=${ref.code}`;

  return (
    <div className="ac">
      <header className="ac-head">
        <span className="ac-av">{user.email[0].toUpperCase()}</span>
        <div>
          <h1>{user.email}</h1>
          <p>Member since {day(user.created)} · <span className={"acct-plan" + (plan.pro ? " pro" : "")}>{plan.name}</span></p>
        </div>
      </header>

      <div className="ac-grid">
        <section className="ac-box" id="plan">
          <h2>Subscription</h2>
          <div className="ac-row"><span>Plan</span><b>{plan.name}</b></div>
          {plan.key === "free" && (
            <>
              <p className="ac-note">Free gets the daily AI pick and the top 2 AI calls. Pro gets every call, every pick when it locks, and daily AI parlays.</p>
              <Buy />
            </>
          )}
          {plan.key === "free-time" && (
            <>
              <p className="ac-note">You earned free Pro by inviting friends. To keep Pro after {plan.until}, pick a plan. Nothing is charged before then.</p>
              <Buy />
            </>
          )}
          {plan.key === "pro" && (
            <>
              <ul className="ac-list">
                <li>{CHECK}Every AI call, every day</li>
                <li>{CHECK}Every TipLab pick the moment it locks</li>
                <li>{CHECK}Daily AI parlays, every leg</li>
              </ul>
              <Link className="btn btn-ghost btn-block" href="/api/portal" prefetch={false}>Manage subscription</Link>
              <p className="ac-fine">Change your card, download invoices or cancel, on Stripe&apos;s secure page. Stripe shows the exact end date before you confirm a cancel.</p>
            </>
          )}
          {plan.key === "owner" && <p className="ac-note">Owner account: Pro is always on, nothing is billed.</p>}
        </section>

        <section className="ac-box" id="invite">
          <h2>Invite friends, get Pro free</h2>
          <p className="ac-note"><b>Every friend who goes Pro gets you a month of Pro.</b> No limit: 12 friends is a year free.</p>
          <InviteShare url={inviteUrl} />
          <div className="ac-row"><span>Friends joined</span><b>{ref.joined}</b></div>
          <div className="ac-row"><span>Went Pro</span><b>{ref.paid}</b></div>
          <div className="ac-row"><span>Free months earned</span><b>{ref.months}</b></div>
        </section>

        <section className="ac-box">
          <h2>Your game</h2>
          <div className="ac-row"><span>Level</span><b>{g.level.n} · {g.level.name}</b></div>
          <div className="ac-row"><span>XP</span><b>{g.xp}</b></div>
          <div className="ac-row"><span>Day streak</span><b>{g.streak}</b></div>
          <div className="ac-row"><span>Your calls right</span><b>{g.right} of {g.settled}</b></div>
          <div className="ac-row"><span>Picks you track</span><b>{rec.graded.length}</b></div>
          <Link className="ac-link" href="/play">Play today&apos;s games</Link>
        </section>

        <section className="ac-box">
          <h2>Settings</h2>
          <div className="ac-row"><span>Email</span><b>{user.verified ? "Confirmed" : "Not confirmed"}</b></div>
          {!user.verified && <a className="btn btn-ghost btn-block" href="/api/auth/verify/start">Confirm your email</a>}
          <DigestToggle initial={user.digestOptIn === true} />
          <ChangePassword email={user.email} />
          <div className="ac-sub">
            <h3>Where you trade</h3>
            <p className="ac-fine">Trade buttons open this app. Optional.</p>
            <AppChooser />
          </div>
        </section>
      </div>

      <div className="ac-out"><SignOut /></div>
    </div>
  );
}
