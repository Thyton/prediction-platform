// Sport groups for the category rail and the sports page. Plain data, safe in
// the browser. A group is one tap in the rail and may span several leagues.
import { DRAW_SPORTS } from "./labels";

export const GROUPS = {
  nfl: { label: "NFL", sports: ["nfl"] },
  nba: { label: "NBA", sports: ["nba", "wnba"] },
  college: { label: "College", sports: ["ncaab", "ncaaf"] },
  nhl: { label: "NHL", sports: ["nhl"] },
  soccer: { label: "Soccer", sports: [...DRAW_SPORTS] },
  esports: { label: "Esports", sports: ["esports"] },
  more: { label: "More", sports: ["mlb", "atp", "wta", "ufc"] },
};

export function groupOf(sport) {
  for (const [k, g] of Object.entries(GROUPS)) if (g.sports.includes(sport)) return k;
  return "more";
}
