"""
TipLab model — calibrated probabilities from market prices + learned team ratings.

Principles (kept deliberately honest, because the whole product rests on them):
  * Market de-vigged probability is the baseline. We never pretend a market
    price is wrong without evidence.
  * Team ratings are learned from every settled result (Elo-style, sport-specific K).
    A rating *shift* vs the market is the only edge we claim.
  * Edge = model probability - de-vigged market probability, both sides considered.
  * Draws are modelled for soccer (Dixon-Coles-lite: draw prior shrinks with the
    rating gap). Two-way sports have no draw.

State: model_state.json  { ratings: {sport: {team: elo}}, played: n, updated }

Usage:
  python model.py --games games.json --out picks.json
"""
import json, math, os, sys, datetime, argparse, random

import lines

HERE = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HERE, "model_state.json")
ELO0 = 1500.0
K_BY_SPORT = {  # lower K = more stable ratings
    "nba": 18, "nfl": 14, "mlb": 10, "nhl": 12, "ncaab": 16, "wnba": 16, "ncaaf": 14,
    "epl": 16, "laliga": 16, "seriea": 16, "bundesliga": 16, "ligue1": 16,
    "brasileirao": 16, "ligaprof": 16, "superlig": 16, "ligapt": 16, "eredivisie": 16, "ligamx": 16,
    "ucl": 14, "uel": 14, "mls": 16, "atp": 20, "wta": 20, "ufc": 20, "esports": 24,
}
DIV = {"esports":600,"epl":220,"laliga":220,"seriea":220,"bundesliga":220,"ligue1":220,"ucl":220,"uel":220,"mls":220,
       "brasileirao":220,"ligaprof":220,"superlig":220,"ligapt":220,"eredivisie":220,"ligamx":220,
       "uecl":220,"eng2":220,"esp2":220,"ger2":220,"ita2":220,"fra2":220,
       "facup":220,"dfbpokal":220,"copadelrey":220,"unl":220,"libertadores":220,"sudamericana":220,"cwc":220}
CROSS_LEAGUE_MEMBERS = {"epl","laliga","seriea","bundesliga","ligue1","ucl","uel","mls",
                        "brasileirao","ligaprof","superlig","ligapt","eredivisie","ligamx",
                        "uecl","eng2","esp2","ger2","ita2","fra2",
                        "facup","dfbpokal","copadelrey","unl","libertadores","sudamericana","cwc"}
CUP = {"ucl","uel","uecl","facup","dfbpokal","copadelrey","unl","libertadores","sudamericana","cwc"}
DRAW_BASE = {"epl": .26, "laliga": .25, "seriea": .27, "bundesliga": .24,
             "ligue1": .25, "ucl": .24, "uel": .25, "mls": .24,
             "brasileirao": .26, "ligaprof": .25, "superlig": .25, "ligapt": .24,
             "eredivisie": .22, "ligamx": .26}
# Home advantage in rating points, per sport. Chosen on Nov 15 - Dec 3 2026
# finals and confirmed on Dec 4 - 18 finals it never saw (log-loss 0.628 ->
# 0.599 across 1,025 games). Sports where the data did not clearly favour a
# change keep the old flat 25.
HOME_ADV_DEFAULT = 25.0
HOME_ADV = {"ncaab": 125.0, "nfl": 50.0, "ncaaf": 50.0}
SOCCER_HOME_ADV = 50.0
NO_HOME = {"tennis", "atp", "wta", "ufc"}
MIN_EDGE = 0.045      # 4.5% model-vs-market edge required
MODEL_MARGIN = 0.07   # cushion below true probability on model-priced (tennis/esports) picks
THIN_EXTRA = 0.030    # extra edge demanded when only 1 book quotes
MIN_BOOKS = 1
OVERROUND = 1.075     # typical two-way book margin (7.5%)
MIN_GAMES = 4         # ratings need this many tracked games before we trust an edge
BLEND = 0.55          # weight on market prob; model contributes (1-BLEND) via ratings
# One-book sports: a "market" with a single quote is not a market, it is one
# bookmaker's opinion. The forward record proved it — every WTA loss (13 picks,
# −5.86u, the whole drawdown) was priced against one ESPN book. In these sports
# a one-book quote is rejected outright: tip only from a real two-way market
# (oddsapi consensus) or from the model-price path with no market at all.
ONE_BOOK_BAN = {"wta", "atp"}


