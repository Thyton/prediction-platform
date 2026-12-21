// Why TipLab AI made its call, and whether the game's prices look clean.
// Server-only. Every sentence is built from numbers the engine published;
// nothing is claimed that the data can't show.
import { getGames, getOutlook, getLive, getLineHistory, SPORT_LABEL } from "./data";
import { venuesFor, allVenues } from "./venues";
import { proofStats, trackFor } from "./proof";

const pts = (x) => Math.round(Math.abs(x) * 100);
const cents = (p) => `${Math.round(p * 100)}¢`;

function sideName(g, key) {
  return key === "home" ? g.home : key === "away" ? g.away : "a draw";
}

// the favourite's decimal odds at the oldest and newest snapshot
function movement(hist, g, now) {
  const rows = (hist[g.id] || []).filter((r) => new Date(r[0]).getTime() > now - 72 * 3600e3);
  if (rows.length < 2) return null;
  const first = Number(rows[0][1]), last = Number(rows[rows.length - 1][1]);
  if (!(first > 1 && last > 1)) return null;
  const hours = Math.round((new Date(rows[rows.length - 1][0]) - new Date(rows[0][0])) / 3600e3);
  return { first, last, change: last / first - 1, hours, favSide: g.markets?.h2h?.favSide || null };
}

/**
 * gameId -> { side, name, ai, reasons: [text], integrity: { status, checks: [{ok, text}] } }
 * or null when TipLab AI has no number on the game.
 */
export function gameInsight(gameId, { now = Date.now(), outlook = getOutlook(), games = null, venues = allVenues(), hist = getLineHistory(), alerts = null, proof = proofStats() } = {}) {
  const g = (games || getGames()).find((x) => x.id === gameId);
  const o = outlook.get(gameId);
  if (!g || !o?.p) return null;
  const i = o.p.indexOf(Math.max(...o.p));
  const side = o.keys[i];
  const ai = o.p[i];
  const name = sideName(g, side);
  const vs = venuesFor(gameId, venues);
  const book = o.m ? o.m[i] : null;
  const prices = [
    ...(book != null ? [{ src: "bookmakers", p: book }] : []),
    ...vs.filter((v) => v.p?.[side] != null).map((v) => ({ src: v.name, p: v.p[side] })),
  ];
  const ref = vs.find((v) => v.p?.[side] != null);

  // ── top reasons ──
  const reasons = [];
  const track = trackFor(ai, proof);
  if (track) reasons.push(`When TipLab AI is ${track.label} sure, it has been right ${track.hits} of ${track.n} times.`);
  const mk = ref ? ref.p[side] : book;
  if (mk != null) {
    const d = ai - mk;
    const where = ref ? `${ref.name} at ${cents(mk)}` : `the market at ${Math.round(mk * 100)}%`;
    if (Math.abs(d) < 0.03) reasons.push(`The money agrees: ${name} trades on ${where}.`);
    else if (d > 0) reasons.push(`TipLab AI rates ${name} ${pts(d)} points higher than ${where}.`);
    else reasons.push(`The money agrees and goes further: ${name} trades on ${where}.`);
  }
  if (o.depth) reasons.push(`Built from ${o.depth}+ past games of each team.`);
  if (side === "home" && g.sport !== "esports") reasons.push(`Home advantage, sized for ${SPORT_LABEL[g.sport] || g.league}.`);
  const mv = movement(hist, g, now);
  if (mv && mv.favSide === side && mv.change <= -0.03) reasons.push(`Money has moved toward ${name} since the line opened.`);

  // ── integrity check ──
  const checks = [];
  if (prices.length >= 2) {
    const spread = Math.max(...prices.map((x) => x.p)) - Math.min(...prices.map((x) => x.p));
    const names = prices.map((x) => x.src).join(", ");
    checks.push(spread <= 0.06
      ? { ok: true, text: `Prices agree across ${prices.length} markets (${names})` }
      : { ok: false, text: `Markets disagree by ${pts(spread)} points (${names})` });
  }
  if (mv) {
    const drift = mv.favSide ? mv.change : 0;
    checks.push(drift >= 0.08
      ? { ok: false, text: `The favourite's price drifted ${Math.round(drift * 100)}% in ${mv.hours}h: money is moving the other way` }
      : { ok: true, text: `No unusual price moves in the last ${Math.max(mv.hours, 1)}h` });
  }
  const al = (alerts || getLive().alerts || []).find((a) => a.gameId === gameId);
  if (al && (al.flags || []).some((f) => f.startsWith("Drift against"))) {
    if (!checks.some((c) => !c.ok && c.text.includes("drifted"))) checks.push({ ok: false, text: "Late money against the favourite flagged by the engine" });
  }
  if (vs.length) checks.push({ ok: true, text: `Listed on regulated exchanges (${vs.map((v) => v.name).join(" and ")})` });
  const status = !checks.length ? "none" : checks.some((c) => !c.ok) ? "watch" : "clear";

  return { gameId, side, name, ai, reasons: reasons.slice(0, 4), integrity: { status, checks } };
}
