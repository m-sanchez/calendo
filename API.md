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
//   precision: "day", text: "from 1 to 5 May 2026", rule: "as written", basis: "explicit",
//   label: "1 May 2026 to 5 May 2026" }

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
wrong. So when a date could mean two things, the library asks rather than
picking one. When an expression has two sensible readings ("03/04/2026", "next
Friday", "at 5", "early March", "this weekend") it returns a question that names
the doubted words, offers the readings as exact periods where the rules give
them, and suggests a period for a date picker where the rules give one. When it
cannot read every time word in the text, it asks rather than read part of it:
"1 year and a week ago" is not read as "a week ago". The rules can still be
wrong for a sentence they did not foresee; please report one.

Asking instead of guessing is not configurable. The conventions that decide a
reading when there is only one sensible answer are: see the table below.

The full rules, with examples for every form, are in [RULES.md](RULES.md).

## API

```ts
function read(text: string, options: ReadOptions): Reading;

interface ReadOptions {
  now: Date | number | string; // the request clock
  timeZone: string; // IANA name, for example "Europe/Paris"
  context?: { start: Date | number | string; end: Date | number | string };
  conventions?: ConventionsInput; // any subset of the table below
  maxLength?: number; // the longest text read, 10,000 characters by default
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
  basis: "explicit" | "relative" | "inferred"; // as written, counted from now, or with a part such as the year inferred
  holidays?: Holiday[]; // the named days it was read from, if any
}

interface Holiday {
  name: string; // "Eid al-Fitr"
  calendar:
    | "gregorian"
    | "julian"
    | "islamic-umalqura"
    | "hebrew"
    | "chinese"
    | "dangi";
  basis: "fixed" | "rule" | "calendar"; // a fixed date, a rule such as days from Easter, or a day of another calendar
  observance: "calculated"; // calendo calculates the date; where the day is kept, it can be another day
  startsEvening?: true; // it begins at sunset the evening before; the period is the civil day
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

`ExactPeriod` has the same `start`, `end`, `local`, `precision`, `label` and
`holidays` as a period. A `Suggestion` has `start` and `end` where known (an end
with no usable start suggests only the end), `local` and `label`. Local times
carry milliseconds only when the instant has them.

`now`, `context.start` and `context.end` take a `Date`, milliseconds since 1970,
or an ISO 8601 string with `Z` or an offset, such as `"2026-12-07T12:00:00+01:00"`.
A string without one, such as `"2026-12-07T12:00"`, names a different instant
in each time zone, so `read` throws a `RangeError` that says so rather than pick
one.

`context` is the range the user is looking at, with an exclusive end. "Until 5
May" starts at its start when it starts earlier; otherwise the library asks from
when. A clock time with no day uses the context's day when the context is one
day, and asks which day otherwise.

Dates are read for the years 1900 to 2099: a date outside them is asked about
with the reason `invalid-date`, and `now` must fall in them. Time zones follow
tzdb 2026f, so a change of the rules announced after it is not known.

### Errors

`read` throws a `TypeError` when `text` is not a string or a clock is not a
`Date`, number or string, and a `RangeError` for an unknown time zone, an
invalid or out-of-range clock, a clock string without an offset, or an invalid
convention. It throws a `CalendoError`, which extends `RangeError`, when it
stops reading a text, and never returns part of a reading:

| `code`             | When                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `input-too-long`   | the text is longer than `maxLength` characters (10,000 by default). The text is never cut short          |
| `complexity-limit` | the text names more dates and times than one reading can cover, or chains more of them than it can check |

```ts
import { CalendoError, read, type Reading } from "calendo";

function readOrRefuse(text: string): Reading | undefined {
  try {
    return read(text, { now: new Date(), timeZone: "Europe/Paris" });
  } catch (error) {
    if (error instanceof CalendoError) return undefined; // ask for a shorter text
    throw error;
  }
}
```

`DEFAULT_CONVENTIONS`, `DEFAULT_NAMED_DAYS` and `DEFAULT_MAX_LENGTH` are
exported.

Question reasons: `numeric-order`, `weekday-today`, `weekday-mismatch`,
`next-weekday`, `vague-period`, `part-of-day`, `clock-day`, `bare-hour`,
`event-relative`, `backwards`, `hijri`, `several-dates`, `from-when`, `until-when`,
`time-or-date`,
`rolling-or-calendar`, `exclusion`, `invalid-date`, `unread`, `weekend`,
`named-period`, `month-week`, `part-of-period`, `alternatives`, `time-zone`,
`name-or-day`, `country`, `observance`, `fractional-seconds`, `year-alone`,
`clock-invalid`, `recurring`.

`country` asks about a holiday name that means a different day in different
countries ("Thanksgiving", "Independence Day"): the common countries' days
are the options. Setting the `country` convention reads it instead.

`observance` asks about an Islamic or Jewish holiday when `religiousHolidays` is
`"ask"`: the day it is kept can differ from the calculated one, which is offered.

`until-when` asks about a range whose end is left open ("10pm to ?? last fri",
"from the fifth to, well"): it has a start but no end.

`time-or-date` asks about two numbers joined by a dash with no other date
("calls 8-9"): they can be hours or a day and a month, and both are offered.

`fractional-seconds` asks when `fractionalSeconds` is `"ask"` and the written
times carry fractions of a second: the whole seconds they fall in are offered.

`year-alone` asks about a year said with no time word ("2024 Lina call count"):
that whole year is offered as the one choice. `clock-invalid` asks about
minutes that cannot be read ("at 4:2X pm"), and `recurring` about a time that
repeats ("every Friday", "only on weekends").

The example a question gives is written from the question: its suggestion when
there is one, as text that reads back to exactly that period, otherwise today.

## Configuration

Every convention has today's behaviour as its default.

| Option                     | Default                                                                                                                                 | Changed, for example                                                                         | Effect                                                                                                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `weekStart`                | `"monday"`                                                                                                                              | `"sunday"`                                                                                   | "last week" asked on Tuesday 8 Dec 2026 is 29 Nov to 5 Dec instead of 30 Nov to 6 Dec. Week numbers stay ISO weeks                                                                                                                                   |
| `rollingIncludesToday`     | `true`                                                                                                                                  | `false`                                                                                      | "last 7 days" on 8 Dec is 1 to 7 Dec instead of 2 to 8 Dec                                                                                                                                                                                           |
| `unitsAgo`                 | `"calendar-unit"`                                                                                                                       | `"same-day"`                                                                                 | "2 months ago" on 8 Dec is 8 October instead of all of October; also quarters, years and decades                                                                                                                                                     |
| `dayPartHours`             | morning `[[0, 11]]`, afternoon and evening `[[12, 23]]`, night `[[18, 23], [0, 5]]`                                                     | `{ evening: [[16, 23]] }`                                                                    | the hours a day-part allows for a bare hour: "six yesterday evening" is 18:00; with the change, "two yesterday evening" is asked about instead of read as 14:00                                                                                      |
| `weekdayAlone`             | `"past"`                                                                                                                                | `"coming"`                                                                                   | "on Friday" asked on Tuesday 8 Dec is 11 Dec instead of 4 Dec. Today's weekday is asked about either way                                                                                                                                             |
| `workingDays`              | not set                                                                                                                                 | `["monday", "tuesday", "wednesday", "thursday", "friday"]`                                   | when set, "the last business day", "3 working days ago", "the next business day", "the last 5 working days" and "this working week" are read instead of asked about                                                                                  |
| `fiscalYear`               | not set                                                                                                                                 | `{ startMonth: 4, startDay: 1, named: "end-year" }`                                          | when set, "FY25", "this fiscal year", "fiscal Q1", "the last fiscal quarter", "tax year 2025" and "fiscal year to date" are read instead of asked about. `named` says whether FY25 is the year that ends (default) or starts in 2025                 |
| `namedDays`                | `DEFAULT_NAMED_DAYS`: 191 holidays and named days, each by its rule, and 25 names shared by several days. See [Named days](#named-days) | `[...DEFAULT_NAMED_DAYS, { names: ["Founders' Day"], month: 3, weekday: "friday", nth: 1 }]` | named days by rule; with no year, the most recent one not after today                                                                                                                                                                                |
| `country`                  | not set                                                                                                                                 | `"US"`                                                                                       | an ISO 3166-1 alpha-2 code (`"UK"` is read as `"GB"`): a holiday name that differs by country reads as that country's day instead of asking                                                                                                          |
| `religiousHolidays`        | `"read"`                                                                                                                                | `"ask"`                                                                                      | an Islamic or Jewish holiday asks, with the reason `observance` and the calculated period as its option, since the day it is kept can differ                                                                                                         |
| `fractionalSeconds`        | `"keep"`                                                                                                                                | `"ask"`                                                                                      | written fractions of a second ask, with the reason `fractional-seconds` and the whole seconds as the option: "2026-03-01T10:00:00.250Z through 2026-03-01T10:00:00.750Z" offers 10:00:00 to 10:00:01 UTC, for a caller that holds whole seconds only |
| `suggestions.monthThirds`  | `[10, 20]`                                                                                                                              | `[7, 21]`                                                                                    | "early March" suggests 1 to 7 March                                                                                                                                                                                                                  |
| `suggestions.aroundDays`   | `2`                                                                                                                                     | `1`                                                                                          | "around 5 May" suggests 4 to 6 May                                                                                                                                                                                                                   |
| `suggestions.otherDayDays` | `7`                                                                                                                                     | `3`                                                                                          | "the other day" suggests the 3 days before today                                                                                                                                                                                                     |
| `suggestions.recentDays`   | `30`                                                                                                                                    | `14`                                                                                         | "recently" suggests the last 14 days, today included                                                                                                                                                                                                 |
| `suggestions.dayParts`     | morning `[6, 12]`, afternoon `[12, 18]`, evening `[18, 24]`, night `[22, 30]`, lunchtime `[12, 14]`, business hours `[9, 17]`           | `{ morning: [8, 12] }`                                                                       | "yesterday morning" suggests 08:00 to 12:00; an end past 24 runs into the next day                                                                                                                                                                   |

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
`named-period` unless `byCountry` settles it. A country named after the name
settles it as the convention does: "Thanksgiving in Canada", "Independence Day
in India". Country names come from the runtime's English region names.

The word holiday after a name reads as the day itself, also with public, bank,
federal, national or official before it ("the Bastille Day holiday"). After
"the", it can stand for the last word Day of a name whose other words begin no
other named day and are not a country ("the Assumption holiday" is Assumption
Day; "the Canada holiday" is a trip).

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

  --now <ISO>       the clock to read against, with Z or an offset (default: now)
  --zone <IANA>     the time zone (default: the system zone)
  --country <XX>    a two-letter country code
  --json            print the reading as JSON
  --help, --version
```

It prints the reading in plain lines and exits with 0 for a period, a question
or no date, and with 1 for bad options.

## Time zones

The zone data is pinned to tzdb 2026f in `src/data`. calendo has no runtime
dependencies: its build carries its own copy of `moment` and of the data-free
`moment-timezone` entry, and loads each of its pinned zones into that copy the
first time it is used. A `moment` or `moment-timezone` your app loads is never
changed, in either load order.

## Module formats

The package has a CommonJS build for `require` and an ES module build for
`import`, each with its own type declarations, and works with TypeScript's
`node16`, `nodenext` and `bundler` module resolution. It needs Node 22 or later.

An app that loads calendo both ways gets two copies of it, a dual-package
hazard: a `CalendoError` thrown by one copy is not an instance of the other
copy's class. Load it one way, or check `error.name === "CalendoError"` and
`error.code`. Readings are plain objects and do not depend on the copy.

## JSON Schema

`calendo/schema` is a JSON Schema (draft-07) of what `read` returns, for
validating results that cross a process or a model:

```ts
const schema = require("calendo/schema");
```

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
npm run check:performance
node scripts/check-docs.js
```

`check:performance` reads each kind of long text up to the length limit, each
in its own process, and fails when a read takes more than 100 ms warm, the
first read more than 250 ms or loading more than 200 ms. It also prints the
numbers in the README's Performance section: the warm median and p95 over 1,000
sentences of the fresh test set, the heap used after loading and after those
reads, the slowest kind of long text and the size of the browser bundle.

## Licence

MIT, see [LICENSE](LICENSE). `src/spelling.ts` holds a short word list derived from
SCOWL, under the notice it carries. The build bundles `moment` and
`moment-timezone`, both MIT; `dist/THIRD-PARTY-LICENSES.txt` has their notices
and the word list's.
