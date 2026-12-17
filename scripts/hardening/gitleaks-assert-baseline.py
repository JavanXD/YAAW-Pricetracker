#!/usr/bin/env python3
"""Fail only when gitleaks report contains fingerprints not in the baseline."""
from __future__ import annotations

import json
import sys


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: gitleaks-assert-baseline.py <report.json> <baseline.json>", file=sys.stderr)
        return 2
    report_path, baseline_path = sys.argv[1], sys.argv[2]
    with open(report_path, encoding="utf-8") as f:
        report = json.load(f)
    with open(baseline_path, encoding="utf-8") as f:
        baseline = json.load(f)
    known = {item.get("Fingerprint") for item in baseline if item.get("Fingerprint")}
    new = []
    for item in report:
        fp = item.get("Fingerprint")
        if fp and fp not in known:
            new.append(
                {
                    "RuleID": item.get("RuleID"),
                    "File": item.get("File"),
                    "Commit": (item.get("Commit") or "")[:8],
                }
            )
    if new:
        print("NEW gitleaks findings (not in baseline):", file=sys.stderr)
        for row in new:
            print(f"  - {row['RuleID']} {row['File']} @{row['Commit']}", file=sys.stderr)
        return 1
    print(f"OK gitleaks: {len(report)} known historical finding(s), 0 new")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())