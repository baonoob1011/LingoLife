import { ESLint } from "eslint";
import { readFile } from "node:fs/promises";
import { relative, sep } from "node:path";

const baselinePath = new URL(
  "../ci/lint-warning-baseline.json",
  import.meta.url,
);
const baseline = JSON.parse(await readFile(baselinePath, "utf8"));
const eslint = new ESLint({ cache: false });
const results = await eslint.lintFiles(["src"]);

function warningKey(warning) {
  return JSON.stringify([warning.file, warning.ruleId, warning.message]);
}

const errors = [];
const warnings = [];
for (const result of results) {
  const file = relative(process.cwd(), result.filePath).split(sep).join("/");
  for (const message of result.messages) {
    const item = {
      file,
      ruleId: message.ruleId ?? "unknown-rule",
      message: message.message,
      line: message.line,
    };
    if (message.severity === 2) errors.push(item);
    else if (message.severity === 1) warnings.push(item);
  }
}

const baselineCounts = new Map();
for (const warning of baseline) {
  const key = warningKey(warning);
  baselineCounts.set(key, (baselineCounts.get(key) ?? 0) + 1);
}

const remainingBaseline = new Map(baselineCounts);
const newWarnings = [];
for (const warning of warnings) {
  const key = warningKey(warning);
  const remaining = remainingBaseline.get(key) ?? 0;
  if (remaining > 0) remainingBaseline.set(key, remaining - 1);
  else newWarnings.push(warning);
}

console.log(
  `ESLint reported ${errors.length} error(s) and ${warnings.length} warning(s).`,
);
for (const warning of warnings) {
  console.warn(
    `  known warning ${warning.file}:${warning.line} ${warning.ruleId}`,
  );
}

if (errors.length > 0 || newWarnings.length > 0) {
  for (const error of errors) {
    console.error(
      `  error ${error.file}:${error.line} ${error.ruleId}: ${error.message}`,
    );
  }
  for (const warning of newWarnings) {
    console.error(
      `  new warning ${warning.file}:${warning.line} ${warning.ruleId}: ${warning.message}`,
    );
  }
  process.exitCode = 1;
} else {
  const resolved = [...remainingBaseline.values()].reduce(
    (sum, count) => sum + count,
    0,
  );
  if (resolved > 0) {
    console.log(
      `${resolved} baseline warning(s) were resolved; remove them from ci/lint-warning-baseline.json.`,
    );
  } else {
    console.log(
      "All warnings match the reviewed baseline; new warnings and lint errors fail this check.",
    );
  }
}
