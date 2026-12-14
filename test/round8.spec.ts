import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";
import type { Precision, QuestionReason } from "../src";
import { readText, type Answer } from "./support";
import { leavesAlone } from "../src/reader";
import { SOURCE_NOUN } from "../src/lexicon";

/** Monday 7 December 2026, 12:00 in Paris, with 1 to 7 December in view. */
const CLOCK = new Date("2026-12-07T11:00:00.000Z");
const IN_VIEW = {
  start: "2026-11-30T23:00:00.000Z",
  end: "2026-12-07T22:59:59.999Z"
};
const NOW = CLOCK.toISOString();

type Expected =
  | {
      readonly from: string;
      readonly to: string;
      readonly precision: Precision;
    }
  | { readonly ask: QuestionReason }
  | "none";

type Row = readonly [string, Expected];

const readings = new Map<string, Answer | undefined>();
const read = (text: string): Answer | undefined => {
  if (!readings.has(text))
    readings.set(text, readText(text, "Europe/Paris", CLOCK, IN_VIEW));
  return readings.get(text);
};

const outcomeOf = (reading: Answer | undefined): Expected => {
  if (!reading) return "none";
  if (reading.kind === "question") return { ask: reading.reason };
  return {
    from: reading.start,
    to: reading.end,
    precision: reading.precision
  };
};

const at = (local: string): string =>
  moment
    .tz(
      local,
      ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD HH:mm", "YYYY-MM-DD"],
      true,
      "Europe/Paris"
    )
    .toISOString();
const span = (from: string, to: string, precision: Precision): Expected => ({
  from: at(from),
  to: at(to),
  precision
});
const days = (first: string, last = first): Expected => ({
  from: at(first),
  to: moment
    .tz(last, "YYYY-MM-DD", true, "Europe/Paris")
    .add(1, "day")
    .toISOString(),
  precision: "day"
});
const toNow = (from: string): Expected => ({
  from: at(from),
  to: NOW,
  precision: "minute"
});
const ask = (reason: QuestionReason): Expected => ({ ask: reason });

