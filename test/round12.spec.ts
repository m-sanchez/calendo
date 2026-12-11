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
