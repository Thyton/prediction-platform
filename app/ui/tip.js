import { noTipReason } from "../../lib/tiprule";

const pct = (v) => (v == null || Number.isNaN(Number(v)) ? "–" : `${Math.round(Number(v) * 100)}%`);

// TipLab's tip on a game, in plain words: who, and the most it is worth paying.
// A tip shows only when the AI is 70%+ sure (the level with the public 84%
// record) AND the market roughly agrees (within 15 points). Everything else
// says "No tip" and why. The entry price is the AI's chance less 2 cents.

const WHY = {
  low: "No tip: the AI isn't sure enough",
  split: "No tip: the AI and the market disagree too much",
  nomarket: "No tip: no market price to check the AI against",
};

export function tipFor(c) {
  if (!c || c.locked) return null;
  const rows = c.rows.filter((r) => r.ai != null);
  if (!rows.length) return null;
  const side = rows.find((r) => r.pick) || [...rows].sort((a, b) => b.ai - a.ai)[0];
  const ai = side.ai;
  const mk = side.mk ?? side.px ?? null;
  const why = side.key === "draw" ? "low" : noTipReason(ai, mk);
  const level = side.pick ? "pick" : why ? "none" : "strong";
  const name = side.short || side.label;
  const max = level === "none" ? null : Math.max(1, Math.floor(ai * 100) - 2);
  const now = side.px != null ? Math.round(side.px * 100) : null;
  return {
    level, why, ai, mk, name, key: side.key,
    say: side.key === "draw" ? "Draw" : `${name} to win`,
    word: level === "strong" ? "Strong tip" : level === "pick" ? "TipLab pick" : "No tip",
    max, now, venue: side.venue || null,
    price: max == null || now == null ? null : now <= max ? "good" : "high",
    live: c.state === "in",
    done: Boolean(c.result) || ["post", "finished"].includes(c.state),
    pick: Boolean(side.pick),
    split: mk != null && Math.abs(ai - mk) > 0.15,
  };
}

const TICK = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

/** One line on a game card: "Tip: Chiefs to win · Strong". */
export function TipLine({ t }) {
  if (!t) return null;
  if (t.level === "none") return <div className="tip none"><span>{WHY[t.why] || WHY.low}</span></div>;
  return (
    <div className={"tip " + (t.level === "pick" ? "lean" : t.level)}>
      <span className="tip-say"><b>Tip</b>{t.say}</span>
      <span className="tip-lv">{t.word}</span>
    </div>
  );
}

/** The card's bottom line: when to get in. */
export function TipPrice({ t }) {
  if (!t) return null;
  if (t.done) return <span>Final</span>;
  if (t.live) return <span>Tip locked before kickoff</span>;
  if (t.level === "none") return <span>TipLab AI {pct(t.ai)}{t.now != null ? ` · ${t.venue} ${t.now}¢` : ""}</span>;
  if (t.now == null) return <span>Get in at {t.max}¢ or less</span>;
  return t.price === "good"
    ? <span className="tp good">{TICK}Good price: {t.now}¢ on {t.venue} (max {t.max}¢)</span>
    : <span className="tp high">{t.venue} {t.now}¢ is too high. Wait for {t.max}¢ or less</span>;
}

/** The big box on a game page. `track` is the public record at this confidence. */
export function TipBox({ t, track }) {
  if (!t) return null;
  return (
    <section className={"panel tipbox " + (t.level === "pick" ? "lean" : t.level)}>
      <div className="tb-top">
        <span className="tb-tag">{t.pick ? "TipLab pick" : "TipLab tip"}</span>
        <span className="tb-lv">{t.word}</span>
      </div>
      {t.level === "none" ? (
        <>
          <h2>No tip on this game</h2>
          <p className="tb-sub">
            {t.why === "split"
              ? `TipLab AI says ${pct(t.ai)}, the market says ${pct(t.mk)}. When they are this far apart the market has usually known something the AI didn't, so we skip it.`
              : t.why === "nomarket"
                ? "There's no market price to check the AI against, so we don't tip it."
                : `TipLab AI is ${pct(t.ai)} sure. We only tip at 70% or more, where its record is 84% right.`}
          </p>
        </>
      ) : (
        <>
          <div className="tb-main">
            <h2>{t.say}</h2>
            <div className="tb-pct"><b>{pct(t.ai)}</b><small>TipLab AI</small></div>
          </div>
          <ul className="tb-steps">
            {t.done ? (
              <li><b>Game over.</b> See the result above.</li>
            ) : t.live ? (
              <>
                <li><b>The game is live.</b> This tip was locked before kickoff.</li>
                <li>TipLab doesn&apos;t give in-game signals yet. Prices swing fast during play: don&apos;t chase them.</li>
              </>
            ) : (
              <>
                <li><b>Get in at {t.max}¢ or less.</b> Above that, the price is higher than the AI thinks it&apos;s worth.</li>
                {t.now != null && (
                  <li className={t.price}>
                    {t.price === "good" ? <><b>Now {t.now}¢ on {t.venue}:</b> a good price.</> : <><b>Now {t.now}¢ on {t.venue}:</b> too high. Wait, or skip this one.</>}
                  </li>
                )}
                <li><b>Hold to the end.</b> A winning share pays $1. A losing one pays nothing, so only use money you can afford to lose.</li>
              </>
            )}
          </ul>
          {track && <p className="tb-track">When TipLab AI is {track.label} sure, it has been right {track.hits} of {track.n} times.</p>}
        </>
      )}
    </section>
  );
}
