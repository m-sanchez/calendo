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

const dayOf = (at: At, days: number): string =>
  moment.tz(at.clock, ZONE).add(days, "days").format("YYYY-MM-DD");
const plusDays = (day: string, count: number): string =>
  moment.tz(day, "YYYY-MM-DD", ZONE).add(count, "days").format("YYYY-MM-DD");
const daySpan = (day: string): string => span(day, plusDays(day, 1), "day");
const hoursBack = (at: At, hours: number): string => {
  const minute = moment.tz(at.clock, ZONE).subtract(hours, "hours");
  return `${minute.toISOString()} ${minute.add(1, "minute").toISOString()} minute`;
};

describe("From before a record source is not an anchor", () => {
  const counts: readonly (readonly [string, (at: At) => string])[] = [
    ["4 days ago", (at) => daySpan(dayOf(at, -4))],
    ["2 dys ago", (at) => daySpan(dayOf(at, -2))],
    ["3 weeks ago", (at) => daySpan(dayOf(at, -21))],
    ["a week ago", (at) => daySpan(dayOf(at, -7))],
    ["10 days back", (at) => daySpan(dayOf(at, -10))],
    ["yesterday", (at) => daySpan(dayOf(at, -1))],
    ["2 hours ago", (at) => hoursBack(at, 2)]
  ];
  const sources = [
    "his work SIM",
    "that handset",
    "her phone",
    "the number",
    "his line",
    "this device",
    "her account",
    "the IMEI",
    "his tablet",
    "the laptop",
    "the burner",
    "Lina's work phone",
    "her old sim card"
  ];
  const leads = [
    "texts to Lina",
    "anything",
    "calls",
    "logins",
    "which towers did he hit"
  ];

  it("reads the count whether the source comes before or after it", () => {
    for (const at of CLOCKS)
      counts.forEach(([count, want], index) =>
        sources.forEach((source, turn) => {
          const lead = leads[(index + turn) % leads.length];
          for (const text of [
            `${lead} ${count} from ${source}`,
            `${lead} from ${source} ${count}`
          ])
            expect([text, shown(text, at)]).toEqual([text, want(at)]);
        })
      );
  });

  it("the examples", () => {
    expect(shown("texts to Lina 4 days ago from his work SIM")).toBe(
      daySpan("2026-12-03")
    );
    expect(shown("anything 2 dys ago from that handset")).toBe(
      daySpan("2026-12-05")
    );
  });

  it("keeps the date that follows the source", () => {
    expect(shown("texts from my old phone on 3 May")).toBe(
      daySpan("2026-05-03")
    );
    expect(shown("calls from Omar's phone yesterday")).toBe(
      daySpan("2026-12-06")
    );
    expect(shown("texts from the start of the week")).toBe(
      daySpan("2026-12-07")
    );
  });
});

describe("Hours or minutes back from a clock time or now are a window ending there", () => {
  const lengths: readonly (readonly [string, number])[] = [
    ["36h", 36 * 60],
    ["12hrs", 12 * 60],
    ["90 mins", 90],
    ["three hours", 180],
    ["an hour", 60],
    ["45 minutes", 45],
    ["2 hours", 120]
  ];
  const anchors: readonly (readonly [string, (at: At) => moment.Moment])[] = [
    ["now", (at) => moment.tz(at.clock, ZONE)],
    ["8pm yesterday", (at) => moment.tz(`${dayOf(at, -1)} 20:00`, ZONE)],
    ["09:30 today", (at) => moment.tz(`${dayOf(at, 0)} 09:30`, ZONE)],
    ["noon yesterday", (at) => moment.tz(`${dayOf(at, -1)} 12:00`, ZONE)],
    ["yesterday at 18:45", (at) => moment.tz(`${dayOf(at, -1)} 18:45`, ZONE)]
  ];
  const backs = ["back from", "counting back from", "counted back from"];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `${said}, list what she dialled`,
    (said) => `who called him ${said}`,
    (said) => `texts ${said}`
  ];

  it("reads from that length before the anchor to the anchor", () => {
    for (const at of CLOCKS)
      lengths.forEach(([length, minutes], index) =>
        anchors.forEach(([anchor, end], turn) => {
          const text = frames[(index + turn) % frames.length](
            `${length} ${backs[(index + 2 * turn) % backs.length]} ${anchor}`
          );
          const until = end(at);
          const from = until.clone().subtract(minutes, "minutes");
          expect([text, shown(text, at)]).toEqual([
            text,
            `${from.toISOString()} ${until.toISOString()} minute`
          ]);
        })
      );
  });

  it("the examples", () => {
    expect(shown("36h back from now, list what she dialled")).toBe(
      span("2026-12-06 00:00", "2026-12-07 12:00", "minute")
    );
    expect(shown("12hrs back from 8pm yesterday who called him")).toBe(
      span("2026-12-06 08:00", "2026-12-06 20:00", "minute")
    );
  });

  it("without from it stays one minute, and days back from a day stay one day", () => {
    for (const at of CLOCKS) {
      const minute = moment.tz(at.clock, ZONE).subtract(4, "hours");
      expect(shown("4 hrs back", at)).toBe(
        `${minute.toISOString()} ${minute.clone().add(1, "minute").toISOString()} minute`
      );
    }
    expect(shown("a week back from Friday")).toBe(daySpan("2026-11-27"));
    expect(shown("3 days back from 10 May 2026")).toBe(daySpan("2026-05-07"));
  });
});

