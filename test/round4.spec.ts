import { describe, expect, it } from "@jest/globals";
import type { Precision, QuestionReason } from "../src";
import { readText, type Answer } from "./support";
import { leavesAlone } from "../src/reader";

/** Monday 7 December 2026, 12:00 in Paris, with 1 to 7 December in view. */
const CLOCK = new Date("2026-12-07T11:00:00.000Z");
const IN_VIEW = {
  start: "2026-11-30T23:00:00.000Z",
  end: "2026-12-07T22:59:59.999Z"
};

type Expected =
  | {
      readonly from: string;
      readonly to: string;
      readonly precision: Precision;
    }
  | { readonly ask: QuestionReason }
  | "none";

const read = (text: string): Answer | undefined =>
  readText(text, "Europe/Paris", CLOCK, IN_VIEW);

const outcome = (text: string): Expected => {
  const reading = read(text);
  if (!reading) return "none";
  if (reading.kind === "question") return { ask: reading.reason };
  return {
    from: reading.start,
    to: reading.end,
    precision: reading.precision
  };
};

const check = (rows: readonly (readonly [string, Expected])[]) =>
  it.each(rows.map(([text, expected]) => [text, expected] as const))(
    "%s",
    (text, expected) => expect(outcome(text)).toEqual(expected)
  );

const PREVIOUS_WEEK: Expected = {
  from: "2026-11-29T23:00:00.000Z",
  to: "2026-12-06T23:00:00.000Z",
  precision: "week"
};

describe("The baseline of a comparison is left to the comparison read", () => {
  check([
    ["How did calls change compared with the previous week?", "none"],
    ["Calls this week versus the week before", "none"],
    ["More contacts than the prior month?", "none"],
    ["SMS volume vs the period before", "none"],
    ["What changed from the earlier week?", "none"],
    ["Calls compared to the month before that", "none"],
    ["Calls this week compared with 1 to 7 April", "none"],
    ["Calls the previous week", PREVIOUS_WEEK],
    ["Calls last week", PREVIOUS_WEEK],
    [
      "Calls the previous month",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "month"
      }
    ]
  ]);
});

