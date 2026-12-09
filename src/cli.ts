#!/usr/bin/env node
/// <reference types="node" />
import { read, type Reading } from "./index";

const USAGE = `Usage: calendo [options] <text>

Reads the dates in English text: a period, a question, or no date.

Options:
  --now <ISO>       the clock to read against, with Z or an offset (default: now)
  --zone <IANA>     the time zone, for example Europe/Paris (default: the system zone)
  --country <XX>    a two-letter country code, for names that differ by country
  --json            print the reading as JSON
  --help            print this help
  --version         print the version

Example:
  calendo "orders last month" --zone Europe/Paris`;

export interface Output {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
}

interface Options {
  readonly text: string;
  readonly now?: string;
  readonly zone?: string;
  readonly country?: string;
  readonly json: boolean;
}

const VALUED = new Set(["--now", "--zone", "--country"]);

function optionsOf(args: readonly string[]): Options | string {
  const words: string[] = [];
  const values: Record<string, string> = {};
  let json = false;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--json") json = true;
    else if (VALUED.has(arg.split("=")[0])) {
      const [name, inline] = arg.split(/=(.*)/s);
      const value = inline ?? args[++index];
      if (value === undefined || value === "") return `${name} needs a value`;
      values[name] = value;
    } else if (arg.startsWith("--")) return `Unknown option ${arg}`;
    else words.push(arg);
  }
  const text = words.join(" ").trim();
  if (!text) return "Give the text to read, in quotes";
  return {
    text,
    json,
    ...(values["--now"] ? { now: values["--now"] } : {}),
    ...(values["--zone"] ? { zone: values["--zone"] } : {}),
    ...(values["--country"] ? { country: values["--country"] } : {})
  };
}

const local = (start: string, end: string): string =>
  start === end ? start : `${start} to ${end}`;

function lines(reading: Reading): string[] {
  if (reading.kind === "none") return ["no date"];
  if (reading.kind === "period")
    return [
      `period     ${reading.label}`,
      `local      ${local(reading.local.start, reading.local.end)}, ${reading.local.timeZone}, end not included`,
      `utc        ${reading.start} to ${reading.end}`,
      `precision  ${reading.precision}`,
      `words      ${reading.text}`,
      `rule       ${reading.rule}`
    ];
  return [
    `question   ${reading.text}`,
    `reason     ${reading.reason}`,
    `words      ${reading.words}`,
    ...reading.options.map(
      (option) =>
        `option     ${option.label}: ${local(option.local.start, option.local.end)}`
    ),
    ...(reading.suggestion
      ? [
          `suggested  ${reading.suggestion.label}: ${local(reading.suggestion.local.start ?? "", reading.suggestion.local.end ?? "")}`
        ]
      : [])
  ];
}

/** Runs the command and returns its exit code: 1 for bad options only. */
export function main(
  args: readonly string[],
  io: Output,
  version: string,
  systemZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone
): number {
  if (args.includes("--help")) {
    io.out(USAGE);
    return 0;
  }
  if (args.includes("--version")) {
    io.out(version);
    return 0;
  }
  const options = optionsOf(args);
  if (typeof options === "string") {
    io.err(`${options}.\n\n${USAGE}`);
    return 1;
  }
  let reading: Reading;
  try {
    reading = read(options.text, {
      now: options.now ?? new Date(),
      timeZone: options.zone ?? systemZone,
      ...(options.country ? { conventions: { country: options.country } } : {})
    });
  } catch (error) {
    io.err(`${(error as Error).message}.`);
    return 1;
  }
  if (options.json) io.out(JSON.stringify(reading, null, 2));
  else for (const line of lines(reading)) io.out(line);
  return 0;
}

if (require.main === module) {
  const { version } = require("../package.json") as { version: string };
  process.exitCode = main(
    process.argv.slice(2),
    {
      out: (line) => process.stdout.write(`${line}\n`),
      err: (line) => process.stderr.write(`${line}\n`)
    },
    version
  );
}
