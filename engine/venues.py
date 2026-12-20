"""Where each game can be traded: its Kalshi and Polymarket markets.

For every game on the board in the next few days, find the matching game
market on Kalshi (public Trade API) and Polymarket (Gamma API), and store the
link and the current price of each side in data/venues.json:

    {"updated": iso, "games": {gameId: {"kx": {"url", "p": {side: price}},
                                        "pm": {"url", "p": {side: price}}}}}

Prices are what a share of that side costs (0 to 1). Display only: nothing in
the model or the pick rules reads this file. A source that fails keeps the
games it had last time, so one bad request never empties the buttons.
"""
import datetime as dt
import gzip
import json
import pathlib
import re
import time
import unicodedata
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
GAMES = ROOT / "data" / "games.json"
OUT = ROOT / "data" / "venues.json"

KALSHI = "https://api.elections.kalshi.com/trade-api/v2"
GAMMA = "https://gamma-api.polymarket.com"
AHEAD_DAYS = 4

# TipLab sport code -> Kalshi game series
KX_SERIES = {
    "nfl": "KXNFLGAME", "nba": "KXNBAGAME", "nhl": "KXNHLGAME", "mlb": "KXMLBGAME",
    "ncaab": "KXNCAAMBGAME", "ncaaf": "KXNCAAFGAME", "wnba": "KXWNBAGAME",
    "epl": "KXEPLGAME", "laliga": "KXLALIGAGAME", "seriea": "KXSERIEAGAME",
    "bundesliga": "KXBUNDESLIGAGAME", "ligue1": "KXLIGUE1GAME", "ucl": "KXUCLGAME",
    "uel": "KXUELGAME", "mls": "KXMLSGAME", "ligapt": "KXLIGAPORTUGALGAME",
    "superlig": "KXSUPERLIGGAME", "eredivisie": "KXEREDIVISIEGAME", "ligamx": "KXLIGAMXGAME",
}
# TipLab sport code -> Polymarket sports keys (from GET /sports)
PM_SPORT = {
    "nfl": ["nfl"], "nba": ["nba"], "nhl": ["nhl"], "mlb": ["mlb"], "wnba": ["wnba"],
    "ncaab": ["cbb", "ncaab"], "ncaaf": ["cfb"],
    "epl": ["epl"], "laliga": ["lal"], "seriea": ["sea"], "bundesliga": ["bun"],
    "ligue1": ["fl1"], "ucl": ["ucl"], "uel": ["uel"], "mls": ["mls"], "ligapt": ["por"],
    "superlig": ["tur"], "eredivisie": ["ere"], "eng2": ["efl"], "ligamx": ["mex"],
}

STOP = {"fc", "cf", "afc", "sc", "cd", "ud", "ac", "as", "ss", "us", "sv", "vfb", "vfl", "rc", "rcd",
        "club", "de", "del", "la", "le", "the", "and", "calcio", "st", "vs", "v", "at"}


