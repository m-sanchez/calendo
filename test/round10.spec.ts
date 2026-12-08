import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";
import type { QuestionReason } from "../src";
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

const read = (text: string, at: At = MONDAY): Answer | undefined =>
  readText(text, ZONE, at.clock, at.inView);

const local = (text: string): string =>
  moment.tz(text, ["YYYY-MM-DD HH:mm", "YYYY-MM-DD"], true, ZONE).toISOString();

const CARRIERS: readonly ((time: string) => string)[] = [
  (time) => `texts ${time}`,
  (time) => `Pull up her call log ${time}.`,
  (time) => `${time}, which masts did the handset hit?`,
  (time) => `Who did Ilse message ${time}?`,
  (time) => `give me the data sessions ${time} thanks`,
  (time) => `${time}: any roaming events?`,
  (time) => `Was the burner switched on ${time}?`,
  (time) => `map the location pings ${time} for me`
];

const outcome = (text: string, at: At = MONDAY): string => {
  const reading = read(text, at);
  if (!reading) return "none";
  return reading.kind === "period"
    ? `${reading.start} ${reading.end} ${reading.precision}`
    : `ask ${reading.reason}`;
};

const expectRange = (
  text: string,
  from: string,
  to: string,
  precision: string,
  at: At = MONDAY
): void => {
  const reading = read(text, at);
  expect(reading?.kind).toBe("period");
  if (reading?.kind !== "period") return;
  expect([reading.start, reading.end]).toEqual([local(from), local(to)]);
  expect(reading.precision).toBe(precision);
};

const expectAsk = (
  text: string,
  reason: QuestionReason,
  at: At = MONDAY
): void => {
  const reading = read(text, at);
  expect(reading?.kind).toBe("question");
  if (reading?.kind === "question") expect(reading.reason).toBe(reason);
};

describe("Bare now reads the request clock", () => {
  // "Now," opening a question is a discourse word, not the clock.
  it.each(
    CARRIERS.filter((_carrier, index) => index !== 2).map(
      (carrier) => [carrier("now")] as const
    )
  )("%s", (text) => {
    for (const [at, minute] of [
      [MONDAY, "2026-12-07 12:00"],
      [THURSDAY, "2026-10-15 16:45"]
    ] as const)
      expectRange(
        text,
        minute,
        moment.tz(minute, ZONE).add(1, "minute").format("YYYY-MM-DD HH:mm"),
        "minute",
        at
      );
  });
  it.each([
    "to his brother",
    "to the lawyer",
    "for her sister",
    "to Bruno",
    "please",
    "to the landline in Lyon"
  ])("now %s is the same as now", (tail) => {
    for (const at of [MONDAY, THURSDAY])
      expect(outcome(`texts now ${tail}`, at)).toBe(outcome("texts now", at));
  });
  it.each([
    "Now show me his contacts",
    "now what about the SIM swaps",
    "ok now list the paired devices",
    "every now and then he rings Bruno"
  ])("%s gives no period", (text) => {
    expect(read(text)?.kind).not.toBe("period");
  });
  it("now to Friday is a range, not the current minute", () => {
    const reading = read("texts from now to Friday");
    expect(reading?.kind === "period" && reading.end).not.toBe(
      local("2026-12-07 12:01")
    );
  });
});

describe("Rolling periods counted in quarters, halves, trimesters and semesters", () => {
  const units = [
    ["quarters", 3],
    ["trimesters", 3],
    ["halves", 6],
    ["semesters", 6],
    ["half-years", 6]
  ] as const;
  const leads = ["the past", "the last", "in the past", "over the last"];
  for (const [unit, months] of units)
    for (const count of [2, 3])
      it(`${count} ${unit} back are ${count * months} months up to today`, () => {
        for (const [at, today] of [
          [MONDAY, "2026-12-07"],
          [THURSDAY, "2026-10-15"]
        ] as const)
          for (const [index, lead] of leads.entries())
            expectRange(
              CARRIERS[index * 2](`${lead} ${count} ${unit}`),
              moment
                .tz(today, ZONE)
                .subtract(count * months, "months")
                .format("YYYY-MM-DD"),
              moment.tz(today, ZONE).add(1, "day").format("YYYY-MM-DD"),
              "day",
              at
            );
      });
  it("the last 2 full quarters stay whole calendar quarters", () => {
    expectRange(
      "texts the last 2 full quarters",
      "2026-04-01",
      "2026-10-01",
      "month"
    );
  });
});

