#!/usr/bin/env python3
"""Runs the Rensaar Voice V1 linter on every product-string catalog (make verify).

Catalogs: web/messages/*.json, and messages/*.properties in the resources of
every backend module. A string that ends with a full stop, question mark or
colon is prose; any other string is a label and also gets the label checks
(sentence case). Exits 1 on any error; warnings are printed for review.
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINTER = ROOT / "tools" / "voice-lint" / "voice_lint.py"
LINTER_SHA256 = "02ef27195db7f8cea54b898ea5834ff46ea4410bd0bcb18faa5173aaf756c52a"


def load_linter():
    digest = hashlib.sha256(LINTER.read_bytes()).hexdigest()
    if digest != LINTER_SHA256:
        sys.exit(f"{LINTER} differs from the pinned copy (SHA-256 {digest}). See tools/voice-lint/README.md.")
    sys.dont_write_bytecode = True  # leave no __pycache__ in tools/
    sys.path.insert(0, str(LINTER.parent))
    import voice_lint  # noqa: E402  (the vendored module, checked above)

    return voice_lint


def json_strings(value, key=""):
    if isinstance(value, dict):
        for k, v in value.items():
            yield from json_strings(v, f"{key}.{k}" if key else k)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            yield from json_strings(v, f"{key}[{i}]")
    elif isinstance(value, str):
        yield key, value


def properties_strings(path: Path):
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith(("#", "!")) and "=" in line:
            key, _, text = line.partition("=")
            yield key.strip(), text.strip()


def catalogs():
    for path in sorted((ROOT / "web" / "messages").glob("*.json")):
        yield path, json_strings(json.loads(path.read_text(encoding="utf-8")))
    for path in sorted((ROOT / "backend").glob("**/src/main/resources/messages/*.properties")):
        yield path, properties_strings(path)


def main() -> int:
    voice_lint = load_linter()
    errors = warnings = strings = 0
    for path, entries in catalogs():
        for key, text in entries:
            strings += 1
            labels = not text.rstrip().endswith((".", "?", ":"))
            for finding in voice_lint.lint_text(text, labels=labels):
                level = finding.level
                errors += level == "error"
                warnings += level == "warning"
                print(f"{path.relative_to(ROOT)}: {key}: {level} [{finding.rule}] "
                      f"{finding.text!r} -> {finding.fix}")
    print(f"Voice lint: {strings} strings, {errors} error(s), {warnings} warning(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
