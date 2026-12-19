"""
Language-model access for forecast.py: the Anthropic Messages API, used when
its key is in the environment (GitHub secret ANTHROPIC_API_KEY in CI).

GitHub Models used to be the free fallback here; GitHub retired that service
in July 2026, so there is no keyless path any more. Without a key forecast.py
skips new forecasts and keeps grading and publishing what is already locked.

Headers come from llm_auth.py. Nothing is logged except the model id and, on
failure, the HTTP status with the first characters of the reply.
"""
import json, os, urllib.error, urllib.request

import llm_auth

URL = "https://api.anthropic.com/v1/messages"
MODEL = os.environ.get("FORECAST_MODEL", "claude-haiku-5-5")


class NoModel(Exception):
    pass


def ask(system, user):
    """One question batch -> (reply text, model label)."""
    if not llm_auth.has_anthropic():
        raise NoModel("no language-model key in the environment")
    body = {"model": MODEL, "max_tokens": 1200, "system": system,
            "messages": [{"role": "user", "content": user}]}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", **llm_auth.anthropic()})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            d = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise NoModel(f"HTTP {e.code} {e.read().decode(errors='ignore')[:200]}")
    except Exception as e:
        raise NoModel(str(e)[:200])
    text = "".join(b.get("text", "") for b in d.get("content", []) if b.get("type") == "text")
    return text, f"anthropic:{d.get('model') or MODEL}"


def model_available():
    return llm_auth.has_anthropic()
