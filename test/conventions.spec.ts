import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";
import { umalquraDay } from "../src/hijri";
import type { Precision, QuestionReason } from "../src";
import { expectChoices, readText, type ContextRange } from "./support";

const PARIS = "Europe/Paris";
/** Wednesday 17 June 2026, 11:00 in Paris. */
const JUNE = new Date("2026-06-17T09:00:00.000Z");
/** Friday 2 January 2026, 10:00 in Paris. */
const JANUARY = new Date("2026-01-02T09:00:00.000Z");
const HALF_YEAR: ContextRange = {
  start: "2025-12-31T23:00:00.000Z",
  end: "2026-06-30T21:59:59.999Z"
};
const ONE_DAY: ContextRange = {
  start: "2026-06-09T00:00:00+02:00",
  end: "2026-06-09T23:59:59.999+02:00"
};

interface Setting {
  readonly zone?: string;
  readonly clock?: Date;
  readonly inView?: ContextRange;
}

const at = (local: string, zone = PARIS): string =>
  moment.tz(local, "YYYY-MM-DD HH:mm:ss", true, zone).toISOString();

type Expected =
  | {
      readonly from: string;
      readonly to: string;
      readonly precision: Precision;
      readonly rule?: RegExp;
    }
  | {
      readonly ask: QuestionReason;
      readonly choices?: readonly string[];
    }
  | "none";

type Case = readonly [string, Expected, Setting?];

const days = (
  first: string,
  last: string,
  precision: Precision = "day",
  rule?: RegExp
): Expected => ({
  from: at(`${first} 00:00:00`),
  to: moment.tz(`${last} 00:00:00`, PARIS).add(1, "day").toISOString(),
  precision,
  ...(rule ? { rule } : {})
});

const clock = (
  from: string,
  to: string,
  precision: Precision = "minute"
): Expected => ({ from: at(from), to: at(to), precision });

const readWith = (text: string, setting: Setting = {}) =>
  readText(
    text,
    setting.zone ?? PARIS,
    setting.clock ?? JUNE,
    "inView" in setting ? setting.inView : HALF_YEAR
  );

const resolving: Case[] = [];

function check([text, expected, setting = {}]: Case): void {
  const reading = readWith(text, setting);
  if (expected === "none") {
    expect(reading).toBeUndefined();
    return;
  }
  if ("ask" in expected) {
    expect(reading).toMatchObject({ kind: "question", reason: expected.ask });
    if (expected.choices && reading?.kind === "question")
      expectChoices(reading, expected.choices);
    if (reading?.kind === "question")
      expect(reading.text).toContain(`"${reading.words}"`);
    return;
  }
  if (reading?.kind !== "period")
    throw new Error(`${text} was not resolved: ${JSON.stringify(reading)}`);
  expect([reading.start, reading.end, reading.precision]).toEqual([
    expected.from,
    expected.to,
    expected.precision
  ]);
  expect(moment(reading.local.end).toISOString()).toBe(reading.end);
  expect(reading.local.timeZone).toBe(setting.zone ?? PARIS);
  if (expected.rule) expect(reading.rule).toMatch(expected.rule);
}

function row(name: string, cases: readonly Case[]): void {
  resolving.push(
    ...cases.filter(
      ([, expected]) => expected !== "none" && !("ask" in expected)
    )
  );
  describe(name, () => {
    it("has at least three phrasings", () =>
      expect(cases.length).toBeGreaterThanOrEqual(3));
    it.each(cases.map((entry) => [entry[0], entry] as const))(
      "%s",
      (_, entry) => check(entry)
    );
  });
}

