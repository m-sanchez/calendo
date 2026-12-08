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

read("the invoice on 03/04/2026", { now: new Date(), timeZone: "Europe/Paris" });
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
`name-or-day`.

## Configuration

Every convention has today's behaviour as its default.

| Option                     | Default                                                                                                                                                                                                                                                                                                                             | Changed, for example                                                         | Effect                                                                                                                                                                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `weekStart`                | `"monday"`                                                                                                                                                                                                                                                                                                                          | `"sunday"`                                                                   | "last week" asked on Tuesday 8 Dec 2026 is 29 Nov to 5 Dec instead of 30 Nov to 6 Dec. Week numbers stay ISO weeks                                                                                                                   |
| `rollingIncludesToday`     | `true`                                                                                                                                                                                                                                                                                                                              | `false`                                                                      | "last 7 days" on 8 Dec is 1 to 7 Dec instead of 2 to 8 Dec                                                                                                                                                                           |
| `unitsAgo`                 | `"calendar-unit"`                                                                                                                                                                                                                                                                                                                   | `"same-day"`                                                                 | "2 months ago" on 8 Dec is 8 October instead of all of October; also quarters, years and decades                                                                                                                                     |
| `dayPartHours`             | morning `[[0, 11]]`, afternoon and evening `[[12, 23]]`, night `[[18, 23], [0, 5]]`                                                                                                                                                                                                                                                 | `{ evening: [[16, 23]] }`                                                    | the hours a day-part allows for a bare hour: "six yesterday evening" is 18:00; with the change, "two yesterday evening" is asked about instead of read as 14:00                                                                      |
| `weekdayAlone`             | `"past"`                                                                                                                                                                                                                                                                                                                            | `"coming"`                                                                   | "on Friday" asked on Tuesday 8 Dec is 11 Dec instead of 4 Dec. Today's weekday is asked about either way                                                                                                                             |
| `workingDays`              | not set                                                                                                                                                                                                                                                                                                                             | `["monday", "tuesday", "wednesday", "thursday", "friday"]`                   | when set, "the last business day", "3 working days ago", "the next business day", "the last 5 working days" and "this working week" are read instead of asked about                                                                  |
| `fiscalYear`               | not set                                                                                                                                                                                                                                                                                                                             | `{ startMonth: 4, startDay: 1, named: "end-year" }`                          | when set, "FY25", "this fiscal year", "fiscal Q1", "the last fiscal quarter", "tax year 2025" and "fiscal year to date" are read instead of asked about. `named` says whether FY25 is the year that ends (default) or starts in 2025 |
| `namedDays`                | `DEFAULT_NAMED_DAYS` (New Year's Day, New Year's Eve, Christmas Day, Christmas Eve, Boxing Day, Valentine's Day, Halloween, St Patrick's Day, Juneteenth, Bastille Day, ANZAC Day, Australia Day, Waitangi Day, Earth Day, Epiphany, the first day of Kwanzaa, leap day, India's Independence Day and Republic Day, Gandhi Jayanti) | `[...DEFAULT_NAMED_DAYS, { names: ["independence day"], month: 7, day: 4 }]` | named days with a fixed date; with no year, the most recent one not after today                                                                                                                                                      |
| `suggestions.monthThirds`  | `[10, 20]`                                                                                                                                                                                                                                                                                                                          | `[7, 21]`                                                                    | "early March" suggests 1 to 7 March                                                                                                                                                                                                  |
| `suggestions.aroundDays`   | `2`                                                                                                                                                                                                                                                                                                                                 | `1`                                                                          | "around 5 May" suggests 4 to 6 May                                                                                                                                                                                                   |
| `suggestions.otherDayDays` | `7`                                                                                                                                                                                                                                                                                                                                 | `3`                                                                          | "the other day" suggests the 3 days before today                                                                                                                                                                                     |
| `suggestions.recentDays`   | `30`                                                                                                                                                                                                                                                                                                                                | `14`                                                                         | "recently" suggests the last 14 days, today included                                                                                                                                                                                 |
| `suggestions.dayParts`     | morning `[6, 12]`, afternoon `[12, 18]`, evening `[18, 24]`, night `[22, 30]`, lunchtime `[12, 14]`, business hours `[9, 17]`                                                                                                                                                                                                       | `{ morning: [8, 12] }`                                                       | "yesterday morning" suggests 08:00 to 12:00; an end past 24 runs into the next day                                                                                                                                                   |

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

## Time zones

Time zones come from `moment-timezone`, with the zone data pinned to tzdb 2026f
in `src/data`. Importing the library loads that data into the `moment-timezone`
instance it uses, so periods and labels come from the same data.

## Scope

English only. Other languages are not read.

## Development

```
npm install
npm test
npm run typecheck
npm run build
```

## Licence

MIT, see [LICENSE](LICENSE). `src/spelling.ts` holds a short word list derived from
SCOWL, under the notice it carries.
