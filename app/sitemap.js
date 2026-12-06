import { LEAGUE_PATH } from "../lib/team";

// Sport hubs generate straight from the league table so a hub can never be
// forgotten here again (wnba and uel were both missing).
export default function sitemap() {
  const hub = (sport) => ({
    url: `https://tiplab.io/sport/${sport}`,
    changeFrequency: "hourly",
    priority: 0.8,
  });
  return [
    { url: "https://tiplab.io/", changeFrequency: "hourly", priority: 1 },
    { url: "https://tiplab.io/start", changeFrequency: "hourly", priority: 0.9 },
    { url: "https://tiplab.io/record", changeFrequency: "hourly", priority: 0.9 },
    { url: "https://tiplab.io/markets", changeFrequency: "hourly", priority: 0.7 },
    { url: "https://tiplab.io/games", changeFrequency: "hourly", priority: 0.7 },
    { url: "https://tiplab.io/pricing", changeFrequency: "monthly", priority: 0.7 },
    { url: "https://tiplab.io/method", changeFrequency: "monthly", priority: 0.6 },
    ...Object.keys(LEAGUE_PATH).map(hub),
  ];
}
