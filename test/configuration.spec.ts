import { describe, expect, it } from "@jest/globals";
import {
  CalendoError,
  DEFAULT_CONVENTIONS,
  DEFAULT_MAX_LENGTH,
  DEFAULT_NAMED_DAYS,
  read,
  type ConventionsInput,
  type Reading
} from "../src";

/** Tuesday 8 December 2026, 11:00 in Paris. */
const NOW = "2026-12-08T10:00:00Z";
const ZONE = "Europe/Paris";
const MONDAY_TO_FRIDAY = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday"
] as const;

const readWith = (text: string, conventions?: ConventionsInput): Reading =>
  read(text, {
    now: NOW,
    timeZone: ZONE,
    ...(conventions ? { conventions } : {})
  });

function period(
  text: string,
  conventions?: ConventionsInput
): [string, string, string] {
  const reading = readWith(text, conventions);
  if (reading.kind !== "period")
    throw new Error(`${text} was not read: ${JSON.stringify(reading)}`);
  return [reading.local.start, reading.local.end, reading.precision];
}

function question(text: string, conventions?: ConventionsInput) {
  const reading = readWith(text, conventions);
  if (reading.kind !== "question")
    throw new Error(`${text} did not ask: ${JSON.stringify(reading)}`);
  return reading;
}

const day = (date: string, offset = "+01:00"): [string, string] => {
  const next = new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);
  return [`${date}T00:00:00${offset}`, `${next}T00:00:00${offset}`];
};

