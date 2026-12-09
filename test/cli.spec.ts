import { describe, expect, it } from "@jest/globals";
import { main } from "../src/cli";

function run(...args: string[]): { code: number; out: string; err: string } {
  const out: string[] = [];
  const err: string[] = [];
  const code = main(
    args,
    { out: (line) => out.push(line), err: (line) => err.push(line) },
    "9.9.9",
    "Europe/Paris"
  );
  return { code, out: out.join("\n"), err: err.join("\n") };
}

const NOW = ["--now", "2026-12-07T11:00:00Z"];

describe("the calendo command", () => {
  it("prints a period in plain lines", () => {
    const { code, out } = run("orders last month", ...NOW);
    expect(code).toBe(0);
    expect(out.split("\n")).toEqual([
      "period     1 Nov 2026 to 30 Nov 2026",
      "local      2026-11-01T00:00:00+01:00 to 2026-12-01T00:00:00+01:00, Europe/Paris, end not included",
      "utc        2026-10-31T23:00:00.000Z to 2026-11-30T23:00:00.000Z",
      "precision  month",
      "words      last month",
      expect.stringMatching(/^rule {7}\S/)
    ]);
  });

  it("prints a question with its options", () => {
    const { code, out } = run("the invoice from 03/04/2026", ...NOW);
    expect(code).toBe(0);
    expect(out).toContain("question   ");
    expect(out).toContain("reason     numeric-order");
    expect(out).toContain(
      "option     3 April 2026: 2026-04-03T00:00:00+02:00 to 2026-04-04T00:00:00+02:00"
    );
  });

  it("prints no date", () => {
    expect(run("upgrade to version 4.2.1", ...NOW)).toEqual({
      code: 0,
      out: "no date",
      err: ""
    });
  });

  it("joins the words of an unquoted text", () => {
    expect(run("orders", "last", "month", ...NOW).out).toContain(
      "period     1 Nov 2026 to 30 Nov 2026"
    );
  });

  it("takes a zone, a country and inline values", () => {
    expect(
      run("yesterday", "--zone=UTC", "--now=2026-12-07T11:00:00Z").out
    ).toContain(
      "utc        2026-12-06T00:00:00.000Z to 2026-12-07T00:00:00.000Z"
    );
    expect(run("Thanksgiving", ...NOW, "--country", "CA").out).toContain(
      "period     12 Oct 2026"
    );
    expect(run("Thanksgiving", ...NOW).out).toContain("reason     country");
  });

  it("prints JSON", () => {
    const { code, out } = run("yesterday", ...NOW, "--json");
    expect(code).toBe(0);
    expect(JSON.parse(out)).toMatchObject({
      kind: "period",
      start: "2026-12-05T23:00:00.000Z",
      precision: "day"
    });
  });

  it("prints help and the version", () => {
    expect(run("--help").out).toContain("Usage: calendo [options] <text>");
    expect(run("--version")).toEqual({ code: 0, out: "9.9.9", err: "" });
  });

  it.each([
    [["yesterday", "--zone", "Mars/Olympus"], "Unknown time zone"],
    [
      ["yesterday", "--now", "soon"],
      "is not an ISO 8601 date and time with an offset"
    ],
    [["yesterday", "--country", "USA"], "country must be"],
    [["yesterday", "--zone"], "--zone needs a value"],
    [["yesterday", "--colour"], "Unknown option --colour"],
    [[], "Give the text to read"]
  ])("exits with 1 for %j", (args, message) => {
    const { code, out, err } = run(...args);
    expect(code).toBe(1);
    expect(out).toBe("");
    expect(err).toContain(message);
  });
});
