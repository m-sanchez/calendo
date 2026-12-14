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

/** Sentences whose reading is not the one wanted, with what they read as. */
const misread = (
  cases: readonly (readonly [string, string])[],
  at: At = MONDAY
): string[] =>
  cases
    .map(([text, want]) => [text, want, shown(text, at)])
    .filter(([, want, got]) => want !== got)
    .map(([text, want, got]) => `${text}: wanted ${want}, read ${got}`);

/** The options a question offers, or what was read instead. */
const offered = (text: string, at: At = MONDAY, reason?: string): string[] => {
  const reading = read(text, at);
  if (reading?.kind !== "question" || (reason && reading.reason !== reason))
    return [`not asked${reason ? ` ${reason}` : ""}: ${shown(text, at)}`];
  return reading.options.map(
    (option) => `${option.start} ${option.end} ${option.precision}`
  );
};

const dayOf = (at: At, days: number): string =>
  moment.tz(at.clock, ZONE).add(days, "days").format("YYYY-MM-DD");
/** The most recent such weekday before today, 0 for Sunday. */
const lastWeekday = (at: At, weekday: number): string => {
  const today = moment.tz(at.clock, ZONE).startOf("day");
  const back = (today.day() - weekday + 7) % 7 || 7;
  return today.subtract(back, "days").format("YYYY-MM-DD");
};
const plusMinutes = (minute: string, count: number): string =>
  moment
    .tz(minute, "YYYY-MM-DD HH:mm", ZONE)
    .add(count, "minutes")
    .format("YYYY-MM-DD HH:mm");
const minuteSpan = (minute: string): string =>
  span(minute, plusMinutes(minute, 1), "minute");
const hourOn = (day: string, hour: number): string =>
  minuteSpan(`${day} ${String(hour).padStart(2, "0")}:00`);

