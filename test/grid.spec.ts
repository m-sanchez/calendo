import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";

import { readText, type Answer } from "./support";

/** Expected periods come from each anchor's period and its rule's arithmetic. */
const ZONE = "Europe/Paris";

interface Clock {
  readonly name: string;
  readonly now: string;
  readonly inView: readonly [string, string];
}
const CLOCKS: readonly Clock[] = [
  {
    name: "Monday 7 December 2026 12:00",
    now: "2026-12-07 12:00",
    inView: ["2026-12-01", "2026-12-07"]
  },
  {
    name: "Thursday 15 October 2026 16:45",
    now: "2026-10-15 16:45",
    inView: ["2026-10-09", "2026-10-15"]
  }
];

const local = (text: string): moment.Moment =>
  moment.tz(
    text,
    ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD HH:mm", "YYYY-MM-DD"],
    true,
    ZONE
  );

type Precision = "second" | "minute" | "day" | "week" | "month" | "year";
type Outcome =
  | {
      readonly from: string;
      readonly to: string;
      readonly precision: Precision;
    }
  | { readonly ask: string }
  | "none";

const outcomeOf = (reading: Answer | undefined): Outcome => {
  if (!reading) return "none";
  if (reading.kind === "question") return { ask: reading.reason };
  return {
    from: reading.start,
    to: reading.end,
    precision: reading.precision as Precision
  };
};

const readAt = (text: string, clock: Clock): Outcome =>
  outcomeOf(
    readText(text, ZONE, local(clock.now).toDate(), {
      start: local(clock.inView[0]).toISOString(),
      end: local(clock.inView[1]).endOf("day").toISOString()
    })
  );

type Part = readonly [number, moment.unitOfTime.DurationConstructor];
interface Length {
  /** After "the": "the 45 minutes", "the quarter of an hour". */
  readonly the: string;
  /** On its own: "45 minutes", "a quarter of an hour". */
  readonly bare: string;
  readonly parts: readonly Part[];
  readonly seconds?: true;
}
const SHORT: readonly Length[] = [
  { the: "45 minutes", bare: "45 minutes", parts: [[45, "minutes"]] },
  { the: "two hours", bare: "two hours", parts: [[2, "hours"]] },
  {
    the: "quarter of an hour",
    bare: "a quarter of an hour",
    parts: [[15, "minutes"]]
  },
  {
    the: "hour and a half",
    bare: "an hour and a half",
    parts: [[90, "minutes"]]
  },
  { the: "half hour", bare: "half an hour", parts: [[30, "minutes"]] },
  { the: "20 mins", bare: "20 mins", parts: [[20, "minutes"]] },
  { the: "three hours", bare: "three hours", parts: [[3, "hours"]] },
  {
    the: "2 hours and 10 minutes",
    bare: "2 hours and 10 minutes",
    parts: [[130, "minutes"]]
  },
  {
    the: "90 seconds",
    bare: "90 seconds",
    parts: [[90, "seconds"]],
    seconds: true
  }
];
const LONG: readonly Length[] = [
  { the: "3 days", bare: "3 days", parts: [[3, "days"]] },
  { the: "five days", bare: "five days", parts: [[5, "days"]] },
  { the: "10 days", bare: "10 days", parts: [[10, "days"]] },
  { the: "two weeks", bare: "two weeks", parts: [[14, "days"]] },
  { the: "7 days", bare: "seven days", parts: [[7, "days"]] },
  { the: "fortnight", bare: "a fortnight", parts: [[14, "days"]] },
  { the: "four days", bare: "four days", parts: [[4, "days"]] },
  { the: "12 days", bare: "12 days", parts: [[12, "days"]] }
];

const moved = (from: moment.Moment, length: Length, sign: 1 | -1) => {
  const result = from.clone();
  for (const [count, unit] of length.parts) result.add(sign * count, unit);
  return result;
};

/** A day anchor and its date at each clock. */
const DAYS: readonly (readonly [string, string, string])[] = [
  ["yesterday", "2026-12-06", "2026-10-14"],
  ["last Friday", "2026-12-04", "2026-10-09"],
  ["1 January 2025", "2025-01-01", "2025-01-01"],
  ["a week ago today", "2026-11-30", "2026-10-08"],
  ["the first Monday of last month", "2026-11-02", "2026-09-07"],
  ["the day before yesterday", "2026-12-05", "2026-10-13"],
  ["the last day of last month", "2026-11-30", "2026-09-30"],
  ["2 March 2026", "2026-03-02", "2026-03-02"],
  ["three days before last Friday", "2026-12-01", "2026-10-06"],
  ["the day after the first Monday of last month", "2026-11-03", "2026-09-08"]
];
/** An instant anchor and its local time at each clock. */
const INSTANTS: readonly (readonly [string, string, string])[] = [
  ["7pm last Thursday", "2026-12-03 19:00", "2026-10-08 19:00"],
  ["noon yesterday", "2026-12-06 12:00", "2026-10-14 12:00"],
  ["now", "2026-12-07 12:00", "2026-10-15 16:45"],
  ["midnight at the start of today", "2026-12-07 00:00", "2026-10-15 00:00"],
  ["8:30am on 2 March 2026", "2026-03-02 08:30", "2026-03-02 08:30"],
  ["14:15 yesterday", "2026-12-06 14:15", "2026-10-14 14:15"],
  ["this time yesterday", "2026-12-06 12:00", "2026-10-14 16:45"],
  ["half an hour before 8am today", "2026-12-07 07:30", "2026-10-15 07:30"]
];
/** A period anchor, its bounds at each clock and its unit. */
const PERIODS: readonly (readonly [
  string,
  readonly [string, string],
  readonly [string, string],
  "day" | "month" | "quarter" | "year"
])[] = [
  [
    "last month",
    ["2026-11-01", "2026-12-01"],
    ["2026-09-01", "2026-10-01"],
    "month"
  ],
  [
    "the month before last",
    ["2026-10-01", "2026-11-01"],
    ["2026-08-01", "2026-09-01"],
    "month"
  ],
  [
    "this month",
    ["2026-12-01", "2027-01-01"],
    ["2026-10-01", "2026-11-01"],
    "month"
  ],
  ["2022", ["2022-01-01", "2023-01-01"], ["2022-01-01", "2023-01-01"], "year"],
  [
    "last year",
    ["2025-01-01", "2026-01-01"],
    ["2025-01-01", "2026-01-01"],
    "year"
  ],
  [
    "the year before last",
    ["2024-01-01", "2025-01-01"],
    ["2024-01-01", "2025-01-01"],
    "year"
  ],
  [
    "last quarter",
    ["2026-07-01", "2026-10-01"],
    ["2026-07-01", "2026-10-01"],
    "quarter"
  ],
  [
    "yesterday",
    ["2026-12-06", "2026-12-07"],
    ["2026-10-14", "2026-10-15"],
    "day"
  ],
  [
    "the day before yesterday",
    ["2026-12-05", "2026-12-06"],
    ["2026-10-13", "2026-10-14"],
    "day"
  ],
  [
    "1 January 2025",
    ["2025-01-01", "2025-01-02"],
    ["2025-01-01", "2025-01-02"],
    "day"
  ]
];

