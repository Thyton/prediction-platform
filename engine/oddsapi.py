"""
The Odds API bridge — real multi-book moneylines.

ESPN gave one book per event (and stopped serving NBA/NHL/NCAAB entirely), so prices
come from here and are matched onto collected games by team name.

Usage: imported by the model step. Requires ODDS_API_KEY.
"""
import json, os, re, sys, time, urllib.error, urllib.request, unicodedata

BASE = "https://api.the-odds-api.com/v4"

# our sport key -> The Odds API sport key
SPORTS = {
    "nba": "basketball_nba",
    "ncaab": "basketball_ncaab",
    "wnba": "basketball_wnba",
    "nfl": "americanfootball_nfl",
    "nhl": "icehockey_nhl",
    "mlb": "baseball_mlb",
    "epl": "soccer_epl",
    "laliga": "soccer_spain_la_liga",
    "seriea": "soccer_italy_serie_a",
    "bundesliga": "soccer_germany_bundesliga",
    "ligue1": "soccer_france_ligue_one",
    "ucl": "soccer_uefa_champs_league",
    "uel": "soccer_uefa_europa_league",
    "mls": "soccer_usa_mls",
    "ufc": "mma_mixed_martial_arts",
    "ncaaf": "americanfootball_ncaaf",
    "brasileirao": "soccer_brazil_campeonato",
    "ligaprof": "soccer_argentina_primera_division",
    "superlig": "soccer_turkey_super_league",
    "ligapt": "soccer_portugal_primeira_liga",
    "eredivisie": "soccer_netherlands_eredivisie",
    "ligamx": "soccer_mexico_ligamx",
}

UA = {"User-Agent": "TipLab/1.0 (+https://tiplab.io)", "Accept": "application/json"}

# remaining-balance readings collected during this pass (enrich() persists the min)
_LAST_REMAINING = []


def norm(name):
    """Loose key for team matching across sources."""
    if not name:
        return ""
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9 ]", " ", s.lower())
    words = [w for w in s.split() if w not in {"fc", "cf", "afc", "sc"}]
    # Non-leading "St" is State in these college team names. Keep leading
    # Saint (St Louis, St Johns) distinct.
    words = ["state" if i and word == "st" else word for i, word in enumerate(words)]
    key = " ".join(words)
    aliases = {
        "la clippers": "los angeles clippers",
        "brighton hove albion": "brighton and hove albion",
        "feyenoord rotterdam": "feyenoord",
        "sporting lisbon": "sporting cp",
        "slavia praha": "slavia prague",
        "sk slovan bratislava": "slovan bratislava",
        "internazionale": "inter milan",
        "lask linz": "lask",
        "grambling state tigers": "grambling tigers",
        "n colorado bears": "northern colorado bears",
        "csu bakersfield roadrunners": "cal state bakersfield roadrunners",
        "csu fullerton titans": "cal state fullerton titans",
        "csu northridge matadors": "cal state northridge matadors",
        "long beach state 49ers": "long beach state beach",
        "cal baptist lancers": "california baptist lancers",
    }
    return aliases.get(key, key)


def _american_to_decimal(ml):
    try:
        ml = float(ml)
    except (TypeError, ValueError):
        return None
    if ml == 0:
        return None
    return round(1 + (ml / 100 if ml > 0 else 100 / abs(ml)), 3)


class OddsKeyError(Exception):
    """The key is dead (deactivated / quota burned / revoked). A full pass must
    fail loudly on this — otherwise the cycle publishes a plausible-looking board
    with no prices, the gates reject everything, and the site goes quietly empty
    for days. That exact failure ran 2026-12-03 to 2026-12-05 unnoticed."""


# ---- credit budget (the free plan is 500/month; the old 20K plan absorbed
# ~16 credits per full pass dozens of times a day — the free tier cannot) ----
CREDITS_STATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", ".odds_credits.json")
CREDIT_FLOOR = int(os.environ.get("ODDS_CREDIT_FLOOR", "40"))  # reserve for live signals

def _load_credits():
    try:
        return json.load(open(CREDITS_STATE))
    except Exception:
        return {}