describe("Resolve exactly", () => {
  row("A calendar day", [
    ["Show calls on 9 June 2026", days("2026-06-09", "2026-06-09")],
    [
      "List contacts for the 9th of June 2026",
      days("2026-06-09", "2026-06-09")
    ],
    ["Who called on June 9th, 2026?", days("2026-06-09", "2026-06-09")],
    ["Locations 2026-06-09", days("2026-06-09", "2026-06-09")]
  ]);
  row("A day with no year", [
    [
      "Show calls on 9 June",
      days("2026-06-09", "2026-06-09", "day", /2026 is used/)
    ],
    [
      "Show calls on 20 June",
      days("2025-06-20", "2025-06-20", "day", /2025 is used/)
    ],
    ["Contacts on the 1st of January", days("2026-01-01", "2026-01-01")],
    [
      "Contacts on 29 February",
      days("2024-02-29", "2024-02-29", "day", /2024 is used/)
    ]
  ]);
  row("A weekday with a date", [
    ["Calls on Tuesday 9 June", days("2026-06-09", "2026-06-09")],
    ["Contacts for Monday 15 June 2026", days("2026-06-15", "2026-06-15")],
    [
      "Calls on Friday 9 June",
      { ask: "weekday-mismatch", choices: ["Tuesday 9 June 2026"] }
    ],
    [
      "Contacts on Sunday, 10 June 2026",
      { ask: "weekday-mismatch", choices: ["Wednesday 10 June 2026"] }
    ]
  ]);
  row("A range of days", [
    ["Calls from 2 June to 5 June", days("2026-06-02", "2026-06-05")],
    ["Contacts between Jun 2 and Jun 5 2026", days("2026-06-02", "2026-06-05")],
    ["Places 2-5 June 2026", days("2026-06-02", "2026-06-05")],
    ["Calls June 2–5", days("2026-06-02", "2026-06-05")],
    [
      "Calls from 30 December 2025 to 2 January 2026",
      days("2025-12-30", "2026-01-02")
    ]
  ]);
  row("A month or a year", [
    ["Calls during April 2026", days("2026-04-01", "2026-04-30", "month")],
    ["Contacts in Feb 2025", days("2025-02-01", "2025-02-28", "month")],
    ["Contacts throughout 2024", days("2024-01-01", "2024-12-31", "year")],
    [
      "Calls in July",
      days("2025-07-01", "2025-07-31", "month", /2025 is used/)
    ],
    ["Calls in June", days("2026-06-01", "2026-06-30", "month", /2026 is used/)]
  ]);
  row("Today, yesterday, the day before yesterday", [
    ["Show calls today", days("2026-06-17", "2026-06-17")],
    ["Contacts yesterday", days("2026-06-16", "2026-06-16")],
    ["Calls the day before yesterday", days("2026-06-15", "2026-06-15")]
  ]);
  row("This week, this month, this year", [
    ["Calls this week", days("2026-06-15", "2026-06-21", "week")],
    ["Contacts this month", days("2026-06-01", "2026-06-30", "month")],
    ["Locations this year", days("2026-01-01", "2026-12-31", "year")]
  ]);
  row("Last week, last month, last year", [
    ["Calls last week", days("2026-06-08", "2026-06-14", "week")],
    ["Contacts last month", days("2026-05-01", "2026-05-31", "month")],
    ["Locations last year", days("2025-01-01", "2025-12-31", "year")],
    [
      "Calls last month",
      days("2025-12-01", "2025-12-31", "month"),
      { clock: JANUARY, inView: undefined }
    ],
    [
      "Calls last week",
      days("2025-12-22", "2025-12-28", "week"),
      { clock: JANUARY }
    ]
  ]);
  row("The week of a date", [
    [
      "Calls the week of 10 June 2026",
      days("2026-06-08", "2026-06-14", "week")
    ],
    [
      "Contacts during the week of 3 June",
      days("2026-06-01", "2026-06-07", "week")
    ],
    [
      "Calls the week of the 1st of January 2026",
      days("2025-12-29", "2026-01-04", "week")
    ]
  ]);
  row('"Last" with a weekday', [
    ["Calls last Monday", days("2026-06-15", "2026-06-15")],
    ["Contacts last Wednesday", days("2026-06-10", "2026-06-10")],
    ["Locations last Sunday", days("2026-06-14", "2026-06-14")]
  ]);
  row("A weekday alone", [
    [
      "Calls on Monday",
      days("2026-06-15", "2026-06-15", "day", /most recent Monday/)
    ],
    ["Saturday's contacts", days("2026-06-13", "2026-06-13")],
    ["Contacts for Thursday", days("2026-06-11", "2026-06-11")]
  ]);
  row('"This" with a weekday', [
    ["Calls this Monday", days("2026-06-15", "2026-06-15")],
    ["Contacts this Friday", days("2026-06-19", "2026-06-19")],
    ["Locations this Sunday", days("2026-06-21", "2026-06-21")]
  ]);
  row("A rolling period", [
    [
      "Calls in the last 3 days",
      days(
        "2026-06-15",
        "2026-06-17",
        "day",
        /3 days up to and including today/
      )
    ],
    ["Contacts over the past 10 days", days("2026-06-08", "2026-06-17")],
    ["Calls during the past week", days("2026-06-11", "2026-06-17")],
    [
      "Contacts in the last 2 months",
      days("2026-04-17", "2026-06-17", "day", /same day 2 months back/)
    ],
    ["Locations over the past year", days("2025-06-17", "2026-06-17")]
  ]);
  row("Since or from one date", [
    [
      "Calls since 1 June",
      days("2026-06-01", "2026-06-17", "day", /end of today/)
    ],
    ["Contacts from 10 June onwards", days("2026-06-10", "2026-06-17")],
    ["Calls since Monday", days("2026-06-15", "2026-06-17")],
    ["Locations starting from 3 June 2026", days("2026-06-03", "2026-06-17")]
  ]);
  row("Until or before one date", [
    [
      "Calls until 5 June",
      {
        from: HALF_YEAR.start,
        to: at("2026-06-06 00:00:00"),
        precision: "day",
        rule: /start of the range in view/
      }
    ],
    [
      "Contacts up to 10 June 2026",
      { from: HALF_YEAR.start, to: at("2026-06-11 00:00:00"), precision: "day" }
    ],
    [
      "Calls before 6 June",
      { from: HALF_YEAR.start, to: at("2026-06-06 00:00:00"), precision: "day" }
    ]
  ]);
  row("A clock range inside one day", [
    [
      "Calls on 9 June between 09:15 and 11:45",
      clock("2026-06-09 09:15:00", "2026-06-09 11:45:00")
    ],
    [
      "Contacts on 9 June from 8am to 11:30am",
      clock("2026-06-09 08:00:00", "2026-06-09 11:30:00")
    ],
    [
      "Calls between 13:00 and 14:00 on 9 June 2026",
      clock("2026-06-09 13:00:00", "2026-06-09 14:00:00")
    ]
  ]);
  row("A clock range across midnight", [
    [
      "Calls from 22:30 on 9 June to 01:00 on 10 June",
      clock("2026-06-09 22:30:00", "2026-06-10 01:00:00")
    ],
    [
      "Contacts from 9 June 23:00 to 10 June 02:00",
      clock("2026-06-09 23:00:00", "2026-06-10 02:00:00")
    ],
    [
      "Calls between 21:00 on 30 June 2026 and 03:00 on 1 July 2026",
      clock("2026-06-30 21:00:00", "2026-07-01 03:00:00")
    ]
  ]);
  row("One day, with an end time earlier than the start time", [
    [
      "Calls on 9 June from 22:00 to 03:00",
      clock("2026-06-09 22:00:00", "2026-06-10 03:00:00")
    ],
    [
      "Contacts on 9 June between 23:30 and 00:30",
      clock("2026-06-09 23:30:00", "2026-06-10 00:30:00")
    ],
    [
      "Calls yesterday from 20:00 to 02:00",
      clock("2026-06-16 20:00:00", "2026-06-17 02:00:00")
    ]
  ]);
  row("A point in time on a day", [
    [
      "Calls at 14:30 on 9 June",
      clock("2026-06-09 14:30:00", "2026-06-09 14:31:00")
    ],
    [
      "Contacts on 9 June at 9am",
      clock("2026-06-09 09:00:00", "2026-06-09 09:01:00")
    ],
    [
      "Locations yesterday at 18:45",
      clock("2026-06-16 18:45:00", "2026-06-16 18:46:00")
    ]
  ]);
  row("Exact instants", [
    [
      "Calls between 2026-06-09T10:00:00Z and 2026-06-09T10:00:30Z",
      {
        from: "2026-06-09T10:00:00.000Z",
        to: "2026-06-09T10:00:31.000Z",
        precision: "second",
        rule: /end instant is included, through the end of its second/
      }
    ],
    [
      "Calls from 2026-06-09T12:00:00+02:00 to 2026-06-09T12:30:00+02:00",
      {
        from: "2026-06-09T10:00:00.000Z",
        to: "2026-06-09T10:30:01.000Z",
        precision: "second"
      }
    ],
    [
      "Contacts from 2026-06-09T10:00Z to 2026-06-09T10:05Z",
      {
        from: "2026-06-09T10:00:00.000Z",
        to: "2026-06-09T10:06:00.000Z",
        precision: "minute",
        rule: /through the end of its minute/
      }
    ],
    [
      "Calls from 2026-06-09T12:00:00 to 2026-06-09T12:00:09",
      {
        from: "2026-06-09T10:00:00.000Z",
        to: "2026-06-09T10:00:10.000Z",
        precision: "second"
      }
    ],
    [
      "Locations at 2026-06-09T07:15:05Z",
      {
        from: "2026-06-09T07:15:05.000Z",
        to: "2026-06-09T07:15:06.000Z",
        precision: "second"
      }
    ]
  ]);
  row("A numeric date that cannot be read two ways", [
    ["Calls on 25/05/2026", days("2026-05-25", "2026-05-25")],
    ["Contacts on 2026/05/25", days("2026-05-25", "2026-05-25")],
    ["Calls on 05/25/2026", days("2026-05-25", "2026-05-25")],
    ["Contacts on 13.05.2026", days("2026-05-13", "2026-05-13")]
  ]);
  row("A future date", [
    ["Calls on 20 December 2026", days("2026-12-20", "2026-12-20")],
    ["Calls tomorrow", days("2026-06-18", "2026-06-18")],
    ["Contacts next week", days("2026-06-22", "2026-06-28", "week")],
    ["Contacts next month", days("2026-07-01", "2026-07-31", "month")]
  ]);
});