def load():
    if os.path.exists(STATE):
        with open(STATE) as f:
            return json.load(f)
    return {"ratings": {}, "played": 0}


def save(s):
    with open(STATE, "w") as f:
        json.dump(s, f, indent=1)


def tuned_for(sport):
    """Self-tuning from the ledger (engine/learn.py writes tuned.json). Returns
    (scale, floor) for this sport, falling back to global, then defaults.
    Scale multiplies the claimed probability before pricing/conviction: a model
    running hot on a sport is treated as if it had said less. Floor replaces
    the hard-coded 0.70 conviction gate per sport."""
    scale, floor = 1.0, 0.70
    try:
        t = json.load(open(os.path.join(HERE, "tuned.json")))
    except Exception:
        return scale, floor
    g = t.get("global") or {}
    sp = (t.get("sports") or {}).get(sport) or {}
    if g.get("scale"):
        scale, floor = g["scale"], g.get("floor") or floor
    if sp.get("scale"):                      # per-sport overrides global
        scale, floor = sp["scale"], sp.get("floor") or floor
    return scale, floor


def rating(s, sport, team):
    return (s["ratings"].get(sport) or {}).get(team, ELO0)


def expected(a, b, div=400):
    return 1 / (1 + 10 ** ((b - a) / div))


def update(s, sport, home, away, home_score, away_score, margin_mult=1.0):
    """Elo update. Draw = 0.5 each."""
    a = rating(s, sport, home)
    b = rating(s, sport, away)
    if home_score > away_score:
        sa, sb = 1.0, 0.0
    elif home_score < away_score:
        sa, sb = 0.0, 1.0
    else:
        sa = sb = 0.5
    k = K_BY_SPORT.get(sport, 16) * margin_mult
    ea = expected(a, b)
    s["ratings"].setdefault(sport, {})
    s["ratings"][sport][home] = round(a + k * (sa - ea), 17)
    s["ratings"][sport][away] = round(b + k * (sb - (1 - ea)), 17)
    s.setdefault("counts", {}).setdefault(sport, {})
    s["counts"][sport][home] = s["counts"][sport].get(home, 0) + 1
    s["counts"][sport][away] = s["counts"][sport].get(away, 0) + 1
    s["played"] = s.get("played", 0) + 1
    if sport in CROSS_LEAGUE_MEMBERS:      # keep an all-soccer pool for cups
        pool = s["ratings"].setdefault("soccer_all", {})
        pa = pool.get(home, a)
        pb = pool.get(away, b)
        epa = expected(pa, pb)
        pool[home] = round(pa + k * (sa - epa), 17)
        pool[away] = round(pb + k * (sb - (1 - epa)), 17)


def devig(fav_dec, other_dec):
    """Two-way de-vig. Returns (p_fav, p_other)."""
    pi, pj = 1 / fav_dec, 1 / other_dec
    t = pi + pj
    return pi / t, pj / t


def side_odds(g):
    """Return (odds_home, odds_away) if the market row carries both."""
    m = (g.get("markets") or {}).get("h2h")
    if not m:
        return None, None
    fav = m["favSide"]
    return (m["bestOdds"], None) if fav == "home" else (None, m["bestOdds"])


def model_probs(g, s):
    """Elo -> home/away (and draw) probabilities, home-advantage adjusted."""
    sport = g["sport"]
    if sport in NO_HOME:
        ha = 0.0
    elif sport in CROSS_LEAGUE_MEMBERS:
        ha = SOCCER_HOME_ADV
    else:
        ha = HOME_ADV.get(sport, HOME_ADV_DEFAULT)
    if sport in CUP:
        pool = s["ratings"].get("soccer_all") or {}
        a = pool.get(g["home"], rating(s, sport, g["home"])) + ha
        b = pool.get(g["away"], rating(s, sport, g["away"]))
    else:
        a = rating(s, sport, g["home"]) + ha
        b = rating(s, sport, g["away"])
    e = expected(a, b, DIV.get(sport, 400))
    if g.get("drawPossible"):
        base = DRAW_BASE.get(sport, .25)
        gap = abs(e - .5)
        d = max(.10, base - gap * .55)      # blowouts draw less
        return (1 - d) * e, (1 - d) * (1 - e), d
    return e, 1 - e, 0.0