const ROWS: Readonly<Record<string, readonly Row[]>> = {
  "A never-rule hides only the words it names": [
    ["Pings yesterday flagged urgent until he boarded", ask("event-relative")],
    [
      "Logins last Tuesday tagged Work plus last Thursday",
      ask("several-dates")
    ],
    ["Last month did he top up at all a week earlier", ask("event-relative")],
    ["In 2025 who texted her most a month later?", ask("event-relative")],
    ["Did he call her twice a day earlier", ask("event-relative")],
    ["How often did he ring her, twice a week?", "none"],
    [
      "Has his plan changed from tariff B since yesterday?",
      days("2026-12-06", "2026-12-07")
    ],
    [
      "Calls to Karim versus Bruno last week",
      span("2026-11-30", "2026-12-07", "week")
    ],
    ["Calls this week versus the week before", "none"]
  ],
  "A question with a time word is never passed over in silence": [
    ["her pings lastmth", span("2026-11-01", "2026-12-01", "month")],
    ["thiswk any roaming", span("2026-12-07", "2026-12-14", "week")],
    ["his logins nextyr", span("2027-01-01", "2028-01-01", "year")],
    ["where was he yester day", days("2026-12-06")],
    ["any calls tomor row", days("2026-12-08")],
    ["so far this half", toNow("2026-07-01")],
    ["this half-year so far, how many texts", toNow("2026-07-01")],
    ["past 6m of his texts", ask("vague-period")],
    ["the oter day who rang him", ask("vague-period")],
    ["logins in recent weeks", ask("vague-period")],
    ["a little while back who rang", ask("vague-period")],
    ["over the public holiday", ask("named-period")],
    ["during half term", ask("named-period")]
  ],
  "An exclusion is asked about, never guessed": [
    ["any month but this one, her top contact", ask("exclusion")],
    ["list her calls any day bar yesterday", ask("exclusion")],
    ["all week save Friday", ask("exclusion")],
    ["every month other than December", ask("exclusion")],
    [
      "Everything on Otso besides photos in April",
      span("2026-04-01", "2026-05-01", "month")
    ]
  ],
  "A date word that stands for a person or for text is left alone": [
    ["Does Sunset have a work number?", "none"],
    ["Her contacts list has April with three emails", "none"],
    ["Is Friday saved under family?", "none"],
    ["look in his notes for the term midnight", "none"],
    ["There is August in his phone book with no email", "none"],
    ["Did Tuesday reply to him?", "none"]
  ],
  "Words that are not time words never change the period": [
    ["Any texts last year on May the second costing €3.10", days("2025-05-02")],
    [
      "Her calls from two days after last Monday on build 2.4.1.",
      days("2026-12-02")
    ],
    [
      "Since yesterday has his tariff changed from plan B?",
      days("2026-12-06", "2026-12-07")
    ],
    ["How long was that call in minutes from gate 4?", "none"],
    ["pings for the 20th (ref 5512)", days("2026-11-20")],
    ["Calls since the 1st costing €4.20", days("2026-12-01", "2026-12-07")],
    [
      "calls in week 48 of 2026 the game 2048",
      span("2026-11-23", "2026-11-30", "week")
    ],
    ["after the 2nd call she hung up", "none"],
    ["on the third attempt he got through", "none"]
  ],
  "To a person names the receiver": [
    ["emails from 2 March 2026 to the bank", days("2026-03-02")],
    [
      "voicemails from last month to her sister",
      span("2026-11-01", "2026-12-01", "month")
    ],
    ["pings from yesterday to the border", days("2026-12-06")],
    ["texts from Friday to when she landed", ask("event-relative")],
    ["calls from last Tuesday to his wedding", ask("event-relative")]
  ],
  "A clock-shaped number before a record noun is a length or a label": [
    ["whose was that 2:15 voicemail?", "none"],
    ["play the 12:30 recording from Lena", "none"],
    ["the 4:40 call yesterday, who was it to", ask("clock-day")]
  ],
  "A zone at the end of the sentence is read or asked about": [
    [
      "Calls at 9am last Friday in the log Dubai time",
      span("2026-12-04 06:00", "2026-12-04 06:01", "minute")
    ],
    [
      "Since midnight has he been online Sydney time",
      toNow("2026-12-06 14:00")
    ],
    ["her logins yesterday Tokyo time", ask("time-zone")],
    [
      "Two hours ago was she online Tokyo time",
      span("2026-12-07 10:00", "2026-12-07 10:01", "minute")
    ]
  ],
  "A second date before a possessive belongs to the date": [
    ["get yesterday and the 2nd's list for Otso", ask("several-dates")],
    ["pull last week & the 9th's totals", ask("several-dates")]
  ],
  "A simple form reads the same in any sentence": [
    ["Show his calls for 2022.", span("2022-01-01", "2023-01-01", "year")],
    [
      "2022: which towers did the phone use?",
      span("2022-01-01", "2023-01-01", "year")
    ],
    ["her roaming log across 2021", span("2021-01-01", "2022-01-01", "year")],
    ["her list for 2024 contacts", "none"],
    [
      "Is the SIM active right now?",
      span("2026-12-07 12:00", "2026-12-07 12:01", "minute")
    ],
    [
      "June of twenty nineteen, any travel?",
      span("2019-06-01", "2019-07-01", "month")
    ],
    ["Q4/2021 top contacts", span("2021-10-01", "2022-01-01", "month")],
    ["q1'24 data use", span("2024-01-01", "2024-04-01", "month")],
    [
      "the previous calendar week, who called",
      span("2026-11-30", "2026-12-07", "week")
    ]
  ],
  "A window counted in seconds is exactly that long": [
    [
      "the 45 seconds ending now",
      span("2026-12-07 11:59:15", "2026-12-07 12:00:00", "second")
    ],
    [
      "the last 20 seconds before noon today",
      span("2026-12-07 11:59:40", "2026-12-07 12:00:00", "second")
    ],
    [
      "the past 30 seconds",
      span("2026-12-07 11:59:30", "2026-12-07 12:00:00", "second")
    ]
  ],
  "A code, an address, a count or quoted text is never a date": [
    ["the tag reads JAN07, whose is it", "none"],
    ["his SIM serial ends DEC12", "none"],
    ["the address tail 11:45 belongs to which router", "none"],
    ["storage shows 03/10 used", "none"],
    ["she searched 'calls before Friday' twice", "none"],
    ["the tag reads JAN07, was it scanned yesterday", days("2026-12-06")],
    ["calls in '24 and '25", ask("several-dates")]
  ]
};

