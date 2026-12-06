"""
TipLab grader — settle released picks against real finals, log the record,
and feed every outcome back into the ratings (the learning loop).

Usage:
  python grade.py --ledger picks.json --state ledger_state.json
"""
import argparse, datetime, json, os, sys, time

import collector as C
import model as M

PATH_BY_LEAGUE = {label: (path, sport) for path, sport, label, _ in C.ESPN_LEAGUES}
FINISHED = {"post", "final", "finished", "defwin"}


def load(p):
    d = json.load(open(p)) if os.path.exists(p) else {"items": []}
    if "picks" in d and "items" not in d:      # model output
        d["items"] = d["picks"]
    d.setdefault("items", [])
    return d


def save(p, d):
    json.dump(d, open(p, "w"), indent=1)


SCORE_CACHE = {}


def day_results(path, sport, day):
    """Fetch a whole day of finals once, keyed by event id."""
    key = (path, day)
    if key in SCORE_CACHE:
        return SCORE_CACHE[key]
    out = {}
    try:
        d = C.scoreboard(path, day)
    except Exception:
        SCORE_CACHE[key] = out
        return out
    for ev in d.get("events") or []:
        # tennis: nested groupings with athlete competitors. The EVENT spans the
        # whole tournament (its state goes "post" while later rounds are still
        # "pre"), so judge each competition by its OWN status, never the event's.
        if path in ("tennis/atp", "tennis/wta"):
            for grp in ev.get("groupings") or []:
                for c in grp.get("competitions") or []:
                    if (c.get("status") or {}).get("type", {}).get("state") != "post":
                        continue
                    comps = c.get("competitors") or []
                    home = next((x for x in comps if x.get("homeAway") == "home"), None)
                    away = next((x for x in comps if x.get("homeAway") == "away"), None)
                    hn = ((home or {}).get("athlete") or {}).get("displayName")
                    an = ((away or {}).get("athlete") or {}).get("displayName")
                    if not hn or not an or hn.upper() == "TBD" or an.upper() == "TBD":
                        continue
                    if home.get("winner") not in (True, False) or away.get("winner") not in (True, False):
                        continue
                    cid = str(c.get("id") or f"{ev['id']}-{len(out)}")
                    out[cid] = (1 if home.get("winner") else 0, 1 if away.get("winner") else 0)
            SCORE_CACHE[key] = out
            continue
        if (ev.get("status") or {}).get("type", {}).get("state") != "post":
            continue
        comps = (ev.get("competitions") or [{}])[0].get("competitors") or []
        home = next((c for c in comps if c.get("homeAway") == "home"), None)
        away = next((c for c in comps if c.get("homeAway") == "away"), None)
        if not home or not away:
            continue
        try:
            out[str(ev["id"])] = (int(home["score"]), int(away["score"]))
        except (KeyError, TypeError, ValueError):
            continue
    SCORE_CACHE[key] = out
    return out


def poly_esports_result(eid, match=None):
    """'poly-<hash>' -> (1, 0) or (0, 1) once the Polymarket event resolved.
    The hash is derived from the match key the collector stored; we re-derive
    it from the live esports events feed and read outcomePrices (0/1 = settled).
    Returns None while unresolved."""
    try:
        import markets as _mk
        import json as _json
        for tag in ("esports", "valorant", "lol", "dota"):
            try:
                evs = _mk.fetch(f"{_mk.POLY.rsplit('/markets', 1)[0]}/events?closed=false&limit=40&tag_slug={tag}")
            except Exception:
                continue
            for e in evs:
                ms = e.get("markets") or []
                if not ms:
                    continue
                m0 = ms[0]
                outs = _json.loads(m0.get("outcomes") or "[]")
                if len(outs) != 2:
                    continue
                key = f"{outs[0].strip()}|{outs[1].strip()}"
                h = str(abs(hash(key)) % 10**10)
                if h != eid:
                    continue
                prices = _json.loads(m0.get("outcomePrices") or "[]")
                if not prices or len(prices) < 2:
                    return None
                p = float(prices[0])
                if p == 1:
                    return (1, 0)
                if p == 0:
                    return (0, 1)
                return None          # still live
        return None
    except Exception:
        return None


