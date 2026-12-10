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

const CARRIERS: readonly ((time: string) => string)[] = [
  (time) => `orders ${time}`,
  (time) => `Which tickets were opened ${time}?`,
  (time) => `${time}: list the failed payments`,
  (time) => `show me the server errors ${time} please`,
  (time) => `How many parcels went out ${time}?`,
  (time) => `${time}, any refunds?`,
  (time) => `export the meeting notes ${time} as a pdf`,
  (time) => `did anyone log in ${time}`
];
const carried = (index: number, time: string): string =>
  CARRIERS[index % CARRIERS.length](time);

const nextDay = (day: string): string =>
  moment.tz(day, ZONE).add(1, "day").format("YYYY-MM-DD");
const dayOf = (at: At, days: number): string =>
  moment.tz(at.clock, ZONE).add(days, "days").format("YYYY-MM-DD");
const plusMinutes = (minute: string, count: number): string =>
  moment
    .tz(minute, "YYYY-MM-DD HH:mm", ZONE)
    .add(count, "minutes")
    .format("YYYY-MM-DD HH:mm");

describe("A clock range after a day written in digits ends at the second clock", () => {
  const days = ["2026-11-23", "2026-10-04", "2025-02-28", "2026-12-07"];
  const pairs = [
    ["07:30", "09:00"],
    ["13:15", "14:15"],
    ["20:00", "22:00"],
    ["00:05", "06:40"],
    ["16:45", "17:10"],
    ["09:00", "17:00"]
  ] as const;
  const joiners = [
    "-",
    " - ",
    "–",
    " to ",
    " until ",
    " til ",
    " till ",
    " through ",
    " thru "
  ];
  it.each(joiners.map((joiner) => [joiner] as const))(
    "joined by %p",
    (joiner) => {
      let index = 0;
      const cases: [string, string][] = [];
      for (const day of days)
        for (const [first, last] of pairs)
          for (const lead of ["", "from ", "on "])
            cases.push([
              carried(index++, `${lead}${day} ${first}${joiner}${last}`),
              span(`${day} ${first}`, `${day} ${last}`, "minute")
            ]);
      for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
    }
  );

  it("between the first clock and the second", () => {
    const cases = days.flatMap((day, index) =>
      pairs.map(
        ([first, last]) =>
          [
            carried(index, `between ${day} ${first} and ${last}`),
            span(`${day} ${first}`, `${day} ${last}`, "minute")
          ] as const
      )
    );
    expect(misread(cases)).toEqual([]);
  });

  it("an end earlier than the start is on the next day, as in any clock range", () => {
    const cases = days.flatMap((day, index) =>
      [
        ["22:00", "02:00"],
        ["23:30", "00:15"],
        ["18:45", "07:00"]
      ].map(
        ([first, last]) =>
          [
            carried(index, `${day} ${first}-${last}`),
            span(`${day} ${first}`, `${nextDay(day)} ${last}`, "minute")
          ] as const
      )
    );
    expect(misread(cases)).toEqual([]);
  });

  it("both ends written with their day stop at the start of the second minute", () => {
    const cases = days.flatMap((day, index) =>
      pairs.flatMap(([first, last]) => [
        [
          carried(index, `from ${day} ${first} to ${day} ${last}`),
          span(`${day} ${first}`, `${day} ${last}`, "minute")
        ] as const,
        [
          carried(index + 1, `between ${day}T${first} and ${day}T${last}`),
          span(`${day} ${first}`, `${day} ${last}`, "minute")
        ] as const
      ])
    );
    expect(misread(cases)).toEqual([]);
  });

  it("an end written to the second or with a zone is an exact instant, and stays included", () => {
    const cases = days.flatMap((day, index) =>
      pairs.flatMap(([first, last]) => [
        [
          carried(index, `${day} ${first}:00-${last}:30`),
          span(`${day} ${first}:00`, `${day} ${last}:31`, "second")
        ] as const,
        [
          carried(index + 1, `from ${day}T${first}Z to ${day}T${last}Z`),
          `${moment.utc(`${day} ${first}`, "YYYY-MM-DD HH:mm").toISOString()} ${moment
            .utc(`${day} ${last}`, "YYYY-MM-DD HH:mm")
            .add(1, "minute")
            .toISOString()} minute`
        ] as const
      ])
    );
    expect(misread(cases)).toEqual([]);
  });
});

