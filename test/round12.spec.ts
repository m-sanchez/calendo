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
      ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD HH:mm", "YYYY-MM-DD"],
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

const LETTERINGS: readonly ((text: string) => string)[] = [
  (text) => text,
  (text) => text.toLowerCase(),
  (text) => text.toUpperCase()
];

describe("A text in capitals reads as it does in small letters", () => {
  const frames: readonly ((said: string) => string)[] = [
    (said) => `show bruno device activity ${said}`,
    (said) => `pull the orders ${said} please`,
    (said) => `${said}: which towers did his phone use?`,
    (said) => `how many failed transactions ${said}?`
  ];
  const written: readonly (readonly [string, string])[] = [
    ["January through June 2025", span("2025-01-01", "2025-07-01", "month")],
    ["from February to April 2026", span("2026-02-01", "2026-05-01", "month")],
    ["March thru May 2026", span("2026-03-01", "2026-06-01", "month")],
    [
      "from October until December 2025",
      span("2025-10-01", "2026-01-01", "month")
    ],
    ["between June and August 2024", span("2024-06-01", "2024-09-01", "month")],
    [
      "the Tuesday immediately following Christmas Day 2026",
      span("2026-12-29", "2026-12-30", "day")
    ],
    [
      "the Sunday immediately preceding 1 March 2026",
      span("2026-02-22", "2026-02-23", "day")
    ],
    [
      "the first Tuesday following the first Monday of January 2027",
      span("2027-01-05", "2027-01-06", "day")
    ],
    [
      "at 10 am Dubai time on 4 May 2026",
      span("2026-05-04 08:00", "2026-05-04 08:01", "minute")
    ],
    [
      "from noon to midnight on 2 May 2026",
      span("2026-05-02 12:00", "2026-05-03", "minute")
    ]
  ];
  const counted: readonly (readonly [string, string])[] = [
    [
      "from Monday through Wednesday last week",
      span("2026-11-30", "2026-12-03", "day")
    ],
    [
      "the Monday immediately before last Friday",
      span("2026-11-30", "2026-12-01", "day")
    ],
    [
      "at 3 pm yesterday Sydney time",
      span("2026-12-06 05:00", "2026-12-06 05:01", "minute")
    ],
    [
      "at 6:40 pm last Wednesday, Tokyo time",
      span("2026-12-02 10:40", "2026-12-02 10:41", "minute")
    ],
    [
      "from twenty five past eleven until five to noon this morning",
      span("2026-12-07 11:25", "2026-12-07 11:55", "minute")
    ],
    [
      "June to August inclusive, the year before last",
      span("2024-06-01", "2024-09-01", "month")
    ]
  ];
  const lettered = (
    forms: readonly (readonly [string, string])[]
  ): [string, string][] =>
    forms.flatMap(([said, want], index) =>
      LETTERINGS.map(
        (letter, at) =>
          [letter(frames[(index + at) % frames.length](said)), want] as [
            string,
            string
          ]
      )
    );

  it("as written, in small letters and in capitals", () => {
    for (const at of CLOCKS) expect(misread(lettered(written), at)).toEqual([]);
    expect(misread(lettered(counted))).toEqual([]);
    expect(
      misread([
        [
          "SHOW BRUNO DEVICE ACTIVITY JANUARY THROUGH JUNE 2025",
          span("2025-01-01", "2025-07-01", "month")
        ]
      ])
    ).toEqual([]);
  });

  it("a contrast, a verb that goes on and a label read the same in capitals", () => {
    const cases: [string, string][] = [
      ["last week, not this week", span("2026-11-30", "2026-12-07", "week")],
      ["yesterday, not today", span("2026-12-06", "2026-12-07", "day")],
      [
        "she was using two SIMs from last Wednesday",
        span("2026-12-02", "2026-12-08", "day")
      ],
      [
        "he kept the phone from last Monday",
        span("2026-11-30", "2026-12-08", "day")
      ],
      ["the account number 2025-12-31", "none"],
      ["invoice ref 2026-05-03, who paid it?", "none"]
    ];
    expect(
      misread(
        cases.flatMap(([said, want]) =>
          LETTERINGS.map((letter) => [letter(said), want] as [string, string])
        )
      )
    ).toEqual([]);
  });

  it("a weekday or month before a word no date rule uses may still be a name", () => {
    const names = [
      "SMS FROM SUNDAY BRIGHTWELL",
      "TEXTS TO FRIDAY FERNHILL",
      "WHO PUT SUNDAY UNDER FAVOURITES?",
      "CALL APRIL ABOUT THE CAR"
    ];
    expect(misread(names.map((text) => [text, "none"] as const))).toEqual([]);
  });
});

