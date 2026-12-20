"""
TipLab cycle — one full pass: grade yesterday's picks, learn, publish new picks,
and rewrite the public state the site renders.

  python cycle.py            # grade + publish
  python cycle.py --grade    # grade only
  python cycle.py --publish  # publish only

Writes into ./data/ : games.json, picks.json, record.json, state.json
"""
import argparse, datetime, json, os, subprocess, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
LEDGER = os.path.join(DATA, "ledger.json")
PY = sys.executable
BOARD_WINDOW_H = int(os.environ.get("BOARD_WINDOW_H", "72"))  # how far ahead a pick may be published


def load_env():
    p = os.path.join(HERE, ".env")
    if os.path.exists(p):
        for line in open(p):
            line = line.strip()
            if "=" in line and not line.startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k, v)


load_env()


def run(*args):
    return subprocess.run([PY, "-X", "utf8", *args], cwd=HERE, capture_output=True, text=True)


def record_summary(led):
    bt_path = os.path.join(DATA, "backtest.json")
    bt = []
    if os.path.exists(bt_path):
        try:
            bt = json.load(open(bt_path)).get("items", [])
        except Exception:
            bt = []
    merged = bt + led.get("items", [])
    graded = [i for i in merged if i.get("result") in ("correct", "wrong", "push")]
    won = sum(1 for i in graded if i["result"] == "correct")
    units = round(sum(i.get("profitUnits") or 0 for i in graded), 2)
    n = len(graded)
    last = graded[-50:]
    return {
        "graded": n, "correct": won, "wrong": n - won,
        "accuracy": round(won / n, 4) if n else None,
        "units": units,
        "rolling": round(sum(1 for i in last if i["result"] == "correct") / max(1, len(last)), 4) if last else None,
        "recent": list(reversed(graded[-25:])),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--grade", action="store_true")
    ap.add_argument("--publish", action="store_true")
    ap.add_argument("--live", action="store_true")
    a = ap.parse_args()
    do_all = not (a.grade or a.publish or a.live)
    os.makedirs(DATA, exist_ok=True)

    # grade first so live signals only ever describe still-open picks
    if do_all or a.grade:
        if os.path.exists(LEDGER):
            r = run("grade.py", "--ledger", LEDGER, "--state", LEDGER)
            print(r.stdout, r.stderr, sep="", file=sys.stderr)
        if a.grade:
            return 0
    if do_all or a.live:
        r = run("live.py", "--ledger", LEDGER, "--out", os.path.join(DATA, "live.json"))
        print(r.stdout, r.stderr, sep="", file=sys.stderr)
        notify_alerts()
        if a.live:
            # signals only, but they still have to reach the live site
            if os.environ.get("VERCEL_TOKEN"):
                r = run("publish.py", "--live")
                print("deploy:", (r.stdout or r.stderr).strip()[-80:], file=sys.stderr)
            return 0
    if do_all or a.publish:
        # tune first, from what grading just settled — model.py reads tuned.json
        r = run("learn.py")
        print(r.stdout, r.stderr, sep="", file=sys.stderr)
        # retrain the Elo ratings once a day. train.py replays three weeks of
        # finals into model_state.json; without it the ratings rot (they went
        # three weeks stale once and the desk priced from museum data). The
        # once-a-day check reads model_state.json's own trainedAt — that file is
        # committed by the workflow's data step, so a fresh runner inherits it.
        try:
            trained_at = json.load(open(os.path.join(HERE, "model_state.json"))).get("trainedAt", "")[:10]
        except Exception:
            trained_at = ""
        today = datetime.datetime.now(datetime.UTC).strftime("%Y-%m-%d")
        if trained_at != today:
            r = run("train.py", "--days", "21")
            print(r.stdout, r.stderr, sep="", file=sys.stderr)
            if r.returncode != 0:
                print("train failed, will retry next pass", file=sys.stderr)
        gpath = os.path.join(DATA, "games.json")
        r = run("collector.py", "--out", gpath)
        if r.returncode:
            print("collect failed", r.stderr, file=sys.stderr)
            # exit 3 = odds key dead (deactivated / quota spent). That used to
            # publish an empty board silently for days; now the job fails and
            # the site keeps its last good board until the key is fixed.
            return r.returncode
        # prediction markets refresh independently of the sports odds feed —
        # a dead odds key must not blank the /markets section too
        r = run("markets.py")
        if r.returncode:
            print("markets collect failed (non-fatal)", r.stderr, file=sys.stderr)
        # world events board + TipLab AI forecasts on it. Both are non-fatal:
        # without a language-model key forecast.py only grades and republishes.
        # team colours for the cards (display only, at most one refresh a day)
        # venues: each game's Kalshi and Polymarket market, for the trade buttons
        for step in ("events.py", "forecast.py", "teamcolors.py", "venues.py"):
            r = run(step)
            print(r.stdout, r.stderr, sep="", file=sys.stderr)
            if r.returncode:
                print(f"{step} failed (non-fatal)", file=sys.stderr)
        r = run("model.py", "--games", gpath, "--out", os.path.join(DATA, "raw_picks.json"))
        if r.returncode:
            print("model failed", r.stderr, file=sys.stderr)
            return 1
        # TipLab AI's number on every tracked game, locked before kickoff and
        # graded after. Reads the same ratings; writes nothing the picks use.
        r = run("outlook.py")
        print(r.stdout, r.stderr, sep="", file=sys.stderr)
        if r.returncode:
            print("outlook failed (non-fatal)", file=sys.stderr)
        raw = json.load(open(os.path.join(DATA, "raw_picks.json")))
        led = json.load(open(LEDGER)) if os.path.exists(LEDGER) else {"items": []}
        led.setdefault("items", [])
        have = {i["gameId"] for i in led["items"]}
        now = datetime.datetime.now(datetime.UTC)

        def not_started(p):
            """A pick is only honest if it locks before kickoff."""
            try:
                st = datetime.datetime.fromisoformat(p["startsAt"].replace("Z", "+00:00"))
                return st > now
            except Exception:
                return True

        def in_window(p):
            """Only board games the site actually renders. Anything further out
            than the 48h tab window would squat on a slot invisibly."""
            try:
                st = datetime.datetime.fromisoformat(p["startsAt"].replace("Z", "+00:00"))
                return (st - now).total_seconds() <= BOARD_WINDOW_H * 3600
            except Exception:
                return False

        fresh = [p for p in raw["picks"] if p["gameId"] not in have and not_started(p) and in_window(p)]
        fresh.sort(key=lambda p: -p["edgePct"])
        # board: strongest reads, but no single sport may own the whole board. The
        # cap is on the live board, not on additions — the inside of a window can
        # change between scans, so additions alone can't hold the total.
        cap = int(os.environ.get("PICK_CAP", "18"))
        per_sport = int(os.environ.get("PICK_PER_SPORT", "5"))
        visible = [i for i in led["items"] if not i.get("result") and in_window(i) and not_started(i)]
        slots = max(0, cap - len(visible))
        seen = {}
        for i in visible:
            seen[i["sport"]] = seen.get(i["sport"], 0) + 1
        chosen, picked = [], set()
        # guarantee each sport with no pick on the board gets one when it has a candidate
        for p in [p for p in fresh if p["sport"] not in seen][:2]:
            if len(chosen) >= slots:
                break
            chosen.append(p)
            picked.add(p["gameId"])
            seen[p["sport"]] = 1
        # then fill by edge; the same pick must not be chosen twice
        for p in fresh:
            if len(chosen) >= slots:
                break
            if p["gameId"] in picked:
                continue
            n = seen.get(p["sport"], 0)
            if n >= per_sport:
                continue
            seen[p["sport"]] = n + 1
            chosen.append(p)
        fresh = chosen
        for p in fresh:
            if p["gameId"] not in have:
                p["lockTs"] = datetime.datetime.now(datetime.UTC).isoformat()
                p["result"] = None
                p["profitUnits"] = None
                led["items"].append(p)
        # backfill: picks published before a field existed still render it.
        # The watch link comes from today's board; the reasoning is rebuilt from
        # the numbers the pick already carries.
        games_now = {g["id"]: g for g in json.load(open(gpath))["games"]}
        for i in led["items"]:
            g = games_now.get(i["gameId"])
            if g and not i.get("espnUrl"):
                i["espnUrl"] = g.get("espnUrl")
        json.dump(led, open(LEDGER, "w"), indent=1)
        state_picks = [i for i in led["items"] if not i.get("result")]
        for p in state_picks:
            if not p.get("why"):
                p["why"] = why_from_ledger(p)
        alerts_out = list(raw["alerts"])
        # feed health must be visible on the site: a dead odds key used to leave
        # the board empty for days with no explanation anywhere. One alert, and
        # only while the starved state persists.
        gdata = json.load(open(gpath))["games"]
        priced = sum(1 for g in gdata if (g.get("markets") or {}).get("h2h"))
        espn_only = any(
            (g.get("markets") or {}).get("h2h", {}).get("source") == "espn-fallback"
            for g in gdata
        )
        if priced < 30 or espn_only:
            n_books = sum(1 for g in gdata
                          if int(((g.get("markets") or {}).get("h2h") or {}).get("bookCount") or 0) >= 2)
            flags = [f"Price feed on fallback: the odds provider is unreachable, quoting from ESPN's "
                     f"single-book prices ({n_books} games with a two-way market). Picks continue under "
                     f"the stricter thin-market gates until the provider returns."]
            if priced < 30:
                flags.insert(0, f"Price feed starved: only {priced} games carry any odds.")
            feed_alert = {"gameId": "feed:odds", "match": "Odds price feed",
                          "league": "Engine", "severity": 2, "signal": "high_risk_alert",
                          "flags": flags}
            if not any(a.get("gameId") == "feed:odds" for a in alerts_out):
                alerts_out.append(feed_alert)
        # credits running out is the silent killer that emptied the board for
        # two days in December. Surface it on the site while there is still
        # time to top up (import here: oddsapi may be skipped on live passes).
        try:
            import oddsapi as _oa
            cr = _oa.credits_available()
            if cr is not None and cr <= _oa.CREDIT_FLOOR:
                alerts_out.append({
                    "gameId": "feed:credits", "match": "Odds credits low",
                    "league": "Engine", "severity": 2, "signal": "high_risk_alert",
                    "flags": [f"Only {cr} odds credits left this month — the board will "
                              f"fall back to ESPN single-book prices. Top up at the-odds-api.com."],
                })
        except Exception:
            pass
        json.dump({"generatedAt": datetime.datetime.now(datetime.UTC).isoformat(),
                   "picks": state_picks,
                   "alerts": alerts_out,
                   "record": record_summary(led)},
                  open(os.path.join(DATA, "state.json"), "w"), indent=1)
        print(f"state: {len(led['items'])} total, "
              f"{sum(1 for i in led['items'] if not i.get('result'))} open picks", file=sys.stderr)
        if os.environ.get("DIGEST_URL"):
            send_digest()
        # push the fresh data to the live site
        if os.environ.get("VERCEL_TOKEN"):
            r = run("publish.py")
            print("deploy:", (r.stdout or r.stderr).strip()[-80:], file=sys.stderr)
        commit_data()
    return 0


ALERT_STATE = os.path.join(DATA, ".alert_state.json")


def why_from_ledger(p):
    """Rebuild the plain-English reasoning for a pick published before the
    why line existed, from the numbers the pick already carries."""
    pick = p.get("home") if p.get("side") == "home" else p.get("away")
    if not pick:
        return None
    prob = p.get("modelProb") or 0
    books = int(p.get("bookCount") or 0)
    edge = p.get("edgePct") or 0
    bits = [f"{pick} rated {prob:.0%} to win"]
    if books:
        bits.append(f"with {books} book{'s' if books > 1 else ''} quoting")
        if edge >= 0.07:
            bits.append(f"a {edge*100:.1f}-point gap to the market price")
        else:
            bits.append("a slim but real gap to the market price")
    else:
        bits.append(f"a {edge*100:.0f}-point rating gap with no market price to lean on")
    return "; ".join(bits) + "."


def notify_alerts():
    """Email Pro members any signal we haven't already emailed. Keyed by
    gameId:kind so a 5-minute cadence doesn't repeat itself."""
    if not os.environ.get("ALERT_URL"):
        return
    try:
        sigs = json.load(open(os.path.join(DATA, "live.json"))).get("signals", [])
        sent = set()
        if os.path.exists(ALERT_STATE):
            sent = set(json.load(open(ALERT_STATE)))
        new = [s for s in sigs if f"{s['gameId']}:{s['kind']}" not in sent]
        if not new:
            return
        body = json.dumps({"signals": new}).encode()
        req = urllib.request.Request(
            os.environ["ALERT_URL"], data=body, method="POST",
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {os.environ.get('ALERT_SECRET', '')}",
            },
        )
        resp = urllib.request.urlopen(req, timeout=30).read()
        emailed = json.loads(resp).get("sent", 0)
        sent.update(f"{s['gameId']}:{s['kind']}" for s in new)
        json.dump(sorted(sent)[-400:], open(ALERT_STATE, "w"))
        print(f"alerts: {emailed} emailed of {len(new)} new", file=sys.stderr)
    except Exception as e:
        print("alerts skipped:", str(e)[:120], file=sys.stderr)