def _save_credits(remaining, month):
    try:
        json.dump({"remaining": remaining, "month": month}, open(CREDITS_STATE, "w"))
    except Exception:
        pass

def credits_available():
    """Remaining credits this month, as last reported by the API. A new month
    resets the pot (the provider resets on the 1st 00:00 UTC). Unknown -> assume
    available so a missing file never starves the board."""
    import datetime as _dt
    st = _load_credits()
    this_month = _dt.datetime.now(_dt.UTC).strftime("%Y-%m")
    if st.get("month") != this_month:
        return None                      # fresh month: unknown, spend freely
    r = st.get("remaining")
    return None if r is None else int(r)

def credits_low():
    r = credits_available()
    return r is not None and r <= CREDIT_FLOOR


def fetch_sport(sport, timeout=25):
    """Index complete moneyline quotes by home and away, retaining repeat fixtures."""
    key = os.environ.get("ODDS_API_KEY")
    api_key = SPORTS.get(sport)
    if not key or not api_key:
        if not key:
            raise OddsKeyError("ODDS_API_KEY is not set")
        return {}
    import datetime as _dt
    now = _dt.datetime.now(_dt.UTC)
    t_from = (now - _dt.timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M:%SZ")
    t_to = (now + _dt.timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%SZ")
    url = (
        f"{BASE}/sports/{api_key}/odds?apiKey={key}&regions=us"
        f"&markets=h2h&oddsFormat=decimal&dateFormat=iso"
        f"&commenceTimeFrom={t_from}&commenceTimeTo={t_to}"
    )
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read()
            events = json.loads(body)
            remaining = r.headers.get("x-requests-remaining")
    except urllib.error.HTTPError as e:
        # 401 = deactivated key, 429 = credit quota spent. Both mean "no prices
        # for anybody": fail loudly, don't publish an empty board.
        try:
            detail = json.loads(e.read().decode()).get("message", "")
        except Exception:
            detail = ""
        if e.code in (401, 403):
            raise OddsKeyError(f"odds API rejected the key ({e.code}): {detail}") from e
        if e.code == 429:
            raise OddsKeyError(f"odds API credit quota spent: {detail}") from e
        print(f"  oddsapi {sport} fetch failed: {e}", file=sys.stderr)
        return {}
    except Exception as e:
        print(f"  oddsapi {sport} fetch failed: {e}", file=sys.stderr)
        return {}
    if remaining is not None:
        try:
            _LAST_REMAINING.append(int(remaining))
        except (TypeError, ValueError):
            pass
        print(f"  odds credits left: {remaining}", flush=True)

    out = {}
    for ev in events or []:
        home, away = ev.get("home_team"), ev.get("away_team")
        if not home or not away:
            continue
        best_home = best_away = None
        books = set()
        for bm in ev.get("bookmakers") or []:
            for market in bm.get("markets") or []:
                if market.get("key") != "h2h" or not bm.get("key"):
                    continue
                prices = {oc.get("name"): oc["price"] for oc in market.get("outcomes") or []
                          if isinstance(oc.get("price"), (int, float)) and oc["price"] > 1}
                if home in prices and away in prices:
                    books.add(bm["key"])
                    best_home = max(best_home or 0, prices[home])
                    best_away = max(best_away or 0, prices[away])
        if not best_home or not best_away:
            continue
        fav = "home" if best_home <= best_away else "away"
        out.setdefault((norm(home), norm(away)), []).append({
            "bestOdds": min(best_home, best_away),
            "otherOdds": max(best_home, best_away),
            "favSide": fav,
            "bookCount": str(len(books)),
            "commence": ev.get("commence_time"),
        })
    return out


def fixture_price(table, game):
    """Match both teams and kickoff. Reject ambiguous or malformed fixtures."""
    from datetime import datetime
    def instant(value):
        return datetime.fromisoformat(value.replace("Z", "+00:00"))

    matches = []
    for price in table.get((norm(game.get("home")), norm(game.get("away"))), []):
        try:
            delta = instant(price["commence"]) - instant(game["startsAt"])
        except (AttributeError, KeyError, ValueError, TypeError):
            continue
        if abs(delta.total_seconds()) <= 3600:
            matches.append(price)
    return matches[0] if len(matches) == 1 else None


def enrich(games, sport_keys=None):
    """Attach fixture-matched quotes where the existing market lacks depth.

    Raises OddsKeyError through fetch_sport when the key is dead: the caller
    (collector main) treats that as a failed collection, so the cycle never
    publishes a price-less board as if it were a normal one.

    Credit budget: on the free plan (500/month) a full pass spends one credit
    per active sport, and ~30-48 passes/day would burn the month by lunchtime.
    When the tracked remaining balance is at or below the floor, skip the spend
    entirely — ESPN fallback prices keep the board alive and the reserve pays
    for live-signal refreshes instead."""
    if credits_low():
        print(f"  oddsapi: credit floor reached ({credits_available()} left), "
              f"skipping odds fetch — ESPN fallback carries the board", file=sys.stderr)
        return 0
    wanted = {g["sport"] for g in games}
    if sport_keys:
        wanted &= set(sport_keys)
    # Free-plan economics: each sport fetched = 1 credit per pass, and dozens
    # of passes a day burn 500 credits in a day. When ODDS_SPORTS_LIMIT is set,
    # only the highest-volume sports get market prices; the rest ride ESPN
    # fallback. Ordered by typical board volume.
    limit = os.environ.get("ODDS_SPORTS_LIMIT", "")
    if limit:
        priority = ["ncaab", "nba", "nhl", "nfl", "epl", "ncaaf", "atp", "wta",
                    "laliga", "seriea", "bundesliga", "ligue1", "mlb", "wnba", "mls"]
        keep = [s for s in priority if s in wanted][:int(limit)]
        if len(wanted) > len(keep):
            print(f"  oddsapi: budget mode — fetching {len(keep)} of {len(wanted)} "
                  f"sports ({sorted(wanted - set(keep))} ride ESPN fallback)", file=sys.stderr)
            wanted = set(keep)
    price_map = {}
    # fetch sports in parallel: serially this alone was ~90s per cycle
    from concurrent.futures import ThreadPoolExecutor

    def one(sport):
        return sport, fetch_sport(sport)

    with ThreadPoolExecutor(max_workers=6) as pool:
        for sport, m in pool.map(one, sorted(wanted)):
            if m:
                price_map[sport] = m
                print(f"  {sport}: {len(m)} priced events", flush=True)

    # persist the lowest remaining-balance reading this pass so the budget
    # guard reflects reality even if a later fetch errors out
    try:
        import datetime as _dt
        remaining = [int(r) for r in _LAST_REMAINING if r is not None]
        if remaining:
            month = _dt.datetime.now(_dt.UTC).strftime("%Y-%m")
            cur = _load_credits()
            if cur.get("month") != month or credits_available() is None or min(remaining) < credits_available():
                _save_credits(min(remaining), month)
    except Exception:
        pass

    filled = 0
    for g in games:
        have = (g.get("markets") or {}).get("h2h")
        # keep only when we already have real multi-book consensus
        if have and int(have.get("bookCount") or 0) >= 5:
            continue
        table = price_map.get(g["sport"])
        if not table:
            continue
        hit = fixture_price(table, g)
        if not hit or (have and int(have.get("bookCount") or 0) > int(hit["bookCount"])):
            continue
        g["markets"] = {
            "h2h": {
                "outcome": g["home"] if hit["favSide"] == "home" else g["away"],
                "bestOdds": hit["bestOdds"],
                "otherOdds": hit["otherOdds"],
                "bookCount": hit["bookCount"],
                "favSide": hit["favSide"],
                "source": "oddsapi",
            }
        }
        filled += 1
    return filled


if __name__ == "__main__":
    import sys
    keys = sys.argv[1:] or None
    demo = [{"sport": "nba", "home": "Charlotte Hornets", "away": "Memphis Grizzlies", "markets": {}}]
    print("filled:", enrich(demo, keys))
    print(demo[0]["markets"])
