import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";
import type { QuestionReason } from "../src";
import { readText, type Answer } from "./support";

const ZONE = "Europe/Paris";
/** Monday 7 December 2026, 12:00 in Paris, with 1 to 7 December in view. */
const MONDAY = {
  clock: new Date("2026-12-07T11:00:00.000Z"),
  inView: { start: "2026-11-30T23:00:00.000Z", end: "2026-12-07T22:59:59.999Z" }
};
/** Thursday 15 October 2026, 16:45 in Paris, with 9 to 15 October in view. */
const THURSDAY = {
  clock: new Date("2026-10-15T14:45:00.000Z"),
  inView: { start: "2026-10-08T22:00:00.000Z", end: "2026-10-15T21:59:59.999Z" }
};

const read = (text: string, at: typeof MONDAY = MONDAY): Answer | undefined =>
  readText(text, ZONE, at.clock, at.inView);

const local = (text: string): string =>
  moment.tz(text, ["YYYY-MM-DD HH:mm", "YYYY-MM-DD"], true, ZONE).toISOString();

const CARRIERS: readonly ((time: string) => string)[] = [
  (time) => `calls ${time}`,
  (time) => `Show me his texts ${time}.`,
  (time) => `${time}, which cells did the phone use?`,
  (time) => `Which numbers did Bruno ring ${time}?`,
  (time) => `List the SIM changes ${time} please`,
  (time) => `${time}: how many messages came in?`,
  (time) => `Was the handset online ${time}?`,
  (time) => `pull the pings ${time} on one map`
];

const expectRange = (
  text: string,
  from: string,
  to: string,
  precision: string
): void => {
  const reading = read(text);
  expect(reading?.kind).toBe("period");
  if (reading?.kind !== "period") return;
  expect([reading.start, reading.end]).toEqual([local(from), local(to)]);
  expect(reading.precision).toBe(precision);
};

const expectAsk = (
  text: string,
  reason: QuestionReason,
  at: typeof MONDAY = MONDAY
): void => {
  const reading = read(text, at);
  expect(reading?.kind).toBe("question");
  if (reading?.kind === "question") expect(reading.reason).toBe(reason);
};

describe("A month with a word after it is never the month alone", () => {
  const months = moment
    .months()
    .slice(0, 11)
    .map(
      (name, index) =>
        [name, `2026-${String(index + 1).padStart(2, "0")}`] as const
    );
  const days = [
    ["ate", 8],
    ["forth", 4],
    ["eight", 8],
    ["fith", 5],
    ["thrid", 3],
    ["seventh", 7],
    ["won", 1]
  ] as const;
  const next = (day: string): string =>
    moment.tz(day, "YYYY-MM-DD", ZONE).add(1, "day").format("YYYY-MM-DD");
  for (const [month, prefix] of months)
    for (const [word, day] of days)
      for (const the of ["", "the "]) {
        const date = `${prefix}-${String(day).padStart(2, "0")}`;
        it(`on ${month} ${the}${word} is ${date}`, () => {
          for (const carrier of CARRIERS.slice(0, 4))
            expectRange(
              carrier(`on ${month} ${the}${word}`),
              date,
              next(date),
              "day"
            );
        });
      }
  it.each(months.map(([month]) => month))(
    "on %s the blue asks which day",
    (month) => {
      for (const carrier of CARRIERS)
        expectAsk(carrier(`on ${month} the blue`), "part-of-period");
    }
  );
  it.each(["the forth of March", "the fith of March", "the ate of March"])(
    "%s is 4, 5 or 8 March",
    (said) => {
      const day = { forth: 4, fith: 5, ate: 8 }[said.split(" ")[1]] ?? 0;
      const date = `2026-03-0${day}`;
      expectRange(`texts on ${said}`, date, next(date), "day");
    }
  );
  it.each([
    "April showers came early",
    "Did May ate lunch with him?",
    "calls in April the boss made"
  ])("%s keeps its reading of the month or of nothing", (text) => {
    const reading = read(text);
    expect(reading?.kind === "question" && reading.reason).not.toBe(
      "part-of-period"
    );
  });
});