interface Case {
  readonly relation: string;
  readonly text: string;
  /** A noun phrase can stand after "for", "during", "in", "over" and "across". */
  readonly noun: boolean;
  readonly expected: (clock: number) => Outcome;
}

const span = (
  from: moment.Moment,
  to: moment.Moment,
  precision: Precision
): Outcome => ({
  from: from.toISOString(),
  to: to.toISOString(),
  precision
});

const cases: Case[] = [];
const add = (
  relation: string,
  text: string,
  noun: boolean,
  expected: (clock: number) => Outcome
): void => {
  cases.push({ relation, text, noun, expected });
};

const BACK_AT: readonly (readonly [
  (l: Length, a: string) => string,
  boolean
])[] = [
  [(l, a) => `the ${l.the} ending at ${a}`, true],
  [(l, a) => `the ${l.the} leading up to ${a}`, true],
  [(l, a) => `the ${l.the} immediately before ${a}`, true],
  [(l, a) => `the ${l.the} that finished at ${a}`, true],
  [(l, a) => `the ${l.the} up to ${a}`, true],
  [(l, a) => `the last ${l.the} before ${a}`, true],
  [(l, a) => `go back ${l.bare} from ${a}`, false]
];
const ON_AT: readonly (readonly [(l: Length, a: string) => string, boolean])[] =
  [
    [(l, a) => `the ${l.the} starting at ${a}`, true],
    [(l, a) => `the ${l.the} immediately after ${a}`, true],
    [(l, a) => `the ${l.the} following ${a}`, true],
    [(l, a) => `the first ${l.the} after ${a}`, true],
    [(l, a) => `${l.bare} from ${a}`, false],
    [(l, a) => `${a} plus the next ${l.the}`, false]
  ];
for (const [anchor, ...times] of INSTANTS)
  for (const length of SHORT) {
    const grain: Precision = length.seconds ? "second" : "minute";
    for (const [say, noun] of BACK_AT)
      add("a window ending at an instant", say(length, anchor), noun, (clock) =>
        span(moved(local(times[clock]), length, -1), local(times[clock]), grain)
      );
    for (const [say, noun] of ON_AT) {
      if (anchor === "now" && /from now$/.test(say(length, anchor))) continue;
      add(
        "a window starting at an instant",
        say(length, anchor),
        noun,
        (clock) =>
          span(
            local(times[clock]),
            moved(local(times[clock]), length, 1),
            grain
          )
      );
    }
  }

const day = (date: string) => local(date);
const next = (date: string) => local(date).add(1, "day");
const DAY_WINDOWS: readonly (readonly [
  (l: Length, a: string) => string,
  boolean,
  (l: Length, date: string) => readonly [moment.Moment, moment.Moment]
])[] = [
  [
    (l, a) => `the ${l.the} ending ${a}`,
    true,
    (l, d) => [moved(next(d), l, -1), next(d)]
  ],
  [
    (l, a) => `the ${l.the} ending on ${a}`,
    true,
    (l, d) => [moved(next(d), l, -1), next(d)]
  ],
  [
    (l, a) => `${l.bare} ending with ${a}`,
    false,
    (l, d) => [moved(next(d), l, -1), next(d)]
  ],
  [
    (l, a) => `the ${l.the} up to and including ${a}`,
    true,
    (l, d) => [moved(next(d), l, -1), next(d)]
  ],
  [
    (l, a) => `the ${l.the} leading up to ${a}`,
    true,
    (l, d) => [moved(day(d), l, -1), day(d)]
  ],
  [
    (l, a) => `the ${l.the} immediately before ${a}`,
    true,
    (l, d) => [moved(day(d), l, -1), day(d)]
  ],
  [
    (l, a) => `${l.bare} starting ${a}`,
    false,
    (l, d) => [day(d), moved(day(d), l, 1)]
  ],
  [
    (l, a) => `the ${l.the} starting on ${a}`,
    true,
    (l, d) => [day(d), moved(day(d), l, 1)]
  ],
  [
    (l, a) => `${l.bare} beginning ${a}`,
    false,
    (l, d) => [day(d), moved(day(d), l, 1)]
  ],
  [
    (l, a) => `the ${l.the} immediately after ${a}`,
    true,
    (l, d) => [next(d), moved(next(d), l, 1)]
  ],
  [
    (l, a) => `the ${l.the} following ${a}`,
    true,
    (l, d) => [next(d), moved(next(d), l, 1)]
  ]
];
for (const [anchor, ...dates] of DAYS)
  for (const length of LONG)
    for (const [say, noun, bounds] of DAY_WINDOWS)
      add("a window in days on a day", say(length, anchor), noun, (clock) => {
        const [from, to] = bounds(length, dates[clock]);
        return span(from, to, "day");
      });

