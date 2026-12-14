# Fresh test set, December 2026

1,500 sentences that calendo had never seen, written by another AI model, and Calendo.js 0.2.0 run on them once. Nothing in calendo was changed for that run.

## How it was made

- The sentences and their expected readings were written by ChatGPT in a temporary chat with memory and custom instructions switched off, from the prompt in [prompt.md](prompt.md). The prompt gives the clock, four public conventions and five writing styles. It does not mention calendo, its rules, its tests or any known failure.
- Clock: Monday 7 December 2026, 12:00, Europe/Paris. Conventions: weeks start on Monday; "last 7 days" includes today; "2 months ago" is that whole calendar month; a weekday on its own is the most recent one.
- Each sentence expects a period (with an exact start and exclusive end), a question, or no date. 1,036 expect a period, 164 a question and 300 no date.
- Calendo.js 0.2.0 read each sentence with `read(text, { now, timeZone })` and its defaults. A period counts as right only when its start and end match the key to the minute.

## Result

| Outcome | Count | Share |
|---|---:|---:|
| Right | 1,210 | 80.7% |
| Wrong date | 21 | 1.4% |
| Needless question | 253 | 16.9% |
| Silent | 16 | 1.1% |
| Error | 0 | 0% |

A wrong date is a wrong period, a date picked where the key wanted a question (7), or a date read from text that has none (4). A needless question is calendo asking where the key expected a period or no date.

### The 21 wrong dates

- **Names read as dates (4):** a surname "Friday", a project called "Tomorrow", a folder called "Around the World in 80 Days", a document titled "The Last Seven Days".
- **Misreadings (5):** "2023feb" read as all of 2023; "the Assumption holiday in France in 2026" read as all of 2026; "quarter to seven this morning" running until midnight; "the four-week accounting period starting 2 November" running until now; "the twelve-month fiscal year that began on 1 January 2024" read as one day.
- **Clock ranges one minute long (5):** "13:15-14:15" ends at 14:16 instead of 14:15.
- **Conventions the key disagreed with (7):** dotted dates such as "01.04.2026" read day-first, "NOV 26" read as 26 November, and a day number on its own ("on the fifteenth") read as the most recent one. The key wanted a question for each.

### Needless questions

118 of the 253 come from words calendo could not place, so it asked instead of answering. The rest are mostly several dates in one sentence (34), holidays it asks about (31), a week of a month (19) and weekends (11).

## After 0.2.1

Calendo.js 0.2.1 fixes the 14 wrong dates above that were not conventions (the names, the misreadings and the clock ranges), each as a rule in [RULES.md](../../RULES.md) with tests in its own wording. On this set it gets 1,257 right (83.8%), 7 wrong dates (0.5%), 230 needless questions (15.3%) and 6 silent (0.4%), with no errors. The 7 wrong dates left are the conventions above, which 0.2.1 keeps.

This set is now a development set, because these fixes came from it. The 0.2.0 result above is the independent one; the numbers after 0.2.1 are not.

## After 0.2.2

Calendo.js 0.2.2 fixes more readings, several of them named after sentences of this set (the week and the month containing a day, the weekday of a quarter, minutes past midnight at the start of a day, two numeric dates it left silent), each as a rule in [RULES.md](../../RULES.md) with tests in its own wording. On this set it gets 1,308 right (87.2%), 7 wrong dates (0.5%), 185 needless questions (12.3%) and no silent answer, with no errors. The 7 wrong dates left are the same conventions.

## After 0.2.4

Calendo.js 0.2.4 is the release after 0.2.2; 0.2.3 was not published, and its changes are part of 0.2.4. It fixes readings found wrong by other test sets, each as a rule in [RULES.md](../../RULES.md) with tests in its own wording. On this set it gets 1,323 right (88.2%), 7 wrong dates (0.5%), 170 needless questions (11.3%) and no silent answer, with no errors. The 15 sentences it now reads right follow from those rules (a range up to but not including a day, midnight ending a day, an evening until midnight with a short day word, a number ending in digits, a code with a month in it, a spoken date with the month as a number, a clock range with its own day at each end or a short weekday beside it, a contrast that keeps one day, and five holidays given with their dates), and the 7 wrong dates left are the same conventions. The set is still a development set.

## After 0.2.5

Calendo.js 0.2.5 fixes four readings found wrong by other test sets (the caller's own period, the same period a year back, the period before the range in view, and a month that names a place), each as a rule in [RULES.md](../../RULES.md) with tests in its own wording, and gives a period counted from now the basis `relative` and a day of a written month or year the basis `explicit`. It gives every sentence of this set the dates and questions 0.2.4 gives: 1,323 right (88.2%), 7 wrong dates (0.5%), 170 needless questions (11.3%) and no silent answer, with no errors. The set is still a development set.

## Run it yourself

```bash
npm install calendo
node run.cjs
```

From the repository, `node benchmarks/fresh-2026-12/run.cjs ../../dist/index.cjs` reads the local build. `results-0.2.0.jsonl` holds the verdict for every sentence from the 0.2.0 run above.