describe("An hour with a hedge is asked about, never dropped", () => {
  const hedges: readonly ((hour: string) => string)[] = [
    (hour) => `around ${hour}ish`,
    (hour) => `about ${hour}-ish`,
    (hour) => `at around ${hour} ish`,
    (hour) => `${hour}ish`,
    (hour) => `roughly ${hour}`,
    (hour) => `circa ${hour}`,
    (hour) => `approximately ${hour}`
  ];
  const hours: readonly (readonly [string, number])[] = [
    ["2", 2],
    ["4", 4],
    ["9", 9],
    ["11", 11],
    ["three", 3],
    ["ten", 10]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls ${said}`,
    (said) => `which towers did his phone use ${said}?`,
    (said) => `${said}: the messages please`
  ];

  it("an hour that may be morning or afternoon offers both on the day read", () => {
    for (const at of CLOCKS) {
      const days: readonly (readonly [string, string])[] = [
        ["yesterday", dayOf(at, -1)],
        ["today", dayOf(at, 0)],
        ["on 3 May 2026", "2026-05-03"],
        ["last Saturday", lastWeekday(at, 6)]
      ];
      hedges.forEach((hedge, index) =>
        hours.forEach(([said, hour], turn) => {
          const [words, day] = days[(index + turn) % days.length];
          const text = frames[(index + 2 * turn) % frames.length](
            `${hedge(said)} ${words}`
          );
          expect([text, offered(text, at, "bare-hour")]).toEqual([
            text,
            [hourOn(day, hour), hourOn(day, hour + 12)]
          ]);
        })
      );
    }
  });

  it("with ish and no day, on today", () => {
    for (const at of CLOCKS)
      for (const [said, hour] of hours) {
        const text = `calls at ${said}ish`;
        expect([text, offered(text, at, "bare-hour")]).toEqual([
          text,
          [hourOn(dayOf(at, 0), hour), hourOn(dayOf(at, 0), hour + 12)]
        ]);
      }
  });

  it("a certain hour asks with that time as the choice", () => {
    const yesterday = dayOf(MONDAY, -1);
    const cases: readonly (readonly [string, string])[] = [
      ["calls around 4ish pm yesterday", hourOn(yesterday, 16)],
      ["texts about 15ish yesterday", hourOn(yesterday, 15)],
      ["messages 7ish tonight", hourOn(dayOf(MONDAY, 0), 19)],
      ["logins around 9ish in the morning yesterday", hourOn(yesterday, 9)]
    ];
    for (const [text, choice] of cases)
      expect([text, offered(text, MONDAY, "vague-period")]).toEqual([
        text,
        [choice]
      ]);
  });

  it("a number that counts things, or a day and month, stays as it was", () => {
    const yesterday = span(dayOf(MONDAY, -1), dayOf(MONDAY, 0), "day");
    const cases: readonly (readonly [string, string])[] = [
      ["about 10 calls yesterday", yesterday],
      ["around 40ish people yesterday", yesterday],
      ["we need about 9 on the team", "none"],
      ["calls around 5 May", "ask vague-period"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A meal, a routine or a business time is asked about, never dropped", () => {
  const times = [
    "before lunch",
    "after dinner",
    "by lunch",
    "until supper",
    "at teatime",
    "at mealtime",
    "during the lunch hour",
    "at bedtime",
    "after school",
    "on the school run",
    "EOD",
    "by COB",
    "COB",
    "close of business",
    "at end of business",
    "start of business",
    "at opening time",
    "eob"
  ];
  const days = [
    "yesterday",
    "on Tuesday",
    "last Sunday",
    "on 3 May 2026",
    "on the 4th"
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls ${said}`,
    (said) => `what did she text ${said}?`,
    (said) => `${said} - list the logins`
  ];

  it("before or after its day", () => {
    for (const at of CLOCKS) {
      const cases = times.flatMap((time, index) => {
        const day = days[index % days.length];
        const frame = frames[index % frames.length];
        return [
          [frame(`${time} ${day}`), "ask part-of-day"],
          [frame(`${day.replace(/^on /, "")} ${time}`), "ask part-of-day"]
        ] as const;
      });
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("a place, a thing named after a meal, or a lone code stays as it was", () => {
    const yesterday = span(dayOf(MONDAY, -1), dayOf(MONDAY, 0), "day");
    const friday = lastWeekday(MONDAY, 5);
    const cases: readonly (readonly [string, string])[] = [
      ["calls at work yesterday", yesterday],
      ["calls at school yesterday", yesterday],
      ["texts from the breakfast club yesterday", yesterday],
      [
        "photos from the dinner party on Friday",
        span(friday, dayOf(MONDAY, -2), "day")
      ],
      ["the eod report yesterday", yesterday],
      ["a cop called on Friday", span(friday, dayOf(MONDAY, -2), "day")],
      ["EOD", "none"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A share of a period is asked about, never read as the whole period", () => {
  const shares = [
    "most of",
    "much of",
    "the better part of",
    "the first part of",
    "the latter part of",
    "the early part of",
    "the second part of",
    "a good part of",
    "the bulk of",
    "part of",
    "the rest of",
    "the remainder of",
    "the greater part of"
  ];
  const periods = [
    "yesterday",
    "last week",
    "Sunday",
    "March 2025",
    "2024",
    "last month",
    "the day yesterday"
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls for ${said}`,
    (said) => `which cells did he use during ${said}?`,
    (said) => `${said}: messages only`
  ];

  it("with any period after it", () => {
    for (const at of CLOCKS) {
      const cases = shares.flatMap((share, index) =>
        periods.map(
          (period, turn) =>
            [
              frames[(index + turn) % frames.length](`${share} ${period}`),
              "ask vague-period"
            ] as const
        )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("the whole of a period, a saying, or an edge stays as it was", () => {
    const yesterday = span(dayOf(MONDAY, -1), dayOf(MONDAY, 0), "day");
    const cases: readonly (readonly [string, string])[] = [
      ["all of last week", span("2026-11-30", "2026-12-07", "week")],
      ["the whole of yesterday", yesterday],
      ["most of the time yesterday", yesterday],
      ["a part of the day", "none"],
      ["the rest of the day", "none"],
      ["the start of last week", "ask part-of-period"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("An organisation's own period is asked about, never read as its year", () => {
  const periods = [
    "the third accounting period of 2024",
    "the 2nd pay period of 2025",
    "pay period 2 of 2025",
    "the first trading period this year",
    "the fourth reporting period of last year",
    "the second billing cycle of 2026",
    "the last payroll cycle of 2025",
    "the previous statement period",
    "the third settlement period of yesterday",
    "sprint 14",
    "sprint 12 of 2026",
    "period 9 of 2024",
    "the 5th period of 2025"
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls in ${said}`,
    (said) => `how many logins during ${said}?`,
    (said) => `${said} - texts by device`
  ];

  it("asks which dates the organisation means", () => {
    for (const at of CLOCKS) {
      const cases = periods.flatMap((period, index) =>
        [0, 1].map(
          (turn) =>
            [
              frames[(index + turn) % frames.length](period),
              "ask named-period"
            ] as const
        )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("a length that names the thing it lasts, a race or a lesson stays as it was", () => {
    const yesterday = span(dayOf(MONDAY, -1), dayOf(MONDAY, 0), "day");
    const cases: readonly (readonly [string, string])[] = [
      [
        "the four-week accounting period starting 2 November 2026",
        span("2026-11-02", "2026-11-30", "day")
      ],
      ["the 100m sprint yesterday", yesterday],
      ["period 3 maths yesterday", yesterday],
      ["accounting period", "none"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A condition on an event after a date is asked about, never dropped", () => {
  const dates = [
    "since Tuesday",
    "from Monday onward",
    "yesterday",
    "last week",
    "since 1 May",
    "from 3 May onwards",
    "on Friday"
  ];
  const conditions = [
    "but only while she was roaming",
    "only at the times he was online",
    "only when the phone was off",
    "but just while he was driving",
    "only on days he worked",
    "only when roaming",
    "while roaming",
    "but only if he was abroad"
  ];
  const frames: readonly ((date: string, condition: string) => string)[] = [
    (date, condition) => `calls ${date} ${condition}`,
    (date, condition) => `show the texts ${date}, ${condition}`,
    (date, condition) => `which cells did he use ${date} ${condition}?`
  ];

  it("with any date before it", () => {
    for (const at of CLOCKS) {
      const cases = dates.flatMap((date, index) =>
        conditions.map(
          (condition, turn) =>
            [
              frames[(index + turn) % frames.length](date, condition),
              "ask event-relative"
            ] as const
        )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("no date before it, an exclusion, or the speaker's own request stays as it was", () => {
    const yesterday = span(dayOf(MONDAY, -1), dayOf(MONDAY, 0), "day");
    const cases: readonly (readonly [string, string])[] = [
      ["calls when he was abroad", "none"],
      ["calls to 5 numbers when he was abroad", "none"],
      ["When did he call yesterday?", yesterday],
      ["the cell when he called yesterday", yesterday],
      ["calls yesterday when I asked", yesterday],
      ["Calls this week except when he was abroad", "ask exclusion"],
      ["calls yesterday but not when he was at home", "ask exclusion"]
    ];
    expect(misread(cases)).toEqual([]);
  });

  it("reads the date before a when about the records or the asker's request", () => {
    const records = [
      "when it went online",
      "when he called",
      "when it logged in",
      "when she sent the texts",
      "when it connected"
    ];
    const requests = [
      "is when I want his texts",
      "is when I need the calls",
      "is when we want the logs",
      "is when you should look"
    ];
    for (const at of CLOCKS) {
      const cases = dates.flatMap((date) => [
        ...records.map(
          (clause) =>
            [
              `which cell served it ${date} ${clause}?`,
              shown(date, at)
            ] as const
        ),
        ...requests.map(
          (clause) => [`${date} ${clause}`, shown(date, at)] as const
        )
      ]);
      expect(misread(cases, at)).toEqual([]);
      expect(
        shown(
          "Which mast served it two days before last Friday when it went online?",
          at
        )
      ).toBe(shown("two days before last Friday", at));
      expect(
        shown(
          "The third of May, sorry, the fourth of May is when I want his texts",
          at
        )
      ).toBe(shown("the fourth of May", at));
    }
  });
});

describe("An event at one end of a range is asked about, never the start in view", () => {
  const events = [
    "the start of the inquiry",
    "the opening of the case",
    "his arrival",
    "her release",
    "the raid",
    "the first call",
    "when he landed",
    "the moment she left",
    "the case was opened",
    "day one"
  ];
  const ends = ["Friday", "yesterday", "now", "3 May", "last week"];
  const frames: readonly ((event: string, end: string) => string)[] = [
    (event, end) => `calls from ${event} until ${end}`,
    (event, end) => `texts since ${event} up to ${end}`,
    (event, end) => `which cells did he use between ${event} and ${end}?`,
    (event, end) => `from ${event} to ${end}, list the logins`
  ];

  it("with the event first, in or out of a range in view", () => {
    for (const at of CLOCKS) {
      const cases = events.flatMap((event, index) =>
        ends.map(
          (end, turn) =>
            [
              frames[(index + turn) % frames.length](event, end),
              "ask event-relative"
            ] as const
        )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("with the event last", () => {
    const cases = [
      "since Monday up to the meeting",
      "from 4 December to his arrest",
      "between 3 May and the raid",
      "from last week until her release"
    ].map((text) => [text, "ask event-relative"] as const);
    expect(misread(cases)).toEqual([]);
  });

  it("a period, a source or a place at the start stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      [
        "from the start of the month until Friday",
        span("2026-12-01", "2026-12-05", "day")
      ],
      [
        "from the beginning of the year to yesterday",
        span("2026-01-01", "2026-12-07", "day")
      ],
      [
        "from London to Paris last week",
        span("2026-11-30", "2026-12-07", "week")
      ]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("Two periods joined by and are two periods, each offered with the words they share", () => {
  const month = (year: number, index: number): string =>
    span(
      `${year}-${String(index).padStart(2, "0")}-01`,
      moment
        .tz(`${year}-${String(index).padStart(2, "0")}-01`, ZONE)
        .add(1, "month")
        .format("YYYY-MM-DD"),
      "month"
    );
  const cases: readonly (readonly [string, readonly string[]])[] = [
    ["during February and April of 2025", [month(2025, 2), month(2025, 4)]],
    ["calls in March & May of 2024 only", [month(2024, 3), month(2024, 5)]],
    [
      "texts in Q1 and Q3 2025",
      [
        span("2025-01-01", "2025-04-01", "month"),
        span("2025-07-01", "2025-10-01", "month")
      ]
    ],
    [
      "logins in 2023 and 2025",
      [
        span("2023-01-01", "2024-01-01", "year"),
        span("2025-01-01", "2026-01-01", "year")
      ]
    ],
    [
      "on 2025-03-01T08:00Z and 2025-03-01T10:00Z only",
      [
        `${"2025-03-01T08:00:00.000Z"} ${"2025-03-01T08:01:00.000Z"} minute`,
        `${"2025-03-01T10:00:00.000Z"} ${"2025-03-01T10:01:00.000Z"} minute`
      ]
    ],
    [
      "the 2nd & 4th of this month only",
      [
        span("2026-12-02", "2026-12-03", "day"),
        span("2026-12-04", "2026-12-05", "day")
      ]
    ],
    [
      "calls on 3 May 2026 at 08:00 and 22:00",
      [hourOn("2026-05-03", 8), hourOn("2026-05-03", 22)]
    ]
  ];

  it.each(cases)("%s", (text, options) => {
    expect(offered(text, MONDAY, "several-dates")).toEqual(options);
  });

  it("periods that touch, a range and a length stay as they were", () => {
    const rows: readonly (readonly [string, string])[] = [
      ["calls on 4 and 5 May", span("2026-05-04", "2026-05-06", "day")],
      ["calls yesterday and today", span("2026-12-06", "2026-12-08", "day")],
      ["calls in 2024 and 2025", span("2024-01-01", "2026-01-01", "year")],
      ["between 2023 and 2025", span("2023-01-01", "2026-01-01", "year")],
      ["a fortnight and two days ago", span("2026-11-21", "2026-11-22", "day")]
    ];
    expect(misread(rows)).toEqual([]);
  });
});

const nextDay = (day: string): string =>
  moment.tz(day, "YYYY-MM-DD", ZONE).add(1, "day").format("YYYY-MM-DD");

describe("A number after a day part and at starts the range, never a clock", () => {
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls ${said}`,
    (said) => `which cells did his phone use ${said}?`,
    (said) => `${said}, the texts please`
  ];
  const parts: readonly (readonly [number, string, string, string])[] = [
    [7, "morning", "07:00", "midnight"],
    [6, "morning", "06:00", "noon"],
    [9, "evening", "21:00", "midnight"],
    [3, "afternoon", "15:00", "midnight"]
  ];

  it("from a day part at N to noon or midnight runs from N", () => {
    for (const at of CLOCKS) {
      const days: readonly (readonly [string, string])[] = [
        ["yesterday", dayOf(at, -1)],
        ["Tuesday", lastWeekday(at, 2)],
        ["last Saturday", lastWeekday(at, 6)]
      ];
      days.forEach(([words, day], index) =>
        parts.forEach(([hour, part, start, end], turn) => {
          const text = frames[(index + turn) % frames.length](
            `from ${words} ${part} at ${hour} to ${end}`
          );
          const until =
            end === "noon" ? `${day} 12:00` : `${nextDay(day)} 00:00`;
          expect(
            misread([[text, span(`${day} ${start}`, until, "minute")]], at)
          ).toEqual([]);
        })
      );
      expect(
        misread(
          [
            [
              "from this morning at 8 to noon",
              span(`${dayOf(at, 0)} 08:00`, `${dayOf(at, 0)} 12:00`, "minute")
            ]
          ],
          at
        )
      ).toEqual([]);
    }
  });

  it("a minute count before midnight with no day part and at before it is still a clock", () => {
    for (const at of CLOCKS)
      expect(
        misread(
          [
            [
              "calls at 10 to midnight yesterday",
              minuteSpan(`${dayOf(at, -1)} 23:50`)
            ],
            [
              "from yesterday at 10 to midnight until 1am",
              span(`${dayOf(at, -1)} 23:50`, `${dayOf(at, 0)} 01:00`, "minute")
            ],
            [
              "the message from twenty to two on 4 December 2025",
              "ask bare-hour"
            ]
          ],
          at
        )
      ).toEqual([]);
  });
});

describe("Midnight on a day asks start or end, also with a length before or after it", () => {
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls ${said}`,
    (said) => `where was the phone ${said}?`,
    (said) => `${said}: list the logins`
  ];
  const moved = (day: string, edge: number, minutes: number): string =>
    minuteSpan(
      moment
        .tz(day, "YYYY-MM-DD", ZONE)
        .add(edge, "days")
        .add(minutes, "minutes")
        .format("YYYY-MM-DD HH:mm")
    );

  it("a length before or after midnight on a day offers it from the start and from the end", () => {
    for (const at of CLOCKS) {
      const days: readonly (readonly [string, string])[] = [
        ["today", dayOf(at, 0)],
        ["yesterday", dayOf(at, -1)],
        ["on Friday", lastWeekday(at, 5)],
        ["on 3 May 2026", "2026-05-03"]
      ];
      const lengths: readonly (readonly [number, string])[] = [
        [180, "3 hours"],
        [120, "two hours"],
        [30, "30 mins"],
        [60, "an hour"],
        [30, "half an hour"]
      ];
      lengths.forEach(([minutes, length], index) =>
        (["before", "after"] as const).forEach((side, turn) => {
          const [words, day] = days[(index + turn) % days.length];
          const text = frames[(index + 2 * turn) % frames.length](
            `${length} ${side} midnight ${words}`
          );
          const signed = side === "before" ? -minutes : minutes;
          expect([text, offered(text, at, "part-of-period")]).toEqual([
            text,
            [moved(day, 0, signed), moved(day, 1, signed)]
          ]);
        })
      );
    }
  });

  it("midnight tonight is the end of today, wherever it stands", () => {
    for (const at of CLOCKS) {
      const today = dayOf(at, 0);
      const tomorrow = dayOf(at, 1);
      expect(
        misread(
          [
            ["calls at midnight tonight", minuteSpan(`${tomorrow} 00:00`)],
            ["calls tonight at midnight", minuteSpan(`${tomorrow} 00:00`)],
            [
              "from 8pm to midnight tonight",
              span(`${today} 20:00`, `${tomorrow} 00:00`, "minute")
            ],
            ["texts until midnight tonight", span(today, tomorrow, "minute")],
            ["3 hours before midnight tonight", minuteSpan(`${today} 21:00`)],
            ["one minute past midnight today", minuteSpan(`${today} 00:01`)]
          ],
          at
        )
      ).toEqual([]);
    }
  });
});

describe("This exact time on a day is the minute of now on that day", () => {
  const sayings = [
    "at this exact time",
    "same time",
    "at this very time",
    "at the exact same time",
    "this same time",
    "at exactly this time"
  ];

  it("reads the clock of now on the day named", () => {
    for (const at of CLOCKS) {
      const now = moment.tz(at.clock, ZONE).format("HH:mm");
      const days: readonly (readonly [string, string])[] = [
        ["three days ago", dayOf(at, -3)],
        ["yesterday", dayOf(at, -1)],
        ["last Saturday", lastWeekday(at, 6)],
        ["on 3 May 2026", "2026-05-03"],
        ["last week", dayOf(at, -7)]
      ];
      const cases = sayings.flatMap((saying, index) =>
        days
          .filter((_, turn) => (index + turn) % 2 === 0)
          .map(
            ([words, day]) =>
              [`calls ${saying} ${words}`, minuteSpan(`${day} ${now}`)] as const
          )
      );
      expect(misread(cases, at)).toEqual([]);
      expect(shown("around this time yesterday", at)).toBe("ask vague-period");
    }
  });
});

describe("A zone spelled out is read as that zone", () => {
  const fixed: readonly (readonly [number, string])[] = [
    [330, "India standard time"],
    [240, "Gulf standard time"],
    [180, "Arabia standard time"],
    [-480, "Pacific standard time"],
    [-420, "Pacific daylight time"],
    [-300, "Eastern standard time"],
    [-240, "Eastern daylight time"],
    [-360, "Central standard time"],
    [-420, "Mountain standard time"],
    [0, "Greenwich mean time"],
    [60, "Central European standard time"],
    [120, "Central European summer time"],
    [120, "Eastern European standard time"],
    [540, "Japan standard time"],
    [480, "China standard time"],
    [480, "Singapore standard time"],
    [600, "Australian Eastern standard time"],
    [660, "Australian Eastern daylight time"]
  ];
  const zoned: readonly (readonly [string, string])[] = [
    ["Asia/Kolkata", "India time"],
    ["Asia/Dubai", "Gulf time"],
    ["US/Pacific", "Pacific time"],
    ["US/Eastern", "Eastern time"],
    ["US/Mountain", "Mountain time"],
    ["Europe/Berlin", "Central European time"],
    ["Europe/Athens", "Eastern European time"],
    ["Asia/Tokyo", "Japan time"],
    ["Asia/Shanghai", "China time"]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls at 9am ${said} yesterday`,
    (said) => `yesterday at 09:00 ${said}, where was he?`,
    (said) => `texts sent at 9:00 ${said} yesterday`
  ];
  const at9 = (instant: moment.Moment): string =>
    `${instant.toISOString()} ${instant.clone().add(1, "minute").toISOString()} minute`;

  it("standard, daylight and mean time are their fixed offsets", () => {
    for (const at of CLOCKS) {
      const day = dayOf(at, -1);
      const cases = fixed.map(
        ([offset, name], index) =>
          [
            frames[index % frames.length](name),
            at9(moment.utc(`${day} 09:00`).subtract(offset, "minutes"))
          ] as const
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("a place's time is that place's zone", () => {
    for (const at of CLOCKS) {
      const day = dayOf(at, -1);
      const cases = zoned.map(
        ([zone, name], index) =>
          [
            frames[index % frames.length](name),
            at9(moment.tz(`${day} 09:00`, zone))
          ] as const
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("the window is moved with the zone, and a zone not known is asked about", () => {
    for (const at of CLOCKS) {
      const today = dayOf(at, 0);
      expect(shown("today from 6 to 8 AM Gulf standard time", at)).toBe(
        `${today}T02:00:00.000Z ${today}T04:00:00.000Z minute`
      );
      expect(shown("at 9am IST yesterday", at)).toBe("ask time-zone");
      expect(
        shown("at 9am Australian Central standard time yesterday", at)
      ).toBe("ask time-zone");
    }
  });
});
describe("Written fractions of a second and counted seconds keep their precision", () => {
  const fractions: readonly (readonly [number, number, string, string])[] = [
    [250, 751, ".250", ".750"],
    [500, 1000, ".5", ".9"],
    [125, 876, ".125", ".875"],
    [40, 970, ".04", ".96"],
    [1, 2, ".001", ".001"],
    [0, 1000, ".000", ".000"]
  ];
  const joins = ["through", "to", "until", "-"];

  it("a written fraction is kept and the end runs through its last written digit", () => {
    for (const at of CLOCKS) {
      const day = dayOf(at, -2);
      const second = moment.utc(`${day}T10:00:00Z`);
      const cases = fractions.map(
        ([lower, upper, from, to], index) =>
          [
            `${day}T10:00:00${from}Z ${joins[index % joins.length]} ${day}T10:00:00${to}Z`,
            `${second.clone().add(lower, "ms").toISOString()} ${second.clone().add(upper, "ms").toISOString()} second`
          ] as const
      );
      expect(misread(cases, at)).toEqual([]);
      expect(shown(`at ${day}T10:00:00.250Z`, at)).toBe(
        `${second.clone().add(250, "ms").toISOString()} ${second.clone().add(251, "ms").toISOString()} second`
      );
    }
  });

  it("a window counted in seconds has second precision", () => {
    const counts: readonly (readonly [number, string])[] = [
      [900, "the last 900 secs"],
      [45, "the previous 45 seconds"],
      [120, "in the last 120 seconds"],
      [600, "over the past 600 seconds"],
      [3600, "the last 3600 seconds"],
      [90, "the last ninety seconds"]
    ];
    for (const at of CLOCKS) {
      const cases = counts.map(
        ([seconds, text]) =>
          [
            text,
            `${moment.utc(at.clock).subtract(seconds, "seconds").toISOString()} ${moment.utc(at.clock).toISOString()} second`
          ] as const
      );
      expect(misread(cases, at)).toEqual([]);
      expect(shown("the last 2 minutes", at)).toBe(
        `${moment.utc(at.clock).subtract(2, "minutes").toISOString()} ${moment.utc(at.clock).toISOString()} minute`
      );
    }
  });

  it("clocks written without seconds keep minute precision", () => {
    for (const at of CLOCKS) {
      const day = dayOf(at, -3);
      expect(shown(`${day} 0600Z thru 0700Z`, at)).toBe(
        `${day}T06:00:00.000Z ${day}T07:01:00.000Z minute`
      );
      expect(shown(`from ${day}T06:00Z to 07:00Z`, at)).toBe(
        `${day}T06:00:00.000Z ${day}T07:01:00.000Z minute`
      );
    }
  });
});
describe("A number inside a code or a count is no date and gets no question", () => {
  const two = (value: number): string => String(value).padStart(2, "0");
  const forms: readonly ((
    day: string,
    month: string,
    year: number
  ) => string)[] = [
    (day, month, year) =>
      `calls from SIM ${day}-${month}-${String(year).slice(2)}-C`,
    (day, month, year) => `check lot ${month}-${day}-${String(year).slice(2)}A`,
    (day, month, year) => `the card SIM-${year}${month}${day} calls`,
    (day, month) => `show form ${month}-${day}`,
    (day, month) => `rows ${Number(month)}-${Number(day)} of the export`,
    (_day, _month, year) => `compare backup_${year} and backup_${year + 1}`,
    (_day, _month, year) => `numbers with prefix ${year} only`,
    (_day, _month, year) => `flights at an altitude above ${year} m`,
    (day, month) => `numbers ending ${month}-${day}`,
    (day, month) => `the address ${Number(day)}/${Number(month)}`,
    (day) => `durations ${Number(day)}..${Number(day) + 10}mins`,
    (_day, _month, year) =>
      `Show staff with an employee number ending in ${year}.`,
    (_day, month, year) => `the container REF-${year}-${month} was opened`
  ];
  const words = [
    "2nd degree contacts of the target",
    "3rd degree contacts",
    "calls of 0 seconds",
    "texts of zero minutes",
    "messages with May and Omar",
    "calls between Jun and Ali",
    "texts from Sara and April",
    "calls about Twilight",
    "who played Fortnite",
    "tickets for the band Sunday"
  ];

  it("codes, counts and names read as no date", () => {
    for (const at of CLOCKS)
      for (let index = 1; index <= 12; index++) {
        const day = two(((index * 5) % 27) + 1);
        const month = two(index);
        const year = 2019 + (index % 7);
        const cases = [
          ...forms.map((form) => [form(day, month, year), "none"] as const),
          ...words.map((text) => [text, "none"] as const)
        ];
        expect(misread(cases, at)).toEqual([]);
      }
  });

  it("a date next to a code is still read", () => {
    for (const at of CLOCKS) {
      expect(shown("calls from SIM 14-06-25-C on 3 May 2025", at)).toBe(
        span("2025-05-03", "2025-05-04", "day")
      );
      expect(
        shown("the card SIM-20250312 calls since 1 March 2025", at)
      ).not.toBe("none");
      expect(shown("delivery slots nxt wkend 19-20dec", at)).toBe(
        "ask several-dates"
      );
      expect(shown("calls in May and June 2025", at)).not.toBe("none");
      expect(shown("texts from mid-2025", at)).not.toBe("none");
    }
  });
});
describe("A misheard number is a number only where a clock or a count goes", () => {
  const sounds: readonly (readonly [string, string])[] = [
    ["for", "four"],
    ["fore", "four"],
    ["to", "two"],
    ["too", "two"],
    ["ate", "eight"],
    ["won", "one"]
  ];
  const places: readonly ((number: string) => string)[] = [
    (number) => `between ${number} and ten this morning`,
    (number) => `between nine and ${number}, last night`,
    (number) => `the last ${number} hours`,
    (number) => `texts in the past ${number} days`,
    (number) => `calls at ${number} yesterday`,
    (number) => `at five to ${number} yesterday`,
    (number) => `at ten past ${number} on Friday`,
    (number) => `at ${number} twenty in the morning yesterday`,
    (number) => `at ${number} o'clock yesterday`,
    (number) => `calls until ${number} yesterday`
  ];

  it("reads as the number in a clock or count position", () => {
    for (const at of CLOCKS)
      for (const place of places) {
        const wrong = sounds
          .filter(
            ([heard, number]) =>
              shown(place(heard), at) !== shown(place(number), at)
          )
          .map(([heard]) => place(heard));
        expect(wrong).toEqual([]);
      }
  });

  it("stays a word everywhere else", () => {
    for (const at of CLOCKS) {
      expect(shown("calls for yesterday", at)).toBe(
        shown("calls yesterday", at)
      );
      expect(shown("calls for two days", at)).toBe(
        shown("calls for 2 days", at)
      );
      expect(shown("he ate at 8 yesterday", at)).toBe(
        shown("at 8 yesterday", at)
      );
      expect(shown("the team won yesterday", at)).toBe(shown("yesterday", at));
      expect(shown("texts to Ali yesterday", at)).toBe(
        shown("texts yesterday", at)
      );
    }
  });
});
describe("A correction reads the corrected part only", () => {
  const markers: readonly ((said: string, fixed: string) => string)[] = [
    (said, fixed) => `${said} no sorry ${fixed}`,
    (said, fixed) => `${said}, sorry, I mean ${fixed}`,
    (said, fixed) => `${said} or rather ${fixed}`,
    (said, fixed) => `${said}, wait, ${fixed}`,
    (said, fixed) => `${said}, no make that ${fixed}`,
    (said, fixed) => `${said} no wait ${fixed}`,
    (said, fixed) => `I said ${said} but I meant ${fixed}`,
    (said, fixed) => `${said}, sorry, ${fixed}`
  ];
  const corrections: readonly (readonly [string, string, string])[] = [
    [`on 3 May`, `4 May`, `on 4 May`],
    [`four hours ago`, `six`, `six hours ago`],
    [
      `from 2 June through 9 June`,
      `through 8 June`,
      `from 2 June through 8 June`
    ],
    [`last week`, `the week before`, `the week before last week`],
    [`in May`, `June`, `in June`],
    [`3 days ago`, `4`, `4 days ago`],
    [`on Monday`, `Tuesday`, `on Tuesday`],
    [`yesterday at 5pm`, `6pm`, `yesterday at 6pm`],
    [`this morning at ten`, `eleven`, `this morning at eleven`],
    [`in March 2025`, `April 2025`, `in April 2025`],
    [`calls since Friday`, `since Thursday`, `calls since Thursday`],
    [`two weeks ago`, `three`, `three weeks ago`]
  ];

  it("replaces the part said before the marker", () => {
    for (const at of CLOCKS)
      for (const [said, fixed, meant] of corrections) {
        const wrong = markers
          .map((mark) => mark(said, fixed))
          .filter((text) => shown(text, at) !== shown(meant, at));
        expect(wrong).toEqual([]);
      }
  });

  it("keeps the part before rather than or instead of", () => {
    const kept: readonly (readonly [string, string])[] = [
      [`yesterday`, `today`],
      [`in May`, `in June`],
      [`last week`, `this week`],
      [`on 4 May`, `on 3 May`]
    ];
    for (const at of CLOCKS)
      for (const [meant, dropped] of kept)
        for (const join of [`rather than`, `instead of`])
          expect(shown(`${meant} ${join} ${dropped}`, at)).toBe(
            shown(meant, at)
          );
  });

  it("reads a rolling period kept over a calendar one as those hours", () => {
    for (const at of CLOCKS) {
      expect(
        shown(
          `the last three days up to now rather than the last three calendar days`,
          at
        )
      ).toBe(shown(`the last 72 hours`, at));
      expect(
        shown(`the past two weeks instead of the last two calendar weeks`, at)
      ).toBe(shown(`the last 336 hours`, at));
    }
  });

  it("asks about a vague or open correction", () => {
    for (const at of CLOCKS) {
      expect(shown(`on Monday, no wait, sometime after that`, at)).toBe(
        "ask vague-period"
      );
      expect(shown(`at four no wait maybe eight yesterday`, at)).toBe(
        "ask alternatives"
      );
      expect(shown(`today at eleven, sorry, maybe twelve`, at)).toBe(
        "ask alternatives"
      );
      expect(shown(`on 3 May at 5pm, no wait, 6`, at)).toBe("ask bare-hour");
    }
  });

  it("leaves the words alone where nothing is corrected", () => {
    for (const at of CLOCKS) {
      expect(shown(`support chats wait times last week`, at)).toBe(
        shown(`last week`, at)
      );
      expect(shown(`calls from the man who said sorry yesterday`, at)).toBe(
        shown(`yesterday`, at)
      );
      expect(shown(`calls instead of texts yesterday`, at)).toBe(
        shown(`yesterday`, at)
      );
      expect(shown(`this morning at ten, sorry, ten fifteen`, at)).toBe(
        shown(`this morning at ten fifteen`, at)
      );
    }
  });
  it("keeps what the correction does not say and replaces a whole date", () => {
    const corrections: readonly (readonly [string, string, string])[] = [
      [
        `from 3 March through 20 March last year`,
        `through 19 March`,
        `from 3 March through 19 March last year`
      ],
      [`on 3 May 2025`, `4 May`, `on 4 May 2025`],
      [`in March 2025`, `April`, `in April 2025`],
      [`yesterday at 5pm`, `today`, `today at 5pm`],
      [`at 5pm on Friday`, `at 6pm`, `at 6pm on Friday`],
      [
        `yesterday evening from 6 to 9`,
        `6 to 8`,
        `yesterday evening from 6 to 8`
      ],
      [`on Tuesday from 9 to 11`, `9 to 10`, `on Tuesday from 9 to 10`],
      [`on 3 March last year`, `on the 4th`, `on the 4th March last year`],
      [
        `yesterday at 9 in the morning`,
        `at 10`,
        `yesterday at 10 in the morning`
      ],
      [`on Friday at 3pm`, `Thursday`, `on Thursday at 3pm`],
      [`the day after tomorrow`, `tomorrow`, `tomorrow`],
      [`the week before last`, `last week`, `last week`],
      [
        `the day after tomorrow`,
        `the day before yesterday`,
        `the day before yesterday`
      ],
      [`next week`, `this week`, `this week`],
      [`at 6 PM on Friday`, `6 AM on Friday`, `at 6 AM on Friday`],
      [`at nine tonight`, `nine this morning`, `at nine this morning`],
      [`at 10pm yesterday`, `10am yesterday`, `at 10am yesterday`]
    ];
    for (const at of CLOCKS)
      for (const [said, fixed, meant] of corrections) {
        const wrong = markers
          .map((mark) => mark(said, fixed))
          .filter((text) => shown(text, at) !== shown(meant, at));
        expect(wrong).toEqual([]);
      }
  });

  it("reads text with a second correction or too much work as written", () => {
    const many = Array.from({ length: 60 }, () => "4 May").join(" and ");
    expect(shown(`on 3 May, sorry, ${many}`)).toBe("ask several-dates");
    let code: unknown;
    try {
      read("on 3 May, sorry, 4 May and ".repeat(150));
    } catch (error) {
      code = (error as { code?: unknown }).code;
    }
    expect(code).toBe("complexity-limit");
  });

  it("reads the corrections that the first version got wrong", () => {
    const cases: readonly (readonly [string, string])[] = [
      [
        `from 3 March through 20 March last year, wait, through 19 March`,
        `from 3 March through 19 March last year`
      ],
      [`on Tuesday from 9 to 11, sorry, 9 to 10`, `on Tuesday from 9 to 10`],
      [`the day after tomorrow, sorry, tomorrow`, `tomorrow`],
      [`the week before last, sorry, last week`, `last week`],
      [
        `At 6 PM on Monday, sorry I mean 6 AM on Monday, did he call`,
        `At 6 AM on Monday, did he call`
      ],
      [`at nine tonight, I mean nine this morning`, `at nine this morning`]
    ];
    for (const at of CLOCKS)
      for (const [text, meant] of cases)
        expect([text, shown(text, at)]).toEqual([text, shown(meant, at)]);
  });
});
describe("A count back from today is one day or unit", () => {
  it("reads days counted back from today as that day", () => {
    for (const at of CLOCKS)
      for (const count of [2, 9, 14, 30]) {
        const day = span(dayOf(at, -count), dayOf(at, 1 - count), "day");
        const wrong = [
          `${count}d b4 today`,
          `${count}d ago`,
          `${count} d back`,
          `${count} days before today`,
          `${count} calendar days ago`,
          `${count} calendar days back`,
          `go back exactly ${count} days from today`,
          `go back ${count} days from today and look at that day`
        ].filter((text) => shown(text, at) !== day);
        expect(wrong).toEqual([]);
      }
  });

  it("reads a fortnight and days as days", () => {
    for (const at of CLOCKS)
      expect(shown(`a fortnight and two days ago`, at)).toBe(
        span(dayOf(at, -16), dayOf(at, -15), "day")
      );
  });

  it("pins a month or year counted back exactly", () => {
    for (const at of CLOCKS)
      for (const count of [1, 2, 3])
        for (const unit of [`months`, `years`])
          expect(shown(`go back exactly ${count} ${unit} from today`, at)).toBe(
            shown(`exactly ${count} ${unit} ago`, at)
          );
  });

  it("reads hours, minutes and seconds back as that instant", () => {
    for (const at of CLOCKS)
      for (const count of [1, 4, 45]) {
        expect(shown(`${count} hrs back`, at)).toBe(
          shown(`${count} hours ago`, at)
        );
        expect(shown(`${count} hours back`, at)).toBe(
          shown(`${count} hours ago`, at)
        );
        expect(shown(`${count} mins back`, at)).toBe(
          shown(`${count} minutes ago`, at)
        );
        expect(shown(`${count} secs back`, at)).toBe(
          shown(`${count} seconds ago`, at)
        );
      }
  });

  it("reads calendar units counted back as that unit", () => {
    for (const at of CLOCKS) {
      for (const count of [1, 2, 3]) {
        for (const unit of [`months`, `years`]) {
          expect(shown(`${count} calendar ${unit} back`, at)).toBe(
            shown(`${count} ${unit} ago`, at)
          );
          expect(shown(`${count} calendar ${unit} ago`, at)).toBe(
            shown(`${count} ${unit} ago`, at)
          );
        }
        expect(shown(`${count} calendar yrs back`, at)).toBe(
          shown(`${count} years ago`, at)
        );
        expect(shown(`${count} calendar quarters back`, at)).toBe(
          shown(`${count} quarters ago`, at)
        );
      }
      expect(shown(`1 calendar week ago`, at)).toBe(shown(`last week`, at));
      expect(shown(`2 calendar weeks ago`, at)).toBe(
        shown(`the week before last`, at)
      );
    }
  });

  it("keeps a range that goes back from today", () => {
    for (const at of CLOCKS)
      expect(shown(`going back 10 days from today`, at)).toBe(
        span(dayOf(at, -10), dayOf(at, 0), "day")
      );
  });
});
describe("A month or year said to be unknown next to day numbers is asked about", () => {
  const unsure: readonly ((unit: string) => string)[] = [
    (unit) => `I can't remember which ${unit}`,
    (unit) => `not sure which ${unit}`,
    (unit) => `but I'm not sure which ${unit}`,
    (unit) => `no idea which ${unit}`,
    (unit) => `I forgot which ${unit}`,
    (unit) => `I don't remember what ${unit} it was`,
    (unit) => `not sure of the ${unit}`
  ];
  const asked = (days: readonly string[], unit: string, at: At): string[] =>
    days
      .flatMap((day) => unsure.map((say) => `calls ${day}, ${say(unit)}`))
      .filter((text) => shown(text, at) !== "ask vague-period");

  it("asks which month for days named without one", () => {
    for (const at of CLOCKS)
      expect(
        asked(
          [
            `on the 4th and 5th`,
            `the 12th`,
            `on the 3rd`,
            `the twenty-second`,
            `on the first`
          ],
          `month`,
          at
        )
      ).toEqual([]);
  });

  it("asks which year for a day named without one", () => {
    for (const at of CLOCKS)
      expect(
        asked(
          [`on 3 May`, `the 4th`, `on 12 March`, `on the 9th of June`],
          `year`,
          at
        )
      ).toEqual([]);
  });

  it("reads a period that names the part or already asks", () => {
    for (const at of CLOCKS) {
      expect(shown(`calls last year, not sure which month`, at)).toBe(
        shown(`calls last year`, at)
      );
      expect(shown(`on 3 May 2025, not sure which month`, at)).toBe(
        shown(`on 3 May 2025`, at)
      );
      expect(shown(`at 5 yesterday, not sure which month`, at)).toBe(
        shown(`at 5 yesterday`, at)
      );
      expect(shown(`calls on 12/03, not sure which year`, at)).toBe(
        shown(`calls on 12/03`, at)
      );
    }
  });
});

describe("An and before a verb that carries a range on joins one range", () => {
  it("reads the start and the end of one range", () => {
    const openers = ["begin on", "start on", "starting on", "started on"];
    const starts = ["the first of March last year", "1 March", "3 June 2025"];
    const verbs = [
      "carry on right through",
      "go through",
      "keep going until",
      "run to",
      "continue up to",
      "went on until",
      "stretch to",
      "extend through"
    ];
    for (const at of CLOCKS) {
      const cases = openers.flatMap((opener, index) =>
        starts.flatMap((start, turn) =>
          verbs.map(
            (verb, step) =>
              [
                `${opener} ${start} and ${verb} ${(index + turn + step) % 2 ? "yesterday" : "last Friday"}`,
                shown(
                  `from ${start} to ${(index + turn + step) % 2 ? "yesterday" : "last Friday"}`,
                  at
                )
              ] as const
          )
        )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("keeps two date phrases with no such verb between them as two periods", () => {
    for (const at of CLOCKS)
      expect(
        misread(
          [
            ["in March and May", "ask several-dates"],
            ["on the 3rd and the 9th", "ask several-dates"],
            ["in March and last week", "ask several-dates"],
            ["during February and April of 2025", "ask several-dates"]
          ],
          at
        )
      ).toEqual([]);
  });

  it("reads the ranges that the first version split", () => {
    for (const at of CLOCKS) {
      expect(
        shown(
          "begin on the first of March last year and carry on right through yesterday",
          at
        )
      ).toBe(shown("from the first of March last year to yesterday", at));
      expect(shown("start on 1 March and run to yesterday", at)).toBe(
        shown("from 1 March to yesterday", at)
      );
    }
  });
});

describe("A year and a month in digits next to a record word is that month", () => {
  const months = [
    [2023, 11],
    [2024, 7],
    [2025, 3],
    [2019, 12],
    [2026, 1]
  ] as const;
  const monthSpan = (year: number, month: number): string =>
    span(
      `${year}-${String(month).padStart(2, "0")}-01`,
      moment
        .tz(`${year}-${String(month).padStart(2, "0")}-01`, ZONE)
        .add(1, "month")
        .format("YYYY-MM-DD"),
      "month"
    );

  it("with a dash or a slash, before or after the record word", () => {
    const records = [
      "rows",
      "records",
      "columns",
      "texts",
      "logs",
      "location rows",
      "Omar's rows"
    ];
    const tails = ["", " only", " please"];
    for (const at of CLOCKS) {
      const cases = months.flatMap(([year, month], index) => {
        const padded = String(month).padStart(2, "0");
        const forms = [
          `${year}-${padded}`,
          `${year}/${padded}`,
          `${year}/${month}`
        ];
        return records.flatMap((record, turn) =>
          forms.map(
            (form, step) =>
              [
                `show ${record} ${form}${tails[(index + turn + step) % tails.length]}`,
                monthSpan(year, month)
              ] as const
          )
        );
      });
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("keeps codes, row numbers and season years as no date", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["SIM 14-06-25-C", "none"],
      ["prefix 2025", "none"],
      ["lot 03-11-24A", "none"],
      ["batch 2024-07", "none"],
      ["rows 4-9", "none"],
      ["rows no. 2023-11", "none"],
      ["texts 2003/04", "none"],
      ["the 2010/11 accounts", "none"]
    ];
    for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
  });

  it("reads the months that the first version took for codes", () => {
    for (const at of CLOCKS) {
      expect(shown("Show Omar's location rows for 2023-11 only", at)).toBe(
        monthSpan(2023, 11)
      );
      expect(shown("texts 2025/03 please", at)).toBe(monthSpan(2025, 3));
    }
  });
});

describe("A count of seconds back from now keeps second precision", () => {
  it("whether the count is written in words or digits", () => {
    for (const at of CLOCKS) {
      const now = moment.tz(at.clock, ZONE);
      const back = (seconds: number): string =>
        span(
          now
            .clone()
            .subtract(seconds, "seconds")
            .format("YYYY-MM-DD HH:mm:ss"),
          now.format("YYYY-MM-DD HH:mm:ss"),
          "second"
        );
      const cases: readonly (readonly [string, string])[] = [
        ["In the last sixty seconds", back(60)],
        ["calls in the last 60 seconds", back(60)],
        ["the past ninety seconds", back(90)],
        ["texts over the last 120 seconds", back(120)],
        ["in the last thirty secs", back(30)]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("Written fractions of a second follow the fractionalSeconds convention", () => {
  const instants = [
    [
      "2026-03-01T10:00:00.250Z through 2026-03-01T10:00:00.750Z",
      "2026-03-01T10:00:00.250Z",
      "2026-03-01T10:00:00.751Z",
      "2026-03-01T10:00:00.000Z",
      "2026-03-01T10:00:01.000Z"
    ],
    [
      "logins at 2026-03-01T10:15:30.25Z",
      "2026-03-01T10:15:30.250Z",
      "2026-03-01T10:15:30.260Z",
      "2026-03-01T10:15:30.000Z",
      "2026-03-01T10:15:31.000Z"
    ],
    [
      "between 2026-03-01T10:00:00.25Z and 2026-03-01T10:00:05.5Z",
      "2026-03-01T10:00:00.250Z",
      "2026-03-01T10:00:05.600Z",
      "2026-03-01T10:00:00.000Z",
      "2026-03-01T10:00:06.000Z"
    ],
    [
      "from 2026-03-01T12:00:00.125+02:00 to 2026-03-01T12:00:02+02:00",
      "2026-03-01T10:00:00.125Z",
      "2026-03-01T10:00:03.000Z",
      "2026-03-01T10:00:00.000Z",
      "2026-03-01T10:00:03.000Z"
    ]
  ] as const;
  const whole = [
    "2026-03-01T10:00:00Z to 2026-03-01T10:00:05Z",
    "at 2026-03-01T10:00:00.000Z",
    "calls yesterday"
  ];

  it("keeps the fractions by default", () => {
    for (const [text, start, end] of instants) {
      const reading = read(text);
      expect(
        reading?.kind === "period" &&
          `${reading.start} ${reading.end} ${reading.precision}`
      ).toBe(`${start} ${end} second`);
    }
  });

  it("asks with the whole seconds as the option when set to ask", () => {
    for (const [text, , , start, end] of instants) {
      const reading = readText(text, ZONE, MONDAY.clock, MONDAY.inView, {
        fractionalSeconds: "ask"
      });
      expect(reading?.kind === "question" && reading.reason).toBe(
        "fractional-seconds"
      );
      if (reading?.kind !== "question") continue;
      expect(text).toContain(reading.words);
      expect(reading.words).toMatch(/:\d{2}\.\d/);
      expect(
        reading.options.map(
          (option) => `${option.start} ${option.end} ${option.precision}`
        )
      ).toEqual([`${start} ${end} second`]);
    }
  });

  it("reads whole seconds the same either way", () => {
    for (const text of whole)
      expect(
        readText(text, ZONE, MONDAY.clock, MONDAY.inView, {
          fractionalSeconds: "ask"
        })
      ).toEqual(read(text));
  });

  it("refuses any other setting", () => {
    expect(() =>
      readText("today", ZONE, MONDAY.clock, MONDAY.inView, {
        fractionalSeconds: "round" as "keep"
      })
    ).toThrow('fractionalSeconds must be "keep" or "ask"');
  });
});

describe("A hedged hour asks which hours, whatever the day is spelt", () => {
  const days = [
    ["tomorrow", ["tmrw", "tmw", "2moro", "2morrow"]],
    ["yesterday", ["yday", "ydy", "yest"]],
    ["today", ["tday", "2day"]]
  ] as const;
  const hedges = [
    "3ish",
    "about 3ish",
    "around 9ish",
    "4-ish",
    "eightish",
    "3pmish",
    "3 pm-ish",
    "5:30ish",
    "around 10",
    "between 2ish and 4ish",
    "2ish-4ish",
    "from 9ish to 11ish"
  ];

  it("reads a short day word as the full one", () => {
    for (const at of CLOCKS) {
      const cases = hedges.flatMap((hedge, index) =>
        days.flatMap(([day, short], turn) =>
          short.map(
            (spelt, step) =>
              [
                `${["texts", "any calls", "Lina's texts"][(index + turn + step) % 3]} ${hedge} ${spelt}`,
                shown(`texts ${hedge} ${day}`, at)
              ] as const
          )
        )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("asks rather than reading the whole day", () => {
    for (const at of CLOCKS)
      for (const hedge of hedges)
        for (const [day] of days)
          expect(shown(`texts ${hedge} ${day}`, at)).toMatch(
            /^ask (?:bare-hour|vague-period)$/
          );
  });

  it("offers each reading of a hedged range of hours", () => {
    const yesterday = dayOf(MONDAY, -1);
    expect(
      offered("between 2ish and 4ish yesterday", MONDAY, "bare-hour")
    ).toEqual([
      `${local(`${yesterday} 02:00`)} ${local(`${yesterday} 04:00`)} minute`,
      `${local(`${yesterday} 14:00`)} ${local(`${yesterday} 16:00`)} minute`
    ]);
  });

  it("asks about the hedged hours that the first version read as whole days", () => {
    for (const at of CLOCKS)
      for (const text of [
        "any texts from Lina about 3ish tmrw",
        "around 9ish today",
        "4-ish yesterday",
        "texts 3ish 2day",
        "calls 9ish 2moro",
        "calls 3-ish tday"
      ])
        expect(shown(text, at)).toBe("ask bare-hour");
  });
});

describe("A meal or a routine with pre or post, or in short forms, narrows the day", () => {
  const routines = [
    "pre lunch",
    "post lunch",
    "pre-dinner",
    "post-dinner",
    "before brekkie",
    "after brekkie",
    "pre brekkie",
    "after the school run",
    "after school run",
    "pre dinner"
  ];
  const days = [
    "thurs this wk",
    "tues",
    "yesterday",
    "yday",
    "on Monday",
    "tmrw",
    "last Friday"
  ];

  it("before or after the day", () => {
    for (const at of CLOCKS) {
      const cases = routines.flatMap((routine, index) =>
        days.flatMap((day, turn) => [
          [
            `${["Omar's cell sites", "calls", "texts"][(index + turn) % 3]} ${day} ${routine}`,
            "ask part-of-day"
          ] as const,
          [`calls ${routine} ${day}`, "ask part-of-day"] as const
        ])
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("not before another noun, so the words name a thing", () => {
    expect(
      misread([
        ["the pre-lunch meeting notes from 3 May", shown("on 3 May")],
        ["post-dinner drinks on Friday", shown("on Friday")],
        ["post lunch walk yesterday", shown("yesterday")]
      ])
    ).toEqual([]);
  });

  it("asks about the short form that the first version read as the day", () => {
    for (const at of CLOCKS)
      expect(shown("Omar's cell sites thurs this wk pre dinner", at)).toBe(
        "ask part-of-day"
      );
  });
});

describe("A time or a day naming a label is no date", () => {
  it("after any label word, in US and UK spelling", () => {
    const things = ["Is the handset", "the SIM", "the phone", "Which unit is"];
    const words = ["labeled", "labelled", "label", "tagged", "tag", "marked"];
    const names = [
      "7pm",
      "6am",
      "8 PM",
      "7:30pm",
      "19:00",
      "Friday",
      "Monday",
      "May",
      "2024",
      "noon"
    ];
    const cases = things.flatMap((thing, index) =>
      words.flatMap((word, turn) =>
        names.map(
          (name, step) =>
            [
              `${thing} ${word} ${name}${(index + turn + step) % 2 ? " still active?" : ""}`,
              "none"
            ] as const
        )
      )
    );
    for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
  });

  it("but a date said after the label word with a preposition still reads", () => {
    expect(
      misread([
        ["photos tagged on Friday", shown("on Friday")],
        ["the box marked at 7pm yesterday", shown("at 7pm yesterday")]
      ])
    ).toEqual([]);
  });
});

describe("Digits glued to a file extension are a file name", () => {
  it("in any letter case, after any verb", () => {
    const verbs = ["LOAD", "open", "parse", "Read", "copy", "check the"];
    const names = [
      "04.05.06",
      "07.08.09",
      "10.11.12",
      "2024.03.01",
      "01-02-03",
      "12_11_2025"
    ];
    const extensions = [
      "CAP",
      "pcapng",
      "Txt",
      "LOG",
      "csv",
      "pcap",
      "json",
      "Zip"
    ];
    const cases = verbs.flatMap((verb, index) =>
      names.flatMap((name, turn) =>
        extensions
          .filter((_extension, step) => (index + turn + step) % 3 === 0)
          .map((extension) => [`${verb} ${name}.${extension}`, "none"] as const)
      )
    );
    for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
  });

  it("while the same digits alone are still a date", () => {
    expect(shown("calls on 04.05.06")).not.toBe("none");
    expect(shown("texts from 12.11.2025")).not.toBe("none");
  });
});

describe("After one point and before another is one range", () => {
  const joins = [
    " and before ",
    " but before ",
    ", but before ",
    " and also before "
  ];

  it("between clock times, days, months or exact instants", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const today = dayOf(at, 0);
      const wednesday = lastWeekday(at, 3);
      const thursday = moment
        .tz(wednesday, ZONE)
        .add(1, "day")
        .format("YYYY-MM-DD");
      const forms: readonly (readonly [string, string, string])[] = [
        [
          "22:00 yesterday",
          "02:00 today",
          span(`${yesterday} 22:00`, `${today} 02:00`, "minute")
        ],
        [
          "8pm last Wednesday",
          "3am the following day",
          span(`${wednesday} 20:00`, `${thursday} 03:00`, "minute")
        ],
        [
          "8pm",
          "11pm yesterday",
          span(`${yesterday} 20:00`, `${yesterday} 23:00`, "minute")
        ],
        [
          "8pm yesterday",
          "11pm",
          span(`${yesterday} 20:00`, `${yesterday} 23:00`, "minute")
        ],
        ["3 May 2025", "9 May 2025", span("2025-05-04", "2025-05-09", "day")],
        ["March 2025", "June 2025", span("2025-04-01", "2025-06-01", "day")],
        [
          "2025-07-11T09:10:04Z",
          "2025-07-11T09:11:20Z",
          "2025-07-11T09:10:04.000Z 2025-07-11T09:11:20.000Z second"
        ],
        [
          "2025-07-11T09:10:04+02:00",
          "2025-07-11T09:11:20+02:00",
          "2025-07-11T07:10:04.000Z 2025-07-11T07:11:20.000Z second"
        ]
      ];
      const cases = forms.flatMap(([first, second, want], index) =>
        joins.map(
          (join, turn) =>
            [
              `${["calls", "texts", "which cells did he use"][(index + turn) % 3]} after ${first}${join}${second}`,
              want
            ] as const
        )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("asks which day for two clock times with no day, and about an event", () => {
    expect(
      misread([
        ["calls after 9pm but before 6am", "ask clock-day"],
        ["texts after the meeting but before 5pm", "ask event-relative"]
      ])
    ).toEqual([]);
  });

  it("reads the ranges that the first version split in two", () => {
    for (const at of CLOCKS) {
      expect(
        shown(
          "calls after 8pm last Wednesday but before 3am the following day",
          at
        )
      ).toMatch(/minute$/);
      expect(shown("after 22:00 yesterday and before 02:00 today", at)).toBe(
        span(`${dayOf(at, -1)} 22:00`, `${dayOf(at, 0)} 02:00`, "minute")
      );
    }
  });
});

describe("That same year or week at a range end is the year or week of its start", () => {
  it("whatever the start", () => {
    for (const at of CLOCKS) {
      const year = moment.tz(at.clock, ZONE).year();
      const weekStart = moment
        .tz(at.clock, ZONE)
        .startOf("isoWeek")
        .subtract(7, "days");
      const weekDay = (offset: number): string =>
        weekStart.clone().add(offset, "days").format("YYYY-MM-DD");
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls from the first day of October last year up to November 1 at 00:00 that same year",
          span(`${year - 1}-10-01`, `${year - 1}-11-01 00:00`, "minute")
        ],
        [
          "calls from 1 Oct last year to 1 Nov the same year",
          span(`${year - 1}-10-01`, `${year - 1}-11-02`, "day")
        ],
        [
          "texts from 3 May 2024 to 9 June that year",
          span("2024-05-03", "2024-06-10", "day")
        ],
        [
          "texts from 3 May 2024 to 9 June of that same year",
          span("2024-05-03", "2024-06-10", "day")
        ],
        [
          "calls from Tuesday of last week through Friday of that same week",
          span(weekDay(1), weekDay(5), "day")
        ],
        [
          "calls from Monday of last week to Sunday of the same week",
          span(weekDay(0), weekDay(7), "day")
        ],
        [
          "calls from Wednesday last week until Thursday that week",
          span(weekDay(2), weekDay(4), "day")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("asks which event is meant with nothing before it", () => {
    expect(
      misread([
        ["calls on 3 May that year", "ask event-relative"],
        ["calls Friday of that same week", "ask event-relative"]
      ])
    ).toEqual([]);
  });

  it("reads a clock between a day and its year", () => {
    for (const at of CLOCKS) {
      const year = moment.tz(at.clock, ZONE).year();
      expect(
        misread(
          [
            [
              "calls on November 1 at 00:00 last year",
              minuteSpan(`${year - 1}-11-01 00:00`)
            ],
            ["calls on 5 June at 3pm 2024", minuteSpan("2024-06-05 15:00")],
            [
              "calls on the 3rd of May at 09:30 last year",
              minuteSpan(`${year - 1}-05-03 09:30`)
            ]
          ],
          at
        )
      ).toEqual([]);
    }
  });
});

describe("A range end said in other words reads as the plain form", () => {
  it("back as far as, a possessive first day, up to but not including, the coming N", () => {
    for (const at of CLOCKS) {
      const today = dayOf(at, 0);
      const monthStart = moment.tz(at.clock, ZONE).startOf("month");
      const weekStart = moment
        .tz(at.clock, ZONE)
        .startOf("isoWeek")
        .subtract(7, "days")
        .format("YYYY-MM-DD");
      const lastMonthStart = monthStart
        .clone()
        .subtract(1, "month")
        .format("YYYY-MM-DD");
      const clock = moment.tz(at.clock, ZONE);
      const rolling = (hours: number): string =>
        `${clock.clone().toISOString()} ${clock.clone().add(hours, "hours").toISOString()} minute`;
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls from now back as far as the start of the previous calendar week",
          `${moment.tz(weekStart, ZONE).toISOString()} ${clock.toISOString()} minute`
        ],
        [
          "texts from now as far back as the start of last month",
          `${moment.tz(lastMonthStart, ZONE).toISOString()} ${clock.toISOString()} minute`
        ],
        [
          "calls from the start of 2019 up to but excluding the start of 2021",
          `${moment.tz("2019-01-01", ZONE).toISOString()} ${moment.tz("2021-01-01", ZONE).toISOString()} year`
        ],
        [
          "calls from 2019 up to but not including 2021",
          `${moment.tz("2019-01-01", ZONE).toISOString()} ${moment.tz("2021-01-01", ZONE).toISOString()} year`
        ],
        [
          "Which orders shipped during the five days leading up to but not including December 1, 2025?",
          span("2025-11-26", "2025-12-01", "day")
        ],
        ["calls in the coming 72hrs", rolling(72)],
        ["texts over the coming two weeks", rolling(24 * 14)],
        ["calls in the coming 3 days", rolling(72)],
        ["calls in the coming 2 hrs", rolling(2)]
      ];
      expect(misread(cases, at)).toEqual([]);
      if (today !== monthStart.format("YYYY-MM-DD"))
        expect(
          shown("calls from this month's first day through yesterday", at)
        ).toBe(span(monthStart.format("YYYY-MM-DD"), dayOf(at, 0), "day"));
      expect(shown("calls on last year's final day", at)).toBe(
        span(`${clock.year() - 1}-12-31`, `${clock.year()}-01-01`, "day")
      );
    }
  });

  it("still asks about a clock after but not including", () => {
    expect(
      misread([
        [
          "calls from 9am up to but not including 10am yesterday",
          "ask exclusion"
        ]
      ])
    ).toEqual([]);
  });
});

describe("A later range end with no year is the first such date from the start on", () => {
  it("takes the start's year, or the next one, while that is not after today", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls from 3 May 2024 to 9 June",
          span("2024-05-03", "2024-06-10", "day")
        ],
        [
          "texts from 3 Dec 2024 to 9 Jan",
          span("2024-12-03", "2025-01-10", "day")
        ],
        [
          "calls from the start of May 2024 to the end of July",
          span("2024-05-01", "2024-08-01", "month")
        ],
        [
          "calls from 3 May 2024 to the end of July",
          span("2024-05-03", "2024-08-01", "day")
        ],
        [
          "calls from 22:00 on 31 Dec 2024 to 02:00 on 1 Jan",
          span("2024-12-31 22:00", "2025-01-01 02:00", "minute")
        ],
        ["calls from 20 May 2024 to 9 May", "ask backwards"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("gives a start with no year the year the end names", () => {
    for (const at of CLOCKS) {
      const year = moment.tz(at.clock, ZONE).year();
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls from start of May until end of July last year",
          span(`${year - 1}-05-01`, `${year - 1}-08-01`, "month")
        ],
        [
          "calls from the start of May to the end of July 2025",
          span("2025-05-01", "2025-08-01", "month")
        ],
        [
          "texts from the start of November until the end of February 2025",
          span("2024-11-01", "2025-03-01", "month")
        ],
        [
          "calls from 3 May to the end of July last year",
          span(`${year - 1}-05-03`, `${year - 1}-08-01`, "day")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("keeps asking when the end would fall after today", () => {
    expect(
      misread([
        ["calls from today to 9 June", "ask backwards"],
        ["calls from yesterday to 9 June", "ask backwards"]
      ])
    ).toEqual([]);
  });
});

describe("A clock range said again with its day parts is that range", () => {
  it("whatever the words for the hours and the day parts", () => {
    for (const at of CLOCKS) {
      const tuesday = lastWeekday(at, 2);
      const friday = lastWeekday(at, 5);
      const yesterday = dayOf(at, -1);
      const cases: readonly (readonly [string, string])[] = [
        [
          "Tuesday from eight to four, eight in the morning to four in the afternoon",
          span(`${tuesday} 08:00`, `${tuesday} 16:00`, "minute")
        ],
        [
          "calls on Tuesday from 8 to 4, 8am to 4pm",
          span(`${tuesday} 08:00`, `${tuesday} 16:00`, "minute")
        ],
        [
          "calls yesterday from nine to five, that is nine a.m. to five p.m.",
          span(`${yesterday} 09:00`, `${yesterday} 17:00`, "minute")
        ],
        [
          "texts Friday from 7 to 11, 7pm to 11pm",
          span(`${friday} 19:00`, `${friday} 23:00`, "minute")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("asks when the second range names other hours", () => {
    expect(
      misread([
        [
          "calls Tuesday from eight to four, nine in the morning to four in the afternoon",
          "ask bare-hour"
        ]
      ])
    ).toEqual([]);
  });
});

describe("A clock said with its day reads as that time on that day", () => {
  const nextDay = (day: string): string =>
    moment.tz(day, ZONE).add(1, "day").format("YYYY-MM-DD");

  it("lets the clock win over a meal word next to it", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const tuesday = lastWeekday(at, 2);
      const friday = lastWeekday(at, 5);
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls yesterday lunch 13:00-13:45",
          span(`${yesterday} 13:00`, `${yesterday} 13:45`, "minute")
        ],
        [
          "texts yesterday at lunch from 13:00 to 13:45",
          span(`${yesterday} 13:00`, `${yesterday} 13:45`, "minute")
        ],
        [
          "calls at lunch yesterday 13:00-13:45",
          span(`${yesterday} 13:00`, `${yesterday} 13:45`, "minute")
        ],
        [
          "calls on Friday over lunch 12:30-13:15",
          span(`${friday} 12:30`, `${friday} 13:15`, "minute")
        ],
        [
          "calls on Tuesday dinner, 19:00 to 20:30",
          span(`${tuesday} 19:00`, `${tuesday} 20:30`, "minute")
        ],
        ["texts yesterday breakfast 7am", minuteSpan(`${yesterday} 07:00`)],
        [
          "calls Friday 9-11am",
          span(`${friday} 09:00`, `${friday} 11:00`, "minute")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads midnight starting or ending a day as that edge of the day", () => {
    for (const at of CLOCKS) {
      const friday = lastWeekday(at, 5);
      const clock = moment.tz(at.clock, ZONE).toISOString();
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls at midnight starting 16aug 2024",
          minuteSpan("2024-08-16 00:00")
        ],
        [
          "calls at midnight starting 16 August 2024",
          minuteSpan("2024-08-16 00:00")
        ],
        [
          "calls at midnight ending Friday",
          minuteSpan(`${nextDay(friday)} 00:00`)
        ],
        [
          "calls since midnight UTC at the start of today",
          `${moment.utc(dayOf(at, 0)).toISOString()} ${clock} minute`
        ],
        [
          "since midnight at the start of this week",
          `${moment.tz(at.clock, ZONE).startOf("isoWeek").toISOString()} ${clock} minute`
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads after one point until another as one range", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const today = dayOf(at, 0);
      const sunday = lastWeekday(at, 0);
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls after 19:15 yday until midnight ending yday",
          span(`${yesterday} 19:15`, `${today} 00:00`, "minute")
        ],
        [
          "calls after 8pm until 11pm yesterday",
          span(`${yesterday} 20:00`, `${yesterday} 23:00`, "minute")
        ],
        [
          "texts after 3 May 2025 until 9 May 2025",
          span("2025-05-04", "2025-05-10", "day")
        ],
        [
          "calls after 3 May 2025 through 9 May 2025",
          span("2025-05-04", "2025-05-10", "day")
        ],
        [
          "calls from 6 p.m. last Sunday through midnight at the end of that Sunday",
          span(`${sunday} 18:00`, `${nextDay(sunday)} 00:00`, "minute")
        ],
        [
          "calls from 6 a.m. last Sunday until noon that Sunday",
          span(`${sunday} 06:00`, `${sunday} 12:00`, "minute")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("A window at an anchor reads as that window", () => {
  const utc = (day: string, minute: string): string =>
    moment.utc(`${day}T${minute}`).toISOString();

  it("reads the same length on each side of a point, or a span centred on it", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const monday = lastWeekday(at, 1);
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls in a twenty-minute span centred on 3pm last Monday",
          span(`${monday} 14:50`, `${monday} 15:10`, "minute")
        ],
        [
          "texts in a 20-minute window centered on 3pm last Monday",
          span(`${monday} 14:50`, `${monday} 15:10`, "minute")
        ],
        [
          "calls 3 mins either side of 07:15 UTC yesterday",
          `${utc(yesterday, "07:12")} ${utc(yesterday, "07:18")} minute`
        ],
        [
          "calls 10 minutes either side of 3pm yesterday",
          span(`${yesterday} 14:50`, `${yesterday} 15:10`, "minute")
        ],
        [
          "calls an hour each side of noon yesterday",
          span(`${yesterday} 11:00`, `${yesterday} 13:00`, "minute")
        ],
        [
          "calls 10 minutes before and after 15:00 yesterday",
          span(`${yesterday} 14:50`, `${yesterday} 15:10`, "minute")
        ],
        [
          "calls within 5 minutes of 07:15 yesterday",
          span(`${yesterday} 07:10`, `${yesterday} 07:20`, "minute")
        ],
        [
          "calls 3 days either side of 5 May 2025",
          span("2025-05-02", "2025-05-09", "day")
        ],
        [
          "calls within 2 days of 5 May 2025",
          span("2025-05-03", "2025-05-08", "day")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("keeps within a length of now or today as the length from now", () => {
    for (const at of CLOCKS) {
      const now = moment.tz(at.clock, ZONE);
      const cases: readonly (readonly [string, string])[] = [
        [
          "texts within 2 days of today",
          `${now.toISOString()} ${now.clone().add(2, "days").toISOString()} minute`
        ],
        [
          "texts within 2 days of now",
          `${now.toISOString()} ${now.clone().add(2, "days").toISOString()} minute`
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads after the end or start of a period as from that point on", () => {
    for (const at of CLOCKS) {
      const tomorrow = dayOf(at, 1);
      const cases: readonly (readonly [string, string])[] = [
        ["calls after end of march 2024", span("2024-04-01", tomorrow, "day")],
        [
          "texts after the end of March 2024",
          span("2024-04-01", tomorrow, "day")
        ],
        ["calls after the start of May", span("2026-05-01", tomorrow, "day")],
        [
          "calls after the end of March 2024 but before June",
          span("2024-04-01", "2024-06-01", "day")
        ],
        [
          "calls after 3 May 2024 and before August",
          span("2024-05-04", "2024-08-01", "day")
        ],
        [
          "What did I spend in the first calendar month after the end of 2024?",
          span("2025-01-01", "2025-02-01", "month")
        ],
        ["calls a little after the start of this quarter", "ask vague-period"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads the hour after a clock and midnight in UTC at the start of today", () => {
    for (const at of CLOCKS) {
      const today = dayOf(at, 0);
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls for the hour following 09:45 today",
          span(`${today} 09:45`, `${today} 10:45`, "minute")
        ],
        [
          "calls at midnight UTC at the start of today",
          `${utc(today, "00:00")} ${utc(today, "00:01")} minute`
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("Date parts split across the sentence read as one date", () => {
  it("reads a month name between slashes, dots or hyphens with its day and year", () => {
    for (const at of CLOCKS) {
      const day = span("2024-10-07", "2024-10-08", "day");
      const cases: readonly (readonly [string, string])[] = [
        ["calls on Oct/7/2024", day],
        ["texts Oct/7/2024", day],
        ["calls on Oct-7-2024", day],
        ["calls on 7/Oct/2024", day],
        ["calls on October/7/2024", day],
        ["calls on 7.Oct.2024", day],
        ["copy logs/Oct/7/2024.txt", "none"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads a month said again with its year and a weekday of it named after a comma", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls last April, the one last year, on its final Saturday",
          span("2025-04-26", "2025-04-27", "day")
        ],
        [
          "calls in April last year, on its final Saturday",
          span("2025-04-26", "2025-04-27", "day")
        ],
        [
          "calls last April, the one in 2025",
          span("2025-04-01", "2025-05-01", "month")
        ],
        [
          "calls last April, on its final Saturday",
          span("2026-04-25", "2026-04-26", "day")
        ],
        [
          "calls in May 2025, on its first Monday",
          span("2025-05-05", "2025-05-06", "day")
        ],
        [
          "calls in March 2025, its 3rd Thu",
          span("2025-03-20", "2025-03-21", "day")
        ],
        [
          "calls on April the one last year",
          span("2025-04-01", "2025-04-02", "day")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads the start of a day to a later clock that night as one range", () => {
    for (const at of CLOCKS) {
      const wednesday = lastWeekday(at, 3);
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls from the start of last Wednesday to 11 that night",
          span(`${wednesday} 00:00`, `${wednesday} 23:00`, "minute")
        ],
        [
          "calls from 9am last Wednesday to 11 that night",
          span(`${wednesday} 09:00`, `${wednesday} 23:00`, "minute")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("Spoken and short forms read as their full form", () => {
  const SUNDAY = {
    clock: new Date("2026-12-06T11:00:00.000Z"),
    inView: {
      start: "2026-11-29T23:00:00.000Z",
      end: "2026-12-06T22:59:59.999Z"
    }
  };

  it("reads half an hour written short", () => {
    for (const at of CLOCKS) {
      const now = moment.tz(at.clock, ZONE);
      const half = `${now.clone().subtract(30, "minutes").toISOString()} ${now.toISOString()} minute`;
      const cases: readonly (readonly [string, string])[] = [
        ["calls in the last half hr", half],
        ["calls the last half hr", half],
        ["calls in the past half hr", half]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads the last completed weekend as the most recent weekend that has ended", () => {
    for (const at of [...CLOCKS, SUNDAY]) {
      const saturday = moment
        .tz(at.clock, ZONE)
        .startOf("isoWeek")
        .subtract(2, "days");
      const weekend = span(
        saturday.format("YYYY-MM-DD"),
        saturday.clone().add(2, "days").format("YYYY-MM-DD"),
        "day"
      );
      const cases: readonly (readonly [string, string])[] = [
        ["calls last completed wknd", weekend],
        ["calls the last full weekend", weekend],
        ["calls the most recent complete weekend", weekend]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("leaves the saying in terms of alone", () => {
    for (const at of CLOCKS) {
      const day = span("2024-04-02", "2024-04-03", "day");
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls on the second of April twenty twenty-four in terms of activity",
          day
        ],
        ["calls on 2 April 2024 in terms of activity", day]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("An offset from an anchor reads from that anchor", () => {
  const before = (
    day: string,
    amount: number,
    unit: "day" | "week" | "month"
  ): string => moment.tz(day, ZONE).subtract(amount, unit).format("YYYY-MM-DD");
  const next = (day: string): string =>
    moment.tz(day, ZONE).add(1, "day").format("YYYY-MM-DD");

  it("reads a length back from a day as that length before it", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const friday = lastWeekday(at, 5);
      const day = (date: string): string => span(date, next(date), "day");
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls a month back from yesterday",
          day(before(yesterday, 1, "month"))
        ],
        ["calls a week back from yesterday", day(before(yesterday, 1, "week"))],
        ["calls 3 days back from Friday", day(before(friday, 3, "day"))],
        ["calls two days back from 9 May 2025", day("2025-05-07")],
        ["calls 3 days ago from Friday", day(before(friday, 3, "day"))]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads the weekend of a week as its Saturday and Sunday", () => {
    for (const at of CLOCKS) {
      const monday = moment.tz(at.clock, ZONE).startOf("isoWeek");
      const weekend = (weeks: number): string => {
        const saturday = monday.clone().add(weeks, "weeks").add(5, "days");
        return span(
          saturday.format("YYYY-MM-DD"),
          saturday.clone().add(2, "days").format("YYYY-MM-DD"),
          "day"
        );
      };
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls over the weekend of last week, Saturday and Sunday",
          weekend(-1)
        ],
        ["calls the weekend of last week", weekend(-1)],
        ["calls the weekend of this week", weekend(0)],
        ["calls the weekend of the week before last", weekend(-2)]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads the immediately following weekday as the following weekday", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls from the second Monday in March twenty twenty-two through the immediately following Thursday",
          span("2022-03-14", "2022-03-18", "day")
        ],
        [
          "calls from the second Monday in March 2022 through the directly following Thursday",
          span("2022-03-14", "2022-03-18", "day")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("Zones and written instants read as written", () => {
  const at3 = (day: string, clock: string): string =>
    moment.tz(`${day} ${clock}`, "YYYY-MM-DD HH:mm", "Etc/GMT+3").toISOString();
  const utc = (day: string, clock: string): string =>
    moment.utc(`${day} ${clock}`, "YYYY-MM-DD HH:mm").toISOString();
  const minutes = (from: string, to: string): string => `${from} ${to} minute`;

  it("reads an offset after UTC or GMT as that offset, also with a Unicode minus", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const nine = minutes(at3(yesterday, "09:00"), at3(yesterday, "09:01"));
      const cases: readonly (readonly [string, string])[] = [
        ["calls at 9am UTC−03:00 yesterday", nine],
        ["calls at 9am UTC-03:00 yesterday", nine],
        ["calls at 9am GMT−3 yesterday", nine],
        [
          "calls at 11:15 pm UTC-03:00 on 2 June 2025",
          minutes("2025-06-03T02:15:00.000Z", "2025-06-03T02:16:00.000Z")
        ],
        [
          "calls at 20:00 UTC−3 on 2 June 2025",
          minutes("2025-06-02T23:00:00.000Z", "2025-06-02T23:01:00.000Z")
        ],
        [
          "calls 14:00 UTC-15:00 UTC yesterday",
          minutes(utc(yesterday, "14:00"), utc(yesterday, "15:00"))
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads four digits to four digits before a zone as a clock range in that zone", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const window = minutes(utc(yesterday, "15:00"), utc(yesterday, "15:45"));
      const cases: readonly (readonly [string, string])[] = [
        ["calls yesterday 1500-1545z", window],
        ["calls yday 1500-1545Z", window],
        ["calls 1500-1545z yesterday", window],
        ["calls yesterday 1500 to 1545 UTC", window]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads starting at one point and ending at another, and an instant to now", () => {
    for (const at of CLOCKS) {
      const yesterday = dayOf(at, -1);
      const now = at.clock.toISOString();
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls starting 2025-07-11T09:10:04+02:00 and ending 2025-07-11T09:11:20+02:00",
          "2025-07-11T07:10:04.000Z 2025-07-11T07:11:21.000Z second"
        ],
        [
          "calls from 2025-10-05T06:00:00Z to now",
          `2025-10-05T06:00:00.000Z ${now} second`
        ],
        [
          "calls from 2025-10-05T06:00:00Z until now",
          `2025-10-05T06:00:00.000Z ${now} second`
        ],
        [
          "calls starting at 3:10:05 pm UTC on June 4 2025 and ending at 3:11:30 pm UTC that day",
          "2025-06-04T15:10:05.000Z 2025-06-04T15:11:31.000Z second"
        ],
        [
          "calls from 3:10:05 pm on June 4 2025 to 3:11:30 pm that day",
          span("2025-06-04 15:10:05", "2025-06-04 15:11:31", "second")
        ],
        [
          "calls starting at 9am yesterday and ending at 5pm that day",
          span(`${yesterday} 09:00`, `${yesterday} 17:00`, "minute")
        ]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("Nth weekday forms read as that weekday of the month", () => {
  const day = (date: string): string =>
    span(date, moment.tz(date, ZONE).add(1, "day").format("YYYY-MM-DD"), "day");

  it("reads an ordinal and a weekday right before a month", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls 3rd thu mar 2025", day("2025-03-20")],
        ["calls 3rd thursday march 2025", day("2025-03-20")],
        ["calls the 1st Mon Sep 2025", day("2025-09-01")],
        ["calls on the second Friday June 2024", day("2024-06-14")]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads the one before the last as the second to last", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls the last but one Monday in October 2025", day("2025-10-20")],
        ["calls the second to last Monday in October 2025", day("2025-10-20")],
        ["calls the second-to-last Monday of October 2025", day("2025-10-20")],
        ["calls the penultimate Monday in October 2025", day("2025-10-20")],
        ["calls the next to last Friday in September 2025", day("2025-09-19")],
        ["calls the last Monday but one in October 2025", day("2025-10-20")],
        ["calls the second to last day of October 2025", day("2025-10-30")],
        ["calls the penultimate day of March 2024", day("2024-03-30")]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads a month then its nth weekday", () => {
    for (const at of CLOCKS) {
      const lastYear = moment.tz(at.clock, ZONE).year() - 1;
      const march = moment.tz({ year: lastYear, month: 2, day: 1 }, ZONE);
      const want = day(
        march.add(((2 - march.day() + 7) % 7) + 14, "days").format("YYYY-MM-DD")
      );
      const cases: readonly (readonly [string, string])[] = [
        [
          "calls in June 2024, on the Friday before the last Sunday",
          day("2024-06-28")
        ],
        ["calls March last year, the third Tuesday", want],
        ["calls in March last year on the third Tuesday", want],
        ["calls in May 2025, the first Monday", day("2025-05-05")]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("A named period is asked about by name, never dropped or read as an event", () => {
  it("asks which dates a named period means", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls on payday", "ask named-period"],
        ["any calls around payday?", "ask named-period"],
        ["calls the day before payday", "ask named-period"],
        ["calls on payday last month", "ask named-period"],
        ["calls since payday", "ask named-period"],
        ["texts during the Michaelmas term", "ask named-period"],
        ["calls in Trinity term", "ask named-period"],
        ["calls during Hilary term", "ask named-period"],
        ["calls during the summer term", "ask named-period"],
        ["texts during the school term", "ask named-period"],
        ["calls during the school holidays last year", "ask named-period"],
        ["calls the day before Christmas", "ask named-period"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads another name of a religious night as that night", () => {
    for (const at of CLOCKS)
      for (const text of [
        "calls on Lailat al-Miraj",
        "calls on Laylat al-Mi'raj",
        "texts on Shab-e-Miraj"
      ]) {
        expect(shown(text, at)).not.toBe("none");
        expect(shown(text, at)).toBe(shown("calls on Isra and Miraj", at));
      }
  });

  it("a thing named after a period, or an exclusion, stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["texts about a payday loan", "none"],
      ["the payday lender called him", "none"],
      ["texts about payday loans", "none"],
      ["calls except on payday last month", "ask exclusion"],
      ["calls compared with the day before", "none"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A folk time of day is asked about, never dropped", () => {
  it("asks which hours, with or without a day", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls at first light", "ask part-of-day"],
        ["calls at first light yesterday", "ask part-of-day"],
        ["calls at knocking-off time", "ask part-of-day"],
        ["calls at knocking off time on Friday", "ask part-of-day"],
        ["calls at clocking-off time", "ask part-of-day"],
        ["calls at teatime", "ask part-of-day"],
        ["calls around supper", "ask part-of-day"],
        ["calls at home time", "ask part-of-day"],
        ["calls around chucking-out time", "ask part-of-day"],
        ["calls before closing time yesterday", "ask part-of-day"],
        ["calls at cockcrow", "ask part-of-day"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("a time zone or a closing time with its clock stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["calls in his home time zone", "none"],
      ["the shop's closing time is 9pm", "ask unread"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A vague time is asked about, never dropped", () => {
  it("asks which period a hedge, a comparison or a usual time means", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls recently-ish", "ask vague-period"],
        ["anything recentish from Omar?", "ask vague-period"],
        ["calls a little further back than that", "ask vague-period"],
        ["texts from a bit earlier than that", "ask vague-period"],
        ["calls later than that", "ask vague-period"],
        ["calls around the start of 2024, maybe late 2023", "ask vague-period"],
        ["calls at the usual time", "ask vague-period"],
        ["did Omar ring at the usual time?", "ask vague-period"],
        ["calls at the usual time yesterday", "ask vague-period"],
        ["calls during his usual hours", "ask vague-period"],
        ["calls at the same time as usual", "ask vague-period"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("a statistic, a length or a recent thing stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["what is his usual time of day", "none"],
      ["his usual hours for calls", "none"],
      ["calls longer than that", "none"],
      ["more calls than that", "none"],
      ["his recent calls", "none"],
      ["anything recent?", "none"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A time word with an event asks which date when no date is said", () => {
  it("asks about what a named person did, a stay elsewhere, a game moment or that week", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls since Lina went offline", "ask event-relative"],
        ["texts since Omar got back", "ask event-relative"],
        ["Since Lina went offline, who called?", "ask event-relative"],
        [
          "calls before Omar was arrested and texts after",
          "ask event-relative"
        ],
        [
          "calls while the spare handset was at the repair shop",
          "ask event-relative"
        ],
        ["calls while he was in Dubai", "ask event-relative"],
        ["calls while Lina was abroad", "ask event-relative"],
        ["texts at the final whistle", "ask event-relative"],
        ["calls during the replay", "ask event-relative"],
        ["texts that same week", "ask event-relative"],
        ["calls that week", "ask event-relative"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("names the whole event in the question", () => {
    const reading = read(
      "calls while the spare handset was at the repair shop"
    );
    expect(reading?.kind === "question" && reading.words).toBe(
      "while the spare handset was at the repair shop"
    );
  });

  it("a date beside the event, the records themselves or a day word stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["at halftime on 6 May 2026", shown("on 6 May 2026")],
      ["calls on 3 May and texts that same day", shown("on 3 May")],
      ["calls since Friday was over", shown("calls since Friday")],
      ["Which mast served it while it was online?", "none"],
      ["texts sent while calls were in progress", "none"],
      ["the halftime score", "none"],
      ["calls from full-time staff", "none"],
      ["A year glued to a month is that month", "ask unread"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A time that does not exist is asked about, and a military hour is read", () => {
  it("asks about an hour past the end of the day in any style", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls at twenty five hundred hours", "ask invalid-date"],
        ["calls at twenty-five hundred hours yesterday", "ask invalid-date"],
        ["calls at 2500 hours", "ask invalid-date"],
        ["calls at 25:17", "ask invalid-date"],
        ["25:17", "ask invalid-date"],
        ["calls at 24:30", "ask invalid-date"],
        ["logs from 2026-12-06 24:30 cant retrieve", "ask invalid-date"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("reads a four-digit hour with hours or a day word", () => {
    const yesterday = dayOf(MONDAY, -1);
    const cases: readonly (readonly [string, string])[] = [
      ["calls at 1300 hours yesterday", minuteSpan(`${yesterday} 13:00`)],
      ["calls yesterday 1300 hrs", minuteSpan(`${yesterday} 13:00`)],
      ["calls at 0930 yesterday", minuteSpan(`${yesterday} 09:30`)],
      ["Calls at 1400 hrs on 9 June", minuteSpan("2026-06-09 14:00")]
    ];
    expect(misread(cases)).toEqual([]);
  });

  it("a length, midnight or another number stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["a 25:17 call", "none"],
      ["calls lasting 25:17", "ask clock-day"],
      ["calls at twenty five", "ask clock-day"],
      ["a total of 1500 hrs", "ask unread"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("Hours that recur name the days and the hours", () => {
  it("asks about recurring hours as separate periods, naming them whole", () => {
    for (const at of CLOCKS)
      for (const [text, words] of [
        ["calls weekdays 0900-1700", "weekdays 0900-1700"],
        ["calls every weekday 9 to 5", "every weekday 9 to 5"],
        ["calls Mondays 9-11", "Mondays 9-11"],
        ["calls weekends 10:00-12:00", "weekends 10:00-12:00"],
        ["calls 0900-1700 on weekdays", "0900-1700 on weekdays"],
        ["texts daily 0800-1000", "daily 0800-1000"],
        ["calls each weekday from 9am to 5pm", "each weekday from 9am to 5pm"],
        ["calls every weekday", "every weekday"]
      ] as const) {
        const reading = read(text, at);
        expect([
          reading?.kind === "question" && reading.reason,
          reading?.kind === "question" && reading.words
        ]).toEqual(["several-dates", words]);
      }
  });

  it("a single day with hours stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["calls on Mondays", "ask several-dates"],
      [
        "0900 to 1700 last Monday",
        span("2026-11-30 09:00", "2026-11-30 17:00", "minute")
      ]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A range whose end is left open asks until when", () => {
  it("asks until when about a start with no end", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls 10pm to ?? last fri", "ask until-when"],
        ["calls from 10pm to ? last Friday", "ask until-when"],
        ["calls from the fifth to, well", "ask until-when"],
        ["calls from 3 May until ???", "ask until-when"],
        ["calls from Monday till TBC", "ask until-when"],
        ["calls from 9am to ...", "ask until-when"],
        ["calls from Monday to whenever", "ask until-when"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("an end said after a pause, a bare number or a question stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["calls from Monday to, um, next Friday", "ask several-dates"],
      ["texts 2-?", "none"],
      ["he was the first to, well, call her", "none"],
      [
        "Which number did he forward calls from 3 May to?",
        span("2026-05-03", "2026-05-04", "day")
      ],
      [
        "Where was he from 9 pm yesterday through whenever she picked up",
        "ask event-relative"
      ]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("Two numbers joined by a dash name the real doubt", () => {
  const labels = (text: string): string[] => {
    const reading = read(text, MONDAY);
    return reading?.kind === "question"
      ? [reading.reason, ...reading.options.map((option) => option.label)]
      : [shown(text, MONDAY)];
  };

  it("after on they are a day and a month", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["texts on 9-8", "ask numeric-order"],
        ["calls on 8-9", "ask numeric-order"],
        ["texts on 12-05", "ask numeric-order"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
    expect(labels("texts on 9-8")).toEqual([
      "numeric-order",
      "9 August 2026",
      "8 September 2026"
    ]);
    const cases: readonly (readonly [string, string])[] = [
      ["calls on 25-8", span("2026-08-25", "2026-08-26", "day")],
      ["calls on 9-10 May", span("2026-05-09", "2026-05-11", "day")]
    ];
    expect(misread(cases)).toEqual([]);
  });

  it("alone they can be hours or a date, and both are offered", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls 8-9", "ask time-or-date"],
        ["texts 11-12", "ask time-or-date"],
        ["calls 9-5", "ask time-or-date"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
    expect(labels("calls 8-9")).toEqual([
      "time-or-date",
      "08:00 to 09:00 on 7 December 2026",
      "20:00 to 21:00 on 7 December 2026",
      "8 September 2026",
      "9 August 2026"
    ]);
  });

  it("beside a day word they are hours, and after a count word they are not asked as hours or a date", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls 8-9 yesterday", "ask bare-hour"],
        ["calls yesterday 8-9", "ask bare-hour"],
        ["any bookings 2moro 8-10??", "ask bare-hour"],
        ["pages 8-9", "ask unread"],
        ["the score was 8-9", "ask unread"],
        ["he made 8-9 calls", "none"],
        ["on 2-3 phones", "none"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
  it("a full stop after them ends them as a space does", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["Show me texts on 12-05.", "ask numeric-order"],
        ["Show me calls 8-9.", "ask time-or-date"],
        ["calls on Tuesday 9-11.", "ask bare-hour"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });
});

describe("Before a whole year or month asks from when, as until does", () => {
  it("asks from when about an end with no start", () => {
    for (const at of CLOCKS) {
      const cases: readonly (readonly [string, string])[] = [
        ["calls before 2023", "ask from-when"],
        ["texts prior to 2023", "ask from-when"],
        ["calls before May 2023", "ask from-when"],
        ["calls before last year", "ask from-when"],
        ["calls before the start of 2023", "ask from-when"]
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("ends at the start of the period inside a range in view", () => {
    const wide = {
      clock: MONDAY.clock,
      inView: {
        start: "2019-12-31T23:00:00.000Z",
        end: "2026-12-07T22:59:59.999Z"
      }
    };
    const cases: readonly (readonly [string, string])[] = [
      ["calls before 2023", span("2020-01-01", "2023-01-01", "day")],
      ["calls before May 2023", span("2020-01-01", "2023-05-01", "day")]
    ];
    expect(misread(cases, wide)).toEqual([]);
  });

  it("a period counted back from a year stays as it was", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["calls the year before 2023", span("2022-01-01", "2023-01-01", "year")],
      ["the month before May 2023", span("2023-04-01", "2023-05-01", "month")]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("Days joined by & are a list, as with and", () => {
  it("offers each day with the month they share, in short spellings too", () => {
    expect(
      offered("texts 1st & 3rd this mth", MONDAY, "several-dates")
    ).toEqual([
      span("2026-12-01", "2026-12-02", "day"),
      span("2026-12-03", "2026-12-04", "day")
    ]);
    expect(
      offered("calls 4th and 6th last mth", MONDAY, "several-dates")
    ).toEqual([
      span("2026-11-04", "2026-11-05", "day"),
      span("2026-11-06", "2026-11-07", "day")
    ]);
    expect(
      offered("calls 4th, and 6th last month", THURSDAY, "several-dates")
    ).toEqual([
      span("2026-09-04", "2026-09-05", "day"),
      span("2026-09-06", "2026-09-07", "day")
    ]);
    expect(offered("calls Q1, and Q3 2025", MONDAY, "several-dates")).toEqual([
      span("2025-01-01", "2025-04-01", "month"),
      span("2025-07-01", "2025-10-01", "month")
    ]);
  });

  it("names each day in the question", () => {
    const reading = read("texts 1st & 3rd this mth");
    expect(
      reading?.kind === "question"
        ? reading.options.map((option) => option.label)
        : []
    ).toEqual(["1 December 2026", "3 December 2026"]);
  });

  it("beside another period offers each day and that period, but beside a whole year the year alone", () => {
    const month = [
      span("2026-05-04", "2026-05-05", "day"),
      span("2026-05-10", "2026-05-11", "day"),
      span("2026-12-01", "2027-01-01", "day")
    ];
    expect(
      offered("calls 4 May & 10 May this month", MONDAY, "several-dates")
    ).toEqual(month);
    expect(
      offered("calls 4 May and 10 May this month", MONDAY, "several-dates")
    ).toEqual(month);
    expect(
      offered("calls 4 & 10 May in 2025", MONDAY, "several-dates")
    ).toEqual([span("2025-01-01", "2026-01-01", "day")]);
  });

  it("two touching days stay one range", () => {
    for (const at of CLOCKS)
      expect(
        misread(
          [
            ["calls on 4 & 5 May", span("2026-05-04", "2026-05-06", "day")],
            ["texts on 4 and 5 May", span("2026-05-04", "2026-05-06", "day")]
          ],
          at
        )
      ).toEqual([]);
  });
});

describe("A four-digit hour with hours before a day is that clock", () => {
  it("reads it with no word before it", () => {
    const yesterday = dayOf(MONDAY, -1);
    const cases: readonly (readonly [string, string])[] = [
      ["1300 hours yesterday", minuteSpan(`${yesterday} 13:00`)],
      ["calls 1300hrs yesterday", minuteSpan(`${yesterday} 13:00`)],
      [
        "texts 1430 hrs on Friday",
        minuteSpan(`${lastWeekday(MONDAY, 5)} 14:30`)
      ],
      ["Calls 1400 hrs on 9 June", minuteSpan("2026-06-09 14:00")]
    ];
    expect(misread(cases)).toEqual([]);
  });

  it("a length word before it keeps it a length, and an hour past 23 still asks", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["he logged 1300 hours yesterday", "ask unread"],
      ["a total of 1500 hrs yesterday", "ask unread"],
      ["calls 2500 hours yesterday", "ask invalid-date"]
    ];
    expect(misread(cases)).toEqual([]);
  });
});

describe("A range opened by a start verb reads as from the start to the end", () => {
  const openers = [
    "begin on",
    "begin",
    "started",
    "starting on",
    "commence on",
    "began"
  ];
  const closers = [
    ["and run to", "to"],
    ["and keep going until", "until"],
    ["and go through", "through"],
    ["and continue up to", "up to"],
    ["and carry on right through", "through"],
    ["and then run to", "to"],
    ["and end on", "to"],
    ["and stop at", "to"]
  ] as const;
  const ends = [
    ["last Monday", "Thursday"],
    ["2 May", "9 May"],
    ["9am yesterday", "5pm"],
    ["March 2025", "May"],
    ["1 March", "the 9th"],
    ["Monday", "Thursday"],
    ["yesterday", "today"]
  ] as const;
  const subjects = ["texts", "calls", "Omar's location"];

  for (const at of CLOCKS)
    it(`whatever the verb, its tense or the words that carry it on, at ${at.clock.toISOString()}`, () => {
      const differ = closers.flatMap(([closer, joiner], turn) =>
        ends.flatMap(([start, end], step) => {
          const opener = openers[(turn + step) % openers.length];
          const subject = subjects[(turn + step) % subjects.length];
          const said = `${subject} ${opener} ${start} ${closer} ${end}`;
          const plain = `${subject} from ${start} ${joiner} ${end}`;
          return shown(said, at) === shown(plain, at)
            ? []
            : [`${said}: ${shown(said, at)}, ${plain}: ${shown(plain, at)}`];
        })
      );
      expect(differ).toEqual([]);
    });

  it("reads the dates the from form reads", () => {
    expect(
      misread([
        [
          "texts begin last Monday and run to Thursday",
          span("2026-11-30", "2026-12-04", "day")
        ],
        [
          "texts begin on 30 November and run to Friday",
          span("2026-11-30", "2026-12-05", "day")
        ],
        [
          "calls start at 9am yesterday and run until 5pm",
          span("2026-12-06 09:00", "2026-12-06 17:00", "minute")
        ],
        [
          "texts start in March 2025 and run through May",
          span("2025-03-01", "2025-06-01", "month")
        ]
      ])
    ).toEqual([]);
  });

  it("a message to a person after a verb that goes on stays a message", () => {
    expect(
      misread([
        ["the texts from Omar go to May", "none"],
        ["texts start going to May", "none"],
        ["texts from Omar and run to May", "none"]
      ])
    ).toEqual([]);
  });
});

describe("An end that names only a day or a month is the first one from the start", () => {
  it("however the two ends are joined", () => {
    const starts = [
      ["1 March 2025", "2025-03-01"],
      ["25 March 2025", "2025-03-25"],
      ["3 November 2025", "2025-11-03"],
      ["2 June 2026", "2026-06-02"]
    ] as const;
    const forms = [
      (start: string, day: string) => `texts from ${start} to the ${day}`,
      (start: string, day: string) =>
        `texts from ${start} through to the ${day}`,
      (start: string, day: string) =>
        `texts from ${start} right up to the ${day}`,
      (start: string, day: string) =>
        `texts from ${start} and running to the ${day}`,
      (start: string, day: string) =>
        `texts starting on ${start} to the ${day}`,
      (start: string, day: string) => `texts starting ${start} until the ${day}`
    ];
    const months = [
      ["March 2025", "May", "2025-03-01", "2025-06-01"],
      ["November 2025", "February", "2025-11-01", "2026-03-01"],
      ["June 2024", "June", "2024-06-01", "2024-07-01"]
    ] as const;
    const monthForms = [
      (start: string, end: string) => `texts from ${start} through ${end}`,
      (start: string, end: string) => `texts starting ${start} through ${end}`,
      (start: string, end: string) =>
        `texts starting in ${start} and running through ${end}`,
      (start: string, end: string) => `texts beginning ${start} to ${end}`
    ];
    for (const at of CLOCKS) {
      const cases = [
        ...starts.flatMap(([start, first]) =>
          [3, 9, 28].flatMap((day) => {
            const end = moment.utc(first).date(1);
            if (day < moment.utc(first).date()) end.add(1, "month");
            end.date(day + 1);
            return forms.map(
              (form) =>
                [
                  form(start, `${day}${day === 3 ? "rd" : "th"}`),
                  span(first, end.format("YYYY-MM-DD"), "day")
                ] as const
            );
          })
        ),
        ...months.flatMap(([start, end, first, after]) =>
          monthForms.map(
            (form) => [form(start, end), span(first, after, "month")] as const
          )
        )
      ];
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("unless that is after today", () => {
    const ahead = [
      "texts from 5 December to the 3rd",
      "texts starting on 5 December to the 3rd",
      "texts from November 2026 to February",
      "texts from October to the end of January"
    ].filter((text) => {
      const reading = read(text);
      return (
        reading?.kind === "period" &&
        Date.parse(reading.end) > Date.parse(MONDAY.inView.end) + 1
      );
    });
    expect(ahead).toEqual([]);
  });

  it("with a clock on each end", () => {
    expect(
      misread([
        [
          "texts from 1 March at 9am to the 9th at 5pm",
          span("2026-03-01 09:00", "2026-03-09 17:00", "minute")
        ]
      ])
    ).toEqual([]);
  });
});