const SHIFTS: readonly (readonly [(l: Length, a: string) => string, 1 | -1])[] =
  [
    [(l, a) => `${l.bare} before ${a}`, -1],
    [(l, a) => `${l.bare} after ${a}`, 1],
    [(l, a) => `${l.bare} prior to ${a}`, -1],
    [(l, a) => `exactly ${l.bare} before ${a}`, -1],
    [(l, a) => `${a} minus ${l.bare}`, -1],
    [(l, a) => `${a} plus ${l.bare}`, 1]
  ];
for (const [say, sign] of SHIFTS) {
  for (const [anchor, ...dates] of DAYS)
    for (const length of LONG)
      add(
        "a length before or after a day",
        say(length, anchor),
        false,
        (clock) => {
          const moved1 = moved(day(dates[clock]), length, sign);
          return span(moved1, moved1.clone().add(1, "day"), "day");
        }
      );
  for (const [anchor, ...times] of INSTANTS)
    for (const length of SHORT)
      add(
        "a length before or after an instant",
        say(length, anchor),
        false,
        (clock) => {
          const at = moved(local(times[clock]), length, sign);
          return length.seconds
            ? span(at, at.clone().add(1, "second"), "second")
            : span(at, at.clone().add(1, "minute"), "minute");
        }
      );
}
for (const [anchor, ...dates] of DAYS)
  for (const length of LONG)
    add(
      "a length before or after a day",
      `the day ${length.bare} before ${anchor}`,
      false,
      (clock) => {
        const at = moved(day(dates[clock]), length, -1);
        return span(at, at.clone().add(1, "day"), "day");
      }
    );

const OPENING = ["first", "opening", "initial"];
const CLOSING = ["last", "final", "closing"];
const COUNTS: readonly (readonly [string, number])[] = [
  ["3", 3],
  ["five", 5],
  ["two", 2],
  ["10", 10]
];
for (const [anchor, mon, thu, unit] of PERIODS) {
  const bounds = [mon, thu];
  const inner: readonly (readonly [
    string,
    moment.unitOfTime.DurationConstructor,
    Precision
  ])[] =
    unit === "day"
      ? [
          ["hours", "hours", "minute"],
          ["minutes", "minutes", "minute"]
        ]
      : unit === "month"
        ? [["days", "days", "day"]]
        : [
            ["days", "days", "day"],
            ["months", "months", "month"]
          ];
  for (const [word, each, grain] of inner)
    for (const [said, count] of COUNTS) {
      if (each === "months" && unit === "quarter" && count > 2) continue;
      for (const edge of OPENING)
        add(
          "the first N units of a period",
          `the ${edge} ${said} ${word} of ${anchor}`,
          true,
          (clock) =>
            span(
              day(bounds[clock][0]),
              day(bounds[clock][0]).add(count, each),
              grain
            )
        );
      for (const edge of CLOSING)
        add(
          "the last N units of a period",
          `the ${edge} ${said} ${word} of ${anchor}`,
          true,
          (clock) =>
            span(
              day(bounds[clock][1]).subtract(count, each),
              day(bounds[clock][1]),
              grain
            )
        );
    }
  if (unit === "day") {
    add(
      "the first N units of a period",
      `the first hour of ${anchor}`,
      true,
      (clock) =>
        span(
          day(bounds[clock][0]),
          day(bounds[clock][0]).add(1, "hour"),
          "minute"
        )
    );
    add(
      "the last N units of a period",
      `the closing half hour of ${anchor}`,
      true,
      (clock) =>
        span(
          day(bounds[clock][1]).subtract(30, "minutes"),
          day(bounds[clock][1]),
          "minute"
        )
    );
  }
  if (unit === "year" || unit === "quarter")
    add(
      "the first N units of a period",
      `the first month of ${anchor}`,
      true,
      (clock) =>
        span(
          day(bounds[clock][0]),
          day(bounds[clock][0]).add(1, "month"),
          "month"
        )
    );
}