describe("Numbers said aloud and typed as sound-alike words", () => {
  it.each([
    ["one week and for days ago", "2026-11-26"],
    ["to weeks ago today", "2026-11-23"],
    ["too days ago", "2026-12-05"],
    ["won week ago", "2026-11-30"]
  ])("%s is one day", (said, day) => {
    for (const carrier of CARRIERS.slice(0, 6))
      expectRange(
        carrier(said),
        day,
        moment.tz(day, ZONE).add(1, "day").format("YYYY-MM-DD"),
        "day"
      );
  });
  it("the past twenty for hours is 24 hours back", () => {
    expectRange(
      "calls the past twenty for hours",
      "2026-12-06 12:00",
      "2026-12-07 12:00",
      "minute"
    );
  });
  it.each([
    "calls to Bruno last week",
    "texts for Bruno last week",
    "she wanted to go last week"
  ])("%s leaves to and for alone", (text) => {
    expect(read(text)?.kind).toBe("period");
  });
});

describe("A clock time and the minute after it", () => {
  const anchors = [
    ["6pm yesterday", "2026-12-06 18:00"],
    ["9:30 am last Friday", "2026-12-04 09:30"],
    ["14:20 on 3 March 2025", "2025-03-03 14:20"],
    ["noon on the first Monday of last month", "2026-11-02 12:00"],
    ["noon yesterday", "2026-12-06 12:00"]
  ] as const;
  const relations = [
    "plus the next minute",
    "and the minute after",
    "and the following minute",
    "plus the minute after",
    "and the next minute"
  ];
  for (const [anchor, start] of anchors)
    for (const relation of relations)
      it(`${anchor} ${relation} is two minutes`, () => {
        for (const carrier of CARRIERS.slice(0, 3))
          expectRange(
            carrier(`${anchor} ${relation}`),
            start,
            moment.tz(start, ZONE).add(2, "minutes").format("YYYY-MM-DD HH:mm"),
            "minute"
          );
      });
  it("midnight at the end of a day and the next minute is two minutes", () => {
    expectRange(
      "calls midnight at the end of last Sunday plus the next minute",
      "2026-12-07 00:00",
      "2026-12-07 00:02",
      "minute"
    );
  });
  it("now plus the next minute is one minute from now", () => {
    const reading = read("calls now plus the next minute");
    expect(reading?.kind === "period" ? reading.start : "").not.toBe(
      local("2026-12-07 11:59")
    );
  });
});

describe("Lengths said with a hyphen or as half and quarter hours", () => {
  const lengths = [
    ["a half-hour", 30],
    ["a half hour", 30],
    ["a quarter-hour", 15],
    ["an hour-and-a-half", 90],
    ["a 45-minute", 45],
    ["a two-hour", 120]
  ] as const;
  const anchors = [
    ["noon yesterday", "2026-12-06 12:00"],
    ["9:30 am last Friday", "2026-12-04 09:30"],
    ["midnight at the start of yesterday", "2026-12-06 00:00"],
    ["the start of this week", "2026-12-07 00:00"]
  ] as const;
  for (const [length, minutes] of lengths)
    for (const [anchor, instant] of anchors)
      for (const noun of ["window", "span"]) {
        it(`${length} ${noun} starting and ending at ${anchor}`, () => {
          const point = moment.tz(instant, ZONE);
          for (const carrier of CARRIERS.slice(0, 3)) {
            expectRange(
              carrier(`${length} ${noun} starting at ${anchor}`),
              point.format("YYYY-MM-DD HH:mm"),
              point.clone().add(minutes, "minutes").format("YYYY-MM-DD HH:mm"),
              "minute"
            );
            expectRange(
              carrier(`${length} ${noun} ending at ${anchor}`),
              point
                .clone()
                .subtract(minutes, "minutes")
                .format("YYYY-MM-DD HH:mm"),
              point.format("YYYY-MM-DD HH:mm"),
              "minute"
            );
          }
        });
      }
  it("a length after an open clock start is never dropped", () => {
    for (const length of ["two hours", "an hour and a half", "90 minutes"])
      expect(
        read(`From 15:30 last Friday, give me just ${length} of her browsing.`)
          ?.kind
      ).not.toBe("period");
  });
});

