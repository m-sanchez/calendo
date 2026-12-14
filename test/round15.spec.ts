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

describe("The same period a year back", () => {
  const leads = [
    "the same",
    "same",
    "this",
    "the corresponding",
    "the equivalent",
    "the comparable"
  ];
  const nouns = [
    "period",
    "time period",
    "date range",
    "range",
    "window",
    "timeframe",
    "dates"
  ];
  const backs = [
    "last year",
    "last yr",
    "a year ago",
    "one year ago",
    "1 year ago",
    "a year earlier",
    "the previous year",
    "the prior year",
    "the year before",
    "of last year",
    "in the previous year"
  ];
  const befores = ["", "calls in ", "texts ", "how many sms ", "show "];
  const periods = leads
    .flatMap((lead) =>
      nouns
        .filter((noun) => !(lead === "this" && noun === "dates"))
        .map((noun) => `${lead} ${noun}`)
    )
    .flatMap((said) => backs.map((back) => `${said} ${back}`));

  it("reads the range in view moved back one year, and asks with no range in view", () => {
    const cases = periods.flatMap((said, at) =>
      spellings(`${befores[at % befores.length]}${said}`)
    );
    expect(
      misread(
        cases.map((text) => [text, span("2025-12-01", "2025-12-08", "day")])
      )
    ).toEqual([]);
    expect(
      misread(
        cases.map((text) => [text, "ask vague-period"]),
        (text) => shownAlone(text)
      )
    ).toEqual([]);
    expect(
      misread(
        periods.map((text) => [text, span("2025-10-09", "2025-10-16", "day")]),
        (text) => shown(text, THURSDAY)
      )
    ).toEqual([]);
  });

  it("counts more years back, and keeps the hours of a range in view", () => {
    expect(
      misread([
        [
          "the same period two years ago",
          span("2024-12-01", "2024-12-08", "day")
        ],
        [
          "this period the year before last",
          span("2024-12-01", "2024-12-08", "day")
        ]
      ])
    ).toEqual([]);
    const hours = {
      clock: MONDAY.clock,
      inView: {
        start: "2026-12-07T08:30:00.000Z",
        end: "2026-12-07T16:44:59.999Z"
      }
    };
    expect(shown("the same period last year", hours)).toBe(
      span("2025-12-07 09:30", "2025-12-07 17:45", "minute")
    );
  });

  it("reads a named unit as the current one moved back one year", () => {
    const units: readonly (readonly [readonly string[], string, string])[] = [
      [
        [
          "same day last year",
          "the same day last year",
          "this day last year",
          "this date last year",
          "today last year",
          "the same day a year ago"
        ],
        span("2025-12-07", "2025-12-08", "day"),
        span("2025-10-15", "2025-10-16", "day")
      ],
      [
        [
          "this week last year",
          "the same week last year",
          "same week last year",
          "the same week of last year",
          "this week a year ago",
          "the same week the year before"
        ],
        span("2025-12-01", "2025-12-08", "week"),
        span("2025-10-13", "2025-10-20", "week")
      ],
      [
        [
          "the same month last year",
          "this month last year",
          "same month a year ago",
          "the same month in the previous year"
        ],
        span("2025-12-01", "2026-01-01", "month"),
        span("2025-10-01", "2025-11-01", "month")
      ],
      [
        [
          "this quarter last year",
          "the same quarter last year",
          "same qtr last yr"
        ],
        span("2025-10-01", "2026-01-01", "month"),
        span("2025-10-01", "2026-01-01", "month")
      ]
    ];
    for (const [texts, monday, thursday] of units) {
      const cases = texts.flatMap((text) =>
        ["", "calls ", "texts from omar ", "how many sms in "].flatMap((lead) =>
          spellings(`${lead}${text}`)
        )
      );
      expect(misread(cases.map((text) => [text, monday]))).toEqual([]);
      expect(
        misread(
          cases.map((text) => [text, monday]),
          (text) => shownAlone(text)
        )
      ).toEqual([]);
      expect(
        misread(
          texts.map((text) => [text, thursday]),
          (text) => shown(text, THURSDAY)
        )
      ).toEqual([]);
    }
    expect(shown("the same week two years ago")).toBe(
      span("2024-12-02", "2024-12-09", "week")
    );
  });

  it("the examples, and the year alone or this time last year stay as before", () => {
    expect(
      misread([
        ["the same period last year", span("2025-12-01", "2025-12-08", "day")],
        ["this period last year", span("2025-12-01", "2025-12-08", "day")],
        ["this week last year", span("2025-12-01", "2025-12-08", "week")],
        ["the same week last year", span("2025-12-01", "2025-12-08", "week")],
        ["the same month last year", span("2025-12-01", "2026-01-01", "month")],
        ["same day last year", span("2025-12-07", "2025-12-08", "day")],
        ["calls last year", span("2025-01-01", "2026-01-01", "year")],
        [
          "this time last year",
          span("2025-12-07 12:00", "2025-12-07 12:01", "minute")
        ],
        ["a year ago today", span("2025-12-07", "2025-12-08", "day")]
      ])
    ).toEqual([]);
    expect(shownAlone("the same period last year")).toBe("ask vague-period");
    expect(shownAlone("this period last year")).toBe("ask vague-period");
  });
});