const WHOLE: readonly (readonly [
  (n: string) => string,
  moment.unitOfTime.StartOf,
  moment.unitOfTime.DurationConstructor,
  Precision
])[] = [
  [(n) => `the last ${n} complete calendar months`, "month", "months", "month"],
  [(n) => `the previous ${n} full calendar months`, "month", "months", "month"],
  [
    (n) => `the last ${n} completed calendar months`,
    "month",
    "months",
    "month"
  ],
  [
    (n) => `the ${n} complete calendar months before this one`,
    "month",
    "months",
    "month"
  ],
  [(n) => `the past ${n} whole months`, "month", "months", "month"],
  [
    (n) => `the ${n} full calendar months immediately preceding this month`,
    "month",
    "months",
    "month"
  ],
  [(n) => `the previous ${n} full calendar weeks`, "isoWeek", "weeks", "week"],
  [(n) => `the last ${n} complete weeks`, "isoWeek", "weeks", "week"],
  [(n) => `the last ${n} completed calendar weeks`, "isoWeek", "weeks", "week"],
  [
    (n) => `the ${n} full calendar weeks immediately preceding this week`,
    "isoWeek",
    "weeks",
    "week"
  ],
  [
    (n) => `the ${n} complete weeks before this one`,
    "isoWeek",
    "weeks",
    "week"
  ],
  [(n) => `the previous ${n} complete calendar years`, "year", "years", "year"],
  [(n) => `the last ${n} full calendar years`, "year", "years", "year"],
  [
    (n) => `the ${n} completed calendar years immediately before this one`,
    "year",
    "years",
    "year"
  ],
  [(n) => `the last ${n} full days before today`, "day", "days", "day"],
  [(n) => `the previous ${n} complete calendar days`, "day", "days", "day"],
  [
    (n) => `the ${n} complete days immediately before today`,
    "day",
    "days",
    "day"
  ]
];
for (const [say, edge, unit, grain] of WHOLE)
  for (const [said, count] of [
    ["2", 2],
    ["three", 3],
    ["4", 4],
    ["six", 6]
  ] as const)
    add("whole units counted back", say(said), true, (clock) => {
      const stop = local(CLOCKS[clock].now).startOf(edge);
      return span(stop.clone().subtract(count, unit), stop, grain);
    });
for (const [text, edge, unit, grain] of [
  ["last full week", "isoWeek", "weeks", "week"],
  ["the last complete calendar month", "month", "months", "month"],
  ["the previous full calendar year", "year", "years", "year"]
] as const)
  add("whole units counted back", text, true, (clock) => {
    const stop = local(CLOCKS[clock].now).startOf(edge);
    return span(stop.clone().subtract(1, unit), stop, grain);
  });

const BETWEEN: readonly ((a: string, b: string) => string)[] = [
  (a, b) => `from ${a} to ${b}`,
  (a, b) => `from ${a} until ${b}`,
  (a, b) => `from ${a} through ${b}`,
  (a, b) => `between ${a} and ${b}`,
  (a, b) => `starting ${a} and ending ${b}`,
  (a, b) => `from ${a} through to ${b}`,
  (a, b) => `from ${a} up to ${b}`,
  (a, b) => `starting on ${a} and going through ${b}`
];
for (const [first, ...starts] of DAYS)
  for (const [second, ...ends] of DAYS) {
    if (!starts.every((start, clock) => start < ends[clock])) continue;
    for (const say of BETWEEN)
      add("a range between two days", say(first, second), false, (clock) =>
        span(day(starts[clock]), next(ends[clock]), "day")
      );
  }
for (const [first, ...starts] of INSTANTS)
  for (const [second, ...ends] of INSTANTS) {
    if (!starts.every((start, clock) => start < ends[clock])) continue;
    for (const say of BETWEEN.slice(0, 5))
      add("a range between two instants", say(first, second), false, (clock) =>
        span(local(starts[clock]), local(ends[clock]), "minute")
      );
  }

const FREE_CARRIERS: readonly ((x: string) => string)[] = [
  (x) => x,
  (x) => `calls ${x} pls`,
  (x) => `${x}: which towers did the phone use?`,
  (x) => `${x}, who did she text?`,
  (x) => `um okay so ${x} any calls`,
  (x) => `her texts ${x}`,
  (x) => `Show Karim's logins ${x}.`,
  (x) => `right, was Lena's tablet active ${x}`
];
const NOUN_CARRIERS: readonly ((x: string) => string)[] = [
  (x) => `Show his calls for ${x}.`,
  (x) => `Did Karim's tablet go online during ${x}?`,
  (x) => `who rang Otso's mobile in ${x} pls`,
  (x) => `List her logins over ${x}`,
  (x) => `okay so the towers across ${x}`
];
const carriersOf = (entry: Case): readonly ((x: string) => string)[] =>
  entry.noun ? [...FREE_CARRIERS, ...NOUN_CARRIERS] : FREE_CARRIERS;

describe("The grid of composed forms", () => {
  it("has at least 2,000 cases over the relations", () =>
    expect(cases.length).toBeGreaterThanOrEqual(2000));

  const BATCH = 48;
  const batches = [...new Set(cases.map((entry) => entry.relation))].flatMap(
    (relation) => {
      const own = cases.filter((entry) => entry.relation === relation);
      return Array.from(
        { length: Math.ceil(own.length / BATCH) },
        (_unused, batch) =>
          [`${relation}, from case ${batch * BATCH + 1}`, own, batch] as const
      );
    }
  );
  describe.each(CLOCKS.map((clock, index) => [clock.name, index] as const))(
    "at %s",
    (_name, clock) => {
      it.each(batches)("%s", (_title, own, batch) => {
        const wrong = own
          .slice(batch * BATCH, (batch + 1) * BATCH)
          .flatMap((entry, offset) => {
            const carriers = carriersOf(entry);
            const sentence = carriers[
              (batch * BATCH + offset) % carriers.length
            ](entry.text);
            const got = readAt(sentence, CLOCKS[clock]);
            const want = entry.expected(clock);
            return JSON.stringify(got) === JSON.stringify(want)
              ? []
              : [
                  `${sentence} => ${JSON.stringify(got)} not ${JSON.stringify(want)}`
                ];
          });
        expect(wrong).toEqual([]);
      });
    }
  );
});

