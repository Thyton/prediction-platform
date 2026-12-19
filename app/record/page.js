import { LocalTime } from "../ui/client";
import { getOutlookRecord, getRecord, getLedger, readBacktest, backtestMeta, getBySport, streakOf, fmtTime, SPORT_LABEL } from "../../lib/data";
import { leaderboardRows } from "../../lib/pickem";
import { getWorldRecord, CATEGORY_LABEL } from "../../lib/world";
import { pctText } from "../../lib/labels";
import Link from "next/link";

export const dynamic = "force-dynamic";


function TeamPill({ p, side }) {
  const isHome = side === "home";
  const name = isHome ? p.home : p.away;
  const logo = isHome ? p.homeLogo : p.awayLogo;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      {logo && <img src={logo} alt="" width={22} height={22} style={{ borderRadius: 4 }} />}
      <span className="side">{name}</span>
    </span>
  );
}

export default async function RecordPage() {
  const r = getRecord();
  const meta = backtestMeta();
  // each table holds only its own source, so no pick is listed twice
  const all = readBacktest().filter((i) => i.result).reverse();
  const forward = getLedger().filter((i) => i.result).reverse();
  const bySport = getBySport();
  const streak = streakOf(getLedger());
  const board = await leaderboardRows();
  // "last 100" strips: the record is public in full, these are just the
  // windows people actually scan (this week, this month).
  const strip = (n) => getLedger().filter((i) => i.result).slice(-n).reverse();
  const week = strip(100);
  const wr = getWorldRecord();
  const orc = getOutlookRecord();
  const bucketRows = Object.entries(orc.buckets || {}).sort((a, b) => parseInt(a[0]) - parseInt(b[0]));
  const graded2 = getLedger().filter((i) => ["correct", "wrong"].includes(i.result) && Number(i.price) > 1);
  const breakEven = graded2.length
    ? Math.round((graded2.length / graded2.reduce((a, i) => a + Number(i.price), 0)) * 100)
    : null;

  const table = (rows, withLock) => (
    <table>
      <thead>
        <tr><th>Match</th><th>Play</th><th className="hide-sm">Price</th><th className="hide-sm">Score</th><th>Result</th><th>Units</th></tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.gameId}>
            <td>
              <span className="league">{SPORT_LABEL[p.sport] || p.league}</span>
              {p.match}
              <small>
                starts {fmtTime(p.startsAt)}
                {withLock && p.lockTs ? ` · locked ${fmtTime(p.lockTs)}` : ""}
                {p.settledAt ? ` · graded ${fmtTime(p.settledAt)}` : ""}
              </small>
            </td>
            <td><TeamPill p={p} side={p.side} /></td>
            <td className="hide-sm">{Number(p.price).toFixed(2)}{p.modelPriced ? <small> model price</small> : null}</td>
            <td className="hide-sm">{p.final || "—"}</td>
            <td className={p.result === "correct" ? "win" : p.result === "push" ? "" : "loss"}>
              {p.result === "correct" ? "Won" : p.result === "push" ? "Push" : "Lost"}
            </td>
            <td className={p.profitUnits > 0 ? "win" : p.profitUnits < 0 ? "loss" : ""}>
              {p.profitUnits > 0 ? "+" : ""}{Number(p.profitUnits).toFixed(2)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Track record</p>
        <h1>Every forecast, every result.</h1>
        <p className="lede">
          Locked before the event, graded after it. Nothing is deleted or re-dated, and the losses stay in.
        </p>
      </section>

      <section>
        <div className="section-head">
          <div><h2>Sports and esports picks</h2></div>
          <span className="status">One flat unit per pick</span>
        </div>
        <div className="stats">
          <div><strong>{r.forward.graded}</strong><span>picks graded</span></div>
          <div><strong>{r.forward.correct}–{r.forward.wrong}</strong><span>won, lost{r.forward.push ? `, ${r.forward.push} push` : ""}</span></div>
          <div><strong className={r.forward.units >= 0 ? "pos" : "neg"}>{r.forward.units >= 0 ? "+" : ""}{r.forward.units}</strong><span>units</span></div>
          <div>
            <strong className={streak.kind === "correct" ? "pos" : streak.kind === "wrong" ? "neg" : ""}>
              {streak.n ? `${streak.n} ${streak.kind === "correct" ? (streak.n === 1 ? "win" : "wins") : (streak.n === 1 ? "loss" : "losses")}` : "–"}
            </strong>
            <span>current run</span>
          </div>
        </div>
        <p className="muted-note">
          {r.forward.accuracy != null && <>Hit rate {Math.round(r.forward.accuracy * 100)}%. </>}
          {breakEven && <>At the prices taken, picks need to win about {breakEven}% of the time to break even, which is why a good hit rate can still lose units. </>}
          {r.forward.graded < 50 && <>The sample is still small: judge it at about 50 picks.</>}
        </p>
        <p className="muted-note">
          Model change, 19 Dec 2026: the ratings had been counting recent results many times over. They are now
          rebuilt each day from every result counted once, with home advantage set per sport. Picks locked before
          that date used the old ratings and stay on the record exactly as they were graded.
        </p>
        {forward.length ? table(forward, true) : <div className="empty">No picks graded yet.</div>}
      </section>

      <section id="games">
        <div className="section-head">
          <div><h2>Every game: TipLab AI against the market</h2></div>
          <span className="status">{orc.since ? <>Started <LocalTime iso={orc.since} mode="date" /></> : "Starting now"}</span>
        </div>
        <div className="stats">
          <div><strong>{orc.open}</strong><span>games locked and waiting</span></div>
          <div><strong>{orc.graded}</strong><span>games graded</span></div>
          <div><strong>{orc.graded ? `${Math.round(orc.hitRate * 100)}%` : "–"}</strong><span>AI favourite won</span></div>
          <div>
            <strong>{orc.brierAi != null ? `${orc.brierAi.toFixed(3)} / ${orc.brierMarket.toFixed(3)}` : "–"}</strong>
            <span>error score, AI / market</span>
          </div>
        </div>
        <p className="muted-note">
          Not picks: TipLab AI&apos;s number on every rated game, locked before kickoff and graded after it, so the
          sample grows by hundreds a day. Lower error score is better. Soccer counts the draw as its own outcome.
        </p>
        {bucketRows.length > 0 && (
          <table>
            <thead><tr><th>When the AI said</th><th>Games</th><th>It happened</th></tr></thead>
            <tbody>
              {bucketRows.map(([band, b]) => (
                <tr key={band}>
                  <td>{band}%</td>
                  <td>{b.n}</td>
                  <td>{b.n ? `${Math.round((b.hits / b.n) * 100)}%` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section id="world">
        <div className="section-head">
          <div><h2>World events scorecard</h2></div>
          <span className="status">Started <LocalTime iso={wr.since} mode="date" /></span>
        </div>
        <div className="stats">
          <div><strong>{wr.open}</strong><span>forecasts locked and open</span></div>
          <div><strong>{wr.graded}</strong><span>resolved and graded</span></div>
          <div><strong>{wr.brierAi != null ? wr.brierAi.toFixed(3) : "–"}</strong><span>AI error score</span></div>
          <div><strong>{wr.brierCrowd != null ? wr.brierCrowd.toFixed(3) : "–"}</strong><span>crowd error score</span></div>
        </div>
        <p className="muted-note">
          Each resolved question is scored with the Brier score: 0 is a perfect forecast, 0.25 is a coin flip
          on a yes/no question, lower is better. The crowd is scored on its price at the moment TipLab locked,
          so both are judged on the same information.
          {wr.graded > 0 && <> So far the AI was closer on {wr.aiCloser} and the crowd on {wr.crowdCloser}.</>}
        </p>
        {wr.recent.length ? (
          <table>
            <thead>
              <tr><th>Question</th><th>Outcome</th><th className="hide-sm">TipLab AI</th><th className="hide-sm">Crowd</th><th>Closer</th></tr>
            </thead>
            <tbody>
              {wr.recent.map((g) => {
                const top = g.outcomes.reduce((a, b) => (b.ai > a.ai ? b : a), g.outcomes[0]);
                const ai = g.result.brierAi;
                const cr = g.result.brierCrowd;
                return (
                  <tr key={g.eventId + g.lockTs}>
                    <td>
                      <span className={`tag cat-${g.category}`}>{CATEGORY_LABEL[g.category] || g.category}</span>
                      {g.title}
                      <small>locked <LocalTime iso={g.lockTs} mode="date" /> · resolved <LocalTime iso={g.result.settledAt} mode="date" /></small>
                    </td>
                    <td>{g.result.label}</td>
                    <td className="hide-sm">{g.kind === "binary" ? pctText(top.ai) : `${top.label} ${pctText(top.ai)}`}</td>
                    <td className="hide-sm">{g.kind === "binary" ? pctText(top.crowd) : `${top.label} ${pctText(top.crowd)}`}</td>
                    <td className={ai < cr ? "win" : ai > cr ? "loss" : ""}>{Math.abs(ai - cr) < 1e-4 ? "Level" : ai < cr ? "AI" : "Crowd"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="empty">
            Nothing has resolved yet. The first questions close within days. <Link href="/markets">See the open forecasts</Link>
          </div>
        )}
      </section>

      <section>
        <div className="section-head">
          <div><h2>Members against the AI</h2></div>
        </div>
        {board.length ? (
          <table>
            <thead>
              <tr><th>Member</th><th>Record</th><th>Win %</th><th className="hide-sm">Picks graded</th></tr>
            </thead>
            <tbody>
              {board.map((row, i) => (
                <tr key={row.user}>
                  <td><span className="league">#{i + 1}</span> {row.user}</td>
                  <td>{row.won}–{row.settled - row.won}</td>
                  <td className={row.winPct >= 50 ? "win" : "loss"}>{row.winPct.toFixed(1)}%</td>
                  <td className="hide-sm">{row.settled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted-note">
            No one on the board yet. Open any game in <a href="/games">Sports</a>, tap Details and make your
            call before kickoff. Five graded calls put you on the board.
          </p>
        )}
      </section>

      <section>
        <div className="section-head">
          <div><h2>By competition</h2></div>
        </div>
        <table>
          <thead>
            <tr><th>Competition</th><th>W</th><th>L</th><th>Push</th><th>Accuracy</th><th>Units</th></tr>
          </thead>
          <tbody>
            {[...bySport].sort((a, b) => (b.units || 0) - (a.units || 0)).map((s) => (
              <tr key={s.sport}>
                <td><span className="league">{SPORT_LABEL[s.sport] || s.sport}</span></td>
                <td className="win">{s.w}</td>
                <td className="loss">{s.l}</td>
                <td>{s.p}</td>
                <td className={s.accuracy == null ? "" : s.accuracy >= 0.5 ? "win" : "loss"}>
                  {s.accuracy != null ? (s.accuracy * 100).toFixed(0) + "%" : "—"}
                </td>
                <td className={s.units > 0 ? "win" : s.units < 0 ? "loss" : ""}>
                  {s.units > 0 ? "+" : ""}{s.units}
                </td>
              </tr>
            ))}
            {!bySport.length && (
              <tr><td colSpan={6} className="empty">Nothing graded yet.</td></tr>
            )}
          </tbody>
        </table>
        <p className="muted-note">A competition running negative raises its own bar for new picks automatically once it has 20 graded.</p>
      </section>

      <section>
        <div className="section-head">
          <div><h2>Most recent 100</h2></div>
        </div>
        {week.length ? table(week, true) : <div className="empty">No graded picks yet.</div>}
      </section>

      <section>
        <div className="section-head">
          <div><h2>Backtest: same rules replayed on earlier days</h2></div>
        </div>
        <div className="stats">
          <div><strong>{r.backtest.graded}</strong><span>replayed picks</span></div>
          <div><strong>{r.backtest.accuracy != null ? (r.backtest.accuracy * 100).toFixed(1) + "%" : "—"}</strong><span>backtest accuracy</span></div>
          <div><strong className={r.backtest.units >= 0 ? "pos" : "neg"}>{r.backtest.units >= 0 ? "+" : ""}{r.backtest.units}</strong><span>backtest units</span></div>
          <div><strong>{r.backtest.correct}–{r.backtest.wrong}</strong><span>W–L</span></div>
        </div>
        <p className="muted-note">
          Never counted in the live record. A replay across {meta.sports} competitions: ratings are rebuilt day by
          day so no future result leaks backwards, but prices come from one historical source rather than
          every bookmaker open at the time. Tennis and esports are left out because no historical prices exist for them.
        </p>
        {all.length ? table(all, false) : <div className="empty">No replayed picks yet.</div>}
      </section>
    </>
  );
}