describe("Ask one precise question", () => {
  row("A numeric date that can be read two ways", [
    [
      "Calls on 03/04/2026",
      { ask: "numeric-order", choices: ["3 April 2026", "4 March 2026"] }
    ],
    [
      "Contacts on 6/7/2026",
      { ask: "numeric-order", choices: ["6 July 2026", "7 June 2026"] }
    ],
    ["Calls on 11/10/2026", { ask: "numeric-order" }]
  ]);
  row("A date with dots is read day first", [
    ["Calls on 11.10.2026", days("2026-10-11", "2026-10-11")],
    ["Calls on 6.5.2026", days("2026-05-06", "2026-05-06")],
    ["Calls on 3.4.2026", days("2026-04-03", "2026-04-03")]
  ]);
  row("A weekday alone that is today", [
    [
      "Calls on Wednesday",
      {
        ask: "weekday-today",
        choices: ["Wednesday 17 June 2026", "Wednesday 10 June 2026"]
      }
    ],
    ["Wednesday's contacts", { ask: "weekday-today" }],
    ["Locations for wed", { ask: "weekday-today" }]
  ]);
  row('"Next" with a weekday', [
    [
      "Calls next Friday",
      {
        ask: "next-weekday",
        choices: ["Friday 19 June 2026", "Friday 26 June 2026"]
      }
    ],
    [
      "Contacts next Monday",
      {
        ask: "next-weekday",
        choices: ["Monday 22 June 2026", "Monday 29 June 2026"]
      }
    ],
    ["Locations this coming Sunday", days("2026-06-21", "2026-06-21")]
  ]);
  row("A vague period", [
    ["Who did he call lately?", { ask: "vague-period" }],
    ["Contacts a while ago", { ask: "vague-period" }],
    ["Calls around March", { ask: "vague-period" }],
    ["Contacts in early May", { ask: "vague-period" }],
    ["Calls late June 2026", { ask: "vague-period" }],
    ["Locations some time ago", { ask: "vague-period" }]
  ]);
  row("A part of the day", [
    ["How many calls at night?", { ask: "part-of-day" }],
    ["Contacts in the evenings", { ask: "part-of-day" }],
    ["Calls yesterday morning", { ask: "part-of-day" }],
    ["Locations tonight", { ask: "part-of-day" }]
  ]);
  row(
    "A clock time with no day, when the range in view is longer than one day",
    [
      ["Calls between 14:00 and 15:30", { ask: "clock-day" }],
      ["Contacts from 9am to 10am", { ask: "clock-day" }],
      ["Locations at 16:45", { ask: "clock-day" }]
    ]
  );
  row("A clock time with no day when one day is in view", [
    [
      "Calls between 14:00 and 15:30",
      clock("2026-06-09 14:00:00", "2026-06-09 15:30:00"),
      { inView: ONE_DAY }
    ],
    [
      "Contacts from 9am to 10am",
      clock("2026-06-09 09:00:00", "2026-06-09 10:00:00"),
      { inView: ONE_DAY }
    ],
    [
      "Locations at 16:45",
      clock("2026-06-09 16:45:00", "2026-06-09 16:46:00"),
      { inView: ONE_DAY }
    ]
  ]);
  row("An hour with no am or pm and no minutes", [
    [
      "Calls at 5",
      {
        ask: "bare-hour",
        choices: ["05:00 on 17 June 2026", "17:00 on 17 June 2026"]
      }
    ],
    [
      "Contacts at 7 o'clock",
      {
        ask: "bare-hour",
        choices: ["07:00 on 17 June 2026", "19:00 on 17 June 2026"]
      }
    ],
    [
      "Who called at 11?",
      {
        ask: "bare-hour",
        choices: ["11:00 on 17 June 2026", "23:00 on 17 June 2026"]
      }
    ]
  ]);
  row("A time tied to an event", [
    ["Calls after the meeting", { ask: "event-relative" }],
    ["Contacts since the wedding", { ask: "event-relative" }],
    ["Calls before he travelled", { ask: "event-relative" }],
    ["Locations following the storm", { ask: "event-relative" }]
  ]);
  row("A range written backwards", [
    [
      "Calls from 9 June to 2 June",
      { ask: "backwards", choices: ["from 2 June 2026 to 9 June 2026"] }
    ],
    ["Contacts between 5 June 2026 and 1 June 2026", { ask: "backwards" }],
    ["Calls from June 9 to June 2", { ask: "backwards" }]
  ]);
  row("A Hijri date", [
    ["Calls on 15 Ramadan 1447", { ask: "hijri", choices: ["4 March 2026"] }],
    [
      "Contacts on 1 Muharram 1447",
      { ask: "hijri", choices: ["26 June 2025"] }
    ],
    ["Calls in Rajab", { ask: "hijri" }]
  ]);
  row("Several separate periods", [
    [
      "Calls on 4 June and on 10 June, only those two days",
      { ask: "several-dates", choices: ["4 Jun 2026", "10 Jun 2026"] }
    ],
    ["Contacts yesterday and last week", { ask: "several-dates" }],
    ["Calls in May 2026 and in June 2026", { ask: "several-dates" }]
  ]);
  row('"Until" or "before" with no usable start', [
    [
      "Calls before 1 June",
      { ask: "from-when" },
      {
        inView: {
          start: "2026-06-08T00:00:00+02:00",
          end: "2026-06-17T23:59:59+02:00"
        }
      }
    ],
    [
      "Contacts until 2 June",
      { ask: "from-when" },
      {
        inView: {
          start: "2026-06-08T00:00:00+02:00",
          end: "2026-06-17T23:59:59+02:00"
        }
      }
    ],
    ["Calls up to 5 June 2026", { ask: "from-when" }, { inView: undefined }]
  ]);
});

