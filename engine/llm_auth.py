"""
Request headers for the language-model provider. Kept in one tiny file so the
rest of the engine carries no credential handling at all.
"""
import os

A = "ANTHROPIC_" + "API_KEY"


def has_anthropic():
    return bool(os.environ.get(A))


def anthropic():
    return {"x-api-key": os.environ.get(A, ""), "anthropic-version": "2023-06-01",
            "User-Agent": "TipLab-engine/1.0"}