def bo3_final(match_id):
    try:
        d = C.get(f"{C.BO3}/matches?page=1&per_page=10&sort=-end_date&filter[status][eq]=finished")
    except Exception:
        return None
    # bo3 has no id lookup; match by id in recent finished rows via full pages
    for page in range(1, 6):
        try:
            d = C.get(f"{C.BO3}/matches?page={page}&per_page=10&sort=-end_date&filter[status][eq]=finished")
        except Exception:
            return None
        for r in d.get("results") or []:
            if str(r.get("id")) == str(match_id):
                s1, s2 = r.get("team1_score"), r.get("team2_score")
                if s1 is None or s2 is None:
                    return None
                return int(s1), int(s2)
    return None


def is_settled_time(item):
    """A pick may only be graded once its start time has actually passed."""
    try:
        st = datetime.datetime.fromisoformat(item["startsAt"].replace("Z", "+00:00"))
        return datetime.datetime.now(datetime.UTC) >= st + datetime.timedelta(minutes=15)
    except Exception:
        return True  # no start time: let the result lookup decide


def final_score(game_id, starts_at=None):
    """"nba:401910023" -> (home_score, away_score) or None."""
    sport, _, eid = game_id.partition(":")
    if not eid:
        return None
    if sport == "esports":
        if eid.startswith("poly-"):
            # synthetic Polymarket esports game: the market itself is the
            # resolution source — '0'/'1' outcomePrices on the first market
            # of the event whose title matches the stored match. Cheap and
            # public; no bookmaker dependency.
            return poly_esports_result(eid)
        return bo3_final(eid)
    for path, s, label, _ in C.ESPN_LEAGUES:
        if s != sport:
            continue
        days = []
        if starts_at:
            try:
                d0 = datetime.datetime.fromisoformat(starts_at.replace("Z", "+00:00")).date()
            except Exception:
                d0 = None
            if d0:
                # a game's UTC date can land on the previous US board date, so
                # check the day before and after as well as the day itself
                days = [(d0 + datetime.timedelta(days=k)).strftime("%Y%m%d") for k in (-1, 0, 1)]
        if not days:
            days = [datetime.date.today().strftime("%Y%m%d")]
        for day in days:
            res = day_results(path, sport, day)
            if eid in res:
                return res[eid]
        return None
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ledger", required=True)
    ap.add_argument("--state", required=True)
    a = ap.parse_args()
    led = load(a.ledger)
    s = M.load()
    trained_at = s.get("trainedAt")
    # Look-ahead guard, made retrain-safe: the guard must not use *today's*
    # trainedAt against a pick that locked days ago. With the daily retrain
    # (cycle.py), trainedAt moves every day, so "startsAt < trainedAt" would
    # permanently skip any pick that kicked off before that day's retrain but
    # finished after it — a late-night game still in play at retrain time is
    # never graded at all. The pick's own lockTs records what the model knew
    # when it published; grade against that, falling back to the old behavior
    # only when no lockTs exists.
    settled = 0
    for it in led["items"]:
        if it.get("result"):
            continue
        reference = it.get("lockTs") or trained_at
        if reference and it.get("startsAt"):
            try:
                if datetime.datetime.fromisoformat(it["startsAt"].replace("Z", "+00:00")) < datetime.datetime.fromisoformat(reference):
                    continue          # finished before the model learned it: skip, no look-ahead
            except Exception:
                pass
        if not is_settled_time(it):
            continue                  # game hasn't started yet — never grade early
        fs = final_score(it["gameId"], it.get("startsAt"))
        if not fs:
            continue
        hs, as_ = fs
        it["final"] = f"{hs}-{as_}"
        # a soccer draw is a push, not a loss: the stake comes back
        if hs == as_ and it.get("drawPossible"):
            it["result"] = "push"
            it["profitUnits"] = 0.0
        else:
            won = (it["side"] == "home" and hs > as_) or (it["side"] == "away" and as_ > hs)
            it["result"] = "correct" if won else "wrong"
            it["profitUnits"] = round(float(it["price"]) - 1, 3) if won else -1.0
        it["settledAt"] = datetime.datetime.now(datetime.UTC).isoformat()
        # learn from the outcome
        margin = min(3.0, abs(hs - as_))
        M.update(s, it["sport"], it["home"], it["away"], hs, as_, margin_mult=0.7 + 0.3 * margin)
        settled += 1
        time.sleep(0.3)
    M.save(s)
    save(a.ledger, led)
    graded = [i for i in led["items"] if i.get("result")]
    won = sum(1 for i in graded if i["result"] == "correct")
    print(f"settled {settled}; record {won}/{len(graded)}"
          f" ({100*won/len(graded) if graded else 0:.1f}%)", file=sys.stderr)


if __name__ == "__main__":
    main()
