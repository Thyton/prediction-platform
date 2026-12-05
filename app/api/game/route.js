import { NextResponse } from "next/server";

// Match details for one game, in our own UI: score, status, team stats and
// player leaders from ESPN's free summary endpoint. Backs the expandable sheet
// on the game list — tap a row, see the story of the match, never leave the site.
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

const TEAM_STATS = {
  nba: ["fieldGoalsMade-fieldGoalsAttempted", "threePointFieldGoalsMade-threePointFieldGoalsAttempted", "rebounds", "assists", "turnovers"],
  ncaab: ["fieldGoalsMade-fieldGoalsAttempted", "rebounds", "assists", "turnovers"],
  nhl: ["shots", "hits", "faceoffWinningPct"],
  nfl: ["totalYards", "passingYards", "rushingYards", "turnovers"],
  ncaaf: ["totalYards", "passingYards", "rushingYards", "turnovers"],
  mlb: ["hits", "homeRuns", "errors"],
};

// 60s in-process cache: a match sheet is opened repeatedly while a game is live
let CACHE = new Map();
const TTL = 60 * 1000;

export async function GET(req) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") || "";
  const [sport, eid] = id.split(":");
  const path = PATHS[sport];
  if (!path || !eid) return NextResponse.json({ error: "unknown game" }, { status: 404 });

  const hit = CACHE.get(id);
  if (hit && Date.now() - hit.at < TTL) return NextResponse.json(hit.data);

  try {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${eid}`, { next: { revalidate: 45 } });
    if (!r.ok) return NextResponse.json({ error: "upstream" }, { status: 502 });
    const j = await r.json();
    const header = j.header || {};
    const comp = (header.competitions || [{}])[0];
    const st = comp.status?.type || {};
    const competitors = comp.competitors || [];
    const H = competitors.find((c) => c.homeAway === "home");
    const A = competitors.find((c) => c.homeAway === "away");

    const lines = (j.leaders || []).map((block) => ({
      team: block.team?.displayName || "",
      logo: block.team?.logo || "",
      stats: (block.leaders || []).map((s) => ({
        name: s.name || "",
        top: (s.leaders || []).slice(0, 2).map((a) => ({
          name: a.athlete?.displayName || "",
          value: a.displayValue || "",
          headshot: a.athlete?.headshot || "",
        })),
      })),
    }));

    // team-level stat comparison when the sport publishes them
    let teamStats = null;
    const want = TEAM_STATS[sport];
    if (want && Array.isArray(j.boxscore?.teams)) {
      const byTeam = j.boxscore.teams.map((t) => ({
        team: t.team?.displayName || "",
        logo: t.team?.logo || "",
        stats: (t.statistics || [])
          .filter((s) => want.includes(s.name))
          .map((s) => ({ name: s.name, display: s.displayValue }))
          .filter((s) => s.display),
      }));
      if (byTeam.every((t) => t.stats.length)) teamStats = byTeam;
    }

    const data = {
      id,
      sport,
      status: st.shortDetail || st.detail || "",
      state: st.state || "",
      home: H ? { name: H.team?.displayName, abbr: H.team?.abbreviation, logo: H.team?.logo, score: Number(H.score) || 0, winner: H.winner ?? null } : null,
      away: A ? { name: A.team?.displayName, abbr: A.team?.abbreviation, logo: A.team?.logo, score: Number(A.score) || 0, winner: A.winner ?? null } : null,
      leaders: lines,
      teamStats,
      generatedAt: new Date().toISOString(),
    };
    CACHE = new Map([[id, { at: Date.now(), data }]]);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "fetch failed" }, { status: 502 });
  }
}
