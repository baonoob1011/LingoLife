# Backend static-analysis baseline

The SpotBugs baseline records the 66 findings found on the committed dev HEAD before current uncommitted application changes. The scanner still runs on every push. The baseline checker compares stable rule/class/method identities, fails on findings added beyond the snapshot, and reports resolved findings so their entries can be removed.

Refresh the snapshot only after reviewing the new report and its changed findings. The baseline records existing technical debt and does not mark those findings as fixed.

The PMD baseline records the six findings present on that same HEAD and blocks
new findings. CPD has no baseline because the clean scan found no duplicates.
Remove baseline entries after resolving findings.