const SUNDAY = new Date("2026-06-14T09:00:00.000Z");
const MONDAY = new Date("2026-06-15T09:00:00.000Z");
const SUMMER_TIME = new Date("2026-03-29T09:00:00.000Z");
const AFTER_MIDNIGHT = new Date("2026-06-17T00:30:00.000Z");
const instants = (from: string, to: string): Expected => ({
  from,
  to,
  precision: "minute"
});

describe("Resolve exactly, round 3c rows", () => {
  row("The first or last day of a month", [
    ["Calls on the last day of May 2026", days("2026-05-31", "2026-05-31")],
    [
      "Contacts on the final day of February 2024",
      days("2024-02-29", "2024-02-29")
    ],
    [
      "Calls on the last day of April",
      days("2026-04-30", "2026-04-30", "day", /2026 is used/)
    ],
    [
      "Calls on the last day of February 2026",
      days("2026-02-28", "2026-02-28")
    ],
    [
      "Contacts on the first day of this month",
      days("2026-06-01", "2026-06-01")
    ],
    [
      "Calls on the 1st day of July",
      days("2025-07-01", "2025-07-01", "day", /2025 is used/)
    ]
  ]);
  row("A day of the month alone", [
    [
      "Calls on the 9th",
      days("2026-06-09", "2026-06-09", "day", /most recent 9th/)
    ],
    ["Contacts on the 20th", days("2026-05-20", "2026-05-20")],
    ["Calls since the 1st", days("2026-06-01", "2026-06-17")],
    ["Locations on the 31st", days("2026-05-31", "2026-05-31")]
  ]);
  row("A range of months", [
    [
      "Calls from February to April 2026",
      days("2026-02-01", "2026-04-30", "month")
    ],
    [
      "Contacts between Jan and Mar 2026",
      days("2026-01-01", "2026-03-31", "month")
    ],
    [
      "Calls from November 2025 to January 2026",
      days("2025-11-01", "2026-01-31", "month")
    ],
    [
      "Locations from March to May",
      days("2026-03-01", "2026-05-31", "month", /2026 is used/)
    ]
  ]);
  row("A range of years", [
    ["Calls between 2024 and 2025", days("2024-01-01", "2025-12-31", "year")],
    ["Contacts from 2023 to 2025", days("2023-01-01", "2025-12-31", "year")],
    ["Locations in 2024-2025", days("2024-01-01", "2025-12-31", "year")]
  ]);
  row("A quarter", [
    [
      "Calls in Q2 2026",
      days("2026-04-01", "2026-06-30", "month", /quarter 2 of 2026/)
    ],
    [
      "Contacts in the third quarter of 2025",
      days("2025-07-01", "2025-09-30", "month")
    ],
    ["Calls last quarter", days("2026-01-01", "2026-03-31", "month")],
    [
      "Calls last quarter",
      days("2025-10-01", "2025-12-31", "month"),
      { clock: JANUARY }
    ],
    [
      "Locations in Q1",
      days("2026-01-01", "2026-03-31", "month", /2026 is used/)
    ]
  ]);
  row("Last weekend", [
    ["Calls last weekend", days("2026-06-13", "2026-06-14")],
    ["Contacts over the past weekend", days("2026-06-13", "2026-06-14")],
    ["Calls last weekend", days("2026-06-06", "2026-06-07"), { clock: SUNDAY }],
    ["Calls last weekend", days("2026-06-13", "2026-06-14"), { clock: MONDAY }]
  ]);
  row("A rolling number of hours or minutes", [
    [
      "Calls in the last 24 hours",
      instants("2026-06-16T09:00:00.000Z", "2026-06-17T09:00:00.000Z")
    ],
    [
      "Contacts over the past 90 minutes",
      instants("2026-06-17T07:30:00.000Z", "2026-06-17T09:00:00.000Z")
    ],
    [
      "Locations in the last hour",
      instants("2026-06-17T08:00:00.000Z", "2026-06-17T09:00:00.000Z")
    ],
    [
      "Calls in the last 12 hours",
      instants("2026-03-28T21:00:00.000Z", "2026-03-29T09:00:00.000Z"),
      { clock: SUMMER_TIME }
    ],
    [
      "Calls in the past 3 hours",
      instants("2026-06-16T21:30:00.000Z", "2026-06-17T00:30:00.000Z"),
      { clock: AFTER_MIDNIGHT }
    ]
  ]);
  row("Tomorrow, the day after tomorrow", [
    ["Calls tomorrow", days("2026-06-18", "2026-06-18")],
    ["Contacts the day after tomorrow", days("2026-06-19", "2026-06-19")],
    ["Locations for tomorrow", days("2026-06-18", "2026-06-18")]
  ]);
});

