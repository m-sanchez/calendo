// Usage: node scripts/check-performance.js [--slack 5] [--quick] [--from <built package>]
const { spawnSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const os = require("node:os");
const { join } = require("node:path");
const { gzipSync } = require("node:zlib");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(name);
  return at >= 0 ? Number(args[at + 1]) : fallback;
};
const slack = option("--slack", 1);
const quick = args.includes("--quick");
const from = args.indexOf("--from");
const library =
  from >= 0
    ? require("node:path").resolve(args[from + 1])
    : join(__dirname, "..");
const BUDGET = { load: 200, first: 250, long: 100 };
const RUNS = 5;
const OPTIONS = { now: "2026-12-07T11:00:00Z", timeZone: "Europe/Paris" };
const TAIL = " sales last month";

/** A stuck regular expression is killed from outside its process. */
function child(script, input, limitMs) {
  const result = spawnSync(process.execPath, ["--expose-gc", "-e", script], {
    input: JSON.stringify(input),
    encoding: "utf8",
    timeout: limitMs,
    killSignal: "SIGKILL",
    maxBuffer: 1 << 26
  });
  if (result.error || result.status !== 0)
    return {
      failed:
        result.error?.code === "ETIMEDOUT" || result.signal === "SIGKILL"
          ? `stopped after ${limitMs} ms`
          : (result.stderr || String(result.error)).trim().split("\n")[0]
    };
  return JSON.parse(result.stdout);
}

const PRELUDE = `
const { performance } = require("node:perf_hooks");
const input = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const started = performance.now();
const calendo = require(${JSON.stringify(library)});
const loaded = performance.now() - started;
const outcome = (text) => {
  const at = performance.now();
  let kind;
  try {
    const reading = calendo.read(text, input.options);
    kind = reading.kind === "question" ? "question " + reading.reason : reading.kind;
  } catch (error) {
    kind = "error " + (error.code || error.name);
  }
  return { ms: performance.now() - at, kind };
};
`;

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

let seed = 2026;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const identifier = (length) => {
  const marks =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let text = "";
  while (text.length < length)
    text += marks[Math.floor(random() * marks.length)];
  return text;
};
const PROSE =
  "The handset moved between three towers before the owner switched it off near the harbour, and the next day it came back on at the depot. ";
const repeat = (unit, length) =>
  unit.repeat(Math.ceil(length / unit.length)).slice(0, length);

const FAMILIES = {
  letters: (n) => repeat("a", n),
  digits: (n) => repeat("1", n),
  "spaced digits": (n) => repeat("1 ", n),
  identifier: (n) => identifier(n),
  "dashed identifiers": (n) => repeat(`${identifier(7)}-${identifier(5)}_`, n),
  words: (n) => repeat("calls ", n),
  "time words": (n) => `${repeat("last ", n - 7)} Friday`,
  "date-like runs": (n) => repeat("12/31/", n),
  "broken dates": (n) => repeat("2026-99-99 ", n),
  "clock-like runs": (n) => repeat("12:61:", n),
  "the day before": (n) => repeat("the day before ", n),
  dates: (n) => repeat("on 3 March and ", n),
  prose: (n) => repeat(PROSE, n),
  punctuation: (n) => repeat("!?.,;:-", n),
  whitespace: (n) => repeat(" \n\t ", n)
};

const problems = [];
const rows = [];
const report = (name, ms, budget, note = "") => {
  const over = ms > budget * slack;
  if (over)
    problems.push(`${name}: ${ms.toFixed(0)} ms, budget ${budget * slack} ms`);
  rows.push(
    `${over ? "SLOW" : "ok  "}  ${name.padEnd(36)} ${ms.toFixed(1).padStart(8)} ms  ${note}`
  );
};

const loads = [];
const firsts = [];
for (let run = 0; run < RUNS; run++) {
  const found = child(
    `${PRELUDE}
const first = outcome("orders last month");
process.stdout.write(JSON.stringify({ loaded, first: first.ms }));`,
    { options: OPTIONS },
    60_000
  );
  if (found.failed) problems.push(`first read: ${found.failed}`);
  else {
    loads.push(found.loaded);
    firsts.push(found.first);
  }
}
if (loads.length) {
  report("module load (median of 5)", median(loads), BUDGET.load);
  report("first read (median of 5)", median(firsts), BUDGET.first);
}

