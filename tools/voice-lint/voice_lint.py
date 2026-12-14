#!/usr/bin/env python3
"""Voice linter: the rules a word list can enforce.

Usage:
  python3 voice_lint.py FILE...            prose (documents, messages, replies)
  python3 voice_lint.py --labels FILE...   one UI label per line (adds case checks)
  python3 voice_lint.py --text "string"    check one string
  add --json for machine output; --company allows "we" (documents, decks, email)

Errors break a rule outright and exit 1. Warnings need a person or the checking
model to confirm: an absolute word may be literally true; an ellipsis may be a
progress state.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import asdict, dataclass

BANNED = {
    "hype": {
        "seamless": "the specific property, with a figure", "seamlessly": "(delete)",
        "robust": "the specific property, with a figure", "cutting-edge": "(delete)",
        "powerful": "the specific property, with a figure", "revolutionary": "(delete)",
        "game-changing": "(delete)", "world-class": "(delete)", "next-generation": "(delete)",
        "best-in-class": "(delete)", "leverage": "use", "unlock": "(name the result)",
        "empower": "(name the result)",
    },
    "stilted": {
        "kindly": "(delete)", "utilise": "use", "utilize": "use", "in order to": "to",
        "please be advised": "(delete)", "do the needful": "(name the action)",
        "prior to": "before", "with regard to": "about", "is able to": "can",
        "are able to": "can", "at this point in time": "now", "please note that": "(delete)",
        "based on the analysis": "(start with the result)",
    },
    "personified": {
        "i'm thinking": "(state what the system is doing)", "let me": "(delete)",
        "i'd be happy to": "(delete)", "we're excited": "(delete)", "oops": "(delete)",
        "hang tight": "(state progress)", "the ai decided": "(state the result)",
        "smart": "(name the behaviour)", "hope this helps": "(delete)",
        "let me know if": "(delete)", "great question": "(delete)",
    },
    "filler": {
        "simply": "(delete)", "just": "(delete)", "basically": "(delete)",
        "actually": "(delete)", "very": "(delete)", "really": "(delete)",
        "quite": "(delete)", "may possibly": "(state the uncertainty with a figure)",
        "it is important to note that": "(delete)",
    },
}
ABSOLUTES = ["every", "each", "all", "always", "never", "any", "entire", "whole",
             "fully", "completely"]
SELF_WORDS = {"i": "no self: state the result", "i've": "no self", "i'll": "no self",
              "me": "no self", "my": "no self"}
COMPANY_WORDS = {"we": "the product has no self; 'we' only in company documents",
                 "our": "the product has no self; 'our' only in company documents",
                 "us": "the product has no self"}
ACRONYMS = {"GCR", "MPPT", "SMB", "ICR", "MCR", "USS", "PVGIS", "GHI", "KMZ", "KML",
            "DXF", "DWG", "PDF", "CSV", "BOM", "BOQ", "SLD", "EPC", "IPP", "IPPS", "BESS",
            "HV", "MV", "LV", "AC", "DC", "PAN", "OND", "IEC", "IST", "UTM", "MWP", "KWP",
            "GWH", "MWH", "KWH", "CAD", "API", "UI", "PV", "LA", "XLSX", "DOCX", "PPTX",
            "HTML", "CSS", "URL", "JSON", "SVG", "WCAG", "RGB", "SKU", "OK",
            "OKLCH", "GSTIN", "README", "SIL", "OFL", "MPPTS"}
UNITS = r"(?:mm²|mm|cm|km|m|kWp|MWp|kW|MW|GW|kWh|MWh|GWh|kV|V|A|kVA|MVA|ha|kg|t|s)"

CONTRACTION = re.compile(
    r"\b\w+(?:'|’)(?:t|re|ve|ll|d|m|s)\b", re.IGNORECASE)
NOT_CONTRACTION_S = re.compile(r"\b\w+(?:'|’)s\b")  # possessive is allowed
EMOJI = re.compile(
    "[\U0001F300-\U0001FAFF☀-➿←-⇿⬀-⯿✅❌✔✖]")


@dataclass
class Finding:
    line: int
    col: int
    level: str  # error | warning
    rule: str
    text: str
    fix: str


def _word_re(phrase: str) -> re.Pattern[str]:
    return re.compile(r"(?<![\w-])" + re.escape(phrase).replace(r"\ ", r"\s+") + r"(?![\w-])",
                      re.IGNORECASE)


_BANNED_RES = [(g, p, f, _word_re(p)) for g, d in BANNED.items() for p, f in d.items()]
_ABS_RES = [(w, _word_re(w)) for w in ABSOLUTES]


def lint_line(s: str, n: int, *, labels: bool, company: bool) -> list[Finding]:
    out: list[Finding] = []

    def add(m_start: int, level: str, rule: str, text: str, fix: str) -> None:
        out.append(Finding(n, m_start + 1, level, rule, text, fix))

    for group, phrase, fix, rx in _BANNED_RES:
        for m in rx.finditer(s):
            add(m.start(), "error", f"banned-{group}", m.group(0), fix)

    for m in CONTRACTION.finditer(s):
        tok = m.group(0)
        if NOT_CONTRACTION_S.fullmatch(tok) and tok.lower() not in {
                "it's", "that's", "what's", "there's", "here's", "he's", "she's", "let's"}:
            continue  # possessive
        add(m.start(), "error", "contraction", tok, "write it out: do not, cannot, it is")

    for m in re.finditer(r"[A-Za-z']+", s):
        w = m.group(0).lower()
        if w in SELF_WORDS and not (w == "i" and m.group(0) != "I"):
            add(m.start(), "error", "self-reference", m.group(0), SELF_WORDS[w])
        elif w in COMPANY_WORDS and not company:
            add(m.start(), "error", "self-reference", m.group(0), COMPANY_WORDS[w])

    for m in re.finditer("!", s):
        add(m.start(), "error", "exclamation", "!", "full stop")
    for m in re.finditer("—", s):
        add(m.start(), "error", "em-dash", "—", "full stop, comma, colon or brackets")
    for m in re.finditer(r"\s--?\s", s):
        add(m.start(), "error", "em-dash", m.group(0).strip(), "full stop, comma, colon or brackets")
    for m in EMOJI.finditer(s):
        add(m.start(), "error", "symbol", m.group(0), "remove; use an icon, not a symbol in text")
    for m in re.finditer(r"…|\.\.\.", s):
        clause = re.split(r"[.:;?]\s", s[:m.start()])[-1].split()
        if not any(w.lower().strip(",").endswith("ing") for w in clause[:3]):
            add(m.start(), "error", "ellipsis", m.group(0), "ellipsis only in a progress state")

    masked = re.sub(r"`[^`]*`|\[[^\]]*\]|\$\w+|\{[^}]*\}", lambda m: " " * len(m.group(0)), s)
    for m in re.finditer(r"\b[A-Z]{4,}\b", masked):
        w = m.group(0)
        if w not in ACRONYMS and not (w.endswith("S") and w[:-1] in ACRONYMS):
            add(m.start(), "error", "caps-emphasis", w, "sentence case")

    for m in re.finditer(r"^\s*(Tip|Note|Warning|Info|Hint):", s):
        add(m.start(1), "warning", "tautology-prefix", m.group(0).strip(),
            "drop the prefix; the message style carries it")

    for m in re.finditer(r"\d(" + UNITS + r")\b", s):
        add(m.start(1), "error", "unit-space", m.group(0), "space between value and unit: 5 m")
    for m in re.finditer(r"₹\d", s):
        add(m.start(), "error", "rupee-space", m.group(0), "₹ 4,82,500")
    for m in re.finditer(r"₹\s?\d{1,3}(?:,\d{3}){2,}", s):
        add(m.start(), "error", "indian-grouping", m.group(0), "Indian grouping: ₹ 48,25,000")

    for m in re.finditer(r"\b(?:be|been|being|is|are|was|were)\s+\w+(?:ed|en|n)\s+(?:to|from|with|on|in|for|at|by)[.,;:]", s, re.IGNORECASE):
        add(m.start(), "warning", "stranded-preposition", m.group(0),
            "reads badly: rewrite so the sentence ends on its point")
    for w, rx in _ABS_RES:
        for m in rx.finditer(s):
            add(m.start(), "warning", "absolute", m.group(0),
                "keep only if literally true; else give the number or scope")

    if labels:
        words = re.findall(r"[A-Za-z][\w'-]*", s)
        for sentence in re.split(r"(?<=[.:;?])\s+", s.strip()):
            unmasked = re.sub(r"\[[^\]]*\]|\{[^}]*\}", " ", sentence)
            sw = re.findall(r"[A-Za-z][\w'-]*", unmasked)[1:]
            sw = [w for w in sw if w.upper() not in ACRONYMS and not w.isupper() and w != "I"]
            caps = [w for w in sw if w[0].isupper()]
            if sw and len(caps) / len(sw) >= 0.5:
                add(0, "error", "title-case", sentence, "sentence case: " + _sentence_case(sentence))
        if s.rstrip().endswith(".") and len(words) <= 3:
            add(len(s.rstrip()) - 1, "warning", "label-full-stop", ".",
                "no full stop on a label or button")
    return out


def _sentence_case(s: str) -> str:
    parts = s.strip().split(" ")
    fixed = [parts[0]] + [p if (p.upper() in ACRONYMS or p.isupper()) else p.lower()
                          for p in parts[1:]]
    return " ".join(fixed)


def lint_text(text: str, *, labels: bool = False, company: bool = False) -> list[Finding]:
    findings: list[Finding] = []
    for i, line in enumerate(text.splitlines() or [text], start=1):
        findings += lint_line(line, i, labels=labels, company=company)
    return findings


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="*")
    ap.add_argument("--text")
    ap.add_argument("--labels", action="store_true")
    ap.add_argument("--company", action="store_true")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args(argv)
    sources = [("<text>", a.text)] if a.text is not None else [
        (f, open(f, encoding="utf-8").read()) for f in a.files] or [("<stdin>", sys.stdin.read())]
    errors = 0
    report = []
    for name, text in sources:
        for f in lint_text(text, labels=a.labels, company=a.company):
            errors += f.level == "error"
            report.append({"file": name, **asdict(f)})
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        for r in report:
            print(f"{r['file']}:{r['line']}:{r['col']}: {r['level']} [{r['rule']}] "
                  f"{r['text']!r} -> {r['fix']}")
        print(f"{errors} error(s), {len(report) - errors} warning(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
