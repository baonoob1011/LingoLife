"""Analyze Leo multi-turn evaluation JSON reports (deterministic or Ollama)."""
from __future__ import annotations

import json
import sys
from collections import Counter, defaultdict
from pathlib import Path


def summarize(path: Path) -> None:
    r = json.loads(path.read_text(encoding="utf-8"))
    print(f"=== {path.name} ({r['mode']}) ===")
    for k in [
        "casesExecuted",
        "casesPassed",
        "casesFailed",
        "turnsExecuted",
        "turnsPassed",
        "turnsFailed",
        "instantFails",
        "p50LatencyMs",
        "p95LatencyMs",
    ]:
        print(f"  {k}: {r[k]}")

    providers = Counter()
    by_split = defaultdict(lambda: [0, 0])
    by_locale = defaultdict(lambda: [0, 0])
    by_group = defaultdict(lambda: [0, 0])

    for c in r["results"]:
        ok = c["status"] == "PASS"
        by_split[c["split"]][0 if ok else 1] += 1
        by_locale[c["locale"]][0 if ok else 1] += 1
        by_group[c["group"]][0 if ok else 1] += 1
        for t in c["turns"]:
            providers[t["provider"]] += 1

    print("  providers:", dict(providers))
    print("  by_split:", {k: f"{v[0]}P/{v[1]}F" for k, v in by_split.items()})
    print("  by_locale:", {k: f"{v[0]}P/{v[1]}F" for k, v in by_locale.items()})

    print("\n  Failing DEV turns (max 30):")
    shown = 0
    for c in r["results"]:
        if c["split"] != "dev" or c["status"] != "FAIL":
            continue
        for t in c["turns"]:
            if t["status"] == "FAIL":
                print(
                    f"    {c['id']} [{c['group']}] T{t['turnIndex']} ({t['provider']}, {t['latencyMs']}ms): {t['customer']!r}"
                )
                print(
                    f"      FAIL={t['failures']} act={t['actualAction']} prod={t['actualProductCode']} var={t['actualVariantName']}"
                )
                print(f"      REPLY={t['actualReply'][:110]!r}")
                shown += 1
                if shown >= 30:
                    return


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        summarize(Path(arg))
