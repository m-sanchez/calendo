import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";
import type { Precision, QuestionReason } from "../src";
import { readText } from "./support";

const ZONE = "Europe/Paris";
const MONDAY = {
  clock: new Date("2026-12-07T11:00:00.000Z"),
  inView: {
    start: "2026-11-30T23:00:00.000Z",
    end: "2026-12-07T22:59:59.999Z"
  }
};
const THURSDAY = {
  clock: new Date("2026-10-15T14:45:00.000Z"),
  inView: {
    start: "2026-10-08T22:00:00.000Z",
    end: "2026-10-15T21:59:59.999Z"
  }
};
const CLOCKS = [MONDAY, THURSDAY] as const;
type At = (typeof CLOCKS)[number];

const CARRIERS: readonly ((time: string) => string)[] = [
  (time) => `texts ${time}`,
  (time) => `Pull up her call log ${time}.`,
  (time) => `${time}, which masts did the handset hit?`,
  (time) => `Who did Ilse message ${time}?`,
  (time) => `give me the data sessions ${time} thanks`,
  (time) => `${time}: any roaming events?`
];

const local = (text: string): string =>
  moment
    .tz(
      text,
      ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD HH:mm", "YYYY-MM-DD"],
      true,
      ZONE
    )
    .toISOString();

type Span = readonly [string, string, Precision];
type Want = Span | QuestionReason;

const shown = (text: string, at: At): string => {
  const reading = readText(text, ZONE, at.clock, at.inView);
  if (!reading) return "none";
  return reading.kind === "period"
    ? `${reading.start} ${reading.end} ${reading.precision}`
    : `ask ${reading.reason}`;
};
const wanted = (want: Want): string =>
  typeof want === "string"
    ? `ask ${want}`
    : `${local(want[0])} ${local(want[1])} ${want[2]}`;

const READ: string[] = [];

function rows(cases: readonly (readonly [string, Want, Want?])[]): void {
  for (const [text, monday] of cases)
    if (typeof monday !== "string") READ.push(text);
  it.each(
    cases.map(
      ([text, monday, thursday]) => [text, monday, thursday ?? monday] as const
    )
  )("%s", (text, monday, thursday) => {
    const wrong: string[] = [];
    CLOCKS.forEach((at, index) => {
      const want = wanted(index === 0 ? monday : thursday);
      for (const carrier of CARRIERS) {
        const got = shown(carrier(text), at);
        if (got !== want) wrong.push(`${carrier(text)}: ${got}, want ${want}`);
      }
    });
    expect(wrong).toEqual([]);
  });
}

describe("Today so far, glued", () =>
  rows([
    [
      "today sofar",
      ["2026-12-07 00:00", "2026-12-07 12:00", "minute"],
      ["2026-10-15 00:00", "2026-10-15 16:45", "minute"]
    ],
    [
      "sofar today",
      ["2026-12-07 00:00", "2026-12-07 12:00", "minute"],
      ["2026-10-15 00:00", "2026-10-15 16:45", "minute"]
    ]
  ]));

describe("A clock and now joined by a dash", () =>
  rows([
    [
      "yday noon-now",
      ["2026-12-06 12:00", "2026-12-07 12:00", "minute"],
      ["2026-10-14 12:00", "2026-10-15 16:45", "minute"]
    ],
    [
      "yesterday 14:00 - now",
      ["2026-12-06 14:00", "2026-12-07 12:00", "minute"],
      ["2026-10-14 14:00", "2026-10-15 16:45", "minute"]
    ],
    [
      "today 9am–now",
      ["2026-12-07 09:00", "2026-12-07 12:00", "minute"],
      ["2026-10-15 09:00", "2026-10-15 16:45", "minute"]
    ]
  ]));

describe("Since the end of a unit starts when the unit is over", () =>
  rows([
    [
      "since the end of last year",
      ["2026-01-01", "2026-12-08", "day"],
      ["2026-01-01", "2026-10-16", "day"]
    ],
    [
      "since the end of last month",
      ["2026-12-01", "2026-12-08", "day"],
      ["2026-10-01", "2026-10-16", "day"]
    ],
    [
      "since the end of last quarter",
      ["2026-10-01", "2026-12-08", "day"],
      ["2026-10-01", "2026-10-16", "day"]
    ],
    [
      "since end of last week",
      ["2026-12-07", "2026-12-08", "day"],
      ["2026-10-12", "2026-10-16", "day"]
    ]
  ]));

