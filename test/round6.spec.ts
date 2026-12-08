import { describe, expect, it } from "@jest/globals";
import type { Precision, QuestionReason } from "../src";
import { readText } from "./support";

/** Monday 7 December 2026, 12:00 in Paris, with 1 to 7 December in view. */
const CLOCK = new Date("2026-12-07T11:00:00.000Z");
const IN_VIEW = {
  start: "2026-11-30T23:00:00.000Z",
  end: "2026-12-07T22:59:59.999Z"
};

type Expected =
  | {
      readonly from: string;
      readonly to: string;
      readonly precision: Precision;
    }
  | { readonly ask: QuestionReason }
  | "none";

const outcome = (text: string): Expected => {
  const reading = readText(text, "Europe/Paris", CLOCK, IN_VIEW);
  if (!reading) return "none";
  if (reading.kind === "question") return { ask: reading.reason };
  return {
    from: reading.start,
    to: reading.end,
    precision: reading.precision
  };
};

const check = (rows: readonly (readonly [string, Expected])[]) =>
  it.each(rows.map(([text, expected]) => [text, expected] as const))(
    "%s",
    (text, expected) => expect(outcome(text)).toEqual(expected)
  );

describe("Every time word in the sentence is used or explained", () => {
  check([
    ["Calls on 3 May 2026 and the week after that", { ask: "unread" }],
    ["Texts from yesterday, plus the two days before", { ask: "unread" }]
  ]);
});

describe("A unit used as a noun, an adjective or an amount is not a date", () => {
  check([
    ["Give me a minute, which SIM did he use?", "none"],
    ["Was the 48-hour pass ever used on this line?", "none"],
    ["Twice a month, who rings him from abroad?", "none"],
    ["Sessions with more than an hour of video streaming", "none"],
    ["Is the three-year-old tablet still paired?", "none"],
    ["The battery warranty is 24 months, which handset is it?", "none"],
    ["Calls to May Larkspur from the office line", "none"],
    ["Calls lasting for 3 minutes or more", "none"],
    ["Data use of 12.45 GB on the spare SIM", "none"]
  ]);
});