const probe = child(
  `${PRELUDE}
process.stdout.write(JSON.stringify({ limit: calendo.DEFAULT_MAX_LENGTH ?? 4000 }));`,
  {},
  60_000
);
if (probe.failed) {
  console.error(`The library at ${library} did not load: ${probe.failed}`);
  process.exit(1);
}
const { limit } = probe;
const lengths = quick
  ? [limit]
  : [250, 500, 1000, Math.round(limit / 2), limit];

let longest;
for (const [family, make] of Object.entries(FAMILIES))
  for (const length of lengths) {
    const text = make(length - TAIL.length) + TAIL;
    // Same kind, another length: the process is warm but has not read this text.
    const before = make(Math.floor(length * 0.9) - TAIL.length) + TAIL;
    const found = child(
      `${PRELUDE}
outcome("orders last month");
outcome(input.before);
const warm = outcome(input.text);
process.stdout.write(JSON.stringify(warm));`,
      { options: OPTIONS, text, before },
      Math.max(20_000, BUDGET.long * slack * 20)
    );
    const name = `${family}, ${text.length} chars`;
    if (found.failed) {
      problems.push(`${name}: ${found.failed}`);
      rows.push(`FAIL  ${name.padEnd(36)} ${found.failed}`);
    } else {
      report(name, found.ms, BUDGET.long, found.kind);
      if (length === limit && found.ms > (longest?.ms ?? -1))
        longest = { family, ms: found.ms };
    }
  }

// Real requests: the first 1,000 sentences of the fresh test set.
const sentences = readFileSync(
  join(__dirname, "..", "benchmarks", "fresh-2026-12", "sentences.jsonl"),
  "utf8"
)
  .trim()
  .split("\n")
  .slice(0, 1000)
  .map((line) => JSON.parse(line).q);
const reads = child(
  `${PRELUDE}
global.gc();
const loadedHeap = process.memoryUsage().heapUsed;
for (const text of input.sentences) outcome(text);
global.gc();
const readHeap = process.memoryUsage().heapUsed;
const times = input.sentences.map((text) => outcome(text).ms);
process.stdout.write(JSON.stringify({ loadedHeap, readHeap, times }));`,
  { options: OPTIONS, sentences },
  300_000
);
if (reads.failed) problems.push(`1,000 reads: ${reads.failed}`);
const bundle = readFileSync(join(__dirname, "..", "docs", "calendo.js"));

const over = child(
  `${PRELUDE}
process.stdout.write(JSON.stringify(outcome("a".repeat(${limit}) + " sales last month")));`,
  { options: OPTIONS },
  60_000
);
if (over.kind !== "error input-too-long")
  problems.push(
    `a text over the limit gave ${over.kind ?? over.failed}, not the input-too-long error`
  );

console.log(rows.join("\n"));

const ms = (value) => `${value < 10 ? value.toFixed(1) : value.toFixed(0)} ms`;
const mb = (bytes) => `${(bytes / 2 ** 20).toFixed(1)} MB`;
const kb = (bytes) => `${Math.round(bytes / 1024).toLocaleString("en")} KB`;
const summary = [
  `\nSummary on ${os.cpus()[0]?.model.trim()}, ${os.cpus().length} threads, ${Math.round(os.totalmem() / 2 ** 30)} GB, ${os.type()} ${os.release()}, Node ${process.version}:`
];
if (loads.length)
  summary.push(
    `  module load             ${ms(median(loads))} (median of ${loads.length})`,
    `  first read              ${ms(median(firsts))} (median of ${firsts.length})`
  );
if (!reads.failed) {
  const sorted = [...reads.times].sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
  summary.push(
    `  warm read               median ${ms(median(sorted))}, p95 ${ms(p95)} (${sorted.length.toLocaleString("en")} sentences of the fresh test set, read a second time)`,
    `  heap used               ${mb(reads.loadedHeap)} after loading, ${mb(reads.readHeap)} after ${sorted.length.toLocaleString("en")} reads`
  );
}
if (longest)
  summary.push(
    `  slowest input family    ${longest.family}, ${limit.toLocaleString("en")} characters: ${ms(longest.ms)}`
  );
summary.push(
  `  browser bundle          docs/calendo.js: ${kb(bundle.length)}, ${kb(gzipSync(bundle).length)} gzipped`
);
console.log(summary.join("\n"));
if (problems.length) {
  console.error(`\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(
  `\nEvery measure is within its budget${slack === 1 ? "" : ` times ${slack}`}: load ${BUDGET.load} ms, first read ${BUDGET.first} ms, any input up to ${limit} characters ${BUDGET.long} ms warm.`
);