describe.each(Object.entries(ROWS))("%s", (_title, rows) => {
  it.each(rows.map(([text, expected]) => [text, expected] as const))(
    "%s",
    (text, expected) => expect(outcomeOf(read(text))).toEqual(expected)
  );
});

const ASKING: Readonly<Record<QuestionReason, readonly string[]>> = {
  "numeric-order": ["calls on 03/04/2026", "her web hits on 5/6/2025"],
  "weekday-today": ["calls on Monday", "since Monday any texts"],
  "weekday-mismatch": [
    "calls on Thursday 4 December 2026",
    "texts Monday 1 December 2026"
  ],
  "next-weekday": [
    "calls next Friday",
    "texts til Friday",
    "logins by Wednesday"
  ],
  "vague-period": [
    "calls recently",
    "texts a while ago",
    "logins around March"
  ],
  "part-of-day": [
    "calls this morning",
    "texts at night",
    "logins yesterday evening"
  ],
  "clock-day": ["calls between 14:00 and 16:30", "texts at 09:15"],
  "bare-hour": ["calls at 5", "half past three yesterday"],
  "event-relative": [
    "calls after the meeting",
    "texts since the wedding",
    "logins before he travelled"
  ],
  backwards: ["calls from 10 May 2026 to 4 May 2026"],
  hijri: ["calls on 15 Ramadan 1447"],
  "several-dates": ["calls on 4 May and on 10 May", "the past 2 weekends"],
  recurring: ["texts every Friday", "calls weekdays 0900-1700"],
  "from-when": ["calls before 1 May 2026", "until 5 May 2026 any logins"],
  "until-when": ["calls from 3 May until TBC", "calls from the fifth to, well"],
  "time-or-date": ["calls 8-9", "texts 11-12"],
  "rolling-or-calendar": [
    "calls in the last week",
    "the last quarter of her messages",
    "From last Monday, anything odd?"
  ],
  exclusion: ["calls this month except Sunday", "her pings any day but today"],
  "invalid-date": ["calls on 31 April 2025", "texts on 29 Feb 2025"],
  unread: ["calls 20260506"],
  "year-alone": ["calls 2024", "2018 how many photos"],
  "clock-invalid": ["calls at 4:2X pm"],
  weekend: ["calls this weekend", "texts over the weekend"],
  "named-period": [
    "calls at Christmas",
    "texts over the summer",
    "texts at Eid"
  ],
  country: ["calls on Thanksgiving", "texts on Independence Day 2025"],
  "month-week": ["calls in the first week of May"],
  "part-of-period": ["calls at the end of May", "mid April texts"],
  alternatives: [
    "three weeks or maybe four weeks ago",
    "last month or was it the month before"
  ],
  "time-zone": [
    "calls at 14:00 CST on 3 March 2026",
    "her logins yesterday Tokyo time",
    "our time or hers at 5pm yesterday"
  ],
  "name-or-day": ["Friday's device list", "Monday's phone number"],
  observance: ["calls on Eid al-Fitr 2026", "texts during Hanukkah 2025"],
  "fractional-seconds": [
    "2026-03-01T10:00:00.250Z through 2026-03-01T10:00:00.750Z",
    "logins at 2026-03-01T10:15:30.25Z"
  ]
};

/** Religious holidays ask only when the convention says so. */
const askingRead = (reason: string, text: string): Answer | undefined =>
  reason === "observance"
    ? readText(text, "Europe/Paris", CLOCK, IN_VIEW, {
        religiousHolidays: "ask"
      })
    : reason === "fractional-seconds"
      ? readText(text, "Europe/Paris", CLOCK, IN_VIEW, {
          fractionalSeconds: "ask"
        })
      : read(text);

describe("Every question names its choices or gives an example", () => {
  describe.each(Object.entries(ASKING))("%s", (reason, wordings) => {
    it.each(wordings.map((text) => [text] as const))("%s", (text) => {
      const reading = askingRead(reason, text);
      if (reading?.kind !== "question") throw new Error(`${text} did not ask`);
      expect(reading.reason).toBe(reason);
      const question = reading.text;
      expect(question).toContain(`"${reading.words}"`);
      expect(question).not.toMatch(/\s[.?,:]|\(\s*\)|""|\s{2,}/);
      expect(question).toMatch(/\?|Ask about each period/);
      for (const option of reading.options)
        expect(option.label.trim().length).toBeGreaterThan(0);
      expect(
        reading.options.length > 0 ||
          /For example|From when|Which zone|Ask about each|" or "/.test(
            question
          )
      ).toBe(true);
    });
  });
});

