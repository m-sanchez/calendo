# calendo API reference

Reads the dates in English text and returns one exact period, one precise
question, or nothing.

```ts
import { read } from "calendo";

read("orders from 1 to 5 May 2026", {
  now: new Date(),
  timeZone: "Europe/Paris"
});
// { kind: "period", start: "2026-04-30T22:00:00.000Z", end: "2026-05-05T22:00:00.000Z",
//   local: { start: "2026-05-01T00:00:00+02:00", end: "2026-05-06T00:00:00+02:00", ... },
//   precision: "day", text: "from 1 to 5 May 2026", rule: "as written", label: "1 May 2026 to 5 May 2026" }

read("the invoice on 03/04/2026", {
  now: new Date(),
  timeZone: "Europe/Paris"
});
// { kind: "question", reason: "numeric-order", words: "on 03/04/2026",
//   text: "\"on 03/04/2026\" can be read two ways: \"3 April 2026\" or \"4 March 2026\". Which day do you mean?",
//   options: [ { label: "3 April 2026", start, end, ... }, { label: "4 March 2026", ... } ] }

read("the top 5 customers", { now: new Date(), timeZone: "Europe/Paris" });
// { kind: "none" }
```

## Why it asks

A date that is almost right is worse than no date: the answer looks fine and is
wrong. So the library never guesses. When an expression has two sensible
readings ("03/04/2026", "next Friday", "at 5", "early March", "this weekend") it
returns a question that names the doubted words, offers the readings as exact
periods where the rules give them, and suggests a period for a date picker where
the rules give one. When it cannot read every time word in the text, it asks
rather than read part of it: "1 year and a week ago" is never "a week ago".

Asking instead of guessing is not configurable. The conventions that decide a
reading when there is only one sensible answer are: see the table below.

The full rules, with examples for every form, are in [RULES.md](RULES.md).

## API

```ts
function read(text: string, options: ReadOptions): Reading;

interface ReadOptions {
  now: Date | string | number; // the request clock
  timeZone: string; // IANA name, for example "Europe/Paris"
  context?: { start: Date | string | number; end: Date | string | number };
  conventions?: ConventionsInput; // any subset of the table below
}

type Reading = Period | Question | { kind: "none" };

interface Period {
  kind: "period";
  start: string; // ISO instant in UTC
  end: string; // ISO instant in UTC, exclusive
  local: { start: string; end: string; timeZone: string }; // the same in local time
  precision: "second" | "minute" | "day" | "week" | "month" | "year";
  label: string; // "6 May 2026", "1 May 2026 to 5 May 2026"
  text: string; // the words that were read
  rule: string; // the convention used, for example "weeks start on Monday"
}

interface Question {
  kind: "question";
  reason: QuestionReason; // the type of doubt, for example "numeric-order"
  words: string; // the doubted words as typed
  text: string; // one plain English question
  options: ExactPeriod[]; // the exact periods to choose from, where the rules give them
  suggestion?: Suggestion; // a period to pre-fill a picker, where the rules give one
}
```

`ExactPeriod` has the same `start`, `end`, `local`, `precision` and `label` as a
period. A `Suggestion` has `start` and `end` where known (an end with no usable
start suggests only the end), `local` and `label`.

`context` is the range the user is looking at, with an exclusive end. "Until 5
May" starts at its start when it starts earlier; otherwise the library asks from
when. A clock time with no day uses the context's day when the context is one
day, and asks which day otherwise.

`read` throws a `RangeError` for an unknown time zone, an invalid clock or an
invalid convention. `DEFAULT_CONVENTIONS` and `DEFAULT_NAMED_DAYS` are exported.

Question reasons: `numeric-order`, `weekday-today`, `weekday-mismatch`,
`next-weekday`, `vague-period`, `part-of-day`, `clock-day`, `bare-hour`,
`event-relative`, `backwards`, `hijri`, `several-dates`, `from-when`,
`rolling-or-calendar`, `exclusion`, `invalid-date`, `unread`, `weekend`,
`named-period`, `month-week`, `part-of-period`, `alternatives`, `time-zone`,
`name-or-day`, `country`.

