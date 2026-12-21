import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "../../lib/session";
import { personalRecord } from "../../lib/userstats";
import { gameStats } from "../../lib/game";
import { aiRecs } from "../../lib/recs";
import Recs from "../ui/recs";
import { DailyPick } from "../ui/insight";
import { dailyPick } from "../../lib/daily";
import { read } from "../../lib/store";
import { referralStats, GOAL, FRIEND_DAYS } from "../../lib/referral";
import { InviteShare } from "../ui/invite";
import { AppChooser } from "../ui/apps";
import SignOut from "./signout";
import DigestToggle from "./digest-toggle";
import Upgrade from "./upgrade";

// The member home: what TipLab AI recommends today first, then your game
// stats and account. Owners and Pro members see every call.
export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const upgraded = (await searchParams)?.upgraded;
  const me = personalRecord(user);
  const g = gameStats(user);
  const freeUntil = user.proFree ? new Date(user.proUntil).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null;
  const plan = user.owner ? "Owner · Pro" : freeUntil ? `Pro free until ${freeUntil}` : user.pro ? "Pro" : "Free";
  const ref = referralStats(await read(), user);
  const inviteUrl = `https://tiplab.io/?r=${ref.code}`;

  return (
    <div className="me">
      <header className="me-head">
        <div className="me-id">
          <span className="lv-badge">{g.level.n}</span>
          <div>
            <h1>{g.level.name}</h1>
            <p>{user.email} <span className={"st" + (user.pro ? " pro" : "")}>{plan}</span></p>
          </div>
        </div>
        <div className="me-nums">
          <div><b>{g.xp}</b><span>XP</span></div>
          <div><b>{g.streak}</b><span>day streak</span></div>
          <div><b>{g.right}/{g.settled}</b><span>your calls right</span></div>
        </div>
      </header>
      {upgraded && !user.pro && <p className="ok">Payment received. Pro switches on in a few seconds, refresh if it hasn&apos;t.</p>}
      {upgraded && user.pro && <p className="ok">You&apos;re Pro. Welcome.</p>}

      <div className="me-grid">
        <section className="me-main">
          <DailyPick daily={dailyPick(user)} />
          <div className="me-title"><h2>Today&apos;s AI calls</h2><Link href="/" className="btn btn-ghost btn-sm">Play the deck</Link></div>
          <Recs recs={aiRecs(user)} />
        </section>

        <aside className="me-side">
          {(!user.pro || user.proFree) && (
            <section className="side-box me-up">
              <span className="pro-tag">TipLab Pro</span>
              <h3>Every AI call, every day</h3>
              <p>All of today&apos;s AI calls, and every TipLab pick the moment it locks. $9 a month, cancel any time.</p>
              <Upgrade />
            </section>
          )}
          <section className="side-box inv" id="invite">
            <div className="side-head"><h2>Invite friends, get Pro free</h2></div>
            <ul className="inv-rules">
              <li><b>Your friend</b> gets {FRIEND_DAYS} days of Pro free</li>
              <li><b>{GOAL} friends who play</b> = 1 month of Pro for you</li>
              <li><b>1 friend who goes Pro</b> = 1 month of Pro for you</li>
            </ul>
            <InviteShare url={inviteUrl} />
            <div className="inv-prog">
              <div className="inv-bar"><i style={{ width: `${((GOAL - ref.toNext) / GOAL) * 100}%` }} /></div>
              <span>{GOAL - ref.toNext} of {GOAL} friends playing · {ref.joined} joined · {ref.months} free {ref.months === 1 ? "month" : "months"} earned</span>
            </div>
          </section>
          <section className="side-box">
            <div className="side-head"><h2>Where you trade</h2></div>
            <p className="me-note">Every Trade button opens this app.</p>
            <AppChooser />
          </section>
          <section className="side-box">
            <div className="side-head"><h2>Your record</h2></div>
            <div className="me-rec">
              <div><b>{me.graded.length}</b><span>picks tracked</span></div>
              <div><b>{me.accuracy != null ? `${Math.round(me.accuracy * 100)}%` : "–"}</b><span>accuracy</span></div>
              <div><b className={me.units >= 0 ? "pos" : "neg"}>{me.units >= 0 ? "+" : ""}{me.units}</b><span>units</span></div>
              <div><b>{g.beatAi}</b><span>times you beat the AI</span></div>
            </div>
          </section>
          <section className="side-box me-set">
            <div className="side-head"><h2>Account</h2></div>
            {!user.verified && <a className="btn btn-ghost btn-block" href="/api/auth/verify/start">Confirm your email</a>}
            {user.pro && !user.owner && <Link className="btn btn-ghost btn-block" href="/api/portal">Billing and cancel</Link>}
            <DigestToggle initial={user.digestOptIn === true} />
            <SignOut />
          </section>
        </aside>
      </div>
    </div>
  );
}