const MONTH_FORMS: readonly (readonly [number, string, string])[] = [
  [1, "jan", "january"],
  [2, "feb", "february"],
  [3, "mar", "march"],
  [4, "apr", "april"],
  [5, "may", "may"],
  [6, "jun", "june"],
  [7, "jul", "july"],
  [8, "aug", "august"],
  [9, "sept", "september"],
  [10, "oct", "october"],
  [11, "nov", "november"],
  [12, "dec", "december"]
];
const twoDigits = (value: number): string => String(value).padStart(2, "0");
const monthSpan = (year: number, month: number): string => {
  const first = `${year}-${twoDigits(month)}-01`;
  return span(
    first,
    moment.tz(first, ZONE).add(1, "month").format("YYYY-MM-DD"),
    "month"
  );
};
const daySpan = (year: number, month: number, day: number): string => {
  const first = `${year}-${twoDigits(month)}-${twoDigits(day)}`;
  return span(first, nextDay(first), "day");
};

describe("A year glued to a month is that month", () => {
  const years = [2019, 2023, 2025, 2026, 2027];
  const glued: readonly ((year: number, month: string) => string)[] = [
    (year, month) => `${year}${month}`,
    (year, month) => `${year}-${month}`,
    (year, month) => `${year}/${month}`,
    (year, month) => `${year}.${month}`,
    (year, month) => `${month}${year}`,
    (year, month) => `${month}-${year}`,
    (year, month) => `${month}/${year}`
  ];
  const lettering: readonly ((word: string) => string)[] = [
    (word) => word,
    (word) => word.toUpperCase(),
    (word) => word[0].toUpperCase() + word.slice(1)
  ];
  it.each(MONTH_FORMS.map((form) => [form[2], form] as const))(
    "%s",
    (_name, [month, short, long]) => {
      let index = 0;
      const cases: [string, string][] = [];
      for (const year of years)
        for (const [at, write] of glued.entries())
          for (const word of [short, long])
            for (const lead of ["", "in ", "for "])
              cases.push([
                carried(
                  index++,
                  `${lead}${write(year, lettering[(at + year) % 3](word))}`
                ),
                monthSpan(year, month)
              ]);
      expect(misread(cases)).toEqual([]);
    }
  );

  it("a day glued after the month is that day", () => {
    let index = 0;
    const cases: [string, string][] = [];
    for (const [month, short, long] of MONTH_FORMS)
      for (const day of [1, 3, 9, 15, 28])
        for (const write of [
          (year: number, word: string) => `${year}${word}${day}`,
          (year: number, word: string) => `${year}${word}${twoDigits(day)}`,
          (year: number, word: string) => `${year}-${word}-${day}`,
          (year: number, word: string) => `${year}/${word}/${twoDigits(day)}`
        ])
          for (const word of index % 2 ? [short] : [long]) {
            const year = years[index % years.length];
            cases.push([
              carried(index++, `on ${write(year, word)}`),
              daySpan(year, month, day)
            ]);
          }
    for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
  });

  it("two glued days or months make a range", () => {
    const cases: [string, string][] = [];
    for (const [index, [month, short]] of MONTH_FORMS.entries()) {
      const year = years[index % years.length];
      const first = `${year}-${twoDigits(month)}-02`;
      const last = `${year}-${twoDigits(month)}-09`;
      cases.push(
        [
          carried(index, `${year}${short}2-${year}${short}9`),
          span(first, nextDay(last), "day")
        ],
        [
          carried(index + 1, `from ${year}${short}02 to ${year}${short}09`),
          span(first, nextDay(last), "day")
        ]
      );
      if (month < 12) {
        const [, next] = MONTH_FORMS[month];
        cases.push([
          carried(index + 2, `between ${year}${short} and ${year}${next}`),
          span(
            `${year}-${twoDigits(month)}-01`,
            moment
              .tz(`${year}-${twoDigits(month)}-01`, ZONE)
              .add(2, "months")
              .format("YYYY-MM-DD"),
            "month"
          )
        ]);
      }
    }
    expect(misread(cases)).toEqual([]);
  });

  it.each([
    "2026decade",
    "2025marching",
    "2024junebug",
    "the container JUL-2026-08",
    "2023decimal places"
  ])("%s is not a month", (text) => {
    expect(read(text)?.kind).not.toBe("period");
  });
});

