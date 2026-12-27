import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const sourceRoot = "src";
const sourceExtensions = new Set([".js", ".jsx", ".ts", ".tsx"]);
const absoluteUrlPattern = /https?:\/\/[^\s"'\x60<>),;]+/gi;
const localHostPattern =
  /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i;
const apiHostPattern = /^https?:\/\/(?:api|backend)(?:[.-]|\/)/i;
const apiPathPattern = /\/api(?:\/|\?|$)/i;
const apiSettingPattern = /\b(?:api|baseUrl|baseURL|endpoint)\b/i;
const violations = [];

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectSourceFiles(path)));
    } else if (sourceExtensions.has(path.slice(path.lastIndexOf(".")))) {
      files.push(path);
    }
  }

  return files;
}

for (const file of await collectSourceFiles(sourceRoot)) {
  const content = await readFile(file, "utf8");
  const lines = content.split(/\r?\n/);

  for (const [index, line] of lines.entries()) {
    for (const match of line.matchAll(absoluteUrlPattern)) {
      const url = match[0];
      if (
        localHostPattern.test(url) ||
        apiHostPattern.test(url) ||
        apiPathPattern.test(url) ||
        apiSettingPattern.test(line)
      ) {
        violations.push(`${relative(".", file)}:${index + 1}`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error("Hard-coded API URLs must come from VITE_API_BASE_URL:");
  for (const violation of violations) console.error(violation);
  process.exitCode = 1;
} else {
  console.log("No hard-coded API URLs found.");
}