def get(url, params=None, tries=2):
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    last = None
    for i in range(tries):
        try:
            # Polymarket answers 406 to big requests that don't accept gzip
            req = urllib.request.Request(url, headers={"User-Agent": "tiplab/1.0", "Accept": "application/json", "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=25) as r:
                body = r.read()
                if r.headers.get("Content-Encoding") == "gzip" or body[:2] == b"\x1f\x8b":
                    body = gzip.decompress(body)
                return json.loads(body.decode("utf-8"))
        except Exception as e:  # retry once, then give up on this request
            last = e
            time.sleep(1.5 * (i + 1))
    raise last


def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    s = s.replace("&", " and ").replace("'", "")
    return [t for t in re.split(r"[^a-z0-9]+", s) if t]


def covered(label, team, abbr=None):
    """True when every word of a venue's label belongs to our team's name.

    "Los Angeles C" is covered by "Los Angeles Clippers" but not by "Los
    Angeles Lakers"; "Louisiana Tech" is not covered by "Louisiana Ragin'
    Cajuns". A label of just our team's abbreviation counts too.
    """
    words = [w for w in norm(label) if w not in STOP]
    if not words:
        return False
    if abbr and len(words) == 1 and words[0] == abbr.lower():
        return True
    mine = [w for w in norm(team) if w not in STOP]
    return all(any(t == w or t.startswith(w) for t in mine) for w in words)


def side_of(g, label):
    """'home' / 'away' / 'draw' for a venue outcome label, or None when it fits neither or both."""
    n = " ".join(norm(label))
    if n in ("draw", "tie") or n.startswith("draw ") or n.startswith("tie "):
        return "draw"
    h = covered(label, g["home"], g.get("homeAbbr"))
    a = covered(label, g["away"], g.get("awayAbbr"))
    if h and not a:
        return "home"
    if a and not h:
        return "away"
    return None


def title_sides(g, title):
    """Both teams named in a title like "Jaguars vs. Texans", in either order."""
    parts = re.split(r"\s+(?:vs\.?|v\.?|@|at)\s+", str(title or ""), maxsplit=1, flags=re.I)
    if len(parts) != 2:
        return False
    sides = {side_of(g, parts[0]), side_of(g, parts[1])}
    return sides == {"home", "away"}


def parse_ts(s):
    try:
        return dt.datetime.fromisoformat(str(s).replace("Z", "+00:00")).timestamp()
    except Exception:
        return None


def load_games():
    d = json.loads(GAMES.read_text(encoding="utf-8"))
    games = d.get("games", d) if isinstance(d, dict) else d
    if isinstance(games, dict):
        games = list(games.values())
    now = time.time()
    out = []
    for g in games:
        t = parse_ts(g.get("startsAt"))
        if not t or g.get("state") == "post" or not g.get("home") or not g.get("away"):
            continue
        if now - 4 * 3600 < t < now + AHEAD_DAYS * 86400:
            out.append({**g, "_t": t})
    return out


# ---- Kalshi -------------------------------------------------------------------------

MONTHS = {m: i + 1 for i, m in enumerate("JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split())}


def kalshi_events(series):
    events, cursor = [], None
    for _ in range(6):
        params = {"series_ticker": series, "status": "open", "with_nested_markets": "true", "limit": 200}
        if cursor:
            params["cursor"] = cursor
        d = get(f"{KALSHI}/events", params)
        events += d.get("events", [])
        cursor = d.get("cursor")
        if not cursor:
            break
    return events


def kalshi_day(ticker):
    m = re.search(r"-(\d{2})([A-Z]{3})(\d{2})", ticker or "")
    if not m:
        return None
    try:
        return dt.date(2000 + int(m.group(1)), MONTHS[m.group(2)], int(m.group(3)))
    except Exception:
        return None


def kalshi_price(m):
    for k in ("yes_ask_dollars", "last_price_dollars", "yes_bid_dollars"):
        v = m.get(k)
        try:
            v = float(v)
        except (TypeError, ValueError):
            continue
        if 0 < v < 1:
            return round(v, 3)
    for k in ("yes_ask", "last_price"):
        v = m.get(k)
        if isinstance(v, (int, float)) and 0 < v < 100:
            return round(v / 100, 3)
    return None


def match_kalshi(games):
    out, ok = {}, set()
    by_sport = {}
    for g in games:
        if g.get("sport") in KX_SERIES:
            by_sport.setdefault(g["sport"], []).append(g)
    for sport, gs in by_sport.items():
        series = KX_SERIES[sport]
        try:
            events = kalshi_events(series)
        except Exception as e:
            print(f"venues: kalshi {series} failed: {e}")
            continue
        ok.add(sport)
        for e in events:
            day = kalshi_day(e.get("event_ticker"))
            markets = e.get("markets") or []
            for g in gs:
                if g["id"] in out:
                    continue
                us_day = dt.datetime.fromtimestamp(g["_t"] - 5 * 3600, dt.timezone.utc).date()
                if day and abs((day - us_day).days) > 1:
                    continue
                prices = {}
                for m in markets:
                    s = side_of(g, m.get("yes_sub_title") or m.get("subtitle") or "")
                    p = kalshi_price(m)
                    if s and p is not None and s not in prices:
                        prices[s] = p
                if "home" in prices and "away" in prices:
                    t = e["event_ticker"].lower()
                    out[g["id"]] = {"url": f"https://kalshi.com/markets/{series.lower()}/game/{t}", "p": prices}
    return out, ok


# ---- Polymarket ---------------------------------------------------------------------

def pm_series_ids():
    ids = {}
    for s in get(f"{GAMMA}/sports"):
        if s.get("sport") and s.get("series"):
            ids[s["sport"]] = str(s["series"]).split(",")[0]
    return ids


def pm_events(series_id):
    out = []
    for offset in range(0, 1000, 100):
        d = get(f"{GAMMA}/events", {"series_id": series_id, "active": "true", "closed": "false", "limit": 100, "offset": offset})
        if not d:
            break
        out += d
        if len(d) < 100:
            break
    return out


def pm_prices(g, ev):
    """Prices per side from a Polymarket game event's moneyline market(s)."""
    prices = {}
    for m in ev.get("markets") or []:
        if m.get("closed") or (m.get("sportsMarketType") or "moneyline") != "moneyline":
            continue
        try:
            outs = json.loads(m.get("outcomes") or "[]")
            pr = [float(x) for x in json.loads(m.get("outcomePrices") or "[]")]
        except (ValueError, TypeError):
            continue
        if len(outs) != len(pr):
            continue
        if [o.lower() for o in outs] == ["yes", "no"]:
            # soccer style: one yes/no market per team and one for the draw
            s = side_of(g, m.get("groupItemTitle") or m.get("question") or "")
            if s and s not in prices and 0 < pr[0] < 1:
                prices[s] = round(pr[0], 3)
        else:
            for o, p in zip(outs, pr):
                s = side_of(g, o)
                if s and s not in prices and 0 < p < 1:
                    prices[s] = round(p, 3)
    return prices


def match_polymarket(games):
    out, ok = {}, set()
    try:
        ids = pm_series_ids()
    except Exception as e:
        print(f"venues: polymarket sports list failed: {e}")
        return out, ok
    by_sport = {}
    for g in games:
        if g.get("sport") in PM_SPORT:
            by_sport.setdefault(g["sport"], []).append(g)
    for sport, gs in by_sport.items():
        events = []
        fetched = False
        for key in PM_SPORT[sport]:
            if key not in ids:
                continue
            try:
                events += pm_events(ids[key])
                fetched = True
            except Exception as e:
                print(f"venues: polymarket {key} failed: {e}")
        if not fetched:
            continue
        ok.add(sport)
        for ev in events:
            t = parse_ts(ev.get("startTime") or ev.get("gameStartTime") or ev.get("startDate"))
            title = ev.get("title") or ""
            for g in gs:
                if g["id"] in out or not t or abs(t - g["_t"]) > 5 * 3600:
                    continue
                if not title_sides(g, title):
                    continue
                prices = pm_prices(g, ev)
                if "home" in prices and "away" in prices:
                    out[g["id"]] = {"url": f"https://polymarket.com/event/{ev['slug']}", "p": prices}
    return out, ok


def main():
    games = load_games()
    try:
        old = json.loads(OUT.read_text(encoding="utf-8")).get("games", {})
    except (OSError, ValueError):
        old = {}
    kx, kx_ok = match_kalshi(games)
    pm, pm_ok = match_polymarket(games)
    live = {g["id"]: g for g in games}
    merged = {}
    for gid, g in live.items():
        row = {}
        # a source that answered is the truth for its sports; one that failed keeps last time's links
        if gid in kx:
            row["kx"] = kx[gid]
        elif g.get("sport") not in kx_ok and old.get(gid, {}).get("kx"):
            row["kx"] = old[gid]["kx"]
        if gid in pm:
            row["pm"] = pm[gid]
        elif g.get("sport") not in pm_ok and old.get(gid, {}).get("pm"):
            row["pm"] = old[gid]["pm"]
        if row:
            merged[gid] = row
    OUT.write_text(json.dumps({"updated": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ"), "games": merged},
                              separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print(f"venues: {len(games)} games, kalshi {len(kx)}, polymarket {len(pm)}, linked {len(merged)}")


if __name__ == "__main__":
    main()