describe("From a clock time right after one record is that minute", () => {
  const records = [
    "the message",
    "that email",
    "her call",
    "the bank transfer",
    "my last payment",
    "the support ticket",
    "a text",
    "the voicemail",
    "this invoice",
    "the delivery scan"
  ];
  const times: readonly (readonly [string, (at: At) => string])[] = [
    ["quarter to seven this morning", (at) => `${dayOf(at, 0)} 06:45`],
    ["ten past three this afternoon", (at) => `${dayOf(at, 0)} 15:10`],
    ["five past nine this morning", (at) => `${dayOf(at, 0)} 09:05`],
    ["half past eight yesterday evening", (at) => `${dayOf(at, -1)} 20:30`],
    ["twenty to eleven last night", (at) => `${dayOf(at, -1)} 22:40`],
    ["06:45 this morning", (at) => `${dayOf(at, 0)} 06:45`],
    ["14:30 yesterday", (at) => `${dayOf(at, -1)} 14:30`],
    ["9.15am on 3 December 2025", () => "2025-12-03 09:15"]
  ];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `Find ${said}.`,
    (said) => `who answered ${said}?`,
    (said) => `${said}, is it still there`,
    (said) => `pls pull up ${said} again`
  ];
  it.each(times.map(([time, minute]) => [time, minute] as const))(
    "from %s",
    (time, minute) => {
      for (const at of CLOCKS) {
        const cases = records.map(
          (record, index) =>
            [
              frames[index % frames.length](`${record} from ${time}`),
              span(minute(at), plusMinutes(minute(at), 1), "minute")
            ] as const
        );
        expect(misread(cases, at)).toEqual([]);
      }
    }
  );

  it("records in the plural, or a state that goes on, start a range to the end of that day", () => {
    const cases = times.flatMap(([time, minute]) => {
      const start = minute(MONDAY);
      const end = nextDay(start.slice(0, 10));
      return [
        [`the messages from ${time}`, span(start, end, "minute")],
        [`calls from ${time}`, span(start, end, "minute")],
        [`he was online from ${time}`, span(start, end, "minute")]
      ] as const;
    });
    expect(misread(cases)).toEqual([]);
  });
});

describe("A length named after what lasts it, starting or ending on a day, is exactly that length", () => {
  const lengths: readonly (readonly [
    string,
    number,
    moment.unitOfTime.Base
  ])[] = [
    ["four-week", 4, "week"],
    ["4 week", 4, "week"],
    ["twelve-month", 12, "month"],
    ["12-month", 12, "month"],
    ["90-day", 90, "day"],
    ["two-week", 2, "week"],
    ["six-month", 6, "month"],
    ["3 day", 3, "day"],
    ["18-month", 18, "month"]
  ];
  const things = [
    "accounting period",
    "notice period",
    "billing cycle",
    "sprint",
    "free trial",
    "trip",
    "fiscal year",
    "financial year",
    "subscription",
    "contract"
  ];
  const days = ["2 November 2026", "1 January 2024", "15 March 2025"];
  const iso = (day: string): string =>
    moment.tz(day, "D MMMM YYYY", true, ZONE).format("YYYY-MM-DD");
  const starts = [
    "starting",
    "beginning",
    "commencing",
    "that began on",
    "which started on"
  ];
  const ends = ["ending", "that ended on", "which finished on"];

  it.each(lengths.map((length) => [length[0], length] as const))(
    "%s",
    (_said, [said, count, unit]) => {
      let index = 0;
      const cases: [string, string][] = [];
      for (const [at, thing] of things.entries())
        for (const day of days) {
          const first = iso(day);
          const start = starts[(at + index) % starts.length];
          const end = ends[(at + index) % ends.length];
          const article = index % 2 ? "the" : "a";
          cases.push(
            [
              carried(index++, `${article} ${said} ${thing} ${start} ${day}`),
              span(
                first,
                moment.tz(first, ZONE).add(count, unit).format("YYYY-MM-DD"),
                "day"
              )
            ],
            [
              carried(index++, `${article} ${said} ${thing} ${end} ${day}`),
              span(
                moment
                  .tz(first, ZONE)
                  .add(1, "day")
                  .subtract(count, unit)
                  .format("YYYY-MM-DD"),
                nextDay(first),
                "day"
              )
            ]
          );
        }
      expect(misread(cases)).toEqual([]);
    }
  );

  it("a day counted from today works the same", () => {
    const cases = things.map(
      (thing, index) =>
        [
          carried(index, `the 90-day ${thing} ending yesterday`),
          span(dayOf(MONDAY, -90), dayOf(MONDAY, 0), "day")
        ] as const
    );
    expect(misread(cases)).toEqual([]);
  });

  it.each([
    ["a 2-day course", "none"],
    ["texts about the 3-month contract", "none"]
  ])("%s with no start or end is a duration", (text, want) => {
    expect(shown(text)).toBe(want);
  });

  it("a length before a noun that does not last it is not read as that length", () => {
    const window = span("2026-03-01 00:00", "2026-03-02 16:00", "minute");
    for (const text of [
      "we moved to a 40-hour week starting 1 March 2026",
      "the 40-hour working week starting 1 March 2026"
    ])
      expect(shown(text)).not.toBe(window);
  });
});