describe("A correction that is itself vague asks about the new part", () => {
  const olds = [
    "texts from the 3rd of March",
    "calls on Tuesday",
    "texts on 3 May",
    "calls in May",
    "texts at 3pm on Friday",
    "calls last week"
  ];
  const markers = ["no sorry", "no wait", "sorry", "wait", "no, sorry"];
  const vague = [
    "April something",
    "some day later that week",
    "sometime in June",
    "some time the week after",
    "the 5th or so",
    "June something",
    "some point on Thursday",
    "some date in April"
  ];

  it("asks which period the new part means and never reads the old one", () => {
    for (const at of CLOCKS)
      olds.forEach((old, index) =>
        vague.forEach((fix, turn) => {
          const text = `${old}, ${markers[(index + turn) % markers.length]}, ${fix}`;
          const reading = read(text, at);
          expect([
            text,
            reading?.kind === "question" ? reading.reason : shown(text, at),
            reading?.kind === "question" ? reading.words : ""
          ]).toEqual([text, "vague-period", fix]);
        })
      );
  });

  it("a correction that names the new part exactly still reads it", () => {
    expect(
      shown("texts from the 3rd of March, no sorry, the 3rd of April")
    ).toBe(daySpan("2026-04-03"));
    expect(shown("calls in May, sorry, June")).toBe(
      span("2026-06-01", "2026-07-01", "month")
    );
  });
});

describe("Game and show periods, moments and whole matches", () => {
  const leads = [
    "texts",
    "calls",
    "which towers did he hit",
    "anything from Lina"
  ];
  const periods = [
    "in injury time",
    "during stoppage time",
    "in extra time",
    "during the second innings",
    "at the interval of the concert",
    "during the interval",
    "at half time",
    "at halftime",
    "during the intermission",
    "in the 3rd quarter of the basketball game",
    "during the first period of the hockey game",
    "in the first half of the football match",
    "during the final set of the tennis match",
    "during the seventh-inning stretch",
    "during the commercial break",
    "in the penalty shootout"
  ];
  const moments = [
    "at the closing siren",
    "at the final siren",
    "at kick-off",
    "at kickoff",
    "after kick off",
    "at tip-off",
    "before the tipoff",
    "at the face-off",
    "at the opening bell",
    "at the closing bell",
    "at the starting gun",
    "at the starter's gun",
    "at the starting pistol",
    "at the final buzzer",
    "on the buzzer",
    "at the half-time buzzer",
    "at the final whistle",
    "at the whistle",
    "after the last whistle",
    "at the half-time whistle"
  ];
  const matches = [
    "during the return leg",
    "in the replay",
    "during the rematch",
    "in the first leg"
  ];

  it("a period of a game or a show is no date and no question", () => {
    periods.forEach((period, index) => {
      const text = `${leads[index % leads.length]} ${period}`;
      expect([text, shown(text)]).toEqual([text, "none"]);
    });
  });

  it("a moment of a game asks event-relative in every spelling", () => {
    moments.forEach((moment, index) => {
      const text = `${leads[index % leads.length]} ${moment}`;
      expect([text, shown(text)]).toEqual([text, "ask event-relative"]);
    });
  });

  it("a whole match asks which date", () => {
    matches.forEach((match, index) => {
      const text = `${leads[index % leads.length]} ${match}`;
      expect([text, shown(text)]).toEqual([text, "ask event-relative"]);
    });
  });

  it("a date said with them is still read, and calendar parts stay", () => {
    for (const said of ["at half time", "at kick-off", "in injury time"])
      expect(shown(`calls ${said} on Saturday`)).toBe(daySpan("2026-12-05"));
    expect(shown("texts in the 3rd quarter of 2025")).toBe(
      span("2025-07-01", "2025-10-01", "month")
    );
    expect(shown("calls in the first half of 2024")).toBe(
      span("2024-01-01", "2024-07-01", "month")
    );
  });
});