def why_text(g, side, prob, edge, books, counts=None):
    """One plain-English line explaining the pick, from the model's own numbers.
    Deterministic — no LLM, no randomness, so it can't contradict the record."""
    pick = g["home"] if side == "home" else g["away"]
    bits = [f"{pick} rated {prob:.0%} to win"]
    cnt = (counts or {}).get(g["sport"], {})
    games = min(cnt.get(g["home"], 0), cnt.get(g["away"], 0))
    if games:
        bits.append(f"across {games} tracked games per side")
    if books:
        bits.append(f"with {books} book{'s' if books > 1 else ''} quoting")
        if edge >= 0.07:
            bits.append(f"a {edge*100:.1f}-point gap to the market price")
        elif books <= 2:
            # one or two books is a soft market: an "edge" against a single quote
            # is not the same claim as a gap against a real consensus
            bits.append("a modest gap against a soft market")
        else:
            bits.append("a slim but real gap to the market price")
    else:
        bits.append(f"a {edge*100:.0f}-point rating gap with no market price to lean on")
    return "; ".join(bits) + "."


def evaluate(g, s):
    """Find the best side, using the model ONLY to correct the market's
    favourite/dog split (so a well-known team isn't flattened by a cold start).

    Esports carry no price yet, so they take the pure-rating path and publish at
    a stronger threshold instead of an edge."""
    m = (g.get("markets") or {}).get("h2h")
    if not m:
        return evaluate_no_market(g, s)
    try:
        books = int(m.get("bookCount") or 0)
        odds = float(m.get("bestOdds"))
    except (TypeError, ValueError):
        return None
    if books < MIN_BOOKS or odds <= 1.01:
        return None
    # one-book quotes in the ban-listed sports are not prices: the forward
    # record lost 5.86u on exactly these. Let them fall through to the
    # model-price path (no market) instead of tipping against a single book.
    if books < 2 and g.get("sport") in ONE_BOOK_BAN:
        return evaluate_no_market(g, s)
    if odds > 2.00:
        return None                      # the method page promises 2.00 or shorter
    # a single book quoting is the thinnest possible market, so demand more edge
    need = MIN_EDGE if books >= 3 else MIN_EDGE + THIN_EXTRA
    # a model edge is only meaningful when both ratings carry real history;
    # otherwise the "edge" is just cold-start noise against a sharp market.
    # esports has a thin roster so it keeps the looser gate below instead.
    if g.get("sport") != "esports":
        cnt = s.get("counts", {}).get(g["sport"], {})
        if cnt.get(g["home"], 0) < MIN_GAMES or cnt.get(g["away"], 0) < MIN_GAMES:
            return None
    elif int(m.get("bookCount") or 0) > 0:
        cnt = s.get("counts", {}).get("esports", {})
        # at least one side must have rated games; a 1500 flat either side is
        # still market-echo, which the blend handles by itself
        if max(cnt.get(g["home"], 0), cnt.get(g["away"], 0)) < 1:
            return None

    rawH, rawA, pD = model_probs(g, s)
    # The quoted market is two-way; fold the model's draw mass back onto the two
    # sides so both are on the same scale as the price before comparing.
    if pD > 0:
        scale = 1 - pD
        rawH, rawA = rawH / scale, rawA / scale
    # de-vig: favourite from its own price; dog from its real price when we have both
    # sides (backtest/collector carry otherOdds), else assume the standard complement.
    imp_f = min(0.985, (1 / odds) / OVERROUND)
    other = m.get("otherOdds")
    if other:
        imp_d = min(0.985, (1 / float(other)) / OVERROUND)
    else:
        imp_d = 1 - imp_f
    mk_f, mk_d = imp_f, imp_d
    # normalise so they sum to 1 after vig removal
    tot = mk_f + mk_d
    mk_f, mk_d = mk_f / tot, mk_d / tot
    mkH, mkA = (mk_f, mk_d) if m["favSide"] == "home" else (mk_d, mk_f)
    # blend: model speaks only when it disagrees with the market, and softly
    pH = BLEND * mkH + (1 - BLEND) * rawH
    pA = BLEND * mkA + (1 - BLEND) * rawA

    edges = {"home": pH - mkH, "away": pA - mkA}
    # consensus picks: we ship the market favourite the model also rates top.
    # Disagreements (model likes the dog) are flagged as WATCH, not tips — the
    # backtest showed our cold Elo does not beat sharp dog prices.
    fav = m["favSide"]
    edge = edges[fav]
    if edge < need:
        return None                      # not enough edge, or model dislikes the favourite
    side = fav
    price = odds
    prob = pH if side == "home" else pA
    # self-tuning: learned calibration scale + conviction floor for this sport
    scale, floor = tuned_for(g.get("sport"))
    prob = min(0.97, prob * scale)
    if prob < floor or prob > 0.85:
        return None   # tuned floor (default 0.70): replay graded 87% above 0.72
    tier = "PREMIUM" if prob >= 0.78 else "HIGH" if prob >= floor else "STANDARD"
    return {
        "gameId": g["id"], "match": g["match"], "league": g["league"], "sport": g["sport"],
        "side": side, "price": round(price, 2), "modelProb": round(prob, 4),
        "marketProb": round(mkH if side == "home" else mkA, 4),
        "edgePct": round(edge, 4), "tier": tier,
        "bookCount": books, "startsAt": g["startsAt"], "edgeKind": "market",
        "why": why_text(g, side, prob, edge, books, s.get("counts")),
        "home": g["home"], "away": g["away"],
        "homeLogo": g.get("homeLogo"), "awayLogo": g.get("awayLogo"),
        "homeAbbr": g.get("homeAbbr"), "awayAbbr": g.get("awayAbbr"),
        "espnUrl": g.get("espnUrl"),
    }


