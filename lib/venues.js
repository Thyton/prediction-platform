// Where a game can be traded: its Kalshi and Polymarket markets, from
// data/venues.json (engine/venues.py). Server-only. Prices are what one share
// of a side costs, 0 to 1 (shown as cents).
import fs from "node:fs";
import path from "node:path";

const NAME = { kx: "Kalshi", pm: "Polymarket" };

function load() {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "venues.json"), "utf8")).games || {};
  } catch {
    return {};
  }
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
