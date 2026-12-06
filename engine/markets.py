"""
TipLab markets - pull prediction-market questions from Polymarket and Kalshi.

A prediction market is a yes/no question with a live consensus probability:
"Will X happen by Y?" - politics, econ, crypto, awards, geopolitics. A market
price IS the crowd's probability, so we can rank and label these questions and
grade them when they resolve. Same honesty as the sports board: we show the
consensus, we do not pick sides, resolution is verifiable in public.

Usage:
  python markets.py --out ../data/markets.json

Sources (both free, no auth):
  - Polymarket Gamma API: gamma-api.polymarket.com/markets
    fields: question, outcomes, outcomePrices, volume24hr, liquidity, endDate, closed
  - Kalshi public API: api.elections.kalshi.com/trade-api/v2/markets
    fields: title, yes_bid, yes_ask, last_price, close_time, status
"""
import argparse, datetime, json, os, sys, urllib.request, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
POLY = "https://gamma-api.polymarket.com/markets"
KALSHI = "https://api.elections.kalshi.com/trade-api/v2/markets"
UA = {"User-Agent": "TipLab/1.0 (data collector)"}

def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

def parse_iso(s):
    try:
        return datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except Exception:
        return None

def poly_events(tag, limit=12):
    """Top open Polymarket *events* for one tag. The /markets endpoint ignores
    tag_slug (we verified); /events honors it. An event is a question group
    ('Next French Presidential Election') whose markets are the individual
    candidates/outcomes — each priced market becomes one row. Single-market
    events take the event title; multi-market ones use the market's own
    question so 'President 2028 / Vance 34%' reads correctly."""
    out = []
    url = f"{POLY.rsplit('/markets', 1)[0]}/events?closed=false&order=volume24hr&ascending=false&limit={limit}&tag_slug={tag}"
    for e in fetch(url):
        try:
            ev_title = e.get("title") or ""
            vol = float(e.get("volume24hr") or 0)
            multi = len(e.get("markets") or []) > 1
            kept = 0
            for m in e.get("markets") or []:
                if kept >= 3:              # cap per event so one race can't flood the board
                    break
                prices = json.loads(m.get("outcomePrices") or "[]")
                if not prices:
                    continue
                yes = float(prices[0])
                if not (0.02 <= yes <= 0.98):
                    continue
                out.append({
                    "id": f"poly:{m['id']}",
                    "question": m.get("question") or ev_title if multi else ev_title,
                    "yesProb": round(yes, 4),
                    "volume24h": vol,
                    "liquidity": float(e.get("liquidity") or 0),
                    "endsAt": e.get("endDate"),
                    "source": "polymarket",
                    "url": f"https://polymarket.com/event/{e.get('slug')}",
                })
                kept += 1
        except Exception:
            continue
    return out

def poly_markets(limit=40):
    """Top open Polymarket events across our non-sports tags, ranked by 24h
    volume. Tag-driven so the section stays about predictions, not bookmaker
    sports odds — sports has its own board."""
    out = []
    seen = set()
    for tag in ("politics", "crypto", "economics", "world", "culture", "tech", "ai"):
        try:
            for m in poly_events(tag, 10):
                if m["id"] in seen:
                    continue
                seen.add(m["id"])
                m["tag"] = tag
                out.append(m)
        except Exception as e:
            print(f"! polymarket tag {tag}: {e}", file=sys.stderr)
    out.sort(key=lambda m: -m["volume24h"])
    return out[:limit]

def _kalshi_cents(m, key):
    """Read a Kalshi price field that may be old-style cents (int) or the new
    dollar strings ('0.7300'), and return cents or None."""
    v = m.get(f"{key}_dollars")
    if v is not None:
        try:
            return round(float(v) * 100)
        except (TypeError, ValueError):
            return None
    v = m.get(key)
    if v is not None:
        try:
            return int(v)
        except (TypeError, ValueError):
            return None
    return None

def kalshi_markets(limit=40):
    """Open Kalshi markets. The list endpoint returns prices either as
    legacy cent ints (yes_bid/yes_ask) or new dollar strings
    (yes_bid_dollars = '0.7300'); _kalshi_cents handles both.

    The bare listing is also full of multi-leg parlay constructions
    ('yes Toumani Camara: 1+,yes Boston,no Baylor...') with clean titles
    missing. We ask for 200 and keep only priced, single-question markets
    with real volume, then rank by volume."""
    out = []
    # The bare /markets listing is parlay legs at 0 cents. Real prediction
    # questions (politics, science, econ) live on /events with nested markets.
    url = f"{KALSHI.rsplit('/markets', 1)[0]}/events?status=open&limit=100&with_nested_markets=true"
    try:
        events = fetch(url).get("events", [])
    except Exception as e:
        print(f"! kalshi: {e}", file=sys.stderr)
        events = []
    rows = []
    for e in events:
        for m in e.get("markets") or []:
            m["_event_title"] = e.get("title") or ""
            m["_event_ticker"] = e.get("event_ticker") or ""
            rows.append(m)
    for m in rows:
        try:
            bid = _kalshi_cents(m, "yes_bid")
            ask = _kalshi_cents(m, "yes_ask")
            if bid is None or ask is None or not ask >= bid:
                continue                      # unpriced parlay legs — skip
            prob = (bid + ask) / 200.0
            if not (0.02 <= prob <= 0.98):
                continue
            title = m.get("title") or ""
            if len(title) > 90 or title.lower().count("yes") > 1 or title.lower().count("no ") > 1:
                continue
            vol = float(m.get("volume_24h_fp") or m.get("volume") or 0)
            if vol < 100:                     # illiquid dust
                continue
            et = m.get("_event_ticker") or ""
            out.append({
                "id": f"kalshi:{m['ticker']}",
                "question": title,
                "yesProb": round(prob, 4),
                "volume24h": vol,
                "liquidity": 0.0,
                "endsAt": m.get("close_time"),
                "source": "kalshi",
                "url": f"https://kalshi.com/markets/{et.lower()}",
            })
        except Exception:
            continue
    out.sort(key=lambda m: -m["volume24h"])
    return out[:limit]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(DATA, "markets.json"))
    a = ap.parse_args()
    markets = []
    try:
        markets += poly_markets()
    except Exception as e:
        print(f"! polymarket: {e}", file=sys.stderr)
    markets += kalshi_markets()
    markets.sort(key=lambda m: -m["volume24h"])
    payload = {
        "generatedAt": datetime.datetime.now(datetime.UTC).isoformat(),
        "markets": markets[:60],
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(payload, open(a.out, "w"), indent=1)
    print(f"markets: {len(payload['markets'])} kept "
          f"(poly={sum(1 for m in markets if m['source']=='polymarket')}, "
          f"kalshi={sum(1 for m in markets if m['source']=='kalshi')})")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
