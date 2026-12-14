import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";
import { readText, type Answer } from "./support";

const ZONE = "Europe/Paris";
const MONDAY = {
  clock: new Date("2026-12-07T11:00:00.000Z"),
  inView: { start: "2026-11-30T23:00:00.000Z", end: "2026-12-07T22:59:59.999Z" }
};
const THURSDAY = {
  clock: new Date("2026-10-15T14:45:00.000Z"),
  inView: { start: "2026-10-08T22:00:00.000Z", end: "2026-10-15T21:59:59.999Z" }
};
type At = typeof MONDAY;
const CLOCKS = [MONDAY, THURSDAY] as const;

const read = (text: string, at: At = MONDAY): Answer | undefined =>
  readText(text, ZONE, at.clock, at.inView);

const local = (text: string): string =>
  moment
    .tz(
      text,
      [
        "YYYY-MM-DD HH:mm:ss.SSS",
        "YYYY-MM-DD HH:mm:ss",
        "YYYY-MM-DD HH:mm",
        "YYYY-MM-DD"
      ],
      true,
      ZONE
    )
    .toISOString();

const shown = (text: string, at: At = MONDAY): string => {
  const reading = read(text, at);
  if (!reading) return "none";
  return reading.kind === "period"
    ? `${reading.start} ${reading.end} ${reading.precision}`
    : `ask ${reading.reason}`;
};

const span = (from: string, to: string, precision: string): string =>
  `${local(from)} ${local(to)} ${precision}`;

const dayOf = (at: At, days: number): string =>
  moment.tz(at.clock, ZONE).add(days, "days").format("YYYY-MM-DD");
const plusDays = (day: string, count: number): string =>
  moment.tz(day, "YYYY-MM-DD", ZONE).add(count, "days").format("YYYY-MM-DD");
const daySpan = (day: string): string => span(day, plusDays(day, 1), "day");
const hoursBack = (at: At, hours: number): string => {
  const minute = moment.tz(at.clock, ZONE).subtract(hours, "hours");
  return `${minute.toISOString()} ${minute.add(1, "minute").toISOString()} minute`;
};

describe("From before a record source is not an anchor", () => {
  const counts: readonly (readonly [string, (at: At) => string])[] = [
    ["4 days ago", (at) => daySpan(dayOf(at, -4))],
    ["2 dys ago", (at) => daySpan(dayOf(at, -2))],
    ["3 weeks ago", (at) => daySpan(dayOf(at, -21))],
    ["a week ago", (at) => daySpan(dayOf(at, -7))],
    ["10 days back", (at) => daySpan(dayOf(at, -10))],
    ["yesterday", (at) => daySpan(dayOf(at, -1))],
    ["2 hours ago", (at) => hoursBack(at, 2)]
  ];
  const sources = [
    "his work SIM",
    "that handset",
    "her phone",
    "the number",
    "his line",
    "this device",
    "her account",
    "the IMEI",
    "his tablet",
    "the laptop",
    "the burner",
    "Lina's work phone",
    "her old sim card"
  ];
  const leads = [
    "texts to Lina",
    "anything",
    "calls",
    "logins",
    "which towers did he hit"
  ];

  it("reads the count whether the source comes before or after it", () => {
    for (const at of CLOCKS)
      counts.forEach(([count, want], index) =>
        sources.forEach((source, turn) => {
          const lead = leads[(index + turn) % leads.length];
          for (const text of [
            `${lead} ${count} from ${source}`,
            `${lead} from ${source} ${count}`
          ])
            expect([text, shown(text, at)]).toEqual([text, want(at)]);
        })
      );
  });

  it("the examples", () => {
    expect(shown("texts to Lina 4 days ago from his work SIM")).toBe(
      daySpan("2026-12-03")
    );
    expect(shown("anything 2 dys ago from that handset")).toBe(
      daySpan("2026-12-05")
    );
  });

  it("keeps the date that follows the source", () => {
    expect(shown("texts from my old phone on 3 May")).toBe(
      daySpan("2026-05-03")
    );
    expect(shown("calls from Omar's phone yesterday")).toBe(
      daySpan("2026-12-06")
    );
    expect(shown("texts from the start of the week")).toBe(
      daySpan("2026-12-07")
    );
  });
});
