<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="calendo: plain English in, exact dates out. When it isn't sure, it asks." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/m-sanchez/calendo/actions/workflows/ci.yml"><img src="https://github.com/m-sanchez/calendo/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/license-MIT-0d9488" alt="MIT licence">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/tests-8%2C700%2B-0d9488" alt="8,700+ tests">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#using-it-with-an-ai-model">With an AI model</a> ·
  <a href="#see-it-read">See it read</a> ·
  <a href="#it-asks-instead-of-guessing">Questions</a> ·
  <a href="#every-convention-is-a-setting">Settings</a> ·
  <a href="#how-it-compares">Benchmark</a> ·
  <a href="#faq">FAQ</a>
</p>

> **Try it live.** [The demo page](https://m-sanchez.github.io/calendo/) reads what you type, with your own clock and time zone.

---

Date parsers share one habit: **they guess**. *"Last month"* turns into a single day. *"At 5"* quietly becomes five in the morning. A colleague called *May* becomes the 1st of May. Nobody notices until the numbers are wrong.

**calendo doesn't guess.** It is a natural language date parser for TypeScript and JavaScript: give it what a person typed and it returns exactly one of three things:

| | You get | When |
|---|---|---|
| ✅ | **a period** | the text has one sensible reading: exact start, exact end, and how precise it is |
| ❓ | **a question** | it has more than one: the words in doubt, the options as exact periods, often a suggestion |
| ⬜ | **no date** | there is no date in the text, even when it is full of numbers and names |

Search boxes, chatbots, AI assistants, report filters, log queries: anywhere people type when they mean, calendo turns it into a range you can trust, or a question you can show.

## Quick start

```bash
npm install github:m-sanchez/calendo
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

Every period has an exclusive `end`, comes in UTC with the local times alongside, and carries a `rule` that says in plain words how it was read.

## Using it with an AI model

A language model has no clock, time zone or calendar of its own, and when a date can be read two ways it usually picks one without saying so. You can read the dates first and give the model the result:

```ts
import { read } from "calendo";

async function reply(message: string, timeZone: string) {
  const found = read(message, { now: new Date(), timeZone });

  if (found.kind === "question") return askUser(found.text, found.options);

  const dates =
    found.kind === "period"
      ? `Dates: ${found.label} (${found.start} to ${found.end}, UTC, end excluded).`
      : "Dates: none mentioned.";

  return model.generate(`${dates}\n\n${message}`);
}
```

`askUser` and `model.generate` stand for your own code. The same call also works as a tool the model can call with the words it wants read. The answer is always the same for the same text, clock and time zone, so it is easy to test.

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

The reasons are a fixed list your code can switch on: `numeric-order`, `bare-hour`, `next-weekday`, `vague-period`, `part-of-day`, `from-when`, `event-relative`, `several-dates`, `alternatives`, `exclusion`, `named-period`, `time-zone` and more.

The full API, every option and every result field: [API.md](API.md).

## What it reads

- **Everyday dates**: today, yesterday, this quarter, H1 2025, the week before last, since March, until Friday.
- **Composed forms**: windows at an anchor, lengths before or after a day, the first or last N units of a period, whole units counted back, ranges between any two dates or times.
- **Sloppy typing**: typos, glued words, chat shorthand (`yday`, `tmrw`, `thru`, `wk`, `mths`), ALL CAPS.
- **Voice dictation**: sound-alike numbers (`April ate`, `the forth of March`).
- **Time zones**: UTC, GMT, offsets and city names, with daylight saving handled.
- **A vocabulary of 400+ time words** with plurals, short forms and chat spellings: fortnight, trimester, semester, decade, weeknight, business day. A unit word it does not know makes it ask; it never drops it.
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
| `namedDays` | a starter list of fixed-date days, extendable |
| `suggestions` | what a date picker is pre-filled with |

Asking instead of guessing is not a setting. It is the point.

## How it compares

1,500 questions none of these ten libraries had seen, written in five styles (sloppy typing, combined forms, traps, voice dictation, rare time words) and checked against one hand-written answer key. Same text, same clock, same time zone for everyone.

<p align="center"><img src="assets/benchmark.svg" alt="calendo gets 84% right with 3% wrong; the ten other libraries get between 14% and 30% right with 8% to 59% wrong" width="100%"></p>

| Library | Right | Wrong or guessed | Silent |
|---|---:|---:|---:|
| **calendo** | **84%** | **3%** | **5%** |
| Duckling 0.2.0.2 | 30% | 51% | 19% |
| compromise-dates 3.12 | 30% | 41% | 29% |
| Microsoft Recognizers-Text 1.3.2 | 30% | 48% | 23% |
| chrono-node 2.10.3 | 24% | 48% | 27% |
| sherlockjs 1.4.2 | 21% | 55% | 24% |
| dateparser 1.5.1 (Python) | 20% | 57% | 23% |
| sugar-date 2.0.6 | 20% | 8% | 72% |
| parsedatetime 2.6 (Python) | 18% | 59% | 23% |
| dateutil 4.0, fuzzy (Python) | 14% | 41% | 45% |
| any-date-parser 2.2.4 | 14% | 52% | 34% |

The rest of calendo's answers are questions where the key expected a direct answer: not wrong, just one click more.

<details>
<summary>How this was measured</summary>

- Every library gets the whole question as written, the way a user types it, read in its best mode: text search where it has one (Duckling, Microsoft Recognizers-Text, chrono-node, dateparser, compromise-dates, sherlockjs, parsedatetime, dateutil with fuzzy parsing), whole-string parsing otherwise (sugar-date, any-date-parser). Duckling ran as its official server; Microsoft Recognizers-Text gives two values for ambiguous dates, and both ways of picking were tried: the table shows the better one.
- When a library says how precise its answer is (a month, a week, a year), that is read as the whole period. A right period with a different precision counts as right.
- None of the other libraries can ask. Where the key says a person would have to ask, an answer counts as a guess.
- Duckling and Microsoft Recognizers-Text read a bare weekday or time as the next one; the key, like calendo's default, reads it as the last one. Part of their gap is that convention.
- calendo read this set first at 79% right. One round of fixes followed, aimed at the kinds of mistakes it made there and written without seeing the questions. The table shows calendo after that round; the other libraries ran as published.
- These libraries are good at what they were built for: finding dates in text in many languages, or parsing date strings. calendo is English only for now and built for one job: never return a date it is not sure of.

</details>

## How it is tested

- Every rule is written down first, in RULES.md, then turned into generated tests: **8,700+** of them, each sentence built from parts so a form works in every position, not only in one example.
- Progress is measured on question sets the code has never seen, with one simple principle: a wrong date weighs more than a missing answer.

## FAQ

**Why not just return the most likely date?**
Because a confident wrong date is the most expensive bug a date feature can have. A question costs the user one click.

**Why not let the AI model read the dates?**
It can, but a model has no clock, time zone or calendar unless you give it one, and it rarely says when a date could mean two things. calendo gives the same answer for the same text, clock and time zone, and asks when there is a choice.

**Which languages?**
English for now. More are planned.

**What does "now" mean?**
Whatever you pass. Results are reproducible: the same text, `now` and time zone always give the same answer.

**Does it need a network or a model?**
No. It is a plain TypeScript library with one dependency (`moment-timezone`).

## Roadmap

- Publish to npm
- More languages
- Move from `moment-timezone` to the Temporal API

## Contributing

Issues are welcome, especially "it read this wrong" and "it does not know this word". The method that keeps it honest: the rule first, then tests in your own wording, never a fix for one sentence.

## Licence

MIT © 2026 Miguel Sanchez
