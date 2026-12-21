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
import argparse, datetime, json, os, re, sys, urllib.request, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
POLY = "https://gamma-api.polymarket.com/markets"
KALSHI = "https://api.elections.kalshi.com/trade-api/v2/markets"
UA = {"User-Agent": "TipLab/1.0 (data collector)"}

# resolved-once DoH pin for gamma-api.polymarket.com (None = not tried, False = failed)
_DNS_PIN = None

def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    # Some networks (Marco's ISP among them) sinkhole-polymarket/kalshi DNS.
    # One DoH lookup per process pins the real IP; cached after first use.
    global _DNS_PIN
    try:
        if _DNS_PIN is None and "polymarket.com" in url:
            import socket as _sock
            _d = json.loads(urllib.request.urlopen(urllib.request.Request(
                "https://cloudflare-dns.com/dns-query?name=gamma-api.polymarket.com&type=A",
                headers={"accept": "application/dns-json"}), timeout=10).read())
            _ip = [a["data"] for a in _d.get("Answer", []) if a["type"] == 1][0]
            _orig = _sock.getaddrinfo
            def _patched(host, *a, **k):
                if host == "gamma-api.polymarket.com":
                    return _orig(_ip, *a, **k)
                return _orig(host, *a, **k)
            _sock.getaddrinfo = _patched
            _DNS_PIN = _ip
    except Exception:
        _DNS_PIN = False           # DoH itself failed: proceed with normal DNS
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
                    # the match's own start; endDate is only when the market closes
                    "startsAt": e.get("startTime") or str(m0.get("gameStartTime") or "").replace(" ", "T") or None,
                    "marketId": str(m0.get("id") or ""),
                    "source": "polymarket",
                    "url": f"https://polymarket.com/event/{e.get('slug')}",
                })
                kept += 1
        except Exception:
            continue
    return out

def poly_esports_odds():
    """Live esports match-winner quotes from Polymarket (free, no key).

    bo3.gg carries no odds at all, and PandaScore's odds are behind a €250/mo
    tier — but Polymarket hosts two-sided books on the same matches (VCT, CCT,
    PGL, United21), plus tier-1 CS2 (NIP vs Legacy at $390k daily volume) the
    bo3 feed never surfaces. Titles parse as 'Game: Home vs Away (BOx) - League'.
    The midpoint of gamma's bestBid/bestAsk is the consensus price; decimal
    odds are 1/mid. Emits engine-shaped h2h quotes keyed for fixture matching."""
    import re
    out = []
    seen = set()
    for tag in ("esports", "valorant", "lol", "dota"):
        try:
            evs = fetch(f"{POLY.rsplit('/markets', 1)[0]}/events?closed=false&limit=20&tag_slug={tag}&order=volume24hr&ascending=false")
        except Exception:
            continue
        for e in evs:
            try:
                t = e.get("title") or ""
                m0 = (e.get("markets") or [None])[0]
                if not m0:
                    continue
                ba, bb = m0.get("bestAsk"), m0.get("bestBid")
                outs = json.loads(m0.get("outcomes") or "[]")
                if len(outs) != 2 or not (ba and bb):
                    continue
                mid = (float(bb) + float(ba)) / 2
                if not (0.03 <= mid <= 0.97):
                    continue
                m = re.match(r"^[A-Za-z0-9 .:'\-\[\]]+?:\s*(.+?)\s+vs\s+(.+?)\s*\(", t)
                if not m:
                    continue
                home, away = m.group(1).strip(), m.group(2).strip()
                # outcome labels are the ground truth for who is home/away
                o_home, o_away = outs[0].strip(), outs[1].strip()
                # a mid of 0.5 with a tiny book is an unpriced placeholder; require volume
                vol = float(e.get("volume24hr") or 0)
                if vol < 500:
                    continue
                key = m0.get("id")
                if key in seen:
                    continue
                seen.add(key)
                out.append({
                    "home": o_home, "away": o_away,
                    "matchKey": f"{o_home}|{o_away}",
                    "midProb": round(mid, 4),
                    "bestOdds": round(1.0 / (1.0 - mid), 3),   # away-side decimal
                    "homeOdds": round(1.0 / mid, 3),
                    "volume24h": vol,
                    "game": t.split(":")[0].strip(),
                    "endsAt": e.get("endDate"),
                    "url": f"https://polymarket.com/event/{e.get('slug')}",
                })
            except Exception:
                continue
    out.sort(key=lambda r: -r["volume24h"])
    return out