describe("Ask one precise question, round 3c rows", () => {
  row("A bare hour together with a day", [
    [
      "Calls at 5 on 9 June",
      {
        ask: "bare-hour",
        choices: ["05:00 on 9 June 2026", "17:00 on 9 June 2026"]
      }
    ],
    [
      "Contacts on 9 June at 7",
      {
        ask: "bare-hour",
        choices: ["07:00 on 9 June 2026", "19:00 on 9 June 2026"]
      }
    ],
    [
      "Calls between 9 and 11 on 9 June",
      {
        ask: "bare-hour",
        choices: [
          "09:00 to 11:00 on 9 June 2026",
          "21:00 to 23:00 on 9 June 2026"
        ]
      }
    ]
  ]);
  row('"This weekend" or "the weekend"', [
    [
      "Calls over the weekend",
      {
        ask: "weekend",
        choices: [
          "Saturday 13 June 2026 to Sunday 14 June 2026",
          "Saturday 20 June 2026 to Sunday 21 June 2026"
        ]
      }
    ],
    ["Contacts this weekend", { ask: "weekend" }],
    ["Locations at the weekend", { ask: "weekend" }]
  ]);
  row("A named day or season", [
    ["Calls at Christmas", { ask: "named-period" }],
    ["Contacts during Easter", { ask: "named-period" }],
    ["Calls at Eid al-Fitr", days("2026-03-20", "2026-03-20")],
    ["Locations over the summer", { ask: "named-period" }],
    ["Calls over New Year", { ask: "named-period" }],
    ["Contacts during Ramadan", days("2026-02-18", "2026-03-19")],
    ["Calls on Thanksgiving", { ask: "country" }],
    ["Calls at Eid", { ask: "named-period" }]
  ]);
  row("The first or last week of a month", [
    [
      "Calls in the first week of May 2026",
      {
        ask: "month-week",
        choices: [
          "1 May 2026 to 7 May 2026",
          "Monday 4 May 2026 to Sunday 10 May 2026"
        ]
      }
    ],
    [
      "Contacts during the last week of June 2026",
      {
        ask: "month-week",
        choices: [
          "24 June 2026 to 30 June 2026",
          "Monday 22 June 2026 to Sunday 28 June 2026"
        ]
      }
    ],
    ["Calls the second week of March", { ask: "month-week" }]
  ]);
  row("The start, middle or end of a month or year", [
    ["Calls at the end of May", { ask: "part-of-period" }],
    ["Contacts mid April", { ask: "part-of-period" }],
    ["Calls in the beginning of 2026", { ask: "part-of-period" }],
    ["Calls at the end of last month", { ask: "part-of-period" }]
  ]);
  row("The start or end of a unit as the end of a range", [
    ["Locations by the end of last month", days("2026-01-01", "2026-05-31")],
    ["Calls since the start of this month", days("2026-06-01", "2026-06-17")],
    ["Calls before the start of this month", days("2026-01-01", "2026-05-31")]
  ]);
  row("Since a date that is after today", [
    ["Calls since 20 June 2026", { ask: "backwards" }],
    ["Contacts since 1 July 2026", { ask: "backwards" }],
    ["Calls since tomorrow", { ask: "backwards" }]
  ]);
  row('"The last week" with the article', [
    [
      "Calls in the last week",
      { ask: "rolling-or-calendar", choices: ["last week", "the past week"] }
    ],
    ["Contacts over the last month", { ask: "rolling-or-calendar" }],
    ["Locations during the last year", { ask: "rolling-or-calendar" }]
  ]);
});

