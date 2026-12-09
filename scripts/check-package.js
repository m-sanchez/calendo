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

const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
run(process.execPath, [tsc, "-p", "tsconfig.build.json"], root);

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
  if (install)
    run(npm, ["install", "--no-audit", "--no-fund", tarball], project);
  else {
    run("tar", ["-xzf", packed.filename], work);
    renameSync(join(work, "package"), join(project, "node_modules", "calendo"));
    for (const dependency of ["moment-timezone", "moment"])
      cpSync(
        join(root, "node_modules", dependency),
        join(project, "node_modules", dependency),
        { recursive: true, dereference: true }
      );
  }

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

  writeFileSync(
    join(project, "check.ts"),
    [
      'import { read, type NamedDay, type Reading } from "calendo";',
      `const reading: Reading = read("Thanksgiving", { now: new Date(), timeZone: "UTC", conventions: { country: "US" } });`,
      'const day: NamedDay = { names: ["Founders\' Day"], month: 3, weekday: "friday", nth: 1 };',
      "export const shown = [reading.kind, day.names[0]];",
      ""
    ].join("\n")
  );
  for (const [resolution, module] of [
    ["node16", "node16"],
    ["bundler", "esnext"]
  ])
    check(`types with moduleResolution ${resolution}`, () => {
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
        "check.ts"
      ]);
      return "";
    });

  check("calendo command", () => {
    const manifest = JSON.parse(
      readFileSync(
        join(project, "node_modules", "calendo", "package.json"),
        "utf8"
      )
    );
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
  `The packed package installs and works: require, import, types and the calendo command${install ? ", installed with npm" : ""}.`
);
