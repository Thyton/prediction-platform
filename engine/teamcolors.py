"""Team colours for the cards, from ESPN's public team lists.

Writes data/team_colors.json: {"<espn path>:<team id>": ["rrggbb", "rrggbb"]}
(primary, alternate). One request per league that has games on the board, so
it is cheap to run every cycle; a league that fails keeps its old colours.
Display only: nothing in the model or the pick rules reads this file.
Skips the network when the file is under a day old and already covers every
league on the board.
"""
import json
import pathlib
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
GAMES = ROOT / "data" / "games.json"
OUT = ROOT / "data" / "team_colors.json"
API = "https://site.api.espn.com/apis/site/v2/sports/{path}/teams?limit=1000"


def league_paths():
    try:
        d = json.loads(GAMES.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    games = d.get("games", d) if isinstance(d, dict) else d
    if isinstance(games, dict):
        games = list(games.values())
    return sorted({g.get("_path") for g in games if isinstance(g, dict) and g.get("_path")})


def fetch(path):
    req = urllib.request.Request(API.format(path=path), headers={"User-Agent": "tiplab/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = json.loads(r.read().decode("utf-8"))
    out = {}
    for sport in data.get("sports", []):
        for league in sport.get("leagues", []):
            for item in league.get("teams", []):
                t = item.get("team") or {}
                c = (t.get("color") or "").strip().lstrip("#")
                a = (t.get("alternateColor") or "").strip().lstrip("#")
                if t.get("id") and len(c) == 6:
                    out[f"{path}:{t['id']}"] = [c.lower(), a.lower() if len(a) == 6 else None]
    return out


def main():
    try:
        colors = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        colors = {}
    paths = league_paths()
    fresh = OUT.exists() and time.time() - OUT.stat().st_mtime < 86400
    if fresh and all(any(k.startswith(p + ":") for k in colors) for p in paths):
        print(f"team colours: up to date ({len(colors)} teams)")
        return
    ok = failed = 0
    for path in paths:
        try:
            colors.update(fetch(path))
            ok += 1
        except Exception as e:  # one league down should not stop the rest
            failed += 1
            print(f"team colours: {path} failed: {e}")
    OUT.write_text(json.dumps(colors, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print(f"team colours: {len(colors)} teams, {ok} leagues ok, {failed} failed")


if __name__ == "__main__":
    main()
