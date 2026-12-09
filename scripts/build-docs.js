const { copyFileSync, readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");
const { gzipSync } = require("node:zlib");
const { build } = require("esbuild");

const root = join(__dirname, "..");
const { version } = require("../package.json");
const outfile = join(root, "docs", "calendo.js");

// GitHub Pages serves docs/ only, so the page shows a copy of the README chart.
copyFileSync(
  join(root, "assets", "benchmark.svg"),
  join(root, "docs", "benchmark.svg")
);

// Minifying drops ordinary comments, so the word-list notice goes in the banner.
const wordListNotice = /^\/\*[\s\S]*?\*\//.exec(
  readFileSync(join(root, "src", "spelling.ts"), "utf8")
)[0];

build({
  entryPoints: [join(root, "src", "index.ts")],
  outfile,
  bundle: true,
  format: "iife",
  globalName: "calendo",
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "eof",
  banner: {
    js: [
      `/*! calendo ${version} | MIT | https://github.com/m-sanchez/calendo */`,
      wordListNotice.replace(/^\/\*/, "/*!")
    ].join("\n")
  },
  footer: { js: `calendo.version = ${JSON.stringify(version)};` },
  logLevel: "warning"
}).then(() => {
  const bytes = statSync(outfile).size;
  const gzipped = gzipSync(readFileSync(outfile)).length;
  const kb = (size) => `${Math.round(size / 1024)} KB`;
  console.log(`docs/calendo.js: ${kb(bytes)}, ${kb(gzipped)} gzipped`);
});
