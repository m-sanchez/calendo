// Private copies of moment are bundled, so the host's copy is never changed.
const { execFileSync } = require("node:child_process");
const {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  copyFileSync
} = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { build } = require("esbuild");

const root = join(__dirname, "..");
const dist = join(root, "dist");
const wordListNotice = /^\/\*[\s\S]*?\*\//.exec(
  readFileSync(join(root, "src", "spelling.ts"), "utf8")
)[0];

/** The command loads the built library rather than a second copy of it. */
const libraryOutside = {
  name: "library-outside",
  setup(builder) {
    builder.onResolve({ filter: /^\.\/index$/ }, () => ({
      path: "./index.cjs",
      external: true
    }));
  }
};

const shared = {
  bundle: true,
  platform: "node",
  target: "node20",
  legalComments: "eof",
  logLevel: "warning",
  // moment's locale require cannot be bundled and never runs: calendo reads English.
  logOverride: { "unsupported-require-call": "silent" }
};

function declarations(extension) {
  const types = mkdtempSync(join(tmpdir(), "calendo-types-"));
  try {
    execFileSync(
      process.execPath,
      [
        join(root, "node_modules", "typescript", "bin", "tsc"),
        "-p",
        join(root, "tsconfig.build.json"),
        "--emitDeclarationOnly",
        "--outDir",
        types
      ],
      { stdio: "inherit" }
    );
    const written = new Set();
    const queue = ["index"];
    while (queue.length) {
      const name = queue.pop();
      if (written.has(name)) continue;
      written.add(name);
      const text = readFileSync(join(types, `${name}.d.ts`), "utf8");
      const outside = /(?:from\s+|import\()"(?!\.\/)([^"]+)"/.exec(text);
      if (outside)
        throw new Error(
          `${name}.d.ts imports ${outside[1]}, which is not in the package`
        );
      for (const [, local] of text.matchAll(
        /(?:from\s+|import\()"\.\/([^"]+)"/g
      ))
        queue.push(local);
      for (const [suffix, module] of extension)
        writeFileSync(
          join(dist, `${name}.d.${suffix}`),
          text.replace(
            /((?:from\s+|import\()")\.\/([^"]+)"/g,
            `$1./$2.${module}"`
          )
        );
    }
  } finally {
    rmSync(types, { recursive: true, force: true });
  }
}

async function main() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist);
  const banner = { js: wordListNotice.replace(/^\/\*/, "/*!") };
  await build({
    ...shared,
    entryPoints: [join(root, "src", "index.ts")],
    format: "cjs",
    outfile: join(dist, "index.cjs"),
    banner
  });
  await build({
    ...shared,
    entryPoints: [join(root, "src", "index.ts")],
    format: "esm",
    outfile: join(dist, "index.mjs"),
    banner
  });
  await build({
    ...shared,
    entryPoints: [join(root, "src", "cli.ts")],
    format: "cjs",
    outfile: join(dist, "cli.cjs"),
    plugins: [libraryOutside]
  });
  declarations([
    ["cts", "cjs"],
    ["mts", "mjs"]
  ]);
  copyFileSync(
    join(root, "schema", "reading.schema.json"),
    join(dist, "reading.schema.json")
  );
  const notices = ["moment", "moment-timezone"].map((name) => {
    const { version } = require(`${name}/package.json`);
    const licence = readFileSync(
      join(root, "node_modules", name, "LICENSE"),
      "utf8"
    ).trim();
    return `${name} ${version}, bundled in index.cjs and index.mjs\n\n${licence}\n`;
  });
  const words = wordListNotice
    .replace(/^\/\*\n?|\n?\s*\*\/$/g, "")
    .replace(/^ \* ?/gm, "");
  notices.push(
    `The English word list, bundled in index.cjs and index.mjs\n\n${words}\n`
  );
  writeFileSync(
    join(dist, "THIRD-PARTY-LICENSES.txt"),
    notices.join(`\n${"-".repeat(72)}\n\n`)
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