describe("A dictated number before am or pm", () =>
  rows([
    [
      "from for PM to six PM yesterday",
      ["2026-12-06 16:00", "2026-12-06 18:00", "minute"],
      ["2026-10-14 16:00", "2026-10-14 18:00", "minute"]
    ],
    [
      "yesterday from fore pm to 6pm",
      ["2026-12-06 16:00", "2026-12-06 18:00", "minute"],
      ["2026-10-14 16:00", "2026-10-14 18:00", "minute"]
    ],
    [
      "between to pm and 5pm yesterday",
      ["2026-12-06 14:00", "2026-12-06 17:00", "minute"],
      ["2026-10-14 14:00", "2026-10-14 17:00", "minute"]
    ]
  ]));

describe("A length ago pinned to the day or the date", () =>
  rows([
    [
      "a month back to the date",
      ["2026-11-07", "2026-11-08", "day"],
      ["2026-09-15", "2026-09-16", "day"]
    ],
    [
      "a month ago to the day",
      ["2026-11-07", "2026-11-08", "day"],
      ["2026-09-15", "2026-09-16", "day"]
    ],
    [
      "a year ago to the very day",
      ["2025-12-07", "2025-12-08", "day"],
      ["2025-10-15", "2025-10-16", "day"]
    ],
    [
      "exactly a month ago",
      ["2026-11-07", "2026-11-08", "day"],
      ["2026-09-15", "2026-09-16", "day"]
    ],
    [
      "three months back to the day",
      ["2026-09-07", "2026-09-08", "day"],
      ["2026-07-15", "2026-07-16", "day"]
    ]
  ]));

describe("Two instants joined by and are separate, not a range", () =>
  rows([
    ["yesterday 8 AM and today 8 AM only", "several-dates"],
    ["yesterday 8am and today 8am", "several-dates"],
    ["9:00 on 3 May 2026 and 9:00 on 4 May 2026", "several-dates"],
    [
      "between yesterday 8 AM and today 8 AM",
      ["2026-12-06 08:00", "2026-12-07 08:00", "minute"],
      ["2026-10-14 08:00", "2026-10-15 08:00", "minute"]
    ]
  ]));

describe("A new year or a Christmas of another calendar is read by that calendar, or asked about", () =>
  rows([
    ["Chinese New Year 2025", ["2025-01-29", "2025-01-30", "day"]],
    ["on Chinese New Year's Day 2025", ["2025-01-29", "2025-01-30", "day"]],
    ["Lunar New Year's Eve 2025", "named-period"],
    ["Orthodox Christmas Day 2025", "named-period"],
    ["on New Year's Day 2025", ["2025-01-01", "2025-01-02", "day"]]
  ]));

describe("Working days with no working week configured are asked about", () =>
  rows([
    ["the first business day after New Year's Day 2026", "part-of-period"],
    ["the last working day before Christmas Day 2025", "part-of-period"],
    ["two business days after 3 May 2026", "part-of-period"]
  ]));

describe("The weekend of a weekday date is asked about", () => {
  rows([
    ["the weekend of 10 June 2025", "weekend"],
    ["over the weekend of Wednesday 3 June 2026", "weekend"],
    ["the weekend of 2025-06-10", "weekend"],
    ["the weekend of 6 June 2026", ["2026-06-06", "2026-06-08", "day"]]
  ]);
  it("offers the weekend before and the weekend after", () => {
    const reading = readText(
      "the weekend of 10 June 2025",
      ZONE,
      MONDAY.clock,
      MONDAY.inView
    );
    expect(
      reading?.kind === "question" &&
        reading.options.map((option) => [option.label, option.start])
    ).toEqual([
      ["the weekend of 7 June 2025", local("2025-06-07")],
      ["the weekend of 14 June 2025", local("2025-06-14")]
    ]);
  });
});

describe("A weekday that may be a name is asked about", () =>
  rows([
    ["Friday's device list", "name-or-day"],
    ["Monday's phone number", "name-or-day"],
    ["Sunday's new handset", "name-or-day"],
    [
      "Friday's calls",
      ["2026-12-04", "2026-12-05", "day"],
      ["2026-10-09", "2026-10-10", "day"]
    ]
  ]));