// The base of the generated tests: every resolving row of every calendar spec.
const ROW_TEXT = /\[\s*("(?:[^"\\]|\\.)*"(?:\s*\+\s*"(?:[^"\\]|\\.)*")*)\s*,/g;
const SENTENCES = [
  ...new Set(
    readdirSync(__dirname)
      .filter((file) =>
        /^(?:conventions|grid|round\d+|words)\.spec\.ts$/.test(file)
      )
      .flatMap((file) => {
        const source = readFileSync(join(__dirname, file), "utf8");
        return [...source.matchAll(ROW_TEXT)].map(
          (match) => JSON.parse(match[1].replace(/"\s*\+\s*"/g, "")) as string
        );
      })
  )
];
const RESOLVING = SENTENCES.filter((text) => read(text)?.kind === "period");

type Place = "before" | "after" | "end";
interface Fragment {
  readonly text: string;
  /** "apart" is a never-case only at the end; "zone" only on a clock-counted period. */
  readonly kind: "always" | "apart" | "never" | "zone";
  readonly keys?: readonly string[];
  readonly places?: readonly Place[];
}
const TIME_FRAGMENTS: readonly Fragment[] = [
  { text: " UTC", kind: "zone" },
  { text: " CST", kind: "zone" },
  { text: " two thousand and five", kind: "always" },
  { text: " twenty-four", kind: "apart" },
  { text: " except Sundays", kind: "always" },
  { text: " first thing", kind: "always" },
  { text: " for 20 minutes", kind: "apart" },
  { text: " until he left", kind: "always" },
  { text: " or so", kind: "apart" },
  { text: " and Friday", kind: "always" },
  { text: " + Thursday", kind: "always" },
  { text: " twice a week", kind: "never" },
  {
    text: " at all a year earlier",
    kind: "always",
    keys: ["year", "earlier"],
    places: ["after", "end"]
  },
  {
    text: " most a year earlier",
    kind: "always",
    keys: ["year", "earlier"],
    places: ["after", "end"]
  },
  {
    text: " twice a year earlier",
    kind: "always",
    keys: ["year", "earlier"],
    places: ["after", "end"]
  },
  { text: " Tokyo time", kind: "zone", keys: ["tokyo"], places: ["end"] },
  { text: " EST", kind: "zone", keys: ["est"], places: ["end"] },
  {
    text: " & the 3rd's map",
    kind: "always",
    keys: ["3rd"],
    places: ["after"]
  },
  {
    text: " to the 12th's hits",
    kind: "always",
    keys: ["12th"],
    places: ["after"]
  },
  {
    text: " marked private till she landed",
    kind: "always",
    keys: ["landed"],
    places: ["after", "end"]
  },
  {
    text: " tagged Urgent plus last Wednesday",
    kind: "always",
    keys: ["wednesday"],
    places: ["after", "end"]
  }
];

const ELSEWHERE = "Pacific/Kiritimati";
const AFTER_SOURCE_RE = new RegExp(`\\b${SOURCE_NOUN}\\s*$`, "iu");