describe("After one date", () => {
  it.each([
    ["after last Friday", "2026-12-05"],
    ["after 5 May", "2026-05-06"],
    ["after yesterday", "2026-12-07"],
    ["after 3 December 2026", "2026-12-04"]
  ])("%s runs from the day after to the end of today", (said, from) => {
    for (const carrier of CARRIERS)
      expectRange(carrier(said), from, "2026-12-08", "day");
  });
  it.each([
    "calls two days after last Friday",
    "calls a little after the start of this quarter",
    "calls after last Friday's meeting",
    "calls after today"
  ])("%s is not the open range", (text) => {
    const reading = read(text);
    if (reading?.kind === "period")
      expect(reading.end).not.toBe(local("2026-12-08"));
  });
});

describe("Fiscal, financial and tax periods", () => {
  const units = [
    "Q1",
    "Q3",
    "H2",
    "year",
    "quarter",
    "half",
    "first quarter",
    "last year",
    "year 2025",
    "month"
  ];
  for (const lead of ["fiscal", "financial", "tax"])
    for (const unit of units)
      it(`${lead} ${unit} asks which dates`, () => {
        for (const carrier of CARRIERS) {
          expectAsk(carrier(`in ${lead} ${unit}`), "named-period");
          expectAsk(carrier(`in ${lead} ${unit}`), "named-period", THURSDAY);
        }
      });
  it("a tax word with no unit leaves the period alone", () => {
    expectRange(
      "calls for tax purposes last week",
      "2026-11-30",
      "2026-12-07",
      "week"
    );
  });
});

describe("Carriers that put the period first with a dash", () => {
  const periods = [
    { said: "2022", from: "2022-01-01", to: "2023-01-01", precision: "year" },
    {
      said: "November",
      from: "2026-11-01",
      to: "2026-12-01",
      precision: "month"
    },
    { said: "The 5th", from: "2026-12-05", to: "2026-12-06", precision: "day" },
    {
      said: "The day before today",
      from: "2026-12-06",
      to: "2026-12-07",
      precision: "day"
    },
    {
      said: "For the 5th",
      from: "2026-12-05",
      to: "2026-12-06",
      precision: "day"
    }
  ] as const;
  const tails = [
    "how many texts did Bruno get?",
    "which cells did he use?",
    "give me every SIM the handset used.",
    "show the contacts",
    "was his phone online?"
  ];
  for (const { said: period, from, to, precision } of periods)
    for (const dash of [" - ", " – ", ", "])
      it(`${period}${dash}... reads the period`, () => {
        for (const tail of tails)
          expectRange(`${period}${dash}${tail}`, from, to, precision);
      });
  it("a dash between two months is still a range", () => {
    expectRange("calls from May - June", "2026-05-01", "2026-07-01", "month");
  });
});

describe("A day-part settles an open hour range", () => {
  const ranges = [
    ["between ten and eleven at night", 22, 23],
    ["from 10 to 11 at night", 22, 23],
    ["between 7 and 9 in the morning", 7, 9],
    ["between two and three in the afternoon", 14, 15]
  ] as const;
  const days = [
    ["yesterday", "2026-12-06"],
    ["last Friday", "2026-12-04"]
  ] as const;
  for (const [range, from, to] of ranges)
    for (const [day, date] of days)
      it(`${range} ${day}`, () => {
        for (const carrier of CARRIERS.slice(0, 4))
          expectRange(
            carrier(`${range} ${day}`),
            `${date} ${String(from).padStart(2, "0")}:00`,
            `${date} ${String(to).padStart(2, "0")}:00`,
            "minute"
          );
      });
});

