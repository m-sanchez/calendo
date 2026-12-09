const { execFileSync } = require("node:child_process");
const {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

// In CI the tarball is installed for real; locally nothing leaves the machine.
const install = process.env.CI === "true";
const root = join(__dirname, "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const run = (command, args, cwd) =>
  execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    shell: process.platform === "win32" && command === npm
  });

run(process.execPath, [join(root, "scripts", "build.js")], root);

const work = mkdtempSync(join(tmpdir(), "calendo-package-"));
const problems = [];
const check = (name, test) => {
  try {
    const failure = test();
    if (failure) problems.push(`${name}: ${failure}`);
    else console.log(`ok  ${name}`);
  } catch (error) {
    problems.push(`${name}: ${String(error.stderr || error.message).trim()}`);
  }
};

try {
  const packed = JSON.parse(
    run(
      npm,
      ["pack", "--ignore-scripts", "--json", "--pack-destination", work],
      root
    )
  )[0];
  const tarball = join(work, packed.filename);
  const project = join(work, "project");
  mkdirSync(join(project, "node_modules"), { recursive: true });
  writeFileSync(
    join(project, "package.json"),
    JSON.stringify({ name: "calendo-check", private: true })
  );
  // The project's own moment-timezone, which calendo must leave alone.
  const consumer = ["moment-timezone", "moment"];
  if (install)
    run(
      npm,
      ["install", "--no-audit", "--no-fund", tarball, "moment-timezone@0.5.46"],
      project
    );
  else {
    run("tar", ["-xzf", packed.filename], work);
    renameSync(join(work, "package"), join(project, "node_modules", "calendo"));
    for (const dependency of consumer)
      cpSync(
        join(root, "node_modules", dependency),
        join(project, "node_modules", dependency),
        { recursive: true, dereference: true }
      );
  }

  const manifest = JSON.parse(
    readFileSync(
      join(project, "node_modules", "calendo", "package.json"),
      "utf8"
    )
  );
  check("no runtime dependencies", () =>
    Object.keys(manifest.dependencies ?? {}).length
      ? `it depends on ${Object.keys(manifest.dependencies).join(", ")}`
      : ""
  );

  const options = '{ now: "2026-12-07T11:00:00Z", timeZone: "Europe/Paris" }';
  const expected = "1 Nov 2026 to 30 Nov 2026";
  const node = (args) => run(process.execPath, args, project).trim();

  check("require", () => {
    const label = node([
      "-e",
      `console.log(require("calendo").read("orders last month", ${options}).label)`
    ]);
    return label === expected ? "" : `read gave ${label}`;
  });

  check("import", () => {
    writeFileSync(
      join(project, "check.mjs"),
      `import { read } from "calendo";\nconsole.log(read("orders last month", ${options}).label);\n`
    );
    const label = node(["check.mjs"]);
    return label === expected ? "" : `read gave ${label}`;
  });

  check("an error class from require and from import", () => {
    writeFileSync(
      join(project, "error.mjs"),
      [
        'import { CalendoError, read } from "calendo";',
        "try {",
        '  read("x".repeat(20), { now: 0, timeZone: "UTC", maxLength: 10 });',
        "} catch (error) {",
        "  console.log(error instanceof CalendoError && error instanceof RangeError ? error.code : String(error));",
        "}",
        ""
      ].join("\n")
    );
    const imported = node(["error.mjs"]);
    const required = node([
      "-e",
      'const { CalendoError, read } = require("calendo"); try { read("x".repeat(20), { now: 0, timeZone: "UTC", maxLength: 10 }); } catch (error) { console.log(error instanceof CalendoError ? error.code : String(error)); }'
    ]);
    return imported === "input-too-long" && required === "input-too-long"
      ? ""
      : `import gave ${imported}, require gave ${required}`;
  });

  check("the JSON Schema at calendo/schema", () => {
    const title = node([
      "-e",
      'const schema = require("calendo/schema"); console.log(schema.$schema && schema.title)'
    ]);
    return title ? "" : "it has no $schema or title";
  });

  check(
    "the host's moment-timezone is left alone, in either load order",
    () => {
      const state = `({
      version: moment.version,
      data: moment.tz.dataVersion,
      zones: moment.tz.names().length,
      locale: moment.locale(),
      madrid: moment.tz("2026-03-29T01:30:00Z", "Europe/Madrid").format(),
      kolkata: moment.tz("2026-03-29T01:30:00Z", "Asia/Kolkata").format()
    })`;
      const readZones =
        'for (const timeZone of ["Europe/Madrid", "Asia/Kolkata", "America/New_York"]) calendo.read("orders last month", { now: "2026-12-07T11:00:00Z", timeZone });';
      const hostFirst = node([
        "-e",
        [
          'const moment = require("moment-timezone");',
          'const madrid = moment.tz.zone("Europe/Madrid");',
          `const before = JSON.stringify(${state});`,
          "const called = [];",
          'for (const [owner, names] of [[moment.tz, ["add", "link", "load", "setDefault"]], [moment, ["locale", "defineLocale", "updateLocale"]]])',
          "  for (const name of names) {",
          "    const original = owner[name];",
          "    owner[name] = function (...args) { called.push(name); return original.apply(this, args); };",
          "  }",
          'const calendo = require("calendo");',
          readZones,
          `console.log(called.length ? "it called " + called.join(", ") : moment.tz.zone("Europe/Madrid") !== madrid ? "a zone was replaced" : before === JSON.stringify(${state}) ? "same" : "changed");`
        ].join("\n")
      ]);
      const calendoFirst = node([
        "-e",
        [
          'const calendo = require("calendo");',
          readZones,
          "const ownCopy = Object.keys(require.cache).some((file) => /[\\\\/]moment(?:-timezone)?[\\\\/]/.test(file));",
          'const moment = require("moment-timezone");',
          `const before = JSON.stringify(${state});`,
          readZones,
          `console.log(ownCopy ? "calendo loaded the host's moment" : before === JSON.stringify(${state}) ? "same" : "changed");`
        ].join("\n")
      ]);
      return hostFirst === "same" && calendoFirst === "same"
        ? ""
        : `host first: ${hostFirst}; calendo first: ${calendoFirst}`;
    }
  );

  const typed = [
    'import { read, type NamedDay, type Reading } from "calendo";',
    `const reading: Reading = read("Thanksgiving", { now: new Date(), timeZone: "UTC", conventions: { country: "US" } });`,
    'const day: NamedDay = { names: ["Founders\' Day"], month: 3, weekday: "friday", nth: 1 };',
    "export const shown = [reading.kind, day.names[0]];",
    ""
  ].join("\n");
  writeFileSync(join(project, "check.ts"), typed);
  writeFileSync(join(project, "check.mts"), typed);
  const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
  for (const [resolution, module, files] of [
    ["node16", "node16", ["check.ts", "check.mts"]],
    ["nodenext", "nodenext", ["check.ts", "check.mts"]],
    ["bundler", "esnext", ["check.ts"]]
  ])
    for (const file of files)
      check(`types of ${file} with moduleResolution ${resolution}`, () => {
        node([
          tsc,
          "--noEmit",
          "--strict",
          "--module",
          module,
          "--moduleResolution",
          resolution,
          "--target",
          "es2022",
          file
        ]);
        return "";
      });

  check("calendo command", () => {
    const bin = join(project, "node_modules", "calendo", manifest.bin.calendo);
    if (!readFileSync(bin, "utf8").startsWith("#!/usr/bin/env node"))
      return `${manifest.bin.calendo} has no #! line`;
    const printed = node([
      bin,
      "orders last month",
      "--now",
      "2026-12-07T11:00:00Z",
      "--zone",
      "Europe/Paris"
    ]);
    if (!printed.includes(`period     ${expected}`))
      return `it printed ${printed}`;
    const version = node([bin, "--version"]);
    return version === manifest.version ? "" : `--version printed ${version}`;
  });

  if (install && process.platform !== "win32")
    check("calendo command through npm's link", () => {
      const printed = run(
        join(project, "node_modules", ".bin", "calendo"),
        ["no dates here"],
        project
      ).trim();
      return printed === "no date" ? "" : `it printed ${printed}`;
    });
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `The packed package installs and works: require, import, the schema, types under node16, nodenext and bundler, the calendo command and a host's own moment-timezone${install ? ", installed with npm" : ""}.`
);