def _norm_question(q):
    """Family key for dedup: lowercase, strip deadlines and filler so
    'Will Satoshi move any Bitcoin in 2026?' and '...by December 31, 2027?'
    collapse to one family."""
    s = (q or "").lower()
    s = re.sub(r"\b(by|before|after|in|on)\s+(january|february|march|april|may|june|july|august|september|october|november|december)?\s*\d{1,2}(st|nd|rd|th)?,?\s*\d{4}|\b(19|20)\d{2}\b", " ", s)
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    words = [w for w in s.split() if w not in ("will", "the", "a", "an", "of", "by", "in", "before", "after", "on", "to")]
    return " ".join(words[:7])

def dedupe_families(rows, per_event=2):
    """Two-stage thinning:
    1. sibling deadline markets collapse to the most-traded row per family;
    2. per source-event (volume24h+tag identical rows come from one event),
       keep at most `per_event` so one race/price-range can't flood a tag."""
    best = {}
    for r in rows:
        k = _norm_question(r["question"])
        if not k:
            continue
        cur = best.get(k)
        if cur is None or (r.get("volume24h") or 0) > (cur.get("volume24h") or 0):
            best[k] = r
    rows = list(best.values())
    # event grouping: same tag + same volume + same endsAt == same event
    per_ev = {}
    out = []
    for r in sorted(rows, key=lambda m: -(m.get("volume24h") or 0)):
        ek = (r.get("tag") or "", round(r.get("volume24h") or 0, 2), r.get("endsAt") or "")
        n = per_ev.get(ek, 0)
        if n >= per_event:
            continue
        per_ev[ek] = n + 1
        out.append(r)
    return out

# keyword -> tag for Kalshi rows (they arrive uncategorized)
KALSHI_TAGS = [
    ("fed", "economics"), ("interest rate", "economics"), ("inflation", "economics"),
    ("gdp", "economics"), ("recession", "economics"), ("unemployment", "economics"),
    ("bitcoin", "crypto"), ("btc", "crypto"), ("ethereum", "crypto"), ("crypto", "crypto"),
    ("president", "politics"), ("election", "politics"), ("senate", "politics"),
    ("congress", "politics"), ("prime minister", "politics"), ("party", "politics"),
    ("pope", "world"), ("nobel", "culture"), ("oscar", "culture"), ("grammy", "culture"),
    ("album", "culture"), ("movie", "culture"), ("box office", "culture"),
    ("mars", "science"), ("moon", "science"), ("nasa", "science"), ("spacex", "science"),
    ("factored", "science"), ("prize problem", "science"), ("turing", "science"),
    ("ai", "tech"), ("gpt", "tech"), ("openai", "tech"), ("grok", "tech"), ("apple", "tech"),
    ("iphone", "tech"), ("tesla", "tech"), ("chip", "tech"),
]

def tag_kalshi(rows):
    for r in rows:
        if r.get("tag"):
            continue
        q = (r.get("question") or "").lower()
        for kw, tag in KALSHI_TAGS:
            if kw in q:
                r["tag"] = tag
                break
    return rows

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
    tag_kalshi(markets)
    # sibling deadline markets ("...by Dec 31 2027?" / "...in 2026?") are one
    # question at many dates: keep only the most-traded row of each family
    markets = dedupe_families(markets)
    markets.sort(key=lambda m: -m["volume24h"])
    payload = {
        "generatedAt": datetime.datetime.now(datetime.UTC).isoformat(),
        "markets": markets[:60],
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(payload, open(a.out, "w"), indent=1)
    print(f"markets: {len(payload['markets'])} kept after dedupe "
          f"(poly={sum(1 for m in markets if m['source']=='polymarket')}, "
          f"kalshi={sum(1 for m in markets if m['source']=='kalshi')}, "
          f"tagged={sum(1 for m in markets if m.get('tag'))})")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
