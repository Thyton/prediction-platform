"""
PandaScore bridge — esports odds (CS2 first).

Activates only when PANDASCORE_TOKEN is set; otherwise it is invisible and the
engine behaves exactly as before. Free tier: 10k requests/month, 100 req/min.

bo3.gg gives us fixtures and results with no prices, so esports picks are
model-priced only. This module attaches real bookmaker moneylines to the
collected games by team-name matching, letting the model's market gates
(replay: 88% above 0.72) grade esports the same way they grade everything
else.

Usage: imported by collector.py after the bo3 collect. Never raises on
failure — esports prices are an upgrade, not a dependency.
"""
import json, os, sys, urllib.request, urllib.error, unicodedata, re

BASE = "https://api.pandascore.co"
TOKEN = os.environ.get("PANDASCORE_TOKEN", "")
UA = {"User-Agent": "TipLab/1.0 (+https://tiplab.io)", "Accept": "application/json"}

CS_GAME_ID = 3  # PandaScore videogame id for CS2 (Counter-Strike 2)


def norm(name):
    """Loose team-name key, same style as oddsapi.norm so matching agrees."""
    if not name:
        return ""
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9 ]", " ", s.lower())
    words = [w for w in s.split() if w not in {"esports", "gaming", "team", "gg", "cs", "cs2"}]
    return " ".join(words)


def _get(path, timeout=25):
    url = f"{BASE}{path}"
    sep = "&" if "?" in path else "?"
    req = urllib.request.Request(f"{url}{sep}token={TOKEN}", headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def fetch_cs_odds(hours_ahead=72):
    """Upcoming CS2 matches with odds. PandaScore offers pre-match odds on
    /csgo/matches/upcoming (videogame 3). Returns {(homeKey, awayKey): quote}."""
    if not TOKEN:
        return {}
    out = {}
    try:
        matches = _get(f"/csgo/matches/upcoming?per_page=50&sort=begin_at") or []
    except Exception as e:
        print(f"  pandascore: {e}", file=sys.stderr)
        return {}
    for m in matches:
        try:
            opponents = m.get("opponents") or []
            if len(opponents) < 2:
                continue
            h = opponents[0].get("name") or ""
            a = opponents[1].get("name") or ""
            if not h or not a:
                continue
            # PandaScore odds arrive on the match object when present; the free
            # tier carries pre-match moneylines from partnered books.
            odds = m.get("odds") or {}
            # structure varies; accept {"home": x, "away": y} or {"1": x, "2": y}
            home_price = odds.get("home") or odds.get("1")
            away_price = odds.get("away") or odds.get("2")
            if not home_price or not away_price:
                continue
            quote = {
                "bestOdds": max(float(home_price), float(away_price)),
                "otherOdds": min(float(home_price), float(away_price)),
                "favSide": "home" if float(home_price) <= float(away_price) else "away",
                "bookCount": "1",
                "source": "pandascore",
                "begin": m.get("begin_at") or "",
            }
            out.setdefault((norm(h), norm(a)), []).append(quote)
        except Exception:
            continue
    return out


def enrich(games):
    """Attach PandaScore quotes to esports games missing a market. Never raises."""
    if not TOKEN:
        return 0
    wanted = [g for g in games if g.get("sport") == "esports" and not (g.get("markets") or {}).get("h2h")]
    if not wanted:
        return 0
    table = fetch_cs_odds()
    if not table:
        return 0
    filled = 0
    for g in wanted:
        key = (norm(g.get("home")), norm(g.get("away")))
        hits = table.get(key) or []
        if not hits:
            continue
        # time-proximity match: begin_at within 2h of the game's start
        try:
            from datetime import datetime
            start = datetime.fromisoformat(g["startsAt"].replace("Z", "+00:00"))
            hit = next(h for h in hits
                       if abs((datetime.fromisoformat(h["begin"].replace("Z", "+00:00")) - start).total_seconds()) <= 7200)
        except (StopIteration, KeyError, ValueError, TypeError):
            continue
        g["markets"] = {"h2h": {
            "outcome": g["home"] if hit["favSide"] == "home" else g["away"],
            "bestOdds": hit["bestOdds"],
            "otherOdds": hit["otherOdds"],
            "bookCount": hit["bookCount"],
            "favSide": hit["favSide"],
            "source": "pandascore",
        }}
        filled += 1
    return filled