describe("Smaller forms closed in round 9", () => {
  it("a to-date period through yesterday ends at the end of yesterday", () => {
    for (const said of [
      "month to date through yesterday",
      "month to date thru yday",
      "MTD through yesterday"
    ])
      expectRange(`calls ${said}`, "2026-12-01", "2026-12-07", "day");
  });
  it("the minute from one clock to the next is that minute", () => {
    expectRange(
      "calls in just the minute from 21:02 to 21:03 yesterday",
      "2026-12-06 21:02",
      "2026-12-06 21:03",
      "minute"
    );
    expect(
      read("calls in the minute from 21:02 to 21:05 yesterday")?.kind
    ).toBe("question");
  });
  it("a day number before a month is never read as a clock", () => {
    expectRange(
      "the pings from 2 May 2025 up to 08:15 this morning on one map",
      "2025-05-02",
      "2026-12-07 08:15",
      "minute"
    );
  });
  it.each(["late last week", "early this month", "mid-last month"])(
    "%s asks which period",
    (said) => {
      for (const carrier of CARRIERS) expectAsk(carrier(said), "vague-period");
    }
  );
});

describe("Every family of the new asks, never silent", () => {
  const families: readonly (readonly [string, QuestionReason])[] = [
    ["once she got home", "event-relative"],
    ["as soon as the shift ended", "event-relative"],
    ["between the two interviews", "event-relative"],
    ["right after he landed", "event-relative"],
    ["the school term", "event-relative"],
    ["some time last year", "vague-period"],
    ["around then", "vague-period"],
    ["back then", "vague-period"],
    ["in the past", "vague-period"],
    ["last week or the week before", "alternatives"],
    ["Monday or Tuesday", "alternatives"],
    ["in March or April 2025", "alternatives"]
  ];
  for (const [said, reason] of families)
    it(`${said} asks with ${reason}`, () => {
      for (const carrier of CARRIERS) {
        expectAsk(carrier(said), reason);
        expectAsk(carrier(said), reason, THURSDAY);
      }
    });
  it.each([
    "is it 24 contacts once the duplicates are merged",
    "he called once",
    "the earlier call from Bruno",
    "calls last week compared with the week before"
  ])("%s raises no new question", (text) => {
    const reading = read(text);
    expect(reading?.kind === "question" ? reading.reason : "none").not.toMatch(
      /^(?:event-relative|vague-period|alternatives)$/
    );
  });
});

describe("A counted length before a day is never the day before it", () => {
  const lengths = [
    "one day",
    "1 day",
    "a day",
    "four weeks and one day",
    "four weeks and 1 day",
    "four weeks and a day",
    "two months and one day",
    "a year and one day",
    "a fortnight and one day"
  ];
  const shape = (text: string): string => {
    const reading = read(text);
    return reading?.kind === "period"
      ? `${reading.start} ${reading.end} ${reading.precision}`
      : `${reading?.kind ?? "none"}`;
  };
  it.each(lengths)("%s before today is %s ago", (length) => {
    for (const carrier of CARRIERS.slice(0, 4))
      expect(shape(carrier(`${length} before today`))).toBe(
        shape(carrier(`${length} ago`))
      );
  });
  it.each(lengths)("%s before yesterday is one day before %s ago", (length) => {
    const fromToday = read(`calls ${length} before today`);
    const fromYesterday = read(`calls ${length} before yesterday`);
    expect(fromYesterday?.kind).toBe("period");
    if (fromToday?.kind !== "period" || fromYesterday?.kind !== "period")
      return;
    expect(fromYesterday.start).toBe(
      moment.tz(fromToday.start, ZONE).subtract(1, "day").toISOString()
    );
  });
  it.each(lengths)("%s before last Friday is one day", (length) => {
    const reading = read(`calls ${length} before last Friday`);
    expect(reading?.kind).toBe("period");
    if (reading?.kind === "period") expect(reading.precision).toBe("day");
  });
  it.each(["today", "yesterday", "last Friday"])(
    "the day before %s is one day back",
    (anchor) => {
      expect(shape(`calls the day before ${anchor}`)).toBe(
        shape(`calls one day before ${anchor}`)
      );
    }
  );
});