def send_digest():
    """Once a day, on the first full pass at or after 07:00 UTC, mail members
    the board. Keyed by date so repeat runs the same day don't re-send. The
    old `hour == 7` check could miss the day entirely: a fixture-heavy morning
    makes the first full pass land later than 07:00-07:59."""
    stamp = os.path.join(DATA, ".digest_date")
    now = datetime.datetime.now(datetime.UTC)
    today = now.strftime("%Y-%m-%d")
    if now.hour < 7:
        return
    if os.path.exists(stamp) and open(stamp).read().strip() == today:
        return
    try:
        req = urllib.request.Request(
            os.environ["DIGEST_URL"], data=b"{}", method="POST",
            headers={"Content-Type": "application/json",
                     "Authorization": f"Bearer {os.environ.get('ALERT_SECRET', '')}"},
        )
        out = urllib.request.urlopen(req, timeout=60).read()
        open(stamp, "w").write(today)
        print("digest:", out.decode()[:80], file=sys.stderr)
    except Exception as e:
        print("digest skipped:", str(e)[:120], file=sys.stderr)


def commit_data():
    """Commit the regenerated data. Only when this machine is the runner — CI
    already commits its own run, and a commit here would collide with it."""
    if os.environ.get("GITHUB_ACTIONS"):
        return
    repo = os.path.dirname(HERE)
    try:
        changed = subprocess.run(
            ["git", "status", "--porcelain", "data", "engine/model_state.json", "engine/tuned.json",
             "engine/results_cache.json", "engine/forecast_log.json", "engine/outlook_log.json"], cwd=repo,
            capture_output=True, text=True, timeout=60,
        ).stdout.strip()
        if not changed:
            return
        subprocess.run(["git", "add", "data", "engine/model_state.json", "engine/tuned.json",
                        "engine/results_cache.json", "engine/forecast_log.json", "engine/outlook_log.json"],
                       cwd=repo, timeout=60)
        subprocess.run(
            ["git", "commit", "-q", "-m",
             f"data: cycle {datetime.datetime.now(datetime.UTC).strftime('%Y-%m-%dT%H:%MZ')}"],
            cwd=repo, timeout=60,
        )
    except Exception as e:
        print("data commit skipped:", e, file=sys.stderr)


if __name__ == "__main__":
    raise SystemExit(main())
