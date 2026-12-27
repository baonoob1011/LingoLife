# Frontend quality baselines

The circular-import baseline records four dependency cycles that were present in the committed dev snapshot before these CI changes. CI still scans every source file and fails when it finds a new cycle. Resolved entries should be removed from the baseline.

The React Hooks lint baseline is six warnings in the committed frontend, listed
in `lint-warning-baseline.json`. CI reports those known warnings and fails on
new warnings or any lint error. Remove resolved entries after the warning is
fixed. Prettier checks the full source tree, scripts and ESLint config without
a baseline.
