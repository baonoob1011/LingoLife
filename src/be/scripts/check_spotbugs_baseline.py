import json
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
REPORT_PATH = PROJECT_ROOT / "target" / "spotbugsXml.xml"
BASELINE_PATH = PROJECT_ROOT / "ci" / "spotbugs-baseline.json"


def primary_child(bug, tag):
    children = bug.findall(tag)
    return next((child for child in children if child.get("primary") == "true"), None)


def describe(bug):
    bug_class = primary_child(bug, "Class")
    method = primary_child(bug, "Method")
    source = primary_child(bug, "SourceLine")
    return {
        "hash": bug.get("instanceHash", ""),
        "type": bug.get("type", ""),
        "class": bug_class.get("classname", "") if bug_class is not None else "",
        "method": method.get("name", "") if method is not None else "",
        "source": (
            f"{source.get('sourcepath', '')}:{source.get('start', '')}"
            if source is not None
            else ""
        ),
    }


def key(finding):
    # SpotBugs instanceHash can change after unrelated edits or compiler output changes.
    # Match a finding by rule, primary class, and method, retaining duplicate counts.
    return finding["type"], finding["class"], finding["method"]


if not REPORT_PATH.is_file():
    print(f"SpotBugs report is missing: {REPORT_PATH}", file=sys.stderr)
    sys.exit(1)
if not BASELINE_PATH.is_file():
    print(f"SpotBugs baseline is missing: {BASELINE_PATH}", file=sys.stderr)
    sys.exit(1)

report = ET.parse(REPORT_PATH).getroot()
actual = [describe(bug) for bug in report.findall(".//BugInstance")]
baseline = json.loads(BASELINE_PATH.read_text(encoding="utf-8"))
baseline_counts = Counter(key(finding) for finding in baseline)
actual_counts = Counter(key(finding) for finding in actual)
remaining_baseline = baseline_counts.copy()
new_findings = []
for finding in actual:
    finding_key = key(finding)
    if remaining_baseline[finding_key] > 0:
        remaining_baseline[finding_key] -= 1
    else:
        new_findings.append(finding)
resolved_findings = baseline_counts - actual_counts

print(f"SpotBugs reported {len(actual)} finding(s).")
for bug_type, count in sorted(Counter(finding["type"] for finding in actual).items()):
    print(f"  {bug_type}: {count}")

if new_findings:
    print("New SpotBugs findings are not in the reviewed baseline:", file=sys.stderr)
    for finding in new_findings:
        print(
            f"  {finding['type']} {finding['class']}.{finding['method']} "
            f"({finding['source']})",
            file=sys.stderr,
        )
    sys.exit(1)

if resolved_findings:
    resolved_count = sum(resolved_findings.values())
    print(
        f"{resolved_count} baseline finding(s) were resolved. "
        "Remove resolved entries from ci/spotbugs-baseline.json."
    )
else:
    print("All findings match the existing baseline; new findings fail this check.")
