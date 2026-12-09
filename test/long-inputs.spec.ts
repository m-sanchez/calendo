import { describe, expect, it } from "@jest/globals";
import { CalendoError, DEFAULT_MAX_LENGTH, read } from "../src";

/** Monday 7 December 2026, 12:00 in Paris. */
const OPTIONS = { now: "2026-12-07T11:00:00Z", timeZone: "Europe/Paris" };
const TAIL = " sales last month";
const LAST_MONTH = {
  kind: "period",
  start: "2026-10-31T23:00:00.000Z",
  end: "2026-11-30T23:00:00.000Z"
};

const repeat = (unit: string, length: number): string =>
  unit.repeat(Math.ceil(length / unit.length)).slice(0, length);

/** The reading in short, or the code of the CalendoError that stopped it. */
function outcome(text: string): object | string {
  try {
    const reading = read(text, OPTIONS);
    if (reading.kind === "period")
      return { kind: reading.kind, start: reading.start, end: reading.end };
    if (reading.kind === "question")
      return { kind: reading.kind, reason: reading.reason };
    return { kind: reading.kind };
  } catch (error) {
    if (error instanceof CalendoError) return error.code;
    throw error;
  }
}

const filled = (make: (length: number) => string, length: number): string =>
  make(length - TAIL.length) + TAIL;

const FILLERS: Record<string, (length: number) => string> = {
  letters: (n) => repeat("a", n),
  digits: (n) => repeat("1", n),
  "spaced digits": (n) => repeat("1 ", n),
  words: (n) => repeat("calls ", n),
  "an identifier": (n) => repeat("Zx7Qk2Rv9Lp4", n),
  "dashed identifiers": (n) => repeat("Kq7Zt3x-Vb2Np_", n),
  "date-like runs": (n) => repeat("12/31/", n),
  "clock-like runs": (n) => repeat("12:61:", n),
  punctuation: (n) => repeat("!?.,;:-", n),
  blanks: (n) => repeat(" \n\t ", n)
};

describe("Filler up to the length limit leaves the date after it read", () =>
  it.each(Object.keys(FILLERS))("%s", (name) => {
    const make = FILLERS[name];
    expect(outcome(filled(make, 1_000))).toEqual(LAST_MONTH);
    expect(outcome(filled(make, DEFAULT_MAX_LENGTH))).toEqual(LAST_MONTH);
  }));

const ASKING: Record<string, (length: number) => string> = {
  "time words": (n) => `${repeat("last ", n - 7)} Friday`,
  prose: (n) =>
    repeat(
      "The handset moved between three towers before the owner switched it off near the harbour, and the next day it came back on at the depot. ",
      n
    )
};

describe("A long text reads as the same text at 1,000 characters", () =>
  it.each(Object.keys(ASKING))("%s", (name) => {
    const short = outcome(filled(ASKING[name], 1_000));
    expect(typeof short).toBe("object");
    expect(outcome(filled(ASKING[name], DEFAULT_MAX_LENGTH))).toEqual(short);
  }));

const datesText = (count: number): string =>
  Array.from({ length: count }, (_, i) => `on ${1 + (i % 28)} March`).join(
    " and "
  ) + TAIL;

describe("A text past what one reading can cover stops with a CalendoError", () => {
  it.each([
    ["a hundred dates", datesText(100)],
    [
      "the day before, two hundred times",
      `${repeat("the day before ", 3_000)}${TAIL}`
    ],
    ["two hundred broken dates", `${repeat("2026-99-99 ", 2_200)}${TAIL}`]
  ])("%s", (_name, text) => {
    let thrown: unknown;
    try {
      read(text, OPTIONS);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(CalendoError);
    expect(thrown).toBeInstanceOf(RangeError);
    expect(thrown).toMatchObject({
      name: "CalendoError",
      code: "complexity-limit"
    });
    expect((thrown as Error).message).toMatch(/read a shorter part/);
  });

  it("while a few dates read as usual", () => {
    expect(outcome(datesText(10))).toEqual({
      kind: "question",
      reason: "several-dates"
    });
    expect(outcome("the day before the day before yesterday")).toMatchObject({
      kind: "period"
    });
  });
});

describe("A long run of blanks reads the same at any length, and the words keep it as typed", () =>
  it.each([" ", "\t", "\n", " \n\t", "\u00a0 "])("%j", (blank) => {
    const readings = [65, 100, 1_000, 5_000].map((length) => {
      const run = repeat(blank, length);
      const reading = read(`calls on 3 May${run}2026 please`, OPTIONS);
      expect(reading.kind === "period" && reading.text).toBe(
        `on 3 May${run}2026`
      );
      return reading.kind === "period" && [reading.start, reading.end];
    });
    expect(new Set(readings.map((found) => JSON.stringify(found))).size).toBe(
      1
    );
    expect(readings[0]).toEqual([
      "2026-05-02T22:00:00.000Z",
      "2026-05-03T22:00:00.000Z"
    ]);
  }));
