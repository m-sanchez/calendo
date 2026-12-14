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
  const months = "January March May August October".split(" ");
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

describe("A range across days reads each end with its own day", () => {
  const recent = (at: At, weekday: number): string => {
    const today = moment.tz(at.clock, ZONE).startOf("day");
    const back = (today.day() - weekday + 7) % 7 || 7;
    return today.subtract(back, "days").format("YYYY-MM-DD");
  };
  const at = (day: string, clock: string): string => `${day} ${clock}`;

  it("reads short, dotted and capitalised weekdays beside a clock", () => {
    const names: Record<number, readonly string[]> = {
      5: "fri Fri. FRI friday".split(" "),
      6: "sat Sat. SAT saturday".split(" "),
      0: "sun Sun. SUN Sunday".split(" ")
    };
    const starts = [
      { said: "08:00", clock: "08:00" },
      { said: "8am", clock: "08:00" },
      { said: "8 a.m.", clock: "08:00" },
      { said: "9:30 am", clock: "09:30" }
    ];
    const ends = [
      { said: "20:00", clock: "20:00" },
      { said: "8pm", clock: "20:00" },
      { said: "8 p.m.", clock: "20:00" },
      { said: "11:15pm", clock: "23:15" }
    ];
    const joins = ["to", "-", "until", "till"];
    const pairs = [
      [5, 0],
      [6, 0],
      [5, 6]
    ] as const;
    for (const clock of CLOCKS) {
      const cases: [string, string][] = [];
      pairs.forEach(([first, last], pair) =>
        names[first].forEach((startName, turn) => {
          const endName = names[last][(turn + pair) % 4];
          const { said: startSaid, clock: startClock } =
            starts[(turn + pair) % 4];
          const { said: endSaid, clock: endClock } =
            ends[(turn + 2 * pair) % 4];
          const lead = turn % 2 ? "from " : "";
          const firstDay = recent(clock, first);
          const lastDay = plusDays(firstDay, (last - first + 7) % 7);
          cases.push([
            `${lead}${startName} ${startSaid} ${joins[turn]} ${endName} ${endSaid}`,
            span(at(firstDay, startClock), at(lastDay, endClock), "minute")
          ]);
        })
      );
      expect(misread(cases, clock)).toEqual([]);
    }
  });

  it("reads a clock range inside the week or weekend that frames it", () => {
    expect(
      misread([
        [
          "the weekend just gone, sat 08:00 to sun 20:00",
          span("2026-12-05 08:00", "2026-12-06 20:00", "minute")
        ],
        [
          "last weekend, from saturday 10:00 to sunday 18:30",
          span("2026-12-05 10:00", "2026-12-06 18:30", "minute")
        ],
        [
          "the weekend that has just passed, Sat 9pm - Sun 3am",
          span("2026-12-05 21:00", "2026-12-06 03:00", "minute")
        ],
        [
          "the week just gone, from tuesday 9am to thursday 5pm",
          span("2026-12-01 09:00", "2026-12-03 17:00", "minute")
        ],
        ["the weekend just gone", span("2026-12-05", "2026-12-07", "day")]
      ])
    ).toEqual([]);
  });

  it("reads half past an hour said the short way", () => {
    expect(
      misread([
        [
          "between eleven last night and half six this morning",
          span("2026-12-06 23:00", "2026-12-07 06:30", "minute")
        ],
        [
          "between 10pm last night and half 5 this morning",
          span("2026-12-06 22:00", "2026-12-07 05:30", "minute")
        ],
        [
          "from half six to half eight this morning",
          span("2026-12-07 06:30", "2026-12-07 08:30", "minute")
        ],
        [
          "half six this morning",
          span("2026-12-07 06:30", "2026-12-07 06:31", "minute")
        ],
        [
          "at half seven yesterday evening",
          span("2026-12-06 19:30", "2026-12-06 19:31", "minute")
        ],
        ["half nine on Friday", "ask bare-hour"],
        ["one and a half hours ago", shown("90 minutes ago")]
      ])
    ).toEqual([]);
  });

  it("reads right up to, straight through and noon to an hour", () => {
    expect(
      misread([
        [
          "Saturday at 10 pm right up to midnight",
          span("2026-12-05 22:00", "2026-12-06 00:00", "minute")
        ],
        [
          "Friday at 9pm right up until midnight",
          span("2026-12-04 21:00", "2026-12-05 00:00", "minute")
        ],
        [
          "from 9am right through to 5pm yesterday",
          span("2026-12-06 09:00", "2026-12-06 17:00", "minute")
        ],
        [
          "noon to three on Saturday",
          span("2026-12-05 12:00", "2026-12-05 15:00", "minute")
        ],
        [
          "midday until four on Friday",
          span("2026-12-04 12:00", "2026-12-04 16:00", "minute")
        ],
        [
          "from noon till 5 on Thursday",
          span("2026-12-03 12:00", "2026-12-03 17:00", "minute")
        ],
        [
          "NOON - 2 on Sunday",
          span("2026-12-06 12:00", "2026-12-06 14:00", "minute")
        ]
      ])
    ).toEqual([]);
  });

  it("reads midnight at the start or end of the day named", () => {
    expect(
      misread([
        [
          "on Saturday from midnight at the start of the day until 9am",
          span("2026-12-05 00:00", "2026-12-05 09:00", "minute")
        ],
        [
          "on Friday from midnight at the beginning of the day to 6:30am",
          span("2026-12-04 00:00", "2026-12-04 06:30", "minute")
        ],
        [
          "on Sunday from 9pm until midnight at the end of the day",
          span("2026-12-06 21:00", "2026-12-07 00:00", "minute")
        ],
        [
          "from the start of last Friday until 9 that night",
          span("2026-12-04 00:00", "2026-12-04 21:00", "minute")
        ]
      ])
    ).toEqual([]);
  });

  it("starts a clock range over midnight the day before the night into a day", () => {
    expect(
      misread([
        [
          "overnight into 4 May 2025, from 10pm to 4am",
          span("2025-05-03 22:00", "2025-05-04 04:00", "minute")
        ],
        [
          "from 11pm to 5am overnight into Sunday",
          span("2026-12-05 23:00", "2026-12-06 05:00", "minute")
        ],
        [
          "the night before 12 March 2024, 21:00 to 03:00",
          span("2024-03-11 21:00", "2024-03-12 03:00", "minute")
        ],
        [
          "overnight into today from 23:00 to 05:30",
          span("2026-12-06 23:00", "2026-12-07 05:30", "minute")
        ],
        [
          "overnight into Sunday from 1am to 4am",
          span("2026-12-06 01:00", "2026-12-06 04:00", "minute")
        ],
        [
          "from 10pm to 4am on the night of 3 May 2025",
          span("2025-05-03 22:00", "2025-05-04 04:00", "minute")
        ]
      ])
    ).toEqual([]);
  });

  it("reads an end counted from the point the start named", () => {
    expect(
      misread([
        [
          "from half an hour before midnight on the night of 9 August 2025 until an hour after it",
          span("2025-08-09 23:30", "2025-08-10 01:00", "minute")
        ],
        [
          "from two hours before midnight on the night of 1 June 2024 to an hour after it",
          span("2024-06-01 22:00", "2024-06-02 01:00", "minute")
        ],
        [
          "from 15 minutes before noon on 3 March 2025 until 45 minutes after it",
          span("2025-03-03 11:45", "2025-03-03 12:45", "minute")
        ]
      ])
    ).toEqual([]);
  });
});