def evaluate_no_market(g, s):
    """No price available (esports). Publish only clear model edges, priced at
    the model probability with a small margin — flagged as 'model price'.

    The forward record audited this path: 5 tennis picks, 1 won (−3u). Every
    loser claimed 70-73% from rating gaps alone. Tennis ratings from 21 days of
    ATP/WTA finals are far noisier than a team-sport Elo, so tennis model prices
    demand a wider gap and a higher floor than esports (whose BO3 results are
    cleaner). Esports keeps the original looser gate."""
    if g.get("sport") not in ("esports", "atp", "wta"):
        return None
    if g.get("sport") == "esports" and not g.get("boType"):
        return None
    pH, pA, _ = model_probs(g, s)
    side, prob = ("home", pH) if pH >= pA else ("away", pA)
    edge = abs(pH - pA)
    scale, floor = tuned_for(g.get("sport"))
    prob = min(0.97, prob * scale)
    # tennis rating gaps are noise-dominated: every historical model-price loss
    # claimed a 40-46% edge. Huge gaps in a matchup sport usually mean the
    # ratings are wrong, not that the player is that good. Cap rather than
    # floor — reject both too-small AND too-large gaps for tennis.
    if g.get("sport") in ("atp", "wta"):
        if edge < 0.16 or edge > 0.34 or prob < floor:
            return None
    elif edge < 0.16 or prob < floor:   # tuned conviction floor (default 0.70)
        return None
    # A model price is our own opinion, and the forward record shows the opinion runs
    # hot: 71% claimed against 40% realised. A 2% markup only breaks even when the
    # model is perfectly calibrated, so price well clear of it. MODEL_MARGIN is the
    # cushion below true probability; the floor keeps risk/reward sane.
    price = round(1 / max(prob * (1 - MODEL_MARGIN), 0.05), 2)
    if price < 1.35:
        return None
    tier = "PREMIUM" if edge >= 0.26 else "HIGH" if edge >= 0.18 else "STANDARD"
    return {
        "gameId": g["id"], "match": g["match"], "league": g["league"], "sport": g["sport"],
        "side": side, "price": price, "modelProb": round(prob, 4),
        "marketProb": None, "edgePct": round(edge, 4), "tier": tier,
        "bookCount": 0, "startsAt": g["startsAt"], "modelPriced": True,
        "why": why_text(g, side, prob, edge, 0, s.get("counts")),
        "edgeKind": "model",
        "home": g["home"], "away": g["away"],
        "homeLogo": g.get("homeLogo"), "awayLogo": g.get("awayLogo"),
        "homeAbbr": g.get("homeAbbr"), "awayAbbr": g.get("awayAbbr"),
        "espnUrl": g.get("espnUrl"),
    }


