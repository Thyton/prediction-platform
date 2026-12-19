"""
TipLab results history — one deduplicated list of finals, and team ratings
rebuilt from it from scratch.

Why: train.py used to load yesterday's ratings and replay the last 21 days of
finals on top of them, every day. Each result was therefore counted again and
again (about 13 times by mid-December), newest first, so the ratings chased
recent form and the "tracked games" counts were inflated several-fold. This
module replaces that:

  * results_cache.json keeps every final once, keyed by its event id
  * each run fetches only the recent days again (late finals, corrections)
  * ratings are rebuilt from zero, oldest result first, every time

Nothing about how a pick is released changes here: the gates, floors, blend
and margins all stay in model.py exactly as they are.

Usage (normally via train.py from cycle.py, once a day):
  python history.py                # refresh recent days + rebuild ratings
  python history.py --backfill 200 # first build: fetch this many days
"""
import argparse, datetime, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor

import collector as C
import model as M

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "results_cache.json")
BACKFILL_DAYS = 200      # first build reaches back this far
KEEP_DAYS = 365          # older finals drop out of the cache and the ratings
REFRESH_DAYS = 5         # each run re-reads this many recent days
# leagues whose scoreboard cannot be read a month at a time (too many games
# per month for one page, or week-based listings): fetched day by day
PER_DAY = {"ncaab", "ncaaf", "ufc"}
TENNIS = {"atp", "wta"}
TENNIS_BACKFILL_DAYS = 60   # tennis ratings are noisy and its scoreboards are heavy


def utc_today():
    return datetime.datetime.now(datetime.UTC).date()


def load_cache():
    try:
        with open(CACHE) as f:
            c = json.load(f)
    except Exception:
        c = {}
    c.setdefault("version", 1)
    c.setdefault("results", {})
    c.setdefault("fetched", {})
    return c


def save_cache(c):
    tmp = CACHE + ".tmp"
    with open(tmp, "w") as f:
        json.dump(c, f, separators=(",", ":"), ensure_ascii=False)
    os.replace(tmp, CACHE)


def board(path, dates, per_day):
    params = {"dates": dates, "limit": 1000}
    if path == "basketball/mens-college-basketball":
        params["groups"] = "50"
    try:
        return C.get(f"{C.ESPN}/{path}/scoreboard", params=params) or {}
    except Exception:
        return {}


def team_finals(d):
    """{event id: [date, home, away, home score, away score]} for finished games."""
    out = {}
    for ev in d.get("events") or []:
        if (ev.get("status") or {}).get("type", {}).get("state") != "post":
            continue
        comps = (ev.get("competitions") or [{}])[0].get("competitors") or []
        home = next((c for c in comps if c.get("homeAway") == "home"), None)
        away = next((c for c in comps if c.get("homeAway") == "away"), None)
        if not home or not away:
            continue
        hn = (home.get("team") or {}).get("displayName") or (home.get("athlete") or {}).get("displayName")
        an = (away.get("team") or {}).get("displayName") or (away.get("athlete") or {}).get("displayName")
        try:
            hs, as_ = int(home.get("score")), int(away.get("score"))
        except (TypeError, ValueError):
            continue
        if hn and an and ev.get("id"):
            out[str(ev["id"])] = [str(ev.get("date") or "")[:16], hn, an, hs, as_]
    return out


def tennis_finals(d):
    out = {}
    for ev in d.get("events") or []:
        for grp in ev.get("groupings") or []:
            for c in grp.get("competitions") or []:
                if (c.get("status") or {}).get("type", {}).get("state") != "post":
                    continue
                comps = c.get("competitors") or []
                home = next((x for x in comps if x.get("homeAway") == "home"), None)
                away = next((x for x in comps if x.get("homeAway") == "away"), None)
                hn = ((home or {}).get("athlete") or {}).get("displayName")
                an = ((away or {}).get("athlete") or {}).get("displayName")
                if not hn or not an or "TBD" in (hn.upper(), an.upper()):
                    continue
                if home.get("winner") not in (True, False):
                    continue
                hs = sum(1 for s in (home.get("linescores") or []) if s.get("winner"))
                as_ = sum(1 for s in (away.get("linescores") or []) if s.get("winner"))
                if hs == as_:
                    hs, as_ = (1, 0) if home.get("winner") else (0, 1)
                cid = c.get("id")
                if cid:
                    out[str(cid)] = [str(c.get("date") or ev.get("date") or "")[:16], hn, an, hs, as_]
    return out


