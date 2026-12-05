export const dynamic = "force-dynamic";
// Health probe for the data pipeline. Returns env booleans and, when a sport is
// named, a live odds-API check. It deliberately does NOT return the key itself:
// the engine reads engine/.env (or the GitHub secret) directly, and this route
// is public — it used to leak ODDS_API_KEY to anyone who asked.
export async function GET(req) {
  const key = process.env.ODDS_API_KEY || "";
  const sport = new URL(req.url).searchParams.get("sport") || "";
  const out = { hasOddsKey: Boolean(key), dbOk: Boolean(process.env.DATABASE_URL), stripe: Boolean(process.env.STRIPE_SECRET_KEY) };
  if (sport && key) {
    try {
      const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sport}/odds?apiKey=${key}&regions=us&markets=h2h&oddsFormat=decimal`, { cache: "no-store" });
      const t = await r.text();
      out.ok = r.ok;
      out.events = r.ok ? JSON.parse(t).length : 0;
      if (!r.ok) out.err = t.slice(0, 120);
    } catch (e) { out.err = String(e.message).slice(0, 90); }
  }
  return Response.json(out);
}