describe("Named days with a fixed date", () =>
  rows([
    ["St Patrick's Day 2025", ["2025-03-17", "2025-03-18", "day"]],
    ["Juneteenth 2025", ["2025-06-19", "2025-06-20", "day"]],
    ["Bastille Day 2024", ["2024-07-14", "2024-07-15", "day"]],
    ["ANZAC Day 2025", ["2025-04-25", "2025-04-26", "day"]],
    ["Australia Day 2026", ["2026-01-26", "2026-01-27", "day"]],
    ["Waitangi Day 2025", ["2025-02-06", "2025-02-07", "day"]],
    ["Earth Day 2025", ["2025-04-22", "2025-04-23", "day"]],
    ["Epiphany 2024", ["2024-01-06", "2024-01-07", "day"]],
    ["the first day of Kwanzaa 2024", ["2024-12-26", "2024-12-27", "day"]],
    ["leap day 2024", ["2024-02-29", "2024-03-01", "day"]],
    ["India's Independence Day 2025", ["2025-08-15", "2025-08-16", "day"]],
    ["India's Republic Day 2026", ["2026-01-26", "2026-01-27", "day"]],
    ["Gandhi Jayanti 2025", ["2025-10-02", "2025-10-03", "day"]],
    ["on St Patrick's Day", ["2026-03-17", "2026-03-18", "day"]],
    ["on Juneteenth", ["2026-06-19", "2026-06-20", "day"]],
    ["on Gandhi Jayanti", ["2026-10-02", "2026-10-03", "day"]],
    ["on leap day", ["2024-02-29", "2024-03-01", "day"]],
    ["the first day of Kwanzaa", ["2025-12-26", "2025-12-27", "day"]],
    ["on Independence Day", "country"]
  ]));

describe("The next N whole units", () =>
  rows([
    [
      "next 2 full calendar months",
      ["2027-01-01", "2027-03-01", "month"],
      ["2026-11-01", "2027-01-01", "month"]
    ],
    [
      "the next 3 complete weeks",
      ["2026-12-14", "2027-01-04", "week"],
      ["2026-10-19", "2026-11-09", "week"]
    ]
  ]));

describe("A length multiplied", () =>
  rows([
    [
      "the last 14x24hrs",
      ["2026-11-23 12:00", "2026-12-07 12:00", "minute"],
      ["2026-10-01 16:45", "2026-10-15 16:45", "minute"]
    ],
    [
      "the past 2 x 12 hours",
      ["2026-12-06 12:00", "2026-12-07 12:00", "minute"],
      ["2026-10-14 16:45", "2026-10-15 16:45", "minute"]
    ]
  ]));

describe("A weekday of a week counted from now, and before a fixed day", () =>
  rows([
    [
      "Monday of the week 2 weeks from now",
      ["2026-12-21", "2026-12-22", "day"],
      ["2026-10-26", "2026-10-27", "day"]
    ],
    [
      "Friday of the week 3 weeks from now",
      ["2027-01-01", "2027-01-02", "day"],
      ["2026-11-06", "2026-11-07", "day"]
    ],
    [
      "last Tuesday before New Year's Day 2026",
      ["2025-12-30", "2025-12-31", "day"]
    ]
  ]));

describe("A period with a contrast after it", () =>
  rows([
    [
      "last week, not this week",
      ["2026-11-30", "2026-12-07", "week"],
      ["2026-10-05", "2026-10-12", "week"]
    ],
    ["in January, not February", ["2026-01-01", "2026-02-01", "month"]],
    [
      "yesterday, not today",
      ["2026-12-06", "2026-12-07", "day"],
      ["2026-10-14", "2026-10-15", "day"]
    ]
  ]));

describe("Two lengths ago, midnight this morning, on or after", () =>
  rows([
    [
      "from 7 to 5 hours ago",
      ["2026-12-07 05:00", "2026-12-07 07:00", "minute"],
      ["2026-10-15 09:45", "2026-10-15 11:45", "minute"]
    ],
    [
      "the first ten minutes after midnight this morning",
      ["2026-12-07 00:00", "2026-12-07 00:10", "minute"],
      ["2026-10-15 00:00", "2026-10-15 00:10", "minute"]
    ],
    [
      "on or after 1 June 2024",
      ["2024-06-01", "2026-12-08", "day"],
      ["2024-06-01", "2026-10-16", "day"]
    ]
  ]));

describe("Trailing periods, day numbers, ten-day periods and seconds", () =>
  rows([
    [
      "TTM",
      ["2025-12-07", "2026-12-08", "day"],
      ["2025-10-15", "2026-10-16", "day"]
    ],
    [
      "the second ten-day period of June 2025",
      ["2025-06-11", "2025-06-21", "day"]
    ],
    [
      "the third ten-day period of June 2025",
      ["2025-06-21", "2025-07-01", "day"]
    ],
    ["day 123 of 2024", ["2024-05-02", "2024-05-03", "day"]],
    [
      "the nineties of the twentieth century",
      ["1990-01-01", "2000-01-01", "year"]
    ],
    [
      "a sec ago",
      ["2026-12-07 11:59:59", "2026-12-07 12:00:00", "second"],
      ["2026-10-15 16:44:59", "2026-10-15 16:45:00", "second"]
    ]
  ]));