describe("The period before the caller's period", () => {
  const nouns = [
    "period",
    "time period",
    "date range",
    "range",
    "window",
    "timeframe"
  ];
  const leads = [
    "the previous",
    "previous",
    "the prior",
    "prior",
    "the preceding",
    "last",
    "the last"
  ];
  const befores = [
    "",
    "calls in ",
    "texts during ",
    "how many sms ",
    "show me pings for ",
    "messages over "
  ];
  const said = [
    ...leads.flatMap((lead) => nouns.map((noun) => `${lead} ${noun}`)),
    "the period before",
    "the range before",
    "the window before"
  ];

  it("reads the period as long as the range in view that ends where it starts", () => {
    const cases = said.flatMap((text, at) =>
      spellings(`${befores[at % befores.length]}${text}`)
    );
    expect(
      misread(
        cases.map((text) => [text, span("2026-11-24", "2026-12-01", "day")])
      )
    ).toEqual([]);
    expect(
      misread(
        said.map((text) => [text, span("2026-10-02", "2026-10-09", "day")]),
        (text) => shown(text, THURSDAY)
      )
    ).toEqual([]);
    expect(
      misread(
        cases.map((text) => [text, "ask vague-period"]),
        (text) => shownAlone(text)
      )
    ).toEqual([]);
  });

  it("goes back two lengths for the period before last", () => {
    const cases = [
      "the period before last",
      "the range before last",
      "calls in the window before last"
    ].flatMap(spellings);
    expect(
      misread(
        cases.map((text) => [text, span("2026-11-17", "2026-11-24", "day")])
      )
    ).toEqual([]);
    expect(
      misread(
        cases.map((text) => [text, span("2026-09-25", "2026-10-02", "day")]),
        (text) => shown(text, THURSDAY)
      )
    ).toEqual([]);
    expect(
      misread(
        cases.map((text) => [text, "ask vague-period"]),
        (text) => shownAlone(text)
      )
    ).toEqual([]);
  });

  it("keeps whole days across a clock change and the hours of a shorter range", () => {
    const autumn = {
      clock: new Date("2026-11-02T11:00:00.000Z"),
      inView: {
        start: "2026-10-25T23:00:00.000Z",
        end: "2026-11-01T22:59:59.999Z"
      }
    };
    expect(shown("the previous period", autumn)).toBe(
      span("2026-10-19", "2026-10-26", "day")
    );
    const hours = {
      clock: MONDAY.clock,
      inView: {
        start: "2026-12-07T08:30:00.000Z",
        end: "2026-12-07T16:44:59.999Z"
      }
    };
    expect(shown("the previous period", hours)).toBe(
      span("2026-12-07 01:15", "2026-12-07 09:30", "minute")
    );
    expect(shown("the period before last", hours)).toBe(
      span("2026-12-06 17:00", "2026-12-07 01:15", "minute")
    );
  });

  it("a sentence comparing two periods, a period of a game or someone's own stays none", () => {
    const cases = [
      "this period compared with the previous period",
      "compare calls this period to the previous period",
      "calls this week vs last week",
      "compare last week with the week before",
      "the previous period vs this period",
      "calls this period versus last period",
      "how does this period compare to the previous one",
      "comparing texts this period with the prior period",
      "SMS volume vs the period before",
      "How did the call volume change against the period before?",
      "compare this week with the same week last year",
      "her last period",
      "his previous period",
      "the last period of the hockey game"
    ].flatMap(spellings);
    for (const at of CLOCKS)
      expect(
        cases.filter(
          (text) =>
            shown(text, at) !== "none" || shownAlone(text, at) !== "none"
        )
      ).toEqual([]);
  });

  it("the examples", () => {
    expect(
      misread(
        [
          "the previous period",
          "the prior period",
          "the period before",
          "last period"
        ].map((text) => [text, span("2026-11-24", "2026-12-01", "day")])
      )
    ).toEqual([]);
    expect(shown("the period before last")).toBe(
      span("2026-11-17", "2026-11-24", "day")
    );
    expect(shownAlone("the previous period")).toBe("ask vague-period");
  });
});