describe("Near misses decided in the round 3c self-review", () => {
  it.each<Case>([
    [
      "Calls on 9 June 9-11am",
      clock("2026-06-09 09:00:00", "2026-06-09 11:00:00")
    ],
    [
      "Calls on 9 June 14:00",
      clock("2026-06-09 14:00:00", "2026-06-09 14:01:00")
    ],
    ["Calls Friday last week", days("2026-06-12", "2026-06-12")],
    ["Contacts last week's Monday", days("2026-06-08", "2026-06-08")],
    [
      "Calls the week commencing 8 June 2026",
      days("2026-06-08", "2026-06-14", "week")
    ],
    ["Calls in 05/2026", days("2026-05-01", "2026-05-31", "month")],
    ["Calls since May", days("2026-05-01", "2026-06-17")],
    ["Calls since last week", days("2026-06-08", "2026-06-17")],
    [
      "Calls in the last 7 days including today",
      days("2026-06-11", "2026-06-17")
    ],
    [
      "Calls up until 5 June",
      { from: HALF_YEAR.start, to: at("2026-06-06 00:00:00"), precision: "day" }
    ],
    [
      "Calls prior to 6 June",
      { from: HALF_YEAR.start, to: at("2026-06-06 00:00:00"), precision: "day" }
    ],
    ["Calls on 9-June-2026", days("2026-06-09", "2026-06-09")],
    ["Calls on 13-05-2026", days("2026-05-13", "2026-05-13")],
    [
      "Calls from 2026-06-09 10:00 UTC to 2026-06-09 10:05 UTC",
      {
        from: "2026-06-09T10:00:00.000Z",
        to: "2026-06-09T10:06:00.000Z",
        precision: "minute"
      }
    ],
    ["Calls from the 1st to the 5th", days("2026-06-01", "2026-06-05")],
    ["Calls from 28 December to 3 January", days("2025-12-28", "2026-01-03")],
    ["Calls on 6 May '26", days("2026-05-06", "2026-05-06")],
    [
      "Calls on 9/6",
      { ask: "numeric-order", choices: ["9 June 2026", "6 September 2025"] }
    ],
    [
      "Calls in the last 7 days excluding today",
      { ask: "rolling-or-calendar" }
    ],
    ["Calls on Fridays", { ask: "recurring" }],
    ["Calls this past week", { ask: "rolling-or-calendar" }],
    ["Calls 2 hours ago", clock("2026-06-17 09:00:00", "2026-06-17 09:01:00")],
    ["Calls over the last few days", { ask: "vague-period" }],
    ["Calls from 4 June for a week", { ask: "several-dates" }],
    [
      "Calls at 1400 hrs on 9 June",
      clock("2026-06-09 14:00:00", "2026-06-09 14:01:00")
    ],
    ["Who made between 2 and 5 calls?", "none"],
    ["A quarter of the calls", "none"],
    ["Show the 5th call", "none"]
  ])("%s", (...entry) => check(entry));
});

describe("Round 3d rows", () => {
  row("A two-digit year with an apostrophe", [
    ["Calls on 9 June '26", days("2026-06-09", "2026-06-09")],
    ["Contacts on May 25th ’26", days("2026-05-25", "2026-05-25")],
    ["Calls on Tuesday 9 June '26", days("2026-06-09", "2026-06-09")],
    [
      "Locations from 1 June '25 to 3 June '25",
      days("2025-06-01", "2025-06-03")
    ]
  ]);
  row("An all-numeric date with a two-digit year", [
    [
      "Calls on 06/05/26",
      { ask: "numeric-order", choices: ["6 May 2026", "5 June 2026"] }
    ],
    ["Contacts on 25/05/26", days("2026-05-25", "2026-05-25")],
    ["Calls on 05/25/26", days("2026-05-25", "2026-05-25")]
  ]);
  row("A clock time written with a dot", [
    [
      "Calls at 14.30 on 9 June",
      clock("2026-06-09 14:30:00", "2026-06-09 14:31:00")
    ],
    [
      "Contacts from 09.15 to 13.45 on 9 June",
      clock("2026-06-09 09:15:00", "2026-06-09 13:45:00")
    ],
    ["Contacts from 9.15 to 11.45 on 9 June", { ask: "bare-hour" }],
    [
      "Calls on 9 June between 13.05 and 15.40",
      clock("2026-06-09 13:05:00", "2026-06-09 15:40:00")
    ],
    [
      "Locations on 9 June at 0.30",
      clock("2026-06-09 00:30:00", "2026-06-09 00:31:00")
    ]
  ]);
  row("A decimal that is not a time", [
    ["Calls that used 14.30 MB", "none"],
    ["Calls lasting 3.5 hours", "none"],
    ["Which devices run app version 14.30?", "none"],
    ["Plans that cost 14.30 a month", "none"]
  ]);
  it.each<Case>([
    ["Calls that used 14.30 MB on 9 June", days("2026-06-09", "2026-06-09")],
    [
      "Plans at a price of 14.30 since 1 June",
      days("2026-06-01", "2026-06-17")
    ],
    ["Calls lasting 3.5 hours on 9 June", days("2026-06-09", "2026-06-09")],
    ["Calls on 9 June 14.30", { ask: "unread" }]
  ])("a decimal beside a date: %s", (...entry) => check(entry));
});

/** Monday 7 December 2026, 10:00 in Paris: the reference clock. */
const DECEMBER = new Date("2026-12-07T09:00:00.000Z");
const dec = { clock: DECEMBER, inView: undefined } as const;