describe("An extra time fragment is used or asked about, on every resolving row", () => {
  it("covers the rows of every calendar spec", () =>
    expect(RESOLVING.length).toBeGreaterThan(850));
  it.each(RESOLVING.map((text) => [text] as const))("%s", (text) => {
    const short = read(text);
    if (short?.kind !== "period") throw new Error(`${text} unresolved`);
    const start = text.toLowerCase().indexOf(short.text.toLowerCase());
    if (start < 0) return;
    const last = start + short.text.length;
    const tail = /[.?!]+\s*$/.exec(text);
    const end = tail ? tail.index : text.length;
    const rest =
      start === 0
        ? text.charAt(0).toLowerCase() + text.slice(1)
        : text.slice(start);
    const elsewhere = readText(text, ELSEWHERE, CLOCK, IN_VIEW);
    // Written instants and periods counted from now are the same in every zone.
    const zoneFree =
      elsewhere?.kind === "period" &&
      elsewhere.start === short.start &&
      elsewhere.end === short.end;
    const glued = /[\p{L}\p{N}]$/u.test(text.slice(0, start)) ? " " : "";
    const dropped = TIME_FRAGMENTS.flatMap((fragment) => {
      const allowed = fragment.places ?? ["before", "after", "end"];
      const places = new Map<string, Place>();
      if (allowed.includes("before"))
        places.set(
          `${text.slice(0, start)}${glued}${fragment.text.trim()} ${rest}`,
          "before"
        );
      if (allowed.includes("after"))
        places.set(
          text.slice(0, last) + fragment.text + text.slice(last),
          "after"
        );
      const atEnd = text.slice(0, end) + fragment.text + text.slice(end);
      if (allowed.includes("end")) places.set(atEnd, "end");
      const keys =
        fragment.keys ??
        fragment.text
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .filter((word) => !/^(?:and|or|for|until|\+)$/.test(word));
      return [...places].filter(([longer, place]) => {
        const reading = read(longer);
        if (reading?.kind === "question") return false;
        if (reading?.kind !== "period") return true;
        const clause = reading.text.toLowerCase();
        if (keys.every((word) => clause.includes(word))) return false;
        const same = reading.start === short.start && reading.end === short.end;
        // Behind a label noun the fragment is that label, a named never-case.
        const said =
          place === "before"
            ? text.slice(0, start)
            : text.slice(0, place === "after" ? last : end);
        const labelled =
          leavesAlone(longer) === "never" &&
          (leavesAlone(text) !== "never" || AFTER_SOURCE_RE.test(said));
        return !(
          same &&
          (fragment.kind === "never" ||
            (fragment.kind === "apart" && place === "end") ||
            (fragment.kind === "zone" && zoneFree) ||
            labelled)
        );
      });
    }).map(([longer]) => longer);
    expect(dropped).toEqual([]);
  });
});

const NO_DATE = [
  "Who is his most frequent contact",
  "List the devices paired with this SIM",
  "Which towers did her phone use",
  "Show the subscriber record for this number",
  "Does he share a handset with Bruno",
  "How many messages went to the lawyer",
  "Where does she usually charge the phone",
  "Is this IMEI linked to another SIM"
];
const HARMLESS = [
  " version 3.12.6",
  " firmware 7.01",
  " the game 2048",
  " order MAY-204",
  " calls over ten minutes",
  " total in mins",
  " room 12",
  " €12.24",
  " lat 5.06",
  " (ref A-17)",
  " build 4.2.1",
  " near gate 22",
  " with rating 4.5",
  " ticket 40312",
  " on the Pixel 9",
  " for 12.50 euros",
  " costing €4.20",
  " on firmware 3.1.2",
  " from desk 3",
  " (ref 7741)",
  " to his brother",
  " serial MAR21",
  " whose label reads FEB19",
  " mac ending 07:08",
  " with memory 02/05 used",
  " in evidence bag 11/04-C",
  " (she typed 'how long until Monday')"
];

describe("A fragment that is not a date changes nothing, on every row", () => {
  it.each([...NO_DATE, ...RESOLVING].map((text) => [text] as const))(
    "%s",
    (text) => {
      const base = JSON.stringify(outcomeOf(read(text)));
      const tail = /[.?!]+\s*$/.exec(text);
      const cut = tail ? tail.index : text.length;
      const head = text.slice(0, cut);
      // A bare "the 3rd" may count the noun after it, so a question is allowed.
      const loneOrdinal =
        /(?:\d(?:st|nd|rd|th)|first|second|third|[a-z]+th)$/i.test(head) &&
        !/\bon\s+the\s+\S+$/i.test(head) &&
        !/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:the\s+)?\S+$/i.test(
          head
        );
      // A number or a length right before "calls" may count or describe the calls.
      const countable =
        /(?:\d|(?<![a-z])(?:hours?|hrs?|minutes?|mins?|seconds?|secs?))$/i.test(
          head
        );
      // After a closing "that", the next word reads as what "that" points to.
      const pointing = /\bthat$/i.test(head);
      const changed = HARMLESS.filter((fragment) => {
        const longer = outcomeOf(read(head + fragment + text.slice(cut)));
        if (JSON.stringify(longer) === base) return false;
        if (countable && /^ calls\b/.test(fragment)) return false;
        const asked = typeof longer === "object" && "ask" in longer;
        if (
          pointing &&
          asked &&
          /^ (?:order|calls|total|costing)\b/.test(fragment)
        )
          return false;
        return !(
          loneOrdinal &&
          asked &&
          /^ (?:order|calls|total)\b/.test(fragment)
        );
      });
      expect(changed).toEqual([]);
    }
  );
});
