import { describe, expect, it } from "@jest/globals";
import { AMBIGUOUS_ZONES, ZONE_OFFSETS } from "../src/lexicon";
import type { Precision, QuestionReason } from "../src";
import { readText, type Answer } from "./support";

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

type Row = readonly [string, Expected];

const read = (text: string, clock: Date = CLOCK): Answer | undefined =>
  readText(text, "Europe/Paris", clock, IN_VIEW);

const outcomeOf = (reading: Answer | undefined): Expected => {
  if (!reading) return "none";
  if (reading.kind === "question") return { ask: reading.reason };
  return {
    from: reading.start,
    to: reading.end,
    precision: reading.precision
  };
};

const ROWS: Readonly<Record<string, readonly Row[]>> = {
  "A number said in words is read whole": [
    [
      "Which towers did she use on April ninth two thousand and twenty-three",
      {
        from: "2023-04-08T22:00:00.000Z",
        to: "2023-04-09T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Any logins on 4 August nineteen ninety-eight",
      {
        from: "1998-08-03T22:00:00.000Z",
        to: "1998-08-04T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "His texts from the twelfth of June two thousand and nineteen",
      {
        from: "2019-06-11T22:00:00.000Z",
        to: "2019-06-12T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Pings on 2 July twenty twenty-five",
      {
        from: "2025-07-01T22:00:00.000Z",
        to: "2025-07-02T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Where was the handset on May the first two thousand and six",
      {
        from: "2006-04-30T22:00:00.000Z",
        to: "2006-05-01T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["Calls on 9 October two thousand and", { ask: "unread" }],
    ["He sent two thousand and forty texts", "none"],
    [
      "Was the SIM active on 6 February twenty oh nine",
      {
        from: "2009-02-05T23:00:00.000Z",
        to: "2009-02-06T23:00:00.000Z",
        precision: "day"
      }
    ]
  ],
  "A zone said away from the clock": [
    [
      "Logins between 08:15 and 08:45 on 2 March 2026, both in UTC",
      {
        from: "2026-03-02T08:15:00.000Z",
        to: "2026-03-02T08:45:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Sessions from 21:00 to 23:30 yesterday, all times GMT",
      {
        from: "2026-12-06T21:00:00.000Z",
        to: "2026-12-06T23:30:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Who rang him at 6:40 pm last Wednesday, Tokyo time",
      {
        from: "2026-12-02T09:40:00.000Z",
        to: "2026-12-02T09:41:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Pings at 11:20 on 3 June 2025, New York time",
      {
        from: "2025-06-03T15:20:00.000Z",
        to: "2025-06-03T15:21:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Where was she at 19:05 MSK on 4 May 2026",
      {
        from: "2026-05-04T16:05:00.000Z",
        to: "2026-05-04T16:06:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls at 3 pm yesterday Sydney time",
      {
        from: "2026-12-06T04:00:00.000Z",
        to: "2026-12-06T04:01:00.000Z",
        precision: "minute"
      }
    ],
    ["Texts at 16:45 last Thursday EST", { ask: "time-zone" }],
    ["Did he log in at 09:10 BST on 1 July 2026", { ask: "time-zone" }],
    [
      "Sessions at 23:50 yesterday, GMT or local, I am not sure",
      { ask: "time-zone" }
    ],
    ["Any pings at 07:25 today, Zulu or Tokyo time", { ask: "time-zone" }],
    ["Messages yesterday GMT", { ask: "time-zone" }],
    [
      "The export is kept in UTC, which calls came in at 5 pm yesterday",
      {
        from: "2026-12-06T16:00:00.000Z",
        to: "2026-12-06T16:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Any uploads 14Z-16Z on 3 March 2026",
      {
        from: "2026-03-03T14:00:00.000Z",
        to: "2026-03-03T16:00:00.000Z",
        precision: "minute"
      }
    ]
  ],
  "A length said apart from its clock start": [
    [
      "Starting at 22:10 yesterday, list his calls for 45 minutes",
      {
        from: "2026-12-06T21:10:00.000Z",
        to: "2026-12-06T21:55:00.000Z",
        precision: "minute"
      }
    ],
    [
      "From 06:30 today, where did the phone go for two hours",
      {
        from: "2026-12-07T05:30:00.000Z",
        to: "2026-12-07T07:30:00.000Z",
        precision: "minute"
      }
    ],
    [
      "At 13:05 on 2 June 2026 she was online, which sites for 90 seconds",
      {
        from: "2026-06-02T11:05:00.000Z",
        to: "2026-06-02T11:06:30.000Z",
        precision: "second"
      }
    ],
    ["Texts yesterday for ten minutes", { ask: "unread" }],
    [
      "Yesterday, did the call run for ten minutes",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ]
  ],
  "An end that is a clause, an exclusion or a hedge": [
    [
      "Calls from last Friday to when the battery ran out",
      { ask: "event-relative" }
    ],
    [
      "Texts since Monday last week until he swapped the SIM",
      { ask: "event-relative" }
    ],
    [
      "Where was he from 9 pm yesterday through whenever she picked up",
      { ask: "event-relative" }
    ],
    ["Pings from 3 May 2026 to the crash", { ask: "event-relative" }],
    ["Logins last week or so", { ask: "vague-period" }],
    ["Sessions on 4 May 2026, give or take", { ask: "vague-period" }],
    ["Messages around the 3rd of last month", { ask: "vague-period" }],
    ["Calls yesterday at 4 pm-ish", { ask: "vague-period" }],
    ["Who texted him last month, bar the holidays", { ask: "exclusion" }],
    ["Calls this week except when he was abroad", { ask: "exclusion" }]
  ],
  "Hours named by habit": [
    ["Did anyone ring her first thing on 2 June 2026", { ask: "part-of-day" }],
    ["Uploads late on Wednesday", { ask: "part-of-day" }],
    ["Where was the tablet mid-afternoon yesterday", { ask: "part-of-day" }],
    ["Texts last Friday after hours", { ask: "part-of-day" }],
    ["Logins yesterday in the small hours", { ask: "part-of-day" }]
  ],
  "Days now and then": [
    ["Does he use the spare SIM on the odd Sunday", { ask: "several-dates" }],
    ["Calls on a Friday every so often", { ask: "several-dates" }],
    ["Texts most Tuesdays", { ask: "several-dates" }]
  ],
  "Two days joined are not a range": [
    ["Calls mon & wed last week", { ask: "several-dates" }],
    ["Logins Tuesday + Friday of last week", { ask: "several-dates" }],
    [
      "Texts sat and sun last week",
      {
        from: "2026-12-04T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["Pings on 3 May 2026 & 9 May 2026", { ask: "several-dates" }]
  ],
  "A date word used as a name or as text": [
    ["Is there a contact under the alias Monday", "none"],
    ["The label March is on which handset", "none"],
    ["Her screen says Saturday, is that the chat title", "none"],
    ["Was April the password on his laptop", "none"],
    ["He saved the group as Sunday", "none"],
    ["Which number is tagged Friday", "none"]
  ],
  "Days by number inside a month": [
    [
      "Calls on days 5 to 9 of March 2025",
      {
        from: "2025-03-04T23:00:00.000Z",
        to: "2025-03-09T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts for days 20 through 24 inclusive of last month",
      {
        from: "2026-11-19T23:00:00.000Z",
        to: "2026-11-24T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Only days 1 to 3 of this month please",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ]
  ],
  "A range that points back to its start": [
    [
      "From 10 March 2025 take everything through the end of that month",
      {
        from: "2025-03-09T23:00:00.000Z",
        to: "2025-03-31T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls starting on 3 February 2026 and running until the end of that week",
      {
        from: "2026-02-02T23:00:00.000Z",
        to: "2026-02-08T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Sessions from 2 April 2025 up to the end of the same year",
      {
        from: "2025-04-01T22:00:00.000Z",
        to: "2025-12-31T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Logins from 21:15:10 on 4 May 2025 until 21:19:55 that same evening",
      {
        from: "2025-05-04T19:15:10.000Z",
        to: "2025-05-04T19:19:56.000Z",
        precision: "second"
      }
    ]
  ],
  "As of a time": [
    [
      "Her last cell as of ninety minutes ago",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T09:30:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Which devices were paired as of 3 pm yesterday",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-06T14:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Contacts on the SIM as of exactly four hours ago",
      {
        from: "2026-11-30T23:00:00.000Z",
        to: "2026-12-07T07:00:00.000Z",
        precision: "minute"
      }
    ]
  ],
  "A timestamp with no seconds": [
    [
      "Was he online at 2025-03-09T07:41Z",
      {
        from: "2025-03-09T07:41:00.000Z",
        to: "2025-03-09T07:42:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Pings at 2025-11-02T18:05+01:00",
      {
        from: "2025-11-02T17:05:00.000Z",
        to: "2025-11-02T17:06:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Uploads from 2026-01-04T10:00Z to 2026-01-04T10:30Z",
      {
        from: "2026-01-04T10:00:00.000Z",
        to: "2026-01-04T10:31:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Sessions from 2026-01-04T10:00:05Z to 2026-01-04T10:00:20Z",
      {
        from: "2026-01-04T10:00:05.000Z",
        to: "2026-01-04T10:00:21.000Z",
        precision: "second"
      }
    ]
  ],
  "An hour that can be morning or afternoon": [
    ["Who called at 7:45 on 3 March 2025", { ask: "bare-hour" }],
    ["Texts at 11:10 yesterday", { ask: "bare-hour" }],
    ["Logins at 12:30 on 2 June 2026", { ask: "bare-hour" }],
    [
      "Calls at 07:45 on 3 March 2025",
      {
        from: "2025-03-03T06:45:00.000Z",
        to: "2025-03-03T06:46:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls at 7:45 pm on 3 March 2025",
      {
        from: "2025-03-03T18:45:00.000Z",
        to: "2025-03-03T18:46:00.000Z",
        precision: "minute"
      }
    ],
    ["Texts from 9:20 to 10:50 on 5 May 2026", { ask: "bare-hour" }],
    [
      "Texts from 09:20 to 10:50 on 5 May 2026",
      {
        from: "2026-05-05T07:20:00.000Z",
        to: "2026-05-05T08:50:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Pings between 8:05 and 17:40 yesterday",
      {
        from: "2026-12-06T07:05:00.000Z",
        to: "2026-12-06T16:40:00.000Z",
        precision: "minute"
      }
    ]
  ],
  "A named day with a fixed date": [
    [
      "Who did she text on Boxing Day",
      {
        from: "2025-12-25T23:00:00.000Z",
        to: "2025-12-26T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on Halloween 2024",
      {
        from: "2024-10-30T23:00:00.000Z",
        to: "2024-10-31T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Where was the phone on New Year's Day",
      {
        from: "2025-12-31T23:00:00.000Z",
        to: "2026-01-01T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Logins on Christmas Eve last year",
      {
        from: "2025-12-23T23:00:00.000Z",
        to: "2025-12-24T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts on Valentine's Day 2025",
      {
        from: "2025-02-13T23:00:00.000Z",
        to: "2025-02-14T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["Calls over Christmas", { ask: "named-period" }],
    ["Messages around New Year", { ask: "named-period" }]
  ],
  "From a day or a period": [
    [
      "The voicemails from last Thursday",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Any uploads from 2 March 2026",
      {
        from: "2026-03-01T23:00:00.000Z",
        to: "2026-03-02T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Pings from 2019",
      {
        from: "2018-12-31T23:00:00.000Z",
        to: "2019-12-31T23:00:00.000Z",
        precision: "year"
      }
    ],
    [
      "The photos from three days ago",
      {
        from: "2026-12-03T23:00:00.000Z",
        to: "2026-12-04T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "She was using two SIMs from last Wednesday",
      {
        from: "2026-12-01T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "From 2 March 2026 onwards, who called",
      {
        from: "2026-03-01T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["From last Thursday, anything new", { ask: "rolling-or-calendar" }],
    [
      "The list from last week",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "week"
      }
    ]
  ],
  "A weekday that ends a range": [
    [
      "Calls from last Saturday at 23:00 through Monday at 02:00",
      {
        from: "2026-12-05T22:00:00.000Z",
        to: "2026-12-07T01:00:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Texts from 3 May 2026 to Friday",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-08T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Logins from last Thursday until Monday",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-07T23:00:00.000Z",
        precision: "day"
      }
    ]
  ],
  "Text after the expression does not change the reading": [
    [
      "Two years ago, were there calls on March the ninth near the depot",
      {
        from: "2024-03-08T23:00:00.000Z",
        to: "2024-03-09T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Last month, was the SIM in the tablet on the 9th with roaming on",
      {
        from: "2026-11-08T23:00:00.000Z",
        to: "2026-11-09T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts in oct with attachments",
      {
        from: "2026-09-30T22:00:00.000Z",
        to: "2026-10-31T23:00:00.000Z",
        precision: "month"
      }
    ],
    [
      "Calls on the 3rd (ticket 88)",
      {
        from: "2026-12-02T23:00:00.000Z",
        to: "2026-12-03T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Logins on 2 June 2026 from room 14",
      {
        from: "2026-06-01T22:00:00.000Z",
        to: "2026-06-02T22:00:00.000Z",
        precision: "day"
      }
    ]
  ],
  "More wordings checked in round 7": [
    ["Who texted him last month, bar the holidays", { ask: "exclusion" }],
    ["Did anyone ring her first thing on 2 June 2026", { ask: "part-of-day" }],
    ["Uploads late on Wednesday", { ask: "part-of-day" }],
    ["He saved the group as Sunday", "none"],
    [
      "Pings between 8:05 and 17:40 yesterday",
      {
        from: "2026-12-06T07:05:00.000Z",
        to: "2026-12-06T16:40:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls from yesterday to the lawyer",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Was he online all day yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Who did he call up yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Good evening, any calls yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls yesterday twice a day",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "A 20 minute call yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls longer than two minutes on 3 May 2026",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Flight 2024 landed, who called yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Calls on 3 May 2026 from tower 14",
      {
        from: "2026-05-02T22:00:00.000Z",
        to: "2026-05-03T22:00:00.000Z",
        precision: "day"
      }
    ],
    ["Logins every 6 hours", { ask: "several-dates" }],
    [
      "He made 2 calls a week ago",
      {
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-11-30T23:00:00.000Z",
        precision: "day"
      }
    ],
    ["Texts at 9:05 pm yesterday roughly", { ask: "vague-period" }],
    ["Calls in the last 2 hours or thereabouts", { ask: "vague-period" }],
    [
      "Sessions at 15:00 CET on 2 March 2026",
      {
        from: "2026-03-02T14:00:00.000Z",
        to: "2026-03-02T14:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Calls at 10 am Dubai time on 4 May 2026",
      {
        from: "2026-05-04T06:00:00.000Z",
        to: "2026-05-04T06:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Texts at 8 pm yesterday our time",
      {
        from: "2026-12-06T19:00:00.000Z",
        to: "2026-12-06T19:01:00.000Z",
        precision: "minute"
      }
    ],
    [
      "Pings at 14:00 on 3 March 2026 pacific time",
      {
        from: "2026-03-03T22:00:00.000Z",
        to: "2026-03-03T22:01:00.000Z",
        precision: "minute"
      }
    ]
  ],
  "Parts said at the end of the sentence are used or asked about": [
    ["Calls on 3 May from the spare phone twenty fifteen", { ask: "unread" }],
    [
      "In June, who rang her from abroad on the twenty-third",
      {
        from: "2026-06-22T22:00:00.000Z",
        to: "2026-06-23T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts in June from the lawyer, on the twenty-third",
      {
        from: "2026-06-22T22:00:00.000Z",
        to: "2026-06-23T22:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts in June from the lawyer, the twenty-third or so",
      { ask: "vague-period" }
    ],
    [
      "Logins yesterday on the office laptop till Bruno signed out",
      { ask: "event-relative" }
    ],
    [
      "Pings last Friday from her tablet through whenever it lost signal",
      { ask: "event-relative" }
    ],
    [
      "Any idea as to when he called yesterday",
      {
        from: "2026-12-05T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
        precision: "day"
      }
    ],
    [
      "Texts at 9:40 pm last friday from his other phone pst",
      { ask: "time-zone" }
    ],
    [
      "Calls since last Monday through the time he logged off",
      { ask: "event-relative" }
    ]
  ]
};

describe.each(Object.entries(ROWS))("%s", (_title, rows) => {
  it.each(rows.map(([text, expected]) => [text, expected] as const))(
    "%s",
    (text, expected) => expect(outcomeOf(read(text))).toEqual(expected)
  );
});

const WEEKDAYS = [
  ["Monday", "mon"],
  ["Tuesday", "tues"],
  ["Wednesday", "wed"],
  ["Thursday", "thurs"],
  ["Friday", "fri"],
  ["Saturday", "sat"],
  ["Sunday", "sun"]
] as const;

describe("Last with a weekday, asked on that weekday, is the one a week before", () => {
  describe.each(
    WEEKDAYS.map(([full, short], index) => [full, short, index] as const)
  )("%s", (full, short, index) => {
    const today = 7 + index;
    const clock = new Date(Date.UTC(2026, 11, today, 11, 0));
    const local = (day: number, hour = 0, minute = 0): string =>
      new Date(Date.UTC(2026, 11, day, hour - 1, minute)).toISOString();
    const last = today - 7;
    const wholeDay: Expected = {
      from: local(last),
      to: local(last + 1),
      precision: "day"
    };
    it.each<Row>([
      [`Calls last ${full}`, wholeDay],
      [`calls lst ${short}`, wholeDay],
      [`texts last ${short}`, wholeDay],
      [
        `Texts last ${short} at 10:20am`,
        {
          from: local(last, 10, 20),
          to: local(last, 10, 21),
          precision: "minute"
        }
      ],
      [
        `Logins last ${full} 11am-1pm`,
        { from: local(last, 11), to: local(last, 13), precision: "minute" }
      ],
      [
        `Pings from 6 pm last ${full} up to now`,
        { from: local(last, 18), to: clock.toISOString(), precision: "minute" }
      ],
      [
        `Up to now from 9am last ${full}, any calls`,
        { from: local(last, 9), to: clock.toISOString(), precision: "minute" }
      ],
      [
        `Calls from last ${full} to yesterday`,
        { from: local(last), to: local(today), precision: "day" }
      ],
      [`Calls on ${full}`, { ask: "weekday-today" }],
      [`Calls since ${full}`, { ask: "weekday-today" }]
    ])("%s", (text, expected) =>
      expect(outcomeOf(read(text, clock))).toEqual(expected)
    );
  });
});

describe("Every zone of the lexicon is read with its clock or asked about", () => {
  it.each(Object.entries(ZONE_OFFSETS))("%s is read", (zone, offset) => {
    const reading = read(
      `Calls at 14:00 ${zone.toUpperCase()} on 3 March 2026`
    );
    expect(reading?.kind === "period" && reading.start).toBe(
      new Date(Date.UTC(2026, 2, 3, 14, 0) - offset * 60_000).toISOString()
    );
  });
  it.each(AMBIGUOUS_ZONES.map((zone) => [zone.toUpperCase()] as const))(
    "%s is asked about",
    (zone) =>
      expect(outcomeOf(read(`Calls at 14:00 ${zone} on 3 March 2026`))).toEqual(
        { ask: "time-zone" }
      )
  );
});