describe("Every carrier gives the same outcome for the same expression", () => {
  const sample = cases.filter((_entry, index) => index % 37 === 0);
  it.each(sample.map((entry) => [entry.text, entry] as const))(
    "%s",
    (_text, entry) => {
      const outcomes = carriersOf(entry).map(
        (carrier) =>
          `${JSON.stringify(readAt(carrier(entry.text), CLOCKS[0]))} for ${carrier(entry.text)}`
      );
      const want = JSON.stringify(entry.expected(0));
      expect(outcomes.filter((outcome) => !outcome.startsWith(want))).toEqual(
        []
      );
    }
  );
});

describe("A sample of the grid holds under extra words", () => {
  const sample = cases.filter((_entry, index) => index % 61 === 0);
  const HARMLESS = [
    " costing €4.20",
    " on firmware 3.1.2",
    " from desk 3",
    " (ref 7741)",
    " near gate 22",
    " serial MAR21",
    " in Lyon",
    " label reads FEB19",
    " mac ending 07:08"
  ];
  const TIMED = [" except Sundays", " until he left", " and Friday", " or so"];
  it.each(sample.map((entry) => [entry.text, entry] as const))(
    "%s",
    (_text, entry) => {
      const base = JSON.stringify(readAt(`calls ${entry.text}`, CLOCKS[0]));
      expect(base).toBe(JSON.stringify(entry.expected(0)));
      expect(
        HARMLESS.filter(
          (fragment) =>
            JSON.stringify(
              readAt(`calls ${entry.text}${fragment}`, CLOCKS[0])
            ) !== base
        )
      ).toEqual([]);
      expect(
        TIMED.filter((fragment) => {
          const got = readAt(`calls ${entry.text}${fragment}`, CLOCKS[0]);
          return !(typeof got === "object" && "ask" in got);
        })
      ).toEqual([]);
    }
  );
});