describe("Every line of the first gap hunt that round 3d did not get right", () => {
  check([
    [
      "who called yday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls tday",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls day b4 yesterday",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls tommorow",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2moro",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls day after tmrw",
      {
        from: "2026-12-08T23:00:00.000Z",
        to: "2026-12-09T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls lsat week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls las week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls last wk",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls thsi week",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-13T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls previous week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls the week before last",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls week before last week",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls last mth",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls the month before last",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-10-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls last yr",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls the year before last",
      {
        from: "2023-12-31T23:00:00.000Z",
        to: "2024-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls previous month",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls last qtr",
      {
        from: "2026-06-30T22:00:00.000Z",
        to: "2026-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls this quarter",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls lastweekend",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the weekend before last",
      {
        from: "2026-11-27T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls next week",
      {
        from: "2026-12-13T23:00:00.000Z",
        to: "2026-12-20T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls next month",
      {
        from: "2026-12-31T23:00:00.000Z",
        to: "2027-01-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls next year",
      {
        from: "2026-12-31T23:00:00.000Z",
        to: "2027-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls fri",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on tues",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls wed",
      {
        from: "2026-12-01T23:00:00.000Z",
        to: "2026-12-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on thurs",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls sat",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on Tuesday last week",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls friday last week",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on wednesday 2 weeks ago",
      {
        from: "2026-11-24T23:00:00.000Z",
        to: "2026-11-25T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls monday last week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls friday before last",
      {
        from: "2026-11-26T23:00:00.000Z",
        to: "2026-11-27T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on 3may",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3may2026",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on may3",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 06may2026",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the third of may",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the fifteenth of november",
      {
        from: "2026-11-14T23:00:00.000Z",
        to: "2026-11-15T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on 15.11.2026",
      {
        from: "2026-11-14T23:00:00.000Z",
        to: "2026-11-15T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls on 29 feb 2026", { ask: "invalid-date" }],
    ["calls on 31 nov", { ask: "invalid-date" }],
    ["calls on 31 nov 2026", { ask: "invalid-date" }],
    ["calls on 0 may", { ask: "invalid-date" }],
    [
      "calls on the 3d",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the twelfth",
      {
        from: "2026-11-11T23:00:00.000Z",
        to: "2026-11-12T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the 3rd of last month",
      {
        from: "2026-11-02T23:00:00.000Z",
        to: "2026-11-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the 3rd last month",
      {
        from: "2026-11-02T23:00:00.000Z",
        to: "2026-11-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the 5th of this month",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the 15th of last month",
      {
        from: "2026-11-14T23:00:00.000Z",
        to: "2026-11-15T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the 1st of the month",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the last day of last month",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the first day of this month",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the first monday of may",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls last tuesday of november",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-11-24T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the second friday of oct 2026",
      {
        from: "2026-10-08T22:00:00.000Z",
        to: "2026-10-09T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls the first 2 weeks of nov", { ask: "month-week" }],
    ["2023 calls", { ask: "unread" }],
    [
      "calls nov",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls sept '25",
      {
        from: "2025-08-31T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in Juli 2026",
      {
        from: "2026-06-30T22:00:00.000Z",
        to: "2026-07-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in the 90s",
      {
        from: "1989-12-31T23:00:00.000Z",
        to: "1999-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls in '25",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    ["calls march26", { ask: "unread" }],
    [
      "calls nov2025",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in november2025",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 11/2025",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2025-11",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls nov 2 yrs ago",
      {
        from: "2024-10-31T23:00:00.000Z",
        to: "2024-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in may last yr",
      {
        from: "2025-04-30T22:00:00.000Z",
        to: "2025-05-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in july three years back",
      {
        from: "2023-06-30T22:00:00.000Z",
        to: "2023-07-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in november of the year before last",
      {
        from: "2024-10-31T23:00:00.000Z",
        to: "2024-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 3days ago",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls3 days ago",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3 dys ago",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3 dayz ago",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2 weeks ag",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2 wks ago",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2wks ago",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 1 wk ago",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2 monts ago",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-10-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2 mths ago",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-10-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 3 yrs ago",
      {
        from: "2022-12-31T23:00:00.000Z",
        to: "2023-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls 1yr 2mths ago",
      {
        from: "2025-10-06T22:00:00.000Z",
        to: "2025-10-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 1 and a half years ago",
      {
        from: "2025-06-06T22:00:00.000Z",
        to: "2025-06-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 1.5 years ago",
      {
        from: "2025-06-06T22:00:00.000Z",
        to: "2025-06-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls 2 and a half weeks ago", { ask: "unread" }],
    [
      "calls a fortnight ago",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls a couple of weeks ago",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls a couple weeks ago",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls several weeks ago", { ask: "vague-period" }],
    [
      "calls 3 days back",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3 days before today",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 1 year and a quarter ago",
      {
        from: "2025-09-06T22:00:00.000Z",
        to: "2025-09-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3 weeks ago on friday",
      {
        from: "2026-11-19T23:00:00.000Z",
        to: "2026-11-20T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls last7days",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls last 30 dyas",
      {
        from: "2026-11-07T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls trailing 30 days",
      {
        from: "2026-11-07T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls past yr",
      {
        from: "2025-12-06T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls over the past fortnight",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls in the last fortnight",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls last couple of days",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls last 3 hrs",
      {
        from: "2026-12-07T08:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls last 48h",
      {
        from: "2026-12-05T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls last 30 mins",
      {
        from: "2026-12-07T10:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls the last half hour",
      {
        from: "2026-12-07T10:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls last 1.5 hours",
      {
        from: "2026-12-07T09:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls year to date",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls ytd",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls so far this month",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls mtd",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls so far this year",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls earlier this week",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls earlier this month",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls H1 2026",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in the first half of 2025",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls second half of 2025",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2H 2025",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2025 Q3",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2025-Q3",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls q4",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in q1",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls third quarter of last year",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    ["calls end of last quarter", { ask: "part-of-period" }],
    ["calls FY2025", { ask: "named-period" }],
    ["calls a while back", { ask: "vague-period" }],
    ["calls this morning", { ask: "part-of-day" }],
    ["calls last night", { ask: "part-of-day" }],
    [
      "calls may 3 thru 7",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls may 3rd-7th",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 13/5 - 17/5",
      {
        from: "2026-05-12T22:00:00.000Z",
        to: "2026-05-17T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls from the 3rd until friday",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls from last monday to wednesday",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls mon-wed last week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls tuesday to friday",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls jan to mar",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls oct-dec",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 4 and 5 may",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-05T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 1.5. to 5.5.",
      {
        from: "2026-04-30T22:00:00.000Z",
        to: "2026-05-05T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls since monday", { ask: "weekday-today" }],
    [
      "calls since nov",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls since last week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls since 9am",
      {
        from: "2026-12-07T08:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls from 3 may until now",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    ["calls till friday", { ask: "next-weekday" }],
    [
      "calls w/c 30 nov",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls wk 48",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls in week 48 of 2026",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls yesterday from 0900 to 1700",
      {
        from: "2026-12-06T08:00:00.000Z",
        to: "2026-12-06T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday 0900-1700",
      {
        from: "2026-12-06T08:00:00.000Z",
        to: "2026-12-06T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday 14h-16h",
      {
        from: "2026-12-06T13:00:00.000Z",
        to: "2026-12-06T15:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday 14h30-16h",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T15:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls on 3 may at 14h30",
      {
        from: "2026-05-03T12:30:00.000Z",
        to: "2026-05-03T12:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 3 may 14h30",
      {
        from: "2026-05-03T12:30:00.000Z",
        to: "2026-05-03T12:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday2pm",
      {
        from: "2026-12-06T13:00:00.000Z",
        to: "2026-12-06T13:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 14h30yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    ["calls at midnight on 3 may", { ask: "part-of-period" }],
    ["calls yesterday at midnight", { ask: "part-of-period" }],
    ["calls half past three yesterday", { ask: "bare-hour" }],
    [
      "calls yesterday at half past 3pm",
      {
        from: "2026-12-06T14:30:00.000Z",
        to: "2026-12-06T14:31:00.000Z",
        precision: "minute"
      }
    ],
    ["calls around 3pm yesterday", { ask: "vague-period" }],
    [
      "calls yesterday after 6pm",
      {
        from: "2026-12-06T17:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls today before 9am",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T08:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls at 14.30 on 6 may",
      {
        from: "2026-05-06T12:30:00.000Z",
        to: "2026-05-06T12:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday 14:00-16:00 UTC",
      {
        from: "2026-12-06T14:00:00.000Z",
        to: "2026-12-06T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls on 6 may at 10:00 GMT",
      {
        from: "2026-05-06T10:00:00.000Z",
        to: "2026-05-06T10:01:00.000Z",
        precision: "minute"
      }
    ],
    ["calls last week between 9am and 5pm", { ask: "several-dates" }],
    ["calls every day last week after 6pm", { ask: "several-dates" }],
    [
      "calls yesterday and today",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on 2026-5-6",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls 20260506", { ask: "unread" }],
    [
      "calls on 13.05.26",
      {
        from: "2026-05-12T22:00:00.000Z",
        to: "2026-05-13T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 13/5/26",
      {
        from: "2026-05-12T22:00:00.000Z",
        to: "2026-05-13T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 25/12/2025 to 02/01/2026",
      {
        from: "2025-12-24T23:00:00.000Z",
        to: "2026-01-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "5 longest calls last wk",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls on 3 may 2026 10 times",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["call duration 2:30", "none"],
    ["calls longer than 1:30", "none"],
    ["sms from Sunday Brightwell", "none"],
    ["texts to Friday Fernhill", "none"],
    ["Monday.com account activity", "none"],
    ["3/4 of contacts", "none"],
    ["1/2 of the calls", "none"],
    ["50/50 split of sms", "none"],
    ["1-2 sims", "none"],
    ["score 3-5 contacts", "none"],
    ["devices moving at 30 km/h", "none"],
    ["account 12-05-77 calls", "none"]
  ]);
});

describe("Every line of the first batch that round 3d did not get right", () => {
  check([
    [
      "YTD ANY NEW HANDSETS FOR HIM?",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Did she switch towers between nine last Friday evening and six the following morning?",
      {
        from: "2026-12-04T20:00:00.000Z",
        to: "2026-12-05T05:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "three wks frm today does her tracker subscription still work?",
      {
        from: "2026-12-27T23:00:00.000Z",
        to: "2026-12-28T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "did Karim call 2 months and 3days ago or is that entry a text?",
      {
        from: "2026-10-03T22:00:00.000Z",
        to: "2026-10-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Was device same in the mth before last?",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-10-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "need the cell ID at 12am sharp this mornng",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-06T23:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "last yr on octber 17 who did Bruno block",
      {
        from: "2025-10-16T22:00:00.000Z",
        to: "2025-10-17T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "check her DMs 1may 14h30 to 15h00 pls",
      {
        from: "2026-05-01T12:30:00.000Z",
        to: "2026-05-01T13:00:00.000Z",
        precision: "minute"
      }
    ],
    ["evry Friday who calls this handset first?", { ask: "several-dates" }],
    [
      "Go to the sixth of May twenty twenty-six and read me the first sender.",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "was she roaming a fortnigt ago today",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "nxt quarter how many of her device certificates expire",
      {
        from: "2026-12-31T23:00:00.000Z",
        to: "2027-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "two decdes ago today any signup email for Otso in there",
      {
        from: "2006-12-06T23:00:00.000Z",
        to: "2006-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "is Rami's message scheduled for 8am 2moro?",
      {
        from: "2026-12-08T07:00:00.000Z",
        to: "2026-12-08T07:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "which sim was online 4 days n 6 hours ago exactly?",
      {
        from: "2026-12-03T05:00:00.000Z",
        to: "2026-12-03T05:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "MONDAY OF LASTWEEK DID SHE GO ONLINE AT ALL?",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "any texts tues this wk that he never opened?",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "NEED HER PHONE LOCATIONS 0900 TO 1700 LAST MONDAY",
      {
        from: "2026-11-30T08:00:00.000Z",
        to: "2026-11-30T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Group the location fixes from the start of last week through the end of this week by handset.",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-13T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Check his wifi lastnight ten pm up to two this morning please",
      {
        from: "2026-12-06T21:00:00.000Z",
        to: "2026-12-07T01:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Show location two hours after handover if we have it",
      { ask: "event-relative" }
    ],
    ["Messages on the 1st and then just the 15th pls", { ask: "unread" }],
    [
      "lastday of novmber 2025 who was his last caller",
      {
        from: "2025-11-29T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Give me his location pings from eleven last night until, let's say, one this morning.",
      {
        from: "2026-12-06T22:00:00.000Z",
        to: "2026-12-07T00:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "who called 11.45pm yesterdy till 12.10am today pls",
      {
        from: "2026-12-06T22:45:00.000Z",
        to: "2026-12-06T23:10:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Tell me which app was open at exactly twenty seconds past eight yesterday evening.",
      { ask: "part-of-day" }
    ],
    ["Who messaged him not including todya?", { ask: "exclusion" }],
    [
      "10pm tonite to 1am tomorrow any scheduled texts for Karim?",
      {
        from: "2026-12-07T21:00:00.000Z",
        to: "2026-12-08T00:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "frm Jan 1 2025 onwards pull first appearances in her address book",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "WAS HE STILL ON THAT CALL AT NOON LAST FRIDAY?",
      {
        from: "2026-12-04T11:00:00.000Z",
        to: "2026-12-04T11:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "anyone new on her block list july thru septmber 2025?",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "any texts from the old phone may last yr?",
      {
        from: "2025-04-30T22:00:00.000Z",
        to: "2025-05-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "unique towers month to date?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "EVERY 2ND TUESDY DOES HIS DEVICE CHANGE TOWERS",
      { ask: "several-dates" }
    ],
    [
      "Which contacts were on the handset a year and a half ago today?",
      {
        from: "2025-06-06T22:00:00.000Z",
        to: "2025-06-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "was that handset hers a year n 2wks ago too",
      {
        from: "2025-11-22T23:00:00.000Z",
        to: "2025-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "has she sent him anything since 9pm last nite",
      {
        from: "2026-12-06T20:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "anything since 30mins ago from his tablet?",
      {
        from: "2026-12-07T10:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "look at Tues, 5 May 2026, any replies from Bruno?",
      {
        from: "2026-05-04T22:00:00.000Z",
        to: "2026-05-05T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "who got her voicemail the 8th of june lastyear",
      {
        from: "2025-06-07T22:00:00.000Z",
        to: "2025-06-08T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "so far this mnth anyone new in his contacts?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Which texts are set for deletion between now and noon tomorrow?",
      {
        from: "2026-12-07T11:00:00.000Z",
        to: "2026-12-08T11:00:00.000Z",
        precision: "minute"
      }
    ],
    ["did the audio drop after 00:45 of talk time?", "none"],
    [
      "Calls he made, three weeks or, what was it, maybe four weeks ago, did any go to Lena?",
      { ask: "alternatives" }
    ],
    [
      "pin her location at 3 pm sharp on the 1st of last mth",
      {
        from: "2026-11-01T14:00:00.000Z",
        to: "2026-11-01T14:01:00.000Z",
        precision: "minute"
      }
    ],
    ["attachment Last Friday.wav did he forward it", "none"],
    [
      "who did he message the day he changed his SIM",
      { ask: "event-relative" }
    ],
    [
      "handset network 3daysago?",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "List the contacts she added on the second-to-last day of 2024.",
      {
        from: "2024-12-29T23:00:00.000Z",
        to: "2024-12-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "browser log 1hr 15mins ago exactly anything loaded?",
      {
        from: "2026-12-07T09:45:00.000Z",
        to: "2026-12-07T09:46:00.000Z",
        precision: "minute"
      }
    ],
    [
      "anyone text Bruno a couple of weeks ago today?",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "during Ramdan what contacts appear only on the spare sim",
      {
        from: "2026-02-17T23:00:00.000Z",
        to: "2026-03-19T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Which sites did he open over the six hours up to now please?",
      {
        from: "2026-12-07T05:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "up to last Fri inclusive who was her most dialled contact",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "LAST 90 MINTUES WHO KEPT RINGING?",
      {
        from: "2026-12-07T09:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Incoming only around lunchtime last Friday please",
      { ask: "part-of-day" }
    ],
    [
      "Take me to the date a month ago in her text history.",
      {
        from: "2026-11-06T23:00:00.000Z",
        to: "2026-11-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Going back through his cell history, where did he stay over the two weeks ending yesterday?",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Which contacts did he actually reply to over the past fortnight?",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "whats his screen time week todate",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    ["His SIM label is 13-05-26-B right?", "none"],
    [
      "4 May and 10 May only did the same contact ring?",
      { ask: "several-dates" }
    ],
    [
      "Pull the location history from March through May of last year for both devices.",
      {
        from: "2025-02-28T23:00:00.000Z",
        to: "2025-05-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Get me the devices he used a whlie ago, even the old tablet",
      { ask: "vague-period" }
    ],
    ["new contacts recentley?", { ask: "vague-period" }],
    [
      "want all his SMS b4 noon yesterdy",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "List tower changes on the first day of last week, Monday.",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Need the number of missed calls this mnth",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "any reminders on his phone due in two weeks?",
      {
        from: "2026-12-20T23:00:00.000Z",
        to: "2026-12-21T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "last wkend roaming?",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "15aug incoming SMS",
      {
        from: "2026-08-14T22:00:00.000Z",
        to: "2026-08-15T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Do we have any calls from his home line in the first half of 1987?",
      {
        from: "1986-12-31T23:00:00.000Z",
        to: "1987-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "6may26 at 3am which of his phones was on?",
      {
        from: "2026-05-06T01:00:00.000Z",
        to: "2026-05-06T01:01:00.000Z",
        precision: "minute"
      }
    ],
    ["who texted Bruno that exact score from the third quarter", "none"],
    [
      "anything from Otso May 3 thru 7 or total silence?",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Which numbers appeared in her records up to and including last Friday?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "was the device still in 6th of October City yday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "2026-01-10T23:10:01-05:00 thru 2026-01-11T00:02:00-05:00 just her outgoing pls",
      {
        from: "2026-01-11T04:10:01.000Z",
        to: "2026-01-11T05:02:01.000Z",
        precision: "second"
      }
    ],
    [
      "active SIM for Otso tod ay at 07:15",
      {
        from: "2026-12-07T06:15:00.000Z",
        to: "2026-12-07T06:16:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Look at the messages she sent on the last Friday of April last year.",
      {
        from: "2025-04-24T22:00:00.000Z",
        to: "2025-04-25T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "how many towers saw it mon,1 sep 25?",
      {
        from: "2025-08-31T22:00:00.000Z",
        to: "2025-09-01T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Search calls one wk and one dy ago please for both phones",
      {
        from: "2026-11-28T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "anything incoming lastweek?",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "What addresses she saved before the 6th of this month?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Lena's sent messages year to date how many",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "befre the start of this week did he send voice messages?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "quarter to dat pull the texts with attachments",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "lastweekend pings?",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Noon to midnight on 2 May, which sites did his laptop reach?",
      {
        from: "2026-05-02T10:00:00.000Z",
        to: "2026-05-02T22:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Please give Tuesday morning last week, 8 am to noon location points",
      {
        from: "2026-12-01T07:00:00.000Z",
        to: "2026-12-01T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Can you check from the 3rd until the 7th inclusive this month for deleted texts?",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "this mornng between six and seven did she use mobile data",
      {
        from: "2026-12-07T05:00:00.000Z",
        to: "2026-12-07T06:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "DECMBER OF THE YEAR BEFORE LAST WAS THAT SIM STILL USED?",
      {
        from: "2024-11-30T23:00:00.000Z",
        to: "2024-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "who left voicemail May 3rd 9pm til 4am next day",
      {
        from: "2026-05-03T19:00:00.000Z",
        to: "2026-05-04T02:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "midnite at the start of 9 May check his wifi network",
      {
        from: "2026-05-08T22:00:00.000Z",
        to: "2026-05-08T22:01:00.000Z",
        precision: "minute"
      }
    ],
    ["who sent Lena the file called Q1 report", "none"],
    [
      "What was his top app on the first full weekend in July 2025?",
      {
        from: "2025-07-04T22:00:00.000Z",
        to: "2025-07-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "during busines hours where was the tablet connecting from",
      { ask: "part-of-day" }
    ],
    [
      "pull her outgoing last satrday 2300 thru sunday 0130",
      {
        from: "2026-12-05T22:00:00.000Z",
        to: "2026-12-06T00:30:00.000Z",
        precision: "minute"
      }
    ],
    [
      "NEW CONTACTS OVER THE YEAR ENDING TODAY?",
      {
        from: "2025-12-07T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "need the browser tab at 1feb2025 12:05:22 GMT",
      {
        from: "2025-02-01T12:05:22.000Z",
        to: "2025-02-01T12:05:23.000Z",
        precision: "second"
      }
    ],
    [
      "any SMS queued to expire within a year from today?",
      {
        from: "2026-12-07T11:00:00.000Z",
        to: "2027-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Which towers show up from, say, the twenty-eighth of April through the second of May last year?",
      {
        from: "2025-04-27T22:00:00.000Z",
        to: "2025-05-02T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "from midnight to now today where has the phone been",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "THIS COMING MIDNIGHT OR THE ONE AFTER ANY SCHEDULED SMS",
      { ask: "alternatives" }
    ],
    [
      "Did the contact saved as Friday call her the day before yesterdy?",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Which devices are in her list on the first of Janury 2025?",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-01-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Numbers added starting last Tues can you list for me?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Give the count of unique callers for his second SIM calendar year-to-date.",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "fri 1may 2026 first voicemail from who?",
      {
        from: "2026-04-30T22:00:00.000Z",
        to: "2026-05-01T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "which downloads started day b4 yesterday",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Try Friday the fifteenth of May twenty twenty-six for that contact change.",
      {
        from: "2026-05-14T22:00:00.000Z",
        to: "2026-05-15T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Return his app logins for the weekend ending Sunday 4 October 2026.",
      {
        from: "2026-10-02T22:00:00.000Z",
        to: "2026-10-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Show accounts opened on the frist day of last year for her",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-01-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Oct.12,2024 how many texts did Karim open?",
      {
        from: "2024-10-11T22:00:00.000Z",
        to: "2024-10-12T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "WHERE WAS HIS TABLET EXACTLY NINE HRS AGO?",
      {
        from: "2026-12-07T02:00:00.000Z",
        to: "2026-12-07T02:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Find missed calls between ten past eight and nine this morning on the work SIM.",
      {
        from: "2026-12-07T07:10:00.000Z",
        to: "2026-12-07T08:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Was it the same phone for the first half of twenty twenty-five?",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Where phone was past 24hours show on map please",
      {
        from: "2026-12-06T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    ["see if she went online in the mornign yesterday", { ask: "part-of-day" }],
    [
      "IDs seen 17mar–19mar remove duplicates",
      {
        from: "2026-03-16T23:00:00.000Z",
        to: "2026-03-19T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "stop Rami's SMS list at 23.59 last nite ok?",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T22:59:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Any calls to her landline this month, on the 5th?",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["Was that her number calling the otherday?", { ask: "vague-period" }],
    [
      "which devices had he paired befor 07:30 today",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T06:30:00.000Z",
        precision: "minute"
      }
    ],
    ["Can I have his texts after work on Tuesday?", { ask: "part-of-day" }],
    [
      "got gaps in the data over the last 6hrs?",
      {
        from: "2026-12-07T05:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Where was her tablet at a quarter to eleven last night?",
      {
        from: "2026-12-06T21:45:00.000Z",
        to: "2026-12-06T21:46:00.000Z",
        precision: "minute"
      }
    ],
    ["Is 2026-05-06.csv in the attachments from Otso?", "none"],
    [
      "Count the missed calls on Sunday of the week before last.",
      {
        from: "2026-11-28T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "missed calls 06 May 26 pls",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "show Bruno's device list as of the end of last thurday",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the wek before last anyone keep trying?",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "Does his location sharing expire tommorow for anyone?",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Can I see Nela's incoming calls for a month ending yesterday?",
      {
        from: "2026-11-06T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "was his spare SIM busy tod ay 08:05–08:40?",
      {
        from: "2026-12-07T07:05:00.000Z",
        to: "2026-12-07T07:40:00.000Z",
        precision: "minute"
      }
    ],
    [
      "any new apps thisyear so far on Lena's cell",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "check logins from the start of the week up to now for Arin",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Locations all mnth minus the 12th, can you do that?",
      { ask: "exclusion" }
    ],
    ["is she on wifi on weeknds or mobile data", { ask: "several-dates" }],
    [
      "Who did he contact yesterday from 2:30 p.m. to a quarter past three that afternoon?",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T14:15:00.000Z",
        precision: "minute"
      }
    ],
    [
      "who texted Lina last thurday 11am-1pm about the train",
      {
        from: "2026-12-03T10:00:00.000Z",
        to: "2026-12-03T12:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Show me number he text in Novmber of year before last most often",
      {
        from: "2024-10-31T23:00:00.000Z",
        to: "2024-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    ["Show her calls this week compared with the week before", "none"],
    ["did Karim go offline overEid again", { ask: "named-period" }],
    [
      "any pings for the watch 11pm on 7june2025 to 1am next day?",
      {
        from: "2025-06-07T21:00:00.000Z",
        to: "2025-06-07T23:00:00.000Z",
        precision: "minute"
      }
    ],
    ["The attachment says part 02/04, which chat did it come from?", "none"],
    [
      "Who had his old number on the final day of last week, Sunday?",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Pull the calls between her landing and the first hotel login",
      { ask: "event-relative" }
    ],
    ["Where phone go before sunrise please", { ask: "event-relative" }],
    ["14h30 which cell was the device on?", { ask: "clock-day" }],
    [
      "any scheduled texts for 2moro at 8 a.m. or did she clear them",
      {
        from: "2026-12-08T07:00:00.000Z",
        to: "2026-12-08T07:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Was the device connected exactly two minutes and thirty seconds ago?",
      {
        from: "2026-12-07T10:57:30.000Z",
        to: "2026-12-07T10:57:31.000Z",
        precision: "second"
      }
    ],
    [
      "what site did she open 18mins ago pls",
      {
        from: "2026-12-07T10:42:00.000Z",
        to: "2026-12-07T10:43:00.000Z",
        precision: "minute"
      }
    ],
    [
      "trace the watch from 00:00 UTC on 1Nov2024 to now",
      {
        from: "2024-11-01T00:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Which contacts messaged her over the weekend of Saturday 9 May 2026?",
      {
        from: "2026-05-08T22:00:00.000Z",
        to: "2026-05-10T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "On which device was she online last Monday at 16h30 please?",
      {
        from: "2026-11-30T15:30:00.000Z",
        to: "2026-11-30T15:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Did he place a call seventy two hous ago exactly?",
      {
        from: "2026-12-04T11:00:00.000Z",
        to: "2026-12-04T11:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Last week on Friday afternoon from half past three to five who called her?",
      {
        from: "2026-12-04T14:30:00.000Z",
        to: "2026-12-04T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls this wek",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-13T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "CONTACTS ADDED ON THE LAST DAY OF 2024?",
      {
        from: "2024-12-30T23:00:00.000Z",
        to: "2024-12-31T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "any calls to Rami last wekeend sat and sun",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "sat.9 nov 2024 grab the messages without attachments",
      {
        from: "2024-11-08T23:00:00.000Z",
        to: "2024-11-09T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Which apps has Eno used since the start of this quarter?",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "DOES HIS ROAMING PASS EXPIRE NEXT CALENDAR YEAR?",
      {
        from: "2026-12-31T23:00:00.000Z",
        to: "2027-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "Who else messaged her on Monday the fourth of May twenty twenty-six?",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "WAS HER SIM ACTIVE WEDS 06 MAY 26?",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "show me her last position from toady pls",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["Any texts to the contact with 04/07 in its alias?", "none"],
    [
      "All websites she has opened this month so far please",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    ["1 Shawal 1445 any outgoing call at all?", { ask: "hijri" }],
    [
      "his contact list a decade ago today any of these names there?",
      {
        from: "2016-12-06T23:00:00.000Z",
        to: "2016-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "18FEB2025 ANY GAPS IN HER DEVICE LOG?",
      {
        from: "2025-02-17T23:00:00.000Z",
        to: "2025-02-18T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Who sent her SMS exactly one hour and ten mintues ago?",
      {
        from: "2026-12-07T09:50:00.000Z",
        to: "2026-12-07T09:51:00.000Z",
        precision: "minute"
      }
    ],
    [
      "H1 2026 TOTAL BY DEVICE PLEASE",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "anyone new in her messages over the past 3 weks?",
      {
        from: "2026-11-16T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "FROM 31DEC2025 THROUGH 2JAN2026 WHERE DID HIS PHONE REGISTER?",
      {
        from: "2025-12-30T23:00:00.000Z",
        to: "2026-01-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["PAST FORTNIGHT VS PREVIOUS FORTNIGHT SAME TOP CONTACT", "none"],
    [
      "Find correspondence sent from his account during the second quarter of 2003.",
      {
        from: "2003-03-31T22:00:00.000Z",
        to: "2003-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Find the last call before half past ten in the mornng",
      { ask: "clock-day" }
    ],
    ["Check if her pinned place is at 3°05′N 7°05′E", "none"],
    [
      "need Sira's location trail for 48hrs leading up to noon today",
      {
        from: "2026-12-05T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "scheduled calls for him nextweek Monday through Friday",
      {
        from: "2026-12-13T23:00:00.000Z",
        to: "2026-12-18T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["does he have a chat with someone named Friday?", "none"],
    ["04 / 05 DID HE LOG IN OR JUST GET AN SMS", { ask: "numeric-order" }],
    [
      "Septmber four years back was this contact there already?",
      {
        from: "2022-08-31T22:00:00.000Z",
        to: "2022-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "any new numbers in the last 48hrs ending at noon yesterday pls",
      {
        from: "2026-12-04T11:00:00.000Z",
        to: "2026-12-06T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "u got anything on that handset since yesterdy at noon?",
      {
        from: "2026-12-06T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "from last montth through this month inclusive how many people got blocked?",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "I need connections for the day six wksago",
      {
        from: "2026-10-25T23:00:00.000Z",
        to: "2026-10-26T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Can you give me his calls for the ten days ending yesterday, incoming as well please?",
      {
        from: "2026-11-26T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "got any reminders to call Otso 2moro?",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "check browser activity from 12 hrs ago until now any uploads",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "anything deleted yday 4.10pm till 4.20pm off her phone?",
      {
        from: "2026-12-06T15:10:00.000Z",
        to: "2026-12-06T15:20:00.000Z",
        precision: "minute"
      }
    ],
    [
      "wknd of 9 May 2026, Sat + Sun any numbers we haven't seen?",
      {
        from: "2026-05-08T22:00:00.000Z",
        to: "2026-05-10T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "did Lena have this device 3 yrs ago in febuary?",
      {
        from: "2023-01-31T23:00:00.000Z",
        to: "2023-02-28T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Give me the missed calls from this time last Thursday until now.",
      {
        from: "2026-12-03T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "pull it all for Nela thru 31 dec 2025 inclusive pls",
      { ask: "from-when" }
    ],
    [
      "for a fortnigt starting tomorrow can we flag her SIM changes?",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-21T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Was he online b4 she sent the photo or was it just a queued reply",
      { ask: "event-relative" }
    ],
    [
      "got any map searches from aprl 2nd?",
      {
        from: "2026-04-01T22:00:00.000Z",
        to: "2026-04-02T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "2pm to 4pm yesterday any calls?",
      {
        from: "2026-12-06T13:00:00.000Z",
        to: "2026-12-06T15:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Show me where her tablet has checked in since half past eight this morning.",
      {
        from: "2026-12-07T07:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    ["before I forget show calls before 5 May this year", { ask: "from-when" }],
    [
      "day first pls, 3/5 - 7/5/2026 missed calls only",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "the first of June this year pull the locations for his tablet",
      {
        from: "2026-05-31T22:00:00.000Z",
        to: "2026-06-01T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "15 years ago today what address was saved for Eno?",
      {
        from: "2011-12-06T23:00:00.000Z",
        to: "2011-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "what was his most used app last qtr",
      {
        from: "2026-06-30T22:00:00.000Z",
        to: "2026-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "THE WEEKEND BEFORE LAST WAS HER SPARE PHONE ONLINE?",
      {
        from: "2026-11-27T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "last night 11pm to 2am who kept texting her",
      {
        from: "2026-12-06T22:00:00.000Z",
        to: "2026-12-07T01:00:00.000Z",
        precision: "minute"
      }
    ],
    ["arond march she changed phones right?", { ask: "vague-period" }],
    [
      "Can see all locations for his car phone Saturday and Sunday of last week?",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Did he add her number during the weekend immediately before this week started?",
      { ask: "several-dates" }
    ],
    [
      "TWO YEARS AND ONE MTH AGO TODAY WAS HIS NUMBER ALREADY SAVED?",
      {
        from: "2024-11-06T23:00:00.000Z",
        to: "2024-11-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Using day.month.year who sent SMS on 6.5.2026?",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "last sun of febuary this year any card app activity?",
      {
        from: "2026-02-21T23:00:00.000Z",
        to: "2026-02-22T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "2025-10-08T04:12:01Z..2025-10-08T04:13:01Z who texted that account?",
      {
        from: "2025-10-08T04:12:01.000Z",
        to: "2025-10-08T04:13:02.000Z",
        precision: "second"
      }
    ],
    ["Can you see a login at six thirty last Friday?", { ask: "bare-hour" }],
    [
      "STARTING MONDAY OF LAST WEEK WHO DID HE RING?",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "where was he at 04May2026 19:00:09Z",
      {
        from: "2026-05-04T19:00:09.000Z",
        to: "2026-05-04T19:00:10.000Z",
        precision: "second"
      }
    ],
    [
      "Who tried calling her earlier this week, from Monday up to now?",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "keep that watch on her device for a wek starting today ok?",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-13T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "did her new phone appear on the 1st day of this mth",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "23:30 ON 28 FEB 2024 TO 00:30 ON 29 FEB 2024 DID HIS SIM REGISTER?",
      {
        from: "2024-02-28T22:30:00.000Z",
        to: "2024-02-28T23:30:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Which of his saved messages are set to disappear within 30days of now?",
      {
        from: "2026-12-07T11:00:00.000Z",
        to: "2027-01-06T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "did Karim send anything the first Monday of May 2026?",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Did both sims connect from exactly 2 wks ago till now?",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Try six months plus a week ago today for the contact export.",
      {
        from: "2026-05-30T22:00:00.000Z",
        to: "2026-05-31T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "WAS THAT NUMBER SAVED ON THE 1ST OF THIS MTH?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "y'day was she using mobile data or wifi?",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["did the phone come back at midnite or stay off", { ask: "clock-day" }],
    [
      "pull location fixes for the past 3days pls",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "need texts 12..14 febuary for Lena",
      {
        from: "2026-02-11T23:00:00.000Z",
        to: "2026-02-14T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "look for that handset in novmber '25 pls",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Device online from 2025-03-10 16:08:00Z until 16:08:03Z same day yes or no?",
      {
        from: "2025-03-10T16:08:00.000Z",
        to: "2025-03-10T16:08:04.000Z",
        precision: "second"
      }
    ],
    [
      "1year and a week ago which phone did he have",
      {
        from: "2025-11-29T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["Contacts since March apart from school holidays?", { ask: "exclusion" }],
    [
      "the 14th this month any new names in her phone?",
      {
        from: "2026-12-13T23:00:00.000Z",
        to: "2026-12-14T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["I need the missed call tagged case 03/04-A", "none"],
    [
      "Who he talk to on the 5th of this month?",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["at nite does his phone hit that tower?", { ask: "part-of-day" }],
    [
      "look at last yr did her number change?",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "who shared photos the wekend of 6–7 June 2026",
      {
        from: "2026-06-05T22:00:00.000Z",
        to: "2026-06-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "get his position an hour and a hlf ago asap",
      {
        from: "2026-12-07T09:30:00.000Z",
        to: "2026-12-07T09:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Identify the account active at 0900 UTC on 13 May 2026.",
      {
        from: "2026-05-13T09:00:00.000Z",
        to: "2026-05-13T09:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "48h ending rght now did he move between towers",
      {
        from: "2026-12-05T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("Every example of the rules file", () => {
  check([
    [
      "calls on 3may",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3may2026",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on may3",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls nov2025",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 3days ago",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls last7days",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls lastweekend",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls yesterday2pm",
      {
        from: "2026-12-06T13:00:00.000Z",
        to: "2026-12-06T13:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 14h30yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls last wk",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls 2 yrs ago",
      {
        from: "2023-12-31T23:00:00.000Z",
        to: "2024-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls last mth",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls last qtr",
      {
        from: "2026-06-30T22:00:00.000Z",
        to: "2026-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls last 3 hrs",
      {
        from: "2026-12-07T08:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls on tues",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on thurs",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls yday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls tday",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2moro",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls tmrw",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls day b4 yesterday",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls w/c 30 nov",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls may 3 thru 7",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the third of may",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the fifteenth of november",
      {
        from: "2026-11-14T23:00:00.000Z",
        to: "2026-11-15T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls twenty-first of may",
      {
        from: "2026-05-20T22:00:00.000Z",
        to: "2026-05-21T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls a couple of days ago",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls several weeks ago", { ask: "vague-period" }],
    [
      "calls lsat week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls las week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls thsi week",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-13T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls 3 dys ago",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2 monts ago",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-10-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2 weeks ag",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls tommorow",
      {
        from: "2026-12-07T23:00:00.000Z",
        to: "2026-12-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls may 3rd-7th",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls May 3 to 7 2026",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the 3rd of last month",
      {
        from: "2026-11-02T23:00:00.000Z",
        to: "2026-11-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the 5th of this month",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on the 15th last month",
      {
        from: "2026-11-14T23:00:00.000Z",
        to: "2026-11-15T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls Wednesday 2 weeks ago",
      {
        from: "2026-11-24T23:00:00.000Z",
        to: "2026-11-25T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls Friday last week",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls Tuesday of the week before last",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-11-24T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the first Monday of May 2026",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the last Friday of last month",
      {
        from: "2026-11-26T23:00:00.000Z",
        to: "2026-11-27T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the week before last",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls month before last",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-10-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls the year before last",
      {
        from: "2023-12-31T23:00:00.000Z",
        to: "2024-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls the weekend before last",
      {
        from: "2026-11-27T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls Friday before last",
      {
        from: "2026-11-26T23:00:00.000Z",
        to: "2026-11-27T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the day before yday",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls a fortnight ago",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the past fortnight",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls for a fortnight",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3 days back",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2 weeks before today",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 5 days prior",
      {
        from: "2026-12-01T23:00:00.000Z",
        to: "2026-12-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls year to date",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls YTD",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls month to date",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls MTD",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls week to date",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls so far this month",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls this year so far",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls earlier this week",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls H1 2026",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls H2 2025",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls the first half of 2025",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls second half of last year",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2025 Q3",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2025-Q3",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls Q3 last year",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls the third quarter of last year",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-09-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls nov",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls in march",
      {
        from: "2026-02-28T23:00:00.000Z",
        to: "2026-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls jan to mar",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls oct-dec",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls Tuesday to Friday",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls mon-wed last week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls after 6pm yesterday",
      {
        from: "2026-12-06T17:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls before 9am on 6 May",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T07:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls from 18:00 on 3 May",
      {
        from: "2026-05-03T16:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls since 9am",
      {
        from: "2026-12-07T08:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 14h30 yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 14h yesterday",
      {
        from: "2026-12-06T13:00:00.000Z",
        to: "2026-12-06T13:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday 0900-1700",
      {
        from: "2026-12-06T08:00:00.000Z",
        to: "2026-12-06T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 2:30 p.m. yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 2.30pm yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls half past 2 pm yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls quarter to 9 am yesterday",
      {
        from: "2026-12-06T07:45:00.000Z",
        to: "2026-12-06T07:46:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls at noon yesterday",
      {
        from: "2026-12-06T11:00:00.000Z",
        to: "2026-12-06T11:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls at midday yesterday",
      {
        from: "2026-12-06T11:00:00.000Z",
        to: "2026-12-06T11:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls from noon to midnight on 2 May",
      {
        from: "2026-05-02T10:00:00.000Z",
        to: "2026-05-02T22:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls midnight to 3am on 2 May",
      {
        from: "2026-05-01T22:00:00.000Z",
        to: "2026-05-02T01:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday 14:00-16:00 UTC",
      {
        from: "2026-12-06T14:00:00.000Z",
        to: "2026-12-06T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls on 6 May at 10:00 GMT",
      {
        from: "2026-05-06T10:00:00.000Z",
        to: "2026-05-06T10:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 09:00 +04:00 yesterday",
      {
        from: "2026-12-06T05:00:00.000Z",
        to: "2026-12-06T05:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls week 23 of 2026",
      {
        from: "2026-05-31T22:00:00.000Z",
        to: "2026-06-07T22:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls wk 49",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls 2026-W23",
      {
        from: "2026-05-31T22:00:00.000Z",
        to: "2026-06-07T22:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls in the 90s",
      {
        from: "1989-12-31T23:00:00.000Z",
        to: "1999-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls the 2010s",
      {
        from: "2009-12-31T23:00:00.000Z",
        to: "2019-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls in 2024",
      {
        from: "2023-12-31T23:00:00.000Z",
        to: "2024-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls during 2019",
      {
        from: "2018-12-31T23:00:00.000Z",
        to: "2019-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls since 2020",
      {
        from: "2019-12-31T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls in '24",
      {
        from: "2023-12-31T23:00:00.000Z",
        to: "2024-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls 2025-11",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 11/2025",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 6.5.2026",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2026-5-6",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 13/5 - 17/5",
      {
        from: "2026-05-12T22:00:00.000Z",
        to: "2026-05-17T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 25/12/2025 to 02/01/2026",
      {
        from: "2025-12-24T23:00:00.000Z",
        to: "2026-01-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 13/05/26",
      {
        from: "2026-05-12T22:00:00.000Z",
        to: "2026-05-13T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 6 May 26",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 1.5 years ago",
      {
        from: "2025-06-06T22:00:00.000Z",
        to: "2025-06-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the last 1.5 hours",
      {
        from: "2026-12-07T09:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 2.5 days ago",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-04T23:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls on 4 and 5 May",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-05T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the 4th and the 5th",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls next week",
      {
        from: "2026-12-13T23:00:00.000Z",
        to: "2026-12-20T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls next month",
      {
        from: "2026-12-31T23:00:00.000Z",
        to: "2027-01-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls next quarter",
      {
        from: "2026-12-31T23:00:00.000Z",
        to: "2027-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls next year",
      {
        from: "2026-12-31T23:00:00.000Z",
        to: "2027-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    ["calls half past three yesterday", { ask: "bare-hour" }],
    ["calls quarter to 9 on Friday", { ask: "bare-hour" }],
    ["calls at 5.30 on 3 May", { ask: "bare-hour" }],
    ["calls at midnight on 2 May", { ask: "part-of-period" }],
    ["calls end of last quarter", { ask: "part-of-period" }],
    ["calls start of last month", { ask: "part-of-period" }],
    ["calls end of the year", { ask: "part-of-period" }],
    ["calls FY25", { ask: "named-period" }],
    ["calls this fiscal year", { ask: "named-period" }],
    ["calls 2 and a half weeks ago", { ask: "unread" }],
    ["calls half a month ago", { ask: "unread" }],
    ["calls a few days back", { ask: "vague-period" }],
    ["calls a while back", { ask: "vague-period" }],
    ["calls some time last year", { ask: "vague-period" }],
    ["calls this morning", { ask: "part-of-day" }],
    ["calls yesterday evening", { ask: "part-of-day" }],
    ["calls tonight", { ask: "part-of-day" }],
    ["calls 2024", { ask: "unread" }],
    ["calls 20260506", { ask: "unread" }],
    ["calls since Monday", { ask: "weekday-today" }],
    ["sms from Sunday Brightwell", "none"],
    ["texts to Friday Fernhill", "none"],
    ["Monday.com account activity", "none"],
    ["contact saved as Friday", "none"],
    ["3/4 of contacts", "none"],
    ["1/2 of the calls", "none"],
    ["50/50 split of sms", "none"],
    ["1-2 sims", "none"],
    ["score 3-5 contacts", "none"],
    ["2 out of 3 calls", "none"],
    ["duration 2:30", "none"],
    ["calls longer than 1:30", "none"],
    ["a 2:15 call", "none"],
    ["devices moving at 30 km/h", "none"],
    ["account 12-05-77 calls", "none"],
    [
      "calls on 3 May 2026 10 times",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls a fortnight ago today",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls two years and one month ago today",
      {
        from: "2024-11-06T23:00:00.000Z",
        to: "2024-11-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls six months plus a week ago",
      {
        from: "2026-05-30T22:00:00.000Z",
        to: "2026-05-31T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls for a week starting today",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-13T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 5 days ending Friday",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the 3 days up to 6 May",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 48h ending right now",
      {
        from: "2026-12-05T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls from the start of last week through the end of this week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-13T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls from March through May of last year",
      {
        from: "2025-02-28T23:00:00.000Z",
        to: "2025-05-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls from last month through this month",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-12-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls since the start of this quarter",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls before the start of this week",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls up to and including last Friday",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls between now and noon tomorrow",
      {
        from: "2026-12-07T11:00:00.000Z",
        to: "2026-12-08T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls from midnight to now",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls up to now",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls last night at 11pm",
      {
        from: "2026-12-06T22:00:00.000Z",
        to: "2026-12-06T22:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls this morning at 7:15",
      {
        from: "2026-12-07T06:15:00.000Z",
        to: "2026-12-07T06:16:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls tonight from 8 to 10pm",
      {
        from: "2026-12-07T19:00:00.000Z",
        to: "2026-12-07T21:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls yesterday evening at 18:30",
      {
        from: "2026-12-06T17:30:00.000Z",
        to: "2026-12-06T17:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 0900 to 1700 last Monday",
      {
        from: "2026-11-30T08:00:00.000Z",
        to: "2026-11-30T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls last Thursday 11am-1pm",
      {
        from: "2026-12-03T10:00:00.000Z",
        to: "2026-12-03T12:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 14:30 yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls from 10pm yesterday till 4am the next day",
      {
        from: "2026-12-06T21:00:00.000Z",
        to: "2026-12-07T03:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 3 hours ago",
      {
        from: "2026-12-07T08:00:00.000Z",
        to: "2026-12-07T08:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 20 mins ago",
      {
        from: "2026-12-07T10:40:00.000Z",
        to: "2026-12-07T10:41:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls since 2 hours ago",
      {
        from: "2026-12-07T09:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls over the 2 hours up to now",
      {
        from: "2026-12-07T09:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls the weekend of 9 May",
      {
        from: "2026-05-08T22:00:00.000Z",
        to: "2026-05-10T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the weekend of 6-7 June 2026",
      {
        from: "2026-06-05T22:00:00.000Z",
        to: "2026-06-07T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the first full weekend of May 2026",
      {
        from: "2026-05-01T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 1 sep 25",
      {
        from: "2025-08-31T22:00:00.000Z",
        to: "2025-09-01T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 06 May 26",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the last day of 2025",
      {
        from: "2025-12-30T23:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the first day of last week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the fifteenth of May twenty twenty-six",
      {
        from: "2026-05-14T22:00:00.000Z",
        to: "2026-05-15T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls as of 3 May", { ask: "from-when" }],
    [
      "calls in two weeks",
      {
        from: "2026-12-20T23:00:00.000Z",
        to: "2026-12-21T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 3 days from now",
      {
        from: "2026-12-09T23:00:00.000Z",
        to: "2026-12-10T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls over the next 2 weeks",
      {
        from: "2026-12-07T11:00:00.000Z",
        to: "2026-12-21T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls within a year from today",
      {
        from: "2026-12-07T11:00:00.000Z",
        to: "2027-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls Oct.12,2024",
      {
        from: "2024-10-11T22:00:00.000Z",
        to: "2024-10-12T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls 04 / 05 / 2026", { ask: "numeric-order" }],
    [
      "calls 12..14 February",
      {
        from: "2026-02-11T23:00:00.000Z",
        to: "2026-02-14T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls sat.9 nov 2024",
      {
        from: "2024-11-08T23:00:00.000Z",
        to: "2024-11-09T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["calls not including today", { ask: "exclusion" }],
    ["calls except Sunday", { ask: "exclusion" }],
    ["calls all month minus the 12th", { ask: "exclusion" }],
    ["calls since March apart from school holidays", { ask: "exclusion" }],
    ["calls every Friday", { ask: "several-dates" }],
    ["calls each Monday morning", { ask: "several-dates" }],
    ["calls on weekends", { ask: "several-dates" }],
    ["calls every 2nd Tuesday", { ask: "several-dates" }],
    ["calls three weeks or maybe four weeks ago", { ask: "alternatives" }],
    ["calls this coming midnight or the one after", { ask: "alternatives" }],
    ["calls around lunchtime last Friday", { ask: "part-of-day" }],
    ["calls in the morning yesterday", { ask: "part-of-day" }],
    ["calls after work on Tuesday", { ask: "part-of-day" }],
    ["calls yesterday at five", { ask: "bare-hour" }],
    ["calls a whlie ago", { ask: "vague-period" }],
    ["calls recentley", { ask: "vague-period" }],
    ["calls arond march", { ask: "vague-period" }],
    ["calls on weeknds", { ask: "several-dates" }],
    [
      "calls during Ramdan",
      {
        from: "2026-02-17T23:00:00.000Z",
        to: "2026-03-19T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["attachment Last Friday.wav", "none"],
    ["Is 2026-05-06.csv in the attachments", "none"],
    ["the file called Q1 report", "none"],
    ["SIM label is 13-05-26-B", "none"],
    ["someone named Friday", "none"],
    ["was the device still in 6th of October City", "none"],
    ["did the audio drop after 00:45 of talk time", "none"],
    ["pinned place is at 3°05′N 7°05′E", "none"],
    ["the attachment says part 02/04", "none"],
    ["alias 04/07", "none"],
    ["the score from the third quarter of the match", "none"],
    ["before I forget show calls", "none"],
    ["How did calls change compared with the previous week?", "none"],
    ["Calls this week versus the week before", "none"]
  ]);
});

describe("Lead-in words and the self-audit findings", () => {
  check([
    [
      "Show the busiest cell during the last 12 hours",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls in the last 6 hours",
      {
        from: "2026-12-07T05:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls over the last 12 hours",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls within the last 12 hours",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls for the last 12 hours",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls across the last 12 hours",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls throughout the last 12 hours",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls during the past 2 hours",
      {
        from: "2026-12-07T09:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls during the last 3 days",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["Who scored in the match about the first quarter of the match", "none"],
    ["goals in the second half of the game", "none"],
    ["calls about the first of May", { ask: "vague-period" }],
    ["calls around the first of May", { ask: "vague-period" }],
    [
      "Calls Tuesday Of The Week Before Last",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-11-24T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls The First Monday Of May 2026",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls The Last Friday Of Last Month",
      {
        from: "2026-11-26T23:00:00.000Z",
        to: "2026-11-27T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls November Two Years Ago",
      {
        from: "2024-10-31T23:00:00.000Z",
        to: "2024-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Calls From 1 May Onwards",
      {
        from: "2026-04-30T22:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Last Friday Who Did Lena Actually Ring",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["SMS FROM SUNDAY BRIGHTWELL", "none"],
    ["TEXTS TO FRIDAY FERNHILL", "none"],
    ["SIM LABEL IS 13-05-26-B", "none"],
    ["WAS THE DEVICE STILL IN 6TH OF OCTOBER CITY", "none"],
    ["calls nov 10 times", { ask: "unread" }],
    [
      "calls in march 10 times",
      {
        from: "2026-02-28T23:00:00.000Z",
        to: "2026-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    ["calls last december 10 times", { ask: "unread" }],
    ["calls since nov 10 times", { ask: "unread" }],
    [
      "calls yesterday 0900-1700 10 times",
      {
        from: "2026-12-06T08:00:00.000Z",
        to: "2026-12-06T16:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls 2025-11 10 times",
      {
        from: "2025-10-31T23:00:00.000Z",
        to: "2025-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls 2026-5-6 10 times",
      {
        from: "2026-05-05T22:00:00.000Z",
        to: "2026-05-06T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls on 13-05-2026 10 times",
      {
        from: "2026-05-12T22:00:00.000Z",
        to: "2026-05-13T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2023-2025 10 times",
      {
        from: "2022-12-31T23:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls on the twelfth 10 times",
      {
        from: "2026-11-11T23:00:00.000Z",
        to: "2026-11-12T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls wk 49 with Ali Hassan",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls yday 10 times",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls since yday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls lst wk",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls lsat wk",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls 2 wks ag",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls 2weeks ag",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-23T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls the past fotrnight",
      {
        from: "2026-11-23T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "calls qurater to 9 am yesterday",
      {
        from: "2026-12-06T07:45:00.000Z",
        to: "2026-12-06T07:46:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls for march",
      {
        from: "2026-02-28T23:00:00.000Z",
        to: "2026-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "calls over 14:30 yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T13:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls over 09:00 +04:00 yesterday",
      {
        from: "2026-12-06T05:00:00.000Z",
        to: "2026-12-06T05:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls over 1hr 15mins ago",
      {
        from: "2026-12-07T09:45:00.000Z",
        to: "2026-12-07T09:46:00.000Z",
        precision: "minute"
      }
    ],
    [
      "calls over 48hrs leading up to noon today",
      {
        from: "2026-12-05T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    ["Which places are new for Otso compared with the previous week?", "none"],
    ["Where was Otso observed that was not seen in the week before?", "none"],
    ["Did Otso's top contacts change compared with the previous week?", "none"],
    ["How did the call volume change against the period before?", "none"],
    ["calls in the month before that", "none"],
    [
      "calls the week before last",
      {
        from: "2026-11-22T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "week"
      }
    ],
    ["On which weekdays was Otso most active?", "none"],
    [
      "Could you tell me Otso's busiest hour from 4 to 10 May 2026?",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-10T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Which hour had the most recorded activity for Otso from 4 to 10 May 2026?",
      {
        from: "2026-05-03T22:00:00.000Z",
        to: "2026-05-10T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["What time of day does he call most?", "none"],
    [
      "calls per day last week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "calls by month in 2025",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "calls by hour of the day yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "daily average of calls last month",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "month"
      }
    ],
    ["on which days did he travel", "none"],
    ["calls each Monday", { ask: "several-dates" }],
    ["calls every Friday", { ask: "several-dates" }],
    ["Keep the same instants, but use UTC for the hours.", "none"],
    [
      "calls at 10:00 UTC yesterday",
      {
        from: "2026-12-06T10:00:00.000Z",
        to: "2026-12-06T10:01:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

const RESOLVING = [
  "calls yesterday",
  "CALLS YESTERDAY",
  "sms yesterdy",
  "calls yestarday from him",
  "who called yday",
  "texts today",
  "calls tday",
  "calls the day before yesterday",
  "calls day before yesterday",
  "calls day b4 yesterday",
  "calls tomorrow",
  "calls tommorow",
  "calls tomorow",
  "calls 2moro",
  "calls the day after tomorrow",
  "calls day after tmrw",
  "calls last week",
  "calls last wek",
  "calls lsat week",
  "calls last weke",
  "calls las week",
  "calls lst week",
  "calls last wk",
  "calls this week",
  "calls thsi week",
  "calls previous week",
  "calls the week before last",
  "calls week before last week",
  "calls last month",
  "calls last mnth",
  "calls last mth",
  "calls this month",
  "calls the month before last",
  "calls last year",
  "calls last yr",
  "calls this year",
  "calls the year before last",
  "calls previous month",
  "calls last quarter",
  "calls last qtr",
  "calls this quarter",
  "calls last weekend",
  "calls lastweekend",
  "calls the weekend before last",
  "calls next week",
  "calls next month",
  "calls next year",
  "calls on friday",
  "calls friday",
  "calls fri",
  "calls on tues",
  "calls wed",
  "calls on thurs",
  "calls sat",
  "calls on sunday",
  "calls on tuesday",
  "calls on wednesday",
  "calls on thursday",
  "calls on saturday",
  "calls last friday",
  "calls las friday",
  "calls last monday",
  "calls last sunday",
  "calls this friday",
  "calls this monday",
  "calls this wednesday",
  "calls on satruday",
  "calls wednsday",
  "calls on thurday",
  "calls fridya",
  "calls on Tuesday last week",
  "calls friday last week",
  "calls on wednesday 2 weeks ago",
  "calls monday last week",
  "calls friday before last",
  "calls thursday 30 april",
  "calls thu 30 apr 2026",
  "calls on sat 5 dec",
  "calls on 6 May 2026",
  "calls on 6th of may 2026",
  "calls may 6th 2026",
  "calls 2026-05-06",
  "calls on 3 may",
  "calls on 3may",
  "calls 3may2026",
  "calls on may3",
  "calls 06may2026",
  "calls on the 3rd of may",
  "calls may 3rd",
  "calls may the 3rd",
  "calls on 3rd may",
  "calls on the third of may",
  "calls on 3 May, 2026",
  "calls on May 3, 2026",
  "calls on 25 dec",
  "calls on 7 dec",
  "calls on 8 dec",
  "calls on 25 december 2026",
  "calls on 1 jan 2030",
  "calls on 4 july 1976",
  "calls 3 novmber 2026",
  "calls novmber 3 2026",
  "calls on 3 novembre 2026",
  "calls on 15 nov",
  "calls on nov 15",
  "calls nov the 15th",
  "calls on the fifteenth of november",
  "calls on 15.11.2026",
  "calls on feb 29",
  "calls on the 5th",
  "calls on the 3rd",
  "calls on the 3d",
  "calls on the 1st",
  "calls on the 7th",
  "calls on the 12th",
  "calls on the 21st",
  "calls on the 22nd",
  "calls on the 30th",
  "calls on the 31st",
  "calls on the twelfth",
  "calls on the 3rd of last month",
  "calls the 3rd last month",
  "calls on the 5th of this month",
  "calls on the 15th of last month",
  "calls on the 1st of the month",
  "calls the last day of march 2026",
  "calls on the first day of june",
  "calls the last day of feb",
  "calls the last day of last month",
  "calls the first day of this month",
  "calls on the first monday of may",
  "calls last tuesday of november",
  "calls the second friday of oct 2026",
  "calls in april 2026",
  "calls during march 2026",
  "calls in 2025",
  "texts during 2024",
  "calls in nov",
  "calls nov",
  "calls in november",
  "calls in december",
  "calls in sept",
  "calls in sep 2025",
  "calls sept '25",
  "calls in feb",
  "calls in febuary 2026",
  "calls in decmber",
  "calls in agust 2026",
  "calls jnauary 2026",
  "calls in Juli 2026",
  "calls in 1999",
  "calls back in 2003",
  "calls in 2027",
  "calls in the 90s",
  "calls in '25",
  "calls nov2025",
  "calls in november2025",
  "calls 11/2025",
  "calls 2025-11",
  "calls in november 2 years ago",
  "calls on november 2 years ago",
  "calls november two years ago",
  "calls nov 2 yrs ago",
  "calls march 3 years ago",
  "calls 5 march two years ago",
  "calls the 5th of march two years ago",
  "calls in may last year",
  "calls may of last year",
  "calls in may last yr",
  "calls december last year",
  "calls last november",
  "calls last december",
  "calls last may",
  "calls 3 may last year",
  "calls on 3 may 2 years ago",
  "calls in june a year ago",
  "calls june 1 year ago",
  "calls in july three years back",
  "calls in march this year",
  "calls on 3 may this year",
  "calls in november of the year before last",
  "calls 3 days ago",
  "calls 3days ago",
  "calls3 days ago",
  "calls three days ago",
  "calls 3 dys ago",
  "calls 3 dayz ago",
  "calls 2 weeks ago",
  "calls two weeks ago",
  "calls 2 weeks ag",
  "calls 2 wks ago",
  "calls 2wks ago",
  "calls a week ago",
  "calls one week ago",
  "calls 1 week ago",
  "calls 1 wk ago",
  "calls twenty one days ago",
  "calls twenty-one days ago",
  "calls a hundred days ago",
  "calls 100 days ago",
  "calls 365 days ago",
  "calls a day ago",
  "calls 2 months ago",
  "calls two months ago",
  "calls 2 monts ago",
  "calls a month ago",
  "calls 18 months ago",
  "calls 2 mths ago",
  "calls 1 quarter ago",
  "calls 4 quarters ago",
  "calls 13 quarters ago",
  "calls two quarters ago",
  "calls a year ago",
  "calls 1 yaer ago",
  "calls 3 years ago",
  "calls 3 yrs ago",
  "calls a decade ago",
  "calls 5 decades ago",
  "calls two decades ago",
  "calls 1 year and a week ago",
  "calls 1 year and 1 week ago",
  "calls a year and a week ago",
  "calls 1 year 1 week ago",
  "calls 2 months and 3 days ago",
  "calls 2 months 3 days ago",
  "calls two months and three days ago",
  "calls 2 years and 3 months ago",
  "calls a year and 2 days ago",
  "calls 6 weeks and 2 days ago",
  "calls 1 week and 2 days ago",
  "calls 3 weeks, 4 days ago",
  "calls a month and a week ago",
  "calls 1 year, 2 months and 3 days ago",
  "calls 1yr 2mths ago",
  "calls a year and a half ago",
  "calls 1 and a half years ago",
  "calls 1.5 years ago",
  "calls a fortnight ago",
  "calls a couple of weeks ago",
  "calls a couple weeks ago",
  "calls 3 days back",
  "calls 3 days before today",
  "calls 1 month 2 weeks ago",
  "calls 1 year and a quarter ago",
  "calls 3 weeks ago on friday",
  "calls last 7 days",
  "calls last7days",
  "calls last seven days",
  "calls past 3 days",
  "calls the past week",
  "calls in the past week",
  "calls last 2 weeks",
  "calls the last two weeks",
  "calls last 2 months",
  "calls past 3 months",
  "calls over the last 6 months",
  "calls past 12 months",
  "calls in the last 2 years",
  "calls last 30 days",
  "calls last 30 dyas",
  "calls trailing 30 days",
  "calls the past year",
  "calls past yr",
  "calls for a month",
  "calls over two weeks",
  "calls for the past 3 days",
  "calls within a year",
  "calls over the past fortnight",
  "calls in the last fortnight",
  "calls last couple of days",
  "calls last 10 days only",
  "calls in the past 90 days",
  "calls last 24 hours",
  "calls the past 90 minutes",
  "calls last 3 hours",
  "calls last 3 hrs",
  "calls last 48h",
  "calls in the past hour",
  "calls last 30 mins",
  "calls the last half hour",
  "calls last 1.5 hours",
  "calls year to date",
  "calls ytd",
  "calls so far this month",
  "calls mtd",
  "calls so far this year",
  "calls earlier this week",
  "calls earlier this month",
  "calls H1 2026",
  "calls in the first half of 2025",
  "calls second half of 2025",
  "calls 2H 2025",
  "calls Q1 2026",
  "calls q1 2026",
  "calls in the first quarter of 2026",
  "calls Q3 2025",
  "calls 2025 Q3",
  "calls 2025-Q3",
  "calls q4",
  "calls in q1",
  "calls third quarter of last year",
  "calls from 1 May to 5 May",
  "calls 4-10 May 2026",
  "calls between Apr 20 and Apr 26 2026",
  "calls between apr 20 and apr 26",
  "calls 3-5 may",
  "calls 3 - 5 may",
  "calls 3–5 may",
  "calls 3 to 5 may",
  "calls may 3 thru 7",
  "calls may 3 through 7",
  "calls may 3-7",
  "calls may 3rd-7th",
  "calls 3rd to 7th may",
  "calls from the 3rd to the 7th of may",
  "calls 1st–5th nov",
  "calls nov 1 - nov 5 2025",
  "calls 13/5 - 17/5",
  "calls 13/05/2026-17/05/2026",
  "calls from 28 dec to 3 jan",
  "calls from 1 dec to 10 dec",
  "calls from 3 may till 9 may",
  "calls 3 may until 9 may",
  "calls from 3 may - 9 may",
  "calls 30 apr to 2 may",
  "calls from 30 april to 2 may 2025",
  "calls from the 3rd until friday",
  "calls from last monday to wednesday",
  "calls mon-wed last week",
  "calls tuesday to friday",
  "calls from march to may 2026",
  "calls jan to mar",
  "calls oct-dec",
  "calls nov 2025 to feb 2026",
  "calls between 2024 and 2025",
  "calls 2023-2025",
  "calls from 2020 to 2022",
  "calls 4 and 5 may",
  "calls 1.5. to 5.5.",
  "calls since 3 may",
  "calls since may 3rd",
  "calls from 1 may onwards",
  "calls since friday",
  "calls since yesterday",
  "calls since the 1st",
  "calls since 20 dec",
  "calls since nov",
  "calls since last week",
  "calls since 9am",
  "calls from 3 may until now",
  "calls until 3 dec",
  "calls up to 3 dec",
  "calls before 3 dec",
  "calls up to yesterday",
  "calls the week of 27 april",
  "calls week of 3 dec",
  "calls the week of 29 april 2026",
  "calls w/c 30 nov",
  "calls wk 48",
  "calls in week 48 of 2026",
  "calls on 7 May between 14:00 and 16:30",
  "calls on 2 may from 8am to 11am",
  "calls yesterday between 2pm and 4pm",
  "calls yesterday 2-4pm",
  "calls yesterday 2pm-4pm",
  "calls yesterday 2pm - 4pm",
  "calls yesterday from 2 pm to 4 pm",
  "calls yesterday 11am-1pm",
  "calls yesterday between noon and 2pm",
  "calls yesterday from 0900 to 1700",
  "calls yesterday 0900-1700",
  "calls yesterday 09:00–17:00",
  "calls yesterday 14h-16h",
  "calls yesterday 14h30-16h",
  "calls today 9-11am",
  "calls yesterday from 10pm till 2am",
  "calls yesterday from 22:00 to 03:00",
  "calls on 8 May from 22:00 to 03:00",
  "calls from 22:00 on 8 may to 03:00 on 9 may",
  "calls at 14:30 on 6 may",
  "calls on 6 may 2026 at 14:30",
  "calls on 3 may at 14h30",
  "calls 3 may 14h30",
  "calls yesterday at 2:30 p.m.",
  "calls yesterday at 2:30pm",
  "calls today at 5pm",
  "calls yesterday at noon",
  "calls at noon yesterday",
  "calls yesterday2pm",
  "calls 14h30yesterday",
  "calls yesterday at half past 3pm",
  "calls yesterday after 6pm",
  "calls today before 9am",
  "calls at 14.30 on 6 may",
  "calls yesterday 14:00-16:00 UTC",
  "calls on 6 may at 10:00 GMT",
  "calls from 2026-05-04T19:00:00Z to 2026-05-04T19:00:09Z",
  "calls between 2026-05-04T19:00:00Z and 2026-05-04T19:00:09Z",
  "calls on 29 march 2026 between 1am and 4am",
  "calls on 29 march 2026",
  "calls on 25 october 2026",
  "calls on 25 oct 2026 from 1am to 4am",
  "calls on 30 march 2025 from 00:00 to 06:00",
  "calls on 26 oct 2025",
  "calls yesterday and today",
  "calls on 13/05/2026",
  "calls on 2026/05/13",
  "calls on 05/13/2026",
  "calls on 2026-5-6",
  "calls on 13.05.26",
  "calls 6.5.2026",
  "calls on 25/11",
  "calls on 13-05-2026",
  "calls 13/5/26",
  "calls 25/12/2025 to 02/01/2026",
  "calls to 0612345678 yesterday",
  "top 3 contacts last month",
  "calls with 5 contacts on 3 may",
  "calls longer than 5 min last week",
  "imei 356938035643809 last 7 days",
  "top 10 numbers in 2025",
  "2nd sim calls on 3 may",
  "calls from +33 6 12 34 56 78 since 1 nov",
  "last 3 calls yesterday",
  "first call on 3 may 2026",
  "calls over 30 mins in q1 2026",
  "5 longest calls last wk",
  "calls 3 may 2026 imsi 208150123456789",
  "calls on 3 may 2026 10 times",
  "devices with 2 sims last month",
  "calls on 3 may 2026 2 hrs long",
  "calls on 3 may 2026 lasting 2 hours",
  "YTD ANY NEW HANDSETS FOR HIM?",
  "Did she switch towers between nine last Friday evening and six the following morning?",
  "three wks frm today does her tracker subscription still work?",
  "Which SIM he used in the quarter 13 quarters ago?",
  "did Karim call 2 months and 3days ago or is that entry a text?",
  "Was device same in the mth before last?",
  "need the cell ID at 12am sharp this mornng",
  "last yr on octber 17 who did Bruno block",
  "check her DMs 1may 14h30 to 15h00 pls",
  "Go to the sixth of May twenty twenty-six and read me the first sender.",
  "was she roaming a fortnigt ago today",
  "nxt quarter how many of her device certificates expire",
  "two decdes ago today any signup email for Otso in there",
  "is Rami's message scheduled for 8am 2moro?",
  "which sim was online 4 days n 6 hours ago exactly?",
  "today who texted first, her or Lena?",
  "Did he receive any international calls exactly two weeks ago?",
  "31st octber where's the last ping?",
  "show Arin’s browser history for a month up to now",
  "MONDAY OF LASTWEEK DID SHE GO ONLINE AT ALL?",
  "any texts tues this wk that he never opened?",
  "NEED HER PHONE LOCATIONS 0900 TO 1700 LAST MONDAY",
  "yesterdy geotagged uploads?",
  "Group the location fixes from the start of last week through the end of this week by handset.",
  "Did the SIM register on 13/05/2026?",
  "Check his wifi lastnight ten pm up to two this morning please",
  "lastday of novmber 2025 who was his last caller",
  "Give me his location pings from eleven last night until, let's say, one this morning.",
  "who called 11.45pm yesterdy till 12.10am today pls",
  "Which contacts first appeared last month?",
  "10pm tonite to 1am tomorrow any scheduled texts for Karim?",
  "frm Jan 1 2025 onwards pull first appearances in her address book",
  "WAS HE STILL ON THAT CALL AT NOON LAST FRIDAY?",
  "anyone new on her block list july thru septmber 2025?",
  "Bring up the calls from the day before yesterday through yesterday in one list.",
  "any texts from Eno since 3 May?",
  "any texts from the old phone may last yr?",
  "unique towers month to date?",
  "Which contacts were on the handset a year and a half ago today?",
  "deleted texts on 3 May?",
  "was that handset hers a year n 2wks ago too",
  "has she sent him anything since 9pm last nite",
  "Anything from the spare SIM on the 6th of May?",
  "Which handset placed the first call the day before yesterday?",
  "anything since 30mins ago from his tablet?",
  "look at Tues, 5 May 2026, any replies from Bruno?",
  "who got her voicemail the 8th of june lastyear",
  "so far this mnth anyone new in his contacts?",
  "Which texts are set for deletion between now and noon tomorrow?",
  "pin her location at 3 pm sharp on the 1st of last mth",
  "any of these chats start in 2024?",
  "Go to the day three weeks and two days ago and read the first text.",
  "handset network 3daysago?",
  "List the contacts she added on the second-to-last day of 2024.",
  "browser log 1hr 15mins ago exactly anything loaded?",
  "Which of her scheduled messages will go out next month?",
  "anyone text Bruno a couple of weeks ago today?",
  "Which contact he add 4th of Febuary 2026?",
  "Which sites did he open over the six hours up to now please?",
  "up to last Fri inclusive who was her most dialled contact",
  "LAST 90 MINTUES WHO KEPT RINGING?",
  "EVER SEEN THAT CONTACT BEFORE YESTERDAY?",
  "Take me to the date a month ago in her text history.",
  "Going back through his cell history, where did he stay over the two weeks ending yesterday?",
  "Which contacts did he actually reply to over the past fortnight?",
  "whats his screen time week todate",
  "aprill 2001 was her email address already in his contacts?",
  "Pull the location history from March through May of last year for both devices.",
  "want all his SMS b4 noon yesterdy",
  "List tower changes on the first day of last week, Monday.",
  "Need the number of missed calls this mnth",
  "yesterday at noon was Lina's phone roaming?",
  "Read off the blocked callers for today please.",
  "any reminders on his phone due in two weeks?",
  "YESTERADY DID BRUNO ANSWER ANYONE?",
  "Pull the device list for 07.08.26 please",
  "last wkend roaming?",
  "15aug incoming SMS",
  "Do we have any calls from his home line in the first half of 1987?",
  "6may26 at 3am which of his phones was on?",
  "need the browser entries for 20 novmber 2025",
  "anything from Otso May 3 thru 7 or total silence?",
  "WHO CALLED HIS OFFICE ON 4 JULY 1989?",
  "Which numbers appeared in her records up to and including last Friday?",
  "was the device still in 6th of October City yday",
  "2026-01-10T23:10:01-05:00 thru 2026-01-11T00:02:00-05:00 just her outgoing pls",
  "last friday who did Lena actually ring",
  "active SIM for Otso tod ay at 07:15",
  "Look at the messages she sent on the last Friday of April last year.",
  "last novmber how often did she change towers",
  "how many towers saw it mon,1 sep 25?",
  "Search calls one wk and one dy ago please for both phones",
  "anything incoming lastweek?",
  "Are any SMS drafts queued for the day after tomorrow?",
  "Otso's call list last weekend please",
  "What addresses she saved before the 6th of this month?",
  "Lena's sent messages year to date how many",
  "befre the start of this week did he send voice messages?",
  "Which places he visit between Apr 20 and Apr 26 inclusive?",
  "Device list for 5 March two years ago please",
  "on 20 Decmber this year any SMS queued for Nela",
  "quarter to dat pull the texts with attachments",
  "lastweekend pings?",
  "Where phone was thurday 29 Feb 2024?",
  "Noon to midnight on 2 May, which sites did his laptop reach?",
  "Please give Tuesday morning last week, 8 am to noon location points",
  "Can you check from the 3rd until the 7th inclusive this month for deleted texts?",
  "Any SMS from him at 2025-06-01 09:30:05 UTC exactly?",
  "Which handset was active on 6 May 2026?",
  "this mornng between six and seven did she use mobile data",
  "Read the sender names for the Wednesday of this week, starting at the top.",
  "DECMBER OF THE YEAR BEFORE LAST WAS THAT SIM STILL USED?",
  "who left voicemail May 3rd 9pm til 4am next day",
  "midnite at the start of 9 May check his wifi network",
  "What was his top app on the first full weekend in July 2025?",
  "pull her outgoing last satrday 2300 thru sunday 0130",
  "NEW CONTACTS OVER THE YEAR ENDING TODAY?",
  "3-5 May both sims?",
  "need the browser tab at 1feb2025 12:05:22 GMT",
  "any SMS queued to expire within a year from today?",
  "Which towers show up from, say, the twenty-eighth of April through the second of May last year?",
  "from midnight to now today where has the phone been",
  "Which app used data between 2025-08-09T03:15:00+05:30 and 2025-08-09T03:15:30+05:30?",
  "Any internet activity on 8 May from 22:00 to 03:00 for Otso?",
  "Did the contact saved as Friday call her the day before yesterdy?",
  "Which devices are in her list on the first of Janury 2025?",
  "Numbers added starting last Tues can you list for me?",
  "Give the count of unique callers for his second SIM calendar year-to-date.",
  "fri 1may 2026 first voicemail from who?",
  "Can you recover his sent messages for 1 January of the previous year?",
  "which downloads started day b4 yesterday",
  "Try Friday the fifteenth of May twenty twenty-six for that contact change.",
  "Return his app logins for the weekend ending Sunday 4 October 2026.",
  "Show accounts opened on the frist day of last year for her",
  "Oct.12,2024 how many texts did Karim open?",
  "WHERE WAS HIS TABLET EXACTLY NINE HRS AGO?",
  "Find missed calls between ten past eight and nine this morning on the work SIM.",
  "Was it the same phone for the first half of twenty twenty-five?",
  "from march to may inclusive only need his top caller",
  "Where phone was past 24hours show on map please",
  "IDs seen 17mar–19mar remove duplicates",
  "stop Rami's SMS list at 23.59 last nite ok?",
  "Any calls to her landline this month, on the 5th?",
  "Q1 2026 did both sims see traffic",
  "Which phone carrier has him listed in the year 2000?",
  "2026-07-21T11:00:00+04:00 WHICH SIM WAS REGISTERED?",
  "Which contacts did he add in April 2026?",
  "Which numbers did he call in November 2 years ago?",
  "which devices had he paired befor 07:30 today",
  "was Eno online 2024-12-31T23:59:59Z pls",
  "got gaps in the data over the last 6hrs?",
  "Where was her tablet at a quarter to eleven last night?",
  "Count the missed calls on Sunday of the week before last.",
  "missed calls 06 May 26 pls",
  "show Bruno's device list as of the end of last thurday",
  "calls the wek before last anyone keep trying?",
  "Does his location sharing expire tommorow for anyone?",
  "Can I see Nela's incoming calls for a month ending yesterday?",
  "was his spare SIM busy tod ay 08:05–08:40?",
  "Which of his numbers appeared in the archived directories in 1999?",
  "any new apps thisyear so far on Lena's cell",
  "yesterdy 7am to 8am did either SIM pick up a call",
  "check logins from the start of the week up to now for Arin",
  "Who did he contact yesterday from 2:30 p.m. to a quarter past three that afternoon?",
  "Who rang her on the last day of February 2026?",
  "who texted Lina last thurday 11am-1pm about the train",
  "Show me number he text in Novmber of year before last most often",
  "Show me tomorow scheduled messages",
  "any pings for the watch 11pm on 7june2025 to 1am next day?",
  "Who had his old number on the final day of last week, Sunday?",
  "any scheduled texts for 2moro at 8 a.m. or did she clear them",
  "Was the device connected exactly two minutes and thirty seconds ago?",
  "what site did she open 18mins ago pls",
  "trace the watch from 00:00 UTC on 1Nov2024 to now",
  "Which contacts messaged her over the weekend of Saturday 9 May 2026?",
  "On which device was she online last Monday at 16h30 please?",
  "Did he place a call seventy two hous ago exactly?",
  "Last week on Friday afternoon from half past three to five who called her?",
  "calls this wek",
  "novmber 28 through dec 2 which chats went quiet?",
  "CONTACTS ADDED ON THE LAST DAY OF 2024?",
  "any calls to Rami last wekeend sat and sun",
  "sat.9 nov 2024 grab the messages without attachments",
  "Which apps has Eno used since the start of this quarter?",
  "DOES HIS ROAMING PASS EXPIRE NEXT CALENDAR YEAR?",
  "Who else messaged her on Monday the fourth of May twenty twenty-six?",
  "Did Lena receive any attachments on 29 November?",
  "WAS HER SIM ACTIVE WEDS 06 MAY 26?",
  "LAST QAURTER WHO DID NENA TEXT THE MOST",
  "show me her last position from toady pls",
  "2nd quater 2024 need map pins grouped by city",
  "May 6th 2026 was that Otso texting or calling?",
  "on Wenesday 20 September 2023 did anyone leave voicemail",
  "All websites she has opened this month so far please",
  "Can you see who rang on Friday?",
  "Were any contacts added from 27 April through 1 May 2026?",
  "his contact list a decade ago today any of these names there?",
  "18FEB2025 ANY GAPS IN HER DEVICE LOG?",
  "Who sent her SMS exactly one hour and ten mintues ago?",
  "H1 2026 TOTAL BY DEVICE PLEASE",
  "anyone new in her messages over the past 3 weks?",
  "FROM 31DEC2025 THROUGH 2JAN2026 WHERE DID HIS PHONE REGISTER?",
  "THIS QUATER SHOW ME HIS OUTGOING SMS COUNT",
  "Find correspondence sent from his account during the second quarter of 2003.",
  "Look, I can see she was on a call, but who had her on the line yesterdy at 2:30 p.m.?",
  "need Sira's location trail for 48hrs leading up to noon today",
  "scheduled calls for him nextweek Monday through Friday",
  "Show the places she stayed during March",
  "Can you total his outgoing calls for Sunday, 4 January 2026?",
  "Septmber four years back was this contact there already?",
  "any new numbers in the last 48hrs ending at noon yesterday pls",
  "u got anything on that handset since yesterdy at noon?",
  "from last montth through this month inclusive how many people got blocked?",
  "I need connections for the day six wksago",
  "Which device answered at 2025-09-18T07:42:19+02:00?",
  "Can you give me his calls for the ten days ending yesterday, incoming as well please?",
  "got any reminders to call Otso 2moro?",
  "check browser activity from 12 hrs ago until now any uploads",
  "anything deleted yday 4.10pm till 4.20pm off her phone?",
  "wknd of 9 May 2026, Sat + Sun any numbers we haven't seen?",
  "did Lena have this device 3 yrs ago in febuary?",
  "Give me the missed calls from this time last Thursday until now.",
  "for a fortnigt starting tomorrow can we flag her SIM changes?",
  "Which of his devices were active on 7 May between 14:00 and 16:30?",
  "got any map searches from aprl 2nd?",
  "2pm to 4pm yesterday any calls?",
  "Show me where her tablet has checked in since half past eight this morning.",
  "Read me the names he saved since the day before yesterday.",
  "Are there any entries in his synced calendar for the day after tomorrow?",
  "From 1 May onwards, which devices appear in Lina's records?",
  "Did his laptop connect from 23:58 on 31 December 2024 through 00:04 on 1 January 2025?",
  "Which device reported a position on Thursday 30 April?",
  "day first pls, 3/5 - 7/5/2026 missed calls only",
  "the first of June this year pull the locations for his tablet",
  "15 years ago today what address was saved for Eno?",
  "Does she have a call scheduled this Friday?",
  "what was his most used app last qtr",
  "THE WEEKEND BEFORE LAST WAS HER SPARE PHONE ONLINE?",
  "new numbers calling Otso sinc midnight today",
  "I know she used a different handset at some point last year, can you narrow that down for me?",
  "last night 11pm to 2am who kept texting her",
  "pager msgs decemebr 1998?",
  "Can see all locations for his car phone Saturday and Sunday of last week?",
  "packet count for his handset 2026-05-04T19:00:00Z to 2026-05-04T19:00:09Z",
  "the last 7 days up to now all inbound calls pls",
  "TWO YEARS AND ONE MTH AGO TODAY WAS HIS NUMBER ALREADY SAVED?",
  "List his location fixes from 22:00 on 8 May to 03:00 on 9 May.",
  "Using day.month.year who sent SMS on 6.5.2026?",
  "Which tower served his handset at 14:30 on 6 May?",
  "last sun of febuary this year any card app activity?",
  "2025-10-08T04:12:01Z..2025-10-08T04:13:01Z who texted that account?",
  "anything outgoing 6 May '26 or all incoming?",
  "check her tower 2026-02-03T08:09:10.250Z down to the ms",
  "STARTING MONDAY OF LAST WEEK WHO DID HE RING?",
  "Has the device changed networks in the last 2 months up to now?",
  "where was he at 04May2026 19:00:09Z",
  "Which contact stayed active between 2023 and 2024, both years included?",
  "Who tried calling her earlier this week, from Monday up to now?",
  "keep that watch on her device for a wek starting today ok?",
  "did her new phone appear on the 1st day of this mth",
  "23:30 ON 28 FEB 2024 TO 00:30 ON 29 FEB 2024 DID HIS SIM REGISTER?",
  "Which of his saved messages are set to disappear within 30days of now?",
  "did Karim send anything the first Monday of May 2026?",
  "Did both sims connect from exactly 2 wks ago till now?",
  "Try six months plus a week ago today for the contact export.",
  "Has either SIM received calls this year?",
  "WAS THAT NUMBER SAVED ON THE 1ST OF THIS MTH?",
  "On which networks did the device register 3 to 5 May?",
  "y'day was she using mobile data or wifi?",
  "pull location fixes for the past 3days pls",
  "need texts 12..14 febuary for Lena",
  "look for that handset in novmber '25 pls",
  "Device online from 2025-03-10 16:08:00Z until 16:08:03Z same day yes or no?",
  "1year and a week ago which phone did he have",
  "between 18:00 and 16:00 yesterday did Otso use mobile data?",
  "sat of the previous wk all location fixes look the same?",
  "the 14th this month any new names in her phone?",
  "look for her landline frm 1993 through 1995 inclusive",
  "what came in friday last wek on his other sim?",
  "look at outgoing on 3rd septmber who keeps popping up",
  "Who he talk to on the 5th of this month?",
  "Who was first caller last wednsday?",
  "Friday of prevous week which cell had her phone?",
  "look at last yr did her number change?",
  "who shared photos the wekend of 6–7 June 2026",
  "Please isolate 30 September in the location history.",
  "get his position an hour and a hlf ago asap",
  "can u scan yesterdy through today for new devices?",
  "What share of calls were incoming in the first quarter of 2025?",
  "Identify the account active at 0900 UTC on 13 May 2026.",
  "48h ending rght now did he move between towers",
  "2026-05-06 pull the location dots",
  "calls 2 yrs ago",
  "calls yday",
  "calls tmrw",
  "calls the third of may",
  "calls the fifteenth of november",
  "calls twenty-first of may",
  "calls a couple of days ago",
  "calls May 3 to 7 2026",
  "calls the 3rd of last month",
  "calls the 5th of this month",
  "calls on the 15th last month",
  "calls Wednesday 2 weeks ago",
  "calls Friday last week",
  "calls Tuesday of the week before last",
  "calls the first Monday of May 2026",
  "calls the last Friday of last month",
  "calls month before last",
  "calls Friday before last",
  "calls the day before yday",
  "calls the past fortnight",
  "calls for a fortnight",
  "calls 2 weeks before today",
  "calls 5 days prior",
  "calls YTD",
  "calls month to date",
  "calls MTD",
  "calls week to date",
  "calls this year so far",
  "calls H2 2025",
  "calls the first half of 2025",
  "calls second half of last year",
  "calls Q3 last year",
  "calls the third quarter of last year",
  "calls in march",
  "calls Tuesday to Friday",
  "calls after 6pm yesterday",
  "calls before 9am on 6 May",
  "calls from 18:00 on 3 May",
  "calls 14h30 yesterday",
  "calls 14h yesterday",
  "calls 2:30 p.m. yesterday",
  "calls 2.30pm yesterday",
  "calls half past 2 pm yesterday",
  "calls quarter to 9 am yesterday",
  "calls at midday yesterday",
  "calls from noon to midnight on 2 May",
  "calls midnight to 3am on 2 May",
  "calls on 6 May at 10:00 GMT",
  "calls 09:00 +04:00 yesterday",
  "calls week 23 of 2026",
  "calls wk 49",
  "calls 2026-W23",
  "calls the 2010s",
  "calls in 2024",
  "calls during 2019",
  "calls since 2020",
  "calls in '24",
  "calls 2026-5-6",
  "calls 13/05/26",
  "calls 6 May 26",
  "calls the last 1.5 hours",
  "calls 2.5 days ago",
  "calls on 4 and 5 May",
  "calls the 4th and the 5th",
  "calls next quarter",
  "calls on 3 May 2026 10 times",
  "calls a fortnight ago today",
  "calls two years and one month ago today",
  "calls six months plus a week ago",
  "calls for a week starting today",
  "calls 5 days ending Friday",
  "calls the 3 days up to 6 May",
  "calls 48h ending right now",
  "calls from the start of last week through the end of this week",
  "calls from March through May of last year",
  "calls from last month through this month",
  "calls since the start of this quarter",
  "calls before the start of this week",
  "calls up to and including last Friday",
  "calls between now and noon tomorrow",
  "calls from midnight to now",
  "calls up to now",
  "calls last night at 11pm",
  "calls this morning at 7:15",
  "calls tonight from 8 to 10pm",
  "calls yesterday evening at 18:30",
  "calls 0900 to 1700 last Monday",
  "calls last Thursday 11am-1pm",
  "calls 14:30 yesterday",
  "calls from 10pm yesterday till 4am the next day",
  "calls 3 hours ago",
  "calls 20 mins ago",
  "calls since 2 hours ago",
  "calls over the 2 hours up to now",
  "calls the weekend of 9 May",
  "calls the weekend of 6-7 June 2026",
  "calls the first full weekend of May 2026",
  "calls 1 sep 25",
  "calls 06 May 26",
  "calls the last day of 2025",
  "calls the first day of last week",
  "calls the fifteenth of May twenty twenty-six",
  "calls in two weeks",
  "calls 3 days from now",
  "calls over the next 2 weeks",
  "calls within a year from today",
  "calls Oct.12,2024",
  "calls 12..14 February",
  "calls sat.9 nov 2024"
];

const AFTER = [
  " and 2 days",
  " or 3 days",
  " to 9 June",
  " thru the 9th",
  " until 12:00",
  " plus a week",
  " minus 2 days",
  " ago",
  " 2 yrs",
  " 2027",
  " 14:30",
  " 0900-1700",
  " UTC",
  " every week",
  " except Sunday",
  " before last",
  " this month",
  " inclusive onwards"
];
const BEFORE = [
  "1 year and ",
  "every ",
  "since ",
  "until ",
  "3 days before ",
  "the week before ",
  "half past three ",
  "the 5th of ",
  "2 wks after "
];

describe("What the module leaves alone, so the app does not ask either", () => {
  it.each<[string, "comparison" | "never" | undefined]>([
    [
      "Which places are new for Otso compared with the previous week?",
      "comparison"
    ],
    [
      "Where was Otso observed that was not seen in the week before?",
      "comparison"
    ],
    ["On which weekdays was Otso most active?", "never"],
    ["sms from Sunday Brightwell", "never"],
    ["Who was Otso's top contact?", undefined],
    ["calls the week before last", undefined]
  ])("%s", (text, expected) => expect(leavesAlone(text)).toBe(expected));
});

describe("A window counted from the request clock starts on a whole second", () => {
  it("drops the clock's milliseconds", () => {
    const reading = readText(
      "calls during the last 12 hours",
      "Europe/Paris",
      new Date("2026-12-07T08:00:00.001Z"),
      IN_VIEW
    );
    expect(reading?.kind === "period" && [reading.start, reading.end]).toEqual([
      "2026-12-06T20:00:00.000Z",
      "2026-12-07T08:00:00.000Z"
    ]);
  });
});

const SAME_MEANING = [
  "in",
  "on",
  "at",
  "during",
  "over",
  "within",
  "for",
  "across",
  "throughout"
];
const BOUNDS =
  /^(?:since|from|until|till|before|after|up to|between|by|as of|starting|ending|over the next|within|in \d|in (?:a|an|one|two|three)\b|the next|next\b|this time|last night|tonight|this morning)/i;

describe("A lead-in word changes the reading only where the rules say so", () => {
  const cores = RESOLVING.flatMap((text) => {
    const reading = read(text);
    if (reading?.kind !== "period") return [];
    const core = reading.text.replace(
      /^(?:in|on|at|during|over|within|for|across|throughout)\s+/i,
      ""
    );
    const bare = read(`calls ${core}`);
    return BOUNDS.test(core) || bare?.kind !== "period" ? [] : [core];
  });
  it("covers the resolving lines", () =>
    expect(cores.length).toBeGreaterThan(300));
  it.each([...new Set(cores)].map((core) => [core] as const))("%s", (core) => {
    const bare = read(`calls ${core}`);
    if (bare?.kind !== "period") throw new Error(`${core} unresolved`);
    const changed = SAME_MEANING.filter((lead) => {
      if (
        lead === "within" &&
        /\b(?:fr?o?m\s+(?:now|today)|of\s+now|hence)\b/i.test(core)
      )
        return false;
      const reading = read(`calls ${lead} ${core}`);
      return (
        reading?.kind !== "question" &&
        (reading?.kind !== "period" ||
          reading.start !== bare.start ||
          reading.end !== bare.end)
      );
    });
    const notVague = ["around", "about"].filter(
      (lead) => read(`calls ${lead} ${core}`)?.kind !== "question"
    );
    expect({ changed, notVague }).toEqual({ changed: [], notVague: [] });
  });
});

describe("No connector or extra token leaves the shorter reading standing", () => {
  it("covers every resolving line of both lists", () =>
    expect(RESOLVING.length).toBeGreaterThan(400));
  it.each(RESOLVING.map((text) => [text] as const))("%s", (text) => {
    const short = read(text);
    if (short?.kind !== "period") throw new Error(`${text} unresolved`);
    const at = text.toLowerCase().indexOf(short.text.toLowerCase());
    if (at < 0) throw new Error(`${text} has no clause`);
    const last = at + short.text.length;
    const kept = [
      ...(/\w/.test(text.charAt(last))
        ? []
        : AFTER.map((extra) => [
            extra,
            text.slice(0, last) + extra + text.slice(last)
          ])),
      ...(/\w/.test(text.charAt(at - 1))
        ? []
        : BEFORE.map((extra) => [
            extra,
            text.slice(0, at) + extra + text.slice(at)
          ]))
    ]
      .filter(([extra, longer]) => {
        const reading = read(longer);
        return (
          reading?.kind === "period" &&
          !reading.text.toLowerCase().includes(extra.trim().toLowerCase()) &&
          reading.start === short.start &&
          reading.end === short.end
        );
      })
      .map(([, longer]) => longer);
    expect(kept).toEqual([]);
  });
});