describe("Speed idioms stay no date and no question", () => {
  const idioms = [
    "in a flash",
    "in no time",
    "in no time at all",
    "in next to no time",
    "in a jiffy",
    "in a heartbeat",
    "in two shakes",
    "in the blink of an eye",
    "in a trice",
    "in a split second"
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `send me the texts ${said}`,
    (said) => `I need the calls ${said}`,
    (said) => `pull his logs ${said} please`
  ];

  it("alone they are no date", () => {
    idioms.forEach((idiom, index) => {
      const text = frames[index % frames.length](idiom);
      expect([text, shown(text)]).toEqual([text, "none"]);
    });
    expect(shown("he calls her once in a blue moon")).toBe("none");
  });

  it("a date said with them is read", () => {
    idioms.forEach((idiom) => {
      const text = `I need last week's calls ${idiom}`;
      expect([text, shown(text)]).toEqual([
        text,
        span("2026-11-30", "2026-12-07", "week")
      ]);
    });
    expect(shown("he texts her once in a blue moon, check last month")).toBe(
      span("2026-11-01", "2026-12-01", "month")
    );
  });
});

/** Sentences whose reading is not the one wanted, with what they read as. */
const misread = (
  cases: readonly (readonly [string, string])[],
  at: At = MONDAY
): string[] =>
  cases
    .map(([text, want]) => [text, want, shown(text, at)])
    .filter(([, want, got]) => want !== got)
    .map(([text, want, got]) => `${text}: wanted ${want}, read ${got}`);

describe("The precision of a range whose ends are boundaries", () => {
  const months = ["January", "March", "May", "August", "October"];
  const opens = [
    "from the start of",
    "from the beginning of",
    "start of",
    "the start of"
  ];
  const joins = [
    "until the end of",
    "to the end of",
    "through the end of",
    "to end of"
  ];

  it("both ends at month boundaries give month", () => {
    const cases: [string, string][] = [];
    months.forEach((first, index) =>
      months.slice(index).forEach((last, turn) => {
        const year = 2020 + ((index + turn) % 5);
        const text = `${opens[(index + turn) % opens.length]} ${first} ${joins[(index + 2 * turn) % joins.length]} ${last} ${year}`;
        const from = moment.tz(`${first} ${year}`, "MMMM YYYY", ZONE);
        const to = moment
          .tz(`${last} ${year}`, "MMMM YYYY", ZONE)
          .add(1, "month");
        cases.push([text, `${from.toISOString()} ${to.toISOString()} month`]);
      })
    );
    cases.push(
      [
        "from the start of March until the end of May last year",
        span("2025-03-01", "2025-06-01", "month")
      ],
      [
        "from the beginning of last month until the end of this month",
        span("2026-11-01", "2027-01-01", "month")
      ],
      [
        "from the start of last year to the end of last month",
        span("2025-01-01", "2026-12-01", "month")
      ],
      [
        "from the end of March to the start of May",
        span("2026-04-01", "2026-05-01", "month")
      ],
      [
        "from the start of Q2 2025 to the end of Q3 2025",
        span("2025-04-01", "2025-10-01", "month")
      ]
    );
    expect(misread(cases)).toEqual([]);
  });

  it("both ends at year boundaries give year", () => {
    const cases: [string, string][] = [];
    for (const first of [2019, 2021, 2023])
      for (const last of [first + 1, first + 2]) {
        const want = span(`${first}-01-01`, `${last + 1}-01-01`, "year");
        cases.push(
          [
            `from the start of ${first} up to but not including the start of ${last + 1}`,
            want
          ],
          [`from the beginning of ${first} to the end of ${last}`, want],
          [`between the start of ${first} and the end of ${last}`, want],
          [`the start of ${first} to the end of ${last}`, want]
        );
      }
    cases.push([
      "from the start of last year until the start of this year",
      span("2025-01-01", "2026-01-01", "year")
    ]);
    expect(misread(cases)).toEqual([]);
  });

  it("mixed units or a plain day give day, a clock or now gives minute", () => {
    expect(
      misread([
        [
          "start of last quarter to end of last week",
          span("2026-07-01", "2026-12-07", "day")
        ],
        [
          "start of last month to yesterday",
          span("2026-11-01", "2026-12-07", "day")
        ],
        [
          "from 3 May until the start of June",
          span("2026-05-03", "2026-06-01", "day")
        ],
        [
          "from the start of the year to the end of last week",
          span("2026-01-01", "2026-12-07", "day")
        ],
        [
          "from the start of June 2025 to 3 July 2025",
          span("2025-06-01", "2025-07-04", "day")
        ],
        [
          "from the start of last week through the end of this week",
          span("2026-11-30", "2026-12-14", "day")
        ],
        [
          "from the start of last week until now",
          span("2026-11-30", "2026-12-07 12:00", "minute")
        ],
        [
          "end of last year to now",
          span("2026-01-01", "2026-12-07 12:00", "minute")
        ],
        [
          "from the start of March to 3pm yesterday",
          span("2026-03-01", "2026-12-06 15:00", "minute")
        ]
      ])
    ).toEqual([]);
  });
});