describe("A name after a naming word, or the title of a thing, is never a date", () => {
  const titles = [
    "The Last Seven Days",
    "Around the World in 80 Days",
    "Tomorrow",
    "Next Week",
    "Friday",
    "Yesterday's News",
    "The First Monday of May",
    "Q3 2025",
    "Summer of 2024",
    "Three Days Ago"
  ];
  const naming: readonly ((title: string) => string)[] = [
    (title) => `the folder named ${title}`,
    (title) => `the report titled ${title}`,
    (title) => `a project codenamed ${title}`,
    (title) => `the document entitled ${title}`,
    (title) => `a playlist called ${title}`,
    (title) => `the band nicknamed ${title}`,
    (title) => `the file called ${title}`
  ];
  const sentences: readonly ((said: string) => string)[] = [
    (said) => `Show ${said}.`,
    (said) => `Who edited ${said}?`,
    (said) => `find ${said} and send it to Karim`
  ];
  it.each(titles.map((title) => [title] as const))(
    "%s after a naming word",
    (title) => {
      const read = naming.flatMap((frame, index) => {
        const text = sentences[index % sentences.length](frame(title));
        return shown(text) === "none" ? [] : [`${text}: ${shown(text)}`];
      });
      expect(read).toEqual([]);
    }
  );

  it.each(["Friday", "May", "Monday", "Noon", "April", "Christmas"])(
    "the name %s after a surname or a first name",
    (name) => {
      for (const said of [
        `customers whose surname is ${name}`,
        `staff with the last name ${name}`,
        `the guest whose first name was ${name}`
      ])
        for (const sentence of sentences)
          expect(shown(sentence(said))).toBe("none");
    }
  );

  it.each([
    "The Last Seven Days",
    "Around the World in 80 Days",
    "Tomorrow",
    "Next Week's Plan",
    "Yesterday's News"
  ])("%s as the title of a thing", (title) => {
    for (const thing of ["the folder", "the document", "the project"])
      for (const sentence of sentences)
        expect(shown(sentence(`${thing} ${title}`))).toBe("none");
  });

  it("a real date elsewhere in the sentence still reads", () => {
    const lastWeek = span("2026-11-30", "2026-12-07", "week");
    const yesterday = span(dayOf(MONDAY, -1), dayOf(MONDAY, 0), "day");
    const cases = titles.flatMap((title, index) => [
      [`${naming[index % naming.length](title)} from last week`, lastWeek],
      [
        `who edited ${naming[(index + 1) % naming.length](title)} yesterday`,
        yesterday
      ],
      [`customers whose surname is ${title} who paid last week`, lastWeek]
    ]) as [string, string][];
    expect(misread(cases)).toEqual([]);
  });

  it.each([
    ["the report May 2025", span("2025-05-01", "2025-06-01", "month")],
    ["the folder Q3 2025", span("2025-07-01", "2025-10-01", "month")],
    ["the project Friday", span("2026-12-04", "2026-12-05", "day")]
  ])("%s keeps its date, which has no title capital", (text, want) => {
    expect(shown(text)).toBe(want);
  });

  it.each([
    "SHOW THE PROJECT CODENAMED TOMORROW",
    "show the project codenamed tomorrow",
    "list the files named yesterday"
  ])("%s, in one letter case, names one word", (text) => {
    expect(shown(text)).toBe("none");
  });

  it("a title stops before a date after its small words", () => {
    const friday = span("2026-12-04", "2026-12-05", "day");
    expect(
      misread([
        ["the document The Last Seven Days on Friday", friday],
        ["the report titled Budget on Friday", friday],
        ["the project Tomorrow on Friday", friday],
        [
          "the report May 2025 on the Pixel 9",
          span("2025-05-01", "2025-06-01", "month")
        ],
        [
          "the folder Q3 2025 on the Pixel 9",
          span("2025-07-01", "2025-10-01", "month")
        ]
      ])
    ).toEqual([]);
  });

  it.each([
    "the report May 2025 Tokyo time",
    "the project Friday Tokyo time",
    "the folder Q3 2025 New York time"
  ])("%s keeps the city as a zone", (text) => {
    expect(read(text)?.kind).toBe("question");
  });
});
