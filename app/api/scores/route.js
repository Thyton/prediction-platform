import { NextResponse } from "next/server";

// Batch live scores for the homepage strip. One request returns every in-play
// game across the tracked leagues — the per-game /api/score route stays for the
// in-card watch panel; this one powers a whole board with a single poll.
// Reads ESPN scoreboards for the tracked date window (UTC today ± 1) and picks
// out the events whose state is "in".
export const dynamic = "force-dynamic";

const PATHS = {
  nba: "basketball/nba", ncaab: "basketball/mens-college-basketball", wnba: "basketball/wnba",
  nfl: "football/nfl", ncaaf: "football/college-football", mlb: "baseball/mlb", nhl: "hockey/nhl",
  epl: "soccer/eng.1", laliga: "soccer/esp.1", seriea: "soccer/ita.1",
  bundesliga: "soccer/ger.1", ligue1: "soccer/fra.1", ucl: "soccer/uefa.champions",
  uel: "soccer/uefa.europa", uecl: "soccer/uefa.europa.conf",
  eng2: "soccer/eng.2", esp2: "soccer/esp.2", ger2: "soccer/ger.2",
  ita2: "soccer/ita.2", fra2: "soccer/fra.2",
  facup: "soccer/eng.fa", dfbpokal: "soccer/ger.dfb_pokal", copadelrey: "soccer/esp.copa_del_rey",
  unl: "soccer/uefa.nations", libertadores: "soccer/conmebol.libertadores",
  sudamericana: "soccer/conmebol.sudamericana", cwc: "soccer/fifa.cwc",
  mls: "soccer/usa.1", brasileirao: "soccer/bra.1",
  ligaprof: "soccer/arg.1", superlig: "soccer/tur.1", ligapt: "soccer/por.1",
  eredivisie: "soccer/ned.1", ligamx: "soccer/mex.1",
};

// 30s server-side cache: the strip polls every 30s, and with ~20 leagues behind
// one request the fan-out must not repeat for every viewer.
let CACHE = { at: 0, data: null };
const TTL = 30 * 1000;

export async function GET() {
  if (CACHE.data && Date.now() - CACHE.at < TTL) {
    return NextResponse.json(CACHE.data);
  }
  const base = new Date();
  const days = [-1, 0, 1].map((k) => {
    const d = new Date(base.getTime() + k * 864e5);
    return d.toISOString().slice(0, 10).replace(/-/g, "");
  });

  const out = [];
  // ESPN's scoreboard accepts ONE date per request (comma/dash ranges return
  // empty on some sports), so this is one request per league per day.
  await Promise.all(
    Object.entries(PATHS).map(async ([sport, path]) => {
      for (const day of days) {
        try {
          const r = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?dates=${day}`,
            { next: { revalidate: 30 } }
          );
          if (!r.ok) continue;
          const j = await r.json();
          for (const ev of j.events || []) {
            const comp = (ev.competitions || [{}])[0];
            const st = comp.status?.type?.state;
            if (st !== "in" && st !== "post") continue;
            const H = (comp.competitors || []).find((c) => c.homeAway === "home");
            const A = (comp.competitors || []).find((c) => c.homeAway === "away");
            if (!H || !A) continue;
            out.push({
              id: `${sport}:${ev.id}`,
              sport,
              league: j.leagues?.[0]?.abbreviation || sport.toUpperCase(),
              home: H.team?.displayName || "",
              away: A.team?.displayName || "",
              homeAbbr: H.team?.abbreviation || "",
              awayAbbr: A.team?.abbreviation || "",
              homeLogo: H.team?.logo || "",
              awayLogo: A.team?.logo || "",
              hs: Number(H.score) || 0,
              as_: Number(A.score) || 0,
              state: st,
              clock: comp.status?.displayClock || "",
              detail: comp.status?.type?.shortDetail || "",
              startsAt: ev.date || "",
            });
          }
        } catch {
          /* one league/day failing must not blank the strip */
        }
      }
    })
  );
  // live first, then soonest
  out.sort((a, b) => (a.state === b.state ? String(a.startsAt).localeCompare(String(b.startsAt)) : a.state === "in" ? -1 : 1));
  const data = { generatedAt: new Date().toISOString(), games: out.slice(0, 60) };
  CACHE = { at: Date.now(), data };
  return NextResponse.json(data);
}