describe("Minutes past or to midnight or noon are that minute", () => {
  const minutes: readonly (readonly [string, number])[] = [
    ["five past", 5],
    ["ten past", 10],
    ["a quarter past", 15],
    ["quarter past", 15],
    ["twenty past", 20],
    ["twenty-five past", 25],
    ["twenty five past", 25],
    ["half past", 30],
    ["five after", 5],
    ["ten minutes past", 10],
    ["5 past", 5],
    ["25 past", 25]
  ];
  const days: readonly (readonly [string, (at: At) => string])[] = [
    ["this morning", (at) => dayOf(at, 0)],
    ["today", (at) => dayOf(at, 0)],
    ["yesterday", (at) => dayOf(at, -1)],
    ["on 3 May 2026", () => "2026-05-03"],
    ["last Friday", (at) => lastWeekday(at, 5)],
    ["at the start of today", (at) => dayOf(at, 0)],
    ["at the beginning of Sunday", (at) => lastWeekday(at, 0)]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `Can you look for a call at ${said}`,
    (said) => `the message from ${said}, who sent it?`,
    (said) => `who rang at ${said}?`,
    (said) => `pls list logins at ${said}`
  ];
  const hour = (clock: number, minute: number): string =>
    `${String(clock).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  it.each<[string, number]>([
    ["midnight", 0],
    ["noon", 12]
  ])("past %s", (name, clock) => {
    for (const at of CLOCKS) {
      let index = 0;
      const cases = minutes.flatMap(([said, minute]) =>
        days
          .filter(
            ([day]) =>
              name === "midnight" || !/\b(?:start|beginning)\b/.test(day)
          )
          .map(
            ([day, date]) =>
              [
                frames[index++ % frames.length](`${said} ${name} ${day}`),
                minuteSpan(`${date(at)} ${hour(clock, minute)}`)
              ] as const
          )
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("midnight at the end of a day is the start of the next", () => {
    for (const at of CLOCKS) {
      const friday = lastWeekday(at, 5);
      const saturday = moment
        .tz(friday, ZONE)
        .add(1, "day")
        .format("YYYY-MM-DD");
      const cases = [
        [
          "calls at five past midnight at the end of Friday",
          minuteSpan(`${saturday} 00:05`)
        ],
        [
          "who rang at a quarter to midnight at the end of Friday?",
          minuteSpan(`${friday} 23:45`)
        ],
        [
          "texts between ten past midnight and twenty past midnight at the start of today",
          span(`${dayOf(at, 0)} 00:10`, `${dayOf(at, 0)} 00:20`, "minute")
        ],
        [
          "transactions from five minutes past midnight until half past midnight at the beginning of Sunday",
          span(
            `${lastWeekday(at, 0)} 00:05`,
            `${lastWeekday(at, 0)} 00:30`,
            "minute"
          )
        ]
      ] as const;
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("minutes to midnight this morning or at the start of a day are asked about", () => {
    const asked = [
      "calls at quarter to midnight this morning",
      "who rang at ten to midnight at the start of Saturday?"
    ];
    expect(asked.map((text) => [text, read(text)?.kind ?? "none"])).toEqual(
      asked.map((text) => [text, "question"])
    );
  });
});

describe("A never-rule never hides a word of a date", () => {
  /** Sentences that read a period without the word given, with what they read. */
  const dropped = (
    cases: readonly (readonly [string, string])[],
    at: At = MONDAY
  ): string[] =>
    cases.flatMap(([text, word]) => {
      const reading = read(text, at);
      if (reading?.kind === "question") return [];
      if (
        reading?.kind === "period" &&
        reading.text.toLowerCase().includes(word.toLowerCase())
      )
        return [];
      return [`${text}: read ${shown(text, at)} without "${word}"`];
    });
  const asked = (texts: readonly string[], at: At = MONDAY): string[] =>
    texts
      .filter((text) => read(text, at)?.kind !== "question")
      .map((text) => `${text}: read ${shown(text, at)}`);

  it("a weekday joined to a date is a time word, not a first name", () => {
    const dates = [
      "H1 2026",
      "last month",
      "in May 2026",
      "on 3 May",
      "LAST WK",
      "last 5 days",
      "Q3 2025",
      "yesterday"
    ];
    const joins = ["and", "+", "&", "plus"].map((word) => ` ${word} `);
    const weekdays = ["Thursday", "Friday", "Monday"];
    const after = [
      "Karim called who?",
      "TOTAL BY DEVICE PLEASE",
      "Lena rang twice",
      "SALES TOTAL??",
      "Otso's texts"
    ];
    let index = 0;
    const cases = dates.flatMap((date) =>
      joins.map((join) => {
        const weekday = weekdays[index % weekdays.length];
        const text = `${date}${join}${weekday} ${after[index++ % after.length]}`;
        return [text, weekday] as const;
      })
    );
    for (const at of CLOCKS) expect(dropped(cases, at)).toEqual([]);
  });

  it("a weekday right before a named day or a word in capitals is a time word", () => {
    const cases = [
      [
        "Check sales for and Friday Christmas Eve through Boxing Day 2026",
        "Friday"
      ],
      ["texts during + Thursday Hanukkah 2025", "Thursday"],
      ["calls during and Friday Ramadan 2025", "Friday"],
      [
        "Show warehouse closures on the French and Friday Victory in Europe Day holiday in 2026",
        "Friday"
      ],
      ["show my schedule for + Thursday ISO week 53 of 2026", "Thursday"],
      ["NEW CONTACTS + Thursday OVER THE YEAR ENDING TODAY?", "Thursday"],
      ["WHERE WAS HIS TABLET EXACTLY and Friday NINE HRS AGO?", "Friday"]
    ] as const;
    expect(dropped(cases)).toEqual([]);
  });

  it("a unit counted by a before earlier or later is a length", () => {
    const dates = ["LAST WK", "last14days", "september 2026", "last week"];
    const middles = ["at all a year earlier", "most a year earlier"];
    const nouns = ["SALES TOTAL??", "ticket vol by team", "sales"];
    const texts = dates.flatMap((date, index) =>
      middles.map(
        (middle, at) =>
          `${date} ${middle} ${nouns[(index + at) % nouns.length]}`
      )
    );
    expect(asked(texts)).toEqual([]);
  });

  it("first thing first is the saying only when no noun follows it", () => {
    expect(
      asked([
        "fri 1may 2026 first thing first voicemail from who?",
        "yesterday first thing first call, who was it?",
        "first thing first quarter"
      ])
    ).toEqual([]);
  });

  it("a named day before a city and time is read in that zone or asked about", () => {
    const days = [
      "Christmas Eve 2025",
      "Black Friday 2026",
      "Easter Monday 2024",
      "Halloween 2025"
    ];
    const cities = ["Tokyo", "New York", "Dubai"];
    const texts = days.map(
      (day, index) =>
        `Find the delivery confirmations from ${day} ${cities[index % cities.length]} time.`
    );
    expect(
      texts
        .map((text) => [text, read(text)])
        .filter(
          ([, reading]) =>
            typeof reading !== "object" || reading.kind !== "question"
        )
        .map(([text]) => text)
    ).toEqual([]);
  });

  it("a month alone, a written year or a label before a zone or a hedge asks", () => {
    expect(
      asked([
        "calls june UTC",
        "pings jan EST",
        "her calls march or so",
        "calls on 3 May 2026 UTC",
        "texts on 1 June 2025 GMT",
        "logins on May 3, 2026 UTC",
        "calls in Q2 2026 UTC",
        "calls 3 may 2026 imsi 208150123456789 UTC",
        "imei 356938035643809 UTC last 7 days",
        "last week, not this week + Thursday",
        "in January, not February 2005"
      ])
    ).toEqual([]);
  });

  it("names, things, sayings and labels stay as they were", () => {
    const cases = [
      ["sms from Sunday Brightwell", "none"],
      ["texts with Karim and April", "none"],
      ["Karim and Friday Fernhill texted", "none"],
      ["Which number is saved under Christmas Eve Taxi?", "none"],
      ["the Sunday paper last week", span("2026-11-30", "2026-12-07", "week")],
      [
        "a week pass bought last month",
        span("2026-11-01", "2026-12-01", "month")
      ],
      [
        "first things first, calls last week",
        span("2026-11-30", "2026-12-07", "week")
      ],
      [
        "calls 3 may 2026 imsi 208150123456789",
        span("2026-05-03", "2026-05-04", "day")
      ],
      [
        "in January 2026, not February 2026",
        span("2026-01-01", "2026-02-01", "month")
      ],
      [
        "calls at 1430 UTC yesterday",
        span("2026-12-06 15:30", "2026-12-06 15:31", "minute")
      ]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });
});

describe("A bare or uncertain hour offers both readings as exact times", () => {
  /** The options of a question as local start, end and precision. */
  const offered = (text: string, at: At, inView?: At["inView"]): string[] => {
    const reading = readText(text, ZONE, at.clock, inView ?? at.inView);
    if (reading?.kind !== "question" || reading.reason !== "bare-hour")
      return [`not asked: ${shown(text, at)}`];
    return reading.options.map(
      (option) => `${option.start} ${option.end} ${option.precision}`
    );
  };
  const forms: readonly (readonly [string, number, number])[] = [
    ["at 5", 5, 0],
    ["at five", 5, 0],
    ["at 7 o'clock", 7, 0],
    ["at 10", 10, 0],
    ["at 11", 11, 0],
    ["at 12", 12, 0],
    ["at 5.30", 5, 30],
    ["at 11:45", 11, 45],
    ["half past three", 3, 30],
    ["twenty five past eleven", 11, 25]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls ${said}`,
    (said) => `who rang her ${said}?`,
    (said) => `the meeting ${said}, who joined`
  ];
  const both = (day: string, hour: number, minute: number): string[] =>
    [hour % 12, (hour % 12) + 12].map((clock) =>
      minuteSpan(
        `${day} ${String(clock).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
      )
    );

  it("with no day, on today, or on the day in view when it is one day", () => {
    const oneDay = {
      start: "2026-12-02T23:00:00.000Z",
      end: "2026-12-03T22:59:59.999Z"
    };
    for (const at of CLOCKS)
      forms.forEach(([said, hour, minute], index) => {
        const text = frames[index % frames.length](said);
        expect([text, offered(text, at)]).toEqual([
          text,
          both(dayOf(at, 0), hour, minute)
        ]);
        expect([text, offered(text, at, oneDay)]).toEqual([
          text,
          both("2026-12-03", hour, minute)
        ]);
      });
  });

  it("with a day, on that day", () => {
    forms.forEach(([said, hour, minute], index) => {
      const text = frames[index % frames.length](`${said} yesterday`);
      expect([text, offered(text, MONDAY)]).toEqual([
        text,
        both(dayOf(MONDAY, -1), hour, minute)
      ]);
    });
  });

  it("a range whose end hour is not after its start runs on", () => {
    const yesterday = dayOf(MONDAY, -1);
    const today = dayOf(MONDAY, 0);
    expect(offered("calls between 10 and 12 yesterday", MONDAY)).toEqual([
      span(`${yesterday} 10:00`, `${yesterday} 12:00`, "minute"),
      span(`${yesterday} 22:00`, `${today} 00:00`, "minute")
    ]);
    expect(offered("calls between 11 and 1 yesterday", MONDAY)).toEqual([
      span(`${yesterday} 11:00`, `${yesterday} 13:00`, "minute"),
      span(`${yesterday} 23:00`, `${today} 01:00`, "minute")
    ]);
    expect(offered("calls between 9 and 11 yesterday", MONDAY)).toEqual([
      span(`${yesterday} 09:00`, `${yesterday} 11:00`, "minute"),
      span(`${yesterday} 21:00`, `${yesterday} 23:00`, "minute")
    ]);
  });
});

describe("A length named after what lasts it, from or to a day, is exactly that length", () => {
  const lengths: readonly (readonly [
    string,
    number,
    moment.unitOfTime.Base
  ])[] = [
    ["4 week", 4, "week"],
    ["four-week", 4, "week"],
    ["two week", 2, "week"],
    ["3 month", 3, "month"],
    ["10-day", 10, "day"],
    ["12-month", 12, "month"]
  ];
  const things = [
    "course",
    "contract",
    "free trial",
    "trip",
    "notice period",
    "holiday",
    "subscription",
    "sale"
  ];
  const days = ["2 November 2026", "1 August 2025", "15 March 2025"];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `invoices for ${said}`,
    (said) => `she took ${said}, which calls?`,
    (said) => `${said}: list the payments`,
    (said) => `show me everything for ${said} please`
  ];
  const iso = (day: string): string =>
    moment.tz(day, "D MMMM YYYY", true, ZONE).format("YYYY-MM-DD");
  const ends = ["to", "until", "till", "through"];

  it.each(lengths.map((length) => [length[0], length] as const))(
    "%s",
    (_said, [said, count, unit]) => {
      let index = 0;
      const cases: [string, string][] = [];
      for (const [at, thing] of things.entries())
        for (const day of days) {
          const first = iso(day);
          const article = index % 2 ? "the" : "a";
          const end = ends[(at + index) % ends.length];
          cases.push(
            [
              frames[index++ % frames.length](
                `${article} ${said} ${thing} from ${day}`
              ),
              span(
                first,
                moment.tz(first, ZONE).add(count, unit).format("YYYY-MM-DD"),
                "day"
              )
            ],
            [
              frames[index++ % frames.length](
                `${article} ${said} ${thing} ${end} ${day}`
              ),
              span(
                moment
                  .tz(first, ZONE)
                  .add(1, "day")
                  .subtract(count, unit)
                  .format("YYYY-MM-DD"),
                moment.tz(first, ZONE).add(1, "day").format("YYYY-MM-DD"),
                "day"
              )
            ]
          );
        }
      expect(misread(cases)).toEqual([]);
    }
  );

  it("a day counted from now works the same", () => {
    const cases = [
      [
        "a 2 day course from today",
        span(dayOf(MONDAY, 0), dayOf(MONDAY, 2), "day")
      ],
      [
        "the 5 day sale from Friday",
        span(lastWeekday(MONDAY, 5), dayOf(MONDAY, 2), "day")
      ],
      [
        "the 90-day notice period to yesterday",
        span(dayOf(MONDAY, -90), dayOf(MONDAY, 0), "day")
      ]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });

  it("a written range, a length from now and a length with no day read as before", () => {
    const cases = [
      [
        "a 4 week course from 2 November 2026 to 30 November 2026",
        span("2026-11-02", "2026-12-01", "day")
      ],
      [
        "two weeks from today",
        span(dayOf(MONDAY, 14), dayOf(MONDAY, 15), "day")
      ],
      ["a 3 day trip from Paris", "none"],
      ["a 4 week course", "none"],
      ["texts about the 3-month contract", "none"]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });
});

describe("The week, weekend, month, quarter or year containing a day is that whole unit", () => {
  const days: readonly (readonly [string, string])[] = [
    ["16 November 2026", "2026-11-16"],
    ["the last day of September 2026", "2026-09-30"],
    ["the first Monday of 2027", "2027-01-04"],
    ["Easter Sunday 2026", "2026-04-05"],
    ["the final Friday of 2024", "2024-12-27"],
    ["February 29, 2024", "2024-02-29"],
    ["the day before 1 January 2026", "2025-12-31"]
  ];
  const units: readonly (readonly [
    string,
    moment.unitOfTime.StartOf,
    string
  ])[] = [
    ["week", "isoWeek", "week"],
    ["calendar week", "isoWeek", "week"],
    ["month", "month", "month"],
    ["calendar month", "month", "month"],
    ["quarter", "quarter", "month"],
    ["year", "year", "year"]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `Show my expenses for ${said}.`,
    (said) => `which deliveries arrived in ${said}?`,
    (said) => `${said}: list the refunds`,
    (said) => `staff absences during ${said} please`
  ];
  const whole = (
    day: string,
    unit: moment.unitOfTime.StartOf
  ): [string, string] => {
    const first = moment.tz(day, ZONE).startOf(unit);
    const next = first
      .clone()
      .add(
        1,
        unit === "isoWeek"
          ? "week"
          : (unit as moment.unitOfTime.DurationConstructor)
      );
    return [first.format("YYYY-MM-DD"), next.format("YYYY-MM-DD")];
  };

  it.each(units.map((unit) => [unit[0], unit] as const))(
    "the %s",
    (_said, [said, unit, precision]) => {
      const cases = days.map(([day, iso], index) => {
        const verb = index % 3 === 2 ? "that contains" : "containing";
        const [first, next] = whole(iso, unit);
        return [
          frames[index % frames.length](`the ${said} ${verb} ${day}`),
          span(first, next, precision)
        ] as const;
      });
      for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
    }
  );

  it("a weekend of a Saturday or Sunday, a unit after another and a day with no year", () => {
    const cases = [
      [
        "Show me staffing costs for the weekend containing Halloween 2026.",
        span("2026-10-31", "2026-11-02", "day")
      ],
      [
        "the weekend containing New Year's Day 2023",
        span("2022-12-31", "2023-01-02", "day")
      ],
      [
        "Show meeting invitations for the week after the week containing 16 November 2026.",
        span("2026-11-23", "2026-11-30", "week")
      ],
      [
        "expenses for the month after the month containing 17 September 2026",
        span("2026-10-01", "2026-11-01", "month")
      ],
      [
        "the month containing 17 September",
        span("2026-09-01", "2026-10-01", "month")
      ]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });

  it("something that is not one day is asked about, and a search stays a search", () => {
    expect(
      [
        "the month containing last week",
        "the weekend containing 9 December 2026"
      ].map((text) => [text, read(text)?.kind ?? "none"])
    ).toEqual([
      ["the month containing last week", "question"],
      ["the weekend containing 9 December 2026", "question"]
    ]);
    const searches = [
      ["Find orders containing exactly 365 items.", "none"],
      ["Find documents containing the phrase march in formation.", "none"],
      [
        "texts containing see you Friday sent last week",
        span("2026-11-30", "2026-12-07", "week")
      ]
    ] as const;
    expect(misread(searches)).toEqual([]);
  });
});

describe("A numeric date is never taken for a ratio or a label when it has a year", () => {
  const frames: readonly ((said: string) => string)[] = [
    (said) => `errors frm ${said} get all`,
    (said) => `which calls on ${said}?`,
    (said) => `${said}: the failed payments`,
    (said) => `pls pull the orders from ${said}`
  ];

  it("a day and month that are the same number read either way", () => {
    const cases: [string, string][] = [];
    for (const day of [1, 3, 7, 10, 12])
      for (const [year, written] of [
        [2026, "26"],
        [2025, "2025"],
        [2019, "19"]
      ] as const) {
        const iso = `${year}-${String(day).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const said = `${day}/${day}/${written}`;
        cases.push([
          frames[cases.length % frames.length](said),
          span(
            iso,
            moment.tz(iso, ZONE).add(1, "day").format("YYYY-MM-DD"),
            "day"
          )
        ]);
      }
    for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
  });

  it("a date with a two-digit year after a label noun stays a date", () => {
    expect(
      misread([
        [
          "train booking 13/06/27 need details",
          span("2027-06-13", "2027-06-14", "day")
        ],
        [
          "flight 25/12/26 seat changes",
          span("2026-12-25", "2026-12-26", "day")
        ]
      ])
    ).toEqual([]);
    expect(
      ["train booking 01/06/27 need details", "flight 3/4/26 who flew"].map(
        (text) => [text, shown(text)]
      )
    ).toEqual([
      ["train booking 01/06/27 need details", "ask numeric-order"],
      ["flight 3/4/26 who flew", "ask numeric-order"]
    ]);
  });

  it("ratios and labels with no year stay as they were", () => {
    const cases = [
      "the ratio is 50/50",
      "a 7/7 split of the bill",
      "24/7 support line",
      "booking 01/06 confirmed",
      "bus route 12/5",
      "gate 12-05",
      "ticket 3051"
    ].map((text) => [text, "none"] as const);
    expect(misread(cases)).toEqual([]);
  });
});