const at = (text: string): string => local(text).toISOString();
const NOW = at(CLOCKS[0].now);
const OTHER: readonly (readonly [string, Outcome])[] = [
  [
    "Not yesterday, the day before, did she log in?",
    { from: at("2026-12-05"), to: at("2026-12-06"), precision: "day" }
  ],
  [
    "Texts for all of last week and the week before that",
    { from: at("2026-11-23"), to: at("2026-12-07"), precision: "week" }
  ],
  [
    "her calls this month and the month before",
    { from: at("2026-11-01"), to: at("2027-01-01"), precision: "month" }
  ],
  [
    "the calendar year after twenty twenty",
    { from: at("2021-01-01"), to: at("2022-01-01"), precision: "year" }
  ],
  [
    "yesterday and today, as one period",
    { from: at("2026-12-06"), to: at("2026-12-08"), precision: "day" }
  ],
  [
    "his pings last week and this week",
    { from: at("2026-11-30"), to: at("2026-12-14"), precision: "week" }
  ],
  [
    "till the start of this week any roaming",
    { from: at("2026-12-01"), to: at("2026-12-07"), precision: "minute" }
  ],
  [
    "since the last day of last month",
    { from: at("2026-11-30"), to: at("2026-12-08"), precision: "day" }
  ],
  [
    "since midnight at the start of this week",
    { from: at("2026-12-07"), to: NOW, precision: "minute" }
  ],
  [
    "Was he online at midnight at the start of yesterday",
    { from: at("2026-12-06"), to: at("2026-12-06 00:01"), precision: "minute" }
  ],
  [
    "the Friday before the last day of last month",
    { from: at("2026-11-27"), to: at("2026-11-28"), precision: "day" }
  ],
  [
    "two Fridays before last Friday",
    { from: at("2026-11-20"), to: at("2026-11-21"), precision: "day" }
  ],
  [
    "the third day after 1 March 2026",
    { from: at("2026-03-04"), to: at("2026-03-05"), precision: "day" }
  ],
  [
    "the quarter before this one",
    { from: at("2026-07-01"), to: at("2026-10-01"), precision: "month" }
  ],
  [
    "the November before last November",
    { from: at("2025-11-01"), to: at("2025-12-01"), precision: "month" }
  ],
  [
    "the last complete clock hour before the current one",
    { from: at("2026-12-07 11:00"), to: NOW, precision: "minute" }
  ],
  [
    "the week before last week",
    { from: at("2026-11-23"), to: at("2026-11-30"), precision: "week" }
  ],
  [
    "3pm yesterday for 45 minutes",
    {
      from: at("2026-12-06 15:00"),
      to: at("2026-12-06 15:45"),
      precision: "minute"
    }
  ],
  [
    "9pm last Wednesday, start a six-hour window",
    {
      from: at("2026-12-02 21:00"),
      to: at("2026-12-03 03:00"),
      precision: "minute"
    }
  ],
  [
    "yesterday's last two hours",
    { from: at("2026-12-06 22:00"), to: at("2026-12-07"), precision: "minute" }
  ],
  [
    "the fifteenth day of last month",
    { from: at("2026-11-15"), to: at("2026-11-16"), precision: "day" }
  ],
  [
    "from the start of last week through the end of this week",
    { from: at("2026-11-30"), to: at("2026-12-14"), precision: "day" }
  ],
  [
    "from last Monday until the start of this week",
    { from: at("2026-11-30"), to: at("2026-12-07"), precision: "minute" }
  ],
  [
    "the day before yesterday through noon yesterday",
    { from: at("2026-12-05"), to: at("2026-12-06 12:00"), precision: "minute" }
  ],
  [
    "from noon on the last Friday of last month until midnight at the start of the following Monday",
    { from: at("2026-11-27 12:00"), to: at("2026-11-30"), precision: "minute" }
  ],
  [
    "calls in May 2026 and June",
    { from: at("2026-05-01"), to: at("2026-07-01"), precision: "month" }
  ],
  [
    "the opening hour of the day before yesterday",
    { from: at("2026-12-05"), to: at("2026-12-05 01:00"), precision: "minute" }
  ],
  [
    "from last Friday till the start of this week",
    { from: at("2026-12-04"), to: at("2026-12-07"), precision: "minute" }
  ],
  [
    "from yesterday up to the start of this week",
    { from: at("2026-12-06"), to: at("2026-12-07"), precision: "minute" }
  ],
  [
    "from 7pm last Thursday until midnight at the end of that day",
    { from: at("2026-12-03 19:00"), to: at("2026-12-04"), precision: "minute" }
  ],
  [
    "starting 1 January 2025, ending 2 March 2026",
    { from: at("2025-01-01"), to: at("2026-03-03"), precision: "day" }
  ],
  [
    "this month up to yesterday",
    { from: at("2026-12-01"), to: at("2026-12-07"), precision: "day" }
  ],
  [
    "at twenty three fifty nine yesterday",
    { from: at("2026-12-06 23:59"), to: at("2026-12-07"), precision: "minute" }
  ],
  [
    "oh three forty five yesterday morning",
    {
      from: at("2026-12-06 03:45"),
      to: at("2026-12-06 03:46"),
      precision: "minute"
    }
  ],
  [
    "at thirteen ten on 2 March 2026",
    {
      from: at("2026-03-02 13:10"),
      to: at("2026-03-02 13:11"),
      precision: "minute"
    }
  ],
  [
    "at twelve noon last Monday",
    {
      from: at("2026-11-30 12:00"),
      to: at("2026-11-30 12:01"),
      precision: "minute"
    }
  ],
  [
    "last Friday, between the hours of 2 and 4 in the afternoon",
    {
      from: at("2026-12-04 14:00"),
      to: at("2026-12-04 16:00"),
      precision: "minute"
    }
  ],
  [
    "In 2024, in March, on the 5th",
    { from: at("2024-03-05"), to: at("2024-03-06"), precision: "day" }
  ],
  [
    "June to August inclusive, the year before last",
    { from: at("2024-06-01"), to: at("2024-09-01"), precision: "month" }
  ],
  [
    "last year, in August, on the 14th",
    { from: at("2025-08-14"), to: at("2025-08-15"), precision: "day" }
  ],
  [
    "her longest call in calendar year 2016",
    { from: at("2016-01-01"), to: at("2017-01-01"), precision: "year" }
  ],
  [
    "the third quarter of calendar year 2021",
    { from: at("2021-07-01"), to: at("2021-10-01"), precision: "month" }
  ],
  [
    "calls last month plus the next 5 days",
    { from: at("2026-11-01"), to: at("2026-12-06"), precision: "day" }
  ],
  [
    "6pm yesterday plus the next 2 hours",
    {
      from: at("2026-12-06 18:00"),
      to: at("2026-12-06 20:00"),
      precision: "minute"
    }
  ],
  [
    "at 23:59 on 8 October 2025 plus the next minute",
    {
      from: at("2025-10-08 23:59"),
      to: at("2025-10-09 00:01"),
      precision: "minute"
    }
  ],
  [
    "the last day of last month through noon yesterday",
    { from: at("2026-11-30"), to: at("2026-12-06 12:00"), precision: "minute" }
  ],
  [
    "the year ending a week ago today",
    { from: at("2025-12-01"), to: at("2026-12-01"), precision: "day" }
  ],
  [
    "Last Tuesday, on the map at exactly 7:50 am",
    {
      from: at("2026-12-01 07:50"),
      to: at("2026-12-01 07:51"),
      precision: "minute"
    }
  ],
  ["calls through the end of last March", { ask: "from-when" }],
  ["calls the 3 days before last Friday to Monday", { ask: "several-dates" }],
  ["the first 2 hours of yesterday until noon", { ask: "several-dates" }],
  ["calls the week before that meeting", { ask: "event-relative" }],
  ["3 working days before last Friday", { ask: "part-of-period" }],
  ["the closing days of last month", { ask: "unread" }],
  ["calls around yesterday and today", { ask: "vague-period" }],
  ["the 3 days ending recently", { ask: "vague-period" }],
  ["the 45 minutes ending this morning", { ask: "part-of-day" }],
  ["the 3 days before the wedding", { ask: "event-relative" }]
];

describe("Other composed forms", () => {
  it.each(OTHER.map(([text, expected]) => [text, expected] as const))(
    "%s",
    (text, expected) => expect(readAt(text, CLOCKS[0])).toEqual(expected)
  );
});

const ZONED_DAYS = [
  "last Tuesday",
  "yesterday",
  "2 March 2026",
  "the day before yesterday",
  "on the first Monday of last month"
];
const ZONED_CLOCKS = [
  "at 14:00 UTC",
  "between noon and 2 pm UTC",
  "from 9:15 to 10:45 UTC",
  "at 01:15 UTC+2",
  "at 5pm Tokyo time",
  "from 22:00 to 23:30 GMT"
];
const APART: readonly ((day: string, clock: string) => string)[] = [
  (day, clock) => `${day}, how many texts ${clock}`,
  (day, clock) => `${day} which towers ${clock}`,
  (day, clock) => `um ${day} did Karim's phone ping ${clock}`,
  (day, clock) => `${clock}, who texted Lena ${day}`,
  (day, clock) => `${clock} any calls from Otso's mobile ${day} pls`
];

