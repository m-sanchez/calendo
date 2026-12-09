import { describe, expect, it, jest } from "@jest/globals";
import { read } from "../src";

const NOW = "2026-12-07T11:00:00Z";
const context = { start: "2026-11-30T23:00:00Z", end: "2026-12-07T23:00:00Z" };

const SENTENCES = [
  "calls yesterday and today",
  "midnight at the start of today",
  "the two weeks ending yesterday",
  "half an hour before 8am today",
  "texts since half past eight this morning",
  "the 2 hours immediately following 8pm yesterday"
];
const ZONES = ["Pacific/Kiritimati", "Pacific/Pago_Pago", "Europe/Paris"];

/** Each sentence read in each zone by a copy of calendo that has read nothing else. */
function freshReadings(): string[] {
  let found: string[] = [];
  jest.isolateModules(() => {
    const { read: fresh } = require("../src") as typeof import("../src");
    found = ZONES.flatMap((timeZone) =>
      SENTENCES.map((text) =>
        JSON.stringify(fresh(text, { now: NOW, timeZone, context }))
      )
    );
  });
  return found;
}

describe("A reading does not depend on the readings before it", () => {
  it("after reads in another zone that name a zone, which reads the text again in a far zone", () => {
    for (const timeZone of ["Europe/Paris", "Asia/Dubai", "America/New_York"])
      for (const text of SENTENCES)
        for (const zone of ["UTC", "GMT", "at 10:00 UTC"])
          read(`${text} ${zone}`, { now: NOW, timeZone, context });
    const now = ZONES.flatMap((timeZone) =>
      SENTENCES.map((text) =>
        JSON.stringify(read(text, { now: NOW, timeZone, context }))
      )
    );
    expect(now).toEqual(freshReadings());
  });
});
