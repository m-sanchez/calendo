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
const readAlone = (text: string, at: At = MONDAY): Answer | undefined =>
  readText(text, ZONE, at.clock);

const shownOf = (reading: Answer | undefined): string => {
  if (!reading) return "none";
  return reading.kind === "period"
    ? `${reading.start} ${reading.end} ${reading.precision}`
    : `ask ${reading.reason}`;
};
const shown = (text: string, at: At = MONDAY): string =>
  shownOf(read(text, at));
const shownAlone = (text: string, at: At = MONDAY): string =>
  shownOf(readAlone(text, at));

const local = (text: string): string =>
  moment.tz(text, ["YYYY-MM-DD HH:mm", "YYYY-MM-DD"], true, ZONE).toISOString();
const span = (from: string, to: string, precision: string): string =>
  `${local(from)} ${local(to)} ${precision}`;

const misread = (
  cases: readonly (readonly [string, string])[],
  show: (text: string) => string = (text) => shown(text)
): string[] =>
  cases
    .map(([text, want]) => [text, want, show(text)])
    .filter(([, want, got]) => want !== got)
    .map(([text, want, got]) => `${text}: wanted ${want}, read ${got}`);

const spellings = (text: string): string[] => [
  text,
  text.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase()),
  text.toUpperCase()
];

describe("The caller's own period is no date", () => {
  const owns = [
    "this period",
    "the current period",
    "current period",
    "the selected period",
    "the chosen period",
    "the present period",
    "this time period",
    "the current date range",
    "the selected range",
    "the current window",
    "this timeframe",
    "the current time frame",
    "this period so far",
    "the current period to date",
    "the period shown",
    "the period in view",
    "the dates on screen"
  ];
  const before = [
    "",
    "calls ",
    "how many sms ",
    "texts in ",
    "messages during ",
    "pings for ",
    "data usage over ",
    "any logins within ",
    "list the records across ",
    "show me activity throughout "
  ];

  it("is none whatever word comes before it, with or without a range in view", () => {
    const cases = owns.flatMap((own) =>
      before.flatMap((lead) => spellings(`${lead}${own}`))
    );
    for (const at of CLOCKS)
      expect(
        cases.filter(
          (text) =>
            shown(text, at) !== "none" || shownAlone(text, at) !== "none"
        )
      ).toEqual([]);
  });

  it("the examples", () => {
    for (const text of [
      "calls this period",
      "how many sms this period",
      "texts in the current period",
      "the current period",
      "during this period",
      "for the period",
      "messages within this period",
      "in the selected period",
      "in the period shown"
    ]) {
      expect(shown(text)).toBe("none");
      expect(shownAlone(text)).toBe("none");
    }
  });

  it("a date said beside it is still read", () => {
    expect(
      misread([
        [
          "calls this period on Friday",
          span("2026-12-04", "2026-12-05", "day")
        ],
        [
          "texts in the current period since 3 December",
          span("2026-12-03", "2026-12-08", "day")
        ],
        [
          "how many sms this period last week",
          span("2026-11-30", "2026-12-07", "week")
        ],
        [
          "the selected range, between 9am and 5pm yesterday",
          span("2026-12-06 09:00", "2026-12-06 17:00", "minute")
        ]
      ])
    ).toEqual([]);
  });

  it("an unknown unit is asked about in its own words, without the noun before it", () => {
    for (const [text, words] of [
      ["calls next period", "next period"],
      ["texts last blorp", "last blorp"],
      ["how many sms next stint", "next stint"],
      ["Messages This Fooday", "This Fooday"]
    ] as const) {
      const reading = readAlone(text);
      expect(reading?.kind).toBe("question");
      if (reading?.kind === "question") {
        expect(reading.reason).toBe("vague-period");
        expect(reading.words).toBe(words);
      }
    }
  });
});