describe("A compound length with or without and reads the same", () => {
  const lengths = [
    ["2 weeks 1 day", 15],
    ["1 week 3 days", 10],
    ["three weeks two days", 23],
    ["a week, 2 days", 9]
  ] as const;
  const anchors = [
    ["before last Friday", "2026-12-04", -1],
    ["after 3 May 2025", "2025-05-03", 1],
    ["before yesterday", "2026-12-06", -1]
  ] as const;
  for (const [length, days] of lengths)
    for (const [anchor, day, sign] of anchors)
      it(`${length} ${anchor}`, () => {
        const target = moment.tz(day, ZONE).add(sign * days, "days");
        for (const carrier of CARRIERS.slice(0, 4)) {
          expectRange(
            carrier(`${length} ${anchor}`),
            target.format("YYYY-MM-DD"),
            target.clone().add(1, "day").format("YYYY-MM-DD"),
            "day"
          );
          expect(outcome(carrier(`${length} ${anchor}`))).toBe(
            outcome(
              carrier(
                `${length.replace(/,?\s+(?=\S+\s+days?$)/, " and ")} ${anchor}`
              )
            )
          );
        }
      });
});

describe("The first or last units of a year", () => {
  it.each([
    ["the first year of 2025", "2025-01-01", "2026-01-01", "year"],
    ["the first calendar year of 2025", "2025-01-01", "2026-01-01", "year"],
    ["the first weekend of 2025", "2025-01-04", "2025-01-06", "day"],
    ["the first weekend of 2023", "2023-01-07", "2023-01-09", "day"],
    ["the last weekend of 2022", "2022-12-24", "2022-12-26", "day"],
    ["the last weekend of 2023", "2023-12-30", "2024-01-01", "day"],
    ["the first weekend of last year", "2025-01-04", "2025-01-06", "day"]
  ] as [string, string, string, string][])(
    "%s",
    (said, from, to, precision) => {
      for (const carrier of CARRIERS)
        expectRange(carrier(said), from, to, precision);
    }
  );
  it.each([
    "the first week of 2025",
    "the last week of 2025",
    "the first week of last year",
    "the final week of 2019",
    "the first full week of next year",
    "the first fortnight of 2025",
    "the first 2 weeks of 2025",
    "the last 3 weeks of 2024",
    "the first fortnight of May 2025",
    "the last two weeks of last month"
  ])("%s asks which seven days", (said) => {
    for (const carrier of CARRIERS) expectAsk(carrier(said), "month-week");
  });
  it.each([
    "the first decade of 2025",
    "the last decade of 2020",
    "the second decade of 2010"
  ])("%s asks which years", (said) => {
    for (const carrier of CARRIERS) expectAsk(carrier(said), "vague-period");
  });
  it.each([
    "the past 2 weekends",
    "the last three weekends",
    "the previous 4 weekends"
  ])("%s asks about several separate periods", (said) => {
    for (const carrier of CARRIERS) expectAsk(carrier(said), "several-dates");
  });
  it.each(["a moment ago", "moments ago"])("%s asks which period", (said) => {
    for (const carrier of CARRIERS) expectAsk(carrier(said), "vague-period");
  });
});

describe("A clock time and the minute after it, in more wordings", () => {
  const anchors = [
    ["7pm yesterday", "2026-12-06 19:00"],
    ["22:15 last Thursday", "2026-12-03 22:15"],
    ["noon on 9 June 2025", "2025-06-09 12:00"],
    ["midnight at the end of last Sunday", "2026-12-07 00:00"],
    ["midnight at the start of yesterday", "2026-12-06 00:00"]
  ] as const;
  const relations = [
    "and the minute that follows",
    "and the minute which follows",
    "and the subsequent minute",
    "and the succeeding minute",
    "and the minute right after",
    "and the minute immediately after",
    "and the minute just after",
    "and the one minute after",
    "plus the minute that comes after"
  ];
  for (const [anchor, start] of anchors)
    for (const relation of relations)
      it(`${anchor} ${relation} is two minutes`, () => {
        for (const carrier of CARRIERS.slice(0, 4))
          expectRange(
            carrier(`${anchor} ${relation}`),
            start,
            moment.tz(start, ZONE).add(2, "minutes").format("YYYY-MM-DD HH:mm"),
            "minute"
          );
      });
});

describe("A boundary with the next units reads the same after a preposition", () => {
  const NOUN_CARRIERS: readonly ((time: string) => string)[] = [
    (time) => `Show his calls for ${time}.`,
    (time) => `Was her tablet online during ${time}?`,
    (time) => `who rang the burner in ${time}`,
    (time) => `List the logins over ${time}`,
    (time) => `the masts across ${time}`
  ];
  it.each([
    [
      "the start of this week plus the next ninety minutes",
      "2026-12-07 00:00",
      "2026-12-07 01:30"
    ],
    [
      "the start of last month plus the next 2 hours",
      "2026-11-01 00:00",
      "2026-11-01 02:00"
    ],
    [
      "the start of today plus the next 45 minutes",
      "2026-12-07 00:00",
      "2026-12-07 00:45"
    ]
  ] as [string, string, string][])("%s", (said, from, to) => {
    for (const carrier of NOUN_CARRIERS)
      expectRange(carrier(said), from, to, "minute");
  });
});

describe("A label after a bare month or day number changes nothing", () => {
  const labels = [" the game 2048", " the build 77", " the model X200"];
  it.each("January|The 5th|March|the 21st".split("|"))("%s", (said) => {
    for (const label of labels)
      expect(outcome(`${said}${label}`)).toBe(outcome(said));
  });
});
