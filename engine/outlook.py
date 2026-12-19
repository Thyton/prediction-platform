"""
TipLab outlook — an AI probability for EVERY tracked game, not only the picks
that clear the release gates.

Why it exists: the picks board publishes a handful of games a day; the model
has an opinion on hundreds. This step writes that opinion down for each game,
locks it before kickoff, and grades all of them in public. It is the wide
record (hit rate, calibration, AI vs market) next to the narrow one (picks).

What it must never do:
  * change a rating, a gate, the ledger or the picks. It only IMPORTS model.py
    and reads games.json — model.py is not edited and model_state.json is not
    written from here.
  * flatter anything. A forecast is locked the first time it is seen inside the
    lock window and never rewritten; every locked forecast is graded, misses
    included; a soccer draw is a miss when a team was called.

Probabilities:
  * two-way sports: the same blend model.evaluate() uses
    (BLEND * de-vigged market + (1 - BLEND) * ratings).
  * soccer: honest three-way numbers (home / draw / away). The market's draw
    share is what the two quoted prices leave over; with one price only, the
    model's own draw prior fills in.
  * no price at all (some esports, tennis): ratings only, labelled as such.

Files:
  data/outlook.json          what the site shows per game (joined by game id)
  data/outlook_record.json   running totals: graded, hit rate, Brier, buckets
  engine/outlook_log.json    the locked forecasts awaiting a result (engine-only)

Usage:
  python outlook.py            # forecast + lock + grade
  python outlook.py --no-grade # forecast + lock only (no network)
"""
import argparse, datetime, json, os, sys

import model as M

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
GAMES = os.path.join(DATA, "games.json")
OUT = os.path.join(DATA, "outlook.json")
RECORD = os.path.join(DATA, "outlook_record.json")
LOG = os.path.join(HERE, "outlook_log.json")

LOCK_WINDOW_H = 72        # same horizon the picks board uses
GRADE_AFTER_MIN = 105     # do not ask for a final before this long after kickoff
GIVE_UP_DAYS = 4          # no final after this long: void, not graded
KEEP_GRADED_DAYS = 3      # graded rows stay in the log this long, then only the totals remain
RECENT = 40
ESPORTS_MIN_GAMES = 2
BUCKETS = [(0.0, 0.5), (0.5, 0.6), (0.6, 0.7), (0.7, 0.8), (0.8, 1.01)]
FINISHED = {"post", "final", "finished", "defwin"}


def utcnow():
    return datetime.datetime.now(datetime.UTC)


def parse_ts(s):
    try:
        d = datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=datetime.UTC)
    except Exception:
        return None