describe("Forms that are asked about", () =>
  rows([
    ["the last 5 milliseconds", "part-of-period"],
    ["the last 10 ticks", "part-of-period"],
    ["the second tertial of 2025", "part-of-period"],
    ["the last 90s", "part-of-period"],
    ["T+2", "event-relative"],
    ["T minus 5 minutes from now", "event-relative"],
    ["the prior 72-hour window", "event-relative"],
    ["by EOD", "part-of-day"],
    ["by COP", "part-of-day"],
    ["on 11.12", "numeric-order"]
  ]));

const HOUR_WORDS =
  "one two three four five six seven eight nine ten eleven twelve".split(" ");
const MINUTE_WORDS: readonly (readonly [string, number])[] = [
  ["oh one", 1],
  ["oh five", 5],
  ["fifteen", 15],
  ["thirty", 30],
  ["forty-five", 45]
];
const minuteSpan = (day: string, hour: number, minute: number): Span => {
  const start = moment
    .tz(`${day} 00:00`, "YYYY-MM-DD HH:mm", ZONE)
    .add(hour, "hours")
    .add(minute, "minutes");
  return [
    start.format("YYYY-MM-DD HH:mm"),
    start.clone().add(1, "minute").format("YYYY-MM-DD HH:mm"),
    "minute"
  ];
};
const dayOf = (at: At, days: number): string =>
  moment.tz(at.clock, ZONE).add(days, "days").format("YYYY-MM-DD");

describe("A spoken clock time with am, pm or pee em is read whole", () =>
  rows(
    HOUR_WORDS.flatMap((hour, index) =>
      MINUTE_WORDS.flatMap(([words, minute]) =>
        (["pee em", "am"] as const).map((meridiem) => {
          const value = ((index + 1) % 12) + (meridiem === "am" ? 0 : 12);
          return [
            `${hour} ${words} ${meridiem} yesterday`,
            minuteSpan(dayOf(MONDAY, -1), value, minute),
            minuteSpan(dayOf(THURSDAY, -1), value, minute)
          ] as const;
        })
      )
    )
  ));

describe("A spoken clock last night: an evening hour is yesterday, an hour after midnight is today", () =>
  rows(
    HOUR_WORDS.flatMap((hour, index) =>
      (["oh one", "thirty"] as const).flatMap((words) => {
        const value = index + 1;
        if (value === 12 || value === 5) return [];
        const minute = words === "oh one" ? 1 : 30;
        const evening = value >= 6;
        const span = (at: At): Span =>
          minuteSpan(
            dayOf(at, evening ? -1 : 0),
            evening ? value + 12 : value,
            minute
          );
        return [
          [`${hour} ${words} last night`, span(MONDAY), span(THURSDAY)] as const
        ];
      })
    )
  ));

describe("Labels and periods use the same zone data", () =>
  it.each(["America/Asuncion", "America/Coyhaique"])("%s", (zone) => {
    const reading = readText(
      "yesterday",
      zone,
      new Date("2026-07-14T15:00:00.000Z")
    );
    expect(
      reading?.kind === "period" && [
        reading.label,
        reading.local.start,
        reading.local.end
      ]
    ).toEqual([
      "13 Jul 2026",
      "2026-07-13T00:00:00-03:00",
      "2026-07-14T00:00:00-03:00"
    ]);
  }));

const opening = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);
const FOLLOWERS: readonly ((time: string) => string)[] = [
  (time) => `${opening(time)} SHOW UNIQUE CUSTOMERS`,
  (time) => `${opening(time)} Karim called someone new, who?`,
  (time) => `${opening(time)} show all orders`
];

describe("Every wording that reads keeps its reading at the start of a sentence, whatever follows it", () =>
  it.each(READ.map((text) => [text] as const))("%s", (text) => {
    const wrong: string[] = [];
    for (const at of CLOCKS)
      for (const follow of FOLLOWERS)
        if (shown(follow(text), at) !== shown(text, at))
          wrong.push(`${follow(text)}: ${shown(follow(text), at)}`);
    expect(wrong).toEqual([]);
  }));