describe("This time on another day", () => {
  check([
    [
      "Where was he this time last month?",
      {
        from: "2026-11-07T11:00:00.000Z",
        to: "2026-11-07T11:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Messages since this time yesterday",
      {
        from: "2026-12-06T11:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls a fortnight ago at this time",
      {
        from: "2026-11-23T11:00:00.000Z",
        to: "2026-11-23T11:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "At the same minute as now, three days ago, was he online?",
      {
        from: "2026-12-04T11:00:00.000Z",
        to: "2026-12-04T11:01:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A window with its start or end named", () => {
  check([
    [
      "Logins in the last two hours of yesterday",
      {
        from: "2026-12-06T21:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Pings in the first 30 minutes of 2 March 2026",
      {
        from: "2026-03-01T23:00:00.000Z",
        to: "2026-03-01T23:30:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("Until a clock time on a day", () => {
  check([
    [
      "Calls up to 9am on 2 March 2026",
      {
        from: "2026-03-01T23:00:00.000Z",
        to: "2026-03-02T08:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A timestamp with seconds", () => {
  check([
    [
      "Sessions from 10:00:05 to 10:00:09 on 3 March 2026",
      {
        from: "2026-03-03T09:00:05.000Z",
        to: "2026-03-03T09:00:10.000Z",
        precision: "second"
      }
    ]
  ]);
});

describe("Now and today as an end", () => {
  check([
    [
      "Texts from the start of last month up to now",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls between 9am today and now",
      {
        from: "2026-12-07T08:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Logins so far today",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "New contacts this year to date",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A zone by name before the clock", () => {
  check([
    [
      "Where was he at UTC 08:30 on 3 March 2026?",
      {
        from: "2026-03-03T08:30:00.000Z",
        to: "2026-03-03T08:31:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A correction said in the question", () => {
  check([
    [
      "Calls this morning at ten, sorry, ten fifteen",
      {
        from: "2026-12-07T09:15:00.000Z",
        to: "2026-12-07T09:16:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Texts five days ago, no wait, six days ago",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("Spoken and sound-alike years", () => {
  check([
    [
      "Calls on 9 May two thousand and for",
      {
        from: "2004-05-08T22:00:00.000Z",
        to: "2004-05-09T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on March second twenty eighteen",
      {
        from: "2018-03-01T23:00:00.000Z",
        to: "2018-03-02T23:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("A range whose end points back to its start", () => {
  check([
    [
      "Calls from the second Tuesday of last month through the Friday that follows",
      {
        from: "2026-11-09T23:00:00.000Z",
        to: "2026-11-13T23:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("Ago on the same date", () => {
  check([
    [
      "Calls two months ago on this same day",
      {
        from: "2026-10-06T22:00:00.000Z",
        to: "2026-10-07T22:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("A range of days with the month first and a year", () => {
  check([
    [
      "Calls aug 3-9 2025",
      {
        from: "2025-08-02T22:00:00.000Z",
        to: "2025-08-09T22:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("A window ending on a day runs back exactly its length", () => {
  check([
    [
      "Locations for the year ending 30 June 2025",
      {
        from: "2024-06-30T22:00:00.000Z",
        to: "2025-06-30T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls for a week ending last Sunday",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ]
  ]);
});

describe("Midnight with a zone at the start of a day", () => {
  check([
    [
      "Midnight UTC at the start of 2 March 2026, which cell?",
      {
        from: "2026-03-02T00:00:00.000Z",
        to: "2026-03-02T00:01:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A meal or vague hour with a day asks which hours", () => {
  check([
    ["Calls around supper time yesterday", { ask: "part-of-day" }],
    ["Calls over breakfast on Friday", { ask: "part-of-day" }],
    ["Texts shortly after noon last Tuesday", { ask: "part-of-day" }],
    ["Calls until Thursday", { ask: "next-weekday" }]
  ]);
});

describe("Until or by a weekday alone asks which one", () => {
  check([
    ["Texts by Saturday", { ask: "next-weekday" }],
    ["Calls three or four days ago", { ask: "alternatives" }]
  ]);
});

describe("Alternatives ask which one", () => {
  check([
    ["Calls at 9 or 10 this morning", { ask: "several-dates" }],
    ["Calls a month ago, maybe two", { ask: "alternatives" }],
    ["Calls at 18:00 on 2 March 2026, our time or his?", { ask: "time-zone" }]
  ]);
});

describe("Our time or theirs asks which zone", () => {
  check([["Calls since records began until yesterday", { ask: "from-when" }]]);
});

describe("As far as the records go asks from when", () => {
  check([
    [
      "The first half of his contacts, who are they?",
      { ask: "rolling-or-calendar" }
    ]
  ]);
});

describe("A share of the data is not a calendar period", () => {
  check([["Calls in the latter part of March", { ask: "part-of-period" }]]);
});

describe("Part of a period asks which days", () => {
  check([["Calls this month without weekends", { ask: "exclusion" }]]);
});

describe("A period without some days asks", () => {
  check([["Saturday night 9-9, was the phone on?", { ask: "part-of-day" }]]);
});

describe("A day part from an hour to the same hour asks", () => {
  check([["The reminder called Next Friday, when was it made?", "none"]]);
});

describe("Names, titles and quoted text are not dates", () => {
  check([
    ["The subject line says Monday, who sent it?", "none"],
    ["Did he use 2moro as a password?", "none"],
    ["Who put Sunday under favourites?", "none"],
    ["Q3 summary is the document title, who opened it?", "none"],
    ["Any texts that literally say tonight in capitals?", "none"]
  ]);
});

describe("A window with its start or end named", () => {
  check([
    [
      "Texts in the 90 minutes before 4pm yesterday",
      {
        from: "2026-12-06T13:30:00.000Z",
        to: "2026-12-06T15:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Pings for the three hours ending at 6am today",
      {
        from: "2026-12-07T02:00:00.000Z",
        to: "2026-12-07T05:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls in the first 20 minutes after 9am on 2 March 2026",
      {
        from: "2026-03-02T08:00:00.000Z",
        to: "2026-03-02T08:20:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Logins for a 36-hour period starting at noon last Friday",
      {
        from: "2026-12-04T11:00:00.000Z",
        to: "2026-12-05T23:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "The 2 hours immediately following 8pm yesterday, any calls?",
      {
        from: "2026-12-06T19:00:00.000Z",
        to: "2026-12-06T21:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Twenty minutes before 3pm yesterday, was he online?",
      {
        from: "2026-12-06T13:40:00.000Z",
        to: "2026-12-06T13:41:00.000Z",
        precision: "minute"
      }
    ],
    [
      "An hour after midnight at the start of last Saturday, which cell?",
      {
        from: "2026-12-05T00:00:00.000Z",
        to: "2026-12-05T00:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Search back 45 minutes from 10:30 am yesterday for deleted texts",
      {
        from: "2026-12-06T08:45:00.000Z",
        to: "2026-12-06T09:30:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Search back 45 minutes from 10:30 yesterday for deleted texts",
      { ask: "bare-hour" }
    ]
  ]);
});

describe("Both ends counted back from now or from a clock time", () => {
  check([
    [
      "Calls between two hours ago and an hour ago",
      {
        from: "2026-12-07T09:00:00.000Z",
        to: "2026-12-07T10:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Texts between 90 minutes ago and 30 minutes ago",
      {
        from: "2026-12-07T09:30:00.000Z",
        to: "2026-12-07T10:30:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls from an hour before noon to an hour after noon yesterday",
      {
        from: "2026-12-06T10:00:00.000Z",
        to: "2026-12-06T12:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A rolling length said in parts", () => {
  check([
    [
      "Activity over the past hour and a half",
      {
        from: "2026-12-07T09:30:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Activity in the last three hours and twenty minutes",
      {
        from: "2026-12-07T07:40:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Pings over the past two and a half days ending now",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A day reached from another day", () => {
  check([
    [
      "Calls on the day after last Tuesday",
      {
        from: "2026-12-01T23:00:00.000Z",
        to: "2026-12-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts on the Wednesday immediately before last Sunday",
      {
        from: "2026-12-01T23:00:00.000Z",
        to: "2026-12-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Logins two Fridays ago",
      {
        from: "2026-11-26T23:00:00.000Z",
        to: "2026-11-27T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls a week ago tomorrow",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on this day three years ago",
      {
        from: "2023-12-06T23:00:00.000Z",
        to: "2023-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on the eve of 1 March 2026",
      {
        from: "2026-02-27T23:00:00.000Z",
        to: "2026-02-28T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts on the second-to-last day of last month",
      {
        from: "2026-11-28T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts on the middle day of March 2025",
      {
        from: "2025-03-15T23:00:00.000Z",
        to: "2025-03-16T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on the last day of the week before last",
      {
        from: "2026-11-28T23:00:00.000Z",
        to: "2026-11-29T23:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("Days counted from an anchor", () => {
  check([
    [
      "Calls yesterday and the three days before it",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Count back five days with last Thursday as day five",
      {
        from: "2026-11-28T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Starting the day after last Monday, for four days, any calls?",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls from last Tuesday through the following Friday",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls in the first five days of last month",
      {
        from: "2026-10-31T23:00:00.000Z",
        to: "2026-11-05T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls in the last four days of February 2024",
      {
        from: "2024-02-25T23:00:00.000Z",
        to: "2024-02-29T23:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("First or full units inside a month", () => {
  check([
    [
      "The second full week of March 2026, any texts?",
      {
        from: "2026-03-08T23:00:00.000Z",
        to: "2026-03-15T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "The month immediately after June 2025, any roaming?",
      {
        from: "2025-06-30T22:00:00.000Z",
        to: "2025-07-31T22:00:00.000Z",
        precision: "month"
      }
    ]
  ]);
});

describe("A unit that starts or ends on a day", () => {
  check([
    [
      "The week starting Monday 5 January 2026, which towers?",
      {
        from: "2026-01-04T23:00:00.000Z",
        to: "2026-01-11T23:00:00.000Z",
        precision: "week"
      }
    ],
    [
      "The year ending on 31 March 2026, any new contacts?",
      {
        from: "2025-03-31T22:00:00.000Z",
        to: "2026-03-31T22:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("Since the start or end of a day or year", () => {
  check([
    [
      "Calls since the start of the day before yesterday",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls since the end of 2024",
      {
        from: "2024-12-31T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts since the start of today",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A frame and its part said apart", () => {
  check([
    [
      "Last year, who did he call on 14 February?",
      {
        from: "2025-02-13T23:00:00.000Z",
        to: "2025-02-14T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "The year before last, any texts in March?",
      {
        from: "2024-02-29T23:00:00.000Z",
        to: "2024-03-31T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Two weeks ago, where was he on that Thursday?",
      {
        from: "2026-11-25T23:00:00.000Z",
        to: "2026-11-26T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "On the 9th two months ago, any calls?",
      {
        from: "2026-10-08T22:00:00.000Z",
        to: "2026-10-09T22:00:00.000Z",
        precision: "day"
      }
    ]
  ]);
});

describe("A zone by name", () => {
  check([
    [
      "Logins at 9:30 Tokyo time on 3 March 2026",
      {
        from: "2026-03-03T00:30:00.000Z",
        to: "2026-03-03T00:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls from 7 to 8 pm Berlin time yesterday",
      {
        from: "2026-12-06T18:00:00.000Z",
        to: "2026-12-06T19:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("Spoken clock times", () => {
  check([
    [
      "Calls at eighteen hundred hours yesterday",
      {
        from: "2026-12-06T17:00:00.000Z",
        to: "2026-12-06T17:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "At zero seven hundred on 4 March 2026, which cell?",
      {
        from: "2026-03-04T06:00:00.000Z",
        to: "2026-03-04T06:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls at ten past noon yesterday",
      {
        from: "2026-12-06T11:10:00.000Z",
        to: "2026-12-06T11:11:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls at one minute to midnight yesterday",
      {
        from: "2026-12-06T22:59:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Texts at quarter after nine this morning",
      {
        from: "2026-12-07T08:15:00.000Z",
        to: "2026-12-07T08:16:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("A correction said in the question", () => {
  check([
    [
      "Calls for last week, actually just yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls this morning at nine, wait, ten",
      {
        from: "2026-12-07T09:00:00.000Z",
        to: "2026-12-07T09:01:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("Clock ranges with their day said once", () => {
  check([
    [
      "Calls between noon and 1pm on the 5th of last month",
      {
        from: "2026-11-05T11:00:00.000Z",
        to: "2026-11-05T12:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls from the start of last Wednesday to 9 that evening",
      {
        from: "2026-12-01T23:00:00.000Z",
        to: "2026-12-02T20:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls from 11pm yesterday until 2am the following day",
      {
        from: "2026-12-06T22:00:00.000Z",
        to: "2026-12-07T01:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls from midnight to now",
      {
        from: "2026-12-06T23:00:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Texts since one minute past midnight today",
      {
        from: "2026-12-06T23:01:00.000Z",
        to: "2026-12-07T11:00:00.000Z",
        precision: "minute"
      }
    ]
  ]);
});

describe("Nth weekdays and month edges of relative months and years", () => {
  check([
    [
      "Logins on the last Monday of last year",
      {
        from: "2025-12-28T23:00:00.000Z",
        to: "2025-12-29T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on the second Friday of the month before last",
      {
        from: "2026-10-08T22:00:00.000Z",
        to: "2026-10-09T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls last year on the final day of July",
      {
        from: "2025-07-30T22:00:00.000Z",
        to: "2025-07-31T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls in the final month of last year",
      {
        from: "2025-11-30T23:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "month"
      }
    ]
  ]);
});

describe("A day of a month counted back, short quarters and whole years", () => {
  check([
    [
      "Calls 2 months back on the 3rd",
      {
        from: "2026-10-02T22:00:00.000Z",
        to: "2026-10-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls during Q2-2025",
      {
        from: "2025-03-31T22:00:00.000Z",
        to: "2025-06-30T22:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Logins for the whole of 2023",
      {
        from: "2022-12-31T23:00:00.000Z",
        to: "2023-12-31T23:00:00.000Z",
        precision: "year"
      }
    ]
  ]);
});

describe("Numbers, codes, names and settings are not dates", () => {
  check([
    ["Which tablet is in locker 11-04?", "none"],
    ["Open the keycard for room 06/07.", "none"],
    ["Who rated the seller 4/5?", "none"],
    ["Check port 2024 in the firewall log.", "none"],
    ["Read the 1:50000 scale on the map.", "none"],
    ["Who got the promo code JUNE30?", "none"],
    ["Does the 01:30 in duration count the ringing?", "none"],
    ["A contact nicknamed Midnight, which number is it?", "none"],
    [
      "Find the text where she explains the difference between dawn and dusk.",
      "none"
    ],
    ["b4 i forget, which SIM is the spare?", "none"],
    ["Is 3rd March Avenue in his saved places?", "none"],
    ["Did he use the five o'clock emoji?", "none"],
    ["What is the 24h format setting on her phone?", "none"]
  ]);
});

describe("Each unclear form gets its own question", () => {
  check([
    ["Calls on 06/07/2026", { ask: "numeric-order" }],
    ["Calls Tuesday week", { ask: "next-weekday" }],
    [
      "Calls from eight in the evening until five the following morning",
      { ask: "clock-day" }
    ],
    ["Calls in the hour leading up to the meeting", { ask: "event-relative" }],
    ["Texts each night after 11pm", { ask: "several-dates" }],
    ["Calls about two hours before now", { ask: "vague-period" }],
    ["Calls at 4 or 5 yesterday", { ask: "alternatives" }],
    ["Calls this month without Sundays", { ask: "exclusion" }],
    ["Calls between seven and nine yesterday", { ask: "bare-hour" }],
    ["Calls at 16:45 UTC", { ask: "clock-day" }],
    ["Calls prior to 2020-01-01T00:00Z", { ask: "from-when" }]
  ]);
});
