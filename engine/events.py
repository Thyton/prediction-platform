"""
TipLab events — the world-events board: politics, world affairs, the economy,
crypto, tech, culture and science.

Each row is one question the crowd is pricing right now on Polymarket, with
the crowd's probability for each listed outcome. forecast.py adds TipLab's own
AI probability next to it, locks it and grades it at resolution.

Curation rules (a board people can read, not a dump of the order book):
  * one row per question family — "Fed decision in January / March / April"
    is one family, the most traded one is kept
  * a question with exclusive outcomes (an election, a rate decision) shows
    its leading outcomes together; a price ladder ("Bitcoin above 44k / 46k /
    48k") is represented by the single rung closest to a coin flip
  * outcomes already priced as settled (under 3% or over 97%) are left out
  * no markets on deaths, private lives or tweet counts
  * a cap per category, so one busy topic cannot flood the page

Source: Polymarket's public Gamma API (free, no key). Read-only.

Usage:
  python events.py            # writes ../data/events.json
"""
import argparse, datetime, json, os, re, sys

import markets as MK   # reuse the fetch helper (carries the DNS pin for sinkholed networks)

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
GAMMA = "https://gamma-api.polymarket.com"

# category -> Polymarket tag slugs, in claim order (an event seen under an
# earlier category is not listed again under a later one)
CATEGORIES = [
    ("crypto",   ["crypto"]),
    ("tech",     ["ai", "tech"]),
    ("science",  ["science", "climate"]),
    ("culture",  ["pop-culture", "movies", "music", "awards"]),
    ("economy",  ["economy", "fed", "finance", "business"]),
    ("politics", ["politics", "elections"]),
    ("world",    ["geopolitics", "world"]),
]
PER_CATEGORY = 6
PER_TAG_FETCH = 14
MAX_OUTCOMES = 4
BAND = (0.03, 0.97)
MIN_VOLUME_24H = 2000.0
# sports and esports have their own board
SKIP_TAGS = {"sports", "esports", "nba", "nfl", "soccer", "mlb", "nhl", "tennis", "ufc", "golf",
             "f1", "cricket", "epl", "games"}
JUNK = re.compile(
    r"(tweet|affair|\bdies?\b|\bdeath|\bdead\b|assassin|\bkill|rental price|odds leader|"
    r"up or down|\bmention|\bsay\b.*\bduring|\bsex|nude|arrest|prison|sentence|convict|"
    r"indict|guilty|\btrial\b|\bjail|lawsuit|\bsued?\b|divorce|pregnan|"
    r"which characters|cameo|appear in)", re.I)
STANDS_ALONE = re.compile(
    r"\b(will|by|before|after|above|below|reach|dip|hit|announc|releas|resign|out as|"
    r"continu|default|confirm|win|least|most)", re.I)
MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december"


def utcnow():
    return datetime.datetime.now(datetime.UTC)


def parse_ts(s):
    try:
        d = datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=datetime.UTC)
    except Exception:
        return None


def family(title):
    """Key that collapses date/number siblings of one question into a family."""
    s = (title or "").lower()
    s = re.sub(rf"\b({MONTHS})\b", " ", s)
    s = re.sub(r"\$?\d[\d,.]*(?:\s?(?:k|m|b|bn|t|%)\b)?", " ", s)
    s = re.sub(r"[^a-z ]", " ", s)
    stop = {"will", "the", "a", "an", "of", "by", "in", "on", "to", "be", "before", "after", "end",
            "at", "from", "this", "next", "what", "which", "who", "how", "many", "is", "and", "or"}
    words = [w for w in s.split() if w not in stop]
    return " ".join(words[:6])


def tidy(q):
    """Drop exchange shorthand that reads as noise: (HIGH), (LOW), (GC)."""
    q = re.sub(r"\s*\((HIGH|LOW|[A-Z]{2,4})\)", "", q)
    return re.sub(r"\s+", " ", q).strip()


def yes_price(m):
    try:
        prices = json.loads(m.get("outcomePrices") or "[]")
        outs = json.loads(m.get("outcomes") or "[]")
        if len(prices) != 2 or [str(o).lower() for o in outs] != ["yes", "no"]:
            return None
        return float(prices[0])
    except Exception:
        return None


def live_markets(e):
    out = []
    for m in e.get("markets") or []:
        if m.get("closed") or m.get("active") is False or m.get("acceptingOrders") is False:
            continue
        p = yes_price(m)
        if p is None:
            continue
        out.append((m, p))
    return out


def sticky_rungs():
    """Ladder questions that already carry an open locked forecast keep the
    rung they were asked about, so the board and the forecast stay in step."""
    try:
        with open(os.path.join(HERE, "forecast_log.json")) as f:
            items = json.load(f).get("items") or []
    except Exception:
        return {}
    out = {}
    for it in items:
        if it.get("result") or it.get("kind") != "binary":
            continue
        out[it["eventId"]] = str(it["outcomes"][0]["id"])
    return out