def months_between(a, b):
    out, y, m = [], a.year, a.month
    while (y, m) <= (b.year, b.month):
        out.append(f"{y}{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def days_between(a, b):
    n = (b - a).days
    return [(a + datetime.timedelta(days=i)).strftime("%Y%m%d") for i in range(n + 1)]


def fetch_league(path, sport, start, end):
    tennis = sport in TENNIS
    per_day = tennis or sport in PER_DAY
    keys = days_between(start, end) if per_day else months_between(start, end)
    found = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for d in pool.map(lambda k: board(path, k, per_day), keys):
            found.update(tennis_finals(d) if tennis else team_finals(d))
    lo = start.isoformat()
    return {k: v for k, v in found.items() if v[0][:10] >= lo}


def fetch_esports():
    out = {}
    try:
        rows = C.bo3_pool()
    except Exception as e:
        print(f"  ! esports history: {str(e)[:100]}", file=sys.stderr)
        return out
    for r in rows:
        if r.get("status") not in ("finished", "defwin"):
            continue
        s1, s2 = r.get("team1_score"), r.get("team2_score")
        if s1 is None or s2 is None or not r.get("id"):
            continue
        try:
            st = datetime.datetime.fromisoformat(r["start_date"].replace("Z", "+00:00"))
            h, a = C.slug_teams(r.get("slug", ""), st.year, st.month, st.day)
        except Exception:
            continue
        if h and a:
            out[str(r["id"])] = [st.isoformat()[:16], h, a, int(s1), int(s2)]
    return out


def refresh(cache, backfill_days, refresh_days):
    today = utc_today()
    added = 0
    for path, sport, label, _ in C.ESPN_LEAGUES:
        last = cache["fetched"].get(sport)
        if last:
            start = datetime.date.fromisoformat(last) - datetime.timedelta(days=refresh_days)
        else:
            days = min(backfill_days, TENNIS_BACKFILL_DAYS) if sport in TENNIS else backfill_days
            start = today - datetime.timedelta(days=days)
        t0 = time.time()
        rows = fetch_league(path, sport, start, today)
        bucket = cache["results"].setdefault(sport, {})
        before = len(bucket)
        bucket.update(rows)
        added += len(bucket) - before
        cache["fetched"][sport] = today.isoformat()
        save_cache(cache)          # a long first build survives an interruption
        print(f"  {label}: {len(rows)} finals read, {len(bucket) - before} new, "
              f"{len(bucket)} kept ({time.time() - t0:.1f}s)", file=sys.stderr)
    es = fetch_esports()
    bucket = cache["results"].setdefault("esports", {})
    before = len(bucket)
    bucket.update(es)
    added += len(bucket) - before
    cache["fetched"]["esports"] = today.isoformat()
    # drop finals older than the window
    cutoff = (today - datetime.timedelta(days=KEEP_DAYS)).isoformat()
    for sport, bucket in cache["results"].items():
        for k in [k for k, v in bucket.items() if v[0][:10] < cutoff]:
            del bucket[k]
    cache["updated"] = datetime.datetime.now(datetime.UTC).isoformat()
    return added


def rebuild(cache):
    """Fresh ratings from every cached final, oldest first. Same update rule
    and margin weighting train.py always used; each result counted once."""
    s = {"ratings": {}, "played": 0}
    rows = []
    for sport, bucket in cache["results"].items():
        for eid, (date, home, away, hs, as_) in bucket.items():
            rows.append((date, sport, eid, home, away, hs, as_))
    rows.sort()
    for date, sport, eid, home, away, hs, as_ in rows:
        if sport in TENNIS or sport == "esports":
            mult = 1.0
        elif sport == "mlb":
            mult = 0.7 + 0.3 * 1.0
        else:
            mult = 0.7 + 0.3 * min(3.0, abs(hs - as_))
        M.update(s, sport, home, away, hs, as_, margin_mult=mult)
    now = datetime.datetime.now(datetime.UTC).isoformat()
    s["trainedAt"] = now
    s["updated"] = now
    s["method"] = {
        "version": 2, "results": len(rows),
        "from": rows[0][0][:10] if rows else None, "to": rows[-1][0][:10] if rows else None,
        "note": "rebuilt from scratch from deduplicated finals, oldest first",
    }
    return s


def run(backfill_days=BACKFILL_DAYS, refresh_days=REFRESH_DAYS):
    cache = load_cache()
    added = refresh(cache, backfill_days, refresh_days)
    save_cache(cache)
    s = rebuild(cache)
    M.save(s)
    teams = sum(len(v) for k, v in s["ratings"].items() if k != "soccer_all")
    print(f"history: {added} new finals; ratings rebuilt from {s['method']['results']} results "
          f"({s['method']['from']} to {s['method']['to']}), {teams} rated teams", file=sys.stderr)
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--backfill", type=int, default=BACKFILL_DAYS)
    ap.add_argument("--refresh", type=int, default=REFRESH_DAYS)
    a = ap.parse_args()
    raise SystemExit(run(a.backfill, a.refresh))