def integrity(g, s):
    """Flag abnormal market shape — the integrity feature."""
    flags, sev = [], 0
    m = (g.get("markets") or {}).get("h2h")
    if m:
        try:
            books = int(m.get("bookCount") or 0)
            odds = float(m.get("bestOdds"))
        except (TypeError, ValueError):
            return None
        # thin alone is a caution, not a red flag: esports is structurally
        # single-book, so calling that "high risk" drowned the tab. A second
        # flag on top of a thin market is what earns high risk.
        thin = 0
        if books <= 1:
            flags.append("Thin market: only 1 book quoting (low liquidity, less scrutiny)")
            thin = 2
        elif books <= 2:
            flags.append(f"Thin market: only {books} books quoting")
            thin = 1
        if odds and odds <= 1.35:
            flags.append("Heavy favourite: a short price leaves little margin")
        if odds and odds >= 5.5:
            flags.append("Big underdog priced: market implies low confidence")
        # high risk only when two independent things are wrong at once
        sev = 2 if (thin and len(flags) >= 2) else 1
        # line movement: the market itself voting. A favourite steaming is the
        # market confirming; a drift *against* the favourite on a thin book is
        # the classic "smart money knows something" tell.
        mv = lines.movement(g)
        if mv:
            if mv["drift"] > 0:
                flags.append(
                    f"Steam: favourite shortened {mv['first']:.2f} → {mv['now']:.2f} "
                    f"({mv['drift']:+.0%}) — market confirming")
            else:
                flags.append(
                    f"Drift against the favourite: {mv['first']:.2f} → {mv['now']:.2f} "
                    f"({mv['drift']:+.0%}) — money moving the other way")
                sev = max(sev, 2)
    if not flags:
        return None
    return {"gameId": g["id"], "match": g["match"], "league": g["league"],
            "severity": sev, "signal": "high_risk_alert" if sev >= 2 else "integrity_watch",
            "flags": flags}


def bootstrap(s, games):
    """Seed the *unquoted* team from the favourite's price gap, so a cold start
    still carries the market's information without flattening both sides."""
    for g in games:
        m = (g.get("markets") or {}).get("h2h")
        if not m:
            continue
        try:
            odds = float(m.get("bestOdds"))
        except (TypeError, ValueError):
            continue
        if odds <= 1.01:
            continue
        gap_pf = min(0.94, max(0.06, 1 / odds))
        sport = s["ratings"].setdefault(g["sport"], {})
        fav = g["home"] if m["favSide"] == "home" else g["away"]
        dog = g["away"] if m["favSide"] == "home" else g["home"]
        r = 1500 + 400 * math.log10(gap_pf / (1 - gap_pf))
        if fav not in sport:
            sport[fav] = r
        if dog not in sport:
            sport[dog] = 1500 - (r - 1500) * 0.35


def ensure_seeded(s, games):
    """If a described team has no rating yet, seed from the market so the board
    is never blank. Learned ratings always win once they exist."""
    for g in games:
        m = (g.get("markets") or {}).get("h2h")
        if not m:
            continue
        try:
            odds = float(m.get("bestOdds"))
        except (TypeError, ValueError):
            continue
        if odds <= 1.01:
            continue
        p = min(0.94, max(0.06, (1 / odds) / OVERROUND))
        r = 1500 + 400 * math.log10(p / (1 - p))
        sport = s["ratings"].setdefault(g["sport"], {})
        fav = g["home"] if m["favSide"] == "home" else g["away"]
        dog = g["away"] if m["favSide"] == "home" else g["home"]
        sport.setdefault(fav, r)
        sport.setdefault(dog, 1500 - (r - 1500) * 0.35)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--games", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    s = load()
    games = json.load(open(a.games))["games"]
    lines.snapshot(games)   # remember prices before evaluating, so drift is visible
    ensure_seeded(s, games)
    picks, alerts = [], []
    for g in games:
        p = evaluate(g, s)
        if p:
            picks.append(p)
        al = integrity(g, s)
        if al:
            alerts.append(al)
    out = {"generatedAt": datetime.datetime.now(datetime.UTC).isoformat(),
           "picks": picks, "alerts": alerts}
    json.dump(out, open(a.out, "w"), indent=1)
    print(f"{len(picks)} picks, {len(alerts)} alerts -> {a.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