describe("A day and a clock in a named zone read the same apart as together", () => {
  it.each(
    ZONED_DAYS.flatMap((day) =>
      ZONED_CLOCKS.map((clock) => [day, clock] as const)
    )
  )("%s, %s", (day, clock) => {
    const together = readAt(`calls ${clock} ${day}`, CLOCKS[0]);
    expect(together).toMatchObject({ precision: "minute" });
    expect(
      APART.map((say) => say(day, clock)).filter(
        (sentence) =>
          JSON.stringify(readAt(sentence, CLOCKS[0])) !==
          JSON.stringify(together)
      )
    ).toEqual([]);
  });
});

const TO_NOW = [
  "so far",
  "up to now",
  "until now",
  "to date",
  "through now",
  "up to the present",
  "till right now"
];
const CURRENT: readonly (readonly [string, moment.unitOfTime.StartOf])[] = [
  ["today", "day"],
  ["this week", "isoWeek"],
  ["this month", "month"],
  ["this quarter", "quarter"],
  ["this year", "year"],
  ["the current month", "month"]
];

describe("A current period up to now runs from its start to the request clock", () => {
  it.each(
    CURRENT.flatMap(([period, unit]) =>
      TO_NOW.map((tail) => [`${period} ${tail}`, unit] as const)
    )
  )("%s", (text, unit) => {
    const expected = CLOCKS.map((clock) => ({
      from: local(clock.now).startOf(unit).toISOString(),
      to: local(clock.now).toISOString(),
      precision: "minute"
    }));
    for (const carrier of [...FREE_CARRIERS, ...NOUN_CARRIERS.slice(1)])
      expect(CLOCKS.map((clock) => readAt(carrier(text), clock))).toEqual(
        expected
      );
  });
});
interface Loose {
  readonly relation: string;
  readonly sentence: string;
  readonly expected: (clock: number) => Outcome;
}
const loose: Loose[] = [];

const SAID_CLOCKS: readonly (readonly [string, string])[] = [
  ["3:15 pm", "15:15"],
  ["noon", "12:00"],
  ["08:30", "08:30"],
  ["6am", "06:00"],
  ["19:40", "19:40"],
  ["9 p.m.", "21:00"]
];
const WITH_DAY: readonly ((clock: string, day: string) => string)[] = [
  (clock, day) => `at ${clock} ${day}`,
  (clock, day) => `${day} at ${clock}`,
  (clock, day) => `${day}, at ${clock}`,
  (clock, day) => `${clock} ${day}`
];
DAYS.forEach(([day, ...dates], row) =>
  SAID_CLOCKS.forEach(([said, time], column) =>
    WITH_DAY.forEach((order, index) =>
      loose.push({
        relation: "a clock time with its day",
        sentence: FREE_CARRIERS[(row + column + index) % FREE_CARRIERS.length](
          order(said, day)
        ),
        expected: (clock) => {
          const at = local(`${dates[clock]} ${time}`);
          return span(at, at.clone().add(1, "minute"), "minute");
        }
      })
    )
  )
);

const FULL_HOURS: readonly (readonly [string, string])[] = [
  ["8am", "08:00"],
  ["9pm", "21:00"],
  ["14:00", "14:00"],
  ["noon", "12:00"]
];
const HOUR_SAID: readonly ((clock: string, day: string) => string)[] = [
  (clock, day) => `the ${clock} hour ${day}`,
  (clock, day) => `${day}, the whole ${clock} hour`,
  (clock, day) =>
    `during the ${clock} hour ${/^\d/.test(day) ? "on " : ""}${day}`
];
DAYS.forEach(([day, ...dates], row) =>
  FULL_HOURS.forEach(([said, time], column) =>
    HOUR_SAID.forEach((order, index) =>
      loose.push({
        relation: "the hour that starts at a clock time",
        sentence: FREE_CARRIERS[(row + column + index) % FREE_CARRIERS.length](
          order(said, day)
        ),
        expected: (clock) => {
          const at = local(`${dates[clock]} ${time}`);
          return span(at, at.clone().add(1, "hour"), "minute");
        }
      })
    )
  )
);

const APART_SAID: readonly ((frame: string, part: string) => string)[] = [
  (frame, part) => `${frame}, who rang him ${part}?`,
  (frame, part) => `${part}, any calls, ${frame}`,
  (frame, part) => `${frame}, ${part}`,
  (frame, part) => `um ${frame} did Lena text ${part}`
];
const apart = (
  frame: string,
  part: string,
  expected: (clock: number) => Outcome
): void =>
  APART_SAID.forEach((say) =>
    loose.push({
      relation: "a frame and a part said apart",
      sentence: say(frame, part),
      expected
    })
  );

for (const [frame, year] of [
  ["last year", 2025],
  ["the year before last", 2024],
  ["in 2023", 2023]
] as const)
  for (const [part, first, last] of [
    ["in March", 3, 3],
    ["March to May", 3, 5],
    ["in August", 8, 8]
  ] as const)
    apart(frame, part, () =>
      span(
        local(`${year}-${String(first).padStart(2, "0")}-01`),
        local(`${year}-${String(last).padStart(2, "0")}-01`).add(1, "month"),
        "month"
      )
    );
for (const [frame, ...months] of [
  ["last month", "2026-11", "2026-09"],
  ["the month before last", "2026-10", "2026-08"],
  ["March 2026", "2026-03", "2026-03"]
] as const)
  for (const [part, number] of [
    ["on the 9th", "09"],
    ["on the 21st", "21"],
    ["on the 16th", "16"]
  ] as const)
    apart(frame, part, (clock) =>
      span(
        local(`${months[clock]}-${number}`),
        local(`${months[clock]}-${number}`).add(1, "day"),
        "day"
      )
    );
