"""
Ship the current tree as a Vercel PREVIEW deployment — never production.

publish.py always sets target=production; this script reuses its file walker
and API helper but sends no target at all, which Vercel treats as a preview:
it gets its own *.vercel.app URL and tiplab.io keeps serving what it served.

Usage (CI, redesign branch only):
  VERCEL_TOKEN=... python publish_preview.py
"""
import os, sys

import publish as P


def main():
    if not P.TOKEN:
        print("no VERCEL_TOKEN", file=sys.stderr)
        return 1
    payload = {
        "name": "tiplab",
        "project": P.PROJECT,
        "files": P.files(),
        "meta": {"branch": os.environ.get("GITHUB_REF_NAME", ""),
                 "commit": os.environ.get("GITHUB_SHA", "")[:12]},
    }
    assert "target" not in payload          # a preview must never carry a target
    try:
        d = P.api(f"/v13/deployments?teamId={P.TEAM}&forceNew=1", "POST", payload)
    except P.OutOfBudget as e:
        print(f"preview skipped: daily deploy quota spent ({str(e)[:100]})")
        return 0
    print(f"preview deployment: https://{d.get('url')} (id {d.get('id')})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