describe("A zone said with a range holds for both ends", () => {
  const offsetOf = (zone: string): number => {
    const sign = /[-−]/.test(zone) ? -1 : 1;
    const [hours, minutes = "0"] = (
      /\d{1,2}(?::?\d{2})?$/.exec(zone)?.[0] ?? "0"
    ).split(/:|(?<=^\d{2})(?=\d{2}$)/);
    return /^(?:Z|UTC|GMT|utc|gmt)$/.test(zone.trim())
      ? 0
      : sign * (Number(hours) * 60 + Number(minutes));
  };
  const inZone = (text: string, zone: string): string =>
    moment
      .utc(text, ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD HH:mm"], true)
      .subtract(offsetOf(zone), "minutes")
      .toISOString();
  const zoned = (
    from: string,
    to: string,
    zone: string,
    precision = "minute"
  ) => `${inZone(from, zone)} ${inZone(to, zone)} ${precision}`;

  it("reads a zone after a written range at both ends, stopping at the end's minute", () => {
    const zones = "UTC GMT utc +04:00 -03:00 +0545".split(" ");
    const ranges = [
      { from: "2024-11-20 21:30", to: "2024-11-21 03:00" },
      { from: "2025-02-28 23:15", to: "2025-03-01 01:45" },
      { from: "2026-06-09 06:00", to: "2026-06-09 18:30" }
    ];
    const forms = [
      (a: string, b: string, z: string) => `between ${a} and ${b} ${z}`,
      (a: string, b: string, z: string) => `from ${a} to ${b} ${z}`,
      (a: string, b: string, z: string) => `${a} - ${b} ${z}`,
      (a: string, b: string, z: string) => `${a} until ${b} ${z}`,
      (a: string, b: string, z: string) =>
        `${a.replace(" ", "T")} to ${b.replace(" ", "T")}${z.startsWith("+") || z.startsWith("-") ? z : ` ${z}`}`
    ];
    const cases: [string, string][] = [];
    zones.forEach((zone, turn) =>
      ranges.forEach(({ from, to }, row) => {
        const form = forms[(turn + row) % forms.length];
        cases.push([form(from, to, zone), zoned(from, to, zone)]);
      })
    );
    expect(misread(cases)).toEqual([]);
  });

  it("reads a zone after a clock range on a named day at both ends", () => {
    expect(
      misread([
        [
          "yesterday 17:10 to 18:00 UTC",
          zoned("2026-12-06 17:10", "2026-12-06 18:00", "UTC")
        ],
        [
          "from 17:10 to 18:00 UTC yesterday",
          zoned("2026-12-06 17:10", "2026-12-06 18:00", "UTC")
        ],
        [
          "between 14:00 and 16:00 GMT last Friday",
          zoned("2026-12-04 14:00", "2026-12-04 16:00", "GMT")
        ],
        [
          "last friday 14:00 until 16:00 utc",
          zoned("2026-12-04 14:00", "2026-12-04 16:00", "UTC")
        ],
        [
          "from 06:00 UTC on 9 June 2026 to now",
          `${inZone("2026-06-09 06:00", "UTC")} 2026-12-07T11:00:00.000Z minute`
        ],
        [
          "from 6am UTC on 9 June 2026 until now",
          `${inZone("2026-06-09 06:00", "UTC")} 2026-12-07T11:00:00.000Z minute`
        ],
        [
          "starting 08:45 UTC last Wednesday, until now",
          `${inZone("2026-12-02 08:45", "UTC")} 2026-12-07T11:00:00.000Z minute`
        ]
      ])
    ).toEqual([]);
  });

  it("reads a zone named by place or written as an offset, and asks about a place it does not know", () => {
    const minuteAt = (text: string, zone: string): string =>
      `${inZone(text, zone)} ${moment.utc(inZone(text, zone)).add(1, "minute").toISOString()} minute`;
    expect(
      misread([
        [
          "at 9am Nepal time (UTC+5:45) yesterday",
          minuteAt("2026-12-06 09:00", "+05:45")
        ],
        [
          "at 9am Nepal time, UTC+5:45, yesterday",
          minuteAt("2026-12-06 09:00", "+05:45")
        ],
        ["at 9am Nepal time yesterday", minuteAt("2026-12-06 09:00", "+05:45")],
        ["9am Nepal time yesterday", minuteAt("2026-12-06 09:00", "+05:45")],
        [
          "at 9am India time (UTC+5:30) yesterday",
          minuteAt("2026-12-06 09:00", "+05:30")
        ],
        ["at 9am UTC+05:45 yesterday", minuteAt("2026-12-06 09:00", "+05:45")],
        ["at 9am UK time yesterday", minuteAt("2026-12-06 09:00", "UTC")],
        ["at 14:00 (UTC-3) on 2 June", minuteAt("2026-06-02 14:00", "-03:00")],
        ["at 9am Martian time yesterday", "ask time-zone"],
        ["at 10:30 Atlantis time on Friday", "ask time-zone"],
        ["calls at 3pm Gondor Standard Time last Friday", "ask time-zone"]
      ])
    ).toEqual([]);
  });

  it("reads instants said for the start and the end in either order", () => {
    const start = "2026-05-02 08:01:05";
    const end = "2026-05-02 08:03:40";
    const exact = `${inZone(start, "Z")} ${moment.utc(inZone(end, "Z")).add(1, "second").toISOString()} second`;
    const iso = (text: string): string => `${text.replace(" ", "T")}Z`;
    expect(
      misread([
        [`Use ${iso(start)} for the start and ${iso(end)} for the end`, exact],
        [`use ${iso(start)} as the start and ${iso(end)} as the end`, exact],
        [`with ${iso(end)} as the end and ${iso(start)} as the start`, exact],
        [`${iso(start)} for the start, ${iso(end)} for the end`, exact],
        [`start: ${iso(start)}, end: ${iso(end)}`, exact],
        [`start ${iso(start)}, end ${iso(end)}`, exact],
        [
          `the start time is ${iso(start)} and the end time is ${iso(end)}`,
          exact
        ],
        [`starting at ${iso(start)} and ending at ${iso(end)}`, exact],
        [
          "with 3 May 2025 as the start date and 9 May 2025 as the end date",
          span("2025-05-03", "2025-05-10", "day")
        ],
        [
          "start date 3 May 2025, end date 9 May 2025",
          span("2025-05-03", "2025-05-10", "day")
        ],
        [
          "use March 3 for the start and March 9 for the end",
          span("2026-03-03", "2026-03-10", "day")
        ]
      ])
    ).toEqual([]);
  });
});

describe("Now, the current time and onwards end a range at the request clock", () => {
  const nowOf = (at: At): string => at.clock.toISOString();
  const minuteSpan = (from: string, at: At): string =>
    `${local(from)} ${nowOf(at)} minute`;

  it("ends every start at the request clock however now is said", () => {
    const ends = [
      "until now",
      "up to now",
      "to the current time",
      "up to the current time",
      "through to now",
      "till right now",
      "until the present moment",
      "up until the current moment"
    ];
    const starts: readonly (readonly [string, (at: At) => string])[] = [
      ["10am last Thursday", () => "2026-12-03 10:00"],
      ["last Thursday at 10am", () => "2026-12-03 10:00"],
      ["3pm yesterday", (at) => `${dayOf(at, -1)} 15:00`],
      ["7 in the morning last Wednesday", () => "2026-12-02 07:00"],
      ["the 1st of last month", () => "2026-11-01"],
      ["the start of today", (at) => dayOf(at, 0)],
      ["the very first minute of today", (at) => dayOf(at, 0)],
      ["the very beginning of the month", () => "2026-12-01"],
      ["09:15 on 2 December", () => "2026-12-02 09:15"]
    ];
    const cases: [string, string][] = [];
    starts.forEach(([start, when], row) =>
      ends.forEach((end, turn) => {
        if ((row + turn) % 2) return;
        const lead = turn % 4 === 0 && row % 3 === 0 ? "Since" : "from";
        cases.push([
          `${lead} ${start} ${end}`,
          minuteSpan(when(MONDAY), MONDAY)
        ]);
      })
    );
    expect(misread(cases)).toEqual([]);
  });

  it("reads onwards or on after a clock on a day as up to now", () => {
    const forms = ["onwards", "onward", "on"];
    const starts: readonly (readonly [string, (at: At) => string])[] = [
      ["10am last Thursday", () => "2026-12-03 10:00"],
      ["last Thursday at 10am", () => "2026-12-03 10:00"],
      ["3pm yesterday", (at) => `${dayOf(at, -1)} 15:00`],
      ["noon on Friday", () => "2026-12-04 12:00"],
      ["22:00 on the 4th", () => "2026-12-04 22:00"],
      ["08:30 two days ago", (at) => `${dayOf(at, -2)} 08:30`]
    ];
    const cases = starts.map(
      ([start, when], row) =>
        [
          `from ${start} ${forms[row % forms.length]}`,
          minuteSpan(when(MONDAY), MONDAY)
        ] as [string, string]
    );
    expect(misread(cases)).toEqual([]);
    expect(
      misread(
        [
          [
            "from 3pm yesterday onwards",
            minuteSpan(`${dayOf(THURSDAY, -1)} 15:00`, THURSDAY)
          ],
          [
            "from 08:30 two days ago onwards",
            minuteSpan(`${dayOf(THURSDAY, -2)} 08:30`, THURSDAY)
          ],
          [
            "since 3pm yesterday up to the current time",
            minuteSpan(`${dayOf(THURSDAY, -1)} 15:00`, THURSDAY)
          ]
        ],
        THURSDAY
      )
    ).toEqual([]);
  });

  it("keeps the readings of a day onwards and of a day range", () => {
    expect(
      misread([
        ["from last Monday onwards", span("2026-11-30", "2026-12-08", "day")],
        ["from 1 March onwards", span("2026-03-01", "2026-12-08", "day")],
        [
          "from 10am last Thursday until 4pm on Friday",
          span("2026-12-03 10:00", "2026-12-04 16:00", "minute")
        ],
        [
          "from this exact time one month ago until now",
          `${local("2026-11-07 12:00")} ${nowOf(MONDAY)} minute`
        ]
      ])
    ).toEqual([]);
  });
});

describe("Windows in hours, minutes and seconds", () => {
  const back = (at: At, minutes: number, precision = "minute"): string =>
    `${moment.utc(at.clock).subtract(minutes, "minutes").toISOString()} ${at.clock.toISOString()} ${precision}`;
  const ahead = (at: At, minutes: number, precision = "minute"): string =>
    `${at.clock.toISOString()} ${moment.utc(at.clock).add(minutes, "minutes").toISOString()} ${precision}`;
  const instantBack = (at: At, hours: number): string => {
    const point = moment.utc(at.clock).subtract(hours, "hours");
    return `${point.toISOString()} ${point.add(1, "minute").toISOString()} minute`;
  };

  it("reads a length in hours and minutes said without and", () => {
    const forms = [
      (h: number, m: number) =>
        `the past ${h} hour${h > 1 ? "s" : ""} ${m} minutes`,
      (h: number, m: number) => `the last ${h} hr ${m} mins`,
      (h: number, m: number) => `the past ${h}h${m}m`,
      (h: number, m: number) => `the previous ${h} hours, ${m} minutes`,
      (h: number, m: number) => `in the past ${h} hrs ${m} min`
    ];
    for (const clock of CLOCKS) {
      const cases: [string, string][] = [];
      [1, 2, 3].forEach((hours, row) =>
        [15, 45, 5].forEach((minutes, turn) =>
          cases.push([
            forms[(row + turn) % forms.length](hours, minutes),
            back(clock, hours * 60 + minutes)
          ])
        )
      );
      expect(misread(cases, clock)).toEqual([]);
    }
  });

  it("reads quarters of an hour, half days ago and counts with a thousands comma", () => {
    for (const clock of CLOCKS)
      expect(
        misread(
          [
            ["the past three quarters of an hour", back(clock, 45)],
            ["the last 3 quarters of an hour", back(clock, 45)],
            ["the past quarter of an hour", back(clock, 15)],
            ["two and a half days ago", instantBack(clock, 60)],
            ["3 and a half days ago", instantBack(clock, 84)],
            ["a day and a half ago", instantBack(clock, 36)],
            ["the preceding 7,200 seconds", back(clock, 120, "second")],
            ["the last 1,800 seconds", back(clock, 30, "second")],
            ["the past 1,440 minutes", back(clock, 1440)]
          ],
          clock
        )
      ).toEqual([]);
  });

  it("reads between two counts ago in either order", () => {
    const units = [
      [60, "hours"],
      [60, "hrs"],
      [1, "minutes"],
      [1, "mins"]
    ] as const;
    const pairs = [
      [8, 3],
      [3, 8],
      [30, 10],
      [2, 12]
    ] as const;
    for (const clock of CLOCKS) {
      const cases: [string, string][] = [];
      pairs.forEach(([one, two], row) =>
        units.forEach(([size, unit], turn) => {
          if ((row + turn) % 2) return;
          const [far, near] = [Math.max(one, two), Math.min(one, two)];
          const from = moment.utc(clock.clock).subtract(far * size, "minutes");
          const to = moment.utc(clock.clock).subtract(near * size, "minutes");
          cases.push([
            `between ${one} and ${two} ${unit} ago`,
            `${from.toISOString()} ${to.toISOString()} minute`
          ]);
        })
      );
      cases.push([
        "between 2 and 5 days ago",
        span(dayOf(clock, -5), dayOf(clock, -1), "day")
      ]);
      expect(misread(cases, clock)).toEqual([]);
    }
  });

  it("runs the next or coming hours, minutes and seconds forward from now", () => {
    for (const clock of CLOCKS)
      expect(
        misread(
          [
            ["nxt 4hrs", ahead(clock, 240)],
            ["the next 4 hours", ahead(clock, 240)],
            ["the coming 30 hrs", ahead(clock, 1800)],
            ["in the next 20 minutes", ahead(clock, 20)],
            ["within the next 45 mins", ahead(clock, 45)],
            ["over the next six hours", ahead(clock, 360)],
            ["next 90 seconds", ahead(clock, 1.5, "second")],
            [
              "the next 2 hours after 9pm yesterday",
              span(
                `${dayOf(clock, -1)} 21:00`,
                `${dayOf(clock, -1)} 23:00`,
                "minute"
              )
            ],
            ["the next 3 days", "ask part-of-period"]
          ],
          clock
        )
      ).toEqual([]);
  });

  it("reads a window counted from a point said before its length", () => {
    expect(
      misread([
        [
          "90 mins from 2230 on sat",
          span("2026-12-05 22:30", "2026-12-06 00:00", "minute")
        ],
        [
          "90 minutes from 2230 on saturday",
          span("2026-12-05 22:30", "2026-12-06 00:00", "minute")
        ],
        [
          "starting 14:45 last Thursday, two and a half hours of his data",
          span("2026-12-03 14:45", "2026-12-03 17:15", "minute")
        ],
        [
          "starting 9am yesterday, 3 hours",
          span("2026-12-06 09:00", "2026-12-06 12:00", "minute")
        ],
        [
          "from the start of yesterday and for the following four hours",
          span("2026-12-06 00:00", "2026-12-06 04:00", "minute")
        ],
        [
          "from 9pm yesterday and for the following 2 hours",
          span("2026-12-06 21:00", "2026-12-06 23:00", "minute")
        ],
        [
          "a 2-day window from fri 6pm",
          span("2026-12-04 18:00", "2026-12-06 18:00", "minute")
        ],
        [
          "the 30 minutes following 09:15 yesterday",
          span("2026-12-06 09:15", "2026-12-06 09:45", "minute")
        ]
      ])
    ).toEqual([]);
  });

  it("reads rolling periods that end now as the matching rolling period", () => {
    const same = (pairs: readonly (readonly [string, string])[], at: At) =>
      pairs
        .map(([said, plain]) => [said, shown(plain, at), shown(said, at)])
        .filter(([, want, got]) => want !== got || want.startsWith("ask"))
        .map(([said, want, got]) => `${said}: wanted ${want}, read ${got}`);
    for (const clock of CLOCKS)
      expect(
        same(
          [
            ["a rolling 14-day period that ends now", "the last 14 days"],
            ["a rolling 7 day window ending now", "the last 7 days"],
            ["the 10 days ending now", "the last 10 days"],
            ["the 3 weeks up to now", "the last 3 weeks"],
            ["three months counted back from now", "the last three months"],
            ["half a dozen weeks ending now", "the last 6 weeks"],
            ["a dozen weeks ending now", "the last 12 weeks"],
            [
              `the last 7 days from now rather than last week`,
              "the last 7 days"
            ],
            ["the past 30 days from now", "the last 30 days"]
          ],
          clock
        )
      ).toEqual([]);
  });
});

describe("Spoken dates, clocks and misheard numbers", () => {
  const ORDINALS =
    "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth".split(
      " "
    );
  const YEARS: readonly (readonly [number, string])[] = [
    [2019, "twenty nineteen"],
    [2009, "two thousand and nine"],
    [2022, "twenty twenty-two"],
    [2021, "2021"]
  ];
  const MONTHS =
    "January February March April May June July August September October November December".split(
      " "
    );
  const dated = (year: number, month: number, day: number): string =>
    daySpan(
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    );

  it("reads a month said by its number after the day", () => {
    const cases: [string, string][] = [];
    [1, 3, 9, 12].forEach((month, row) =>
      YEARS.forEach(([value, year], turn) => {
        const day = [9, 21, 3, 15][(row + turn) % 4];
        const dayWord =
          (row + turn) % 2
            ? `${day}${day === 21 ? "st" : day === 3 ? "rd" : "th"}`
            : day === 21
              ? "twenty-first"
              : (ORDINALS[day - 1] ?? "fifteenth");
        cases.push([
          `the ${dayWord} of the ${ORDINALS[month - 1]} ${year}`,
          dated(value, month, day)
        ]);
      })
    );
    cases.push(["The Ninth Of The Ninth Twenty Nineteen", dated(2019, 9, 9)]);
    cases.push(["calls on the 3rd of the 2nd 2021", dated(2021, 2, 3)]);
    expect(misread(cases)).toEqual([]);
    expect(shown("the fifth of the thirteenth twenty twenty")).toMatch(/^ask /);
  });

  it("reads a spoken day between a month and a spoken year", () => {
    const cases: [string, string][] = [];
    MONTHS.forEach((month, index) => {
      if (index % 3) return;
      const [day, word] = (
        [
          [8, "eight"],
          [21, "twenty one"],
          [4, "the fourth"],
          [30, "thirty"]
        ] as const
      )[index / 3];
      const [value, year] = YEARS[(index / 3) % 3];
      cases.push([`${month} ${word} ${year}`, dated(value, index + 1, day)]);
      cases.push([
        `${month.toLowerCase()} ${word} ${year}`,
        dated(value, index + 1, day)
      ]);
    });
    cases.push([
      "the month of March twenty twenty-four",
      span("2024-03-01", "2024-04-01", "month")
    ]);
    cases.push([
      "in the whole month of May 2023",
      span("2023-05-01", "2023-06-01", "month")
    ]);
    expect(misread(cases)).toEqual([]);
  });

  it("reads ate, for and to where a count or day goes", () => {
    const back = (count: number, unit: "days" | "weeks"): string =>
      daySpan(dayOf(MONDAY, unit === "days" ? -count : -7 * count));
    expect(
      misread([
        ["October ate twenty nineteen", dated(2019, 10, 8)],
        ["october the ate twenty nineteen", dated(2019, 10, 8)],
        ["ate weeks ago", back(8, "weeks")],
        ["ate days ago", back(8, "days")],
        ["for weeks ago did he call her", back(4, "weeks")],
        ["for days ago who texted her", back(4, "days")],
        ["for months ago was it", span("2026-08-01", "2026-09-01", "month")],
        ["the ate of May twenty twenty", dated(2020, 5, 8)],
        [
          "from the second to the ate of July twenty twenty-two",
          span("2022-07-02", "2022-07-09", "day")
        ],
        [
          "August to twenty fifteen, meaning August the second",
          dated(2015, 8, 2)
        ],
        ["June to twenty twenty", dated(2020, 6, 2)],
        [
          "from eight two ten on Saturday morning",
          span("2026-12-05 08:00", "2026-12-05 10:00", "minute")
        ],
        ["calls for yesterday", daySpan(dayOf(MONDAY, -1))],
        [
          "from June to twenty twenty one",
          span("2020-06-01", "2022-01-01", "month")
        ]
      ])
    ).toEqual([]);
  });

  it("reads spoken clocks with a spoken date", () => {
    expect(
      misread([
        [
          "at nineteen fifteen on the second of May twenty twenty-three",
          span("2023-05-02 19:15", "2023-05-02 19:16", "minute")
        ],
        [
          "from oh nine hundred to eleven hundred yesterday",
          span("2026-12-06 09:00", "2026-12-06 11:00", "minute")
        ],
        ["the third day of July in two thousand and nine", dated(2009, 7, 3)],
        ["March the thirtieth twenty twenty-five", dated(2025, 3, 30)],
        [
          "between the twenty-ninth of August and the fourth of September twenty twenty-one",
          span("2021-08-29", "2021-09-05", "day")
        ]
      ])
    ).toEqual([]);
  });
});

describe("A month, day or weekday of a counted unit", () => {
  it("reads a named month of next, last or this year", () => {
    const cases: [string, string][] = [];
    "January April July November".split(" ").forEach((month, index) => {
      const number = [1, 4, 7, 11][index];
      const from = (year: number) =>
        `${year}-${String(number).padStart(2, "0")}-01`;
      const to = (year: number) =>
        number === 12
          ? `${year + 1}-01-01`
          : `${year}-${String(number + 1).padStart(2, "0")}-01`;
      cases.push([`${month} next year`, span(from(2027), to(2027), "month")]);
      cases.push([
        `${month.toLowerCase()} of next year`,
        span(from(2027), to(2027), "month")
      ]);
      cases.push([
        `calls in ${month} last year`,
        span(from(2025), to(2025), "month")
      ]);
    });
    expect(misread(cases)).toEqual([]);
  });

  it("reads a day of a month said by its number", () => {
    expect(
      misread([
        ["day 15 of the month before last", daySpan("2026-10-15")],
        ["day 3 of last month", daySpan("2026-11-03")],
        ["Day 28 of this month", daySpan("2026-12-28")],
        ["day 1 of March", daySpan("2026-03-01")],
        ["9 Oct of the year before last", daySpan("2024-10-09")],
        ["the 9th of October the year before last", daySpan("2024-10-09")],
        ["texts on 2 March of the year before last", daySpan("2024-03-02")]
      ])
    ).toEqual([]);
  });

  it("reads a weekday of the current week and the nth weekday of a period", () => {
    expect(
      misread([
        ["Thursday of the current week", daySpan("2026-12-10")],
        ["monday of the current week", daySpan("2026-12-07")],
        ["Last month: anything on its final Wednesday?", daySpan("2026-11-25")],
        ["last month - calls on its first Monday", daySpan("2026-11-02")],
        ["this year: logins on its first Monday", daySpan("2026-01-05")],
        [
          "between the 2nd Thursday and the last Thursday of last month",
          span("2026-11-12", "2026-11-27", "day")
        ],
        [
          "from the first Monday to the third Monday of last month",
          span("2026-11-02", "2026-11-17", "day")
        ],
        [
          "between the 1st Friday and the last Friday of October 2025",
          span("2025-10-03", "2025-11-01", "day")
        ]
      ])
    ).toEqual([]);
  });

  it("counts weekdays back from the most recent one", () => {
    expect(
      misread([
        [
          "the third Tuesday back, where last Tuesday is number one",
          daySpan("2026-11-17")
        ],
        ["the second Friday back", daySpan("2026-11-27")],
        ["the first Sunday back", daySpan("2026-12-06")],
        ["the 4th Wednesday back", daySpan("2026-11-11")],
        [
          "the third tuesday back counting last tuesday as one",
          daySpan("2026-11-17")
        ]
      ])
    ).toEqual([]);
  });

  it("reads weekdays joined with as well as and weekends before the last full one", () => {
    expect(
      misread([
        [
          "Thursday as well as Friday of last week",
          span("2026-12-03", "2026-12-05", "day")
        ],
        [
          "Monday as well as Tuesday of this week",
          span("2026-12-07", "2026-12-09", "day")
        ],
        [
          "the wknd before the last full wknd",
          span("2026-11-28", "2026-11-30", "day")
        ],
        [
          "the weekend before the last full weekend",
          span("2026-11-28", "2026-11-30", "day")
        ],
        [
          "the last full calendar week (Mon to Sun)",
          span("2026-11-30", "2026-12-07", "week")
        ],
        [
          "the last full week (Monday to Sunday)",
          span("2026-11-30", "2026-12-07", "week")
        ],
        ["last week (Mon-Sun)", span("2026-11-30", "2026-12-07", "week")]
      ])
    ).toEqual([]);
  });

  it("reads ISO weeks of a named or relative year", () => {
    expect(
      misread([
        ["ISO week one of this year", span("2025-12-29", "2026-01-05", "week")],
        [
          "week 1 of this year, the one spanning New Year's Day",
          span("2025-12-29", "2026-01-05", "week")
        ],
        [
          "week one of next year, the one containing 1 January",
          span("2026-12-28", "2027-01-04", "week")
        ],
        [
          "week 1 of 2027, the one that contains New Year's Day",
          span("2026-12-28", "2027-01-04", "week")
        ],
        ["ISO weeks 2 to 4 of 2024", span("2024-01-08", "2024-01-29", "week")],
        [
          "weeks 10 to 12 of last year",
          span("2025-03-03", "2025-03-24", "week")
        ],
        ["week 3 of next year", span("2027-01-18", "2027-01-25", "week")],
        [
          "the week of 1 January this year",
          span("2025-12-29", "2026-01-05", "week")
        ],
        [
          "the week of 25 December last year",
          span("2025-12-22", "2025-12-29", "week")
        ]
      ])
    ).toEqual([]);
  });

  it("reads weeks counted from the first of a month and a year said once", () => {
    expect(
      misread([
        [
          "the first 3 weeks of Feb 2025, from Feb 1",
          span("2025-02-01", "2025-02-22", "day")
        ],
        [
          "the first two weeks of March 2024, starting March 1st",
          span("2024-03-01", "2024-03-15", "day")
        ],
        [
          "all of September 2021 and also the first day of October that year",
          span("2021-09-01", "2021-10-02", "day")
        ]
      ])
    ).toEqual([]);
    expect(shown("the first 3 weeks of Feb 2025")).toBe("ask month-week");
  });
});

type Said = { q: string; nth: string; y: number };
type Unit = { unit: string; letter: string };

describe("Quarters said in other words", () => {
  const quarter = (year: number, number: number): string => {
    const from = `${year}-${String(number * 3 - 2).padStart(2, "0")}-01`;
    const to =
      number === 4
        ? `${year + 1}-01-01`
        : `${year}-${String(number * 3 + 1).padStart(2, "0")}-01`;
    return span(from, to, "month");
  };

  it("reads a quarter of a calendar year or CY year", () => {
    const names = [
      [1, "Q1", "first"],
      [2, "Q2", "2nd"],
      [3, "Q3", "third"],
      [4, "Q4", "fourth"]
    ] as const;
    const forms = [
      (said: Said) => `${said.q} of calendar ${said.y}`,
      (said: Said) => `calls in ${said.q} of CY ${said.y}`,
      (said: Said) => `the ${said.nth} quarter of CY${said.y}`,
      (said: Said) => `texts in the ${said.nth} quarter of calendar ${said.y}`,
      (said: Said) => `${said.q} in calendar ${said.y}`,
      (said: Said) => `the ${said.nth} trimester of ${said.y}`
    ];
    const cases: [string, string][] = [];
    [2022, 2024, 2025].forEach((year, row) =>
      names.forEach(([number, q, nth], turn) => {
        const form = forms[(row * 4 + turn) % forms.length];
        cases.push([form({ q, nth, y: year }), quarter(year, number)]);
      })
    );
    expect(misread(cases)).toEqual([]);
  });

  it("reads a quarter counted back and the opening day of a unit", () => {
    expect(
      misread([
        ["Q3 two years ago", quarter(2024, 3)],
        ["Q1 three years ago", quarter(2023, 1)],
        ["2024 qtr 2", quarter(2024, 2)],
        ["qtr 4 of last year", quarter(2025, 4)],
        [
          "from this year's opening day through last Friday",
          span("2026-01-01", "2026-12-05", "day")
        ],
        [
          "from this month's opening day to yesterday",
          span("2026-12-01", "2026-12-07", "day")
        ],
        ["the opening day of last month", daySpan("2026-11-01")],
        ["The opening day of this quarter", daySpan("2026-10-01")]
      ])
    ).toEqual([]);
  });
});

describe("To-date periods in every spelling", () => {
  const units = [
    { unit: "year", letter: "Y", start: "year" },
    { unit: "month", letter: "M", start: "month" },
    { unit: "week", letter: "W", start: "isoWeek" },
    { unit: "quarter", letter: "Q", start: "quarter" }
  ] as const;
  const fromStart = (
    start: (typeof units)[number]["start"],
    at: At,
    end?: string
  ): string =>
    `${moment.tz(at.clock, ZONE).startOf(start).toISOString()} ${end ? local(`${dayOf(at, 0)} ${end}`) : at.clock.toISOString()} minute`;

  it("reads glued, spaced and dotted to-date forms up to the request clock", () => {
    const forms = [
      (said: Unit) => `${said.unit}2date`,
      (said: Unit) => `${said.unit}todate`,
      (said: Unit) =>
        `${said.unit.charAt(0).toUpperCase()}${said.unit.slice(1)}-2-Date`,
      (said: Unit) => `texts ${said.letter} T D`,
      (said: Unit) => `${said.letter.toLowerCase()}.t.d.`,
      (said: Unit) => `calls ${said.unit} 2 date`
    ];
    for (const clock of CLOCKS) {
      const cases: [string, string][] = [];
      units.forEach(({ unit, letter, start }, row) =>
        forms.forEach((form, turn) => {
          if ((row + turn) % 2) return;
          cases.push([form({ unit, letter }), fromStart(start, clock)]);
        })
      );
      expect(misread(cases, clock)).toEqual([]);
    }
  });

  it("ends a to-date period at a clock said after it", () => {
    const ends = [
      { said: "up to 8am today", clock: "08:00" },
      { said: "until 09:30 today", clock: "09:30" },
      { said: "till 7am today", clock: "07:00" },
      { said: "up to 08:15 today", clock: "08:15" }
    ];
    const cases: [string, string][] = [];
    units.forEach(({ unit, letter, start }, row) =>
      ends.forEach(({ said, clock }, turn) => {
        const name = turn % 2 ? `${unit} to date` : `${letter}TD`;
        cases.push([
          `${row % 2 ? "calls " : ""}${name} ${said}`,
          fromStart(start, MONDAY, clock)
        ]);
      })
    );
    expect(misread(cases)).toEqual([]);
  });

  it("confirms the week start said in brackets only when it is the configured one", () => {
    expect(
      misread([
        ["week-to-date (week starts Monday)", fromStart("isoWeek", MONDAY)],
        ["WTD (week starting Monday)", fromStart("isoWeek", MONDAY)],
        ["week to date, week begins on Monday", fromStart("isoWeek", MONDAY)],
        ["week to date, weeks start on a Monday", fromStart("isoWeek", MONDAY)]
      ])
    ).toEqual([]);
    expect(shown("week-to-date (week starts Sunday)")).toMatch(/^ask /);
  });
});

describe("Corrections and contrasts read the corrected part", () => {
  const sameAs = (pairs: readonly (readonly [string, string])[]) =>
    pairs
      .map(([said, plain]) => [said, shown(plain), shown(said)])
      .filter(([, want, got]) => want !== got)
      .map(([said, want, got]) => `${said}: wanted ${want}, read ${got}`);

  it("reads the new words after hang on, my mistake, no or actually", () => {
    const fixes = [
      { said: "Q1 last year", fixed: "Q1 this year" },
      { said: "from Thursday", fixed: "from Friday of last week" },
      {
        said: "the 2nd of August last year",
        fixed: "the 12th",
        plain: "the 12th of August last year"
      },
      {
        said: "Friday afternoon from 2 till 4",
        fixed: "2 till 5",
        plain: "Friday afternoon from 2 till 5"
      },
      {
        said: "last Thursday",
        fixed: "the Wednesday right before it",
        plain: "the Wednesday before last Thursday"
      },
      {
        said: "last month",
        fixed: "the month before that",
        plain: "the month before last month"
      },
      {
        said: "last week",
        fixed: "the week before that",
        plain: "the week before last week"
      }
    ];
    const markers =
      ", hang on, |, my mistake, |, no, |, actually |, actually, ".split("|");
    const pairs: [string, string][] = [];
    fixes.forEach(({ said, fixed, plain }, row) =>
      markers.forEach((marker, turn) => {
        if ((row + turn) % 2) return;
        pairs.push([`${said}${marker}${fixed}`, plain ?? fixed]);
      })
    );
    expect(sameAs(pairs)).toEqual([]);
  });

  it("reads new words said before I mean, to be precise or to be exact", () => {
    expect(
      sameAs([
        [`the past ten days, hours I mean`, "the past ten hours"],
        [`the past three weeks, days I mean`, "the past three days"],
        [`the last 2 hours, minutes to be precise`, "the last 2 minutes"],
        [`a month ago, a month ago today to be precise`, "a month ago today"],
        [
          `a week ago, a week ago yesterday to be exact`,
          "a week ago yesterday"
        ],
        [`calls in 2019, 2020 I mean`, "calls in 2020"]
      ])
    ).toEqual([]);
    expect(
      misread([
        [
          `calls for twenty sixteen, uh, twenty seventeen I mean`,
          span("2017-01-01", "2018-01-01", "year")
        ],
        [
          `calls in twenty twenty, um, twenty twenty-one I mean`,
          span("2021-01-01", "2022-01-01", "year")
        ]
      ])
    ).toEqual([]);
  });

  it("changes only the length when the new words are a length", () => {
    expect(
      sameAs([
        [`the last 5 weeks no sorry 5 days`, "the last 5 days"],
        [`the past 3 months, no, 3 weeks`, "the past 3 weeks"],
        [`the last two hours, sorry, ten minutes`, "the last ten minutes"],
        [`the past 4 days, I mean 4 weeks`, "the past 4 weeks"]
      ])
    ).toEqual([]);
  });

  it("reads the wanted part of a contrast however it is ordered", () => {
    expect(
      sameAs([
        [`not all of today, just the last hour`, "the last hour"],
        [`not yesterday, today`, "today"],
        [`not last week, this week`, "this week"],
        [
          `not the whole of this month, only the last 3 days`,
          "the last 3 days"
        ],
        [`I meant July 2024, not June`, "July 2024"],
        [`I mean March 2025, not April`, "March 2025"],
        [`Friday not Thursday`, "Friday"],
        [`last Friday not last Thursday`, "last Friday"],
        [`Friday before last, not last Friday`, "Friday before last"],
        [
          `the whole of October 2023 rather than its first week`,
          "the whole of October 2023"
        ],
        [`all of March 2024 rather than its last week`, "all of March 2024"]
      ])
    ).toEqual([]);
    expect(shown("the last 7 days from now rather than last week EST")).toBe(
      "ask time-zone"
    );
  });
});

describe("Range ends with other words between them", () => {
  it("reads a range with a request between its ends", () => {
    const ranges = [
      ["From June last year", "through March this year"],
      ["from 2 June 2025", "until 10 June 2025"],
      ["Starting Wednesday of last week", "up to Saturday of that week"],
      ["beginning March 2024", "to the end of May 2024"],
      ["From 3 days ago", "through today"]
    ] as const;
    const requests = [
      "pull the roaming records",
      "show his calls",
      "please list the texts",
      "get her logins",
      "find the payments",
      "check the cell hits"
    ];
    const cases = ranges.flatMap(([start, end]) =>
      requests.map(
        (request) =>
          [`${start}, ${request} ${end}`, shown(`${start} ${end}`)] as const
      )
    );
    expect(misread(cases)).toEqual([]);
  });

  it("reads an end in the year after the start and ends said last first", () => {
    expect(
      misread([
        [
          `from 1 March three years ago to the end of February the following year`,
          span("2023-03-01", "2024-03-01", "day")
        ],
        [
          `from 1 April two years ago to the end of March the following year`,
          span("2024-04-01", "2025-04-01", "day")
        ],
        [
          `from 15 May 2023 to 14 May the following year`,
          span("2023-05-15", "2024-05-15", "day")
        ],
        [
          `from 1 March 2023 to the end of February the next year`,
          span("2023-03-01", "2024-03-01", "day")
        ],
        [
          `Ending with the last day of June 2023, beginning May 1st that year`,
          span("2023-05-01", "2023-07-01", "day")
        ],
        [
          `ending on 30 June 2023, starting 1 June that year`,
          span("2023-06-01", "2023-07-01", "day")
        ],
        [
          `Ending with the last day of March 2024, beginning February 1st that year`,
          span("2024-02-01", "2024-04-01", "day")
        ]
      ])
    ).toEqual([]);
  });

  it("reads the first days of a month as an end and a day as day one", () => {
    expect(
      misread([
        [
          `from the final day of August to the first three days of September two years ago`,
          span("2024-08-31", "2024-09-04", "day")
        ],
        [
          `from the last day of January to the first five days of February two years ago`,
          span("2024-01-31", "2024-02-06", "day")
        ],
        [
          `Take this year's opening day as day one of twelve days`,
          span("2026-01-01", "2026-01-13", "day")
        ],
        [
          `Take 1 March 2025 as day one of ten days`,
          span("2025-03-01", "2025-03-11", "day")
        ],
        [
          `use this year's first day as day 1 of 5 days`,
          span("2026-01-01", "2026-01-06", "day")
        ],
        [
          `a 30-day billing month starting 1 March 2025`,
          span("2025-03-01", "2025-03-31", "day")
        ],
        [
          `a 28-day billing month starting 1 February 2025`,
          span("2025-02-01", "2025-03-01", "day")
        ],
        [
          `a 30-day month starting 1 March 2025`,
          span("2025-03-01", "2025-03-31", "day")
        ]
      ])
    ).toEqual([]);
  });

  it("reads the hours of a day and a month of a year said before it", () => {
    expect(
      misread([
        [
          `For 3 April last year, only the first four hours`,
          span("2025-04-03", "2025-04-03 04:00", "minute")
        ],
        [
          `For 3 April last year, only the first two hours`,
          span("2025-04-03", "2025-04-03 02:00", "minute")
        ],
        [
          `for 12 May 2025, just the last three hours`,
          span("2025-05-12 21:00", "2025-05-13", "minute")
        ],
        [
          `Look at the year before last and find his logins for October`,
          span("2024-10-01", "2024-11-01", "month")
        ],
        [
          `Look at the year before last and find his calls for March`,
          span("2024-03-01", "2024-04-01", "month")
        ],
        [
          `look at 2023 and find the texts for July`,
          span("2023-07-01", "2023-08-01", "month")
        ],
        [
          `the previous month through yesterday inclusive`,
          span("2026-11-01", "2026-12-07", "day")
        ],
        [
          `last month through yesterday inclusive`,
          span("2026-11-01", "2026-12-07", "day")
        ]
      ])
    ).toEqual([]);
  });
});

describe("Open clock bounds and prior to", () => {
  it("reads prior to as before a clock or a day", () => {
    const points = [
      "3pm yesterday",
      "noon on Friday",
      "9am today",
      "18:30 last Saturday",
      "the start of this week",
      "1 May 2025"
    ];
    const cases = points.flatMap((point) =>
      [`prior to ${point}`, `calls prior to ${point}`, `Prior to ${point}`].map(
        (said) => [said, shown(`before ${point}`)] as const
      )
    );
    expect(misread(cases)).toEqual([]);
  });

  it("ends at the start of a day said as midnight at its start", () => {
    expect(
      misread(
        ["Saturday", "Friday", "3 December", "last Tuesday"].map(
          (day) =>
            [
              `before midnight at the start of ${day}`,
              shown(`before the start of ${day}`)
            ] as const
        )
      )
    ).toEqual([]);
    expect(shown("before midnight at the start of Saturday")).toBe(
      span("2026-12-01", "2026-12-05", "day")
    );
  });

  it("counts a unit back from this one", () => {
    const units = [
      ["day", "days"],
      ["week", "weeks"],
      ["month", "months"],
      ["quarter", "quarters"],
      ["year", "years"]
    ] as const;
    const counts = [
      ["two", 2],
      ["three", 3],
      ["4", 4]
    ] as const;
    const cases = units.flatMap(([unit, units]) =>
      counts.flatMap(([said, count]) => [
        [
          `the ${unit} ${said} before this one`,
          shown(`${count} calendar ${units} ago`)
        ] as const,
        [
          `${said} ${units} before this ${unit}`,
          shown(`${count} calendar ${units} ago`)
        ] as const
      ])
    );
    expect(misread(cases)).toEqual([]);
    expect(shown("the month three before this one")).toBe(
      span("2026-09-01", "2026-10-01", "month")
    );
    expect(shown("the 3 months before this one")).toBe(
      span("2026-09-01", "2026-12-01", "month")
    );
  });
});

describe("Restatements confirm, they do not double", () => {
  it("reads a date said again inside the date said first", () => {
    const pairs = [
      [
        "the middle day of April twenty twenty",
        "April fifteenth",
        "2020-04-15"
      ],
      ["calls on Friday", "the 4th", "2026-12-04"],
      ["texts last week", "the 2nd", "2026-12-02"],
      ["his logins in March 2025", "the 31st", "2025-03-31"],
      ["the day before yesterday", "5 December", "2026-12-05"]
    ] as const;
    const forms = [
      (said: string, again: string) => `${said}, ${again} that is`,
      (said: string, again: string) => `${said}, that is ${again}`,
      (said: string, again: string) => `${said}, that's ${again}`,
      (said: string, again: string) => `${said}, i.e. ${again}`,
      (said: string, again: string) => `I want ${said}, ${again} that is`
    ];
    const cases = pairs.flatMap(([said, again, day]) =>
      forms.map((form) => [form(said, again), daySpan(day)] as const)
    );
    expect(misread(cases)).toEqual([]);
    expect(shown("the middle day of April 2020, April 16th that is")).toBe(
      "ask several-dates"
    );
  });

  it("reads only the first or last day of a period said before", () => {
    const periods = [
      ["last month", "2026-11-01", "2026-11-30"],
      ["this month", "2026-12-01", "2026-12-31"],
      ["last year", "2025-01-01", "2025-12-31"],
      ["March 2025", "2025-03-01", "2025-03-31"],
      ["next quarter", "2027-01-01", "2027-03-31"]
    ] as const;
    const cases = periods.flatMap(([period, first, last]) => [
      [`end of ${period}, just the final day`, daySpan(last)] as const,
      [`${period}, only the last day`, daySpan(last)] as const,
      [`the start of ${period}, only the first day`, daySpan(first)] as const,
      [`${period}, just the first day`, daySpan(first)] as const
    ]);
    expect(misread(cases)).toEqual([]);
  });
});

describe("The asker's own words are not events or ranges", () => {
  it("reads as of before a clock as until", () => {
    const points = [
      "7am on Saturday",
      "18:30 yesterday",
      "noon today",
      "9.15pm last Friday"
    ];
    const leads = ["", "We're after where he last was ", "his last cell "];
    const cases = points.flatMap((point) =>
      leads.map(
        (lead) => [`${lead}as of ${point}`, shown(`until ${point}`)] as const
      )
    );
    expect(misread(cases)).toEqual([]);
    expect(shown("We're after where he last was as of 7am on Saturday")).toBe(
      span("2026-12-05", "2026-12-05 07:00", "minute")
    );
  });

  it("reads went, came or got through as a verb", () => {
    const things = ["the payment", "the call", "the transfer", "her text"];
    const verbs = ["went through", "came through", "got through"];
    const days = [
      ["two days after last Monday", "2026-12-02"],
      ["on Friday", "2026-12-04"],
      ["on 3 May 2025", "2025-05-03"]
    ] as const;
    const cases = things.flatMap((thing, row) =>
      verbs.map((verb, turn) => {
        const [day, want] = days[(row + turn) % days.length];
        return [`${thing} ${verb} ${day}`, daySpan(want)] as const;
      })
    );
    expect(misread(cases)).toEqual([]);
    expect(shown("I'm after whichever cell he hit nine days ago")).toBe(
      daySpan("2026-11-28")
    );
  });

  it("reads I'm after or we're after as I want", () => {
    const leads = ["I'm after", "We're after", "I am after", "we are after"];
    const things = ["his texts", "the calls", "her last location"];
    const days = [
      ["on Friday", "2026-12-04"],
      ["from yesterday", "2026-12-06"],
      ["on 3 May 2025", "2025-05-03"]
    ] as const;
    const cases = leads.flatMap((lead, row) =>
      things.map((thing, turn) => {
        const [day, want] = days[(row + turn) % days.length];
        return [`${lead} ${thing} ${day}`, daySpan(want)] as const;
      })
    );
    expect(misread(cases)).toEqual([]);
    expect(shown("We're after his last location as of 9pm on Friday")).toBe(
      span("2026-12-04", "2026-12-04 21:00", "minute")
    );
    expect(shown("I'm after 5pm today")).toBe(shown("after 5pm today"));
  });
});

describe("A count before a thing is not a clock", () => {
  it("reads at a count of things as no clock", () => {
    const counts = ["five", "3", "two", "twelve"];
    const things = ["numbers", "phones", "handsets", "accounts"];
    const asks = [
      ["which one texted her a week ago yesterday?", "2026-11-29"],
      ["which one rang her on Friday?", "2026-12-04"]
    ] as const;
    const cases = counts.flatMap((count, row) =>
      things.map((thing, turn) => {
        const [ask, day] = asks[(row + turn) % asks.length];
        return [
          `Looking at ${count} ${thing} here, ${ask}`,
          daySpan(day)
        ] as const;
      })
    );
    expect(misread(cases)).toEqual([]);
    expect(shown("at five tomorrow evening")).toBe(
      span("2026-12-08 17:00", "2026-12-08 17:01", "minute")
    );
  });

  it("keeps a count of time units after at as a length", () => {
    for (const at of CLOCKS)
      for (const count of ["two", "3", "five"])
        for (const unit of ["wks", "weeks", "days", "mths", "months", "yrs"])
          for (const tail of ["from today", "frm today"]) {
            const length = shown(`calls ${count} ${unit} ${tail}`, at);
            expect(length).not.toMatch(/^ask/);
            expect(shown(`calls at ${count} ${unit} ${tail}`, at)).toBe(length);
          }
  });
});

describe("A month used as a name next to a date", () => {
  it("reads a month after from as a sender before a weekday or a full date", () => {
    const months = ["June", "May", "April", "june"];
    const records = ["Calls", "Texts", "messages", "emails"];
    const days = [
      [
        "at 10 am on Saturday",
        span("2026-12-05 10:00", "2026-12-05 10:01", "minute")
      ],
      ["on Friday", daySpan("2026-12-04")],
      ["on 2 May 2024", daySpan("2024-05-02")],
      [
        "at 9pm on last friday",
        span("2026-12-04 21:00", "2026-12-04 21:01", "minute")
      ]
    ] as const;
    const cases = months.flatMap((month, row) =>
      records.map((record, turn) => {
        const [day, want] = days[(row + turn) % days.length];
        return [`${record} from ${month} ${day}`, want] as const;
      })
    );
    expect(misread(cases)).toEqual([]);
    expect(shown("calls from June to August")).toBe(
      span("2026-06-01", "2026-09-01", "month")
    );
  });
});

describe("Short, glued, split and misspelled forms", () => {
  it("reads shortened yesterday, bak and aft", () => {
    const yesterdays = [
      "ystday",
      "yestrdy",
      "yesterdy",
      "ysterday",
      "yesturday"
    ];
    const cases = yesterdays.flatMap((word) => [
      [`texts ${word}`, daySpan("2026-12-06")] as const,
      [
        `calls ${word} at 9am`,
        span("2026-12-06 09:00", "2026-12-06 09:01", "minute")
      ] as const
    ]);
    expect(misread(cases)).toEqual([]);
    expect(
      misread([
        [`a week bak`, daySpan("2026-11-30")],
        [`3 days bak`, daySpan("2026-12-04")],
        [`two weeks bak`, daySpan("2026-11-23")],
        [`3 days aft 2day`, daySpan("2026-12-10")],
        [`2 weeks aft 2day`, daySpan("2026-12-21")]
      ])
    ).toEqual([]);
  });

  it("reads coming months and weekdays as the next one after today", () => {
    const months = [
      [`feburary`, "2027-02-01", "2027-03-01"],
      [`march`, "2027-03-01", "2027-04-01"],
      [`May`, "2027-05-01", "2027-06-01"],
      [`December`, "2027-12-01", "2028-01-01"]
    ] as const;
    const days = [
      [`thrusday`, "2026-12-10"],
      [`Friday`, "2026-12-11"],
      [`tuesday`, "2026-12-08"],
      [`Monday`, "2026-12-14"]
    ] as const;
    const leads = ["this coming", "the coming", "coming"];
    const cases = [
      ...months.flatMap(([month, from, to]) =>
        leads.map(
          (lead) => [`${lead} ${month}`, span(from, to, "month")] as const
        )
      ),
      ...days.flatMap(([weekday, day]) =>
        leads.map((lead) => [`${lead} ${weekday}`, daySpan(day)] as const)
      )
    ];
    expect(misread(cases)).toEqual([]);
    expect(shown("18h30 on the coming tuesday")).toBe(
      span("2026-12-08 18:30", "2026-12-08 18:31", "minute")
    );
    expect(shown("next Thursday")).toBe("ask next-weekday");
  });

  it("reads glued dates, lunch ranges and evening clocks some nights ago", () => {
    expect(
      misread([
        [
          `0800 12MAR2025`,
          span("2025-03-12 08:00", "2025-03-12 08:01", "minute")
        ],
        [
          `2230 1 JAN 2024`,
          span("2024-01-01 22:30", "2024-01-01 22:31", "minute")
        ],
        [
          `fri lunch 12:15-12:50`,
          span("2026-12-04 12:15", "2026-12-04 12:50", "minute")
        ],
        [
          `fridy lunch 12:15-12:50`,
          span("2026-12-04 12:15", "2026-12-04 12:50", "minute")
        ],
        [
          `lunchtime 11:30-12:15 yesterday`,
          span("2026-12-06 11:30", "2026-12-06 12:15", "minute")
        ],
        [
          `Three nights ago at quarter to eleven`,
          span("2026-12-04 22:45", "2026-12-04 22:46", "minute")
        ],
        [
          `two nights ago at 10:30`,
          span("2026-12-05 22:30", "2026-12-05 22:31", "minute")
        ],
        [
          `4 nights ago at half past nine`,
          span("2026-12-03 21:30", "2026-12-03 21:31", "minute")
        ]
      ])
    ).toEqual([]);
  });

  it("reads a year with only or just and after calendar year", () => {
    expect(
      misread([
        [
          `the contact saved as April, 2016 only`,
          span("2016-01-01", "2017-01-01", "year")
        ],
        [`just 2019`, span("2019-01-01", "2020-01-01", "year")],
        [`only 2021.`, span("2021-01-01", "2022-01-01", "year")],
        [
          `limit it to calendar year 2022`,
          span("2022-01-01", "2023-01-01", "year")
        ],
        [`calendar yrs 2019-2021`, span("2019-01-01", "2022-01-01", "year")],
        [
          `calendar years 2020 to 2022`,
          span("2020-01-01", "2023-01-01", "year")
        ]
      ])
    ).toEqual([]);
    expect(shown("just 2016 calls")).toBe("ask year-alone");
  });
});

describe("A year after of stays with its months", () => {
  it("keeps a year after of with the months before it", () => {
    const pairs = [
      ["March", "May"],
      ["Jan", "Feb"],
      ["September", "November"]
    ] as const;
    for (const [first, second] of pairs)
      for (const join of ["&", "and"])
        for (const year of [2019, 2024])
          for (const end of ["only", "just"]) {
            const reading = read(
              `calls in ${first} ${join} ${second} of ${year} ${end}`
            );
            expect(
              reading?.kind === "question" && [
                reading.reason,
                ...reading.options.map(({ start }) =>
                  moment.tz(start, ZONE).year()
                )
              ]
            ).toEqual(["several-dates", year, year]);
          }
  });
});

describe("Records left out by kind are not an exclusion", () => {
  it("reads the period when the part left out is not a time", () => {
    const words = [
      "except",
      "except for",
      "excluding",
      "minus",
      "not counting",
      "not including",
      "other than",
      "bar",
      "apart from",
      "leaving out",
      "but not"
    ];
    const things = [
      "the deleted ones",
      "the spam texts",
      "his work calls",
      "the voicemails",
      "any group messages"
    ];
    const periods = [
      ["texts last month", span("2026-11-01", "2026-12-01", "month")],
      ["calls yesterday", daySpan("2026-12-06")],
      ["texts last week", span("2026-11-30", "2026-12-07", "week")]
    ] as const;
    const cases = periods.flatMap(([said, want]) =>
      words.flatMap((word) =>
        things.map((thing) => [`${said} ${word} ${thing}`, want] as const)
      )
    );
    expect(misread(cases)).toEqual([]);
  });

  it("reads complete units without the current one", () => {
    expect(
      misread([
        [
          "the previous 3 complete months, not counting this month",
          span("2026-09-01", "2026-12-01", "month")
        ],
        [
          "the last 4 full months excluding this month",
          span("2026-08-01", "2026-12-01", "month")
        ],
        [
          "the past 2 whole years, not including this year",
          span("2024-01-01", "2026-01-01", "year")
        ],
        [
          "the previous two calendar weeks, not counting this week",
          span("2026-11-23", "2026-12-07", "week")
        ]
      ])
    ).toEqual([]);
  });

  it("still asks when a time is left out", () => {
    expect(
      misread([
        ["texts last month except the ones on Sunday", "ask exclusion"],
        ["calls last week excluding the weekend", "ask exclusion"],
        ["Calls this week except when he was abroad", "ask exclusion"]
      ])
    ).toEqual([]);
  });
});

describe("Two readings offered side by side", () => {
  const offered = (text: string): string => {
    const reading = read(text);
    return reading?.kind === "question"
      ? [
          `ask ${reading.reason}`,
          ...reading.options.map(({ start, end }) => `${start} ${end}`)
        ].join(" | ")
      : shown(text);
  };
  const both = (...pairs: readonly (readonly [string, string])[]): string =>
    [
      "ask alternatives",
      ...pairs.map(([from, to]) => `${local(from)} ${local(to)}`)
    ].join(" | ");

  it("offers both readings after or, maybe and possibly", () => {
    const joins = [
      " or was it ",
      " or maybe ",
      " or possibly ",
      " or perhaps ",
      ", possibly ",
      ", maybe ",
      ", or was it ",
      " or maybe it was "
    ];
    const pairs = [
      [
        "last month",
        "the month before",
        both(["2026-11-01", "2026-12-01"], ["2026-10-01", "2026-11-01"])
      ],
      [
        "last year",
        "the year before",
        both(["2025-01-01", "2026-01-01"], ["2024-01-01", "2025-01-01"])
      ],
      [
        "last week",
        "the week before",
        both(["2026-11-30", "2026-12-07"], ["2026-11-23", "2026-11-30"])
      ],
      [
        "yesterday",
        "the day before",
        both(["2026-12-06", "2026-12-07"], ["2026-12-05", "2026-12-06"])
      ],
      [
        "on Tuesday",
        "Wednesday",
        both(["2026-12-01", "2026-12-02"], ["2026-12-02", "2026-12-03"])
      ],
      [
        "10am last wed",
        "10pm",
        both(
          ["2026-12-02 10:00", "2026-12-02 10:01"],
          ["2026-12-02 22:00", "2026-12-02 22:01"]
        )
      ],
      [
        "6pm Friday",
        "6pm Thursday",
        both(
          ["2026-12-04 18:00", "2026-12-04 18:01"],
          ["2026-12-03 18:00", "2026-12-03 18:01"]
        )
      ],
      [
        "at 6 on Friday",
        "6 in the evening",
        both(
          ["2026-12-04 06:00", "2026-12-04 06:01"],
          ["2026-12-04 18:00", "2026-12-04 18:01"]
        )
      ]
    ] as const;
    const wrong = pairs.flatMap(([first, second, want]) =>
      joins
        .map((join) => `${first}${join}${second}`)
        .filter((text) => offered(text) !== want)
        .map((text) => `${text}: ${offered(text)}`)
    );
    expect(wrong).toEqual([]);
    expect(offered("the month before last or the one before that")).toBe(
      both(["2026-10-01", "2026-11-01"], ["2026-09-01", "2026-10-01"])
    );
  });

  it("offers both counts of a range of two counts", () => {
    expect(offered("the past 2 to 3 days")).toBe(
      both(["2026-12-06", "2026-12-08"], ["2026-12-05", "2026-12-08"])
    );
    expect(offered("texts the last 7-10 days")).toBe(
      both(["2026-12-01", "2026-12-08"], ["2026-11-28", "2026-12-08"])
    );
    for (const text of [
      "three or four days ago",
      "calls 3-4 days ago",
      "texts 3 to 4 days back",
      "three or maybe four days ago"
    ])
      expect(offered(text)).toBe(
        both(["2026-12-04", "2026-12-05"], ["2026-12-03", "2026-12-04"])
      );
    expect(offered("two or perhaps three weeks back")).toBe(
      both(["2026-11-23", "2026-11-24"], ["2026-11-16", "2026-11-17"])
    );
  });

  it("keeps a reading where or joins things that are not times", () => {
    expect(
      misread([
        [
          "texts from Ali or Omar last week",
          span("2026-11-30", "2026-12-07", "week")
        ],
        ["calls with mum or dad yesterday", daySpan("2026-12-06")]
      ])
    ).toEqual([]);
    expect(offered("the past 40ish minutes, or was it hours")).toBe(
      "ask alternatives"
    );
  });

  it("offers nothing when more than two readings are listed", () => {
    for (const text of [
      "calls on 4, 5 or 8 March",
      "texts on 1st, 2nd or 3rd May",
      "calls on the 4th, 5th or 8th"
    ]) {
      const reading = read(text);
      expect(
        reading?.kind === "question" && [reading.reason, reading.options]
      ).toEqual(["alternatives", []]);
    }
  });

  it("shares the words after the second clock with the first", () => {
    const tails = [
      ["this morning", "2026-12-07"],
      ["on Friday", "2026-12-04"],
      ["yesterday", "2026-12-06"],
      ["on 3 May", "2026-05-03"]
    ] as const;
    const clocks = [
      ["at 9am", "10am", "09:00", "10:00"],
      ["at 9:30am", "10:15am", "09:30", "10:15"],
      ["9am", "10am", "09:00", "10:00"]
    ] as const;
    const minuteOf = (day: string, clock: string): [string, string] => {
      const start = moment.tz(`${day} ${clock}`, "YYYY-MM-DD HH:mm", ZONE);
      return [
        start.format("YYYY-MM-DD HH:mm"),
        start.add(1, "minute").format("YYYY-MM-DD HH:mm")
      ];
    };
    const wrong = tails.flatMap(([tail, day]) =>
      clocks
        .map(
          ([first, second, from, to]) =>
            [
              `calls ${first} or ${second} ${tail}`,
              both(minuteOf(day, from), minuteOf(day, to))
            ] as const
        )
        .filter(([text, want]) => offered(text) !== want)
        .map(([text]) => `${text}: ${offered(text)}`)
    );
    expect(wrong).toEqual([]);
    expect(offered("texts at 4 or 5 yesterday")).toBe(
      both(
        ["2026-12-06 04:00", "2026-12-06 04:01"],
        ["2026-12-06 16:00", "2026-12-06 16:01"],
        ["2026-12-06 05:00", "2026-12-06 05:01"],
        ["2026-12-06 17:00", "2026-12-06 17:01"]
      )
    );
  });
});

describe("From one count to another ago is a range", () => {
  it("reads from one count to another ago as a range", () => {
    const counts = [
      [7, 5, "hours"],
      [10, 4, "minutes"],
      [9, 3, "days"],
      [6, 2, "weeks"]
    ] as const;
    const leads = [
      "texts",
      "calls",
      "Who did Ilse message",
      "pull up her call log"
    ];
    for (const at of CLOCKS)
      for (const [from, to, unit] of counts)
        for (const lead of leads) {
          const range = shown(`from ${from} to ${to} ${unit} ago`, at);
          expect(range).not.toMatch(/^ask/);
          expect(shown(`${lead} from ${from} to ${to} ${unit} ago`, at)).toBe(
            range
          );
        }
  });
});

describe("An event at either end asks which date it was", () => {
  const forms = (words: string): string[] => [
    `calls ${words}`,
    `Texts ${words}?`,
    `${words.charAt(0).toUpperCase()}${words.slice(1)}, who called?`,
    `SHOW ME LOGINS ${words.toUpperCase()}`
  ];
  const notAsking = (events: readonly string[]): string[] =>
    events
      .flatMap(forms)
      .filter((text) => shown(text) !== "ask event-relative");

  it("asks about an event at either end or after a time word", () => {
    expect(
      notAsking([
        "while the laptop was being fixed",
        "while his wallet was lost",
        "while the car was in the garage",
        "from her first missed payment until the final reminder",
        "from when the new number went live",
        "from when he moved out",
        "the same day she switched networks",
        "the day the router was reset",
        "the day the phone was seized",
        "on the night the clocks change in spring",
        "the evening before she flew out",
        "the morning after the party",
        "after the bus pulled out",
        "b4 the move to the new flat",
        "when she started at the bank",
        "before the issues with his car",
        "for as long as she's had this number",
        "for as long as he has had the account",
        "between the two bank visits",
        "since their first call",
        "since his first login",
        "around the time of the crash",
        "covering the audit period",
        "on completion date",
        "on the closing date",
        "after the operation",
        "on the next renewal date",
        "by the filing deadline",
        "in the lead-up to the wedding",
        "in the run-up to the election",
        "around the filing deadline"
      ])
    ).toEqual([]);
  });

  it("keeps a length from an event and still asks about the event", () => {
    expect(
      notAsking([
        "on the second day of the course",
        "on the third day of the trip",
        "a week before the move",
        "two days after the funeral",
        "within 48 hours of the card being blocked",
        "within a day of the account opening",
        "the day between his two interviews",
        "a week either side of the arrest",
        "two days either side of the crash",
        "from 9am until the meeting ended",
        "from noon until the shop closed",
        "the first fortnight after signup",
        "the first week after registration",
        "in the weeks before the exam",
        "in the days after the move"
      ])
    ).toEqual([]);
  });

  it("reads the date when a when asks about the time", () => {
    expect(
      misread([
        ["Any idea as to when he called yesterday", daySpan("2026-12-06")],
        ["no idea when she texted on Friday", daySpan("2026-12-04")],
        ["I wonder when he logged in yesterday", daySpan("2026-12-06")],
        [
          "Show when the alarm went off at half past nine last Sunday.",
          "ask bare-hour"
        ],
        ["the first day of the first month in the lunar calendar", "ask unread"]
      ])
    ).toEqual([]);
  });

  it("reads the date before a when about the records or the asker", () => {
    const dates = [
      "yesterday",
      "on Friday",
      "last week",
      "on 3 May 2025",
      "since Tuesday"
    ];
    const clauses = [
      "when he called",
      "when she sent the texts",
      "when they rang",
      "when I asked",
      "when we needed them",
      "when you said"
    ];
    for (const at of CLOCKS)
      for (const date of dates)
        for (const clause of clauses)
          expect(shown(`which cell served it ${date} ${clause}?`, at)).toBe(
            shown(date, at)
          );
  });

  it("names the whole event in the question", () => {
    const events = [
      "while the laptop was being fixed",
      "while his wallet was lost",
      "the day the router was reset",
      "the day the phone was seized",
      "the same day she switched networks",
      "when she started at the bank",
      "when the new number went live",
      "when he moved out",
      "the night the clocks change in spring"
    ];
    for (const event of events)
      for (const lead of ["calls", "Texts"]) {
        const reading = read(`${lead} ${event}`);
        expect(
          reading?.kind === "question" && [reading.reason, reading.words]
        ).toEqual(["event-relative", event]);
      }
  });

  it("asks which date a pointer with nothing before it means", () => {
    for (const text of [
      "texts the month after that March",
      "calls the week after that",
      "texts starting a week before",
      "calls during the week that followed"
    ])
      expect(read(text)?.kind).toBe("question");
  });

  it("does not take a pointer back to a date said for an event", () => {
    for (const day of ["on Monday", "on 3 May 2026", "last Friday"])
      for (const unit of ["day", "week", "month"])
        for (const side of ["after", "before"])
          expect(shown(`Calls ${day} and the ${unit} ${side} that`)).not.toBe(
            "ask event-relative"
          );
  });
});

describe("Named periods, folk times, vague words and eras ask", () => {
  const forms = (words: string): string[] => [
    `calls ${words}`,
    `Texts ${words}?`,
    `${words.charAt(0).toUpperCase()}${words.slice(1)}, who called?`,
    `SHOW LOGINS ${words.toUpperCase()}`
  ];
  const notAsking = (reason: string, words: readonly string[]): string[] =>
    words.flatMap(forms).filter((text) => shown(text) !== `ask ${reason}`);

  it("asks which dates a period known only by name means", () => {
    expect(
      notAsking("named-period", [
        "that winter",
        "that summer",
        "during the quarter close",
        "at the month-end close",
        "during the probation period",
        "during his notice period",
        "within the warranty period",
        "in the grace period",
        "in the spring semester",
        "during the off-season",
        "in tax season",
        "during exam season",
        "in revision week",
        "during Fashion Week",
        "in the busy season",
        "in the Cold War years",
        "in the war years"
      ])
    ).toEqual([]);
  });

  it("leaves a period named as a length or a field alone", () => {
    expect(
      misread([
        ["notice period", "none"],
        ["the warranty period", "none"],
        ["staff with a notice period of two months", "ask unread"]
      ])
    ).toEqual([]);
  });

  it("asks the hours of a folk time on the day that was said", () => {
    const days = [
      ["on Friday", "4 December 2026"],
      ["yesterday", "6 December 2026"],
      ["on Saturday", "5 December 2026"]
    ] as const;
    const times = [
      "at first light",
      "early doors",
      "at home time",
      "at teatime",
      "at elevenses",
      "at brekkie time",
      "at golden hour",
      "after the afternoon nap"
    ];
    const wrong = times.flatMap((time) =>
      days.flatMap(([day, words]) =>
        [
          `calls ${time} ${day}`,
          `${day.charAt(0).toUpperCase()}${day.slice(1)} ${time}, any texts?`
        ].filter((text) => {
          const reading = read(text);
          return (
            reading?.kind !== "question" ||
            reading.reason !== "part-of-day" ||
            !reading.text.includes(`on ${words}`)
          );
        })
      )
    );
    expect(wrong).toEqual([]);
    for (const [text, day] of [
      ["EOD yesterday, who called him?", "6 December 2026"],
      ["COB Friday, which texts came in?", "4 December 2026"],
      ["calls before COB Friday", "4 December 2026"]
    ] as const) {
      const reading = read(text);
      expect(
        reading?.kind === "question" && [
          reading.reason,
          reading.text.includes(`on ${day}`)
        ]
      ).toEqual(["part-of-day", true]);
    }
  });

  it("asks which period a vague word means", () => {
    expect(
      notAsking("vague-period", [
        "in the near future",
        "in the foreseeable future",
        "in a little while",
        "in the meantime",
        "meanwhile",
        "recent stuff only",
        "roughly the start of the decade",
        "mid last year or maybe the spring before",
        "the last five-ish days or so",
        "the last 3ish weeks",
        "a short time ago",
        "a little while back"
      ])
    ).toEqual([]);
  });

  it("asks which period an era or an unknown period word means", () => {
    const wrong = [
      "in the late nineties",
      "in the mid eighties",
      "in the last era",
      "during the convalescence",
      "in the first quadrimester of 2025",
      "from the 1800s",
      "in the late 1990s"
    ]
      .flatMap(forms)
      .filter((text) => read(text)?.kind !== "question");
    expect(wrong).toEqual([]);
    expect(
      misread([
        [
          "calls from people in their thirties last week",
          span("2026-11-30", "2026-12-07", "week")
        ],
        ["calls once in a while", "none"]
      ])
    ).toEqual([]);
  });

  it("reads Laylat al-Qadr and asks about Islamic days when the app says so", () => {
    const names = [
      `Laylat al-Qadr`,
      "Lailat al-Qadr",
      "the Night of Power",
      "Shab-e-Qadr",
      "Ashura",
      "Mawlid"
    ];
    expect(shown("texts on Laylat al-Qadr")).toBe(daySpan("2026-03-16"));
    expect(shown("calls on the Night of Power 2025")).toBe(
      daySpan("2025-03-27")
    );
    for (const name of names) {
      const reading = readText(
        `texts on ${name}`,
        ZONE,
        MONDAY.clock,
        MONDAY.inView,
        { religiousHolidays: "ask" }
      );
      expect(reading?.kind === "question" && reading.reason).toBe("observance");
    }
  });
});

describe("Questions name the real doubt", () => {
  it("names the whole share of a period", () => {
    const shares = [
      "the closing days of last month",
      "the opening weeks of the year",
      "the last third of May",
      "the dying days of this month",
      "the first fifth of next year"
    ];
    for (const share of shares) {
      const reading = read(`calls in ${share}`);
      expect(
        reading?.kind === "question" && [reading.reason, reading.words]
      ).toEqual(["part-of-period", share]);
    }
  });

  it("offers the whole year for a year said alone", () => {
    const templates = [
      (year: number) => `${year} how many of her photos have locations`,
      (year: number) => `${year} Lina call count`,
      (year: number) => `did omar swap sims ${year}`,
      (year: number) => `calls ${year}`,
      (year: number) => `HOW MANY LOGINS ${year}?`
    ];
    for (const year of [2018, 2023, 2024])
      for (const template of templates) {
        const reading = read(template(year));
        expect(
          reading?.kind === "question" && [
            reading.reason,
            reading.options.map(({ start, end }) => `${start} ${end}`)
          ]
        ).toEqual([
          "year-alone",
          [`${local(`${year}-01-01`)} ${local(`${year + 1}-01-01`)}`]
        ]);
      }
    expect(shown("calls in 2024")).toBe(
      span("2024-01-01", "2025-01-01", "year")
    );
    for (const text of [
      "routers with more than 2026 open sessions",
      "a refund of exactly 2024 dollars",
      "the card numbered 2025",
      "uploads of 2026 bytes",
      "accounts with at least 2024 points",
      "Founders' Day 2025",
      "the spring sale 2025",
      "the summer fete 2025",
      "Harvest Festival 2024",
      "texts 2024 era"
    ])
      expect(shown(text)).toBe("ask unread");
    for (const year of [2019, 2026])
      for (const word of ["decade", "years"])
        for (const glue of ["", " "])
          expect(shown(`${year}${glue}${word}`)).toBe("ask unread");
  });

  it("leaves a year beside another date unread", () => {
    for (const day of ["on 9 June", "last Friday", "on the 3rd", "yesterday"])
      for (const source of [
        "from the old handset",
        "on the work phone",
        "via the spare SIM"
      ])
        for (const year of [2019, 2024]) {
          const text = `texts ${day} ${source} ${year}`;
          expect([shown(text), shown(text.toUpperCase())]).toEqual([
            "ask unread",
            "ask unread"
          ]);
        }
  });

  it("says which dates or minutes cannot be read", () => {
    expect(
      misread([
        ["texts last feb 30", "ask invalid-date"],
        ["calls on the leap day of 2027", "ask invalid-date"],
        ["texts on 30 February", "ask invalid-date"],
        ["calls at 4:2X pm", "ask clock-invalid"],
        ["calls at 10:?5", "ask clock-invalid"],
        ["texts at 7:XX on Friday", "ask clock-invalid"],
        ["texts at 11:3_ yesterday", "ask clock-invalid"],
        ["calls on the leap day of 2028", daySpan("2028-02-29")]
      ])
    ).toEqual([]);
  });

  it("asks about a time that repeats as recurring", () => {
    expect(
      misread(
        [
          "weekdays 8 to 4, how many texts",
          "texts at the start of every month",
          "calls every weekday 7-8am last week",
          "texts only on weekends",
          "calls on Fridays",
          "Texts every other Tuesday",
          "CALLS EACH SUNDAY",
          "calls every Monday in May",
          "calls on Fridays in May",
          "logins on weekdays",
          "every evening after 9pm"
        ].map((text) => [text, "ask recurring"] as const)
      )
    ).toEqual([]);
  });

  it("asks about a part of a day left out as an exclusion", () => {
    expect(
      misread(
        [
          "all of Saturday bar 3 to 4pm",
          "any time except 11pm to 1am",
          "Thursday, other than the morning",
          "yesterday excluding the afternoon",
          "Friday apart from lunchtime",
          "calls on Sunday but not the evening",
          "texts last week except 9-10am"
        ].map((text) => [text, "ask exclusion"] as const)
      )
    ).toEqual([]);
  });

  it("asks until when or from when an end was lost", () => {
    expect(
      misread([
        ["from March until, um, I can't recall", "ask until-when"],
        ["from 3pm to... hang on, lost it", "ask until-when"],
        ["from May to... no idea", "ask until-when"],
        ["texts from 2pm until, hmm, I don't remember", "ask until-when"],
        ["Forget the rest, just texts before 2022", "ask from-when"]
      ])
    ).toEqual([]);
  });

  it("asks which period a count or a share with a missing part means", () => {
    expect(
      misread([
        ["the last 9, the unit is cut off", "ask vague-period"],
        ["texts the past 12", "ask vague-period"],
        ["calls a couple of hours before 6pm yesterday", "ask vague-period"],
        ["calls a couple of days before 3 May", "ask vague-period"],
        ["some of the Fridays in May", "ask vague-period"],
        ["one of the evenings last week", "ask vague-period"],
        ["the opening days of last month", "ask part-of-period"],
        ["the early days of last month", "ask part-of-period"],
        ["the last third of May 2025", "ask part-of-period"],
        ["the first weeks of 2025", "ask part-of-period"],
        ["texts in week 3", "ask part-of-period"],
        ["calls in wk 2", "ask part-of-period"],
        ["calls in week 49", span("2026-11-30", "2026-12-07", "week")],
        ["calls a couple of hours ago", hoursBack(MONDAY, 2)],
        ["the first half of 2025", span("2025-01-01", "2025-07-01", "month")]
      ])
    ).toEqual([]);
  });

  it("asks morning or evening for an hour that may be either", () => {
    const offered = (text: string): string[] => {
      const reading = read(text);
      return reading?.kind === "question" && reading.reason === "bare-hour"
        ? reading.options.map(({ start }) => start)
        : [shown(text)];
    };
    expect(offered("half six on Friday")).toEqual([
      local("2026-12-04 06:30"),
      local("2026-12-04 18:30")
    ]);
    expect(offered("half ten on the 3rd of last month")).toEqual([
      local("2026-11-03 10:30"),
      local("2026-11-03 22:30")
    ]);
    for (const [text, early, late] of [
      ["texts 5 to 6 on Saturday", "2026-12-05 05:00", "2026-12-05 17:00"],
      ["calls 7 to 8 yesterday", "2026-12-06 07:00", "2026-12-06 19:00"]
    ] as const)
      expect(offered(text)).toEqual([local(early), local(late)]);
  });

  it("asks which day a clock with no day means", () => {
    expect(
      misread(
        [
          "who called him at 8pm",
          "calls between one and three",
          "calls between two and four",
          "my note just says nine fifteen",
          "the slip says ten thirty",
          "midnight local time",
          "calls at midnight local time"
        ].map((text) => [text, "ask clock-day"] as const)
      )
    ).toEqual([]);
    expect(shown("texts today in UTC")).toBe("ask time-zone");
    expect(shown("midnight local time on Friday")).toBe("ask part-of-period");
  });

  it("asks which way numbers said aloud read", () => {
    const labels = (text: string): string[] => {
      const reading = read(text);
      return reading?.kind === "question" && reading.reason === "numeric-order"
        ? reading.options.map(({ label }) => label)
        : [shown(text)];
    };
    expect(labels("three slash four slash twenty three")).toEqual([
      "3 April 2023",
      "4 March 2023"
    ]);
    expect(labels("four slash five slash twenty four")).toEqual([
      "4 May 2024",
      "5 April 2024"
    ]);
    expect(labels("texts on 05-06-24")).toEqual(["5 June 2024", "6 May 2024"]);
    expect(labels("the note says June twenty two")).toEqual([
      "22 June",
      "June 2022"
    ]);
    expect(labels("the note says March twenty four")).toEqual([
      "24 March",
      "March 2024"
    ]);
    expect(shown("June twenty second")).toBe(daySpan("2026-06-22"));
  });
});

describe("A month that opens the text reads as it does alone", () => {
  it("keeps the month before a plain word", () => {
    for (const at of CLOCKS)
      for (const month of [
        "March",
        "Jan",
        "Mar",
        "January",
        "march",
        "jan",
        "june",
        "august"
      ])
        for (const rest of [
          " from desk 3",
          " on the Pixel 9",
          " to his brother",
          " sales total",
          " calls from Bruno",
          " order 4471"
        ]) {
          expect(shown(month, at)).toMatch(/ month$/);
          expect(shown(month + rest, at)).toBe(shown(month, at));
        }
  });

  it("leaves a name, a verb or another date as it was", () => {
    for (const at of CLOCKS) {
      for (const name of ["Jan", "March", "June", "April"])
        for (const rest of [
          "said no",
          "texted his brother",
          "called her",
          "is on which handset",
          "missed calls",
          "Kowalski calls"
        ])
          expect(shown(`${name} ${rest}`, at)).toBe("none");
      for (const name of ["June", "April", "August"])
        for (const rest of [" to his brother", " from desk 3"])
          expect(shown(name + rest, at)).toBe("none");
      for (const month of ["Jan", "March"])
        expect(shown(`${month} calls last week`, at)).toBe(
          shown("calls last week", at)
        );
    }
  });
});