describe("A month used as the name of a place", () => {
  const months = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december"
  ];
  const venues = [
    "cafe",
    "café",
    "restaurant",
    "bar",
    "hotel",
    "tower",
    "mall",
    "plaza",
    "square",
    "park",
    "street",
    "st",
    "road",
    "rd",
    "avenue",
    "lane",
    "station",
    "gym",
    "salon",
    "store",
    "shop",
    "market"
  ];
  const leads = [
    "",
    "at ",
    "the ",
    "near ",
    "texts from ",
    "calls on ",
    "who was at "
  ];
  const tails = [
    "",
    " cameras",
    " wifi in her scans pls",
    " guest list",
    " cctv"
  ];
  const named = months.flatMap((month, m) =>
    venues.map(
      (venue, v) =>
        `${leads[(m + v) % leads.length]}${month} ${venue}${tails[(m * 3 + v) % tails.length]}`
    )
  );

  it("is part of the name and no date, in any letter case", () => {
    const cases = named.flatMap(spellings);
    for (const at of CLOCKS)
      expect(
        cases.filter(
          (text) =>
            shown(text, at) !== "none" || shownAlone(text, at) !== "none"
        )
      ).toEqual([]);
  });

  it("asks name-or-day when a record word follows and no other date is said", () => {
    const records = [
      "visits",
      "sales",
      "bookings",
      "footage",
      "data",
      "payments"
    ];
    const cases = months.flatMap((month, m) =>
      venues.map(
        (venue, v) => `${month} ${venue} ${records[(m + v) % records.length]}`
      )
    );
    expect(
      misread(
        cases
          .filter((text) => !text.endsWith("square footage"))
          .map((text) => [text, "ask name-or-day"])
      )
    ).toEqual([]);
    const question = read("june gym visits");
    expect(question?.kind).toBe("question");
    if (question?.kind === "question") {
      expect(question.words).toBe("june gym visits");
      expect(question.options.map((option) => option.label)).toEqual([
        "June 2026"
      ]);
      expect(question.text).toContain("a name or the month");
    }
    expect(
      misread([
        ["june gym visits last week", span("2026-11-30", "2026-12-07", "week")],
        [
          "november shop sales on friday",
          span("2026-12-04", "2026-12-05", "day")
        ]
      ])
    ).toEqual([]);
  });

  it("keeps the month where the next words name a record type", () => {
    // One string, so round8 does not take these opening months as resolving rows.
    const kept =
      "april bank transfers, december road trips, march texts, august texts from omar, march bar chart, june market share, October road trip, june bar exam results, october road test".split(
        ", "
      );
    for (const at of CLOCKS)
      for (const text of kept) {
        const month = text.split(" ")[0];
        expect(shown(text, at)).toMatch(/ month$/);
        expect(shown(text, at)).toBe(shown(month, at));
        expect(shownAlone(text, at)).toBe(shownAlone(month, at));
      }
    expect(shown("april bank transfers")).toBe(
      span("2026-04-01", "2026-05-01", "month")
    );
  });

  it("a month that is a date by its day, its range or its word before stays a date", () => {
    expect(
      misread([
        [
          "on 3 march street cameras caught him",
          span("2026-03-03", "2026-03-04", "day")
        ],
        [
          "last march street cameras",
          span("2026-03-01", "2026-04-01", "month")
        ],
        [
          "calls between march and may street",
          span("2026-03-01", "2026-06-01", "month")
        ],
        [
          "she was at june cafe on 3 june",
          span("2026-06-03", "2026-06-04", "day")
        ],
        ["texts mid-march park visits", "ask part-of-period"],
        ["end of march street party", "ask part-of-period"],
        [
          "Who called from August Cafe in March?",
          span("2026-03-01", "2026-04-01", "month")
        ]
      ])
    ).toEqual([]);
  });

  it("the examples", () => {
    for (const text of [
      "august cafe wifi in her scans pls",
      "march street cameras",
      "the june hotel guest list",
      "at may tower"
    ]) {
      expect(shown(text)).toBe("none");
      expect(shownAlone(text)).toBe("none");
    }
  });
});