`country` asks about a holiday name that means a different day in different
countries ("Thanksgiving", "Independence Day"): the common countries' days
are the options. Setting the `country` convention reads it instead.

The example a question gives is written from the question: its suggestion when
there is one, as text that reads back to exactly that period, otherwise today.

## Configuration

Every convention has today's behaviour as its default.

| Option                     | Default                                                                                                                                 | Changed, for example                                                                         | Effect                                                                                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `weekStart`                | `"monday"`                                                                                                                              | `"sunday"`                                                                                   | "last week" asked on Tuesday 8 Dec 2026 is 29 Nov to 5 Dec instead of 30 Nov to 6 Dec. Week numbers stay ISO weeks                                                                                                                   |
| `rollingIncludesToday`     | `true`                                                                                                                                  | `false`                                                                                      | "last 7 days" on 8 Dec is 1 to 7 Dec instead of 2 to 8 Dec                                                                                                                                                                           |
| `unitsAgo`                 | `"calendar-unit"`                                                                                                                       | `"same-day"`                                                                                 | "2 months ago" on 8 Dec is 8 October instead of all of October; also quarters, years and decades                                                                                                                                     |
| `dayPartHours`             | morning `[[0, 11]]`, afternoon and evening `[[12, 23]]`, night `[[18, 23], [0, 5]]`                                                     | `{ evening: [[16, 23]] }`                                                                    | the hours a day-part allows for a bare hour: "six yesterday evening" is 18:00; with the change, "two yesterday evening" is asked about instead of read as 14:00                                                                      |
| `weekdayAlone`             | `"past"`                                                                                                                                | `"coming"`                                                                                   | "on Friday" asked on Tuesday 8 Dec is 11 Dec instead of 4 Dec. Today's weekday is asked about either way                                                                                                                             |
| `workingDays`              | not set                                                                                                                                 | `["monday", "tuesday", "wednesday", "thursday", "friday"]`                                   | when set, "the last business day", "3 working days ago", "the next business day", "the last 5 working days" and "this working week" are read instead of asked about                                                                  |
| `fiscalYear`               | not set                                                                                                                                 | `{ startMonth: 4, startDay: 1, named: "end-year" }`                                          | when set, "FY25", "this fiscal year", "fiscal Q1", "the last fiscal quarter", "tax year 2025" and "fiscal year to date" are read instead of asked about. `named` says whether FY25 is the year that ends (default) or starts in 2025 |
| `namedDays`                | `DEFAULT_NAMED_DAYS`: 190 holidays and named days, each by its rule, and 25 names shared by several days. See [Named days](#named-days) | `[...DEFAULT_NAMED_DAYS, { names: ["Founders' Day"], month: 3, weekday: "friday", nth: 1 }]` | named days by rule; with no year, the most recent one not after today                                                                                                                                                                |
| `country`                  | not set                                                                                                                                 | `"US"`                                                                                       | an ISO 3166-1 alpha-2 code (`"UK"` is read as `"GB"`): a holiday name that differs by country reads as that country's day instead of asking                                                                                          |
| `suggestions.monthThirds`  | `[10, 20]`                                                                                                                              | `[7, 21]`                                                                                    | "early March" suggests 1 to 7 March                                                                                                                                                                                                  |
| `suggestions.aroundDays`   | `2`                                                                                                                                     | `1`                                                                                          | "around 5 May" suggests 4 to 6 May                                                                                                                                                                                                   |
| `suggestions.otherDayDays` | `7`                                                                                                                                     | `3`                                                                                          | "the other day" suggests the 3 days before today                                                                                                                                                                                     |
| `suggestions.recentDays`   | `30`                                                                                                                                    | `14`                                                                                         | "recently" suggests the last 14 days, today included                                                                                                                                                                                 |
| `suggestions.dayParts`     | morning `[6, 12]`, afternoon `[12, 18]`, evening `[18, 24]`, night `[22, 30]`, lunchtime `[12, 14]`, business hours `[9, 17]`           | `{ morning: [8, 12] }`                                                                       | "yesterday morning" suggests 08:00 to 12:00; an end past 24 runs into the next day                                                                                                                                                   |

```ts
read("the last 5 working days", {
  now: new Date(),
  timeZone: "Asia/Dubai",
  conventions: {
    weekStart: "sunday",
    workingDays: ["monday", "tuesday", "wednesday", "thursday", "friday"]
  }
});
```

## Named days

`namedDays` lists the holidays and other days read by name. Each entry has
`names` (any letter case; the first is the one shown) and one rule:

```ts
{ names: ["Christmas Day"], month: 12, day: 25 }                    // a fixed date
{ names: ["US Thanksgiving"], month: 11, weekday: "thursday", nth: 4 } // the nth weekday of a month
{ names: ["US Memorial Day"], month: 5, weekday: "monday", nth: -1 }   // the last one
{ names: ["Victoria Day"], month: 5, day: 25, weekday: "monday", nth: -1 } // the Monday before 25 May
{ names: ["Good Friday"], easter: "western", offset: -2 }             // days from Easter
{ names: ["Orthodox Easter"], easter: "orthodox" }                    // by the Julian computus
{ names: ["Black Friday"], after: "US Thanksgiving", offset: 1 }      // days from another named day
{ names: ["Eid al-Fitr"], calendar: "islamic-umalqura", month: 10, day: 1 }
{ names: ["Purim"], calendar: "hebrew", month: "adar", day: 14 }      // Hebrew months by name
{ names: ["Chinese New Year"], calendar: "chinese", month: 1, day: 1 } // also "dangi", the Korean calendar
```

Any rule also takes:

| Field         | Meaning                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------- |
| `offset`      | days added to the day the rule gives                                                     |
| `length`      | days the period lasts, or `"month"` for the whole month of another calendar ("Ramadan")  |
| `through`     | the named day the period lasts through ("Advent" through "Christmas Eve")                |
| `shift`       | `{ on: "sunday", days: -1 }`: moves the day when it falls on that weekday ("King's Day") |
| `since`       | the first year the rule holds; earlier years are asked about                             |
| `except`      | years the day moved from its rule; they are asked about                                  |
| `description` | how the period's `rule` describes the day; made from the rule when left out              |

A name shared by several days lists them by one of their names:

```ts
{ names: ["Thanksgiving"], byCountry: { US: "US Thanksgiving", CA: "Canadian Thanksgiving" } }
{ names: ["Eid"], oneOf: ["Eid al-Fitr", "Eid al-Adha"] }
{ names: ["Lunar New Year"], byCountry: { "*": "Chinese New Year", KR: "Seollal", VN: null } }
```

`byCountry` gives each country's day, the most used first; `"*"` is the day for
no country and any country not listed, and `null` asks. Without a day for the
`country` convention, the name asks between its days, at most six, with the
reason `country`; with `oneOf`, it asks between those days with the reason
`named-period` unless `byCountry` settles it.

With no year, a named day is the most recent one not after today; `next`,
`last` and `this` give the next one, the most recent one that is over and the
one this year. A lunar day that falls twice in a year ("Eid al-Fitr 2033") is
asked about, with both offered.

Days of another calendar come from the calendars built into `Intl`. A runtime
without them (a small-ICU build) gets a question, never a guess. The start of a
Chinese or Korean month is checked against the new moon and its solar term,
computed after Meeus, and asked about when the new moon falls within minutes of
midnight, where calendars disagree. Named days are read for the years 1900 to 2099.

## Command line

```
calendo [options] <text>

  --now <ISO>       the clock to read against (default: now)
  --zone <IANA>     the time zone (default: the system zone)
  --country <XX>    a two-letter country code
  --json            print the reading as JSON
  --help, --version
```

It prints the reading in plain lines and exits with 0 for a period, a question
or no date, and with 1 for bad options.

## Time zones

Time zones come from `moment-timezone`, with the zone data pinned to tzdb 2026f
in `src/data`. Importing the library loads that data into the `moment-timezone`
instance it uses, so periods and labels come from the same data.

## Scope

English only. Other languages are not read.

## Development

```
npm install
npm run test:quick
npm test
npm run typecheck
npm run build
npm run check:package
```

## Licence

MIT, see [LICENSE](LICENSE). `src/spelling.ts` holds a short word list derived from
SCOWL, under the notice it carries.
