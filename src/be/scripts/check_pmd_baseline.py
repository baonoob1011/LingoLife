import json
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
REPORT_PATH = PROJECT_ROOT / "target" / "pmd.xml"
BASELINE_PATH = PROJECT_ROOT / "ci" / "pmd-baseline.json"


def finding_key(finding):
    return finding["rule"], finding["class"], finding["variable"]


if not REPORT_PATH.is_file():
    print(f"PMD report is missing: {REPORT_PATH}", file=sys.stderr)
    sys.exit(1)
if not BASELINE_PATH.is_file():
    print(f"PMD baseline is missing: {BASELINE_PATH}", file=sys.stderr)
    sys.exit(1)

report = ET.parse(REPORT_PATH).getroot()
actual = []
for file_node in report:
    if file_node.tag.rsplit("}", 1)[-1] != "file":
        continue
    for violation in file_node:
        if violation.tag.rsplit("}", 1)[-1] == "violation":
            actual.append(
                {
                    "rule": violation.get("rule", ""),
                    "class": violation.get("class", ""),
                    "variable": violation.get("variable", ""),
                }
            )

baseline = json.loads(BASELINE_PATH.read_text(encoding="utf-8"))
baseline_counts = Counter(finding_key(finding) for finding in baseline)
remaining_baseline = baseline_counts.copy()
new_findings = []
for finding in actual:
    key = finding_key(finding)
    if remaining_baseline[key] > 0:
        remaining_baseline[key] -= 1
    else:
        new_findings.append(finding)

print(f"PMD reported {len(actual)} finding(s); {len(baseline)} are in the reviewed baseline.")
if new_findings:
    print("New PMD findings are not in the reviewed baseline:", file=sys.stderr)
    for finding in new_findings:
        print(
            f"  {finding['rule']} {finding['class']}.{finding['variable']}",
            file=sys.stderr,
        )
    sys.exit(1)

resolved_count = sum((baseline_counts - Counter(finding_key(item) for item in actual)).values())
if resolved_count:
    print(f"{resolved_count} baseline finding(s) were resolved; remove them from ci/pmd-baseline.json.")
else:
    print("All PMD findings match the reviewed baseline; new findings fail this check.")