def load_json(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return default


def save_json(path, obj):
    """Write whole or not at all: a half-written record is worse than a stale one."""
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    os.replace(tmp, path)


def outcomes_of(g):
    return ("home", "away", "draw") if g.get("drawPossible") else ("home", "away")


def market_probs(g, draw_prior):
    """De-vigged market probabilities per outcome, or None without a usable price."""
    m = (g.get("markets") or {}).get("h2h")
    if not m:
        return None
    try:
        odds = float(m.get("bestOdds"))
    except (TypeError, ValueError):
        return None
    fav = m.get("favSide")
    if odds <= 1.01 or fav not in ("home", "away"):
        return None
    dog = "away" if fav == "home" else "home"
    imp_f = min(0.985, (1 / odds) / M.OVERROUND)
    imp_d = None
    try:
        other = float(m.get("otherOdds") or 0)
        if other > 1.01:
            imp_d = min(0.985, (1 / other) / M.OVERROUND)
    except (TypeError, ValueError):
        imp_d = None
    if g.get("drawPossible"):
        if imp_d is None:
            d = draw_prior
            imp_d = max(0.02, 1 - imp_f - d)
        else:
            d = max(0.03, 1 - imp_f - imp_d)
        tot = imp_f + imp_d + d
        return {fav: imp_f / tot, dog: imp_d / tot, "draw": d / tot}
    if imp_d is None:
        imp_d = 1 - imp_f
    tot = imp_f + imp_d
    return {fav: imp_f / tot, dog: imp_d / tot}


def depth_of(g, s):
    """Tracked games behind the thinner side. Cups read the cross-league pool,
    so their depth is the team's history across every soccer competition."""
    counts = s.get("counts", {})
    sport = g["sport"]
    if sport in M.CUP:
        def total(team):
            return sum((counts.get(sp) or {}).get(team, 0) for sp in M.CROSS_LEAGUE_MEMBERS)
        return min(total(g["home"]), total(g["away"]))
    c = counts.get(sport) or {}
    return min(c.get(g["home"], 0), c.get(g["away"], 0))


def forecast(g, s):
    """Probabilities for one game. `rated` says whether the model has enough
    history on both sides for its own number to mean anything."""
    pH, pA, pD = M.model_probs(g, s)
    model = {"home": pH, "away": pA}
    if g.get("drawPossible"):
        model["draw"] = pD
    mk = market_probs(g, pD if g.get("drawPossible") else 0.0)
    if mk:
        p = {k: M.BLEND * mk[k] + (1 - M.BLEND) * model[k] for k in outcomes_of(g)}
        basis = "market+ratings"
    else:
        p = dict(model)
        basis = "ratings"
    tot = sum(p.values()) or 1.0
    p = {k: v / tot for k, v in p.items()}
    depth = depth_of(g, s)
    need = ESPORTS_MIN_GAMES if g["sport"] == "esports" else M.MIN_GAMES
    return {"p": p, "m": mk, "basis": basis, "depth": depth, "rated": depth >= need}


def pack(d, keys):
    return [round(d[k], 4) for k in keys] if d else None


def lock_new(games, s, log, now):
    """Lock a forecast the first time a rated game is seen inside the window."""
    have = {i["id"] for i in log["items"]}
    added = 0
    for g in games:
        if g["id"] in have:
            continue
        st = parse_ts(g.get("startsAt"))
        if not st or st <= now or (st - now).total_seconds() > LOCK_WINDOW_H * 3600:
            continue
        f = forecast(g, s)
        if not f["rated"]:
            continue
        keys = outcomes_of(g)
        call = max(keys, key=lambda k: f["p"][k])
        log["items"].append({
            "id": g["id"], "sport": g["sport"], "home": g["home"], "away": g["away"],
            "startsAt": g["startsAt"], "keys": list(keys), "call": call,
            "p": pack(f["p"], keys), "m": pack(f["m"], keys),
            "basis": f["basis"], "depth": f["depth"],
            "lockTs": now.isoformat(),
        })
        have.add(g["id"])
        added += 1
    return added


def esports_finals(games, pending):
    """Finals for pending esports rows: the snapshot first (free), then one
    pass over bo3's finished pool only if something is still unresolved."""
    out = {}
    for g in games:
        if g.get("sport") != "esports" or g.get("state") not in FINISHED:
            continue
        ms = g.get("mapScore") or []
        if len(ms) == 2 and all(isinstance(x, int) for x in ms) and ms[0] != ms[1]:
            out[g["id"]] = (ms[0], ms[1])
    if any(i["id"] not in out for i in pending):
        try:
            import collector as C
            for r in C.bo3_pool():
                if r.get("status") not in ("finished", "defwin"):
                    continue
                s1, s2 = r.get("team1_score"), r.get("team2_score")
                if s1 is None or s2 is None:
                    continue
                out.setdefault(f"esports:{r['id']}", (int(s1), int(s2)))
        except Exception as e:
            print(f"  ! outlook esports finals: {str(e)[:100]}", file=sys.stderr)
    return out


def brier(p, keys, outcome):
    return sum((p[i] - (1.0 if k == outcome else 0.0)) ** 2 for i, k in enumerate(keys))


def fold(rec, it):
    """Add one graded forecast to the running totals. Called exactly once per row."""
    keys = it["keys"]
    ai_p = it["p"][keys.index(it["call"])]
    hit = it["call"] == it["outcome"]
    rec["graded"] += 1
    rec["hits"] += 1 if hit else 0
    rec["brierAiSum"] += brier(it["p"], keys, it["outcome"])
    if it.get("m"):
        w = rec["withMarket"]
        w["n"] += 1
        w["brierAiSum"] += brier(it["p"], keys, it["outcome"])
        w["brierMarketSum"] += brier(it["m"], keys, it["outcome"])
        w["hitsAi"] += 1 if hit else 0
        mk_call = max(keys, key=lambda k: it["m"][keys.index(k)])
        w["hitsMarket"] += 1 if mk_call == it["outcome"] else 0
    for lo, hi in BUCKETS:
        if lo <= ai_p < hi:
            b = rec["buckets"].setdefault(f"{int(lo * 100)}-{min(100, int(hi * 100))}",
                                          {"n": 0, "hits": 0, "probSum": 0.0})
            b["n"] += 1
            b["hits"] += 1 if hit else 0
            b["probSum"] += ai_p
            break
    sp = rec["bySport"].setdefault(it["sport"], {"n": 0, "hits": 0})
    sp["n"] += 1
    sp["hits"] += 1 if hit else 0


def grade(log, games, rec, now):
    """Settle locked forecasts whose game has a final. Network: one scoreboard
    request per league-day that has something pending (cached in grade.py)."""
    pending = []
    for it in log["items"]:
        if it.get("outcome") or it.get("void"):
            continue
        st = parse_ts(it.get("startsAt"))
        if not st or now < st + datetime.timedelta(minutes=GRADE_AFTER_MIN):
            continue
        pending.append(it)
    if not pending:
        return 0
    es = [i for i in pending if i["sport"] == "esports"]
    es_finals = esports_finals(games, es) if es else {}
    G = None
    settled = 0
    for it in pending:
        st = parse_ts(it["startsAt"])
        fs = None
        if it["sport"] == "esports":
            fs = es_finals.get(it["id"])
        else:
            try:
                if G is None:
                    import grade as G  # noqa: N811 — the picks grader's own score lookup
                fs = G.final_score(it["id"], it.get("startsAt"))
            except Exception as e:
                print(f"  ! outlook final {it['id']}: {str(e)[:80]}", file=sys.stderr)
        if not fs:
            if now > st + datetime.timedelta(days=GIVE_UP_DAYS):
                it["void"] = True          # postponed or never reported: not graded either way
                it["settledAt"] = now.isoformat()
            continue
        hs, as_ = int(fs[0]), int(fs[1])
        outcome = "home" if hs > as_ else "away" if as_ > hs else "draw"
        if outcome not in it["keys"]:
            it["void"] = True              # a tie in a two-way sport: no outcome we priced
            it["settledAt"] = now.isoformat()
            continue
        it["outcome"] = outcome
        it["final"] = f"{hs}-{as_}"
        it["settledAt"] = now.isoformat()
        fold(rec, it)
        rec["recent"].insert(0, {
            "id": it["id"], "sport": it["sport"], "home": it["home"], "away": it["away"],
            "startsAt": it["startsAt"], "call": it["call"],
            "aiProb": it["p"][it["keys"].index(it["call"])],
            "marketProb": it["m"][it["keys"].index(it["call"])] if it.get("m") else None,
            "hit": it["call"] == outcome, "final": it["final"], "lockTs": it["lockTs"],
        })
        settled += 1
    rec["recent"] = rec["recent"][:RECENT]
    return settled


def empty_record(now):
    return {
        "since": now.isoformat(), "graded": 0, "hits": 0, "brierAiSum": 0.0,
        "withMarket": {"n": 0, "brierAiSum": 0.0, "brierMarketSum": 0.0, "hitsAi": 0, "hitsMarket": 0},
        "buckets": {}, "bySport": {}, "recent": [],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-grade", action="store_true")
    a = ap.parse_args()
    now = utcnow()
    games = load_json(GAMES, {}).get("games") or []
    if not games:
        print("outlook: no games snapshot, nothing written", file=sys.stderr)
        return 0
    s = M.load()
    M.ensure_seeded(s, games)      # in memory only — same view model.py evaluates from
    log = load_json(LOG, {"items": []})
    log.setdefault("items", [])
    rec = load_json(RECORD, None) or empty_record(now)
    for k, v in empty_record(now).items():
        rec.setdefault(k, v)

    added = lock_new(games, s, log, now)
    settled = 0 if a.no_grade else grade(log, games, rec, now)

    # prune: graded/void rows leave the log once the totals have them
    cutoff = now - datetime.timedelta(days=KEEP_GRADED_DAYS)
    log["items"] = [
        i for i in log["items"]
        if not (i.get("outcome") or i.get("void")) or (parse_ts(i.get("settledAt")) or now) > cutoff
    ]
    locked = {i["id"]: i for i in log["items"]}

    rows = []
    for g in games:
        st = parse_ts(g.get("startsAt"))
        if not st:
            continue
        keys = outcomes_of(g)
        f = forecast(g, s)
        row = {"id": g["id"], "keys": list(keys), "m": pack(f["m"], keys),
               "depth": f["depth"], "rated": f["rated"], "basis": f["basis"]}
        lk = locked.get(g["id"])
        if lk:
            # once locked, the site shows the locked number — never a later rewrite
            row.update({"p": lk["p"], "call": lk["call"], "lockTs": lk["lockTs"], "rated": True,
                        "basis": lk.get("basis", f["basis"]), "depth": lk.get("depth", f["depth"])})
        elif f["rated"] and st > now:
            row.update({"p": pack(f["p"], keys), "call": max(keys, key=lambda k: f["p"][k])})
        if st <= now and not lk:
            # in play or finished without a pre-game lock: live prices are not a forecast
            row["m"] = None
            row["rated"] = False
        rows.append(row)

    save_json(LOG, log)
    save_json(OUT, {"generatedAt": now.isoformat(), "lockWindowHours": LOCK_WINDOW_H, "games": rows})
    rec["generatedAt"] = now.isoformat()
    rec["open"] = sum(1 for i in log["items"] if not (i.get("outcome") or i.get("void")))
    save_json(RECORD, rec)
    rated = sum(1 for r in rows if r.get("p"))
    print(f"outlook: {rated} of {len(rows)} games rated, {added} locked, {settled} graded, "
          f"{rec['graded']} graded in total", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
