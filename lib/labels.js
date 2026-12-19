// Shared, server-free helpers. Safe to import from client components — keep
// lib/data.js for filesystem access only.
export function fmtTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

export const SPORT_LABEL = {
  nba: "NBA", nfl: "NFL", mlb: "MLB", nhl: "NHL", ncaab: "NCAAB", ncaaf: "NCAAF", wnba: "WNBA",
  epl: "EPL", laliga: "La Liga", seriea: "Serie A", bundesliga: "Bundesliga",
  ligue1: "Ligue 1", ucl: "Champions League", uel: "Europa League", mls: "MLS",
  brasileirao: "Brazil Série A", ligaprof: "Argentina Primera", superlig: "Turkish Süper Lig",
  ligapt: "Primeira Liga", eredivisie: "Eredivisie", ligamx: "Liga MX",
  uecl: "Conference League", eng2: "Championship", esp2: "La Liga 2",
  ger2: "2. Bundesliga", ita2: "Serie B", fra2: "Ligue 2",
  facup: "FA Cup", dfbpokal: "DFB Pokal", copadelrey: "Copa del Rey",
  unl: "Nations League", libertadores: "Libertadores", sudamericana: "Sudamericana",
  cwc: "Club World Cup",
  atp: "ATP", wta: "WTA", ufc: "UFC", esports: "Esports",
};

// Competitions where a game can end level. A pick there is "to win in regular
// time": the engine's percentages leave the draw out, and a draw grades as a loss.
export const DRAW_SPORTS = new Set([
  "epl", "laliga", "seriea", "bundesliga", "ligue1", "ucl", "uel", "mls", "brasileirao", "ligaprof",
  "superlig", "ligapt", "eredivisie", "ligamx", "uecl", "eng2", "esp2", "ger2", "ita2", "fra2",
  "facup", "dfbpokal", "copadelrey", "unl", "libertadores", "sudamericana", "cwc",
]);

export const pickedTeam = (p) => (p.side === "home" ? p.home : p.away);
export const otherTeam = (p) => (p.side === "home" ? p.away : p.home);

// The reason line under a pick. Built from the pick's own published numbers,
// never free text, so it cannot say anything the numbers do not.
export function whyLine(p) {
  const team = pickedTeam(p);
  const other = otherTeam(p);
  if (!team || !other) return "";
  const books = Number(p.bookCount) || 0;
  if (p.modelPriced || p.marketProb == null) {
    return `No bookmaker price on this one yet, so the price shown is the model's own. Ratings put ${team} ahead of ${other}.`;
  }
  const gap = Math.round((Number(p.modelProb) - Number(p.marketProb)) * 100);
  const lead = gap >= 1
    ? `TipLab AI rates ${team} ${gap} ${gap === 1 ? "point" : "points"} above the market price.`
    : `TipLab AI and the market agree on ${team}.`;
  const depth = books <= 1
    ? " Only one bookmaker is quoting, so treat the price as thin."
    : books === 2
      ? " Only two bookmakers are quoting."
      : ` The price is the best of ${books} bookmakers.`;
  return lead + depth;
}

export const pctText = (v) => (v == null || Number.isNaN(Number(v)) ? "" : `${Math.round(Number(v) * 100)}%`);

// The one record line used everywhere a summary is needed (onboarding, digest).
// Always computed from the graded ledger: never typed in, never rounded up.
export function recordLine(r) {
  if (!r || !r.graded) return "Record: no graded picks yet";
  const push = r.push ? `, ${r.push} push${r.push === 1 ? "" : "es"}` : "";
  return `Record: ${r.graded} graded, ${r.correct}–${r.wrong}${push}`;
}

// Only relative, same-site paths survive a ?next= hop, so a crafted link can't
// bounce a fresh signup off to another site.
export function safeNext(v) {
  const s = String(v || "");
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\")) return "";
  return s.slice(0, 300);
}

export const GAME_DONE = new Set(["post", "finished", "defwin"]);
const t = (g) => {
  const v = new Date(g.startsAt).getTime();
  return Number.isNaN(v) ? Infinity : v;
};

// Kickoff order the way a fan reads it: what's on now, then what's next,
// soonest first; finished games drop to the bottom, latest result first.
export function byKickoff(list) {
  const live = list.filter((g) => g.state === "in").sort((a, b) => t(a) - t(b));
  const next = list.filter((g) => g.state !== "in" && !GAME_DONE.has(g.state)).sort((a, b) => t(a) - t(b));
  const done = list.filter((g) => GAME_DONE.has(g.state)).sort((a, b) => t(b) - t(a));
  return [...live, ...next, ...done];
}

// World-event topics (engine/events.py categories).
export const CATEGORY_LABEL = {
  politics: "Politics",
  world: "World",
  economy: "Economy",
  crypto: "Crypto",
  tech: "Tech and AI",
  culture: "Culture",
  science: "Science",
};
export const CATEGORY_ORDER = ["politics", "world", "economy", "crypto", "tech", "culture", "science"];