describe("the result", () => {
  it("is an exact period with UTC times, local times and the rule used", () => {
    expect(readWith("calls on 6 May 2026")).toEqual({
      kind: "period",
      start: "2026-05-05T22:00:00.000Z",
      end: "2026-05-06T22:00:00.000Z",
      local: {
        start: "2026-05-06T00:00:00+02:00",
        end: "2026-05-07T00:00:00+02:00",
        timeZone: ZONE
      },
      precision: "day",
      label: "6 May 2026",
      text: "on 6 May 2026",
      rule: "as written",
      basis: "explicit"
    });
  });

  it("is a question with the doubted words, the text and the options", () => {
    const asked = question("calls on 03/04/2026");
    expect(asked).toMatchObject({
      reason: "numeric-order",
      words: "on 03/04/2026"
    });
    expect(asked.text).toContain('"on 03/04/2026"');
    expect(
      asked.options.map((option) => [option.label, option.local.start])
    ).toEqual([
      ["3 April 2026", "2026-04-03T00:00:00+02:00"],
      ["4 March 2026", "2026-03-04T00:00:00+01:00"]
    ]);
    expect(asked.suggestion).toBeUndefined();
  });

  it("is none for a sentence without a date", () => {
    expect(readWith("top 5 contacts by number of calls")).toEqual({
      kind: "none"
    });
  });

  it("refuses an unknown time zone, a bad clock or bad conventions", () => {
    expect(() => read("today", { now: NOW, timeZone: "Mars/Olympus" })).toThrow(
      RangeError
    );
    expect(() => read("today", { now: "soon", timeZone: ZONE })).toThrow(
      RangeError
    );
    expect(() =>
      readWith("today", { weekStart: "someday" as "monday" })
    ).toThrow(RangeError);
    expect(() =>
      readWith("today", { fiscalYear: { startMonth: 2, startDay: 30 } })
    ).toThrow(RangeError);
  });

  it("takes now as a Date, a number or an ISO 8601 string with an offset", () => {
    const want = readWith("today");
    for (const now of [
      new Date(NOW),
      Date.parse(NOW),
      "2026-12-08T10:00:00Z",
      "2026-12-08T10:00:00.000Z",
      "2026-12-08T11:00:00+01:00",
      "2026-12-08T11:00+0100",
      "2026-12-08T15:30:00.5+05:30",
      "2026-12-08t10:00:00z",
      "2026-12-08T06:00:00-04"
    ])
      expect(read("today", { now, timeZone: ZONE })).toEqual(want);
  });

  it.each([
    ["2026-12-08T10:00:00", "has no offset"],
    ["2026-12-08 10:00", "has no offset"],
    ["2026-12-08", "has no offset"],
    ["Tue, 08 Dec 2026 10:00:00 GMT", "is not an ISO 8601"],
    ["2026-02-30T10:00:00Z", "is not a valid date and time"],
    ["2026-12-08T25:00:00Z", "is not a valid date and time"]
  ])("refuses now %j, saying why", (now, why) =>
    expect(() => read("today", { now, timeZone: ZONE })).toThrow(
      expect.objectContaining({
        name: "RangeError",
        message: expect.stringContaining(why)
      })
    )
  );

  it("refuses a context string with no offset, naming it", () =>
    expect(() =>
      read("today", {
        now: NOW,
        timeZone: ZONE,
        context: { start: "2026-12-01T00:00:00", end: NOW }
      })
    ).toThrow(/^context\.start .* has no offset/));

  it("refuses a clock outside the years it reads", () => {
    expect(() =>
      read("today", { now: "1899-12-31T23:00:00Z", timeZone: ZONE })
    ).toThrow(RangeError);
    expect(() =>
      read("today", { now: "2100-01-01T00:00:00Z", timeZone: ZONE })
    ).toThrow(RangeError);
  });

  it("refuses text over the length limit with a CalendoError, never a part of it", () => {
    const long = `${"x".repeat(DEFAULT_MAX_LENGTH - 17)} sales last month`;
    expect(long.length).toBe(DEFAULT_MAX_LENGTH);
    expect(read(long, { now: NOW, timeZone: ZONE }).kind).toBe("period");
    let thrown: unknown;
    try {
      read(`${long}.`, { now: NOW, timeZone: ZONE });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(CalendoError);
    expect(thrown).toBeInstanceOf(RangeError);
    expect(thrown).toMatchObject({
      name: "CalendoError",
      code: "input-too-long"
    });
    expect(
      read(`${long}.`, { now: NOW, timeZone: ZONE, maxLength: 20_000 }).kind
    ).toBe("period");
    expect(() =>
      read("sales last month", { now: NOW, timeZone: ZONE, maxLength: 10 })
    ).toThrow(CalendoError);
    expect(() =>
      read("today", { now: NOW, timeZone: ZONE, maxLength: 0 })
    ).toThrow(RangeError);
  });

  it("exports the defaults it uses", () => {
    expect(DEFAULT_CONVENTIONS.weekStart).toBe("monday");
    expect(DEFAULT_CONVENTIONS.namedDays).toBe(DEFAULT_NAMED_DAYS);
    expect(DEFAULT_CONVENTIONS.workingDays).toBeUndefined();
    expect(DEFAULT_CONVENTIONS.fiscalYear).toBeUndefined();
  });
});

describe("the context range", () => {
  const context = {
    start: "2026-04-30T22:00:00Z",
    end: "2026-12-08T23:00:00Z"
  };

  it("starts an end-only range when it starts earlier", () => {
    const reading = read("calls until 5 May", {
      now: NOW,
      timeZone: ZONE,
      context
    });
    expect(reading).toMatchObject({
      kind: "period",
      start: "2026-04-30T22:00:00.000Z",
      end: "2026-05-05T22:00:00.000Z"
    });
  });

  it("asks from when when it does not, and suggests the end", () => {
    const reading = read("calls until 4 October 2024", {
      now: NOW,
      timeZone: ZONE,
      context
    });
    expect(reading).toMatchObject({
      kind: "question",
      reason: "from-when",
      suggestion: { end: "2024-10-04T22:00:00.000Z" }
    });
    expect(reading.kind === "question" && reading.suggestion?.start).toBe(
      undefined
    );
  });

  it("asks from when without a context", () => {
    expect(readWith("calls until 5 May")).toMatchObject({
      kind: "question",
      reason: "from-when"
    });
  });
});

describe("weekStart", () => {
  it("defaults to Monday", () => {
    expect(period("last week")).toEqual([
      "2026-11-30T00:00:00+01:00",
      "2026-12-07T00:00:00+01:00",
      "week"
    ]);
    expect(period("this Sunday")).toEqual([...day("2026-12-13"), "day"]);
  });

  it("can start weeks on Sunday", () => {
    const sunday = { weekStart: "sunday" } as const;
    expect(period("last week", sunday)).toEqual([
      "2026-11-29T00:00:00+01:00",
      "2026-12-06T00:00:00+01:00",
      "week"
    ]);
    expect(period("this Sunday", sunday)).toEqual([
      ...day("2026-12-06"),
      "day"
    ]);
    expect(period("the week of 2 December 2026", sunday)).toEqual([
      "2026-11-29T00:00:00+01:00",
      "2026-12-06T00:00:00+01:00",
      "week"
    ]);
    expect(readWith("this week", sunday)).toMatchObject({
      rule: expect.stringContaining("Sunday")
    });
  });

  it.each(["monday", "sunday", "saturday"] as const)(
    "places weekdays and ranges within a named week starting on %s",
    (weekStart) => {
      for (const text of ["Friday last week", "last week on Friday"]) {
        expect(period(text, { weekStart })).toEqual([
          ...day("2026-12-04"),
          "day"
        ]);
      }
      for (const text of [
        "Tue to Fri next week",
        "next week Tuesday to Friday"
      ]) {
        expect(period(text, { weekStart }).slice(0, 2)).toEqual([
          day("2026-12-15")[0],
          day("2026-12-18")[1]
        ]);
      }
    }
  );

  it("includes Sunday at the start of a Sunday-based week", () => {
    expect(period("Sunday next week", { weekStart: "sunday" })).toEqual([
      ...day("2026-12-13"),
      "day"
    ]);
  });

  it("can start weeks on Saturday", () => {
    expect(period("this week", { weekStart: "saturday" })).toEqual([
      "2026-12-05T00:00:00+01:00",
      "2026-12-12T00:00:00+01:00",
      "week"
    ]);
  });
});

describe("rollingIncludesToday", () => {
  it("defaults to a window that ends with today", () => {
    expect(period("last 7 days")).toEqual([
      "2026-12-02T00:00:00+01:00",
      "2026-12-09T00:00:00+01:00",
      "day"
    ]);
    expect(period("the past 2 months")).toEqual([
      "2026-10-08T00:00:00+02:00",
      "2026-12-09T00:00:00+01:00",
      "day"
    ]);
  });

  it("can end the window with yesterday", () => {
    const before = { rollingIncludesToday: false };
    expect(period("last 7 days", before)).toEqual([
      "2026-12-01T00:00:00+01:00",
      "2026-12-08T00:00:00+01:00",
      "day"
    ]);
    expect(period("the past 2 months", before)).toEqual([
      "2026-10-08T00:00:00+02:00",
      "2026-12-08T00:00:00+01:00",
      "day"
    ]);
    expect(readWith("last 7 days", before)).toMatchObject({
      rule: "the 7 days before today"
    });
  });
});

describe("unitsAgo", () => {
  it("defaults to the whole calendar unit", () => {
    expect(period("2 months ago")).toEqual([
      "2026-10-01T00:00:00+02:00",
      "2026-11-01T00:00:00+01:00",
      "month"
    ]);
    expect(period("a year ago")).toEqual([
      "2025-01-01T00:00:00+01:00",
      "2026-01-01T00:00:00+01:00",
      "year"
    ]);
  });

  it("can count back to the same day", () => {
    const sameDay = { unitsAgo: "same-day" } as const;
    expect(period("2 months ago", sameDay)).toEqual([
      ...day("2026-10-08", "+02:00"),
      "day"
    ]);
    expect(period("a year ago", sameDay)).toEqual([
      ...day("2025-12-08"),
      "day"
    ]);
    expect(period("1 quarter ago", sameDay)).toEqual([
      ...day("2026-09-08", "+02:00"),
      "day"
    ]);
  });

  it("leaves days and weeks ago as one day either way", () => {
    expect(period("2 weeks ago", { unitsAgo: "same-day" })).toEqual(
      period("2 weeks ago")
    );
  });
});

describe("dayPartHours", () => {
  it("defaults to evening hours after noon and night hours either side of midnight", () => {
    expect(period("six yesterday evening")).toEqual([
      "2026-12-07T18:00:00+01:00",
      "2026-12-07T18:01:00+01:00",
      "minute"
    ]);
    expect(period("two yesterday evening")).toEqual([
      "2026-12-07T14:00:00+01:00",
      "2026-12-07T14:01:00+01:00",
      "minute"
    ]);
    expect(period("eleven last night")).toEqual([
      "2026-12-07T23:00:00+01:00",
      "2026-12-07T23:01:00+01:00",
      "minute"
    ]);
  });

  it("asks about an hour the configured hours cannot settle", () => {
    const later = { dayPartHours: { evening: [[16, 23]] } } as const;
    expect(period("six yesterday evening", later)[0]).toBe(
      "2026-12-07T18:00:00+01:00"
    );
    expect(question("two yesterday evening", later).reason).toBe("part-of-day");
  });

  it("can move the morning", () => {
    expect(
      period("ten yesterday morning", {
        dayPartHours: { morning: [[5, 11]] }
      })[0]
    ).toBe("2026-12-07T10:00:00+01:00");
    expect(
      question("four yesterday morning", {
        dayPartHours: { morning: [[5, 11]] }
      }).reason
    ).toBe("part-of-day");
  });
});

describe("weekdayAlone", () => {
  it("defaults to the most recent such day", () => {
    expect(period("calls on Friday")).toEqual([...day("2026-12-04"), "day"]);
  });

  it("can read the coming one", () => {
    expect(period("calls on Friday", { weekdayAlone: "coming" })).toEqual([
      ...day("2026-12-11"),
      "day"
    ]);
  });

  it("asks about today's weekday either way", () => {
    expect(
      question("calls on Tuesday").options.map((option) => option.label)
    ).toEqual(["Tuesday 8 December 2026", "Tuesday 1 December 2026"]);
    expect(
      question("calls on Tuesday", { weekdayAlone: "coming" }).options.map(
        (option) => option.label
      )
    ).toEqual(["Tuesday 8 December 2026", "Tuesday 15 December 2026"]);
  });
});

describe("workingDays", () => {
  it("asks about working days by default", () => {
    expect(question("the last business day").reason).toBe("part-of-period");
    expect(question("3 working days ago").reason).toBe("part-of-period");
  });

  it("reads working days once they are set", () => {
    const week = { workingDays: MONDAY_TO_FRIDAY };
    expect(period("the last business day", week)).toEqual([
      ...day("2026-12-07"),
      "day"
    ]);
    expect(period("3 working days ago", week)).toEqual([
      ...day("2026-12-03"),
      "day"
    ]);
    expect(period("the next business day", week)).toEqual([
      ...day("2026-12-09"),
      "day"
    ]);
    expect(period("the last 5 working days", week)).toEqual([
      "2026-12-02T00:00:00+01:00",
      "2026-12-09T00:00:00+01:00",
      "day"
    ]);
    expect(period("this working week", week)).toEqual([
      "2026-12-07T00:00:00+01:00",
      "2026-12-12T00:00:00+01:00",
      "day"
    ]);
    expect(readWith("the last business day", week)).toMatchObject({
      rule: expect.stringContaining("working days Monday")
    });
  });

  it("follows the days given", () => {
    const sundayToThursday = {
      workingDays: ["sunday", "monday", "tuesday", "wednesday", "thursday"]
    } as const;
    expect(period("3 working days ago", sundayToThursday)).toEqual([
      ...day("2026-12-03"),
      "day"
    ]);
    expect(period("4 working days ago", sundayToThursday)).toEqual([
      ...day("2026-12-02"),
      "day"
    ]);
    expect(
      period("the last 5 working days", {
        ...sundayToThursday,
        rollingIncludesToday: false
      })
    ).toEqual([
      "2026-12-01T00:00:00+01:00",
      "2026-12-08T00:00:00+01:00",
      "day"
    ]);
  });
});

describe("fiscalYear", () => {
  it("asks about fiscal periods by default", () => {
    expect(question("revenue for FY25").reason).toBe("named-period");
    expect(question("calls in the last financial year").reason).toBe(
      "named-period"
    );
  });

  it("reads fiscal years named by the year they end", () => {
    const april = { fiscalYear: { startMonth: 4 } };
    expect(period("calls in FY25", april)).toEqual([
      "2024-04-01T00:00:00+02:00",
      "2025-04-01T00:00:00+02:00",
      "month"
    ]);
    expect(period("calls this fiscal year", april)).toEqual([
      "2026-04-01T00:00:00+02:00",
      "2027-04-01T00:00:00+02:00",
      "month"
    ]);
    expect(period("calls in fiscal Q1", april)).toEqual([
      "2026-04-01T00:00:00+02:00",
      "2026-07-01T00:00:00+02:00",
      "month"
    ]);
    expect(period("calls in the last fiscal quarter", april)).toEqual([
      "2026-07-01T00:00:00+02:00",
      "2026-10-01T00:00:00+02:00",
      "month"
    ]);
    expect(period("calls fiscal year to date", april)).toEqual([
      "2026-04-01T00:00:00+02:00",
      "2026-12-08T11:00:00+01:00",
      "minute"
    ]);
  });

  it("asks about a fiscal year written with two years", () => {
    expect(
      readWith("calls in tax year 2025/26", {
        fiscalYear: { startMonth: 4, startDay: 6 }
      }).kind
    ).toBe("question");
  });
  it("can name fiscal years by the year they start and start on any day", () => {
    expect(
      period("calls in tax year 2025", {
        fiscalYear: { startMonth: 4, startDay: 6, named: "start-year" }
      })
    ).toEqual([
      "2025-04-06T00:00:00+02:00",
      "2026-04-06T00:00:00+02:00",
      "day"
    ]);
  });
});

describe("namedDays", () => {
  it("defaults to the days with a fixed date", () => {
    expect(period("calls on Christmas Day")).toEqual([
      ...day("2025-12-25"),
      "day"
    ]);
    expect(period("calls on Halloween")).toEqual([...day("2026-10-31"), "day"]);
    expect(period("calls on St. Valentine's Day")).toEqual([
      ...day("2026-02-14"),
      "day"
    ]);
  });

  it("can be extended", () => {
    const extended = {
      namedDays: [
        ...DEFAULT_NAMED_DAYS,
        { names: ["independence day"], month: 7, day: 4 }
      ]
    };
    expect(period("calls on Independence Day", extended)).toEqual([
      ...day("2026-07-04", "+02:00"),
      "day"
    ]);
    expect(period("calls on Christmas Day", extended)).toEqual([
      ...day("2025-12-25"),
      "day"
    ]);
  });

  it("can be replaced", () => {
    const only = {
      namedDays: [{ names: ["founders' day"], month: 3, day: 9 }]
    };
    expect(period("calls on founders day", only)).toEqual([
      ...day("2026-03-09"),
      "day"
    ]);
    expect(readWith("calls on Christmas Day", only).kind).toBe("question");
  });
});

describe("suggestions", () => {
  it("default to the table of the rules", () => {
    expect(question("calls early March").suggestion).toMatchObject({
      local: {
        start: "2026-03-01T00:00:00+01:00",
        end: "2026-03-11T00:00:00+01:00"
      }
    });
    expect(question("calls around 5 May").suggestion).toMatchObject({
      local: {
        start: "2026-05-03T00:00:00+02:00",
        end: "2026-05-08T00:00:00+02:00"
      }
    });
    expect(question("calls recently").suggestion).toMatchObject({
      local: {
        start: "2026-11-09T00:00:00+01:00",
        end: "2026-12-09T00:00:00+01:00"
      }
    });
    expect(question("calls the other day").suggestion).toMatchObject({
      local: {
        start: "2026-12-01T00:00:00+01:00",
        end: "2026-12-08T00:00:00+01:00"
      }
    });
    expect(question("calls yesterday morning").suggestion).toMatchObject({
      local: {
        start: "2026-12-07T06:00:00+01:00",
        end: "2026-12-07T12:00:00+01:00"
      }
    });
    expect(question("calls last night").suggestion).toMatchObject({
      local: {
        start: "2026-12-07T22:00:00+01:00",
        end: "2026-12-08T06:00:00+01:00"
      }
    });
  });

  it("never run past today around a day", () => {
    expect(question("calls around yesterday").suggestion).toMatchObject({
      local: {
        start: "2026-12-05T00:00:00+01:00",
        end: "2026-12-09T00:00:00+01:00"
      }
    });
  });

  it("leave out an edge of the period that is excluded", () => {
    const monday = read("calls this week excluding today", {
      now: "2026-12-07T10:00:00Z",
      timeZone: ZONE
    });
    expect(monday).toMatchObject({
      kind: "question",
      reason: "exclusion",
      suggestion: {
        local: {
          start: "2026-12-08T00:00:00+01:00",
          end: "2026-12-14T00:00:00+01:00"
        }
      }
    });
    expect(question("calls this week excluding today").suggestion).toBe(
      undefined
    );
  });

  it("can be changed", () => {
    const changed = {
      suggestions: {
        monthThirds: [7, 21] as const,
        aroundDays: 1,
        otherDayDays: 3,
        recentDays: 14,
        dayParts: { morning: [8, 12] as const }
      }
    };
    expect(question("calls early March", changed).suggestion?.local.end).toBe(
      "2026-03-08T00:00:00+01:00"
    );
    expect(question("calls late March", changed).suggestion?.local.start).toBe(
      "2026-03-22T00:00:00+01:00"
    );
    expect(question("calls around 5 May", changed).suggestion?.local).toEqual({
      start: "2026-05-04T00:00:00+02:00",
      end: "2026-05-07T00:00:00+02:00",
      timeZone: ZONE
    });
    expect(
      question("calls the other day", changed).suggestion?.local.start
    ).toBe("2026-12-05T00:00:00+01:00");
    expect(question("calls recently", changed).suggestion?.local.start).toBe(
      "2026-11-25T00:00:00+01:00"
    );
    expect(
      question("calls yesterday morning", changed).suggestion?.local.start
    ).toBe("2026-12-07T08:00:00+01:00");
  });
});

describe("precision and the exclusive end", () => {
  const dubai = { now: "2026-12-03T08:00:00.000Z", timeZone: "Asia/Dubai" };

  it("gives a week its precision and an exclusive end", () => {
    expect(read("Show contacts last week", dubai)).toMatchObject({
      kind: "period",
      start: "2026-11-22T20:00:00.000Z",
      end: "2026-11-29T20:00:00.000Z",
      precision: "week"
    });
  });

  it("gives a clock range across midnight minute precision", () => {
    expect(
      read("Show contacts yesterday from 22:00 to 02:00", dubai)
    ).toMatchObject({
      kind: "period",
      end: "2026-12-02T22:00:00.000Z",
      precision: "minute"
    });
  });
});