def shape(e, category, now, sticky=None):
    """One event -> one board row, or None when it should not be shown."""
    title = (e.get("title") or "").strip()
    if not title or JUNK.search(title):
        return None
    tags = {str(t.get("slug") or "").lower() for t in (e.get("tags") or [])}
    if tags & SKIP_TAGS:
        return None
    end = parse_ts(e.get("endDate"))
    if not end or end <= now + datetime.timedelta(hours=6):
        return None
    try:
        vol = float(e.get("volume24hr") or 0)
    except (TypeError, ValueError):
        vol = 0.0
    if vol < MIN_VOLUME_24H:
        return None
    live = live_markets(e)
    if not live:
        return None
    base = {
        "id": f"pm:{e['id']}", "category": category, "endsAt": end.isoformat(),
        "volume24h": round(vol), "source": "polymarket",
        "sourceSlug": e.get("slug"),
    }
    if len(live) == 1 and len(e.get("markets") or []) == 1:
        m, p = live[0]
        if not (BAND[0] <= p <= BAND[1]):
            return None
        return {**base, "kind": "binary", "title": tidy(title),
                "outcomes": [{"id": str(m["id"]), "label": "Yes", "crowd": round(p, 4)}]}
    if e.get("negRisk"):
        # exclusive outcomes: show the leaders together
        ranked = sorted(live, key=lambda mp: -mp[1])
        if not (BAND[0] <= ranked[0][1] <= BAND[1]):
            return None
        outs = []
        for m, p in ranked[:MAX_OUTCOMES]:
            label = (m.get("groupItemTitle") or "").strip() or (m.get("question") or "").strip()
            if p < 0.02 or not label or JUNK.search(label):
                continue
            outs.append({"id": str(m["id"]), "label": label[:60], "crowd": round(p, 4)})
        if len(outs) < 2:
            return None
        return {**base, "kind": "multi", "title": tidy(title), "outcomes": outs}
    # a ladder or a "by date" series: the rung nearest a coin flip speaks for it
    inside = [(m, p) for m, p in live if BAND[0] <= p <= BAND[1]]
    if not inside:
        return None
    m, p = min(inside, key=lambda mp: abs(mp[1] - 0.5))
    keep = (sticky or {}).get(f"pm:{e['id']}")
    for cand in inside:
        if str(cand[0].get("id")) == keep:
            m, p = cand
            break
    q = tidy((m.get("question") or title).strip())
    if JUNK.search(q):
        return None
    if not STANDS_ALONE.search(q):
        # "Brie Larson as Captain Marvel?" means nothing without its parent question
        q = f"{title.rstrip('?').strip()}: {q}"
    m_end = parse_ts(m.get("endDate")) or end
    if m_end <= now + datetime.timedelta(hours=6):
        return None
    return {**base, "kind": "binary", "title": q, "endsAt": m_end.isoformat(),
            "outcomes": [{"id": str(m["id"]), "label": "Yes", "crowd": round(p, 4)}]}


def collect(now):
    sticky = sticky_rungs()
    seen_events, seen_families = set(), set()
    rows = []
    for category, slugs in CATEGORIES:
        pool = []
        for slug in slugs:
            url = (f"{GAMMA}/events?closed=false&order=volume24hr&ascending=false"
                   f"&limit={PER_TAG_FETCH}&tag_slug={slug}")
            try:
                pool.extend(MK.fetch(url))
            except Exception as ex:
                print(f"  ! events {slug}: {str(ex)[:100]}", file=sys.stderr)
        pool.sort(key=lambda e: -float(e.get("volume24hr") or 0))
        kept = 0
        subjects = {}
        for e in pool:
            if kept >= PER_CATEGORY:
                break
            eid = str(e.get("id"))
            if eid in seen_events:
                continue
            seen_events.add(eid)
            try:
                row = shape(e, category, now, sticky)
            except Exception as ex:
                print(f"  ! events shape {eid}: {str(ex)[:100]}", file=sys.stderr)
                row = None
            if not row:
                continue
            fam = family(row["title"])
            if not fam or fam in seen_families:
                continue
            subject = fam.split(" ")[0]
            if subjects.get(subject, 0) >= 2:
                continue            # two Bitcoin rows are enough for one category
            subjects[subject] = subjects.get(subject, 0) + 1
            seen_families.add(fam)
            rows.append(row)
            kept += 1
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(DATA, "events.json"))
    a = ap.parse_args()
    now = utcnow()
    rows = collect(now)
    if not rows:
        # keep the last good board rather than publish an empty one
        print("events: nothing collected, previous board kept", file=sys.stderr)
        return 0
    tmp = a.out + ".tmp"
    with open(tmp, "w") as f:
        json.dump({"generatedAt": now.isoformat(), "events": rows}, f, indent=1)
    os.replace(tmp, a.out)
    by = {}
    for r in rows:
        by[r["category"]] = by.get(r["category"], 0) + 1
    print(f"events: {len(rows)} kept " + ", ".join(f"{k}={v}" for k, v in by.items()), file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
