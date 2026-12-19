import Link from "next/link";
import { topPicks, getRecord, getLive, fmtTime, SPORT_LABEL } from "../../lib/data";
import { recordLine } from "../../lib/labels";
import { currentUser } from "../../lib/session";
import { canSeePick } from "../../lib/access";
import { isFollowing } from "../../lib/userstats";
import FollowButton from "../follow-button";
import CopyDesk from "../copy-desk";

// Onboarding: read the desk -> track a pick -> it grades itself. A stranger
// should track a first pick inside a minute, so this is three picks and one
// button each, nothing else to read first. Pages only READ cookies here.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Start here — your first pick in a minute · TipLab",
  description: "The desk's three strongest open picks, each with a one-tap Track. Every pick is graded in public.",
};

export default async function Start() {
  const user = await currentUser();
  // free members start with the picks they may see; the rest are Pro until kickoff
  const picks = topPicks(8).filter((p) => canSeePick(user, p)).slice(0, 3);
  const fwd = getRecord().forward;
  const tracked = picks.filter((p) => isFollowing(user, p.gameId)).length;
  const deskOpen = (getLive().picks || []).filter((p) => !p.result && new Date(p.startsAt).getTime() > Date.now());

  return (
    <section className="start">
      <p className="eyebrow">START HERE</p>
      <h1 style={{ fontSize: "2rem", marginTop: 6 }}>Your first pick, in a minute.</h1>
      <ol className="start-steps">
        <li><b>Read the desk.</b> Each pick shows the price, the model&apos;s probability and why.</li>
        <li><b>Tap + Track</b> on the one you like. {user ? "" : "A free account takes ten seconds."}</li>
        <li><b>It grades itself.</b> Win or lose, it lands in your own record after the final whistle.</li>
      </ol>
      <p className="pulse-line">
        <b>{recordLine(fwd)}</b> · every pick locked before kickoff · <Link href="/record">see each one →</Link>
      </p>

      {picks.length ? (
        <div className="start-picks">
          {picks.map((p, i) => {
            const picked = p.side === "home" ? p.home : p.away;
            const logo = p.side === "home" ? p.homeLogo : p.awayLogo;
            return (
              <article className="pick start-pick" key={p.gameId}>
                <div className="pick-main">
                  <div className="pick-league">
                    <span className="start-rank">#{i + 1}</span>
                    <span className="league">{SPORT_LABEL[p.sport] || p.league}</span>
                    <span>{fmtTime(p.startsAt)}</span>
                  </div>
                  <div className="start-match">
                    <Link href={`/p/${encodeURIComponent(p.gameId)}`}>{p.away} <em>at</em> {p.home}</Link>
                  </div>
                  <div className="pick-choice">
                    {logo && <img src={logo} alt="" />}
                    <span>Pick: {picked}</span>
                    <FollowButton gameId={p.gameId} following={isFollowing(user, p.gameId)} />
                  </div>
                  {p.why && <div className="why">{p.why}</div>}
                </div>
                <div className="pick-right">
                  <div className="pick-edge">
                    {(p.modelProb * 100).toFixed(0)}%
                    <small className="edge-kind">model prob</small>
                  </div>
                  <div className="pick-price">{Number(p.price).toFixed(2)}{p.modelPriced ? "*" : ""}</div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty">
          No open picks right now. The board refills on the next scan — we never pad it with filler.
        </div>
      )}
      {deskOpen.length > 1 && (
        <p className="deskbar">
          <CopyDesk count={deskOpen.length} done={Boolean(user) && deskOpen.every((p) => isFollowing(user, p.gameId))} next="/start" />
          <span>Or take the lot: every open pick, 1u each.</span>
        </p>
      )}
      {picks.some((p) => p.modelPriced) && (
        <p className="muted-note">* model price — no bookmaker quote yet, so the price is the model&apos;s own.</p>
      )}

      <p style={{ marginTop: 22, display: "flex", gap: 9, flexWrap: "wrap" }}>
        {user && tracked > 0 ? (
          <Link className="btn" href="/dashboard">Your record →</Link>
        ) : null}
        <Link className={user && tracked > 0 ? "btn btn-ghost" : "btn"} href="/#tips">See the whole desk →</Link>
        {!user && <Link className="btn btn-ghost" href="/login">I have an account</Link>}
      </p>
    </section>
  );
}