describe("A year glued to a month inside a code is part of the code", () => {
  it("after letters and a hyphen or an underscore, or glued to letters", () => {
    const codes = [
      "INV-2023feb",
      "SKU-2024mar",
      "ORD_2025nov",
      "INV-2023feb-07",
      "INV-feb2023",
      "PO2023FEB",
      "batch-2026dec3a"
    ];
    const frames: readonly ((code: string) => string)[] = [
      (code) => code,
      (code) => `show ${code}`,
      (code) => `which customer paid ${code}?`,
      (code) => `${code}: refund status`
    ];
    const dated: readonly ((code: string) => string)[] = [
      (code) => `show ${code} last week`,
      (code) => `which customer paid ${code} last week?`
    ];
    const cases = codes.flatMap((code, index) => [
      [frames[index % frames.length](code), "none"] as const,
      [
        dated[index % dated.length](code),
        span("2026-11-30", "2026-12-07", "week")
      ] as const
    ]);
    expect(misread(cases)).toEqual([]);
  });

  it("a year and a month glued with nothing else around them stay that month", () => {
    const cases = [
      ["orders 2023feb", span("2023-02-01", "2023-03-01", "month")],
      ["sales feb-2023", span("2023-02-01", "2023-03-01", "month")],
      ["in 2023-feb", span("2023-02-01", "2023-03-01", "month")],
      ["invoices from 2026dec3", span("2026-12-03", "2026-12-04", "day")],
      ["2026jun1-2026jun7", span("2026-06-01", "2026-06-08", "day")]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });
});

describe("Called with a weekday and about, regarding or to a verb is the day someone phoned", () => {
  const callers = ["a customer", "someone", "the contact", "she", "a user"];
  const afters = [
    "about the refund",
    "regarding the invoice",
    "concerning the delivery",
    "asking for a new card",
    "to cancel the order",
    "to complain"
  ];
  const weekdays: readonly (readonly [string, number])[] = [
    ["Friday", 5],
    ["Tuesday", 2],
    ["Wednesday", 3],
    ["Saturday", 6]
  ];

  it("reads the weekday", () => {
    for (const at of CLOCKS) {
      let index = 0;
      const cases = callers.flatMap((caller) =>
        afters.map((after) => {
          const [day, number] = weekdays[index++ % weekdays.length];
          const text = LETTERINGS[index % LETTERINGS.length](
            `${caller} called ${day} ${after}`
          );
          const date = lastWeekday(at, number);
          return [
            text,
            span(
              date,
              moment.tz(date, ZONE).add(1, "day").format("YYYY-MM-DD"),
              "day"
            )
          ] as const;
        })
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("with nothing of the kind after it, or after a thing, the weekday stays a name", () => {
    const names = [
      "a customer called Friday",
      "A CUSTOMER CALLED FRIDAY",
      "the contact called Friday",
      "is there a contact called Friday?",
      "a customer called Friday Brown",
      "the song called Friday about love",
      "a bot called Monday",
      "someone called Friday",
      "he called Friday to the office"
    ];
    expect(misread(names.map((text) => [text, "none"] as const))).toEqual([]);
  });
});

describe("A contrast or a length window keeps its reading before a number or a person", () => {
  it("a decimal point does not end the part after not", () => {
    const cases = [
      [
        "last week, not this week version 3.12.6",
        span("2026-11-30", "2026-12-07", "week")
      ],
      [
        "yesterday, not today costing €12.24",
        span("2026-12-06", "2026-12-07", "day")
      ],
      [
        "in January 2026, not February 2026 on firmware 3.1.2",
        span("2026-01-01", "2026-02-01", "month")
      ]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });

  it("from a day after a thing that lasts is its start, also before a person", () => {
    const friday = lastWeekday(MONDAY, 5);
    const cases = [
      [
        "the 5 day sale from Friday to his brother",
        span(
          friday,
          moment.tz(friday, ZONE).add(5, "days").format("YYYY-MM-DD"),
          "day"
        )
      ],
      ["messages from June to her sister", "none"]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });
});

describe("The nth or last weekday of a quarter or another period is that day", () => {
  const NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
  ];
  const nths: readonly (readonly [string, number])[] = [
    ["first", 1],
    ["second", 2],
    ["third", 3],
    ["last", -1],
    ["final", -1]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `Show payments recorded on ${said}.`,
    (said) => `which calls came in on ${said}?`,
    (said) => `${said}: the refunds`,
    (said) => `list staff on leave ${said} please`
  ];
  /** The nth such weekday from a start up to an end, or the last one. */
  const dayIn = (
    first: moment.Moment,
    end: moment.Moment,
    weekday: number,
    nth: number
  ): string => {
    const days: string[] = [];
    for (const day = first.clone(); day.isBefore(end); day.add(1, "day"))
      if (day.day() === weekday) days.push(day.format("YYYY-MM-DD"));
    return nth < 0 ? days[days.length - 1] : days[nth - 1];
  };
  const oneDay = (day: string): string =>
    span(day, moment.tz(day, ZONE).add(1, "day").format("YYYY-MM-DD"), "day");
  const quarters: readonly (readonly [string, string])[] = [
    ["Q4 2026", "2026-10-01"],
    ["the first quarter of 2025", "2025-01-01"],
    ["Q2 2024", "2024-04-01"],
    ["the third quarter of 2027", "2027-07-01"]
  ];

  it.each(quarters.map((quarter) => [quarter[0], quarter] as const))(
    "of %s",
    (_said, [said, start]) => {
      const first = moment.tz(start, ZONE);
      const end = first.clone().add(3, "months");
      const cases = nths.flatMap(([nth, count], index) =>
        [index, index + 3].map((turn) => {
          const weekday = turn % 7;
          return [
            frames[turn % frames.length](
              `the ${nth} ${NAMES[weekday]} of ${said}`
            ),
            oneDay(dayIn(first, end, weekday, count))
          ] as const;
        })
      );
      for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
    }
  );

  it("of this quarter, next quarter and last week, counted from the clock", () => {
    for (const at of CLOCKS) {
      const quarter = moment.tz(at.clock, ZONE).startOf("quarter");
      const next = quarter.clone().add(3, "months");
      const week = moment.tz(at.clock, ZONE).startOf("isoWeek");
      const cases = [
        [
          "calls on the first Monday of this quarter",
          oneDay(dayIn(quarter, next, 1, 1))
        ],
        [
          "texts on the last Friday of next quarter",
          oneDay(dayIn(next, next.clone().add(3, "months"), 5, -1))
        ],
        [
          "who called on the last Friday of last week?",
          oneDay(dayIn(week.clone().subtract(1, "week"), week, 5, -1))
        ]
      ] as const;
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("inside the unit containing it, and as before for a month or a year", () => {
    const cases = [
      [
        "Find my travel receipts for the month containing the first Tuesday of Q4 2026.",
        span("2026-10-01", "2026-11-01", "month")
      ],
      [
        "the week containing the last Friday of Q1 2025",
        span("2025-03-24", "2025-03-31", "week")
      ],
      ["the first Monday of May 2026", span("2026-05-04", "2026-05-05", "day")],
      ["the first Monday of 2027", span("2027-01-04", "2027-01-05", "day")],
      [
        "the last Sunday in October 2026",
        span("2026-10-25", "2026-10-26", "day")
      ],
      ["the first Monday of every month", "ask several-dates"]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });
});

describe("A range of hours with o'clock and no day offers both readings", () => {
  /** The options of a question as local start, end and precision. */
  const offered = (text: string, at: At, inView?: At["inView"]): string[] => {
    const reading = readText(text, ZONE, at.clock, inView ?? at.inView);
    if (reading?.kind !== "question" || reading.reason !== "bare-hour")
      return [`not asked: ${shown(text, at)}`];
    return reading.options.map(
      (option) => `${option.start} ${option.end} ${option.precision}`
    );
  };
  const ranges: readonly (readonly [string, number, number])[] = [
    ["from 9 to 11 o'clock", 9, 11],
    ["between 9 and 11 o'clock", 9, 11],
    ["from 9 o'clock to 11 o'clock", 9, 11],
    ["from 2 o'clock to 4", 2, 4],
    ["between one and two o'clock", 1, 2],
    ["from nine to eleven o'clock", 9, 11],
    ["from 10 to 12 o'clock", 10, 12]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls ${said}`,
    (said) => said,
    (said) => `who rang her ${said}?`,
    (said) => `${said}, who joined the meeting`
  ];
  const at = (day: string, hour: number): string =>
    moment.tz(day, ZONE).add(hour, "hours").format("YYYY-MM-DD HH:mm");
  const both = (day: string, from: number, to: number): string[] => {
    const end = to % 12 <= from % 12 ? (to % 12) + 12 : to % 12;
    return [0, 12].map((shift) =>
      span(at(day, (from % 12) + shift), at(day, end + shift), "minute")
    );
  };

  it("with no day, on today or on the day in view when it is one day", () => {
    const oneDay = {
      start: "2026-12-02T23:00:00.000Z",
      end: "2026-12-03T22:59:59.999Z"
    };
    for (const clock of CLOCKS)
      ranges.forEach(([said, from, to], index) => {
        const text = frames[index % frames.length](said);
        expect([text, offered(text, clock)]).toEqual([
          text,
          both(dayOf(clock, 0), from, to)
        ]);
        expect([text, offered(text, clock, oneDay)]).toEqual([
          text,
          both("2026-12-03", from, to)
        ]);
      });
  });

  it("with a day, on that day", () => {
    ranges.forEach(([said, from, to], index) => {
      const text = frames[index % frames.length](`${said} yesterday`);
      expect([text, offered(text, MONDAY)]).toEqual([
        text,
        both(dayOf(MONDAY, -1), from, to)
      ]);
    });
  });

  it("without o'clock or a day, hours may count things and are no date", () => {
    const cases = [
      "calls from 9 to 11",
      "from 9 to 11",
      "pages between 10 and 12",
      "seats from 2 to 4 please"
    ].map((text) => [text, "none"] as const);
    expect(misread(cases)).toEqual([]);
  });
});

describe("A year said with thousand after a day word is a year, not a time", () => {
  const days = [
    "today",
    "yesterday",
    "tomorrow",
    "on Friday",
    "on monday night"
  ];
  const years: readonly (readonly [string, string])[] = [
    ["two thousand and five", "2005"],
    ["two thousand five", "2005"],
    ["two thousand and twenty six", "2026"],
    ["two thousand twenty-four", "2024"]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `calls ${said}`,
    (said) => `what did she send ${said}?`,
    (said) => `${said}: the messages`
  ];

  it("reads as the same words with in and the year in digits", () => {
    for (const at of CLOCKS) {
      const cases = days.flatMap((day, index) =>
        years.map(([spoken, digits], turn) => {
          const frame = frames[(index + turn) % frames.length];
          return [
            frame(`${day} ${spoken}`),
            shown(frame(`${day} in ${digits}`), at)
          ] as const;
        })
      );
      expect(misread(cases, at)).toEqual([]);
      expect(
        cases.filter(([text]) => / minute$/.test(shown(text, at)))
      ).toEqual([]);
    }
  });

  it("a year after a month or alone, and a 24-hour time, stay as they were", () => {
    const friday = lastWeekday(MONDAY, 5);
    const cases = [
      [
        "on 3 May two thousand and five",
        span("2005-05-03", "2005-05-04", "day")
      ],
      ["in two thousand and five", span("2005-01-01", "2006-01-01", "year")],
      ["calls today 1430", minuteSpan(`${dayOf(MONDAY, 0)} 14:30`)],
      ["calls on Friday 1430", minuteSpan(`${friday} 14:30`)],
      [
        "calls today twenty oh five please",
        minuteSpan(`${dayOf(MONDAY, 0)} 20:05`)
      ]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });
});

describe("A text in title case reads as it does in small letters", () => {
  const SMALL = /^(?:a|an|the|and|or|of|in|on|at|to|for|by|from|with)$/;
  const TITLED: readonly ((text: string) => string)[] = [
    (text) =>
      text.replace(
        /(?<![\p{L}\p{N}])\p{L}[\p{L}'’]*/gu,
        (word) => word[0].toUpperCase() + word.slice(1)
      ),
    (text) =>
      text.replace(/(?<![\p{L}\p{N}])\p{L}[\p{L}'’]*/gu, (word, at: number) =>
        at > 0 && SMALL.test(word)
          ? word
          : word[0].toUpperCase() + word.slice(1)
      )
  ];
  const sentences = [
    "calls at five to noon yesterday",
    "texts at a quarter to midnight on friday",
    "check support messages from twenty five past eleven until five to noon this morning",
    "last wk sales total??",
    "calls from the second tuesday of last month through the friday that follows",
    "arond march she changed phones right?",
    "who called at half past noon yesterday",
    "calls from 9 to 11 o'clock",
    "calls at ten to midnight on friday",
    "logins from monday to wednesday last week",
    "the first tuesday of q4 2026",
    "sms at 5 to noon on 3 march"
  ];

  it("with every word or every long word capitalised", () => {
    for (const at of CLOCKS) {
      const cases = sentences.flatMap((text) =>
        TITLED.map((titled) => [titled(text), shown(text, at)] as const)
      );
      expect(misread(cases, at)).toEqual([]);
    }
  });

  it("after minutes, a capitalised noon or midnight is a clock word", () => {
    const yesterday = dayOf(MONDAY, -1);
    const cases = [
      ["calls at five to Noon yesterday", minuteSpan(`${yesterday} 11:55`)],
      ["calls at half past Noon yesterday", minuteSpan(`${yesterday} 12:30`)],
      ["Five To Noon", "ask clock-day"]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });

  it("a word that may be a name reads as in the typed sentence", () => {
    const cases = [
      ["Who Put Sunday Under Favourites?", "none"],
      [
        "Find Invoices From The Supplier Registered As Sunday Trading Limited.",
        "none"
      ],
      ["Which Orders Include The Paint Colour September Mist?", "none"],
      ["Sms From Sunday Brightwell", "none"],
      ["Is 3rd March Avenue In His Saved Places?", "none"],
      [
        "Texts To Noon Yesterday",
        span(dayOf(MONDAY, -1), dayOf(MONDAY, 0), "day")
      ]
    ] as const;
    expect(misread(cases)).toEqual([]);
  });
});
