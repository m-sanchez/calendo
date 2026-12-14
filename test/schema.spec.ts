import { describe, expect, it } from "@jest/globals";
import Ajv from "ajv";
import schema from "../schema/reading.schema.json";
import { read, type ConventionsInput } from "../src";

const validate = new Ajv({ allErrors: true, format: "full" }).compile(schema);

/** Monday 7 December 2026, 12:00:30.250 in Paris, so rolling periods carry milliseconds. */
const NOW = "2026-12-07T11:00:30.250Z";
const ZONES = ["Europe/Paris", "Asia/Kolkata", "America/New_York"];
const TEXTS = [
  "sales last month",
  "orders from 1 to 5 May 2026",
  "errors in the past 90 minutes",
  "tickets from noon yesterday to now",
  "logins between 2 and 4pm UTC yesterday",
  "calls on Eid al-Fitr 2026",
  "texts during Yom Kippur 2026",
  "since Good Friday",
  "calls during Ramadan 2025",
  "the invoice from 03/04/2026",
  "the meeting at 5",
  "orders from early March",
  "errors yesterday morning",
  "sales until 2019",
  "sales since Thanksgiving",
  "orders on Eid",
  "calls on 31 April 2025",
  "calls this month except Sunday",
  "calls on 3 May and on 9 May",
  "upgrade to version 4.2.1",
  "the top 10 customers",
  "2026-03-01T10:00:00.250Z through 2026-03-01T10:00:00.750Z",
  "orders 2025 by region",
  "calls at 4:2X pm",
  "calls every Friday"
];
const SETTINGS: readonly (ConventionsInput | undefined)[] = [
  undefined,
  { religiousHolidays: "ask" },
  { fractionalSeconds: "ask" },
  { country: "CA", weekStart: "sunday" }
];

describe("Every reading fits the JSON Schema", () =>
  it.each(
    ZONES.flatMap((timeZone) =>
      TEXTS.flatMap((text) =>
        SETTINGS.map((conventions) => [text, timeZone, conventions] as const)
      )
    )
  )("%s in %s with %j", (text, timeZone, conventions) => {
    const reading = read(text, {
      now: NOW,
      timeZone,
      ...(conventions ? { conventions } : {})
    });
    const fits = validate(reading);
    expect([fits, validate.errors ?? []]).toEqual([true, []]);
  }));

describe("The schema refuses what read never returns", () =>
  it.each([
    [{ kind: "period" }],
    [{ kind: "question", reason: "unknown", words: "", text: "", options: [] }],
    [{ kind: "none", extra: true }],
    [{ kind: "guess" }]
  ])("%j", (value) => expect(validate(value)).toBe(false)));