for (const [frame, ...mondays] of [
  ["last week", "2026-11-30", "2026-10-05"],
  ["the week before last", "2026-11-23", "2026-09-28"],
  ["two weeks ago", "2026-11-23", "2026-09-28"]
] as const)
  for (const [part, offset] of [
    ["on Tuesday", 1],
    ["the Thursday", 3],
    ["on the Friday", 4]
  ] as const)
    apart(frame, part, (clock) =>
      span(
        local(mondays[clock]).add(offset, "days"),
        local(mondays[clock]).add(offset + 1, "days"),
        "day"
      )
    );
for (const [frame, ...dates] of [
  ["yesterday", "2026-12-06", "2026-10-14"],
  ["last Friday", "2026-12-04", "2026-10-09"],
  ["on 2 March 2026", "2026-03-02", "2026-03-02"]
] as const)
  for (const [part, from, to] of [
    ["at 6:40 pm", "18:40", "18:41"],
    ["between 2pm and 4pm", "14:00", "16:00"],
    ["from 09:00 to 10:30", "09:00", "10:30"]
  ] as const)
    apart(frame, part, (clock) =>
      span(
        local(`${dates[clock]} ${from}`),
        local(`${dates[clock]} ${to}`),
        "minute"
      )
    );

const SAME_DATE: readonly (readonly [string, string])[] = [
  ["the 4th of October two years ago", "4 October 2024"],
  ["the 9th of last month", "9 November 2026"],
  ["5 May last year", "5 May 2025"],
  ["yesterday", "6 December 2026"],
  ["last Friday", "4 December 2026"],
  ["a week ago today", "30 November 2026"],
  ["the first Monday of last month", "2 November 2026"],
  ["the day before yesterday", "5 December 2026"],
  ["the last day of last month", "30 November 2026"],
  ["last month", "November 2026"],
  ["last year", "2025"],
  ["March last year", "March 2025"],
  ["the month before last", "October 2026"]
];
const RANGE_ENDS = ["through the end of", "until", "up to", "till", "since"];

describe("One date expression is one end of a range, whatever stands before it", () => {
  it.each(
    SAME_DATE.flatMap(([said, plain]) =>
      RANGE_ENDS.map((lead) => [lead, said, plain] as const)
    )
  )("%s %s", (lead, said, plain) =>
    expect(
      readAt(`show her texts ${lead} ${said}, oldest first`, CLOCKS[0])
    ).toEqual(
      readAt(`show her texts ${lead} ${plain}, oldest first`, CLOCKS[0])
    )
  );
});

const ASKED_WITH_A_CLOCK = [
  "texts between 23:50 and 00:10 on either side of 3 June 2026",
  "texts between 23:50 and 00:10 around midnight on 3 June 2026",
  "who rang her at 14:00",
  "her logins at 09:30 before the meeting",
  "calls at 17:45 recently",
  "texts from 22:00 to 23:15 yesterday and Friday",
  "pings at 06:10 every Monday"
];

describe("A zone never removes a question", () => {
  it.each(ASKED_WITH_A_CLOCK)("%s", (text) => {
    const plain = readAt(text, CLOCKS[0]);
    expect(plain).toHaveProperty("ask");
    const at = text.search(/\d{1,2}:\d{2}(?!.*\d{1,2}:\d{2})/);
    const zoned = `${text.slice(0, at + 5)} UTC${text.slice(at + 5)}`;
    expect(readAt(zoned, CLOCKS[0])).toEqual(plain);
  });
});

for (const [anchor, ...dates] of DAYS)
  for (const [said, count] of [
    ["2", 2],
    ["three", 3],
    ["5", 5]
  ] as const) {
    const more: readonly (readonly [string, number, number])[] = [
      [`${anchor} plus the next ${said} days`, 0, count + 1],
      [`${anchor} and the following ${said} days`, 0, count + 1],
      [`${anchor} and the ${said} days after`, 0, count + 1],
      [`${anchor} and the ${said} days before`, -count, 1]
    ];
    for (const [text, first, last] of more)
      loose.push({
        relation: "a day and more days next to it",
        sentence:
          FREE_CARRIERS[(count + first + 8) % FREE_CARRIERS.length](text),
        expected: (clock) =>
          span(
            day(dates[clock]).add(first, "days"),
            day(dates[clock]).add(last, "days"),
            "day"
          )
      });
  }
for (const [anchor, ...dates] of DAYS)
  for (const [word, shift] of [
    ["before", -1],
    ["after", 1]
  ] as const)
    loose.push({
      relation: "the day before or after a day",
      sentence: `the day ${word} ${anchor}, who did she text?`,
      expected: (clock) =>
        span(
          day(dates[clock]).add(shift, "days"),
          day(dates[clock]).add(shift + 1, "days"),
          "day"
        )
    });

describe("Parts said apart and clocks with their day", () => {
  const relations = [...new Set(loose.map((entry) => entry.relation))];
  describe.each(CLOCKS.map((clock, index) => [clock.name, index] as const))(
    "at %s",
    (_name, clock) => {
      it.each(relations)("%s", (relation) => {
        expect(
          loose
            .filter((entry) => entry.relation === relation)
            .flatMap((entry) => {
              const got = JSON.stringify(readAt(entry.sentence, CLOCKS[clock]));
              return got === JSON.stringify(entry.expected(clock))
                ? []
                : [`${entry.sentence} => ${got}`];
            })
        ).toEqual([]);
      });
    }
  );
});
