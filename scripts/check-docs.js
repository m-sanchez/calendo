const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const library = require("../dist/index.cjs");

const root = join(__dirname, "..");
const docs = join(root, "docs");
const page = readFileSync(join(docs, "index.html"), "utf8");
const examples = runInNewContext(
  `(${/const EXAMPLES = (\{[\s\S]*?\});/.exec(page)[1]})`
);
const browser = {};
runInNewContext(readFileSync(join(docs, "calendo.js"), "utf8"), browser);

const options = { now: "2026-12-07T11:00:00Z", timeZone: "Europe/Paris" };
const problems = [];
let count = 0;
for (const [kind, texts] of Object.entries(examples))
  for (const text of texts) {
    count += 1;
    const expected = JSON.stringify(library.read(text, options));
    const actual = JSON.stringify(browser.calendo.read(text, options));
    if (actual !== expected)
      problems.push(
        `"${text}": the bundle reads ${actual}, the library ${expected}`
      );
    else if (JSON.parse(actual).kind !== kind)
      problems.push(
        `"${text}" is listed under ${kind} but reads as ${JSON.parse(actual).kind}`
      );
  }
const chart = (folder) => readFileSync(join(root, folder, "benchmark.svg"));
if (!chart("docs").equals(chart("assets")))
  problems.push("docs/benchmark.svg is not the README chart");

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(
    "Rebuild the docs with npm run build:docs, or move the example."
  );
  process.exit(1);
}
console.log(
  `docs/ is current: the bundle reads all ${count} demo examples like the library, each under its listed kind, and the chart is the README's.`
);
