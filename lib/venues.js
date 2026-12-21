// Where a game can be traded: its Kalshi and Polymarket markets, from
// data/venues.json (engine/venues.py). Server-only. Prices are what one share
// of a side costs, 0 to 1 (shown as cents).
import fs from "node:fs";
import path from "node:path";

const NAME = { kx: "Kalshi", pm: "Polymarket" };

// read once a minute at most: every card on a page asks for its prices
let CACHE = { at: 0, v: null };
function load() {
  if (CACHE.v && Date.now() - CACHE.at < 60e3) return CACHE.v;
  try {
    CACHE = { at: Date.now(), v: JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "venues.json"), "utf8")).games || {} };
  } catch {
    CACHE = { at: Date.now(), v: {} };
  }
  return CACHE.v;
}

/** [{key, name, url, p: {home, away, draw}}] for one game, Kalshi first. */
export function venuesFor(gameId, all = load()) {
  const row = all[gameId];
  if (!row) return [];
  return ["kx", "pm"]
    .filter((k) => row[k]?.url && row[k]?.p)
    .map((k) => ({ key: k, name: NAME[k], url: row[k].url, p: row[k].p }));
}

export function allVenues() {
  return load();
}
