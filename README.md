<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="Calendo.js: plain English in, exact dates out. When it isn't sure, it asks." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/calendo"><img src="https://img.shields.io/npm/v/calendo?color=0d9488" alt="npm version"></a>
  <a href="https://github.com/m-sanchez/calendo/actions/workflows/ci.yml"><img src="https://github.com/m-sanchez/calendo/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/license-MIT-0d9488" alt="MIT licence">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/tests-13%2C000%2B-0d9488" alt="13,000+ tests">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#using-it-with-an-ai-model">With an AI model</a> ·
  <a href="#see-it-read">See it read</a> ·
  <a href="#it-asks-instead-of-guessing">Questions</a> ·
  <a href="#every-convention-is-a-setting">Settings</a> ·
  <a href="#holidays">Holidays</a> ·
  <a href="#try-it-from-a-terminal">Terminal</a> ·
  <a href="#performance">Performance</a> ·
  <a href="#how-it-compares">Benchmark</a> ·
  <a href="#faq">FAQ</a>
</p>

> **Try it live.** [The demo page](https://m-sanchez.github.io/calendo/) reads what you type, with your own clock and time zone.

---

Date parsers share one habit: **they guess**. *"Last month"* turns into a single day. *"At 5"* quietly becomes five in the morning. A colleague called *May* becomes the 1st of May. Nobody notices until the numbers are wrong.

**When a date could mean two things, calendo asks rather than picking one.** It is a natural language date parser for TypeScript and JavaScript: give it what a person typed and it returns exactly one of three things:

| | You get | When |
|---|---|---|
| ✅ | **a period** | the text has one sensible reading: exact start, exact end, and how precise it is |
| ❓ | **a question** | it has more than one: the words in doubt, the options as exact periods, often a suggestion |
| ⬜ | **no date** | there is no date in the text, even when it is full of numbers and names |

Search boxes, chatbots, AI assistants, report filters, log queries: anywhere people type when they mean, calendo turns it into an exact range, or a question you can show.

## Quick start

```bash
npm install calendo
```

```ts
import { read } from "calendo";

const options = { now: "2026-12-07T12:00:00+01:00", timeZone: "Europe/Paris" };

read("sales last month", options);
// { kind: "period", start: "2026-10-31T23:00:00.000Z", end: "2026-11-30T23:00:00.000Z",
//   precision: "month", label: "1 Nov 2026 to 30 Nov 2026", text: "last month", ... }

read("the invoice from 03/04/2026", options);
// { kind: "question", reason: "numeric-order", words: "from 03/04/2026",
//   text: "\"from 03/04/2026\" can be read two ways: \"3 April 2026\" or \"4 March 2026\". Which day do you mean?",
//   options: [ { label: "3 April 2026", ... }, { label: "4 March 2026", ... } ] }

read("upgrade to version 4.2.1", options);
// { kind: "none" }
```

Every period has an exclusive `end`, comes in UTC with the local times alongside, and carries a `rule` that says in plain words how it was read, and a `basis` that says whether it was read as written (`explicit`), counted from `now` (`relative`) or with a part such as the year inferred (`inferred`).

`now` is a `Date`, milliseconds since 1970, or an ISO 8601 string with `Z` or an offset; a string without one throws a `RangeError`, since it names a different instant in each zone. Text longer than `maxLength` (10,000 characters by default) throws a `CalendoError` with the code `input-too-long`, and a text that names more dates than one reading can cover throws one with the code `complexity-limit`; a text is never cut short or read in part.

calendo needs Node 22 or later and has no runtime dependencies to install: `moment` and the data-free build of `moment-timezone` are bundled inside it, with their MIT licence notices in `dist/THIRD-PARTY-LICENSES.txt`. It ships CommonJS and ES module builds with their types.

## Using it with an AI model

Language models don't know what day it is unless you tell them, and when a date could mean two things they tend to pick one without saying. Give the model calendo as a tool, and keep the clock, the time zone and the dates on your side:

```ts
import { read } from "calendo";

// What the model sees: it passes the user's words, and nothing else.
const readDatesTool = {
  name: "read_dates",
  description:
    "Reads the dates in the user's words. Returns a period, a question for the user, or no date.",
  parameters: {
    type: "object",
    properties: {
      text: { type: "string", description: "The user's words about dates, as typed" }
    },
    required: ["text"],
    additionalProperties: false
  }
};

// What your app runs when the model calls the tool.
async function onReadDates(input: { text: string }, user: User) {
  // The clock and the time zone come from your app, never from the model.
  const found = read(input.text, { now: new Date(), timeZone: user.timeZone });

  // A question goes to the user, and only the user picks an option.
  const period =
    found.kind === "question"
      ? await askUser(found.text, found.options)
      : found.kind === "period"
        ? found
        : undefined;

  // Your code applies the dates; the model is only told what was applied.
  if (period) await applyDateFilter(period.start, period.end);
  return period ? `Showing ${period.label}.` : "No dates mentioned.";
}
```

`User`, `askUser` (it shows the question and returns the option the user picked, if any) and `applyDateFilter` are placeholders for your own code, and the tool takes the shape your model's API expects. The dates your app applies come from `read`, not from text the model wrote, so a model that copies a date wrong cannot change them. The result depends only on the text, the clock and the time zone, which makes it easy to test, and its JSON Schema ships in the package as `calendo/schema`.

## See it read

Real results, read on Monday 7 December 2026 at 12:00 in Paris.

| You write | calendo reads |
|---|---|
| `sales last month` | 1 Nov to 30 Nov 2026 |
| `orders from the 3 days before last Friday` | 1 Dec to 3 Dec 2026 |
| `expenses for the fortnight ending yesterday` | 23 Nov to 6 Dec 2026 |
| `tickets from noon yesterday to now` | 6 Dec 12:00 to 7 Dec 12:00 |
| `the meeting two weeks and a day ago` | 22 Nov 2026 |
| `the 2nd Monday of last month` | 9 Nov 2026 |
| `errors in the past 90 minutes` | 10:30 to 12:00 today |
| `revenue in Q3'23` · `H1 2025` | Jul to Sep 2023 · Jan to Jun 2025 |
| `the first trimester of 2025` | Jan to Mar 2025 |
| `yesterdy` · `yday` · `lastweek` · `LAST WEEK` | typos, shorthand and caps, read as meant |
| `payments on April ate` | 8 Apr 2026 (a dictated "eighth") |
| `logins between 2 and 4pm UTC yesterday` | 6 Dec 14:00 to 16:00 UTC |
| `the standup at 9:00 New York time yesterday` | 6 Dec 09:00 in New York |
| `sales since Black Friday` · `calls during Ramadan 2025` | 27 Nov to 7 Dec 2026 · 1 Mar to 29 Mar 2025 |

And just as important, what it leaves alone:

| You write | calendo reads |
|---|---|
| `a 90-minute meeting` | no date: a duration |
| `upgrade to version 4.2.1` | no date: a version |
| `Is May joining us?` | no date: a name |
| `the top 10 customers` | no date: a count |
| `the iPhone 15 launch` | no date: a product |

## It asks instead of guessing

When there is more than one reading, calendo says exactly what it is unsure about. Each question carries the words in doubt, the options as exact periods where they exist, and a suggestion where one makes sense. Your app can turn that into a one-click date picker.

| You write | calendo asks | and offers |
|---|---|---|
| `the invoice from 03/04/2026` | 3 April or 4 March? | both, as exact days |
| `open tickets until Friday` | Friday 4 or Friday 11 December? | both, as exact days |
| `the meeting at 5` | 05:00 or 17:00? | |
| `orders from early March` | which days? | suggests 1 to 10 March |
| `photos from around 5 May` | which days? | suggests 3 to 7 May |
| `errors yesterday morning` | which hours? | suggests 06:00 to 12:00 |
| `sales until 2019` | from when? | |
| `orders on Thanksgiving` | the US or the Canadian one? | both, as exact days |

The reasons are a fixed list your code can switch on: `numeric-order`, `bare-hour`, `next-weekday`, `vague-period`, `part-of-day`, `from-when`, `event-relative`, `several-dates`, `recurring`, `alternatives`, `exclusion`, `named-period`, `year-alone`, `country`, `time-zone` and more.

The full API, every option and every result field: [API.md](API.md).

## What it reads

- **Everyday dates**: today, yesterday, this quarter, H1 2025, the week before last, since March, until Friday.
- **Composed forms**: windows at an anchor, lengths before or after a day, the first or last N units of a period, whole units counted back, ranges between any two dates or times.
- **Sloppy typing**: typos, glued words, chat shorthand (`yday`, `tmrw`, `thru`, `wk`, `mths`), ALL CAPS.
- **Voice dictation**: sound-alike numbers (`April ate`, `the forth of March`).
- **Time zones**: UTC, GMT, offsets and city names, with daylight saving handled.
- **Holidays**: 191 named days read as exact dates, from Good Friday and Thanksgiving to Eid al-Fitr, Hanukkah and Chinese New Year, each in its own calendar. See [Holidays](#holidays).
- **A vocabulary of 400+ time words** with plurals, short forms and chat spellings: fortnight, trimester, semester, decade, weeknight, business day. A unit word it does not know makes it ask rather than drop it.
- **What is not a date**: durations, versions, counts, ids, products and names stay untouched.

## Every convention is a setting

Teams disagree on what a week is. calendo lets you say so.

```ts
read("revenue in fiscal Q1", {
  now: new Date(),
  timeZone: "America/New_York",
  conventions: {
    weekStart: "sunday",
    fiscalYear: { startMonth: 10 },
    workingDays: ["monday", "tuesday", "wednesday", "thursday", "friday"]
  }
});
```

| Setting | Default |
|---|---|
| `weekStart` | Monday |
| `rollingIncludesToday` ("last 7 days" includes today) | yes |
| `unitsAgo` ("2 months ago") | the whole calendar month, or the same day |
| `weekdayAlone` ("on Friday") | the most recent one, or the coming one |
| `dayPartHours` | the hours of morning, afternoon, evening and night |
| `workingDays` | not set: "business day" is asked about |
| `fiscalYear` | not set: "fiscal Q1" is asked about |
| `namedDays` | 191 holidays and named days, each by its rule, extendable |
| `country` | not set: a holiday name that differs by country is asked about, unless the text names the country |
| `religiousHolidays` | read: set `"ask"` to have Islamic and Jewish holidays ask |
| `fractionalSeconds` | kept: set `"ask"` to have written fractions of a second ask for the whole seconds |
| `suggestions` | what a date picker is pre-filled with |

Asking instead of guessing is not a setting. It is the point.

## Holidays

calendo reads 191 holidays and named days as exact dates, in every form it reads a day: with a year (`Good Friday 2025`), with no year (the most recent one not after today), `next`, `last` and `this`, `the week before`, `since` and ranges. The word holiday after one reads as the day itself (`the Bastille Day holiday`, `the Assumption holiday in France`). Days of other calendars (Umm al-Qura, Hebrew, Chinese and Korean) come from the calendars built into `Intl`, and each period lists the named days it was read from in `holidays`.

A name that means a different day in different countries (Thanksgiving, Independence Day, Mother's Day) follows the `country` setting or a country named beside it (`Independence Day in India`), and otherwise asks with each country's day as an option.

**[The full list of holidays, with their dates and rules](docs/HOLIDAYS.md)**: worldwide and Christian days, the United States and Canada, the United Kingdom, Ireland, Australia and New Zealand, the Gulf and Islamic holidays, Jewish holidays, Chinese and Korean days, national days, Mother's Day and Father's Day, the names that differ by country and the names that ask instead.

## Try it from a terminal

```bash
npx calendo "orders last month"
```

On Monday 7 December 2026 in Paris it prints:

```text
period     1 Nov 2026 to 30 Nov 2026
local      2026-11-01T00:00:00+01:00 to 2026-12-01T00:00:00+01:00, Europe/Paris, end not included
utc        2026-10-31T23:00:00.000Z to 2026-11-30T23:00:00.000Z
precision  month
words      last month
rule       counted from now
```

Options: `--now <ISO>` with `Z` or an offset (default now), `--zone <IANA>` (default the system zone), `--country <XX>`, `--json`, `--help`, `--version`. A question prints its options; text with no date prints `no date`.

## Testing your own code

Pass a fixed `now` and `timeZone`. The same text, clock and zone always give the same answer, so a test does not depend on the day it runs.

```ts
import { read } from "calendo";

const at = { now: "2026-12-07T12:00:00+01:00", timeZone: "Europe/Paris" };

test("reads last month", () => {
  expect(read("orders last month", at)).toMatchObject({
    kind: "period",
    start: "2026-10-31T23:00:00.000Z",
    end: "2026-11-30T23:00:00.000Z"
  });
});

test("asks about a numeric date", () => {
  expect(read("the invoice from 03/04/2026", at)).toMatchObject({
    kind: "question",
    reason: "numeric-order"
  });
});
```

## Performance

Measured by `npm run check:performance` on a Dell Precision 3590 laptop (Intel Core Ultra 7 155H, 64 GB, Windows 11, Node 24.9), with calendo 0.2.5. Each measure runs in a new process.

| Measure | Result |
|---|---|
| Loading the module | 39 ms (median of 5) |
| The first read in a new process | 121 ms (median of 5) |
| A warm read, median and 95th percentile | 4.3 ms and 13 ms, over 1,000 sentences of the [fresh test set](benchmarks/fresh-2026-12/) read a second time |
| The slowest kind of long text | 58 ms, for one run of random letters and digits with no space, 10,000 characters long, the length limit |
| Heap used | 12.1 MB after loading, about 108 MB after 1,000 reads; it grows with the different texts read, as their compiled patterns are cached, and the cache is cleared once it reaches a fixed size |
| The browser bundle, `docs/calendo.js` | 1,220 KB, 202 KB gzipped |

Every kind of text up to 10,000 characters reads within 100 ms warm on that machine. CI runs the same check on its shared runners with budgets five times larger.

## How it compares

**A fresh, independent check.** 1,500 new sentences, written by another AI model in a clean chat that knew nothing about calendo, read once by 0.2.0 with nothing changed for the run: **80.7% right, 1.4% wrong date, 16.9% needless question, 1.1% silent.** The sentences, the answer key, the prompt, the script and a list of the 21 wrong dates are in [benchmarks/fresh-2026-12](benchmarks/fresh-2026-12/). 0.2.1 fixes the 14 of them that were not conventions, as rules with tests of their own, and reads the set 83.8% right with 0.5% wrong dates; 0.2.2 reads it 87.2% right and 0.2.4 and 0.2.5 88.2% right, each with 0.5% wrong dates and no silent answer. Since the fixes came from it, the set is now a development set and the 0.2.0 run stays the independent result.

The comparison below uses the older development set. calendo was tuned on it once, so read it as a comparison with the other libraries rather than as calendo's own accuracy.

1,500 questions none of these ten libraries had seen, written in five styles (sloppy typing, combined forms, traps, voice dictation, rare time words) and checked against one hand-written answer key. Same text, same clock, same time zone for everyone.

<p align="center"><img src="assets/benchmark.svg" alt="calendo gets 84% right with 2% wrong dates; the ten other libraries get between 14% and 30% right with 8% to 59% wrong" width="100%"></p>

| Library | Right | Wrong date | Needless question | Silent |
|---|---:|---:|---:|---:|
| **Calendo.js 0.2.0** | **84%** | **2%** | **9%** | **5%** |
| Duckling 0.2.0.2 | 30% | 50% | n/a | 19% |
| compromise-dates 3.12 | 30% | 41% | n/a | 29% |
| Microsoft Recognizers-Text 1.3.2 | 30% | 47% | n/a | 23% |
| chrono-node 2.10.3 | 24% | 48% | n/a | 27% |
| sherlockjs 1.4.2 | 21% | 55% | n/a | 24% |
| dateparser 1.5.1 (Python) | 20% | 57% | n/a | 23% |
| sugar-date 2.0.6 | 20% | 8% | n/a | 72% |
| parsedatetime 2.6 (Python) | 18% | 59% | n/a | 23% |
| dateutil 4.0, fuzzy (Python) | 14% | 41% | n/a | 45% |
| any-date-parser 2.2.4 | 14% | 52% | n/a | 34% |

A needless question is calendo asking where the key expected a direct answer: not wrong, just one click more. The other libraries cannot ask.

<details>
<summary>How this was measured</summary>

- Every library gets the whole question as written, the way a user types it, read in its best mode: text search where it has one (Duckling, Microsoft Recognizers-Text, chrono-node, dateparser, compromise-dates, sherlockjs, parsedatetime, dateutil with fuzzy parsing), whole-string parsing otherwise (sugar-date, any-date-parser). Duckling ran as its official server; Microsoft Recognizers-Text gives two values for ambiguous dates, and both ways of picking were tried: the table shows the better one.
- When a library says how precise its answer is (a month, a week, a year), that is read as the whole period. A right period with a different precision counts as right.
- None of the other libraries can ask. Where the key says a person would have to ask, an answer counts as a guess.
- Duckling and Microsoft Recognizers-Text read a bare weekday or time as the next one; the key, like calendo's default, reads it as the last one. Part of their gap is that convention.
- calendo read this set first at 79% right. One round of fixes followed, aimed at the kinds of mistakes it made there and written without seeing the questions. The table shows calendo after that round; the other libraries ran as published.
- Wrong date counts a wrong period, a date picked where the key says a person would have to ask, and a date read from text that has none.
- Sixteen holiday sentences were written when calendo still asked about every holiday. They are scored by the 0.2.0 holiday rules, the same way for every library: an answer with the right date counts as right.
- This set is now a development set, because calendo was tuned on it once. A fresh set, written independently and run once on a frozen release, comes next.
- These libraries are good at what they were built for: finding dates in text in many languages, or parsing date strings. calendo is English only for now and built for one job: asking rather than returning a date it is not sure of.

</details>

## How it is tested

- Every rule is written down first, in RULES.md, then turned into generated tests: **13,000+** of them, each sentence built from parts so a form works in every position, not only in one example.
- Progress is measured on question sets the code has never seen, with one simple principle: a wrong date weighs more than a missing answer.

## FAQ

**Why not just return the most likely date?**
Because a confident wrong date is the most expensive bug a date feature can have. A question costs the user one click.

**Why not let the AI model read the dates?**
You can, but the model doesn't know what day it is unless you tell it, and it rarely mentions when a date could mean two things. calendo gives the same answer for the same input every time, and asks when there's a choice.

**Which languages?**
English for now. More are planned.

**What does "now" mean?**
Whatever you pass. Results are reproducible: the same text, `now` and time zone always give the same answer.

**Does it need a network or a model?**
No. It is a plain TypeScript library with no runtime dependencies to install. It bundles its own copy of `moment` and of the data-free `moment-timezone`, loads its pinned zone data (tzdb 2026f) into that copy, and never changes a copy your app loads. Their MIT notices are in `dist/THIRD-PARTY-LICENSES.txt`.

## Roadmap

- More languages
- Move from `moment-timezone` to the Temporal API

## Contributing

Issues are welcome, especially "it read this wrong" and "it does not know this word". The method that keeps it honest: the rule first, then tests in your own wording, never a fix for one sentence.

## Licence

MIT © 2026 Miguel Sanchez

Calendo.js is an independent open-source library. It is not affiliated with other products or companies called Calendo.
