"use strict";
// Usage: node run.cjs [path to calendo]   (default: the installed calendo package)
const fs = require("fs");
const path = require("path");

const { read } = require(process.argv[2] || "calendo");
const here = __dirname;
const rows = fs
  .readFileSync(path.join(here, "sentences.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const options = { now: "2026-12-07T12:00:00+01:00", timeZone: "Europe/Paris" };
const minute = (iso) => iso.slice(0, 16);

const tally = {};
const results = rows.map((row) => {
  let got;
  try {
    const reading = read(row.q, options);
    if (reading.kind === "period")
      got = {
        kind: "period",
        start: minute(reading.local.start),
        end: minute(reading.local.end)
      };
    else if (reading.kind === "question")
      got = { kind: "question", reason: reading.reason };
    else got = { kind: "none" };
  } catch (error) {
    got = { kind: "error", code: error.code || error.name };
  }
  let verdict;
  if (got.kind === "error") verdict = "ERROR";
  else if (row.expect === "period")
    verdict =
      got.kind === "period"
        ? got.start === row.start && got.end === row.end
          ? "RIGHT"
          : "WRONG"
        : got.kind === "question"
          ? "NEEDLESS-QUESTION"
          : "SILENT";
  else if (row.expect === "question")
    verdict =
      got.kind === "question"
        ? "RIGHT"
        : got.kind === "period"
          ? "GUESSED"
          : "SILENT";
  else
    verdict =
      got.kind === "none"
        ? "RIGHT"
        : got.kind === "period"
          ? "FALSE-DATE"
          : "NEEDLESS-QUESTION";
  tally[verdict] = (tally[verdict] || 0) + 1;
  return { id: row.id, verdict, expect: row.expect, got };
});

const share = (count) =>
  `${count} (${((count * 100) / rows.length).toFixed(1)}%)`;
const count = (...names) =>
  names.reduce((sum, name) => sum + (tally[name] || 0), 0);
console.log(`right             ${share(count("RIGHT"))}`);
console.log(
  `wrong date        ${share(count("WRONG", "GUESSED", "FALSE-DATE"))}`
);
console.log(`needless question ${share(count("NEEDLESS-QUESTION"))}`);
console.log(`silent            ${share(count("SILENT"))}`);
console.log(`errors            ${share(count("ERROR"))}`);
if (process.argv.includes("--write"))
  fs.writeFileSync(
    path.join(here, "results.jsonl"),
    results.map((result) => JSON.stringify(result)).join("\n") + "\n"
  );