describe("Round 3d: lengths of time", () => {
  row("A length of time with no start named", [
    [
      "Who did he call for a month?",
      days(
        "2026-05-17",
        "2026-06-17",
        "day",
        /read as the last month up to today/
      )
    ],
    ["Contacts over two weeks", days("2026-06-04", "2026-06-17")],
    ["Locations within a year", days("2025-06-17", "2026-06-17")],
    ["Calls during 10 days", days("2026-06-08", "2026-06-17")],
    ["Calls for one week", days("2026-06-11", "2026-06-17")],
    ["Calls for 3 days", days("2026-06-15", "2026-06-17")]
  ]);
  row("A duration in minutes or hours is not a date", [
    ["Calls that went on for 10 minutes", "none"],
    ["A call lasting for 2 hours", "none"],
    ["Calls for an hour", "none"]
  ]);
  row("A vague length asks", [
    ["Contacts for a while", { ask: "vague-period" }],
    ["Calls for some time", { ask: "vague-period" }],
    ["Locations for ages", { ask: "vague-period" }]
  ]);
  row("A length of time ago, one unit", [
    [
      "calls 13 quarters ago",
      days("2023-07-01", "2023-09-30", "month", /single day 7 September 2023/),
      dec
    ],
    ["calls 1 quarter ago", days("2026-07-01", "2026-09-30", "month"), dec],
    ["calls 4 quarters ago", days("2025-10-01", "2025-12-31", "month"), dec],
    ["calls 5 quarters ago", days("2025-07-01", "2025-09-30", "month"), dec],
    [
      "calls 2 months ago",
      days("2026-10-01", "2026-10-31", "month", /single day 7 October 2026/),
      dec
    ],
    ["calls 13 months ago", days("2025-11-01", "2025-11-30", "month"), dec],
    ["CALLS THREE MONTHS AGO", days("2026-09-01", "2026-09-30", "month"), dec],
    ["calls a year ago", days("2025-01-01", "2025-12-31", "year"), dec],
    ["calls twenty years ago", days("2006-01-01", "2006-12-31", "year"), dec],
    ["calls a decade ago", days("2016-01-01", "2016-12-31", "year"), dec],
    [
      "calls 2 weeks ago",
      days("2026-11-23", "2026-11-23", "day", /whole week of 23 November 2026/),
      dec
    ],
    ["calls 100 days ago", days("2026-08-29", "2026-08-29"), dec],
    ["calls twenty-five days ago", days("2026-11-12", "2026-11-12"), dec]
  ]);
  row("A length of time ago, combined", [
    ["CALLS 1 YEAR AND A WEEK AGO", days("2025-11-30", "2025-11-30"), dec],
    ["calls 2 months and 3 days ago", days("2026-10-04", "2026-10-04"), dec],
    ["calls a year and a half ago", days("2025-06-07", "2025-06-07"), dec],
    ["calls 1 year, 2 months ago", days("2025-10-07", "2025-10-07"), dec],
    ["calls two weeks and one day ago", days("2026-11-22", "2026-11-22"), dec],
    ["calls 3 years and 10 days ago", days("2023-11-27", "2023-11-27"), dec],
    ["calls a decade and a week ago", days("2016-11-30", "2016-11-30"), dec]
  ]);
  row("A month or a day placed in an earlier year", [
    [
      "calls in November 2 years ago",
      days("2024-11-01", "2024-11-30", "month"),
      dec
    ],
    [
      "calls on november 2 years ago",
      days("2024-11-01", "2024-11-30", "month"),
      dec
    ],
    ["calls 5 March two years ago", days("2024-03-05", "2024-03-05"), dec],
    ["calls in May last year", days("2025-05-01", "2025-05-31", "month"), dec],
    ["calls March 5 last year", days("2025-03-05", "2025-03-05"), dec],
    ["calls last November", days("2026-11-01", "2026-11-30", "month"), dec],
    ["calls last December", days("2025-12-01", "2025-12-31", "month"), dec]
  ]);
  row("A misspelled date word", [
    [
      "calls last wek",
      days("2026-11-30", "2026-12-06", "week", /"wek" read as "week"/),
      dec
    ],
    [
      "calls yesturday",
      days(
        "2026-12-06",
        "2026-12-06",
        "day",
        /"yesturday" read as "yesterday"/
      ),
      dec
    ],
    ["calls on tuesdy", days("2026-12-01", "2026-12-01"), dec],
    ["calls 2 wek ago", days("2026-11-23", "2026-11-23"), dec],
    ["calls in novmber 2025", days("2025-11-01", "2025-11-30", "month"), dec]
  ]);
  row("A misspelling that could be a name", [
    ["calls with Mat", "none", dec],
    ["calls with Juen", "none", dec],
    ["texts from Mai about the car", "none", dec]
  ]);
  row("A short misspelling next to a day number or a year", [
    [
      "calls on 3 mai 2026",
      days("2026-05-03", "2026-05-03", "day", /"mai" read as "may"/),
      dec
    ],
    [
      "calls in Juli 2026",
      days("2026-07-01", "2026-07-31", "month", /"Juli" read as "july"/),
      dec
    ],
    [
      "calls on 5 jnue 2026",
      days("2026-06-05", "2026-06-05", "day", /"jnue" read as "june"/),
      dec
    ]
  ]);
  row("A half of another unit asks", [
    ["calls a week and a half ago", { ask: "unread" }, dec],
    ["calls a month and a half ago", { ask: "unread" }, dec],
    ["calls two days and a half ago", { ask: "unread" }, dec]
  ]);
});

