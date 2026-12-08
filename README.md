# calendo

**Plain English in, exact dates out. When it isn't sure, it asks.**

![license: MIT](https://img.shields.io/badge/license-MIT-blue) ![language: TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6) ![status: first release in progress](https://img.shields.io/badge/status-first%20release%20in%20progress-orange)

calendo reads the dates people actually write, like *"last month"*, *"the 3 days before last Friday"*, *"yday noon-now"*, *"Q3'23"* or *"two weeks and a day ago"*, and gives back exactly one of three things:

| You get | When | Example |
|---|---|---|
| **a period** | there is one sensible reading | *"calls last month"* → 1 to 30 November 2026, precision month |
| **a question** | there is more than one | *"texts at 5"* → 05:00 or 17:00? Both are ready to pick |
| **nothing** | there is no date in the text | *"who did Lena text the most?"* → no date |

It never guesses. A wrong date that looks right is worse than a short question, so when calendo is not sure, it says what it is unsure about, offers the exact options, and often a suggestion.

## A quick look

```ts
import { read } from "calendo";

const options = { now: "2026-12-07T12:00:00+01:00", timeZone: "Europe/Paris" };

read("calls last month", options);
// { kind: "period", start: "2026-10-31T23:00:00.000Z", end: "2026-11-30T23:00:00.000Z",
//   precision: "month", text: "last month", ... }

read("texts at 5", options);
// { kind: "question", reason: "bare-hour", words: "at 5",
//   text: "\"at 5\" can mean 05:00 or 17:00. Which time do you mean?", options: [ ... ] }

read("who did Lena text the most?", options);
// { kind: "none" }
```

`end` is exclusive and every time comes in UTC with the local time alongside.

## What it reads

- **Everyday dates**: today, yesterday, last week, this quarter, H1 2025, the past 90 minutes, since March, until Friday.
- **Composed forms**: *the 3 days before last Friday*, *a fortnight ending yesterday*, *the first 2 weeks of March*, *Monday of the week before last*, *from noon yesterday to now*.
- **Sloppy typing**: typos (*yesterdy*, *lsat wek*), glued words (*lastweek*, *3daysago*), chat shorthand (*yday*, *tmrw*, *b4*, *thru*), ALL CAPS.
- **Voice dictation**: spoken numbers and clock times (*half seven*, *twenty twenty four*), sound-alikes (*April ate* is 8 April), corrections said out loud (*last Tuesday, no, Wednesday*).
- **Time zones**: *between 2 and 4pm UTC yesterday*, *9:00 New York time*.
- **A word list of 400+ time words** with plurals, short forms and chat spellings: fortnight, trimester, semester, decade, weeknight, business day.
- **What is not a date**: durations, versions, counts, names and labels are left alone.

## It asks precise questions

Not *"I could not read that"*, but the exact doubt: which hour (*at 5*), which midnight, which of two dates (*03/04*), from when (*until 2019*), which period (*recently*, *around March*), which week, which zone. Each question carries the words it is about, the options as exact periods, and a suggestion where one makes sense (*early March* suggests 1 to 10 March). That makes a date picker in your app a one-click answer.

## Every convention is a setting

| Setting | Default |
|---|---|
| First day of the week | Monday |
| "Last 7 days" includes today | yes |
| "2 months ago" means | the whole month (or the same day) |
| A weekday alone ("on Friday") | the most recent one (or the coming one) |
| Hours of morning, afternoon, evening, night | configurable |
| Working days, so "business day" reads instead of asking | not set |
| Fiscal year start, so "fiscal Q1" reads instead of asking | not set |
| Named days with fixed dates | a starter list, extendable |

Asking instead of guessing is not a setting. It is the point.

## How it compares

On 1,500 questions it had never seen before, written in five styles (sloppy typing, combined forms, traps, voice dictation, rare time words) and checked against an answer key:

| | calendo | chrono-node 2.10.3 |
|---|---|---|
| Right | **79%** | 24% |
| Wrong date or a guess | **5%** | 48% |
| Said nothing where there was a date or a question | **6%** | 27% |

chrono-node is a great library built for a different job: it finds dates in many languages and returns its best guess. calendo is English only for now and is built for the cases where a wrong guess costs you.

## Status

The first release is being put together right now. The code lands here within hours, followed by the full docs and a live demo page. English only for now; more languages later.

## Licence

MIT © 2026 Miguel Sanchez