describe("Round 3d: the whole expression or nothing", () => {
  row("Words next to a match that are still part of the date", [
    ["3 weeks and 2 days before 5 May", days("2026-04-12", "2026-04-12"), dec],
    [
      "calls the first Monday of May 2026 at 25:00",
      { ask: "invalid-date" },
      dec
    ],
    ["calls every Friday in May", { ask: "recurring" }, dec],
    ["calls between 3 and 5 days ago", days("2026-12-02", "2026-12-04"), dec],
    ["calls on 9 June 2 years later", { ask: "unread" }, dec],
    ["calls yesterday and 2 days", { ask: "unread" }, dec],
    ["calls on Monday and on 3 December", { ask: "several-dates" }, dec],
    ["calls half a week ago", { ask: "unread" }, dec]
  ]);
  row("Separate periods next to each other", [
    ["calls 5 May or 6 May", { ask: "alternatives" }, dec],
    ["calls a week ago last Tuesday", { ask: "several-dates" }, dec],
    ["calls yesterday and last week", { ask: "several-dates" }, dec],
    ["calls on Monday in May", { ask: "several-dates" }, dec]
  ]);
  row("Ordinary words next to a date stay ordinary", [
    [
      "Show calls yesterday and their locations",
      days("2026-12-06", "2026-12-06"),
      dec
    ],
    [
      "Show the top 5 contacts yesterday",
      days("2026-12-06", "2026-12-06"),
      dec
    ],
    [
      "Calls last week for 2 phones",
      days("2026-11-30", "2026-12-06", "week"),
      dec
    ]
  ]);
});

describe("Never a date", () => {
  row("Counts, ordinals, durations, identifiers, names", [
    ["Show the top 5 contacts", "none"],
    ["List the last 3 contacts", "none"],
    ["When was the first call?", "none"],
    ["Which number is on the second SIM?", "none"],
    ["Calls longer than 5 minutes", "none"],
    ["Calls lasting 10 minutes", "none"],
    ["Who called +971 50 123 4567?", "none"],
    ["Which device has IMEI 356938035643809?", "none"],
    ["Which devices run app version 10.5.11?", "none"],
    ["Who connected to 203.0.113.10?", "none"],
    ["Calls with May", "none"],
    ["April's contacts", "none"],
    ["Whom did June call?", "none"],
    ["Is the line watched 24/7?", "none"]
  ]);
});

describe("Parser quirks found in round 2", () => {
  it('"Apr 20" is a day, not the year 20', () =>
    check([
      "Calls between Apr 20 and Apr 26 2026",
      days("2026-04-20", "2026-04-26")
    ]));
  it('"24/7" is not a date', () =>
    check(["Coverage 24/7 for contacts", "none"]));
  it('"from 1 May" is a day, not one o\'clock', () =>
    check(["Calls from 1 May to 3 May", days("2026-05-01", "2026-05-03")]));
  it("a month name standing alone is not a date", () =>
    check(["Show contacts of April", "none"]));
});

describe("Summer time, month end, year boundary and leap day", () => {
  it.each<Case>([
    [
      "Calls on 29 March 2026",
      {
        from: "2026-03-28T23:00:00.000Z",
        to: "2026-03-29T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on 29 March 2026 from 01:00 to 04:00",
      {
        from: "2026-03-29T00:00:00.000Z",
        to: "2026-03-29T02:00:00.000Z",
        precision: "minute"
      }
    ],
    ["Calls at 02:30 on 29 March 2026", { ask: "invalid-date" }],
    ["Calls on 31 May", days("2026-05-31", "2026-05-31")],
    ["Calls from 30 June to 1 July 2026", days("2026-06-30", "2026-07-01")],
    [
      "Calls on 30 December",
      days("2025-12-30", "2025-12-30"),
      { clock: JANUARY }
    ],
    [
      "Calls this year",
      days("2026-01-01", "2026-12-31", "year"),
      { clock: JANUARY }
    ],
    ["Calls on 29 February 2028", days("2028-02-29", "2028-02-29")],
    ["Calls on 29 February 2027", { ask: "invalid-date" }]
  ])("%s", (...entry) => check(entry));
});

describe("Umm al-Qura conversion against known date pairs", () => {
  it.each([
    [1446, 9, 1, "2025-03-01"],
    [1446, 10, 1, "2025-03-30"],
    [1446, 12, 10, "2025-06-06"],
    [1447, 1, 1, "2025-06-26"],
    [1445, 9, 1, "2024-03-11"],
    [1445, 10, 1, "2024-04-10"],
    [1446, 1, 1, "2024-07-07"]
  ])("%i-%i-%i is %s", (year, month, day, gregorian) =>
    expect(umalquraDay(year, month, day)).toBe(gregorian)
  );
});

describe("A longer expression never keeps the shorter one's range", () => {
  it("covers every resolving example", () =>
    expect(resolving.length).toBeGreaterThan(150));
  it.each(resolving.map((entry) => [entry[0], entry] as const))(
    "%s",
    (_, [text, , setting = {}]) => {
      const short = readWith(text, setting);
      if (short?.kind !== "period") throw new Error(`${text} unresolved`);
      const at = text.toLowerCase().indexOf(short.text.toLowerCase());
      if (at < 0) return;
      const end = at + short.text.length;
      for (const longer of [
        `${text.slice(0, end)} and 2 days${text.slice(end)}`,
        `${text.slice(0, at)}1 year and ${text.slice(at)}`
      ]) {
        const reading = readWith(longer, setting);
        expect({
          longer,
          same:
            reading?.kind === "period" &&
            reading.start === short.start &&
            reading.end === short.end
        }).toEqual({ longer, same: false });
      }
    }
  );
});
