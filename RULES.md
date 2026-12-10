# Reading rules

These are the rules `read()` applies to English text. They are tested: every
row below has cases in `test/`.

## What the library promises

1. A date expression with one sensible reading is resolved exactly, with the
   right precision.
2. An expression with two sensible readings gets one precise question that
   offers the readings. It is never guessed.
3. A wrong date is never produced. A period is never widened (a clock range into
   whole days, a day into a week).
4. Something that is not a date is never touched and never asked about.
5. A text with no date gives `{ kind: "none" }`, so the caller keeps whatever
   range it already uses.

Every reading uses the request clock (`now`), the time zone, the week start and,
when given, the context range (the range the user is looking at). Resolved
periods are local to the time zone and end exclusively. Precision is one of
second, minute, day, week, month, year.

Precision by form: a day, a range of days, a weekday, a rolling number of days,
weeks, months or years, a weekend and "N days ago" have day precision; a week has
week precision; a month, a range of months and a quarter have month precision; a
year and a range of years have year precision; clock ranges, a point in time and
a rolling number of hours or minutes have minute precision; exact instants have
second precision. When a range mixes forms, the finer end wins; an end at the
request clock makes it minute; second only when seconds were written. Where both
ends fall on the start of a day the period is whole days, and day and minute name
the same period.

Readings marked **(default)** are conventions. Those marked with an option name
can be changed, see the configuration table in the README. Every resolved answer
carries the rule it used in `rule`, so the reading can be shown and corrected.

## Always

- **The whole expression or nothing.** A date is never built from part of an
  expression. If words next to what a pattern matched still look like part of a
  date (a number with a unit, "and", "half", a month, a year, a weekday, a clock
  time) and the pattern did not use them, the library asks and quotes the whole
  expression. "1 year and a week ago" is never "a week ago".
- **Every time word is accounted for.** A time word is a weekday, a month, a year,
  a unit (second to decade, fortnight, weekend, quarter, half), a day-part, a
  clock time, a zone, today, yesterday, tomorrow, now, ago, and any number,
  ordinal or word such as before, after, since, until, through, following,
  preceding, first, last, final, next, starting, ending, plus, minus attached to
  one of them, in any spelling. After reading, each one is inside the period, or
  inside something these rules call never a date, or inside the question asked.
  One leftover word means a question that quotes the whole expression, leftover
  included. Words in between do not hide a leftover.
- **A run is read whole.** Words that belong together (a number said in words, a
  clock with its zone, a date with its year, a length with its unit, a range with
  both ends) are read whole, or the library asks. A joining or cutting word (to,
  until, till, through, up to, and, or, plus, "+", "&", but, except, excluding,
  apart from, other than, for) right after something read, with unread words
  behind it, means a question: "from yesterday at noon to when he left work" is
  never "yesterday at noon to midnight".
- **One expression is never split into the two ends of a range.** "The 4th of
  October two years ago" is one day whatever stands before it.
- **A zone never removes a question.** A zone word in a text with a clock time is
  read with that clock, or the library asks.
- **The words around an expression do not decide it.** "Calls in 2022", "show his
  calls for 2022." and "2022: which towers?" give the same year. Adding a price,
  a version, a label with a number, a place or a person never changes a period.
- **A never-rule hides only the words it names** (the label, the name, the rate,
  the quoted text), never the rest of the sentence.
- **Silence is never an outcome for a time word.** If the text has words that
  look like a time expression and the library neither resolves them nor
  recognises them as never a date, it asks. It never returns `none` for them.
- **A date that could not be read is asked about.** The context range is never
  used silently in its place.
- The question asked is always the one for the form. The general "could not be
  read" question is only for words that fit no row here.

## How people type (applies to every row)

- Letter case and missing punctuation never matter.
- Glued tokens are split when the pieces are a date: "3may", "may3", "3may2026",
  "nov2025", "3days ago", "last7days", "lastweekend", "yesterday2pm",
  "14h30yesterday". A date word split by a space is joined: "yester day", "tod ay".
- A year glued to a month, before or after it, with nothing or a hyphen, slash or
  dot between them, is that month: "2023feb", "feb2023", "2023-feb", "feb-2023",
  "2025/nov". A day glued after the month makes it that day: "2026dec3",
  "2026-dec-25", "2026jun1-2026jun7".
- A year glued to a month, before or after it, with nothing or a hyphen, slash or
  dot between them, is that month: "2023feb", "feb2023", "2023-feb", "feb-2023",
  "2025/nov". A day glued after the month makes it that day: "2026dec3",
  "2026-dec-25", "2026jun1-2026jun7".
- Abbreviations read as the full word: wk, wks, yr, yrs, mth, mths, mo, mos, qtr,
  hr, hrs, h, min, mins, sec, secs; mon, tue, tues, wed, weds, thu, thur, thurs,
  fri, sat, sun; jan to dec with or without a full stop; yday, tday, 2day, 2moro,
  tmrw, tmw, b4, w/c (week commencing), thru, til, till; Xmas is Christmas.
- Ordinals in every style are numbers: 3rd, 3d, third, the fifteenth,
  twenty-first. Number words are numbers: three, twenty one, a, an, one, a couple
  of. "A few", "several" and "some" are not numbers: they make a vague period.
- Spoken numbers, years and clock times read as digits: "July fourth twenty
  nineteen", "two thousand and twenty-four", "half past ten in the morning",
  "eleven oh one last night", "eighteen hundred hours", "three thirty pee em".
- One wrong, missing, extra or swapped letter in a date word is corrected when
  only one date word is that close and the corrected words form a date: "last
  wek", "yesterdy", "3 novmber 2026", "tommorow", "lsat week", "3 dys ago". A word
  of four letters or fewer is corrected only next to another date word; a word
  that is also an ordinary word or a name is left alone. The answer says what was
  read ("last wek" read as "last week").
- Sound-alike words from dictation read as the number a date needs there: for and
  fore as four, forth as fourth, to and too as two, ate as eight, won as one;
  also before am or pm ("from for PM to six PM yesterday" is 16:00 to 18:00).
- Glued and shortened forms: "sofar" is so far, "sec" is second, "TTM" is the
  trailing twelve months, "14x24hrs" is 336 hours, and a dash before now is "to
  now" ("yday noon-now").
- A correction said in the text replaces the earlier part of the same kind:
  "today at eleven, sorry, eleven thirty". After no, wait, sorry, I mean, rather,
  actually, make that, scratch that, correction. If the new words fit more than
  one earlier part, or are themselves unsure, the library asks.

## Limits

- Text longer than `maxLength` characters (10,000 by default) is not read:
  `read` throws a `CalendoError` with the code `input-too-long`. The text is
  never cut short.
- A text that names more dates and times than one reading can cover, or chains
  more relative days and lengths than one reading can check, stops with a
  `CalendoError` with the code `complexity-limit`, never with part of a reading.
  Questions people ask stay far below both limits.
- A run of more than 64 blanks (spaces, tabs, line breaks) reads as its first
  and last 32 characters with one of each kind of blank in it between them, so
  its length past 64 never changes a reading. The words returned keep the run as
  typed.

## Resolved exactly

### Days and ranges of days

| Form                                                                         | Examples                                                                                                | Reading                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A calendar day                                                               | "on 6 May 2026", "6th of May 2026", "May 6th 2026", "2026-05-06"                                        | that local day                                                                                                                                                                                                                 |
| A day with no year                                                           | "on 3 May"                                                                                              | the most recent such day not after today (default). In a range with no year the end is read that way first and the start is the most recent such day not after the end. The same holds for since, until and the week of a date |
| A weekday with a date                                                        | "Thursday 30 April"                                                                                     | that day; if the weekday does not match: asked                                                                                                                                                                                 |
| A range of days                                                              | "from 1 May to 5 May", "4-10 May 2026", "between Apr 20 and Apr 26 2026", "may 3 thru 7", "may 3rd-7th" | start of the first day to the end of the last                                                                                                                                                                                  |
| Days by number inside a month                                                | "days 1 to 10 of October 2024", "the 14th through 16th of last month"                                   | those days                                                                                                                                                                                                                     |
| Two days next to each other                                                  | "on 4 and 5 May", "the 4th and the 5th"                                                                 | one period of two days                                                                                                                                                                                                         |
| Two periods that touch                                                       | "May 2022 plus the first day of June", "today and yesterday taken together"                             | from the start of the first to the end of the last                                                                                                                                                                             |
| Today, yesterday, tomorrow, the day before yesterday, the day after tomorrow | "day b4 yesterday"                                                                                      | that whole local day                                                                                                                                                                                                           |
| A day of the month alone                                                     | "on the 5th"                                                                                            | the most recent such day not after today (default)                                                                                                                                                                             |
| A day of a relative month                                                    | "the 3rd of last month", "on the 15th last month"                                                       | that day                                                                                                                                                                                                                       |
| The first or last day of a period                                            | "the last day of March 2026", "the first day of last week", "the last day of 2025"                      | that day; with no year, the no-year rule                                                                                                                                                                                       |
| A numeric date with one possible order                                       | "13/05/2026", "2026/05/13", "6.5.2026" (dots: day first), "2026-5-6", "13/5 - 17/5"                     | that day or range; in a range, a part with one possible order settles the other                                                                                                                                                |
| A two-digit year                                                             | "13/05/26", "6 May 26", "1 sep 25"                                                                      | 20yy                                                                                                                                                                                                                           |
| Other separators                                                             | "Oct.12,2024", "04 / 05 / 2026", "12..14 February", "Sep/9/2024"                                        | as the normal form                                                                                                                                                                                                             |
| On or after a day                                                            | "on or after 1 June 2024"                                                                               | as since that day                                                                                                                                                                                                              |
| A day number of a year, a ten-day period of a month                          | "day 123 of 2024", "the 60th day of 2024", "the second ten-day period of June 2025"                     | that day; days 1 to 10, 11 to 20, or 21 to the end of the month                                                                                                                                                                |
| A future date                                                                |                                                                                                         | as written                                                                                                                                                                                                                     |

### Named days and holidays

| Form                                 | Examples                                                                                                                                                 | Reading                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A named day with a fixed date        | "Christmas Day", "Boxing Day", "Halloween", "Juneteenth", "St Patrick's Day", "Bastille Day", "UAE National Day", "the first day of Kwanzaa", "leap day" | that date; with no year, the most recent one not after today. Option `namedDays`. "Christmas" and "New Year" alone stay questions, and so does a day of another calendar that is not listed ("Orthodox Christmas Day")                                                                                                                                                                                                                                     |
| A named day with a rule              | "Good Friday 2025", "Black Friday", "Victoria Day", "Remembrance Sunday", "US Thanksgiving", "Mothering Sunday", "King's Day 2025"                       | the day its rule gives in that year: a weekday of a month or before a date ("the fourth Thursday of November", "the Monday before 25 May"), days from Western or Orthodox Easter, days from another named day, or a date that moves off one weekday (King's Day: 27 April, or 26 April when that is a Sunday). With no year, the most recent one not after today                                                                                           |
| A named day of another calendar      | "Eid al-Fitr 2025", "Yom Kippur", "Rosh Hashanah 2025", "Chinese New Year 2025", "Chuseok"                                                               | the Gregorian day whose date in the Umm al-Qura, Hebrew, Chinese or Korean calendar matches, from the calendars built into `Intl`. The rule names the calendar. An Islamic day can move by a day with local moon sighting; a Jewish day begins at sunset the evening before, and the period is the civil day                                                                                                                                               |
| A holiday that lasts days            | "during Ramadan", "Hanukkah 2025", "Lent", "Holy Week", "Advent", "Kwanzaa", "Sukkot"                                                                    | the whole period: Ramadan the month, Hanukkah eight days, Sukkot seven, Rosh Hashanah two, Lent from Ash Wednesday to Holy Saturday, Holy Week from Palm Sunday to Holy Saturday, Advent from Advent Sunday to Christmas Eve, Kwanzaa from 26 December to 1 January. "Since", "before" and "from" at the start of a range use its first day; "after", "until" and "to" its last; "the first day of", "the last day of" and "the third day of" name one day |
| Next, last and this with a named day | "next Christmas Day", "last Ramadan", "this Good Friday", "Easter Monday last year", "Hanukkah 2 years ago"                                              | the next one that starts after today; the most recent one that is over; the one this year; the one of the year named                                                                                                                                                                                                                                                                                                                                       |
| A range of named days                | "from Black Friday to Christmas Eve", "between Ramadan and Eid al-Adha"                                                                                  | the end is read first and the start is the most recent one not after it, as for days with no year                                                                                                                                                                                                                                                                                                                                                          |
| A name that is also a word           | "Lent", "Advent", "Ramadan"                                                                                                                              | the holiday only beside a time word ("during Lent", "Ramadan 2025", "since Advent", "last Lent"); "he lent her money" and "the advent of email" are not the holiday, and "calls with Ramadan" is asked about, never read                                                                                                                                                                                                                                   |
| A name that differs by country       | "Thanksgiving", "Independence Day", "National Day", "Mother's Day", "Father's Day", "Labour Day", "Memorial Day", "Republic Day", "Mawlid"               | with the `country` option, that country's day ("Thanksgiving" with CA is the second Monday of October, "Mother's Day" with GB is Mothering Sunday). With no country, or one without that day, asked with the common countries' days as options, the most used first, at most six. A name that names its country reads either way: "US Thanksgiving", "Canadian Thanksgiving", "UAE National Day", "India's Independence Day"                               |
| A name with a usual meaning          | "Lunar New Year", "Mid-Autumn Festival"                                                                                                                  | the Chinese calendar's day; with `country` KR, Seollal and Chuseok; with VN, asked, because the Vietnamese calendar is not built in                                                                                                                                                                                                                                                                                                                        |
| A holiday on a weekend               | "Canada Day 2018", "Independence Day 2021" with `country` US                                                                                             | the day itself, never the day off that replaces it; a feast a church moves is read on its date too                                                                                                                                                                                                                                                                                                                                                         |
| A rule that changed                  | "Memorial Day 1965", "Thanksgiving 1939", "the spring bank holiday 2022", "Veterans Day 1975"                                                            | asked: a year before the rule held, or a year the day moved from its rule (UK bank holidays moved for a jubilee or an anniversary)                                                                                                                                                                                                                                                                                                                         |
| Where a holiday's date comes from    | "Eid al-Fitr 2026", "from Christmas Eve to Boxing Day", "Orthodox Easter"                                                                                | the period lists each named day it was read from in `holidays`: its name, the calendar its date comes from (`gregorian`, `julian` for Orthodox Easter, or the other calendar), the basis (`fixed` date, `rule`, or a day of another `calendar`), `observance: "calculated"`, and `startsEvening` for a Jewish day. A day counted from another named day takes that day's calendar                                                                          |
| A religious holiday, when asked      | "Eid al-Fitr 2026", "during Ramadan", "Yom Kippur" with `religiousHolidays: "ask"`                                                                       | asked, reason `observance`, with the calculated period as the one option, for every holiday of the Umm al-Qura or Hebrew calendar, because the day it is kept can differ by place. Read is the default; other holidays are read either way                                                                                                                                                                                                                 |

### Weekdays

| Form                                  | Examples                                                                                                                                       | Reading                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A weekday alone                       | "on Friday"                                                                                                                                    | the most recent such day before today (default, option `weekdayAlone`). If today is that weekday: asked |
| "Last" with a weekday                 | "last Friday"                                                                                                                                  | the most recent such day before today                                                                   |
| "This" with a weekday                 | "this Friday"                                                                                                                                  | that day of the current week (option `weekStart`)                                                       |
| A weekday of a relative week          | "Wednesday 2 weeks ago", "Friday last week", "Tuesday of the week before last"                                                                 | that day                                                                                                |
| A weekday as the end of a range       | "from last Sunday at ten p.m. through Monday at one a.m."                                                                                      | the first such day after the start, also when it is today                                               |
| The nth or last weekday of a month    | "the first Monday of May 2026", "the last Friday of last month", "the last but one Friday in September 2025", "two Fridays before last Friday" | that day                                                                                                |
| A range of weekdays                   | "Tuesday to Friday", "mon-wed last week"                                                                                                       | with a week named, those days of that week; otherwise the most recent such span that is over            |
| A weekday of a week counted from now  | "Monday of the week 2 weeks from now", "Wednesday of the week 3 weeks ago"                                                                     | that day of that week                                                                                   |
| A weekday before or after a fixed day | "last Tuesday before New Year's Day 2026"                                                                                                      | the first such weekday before or after it                                                               |

### Weeks, months, quarters, years

| Form                                        | Examples                                                                     | Reading                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A month or a year                           | "in April 2026", "during March 2026", "in 2025"                              | the whole month or year                                                                                    |
| A month alone                               | "calls nov", "in march", "jan to mar"                                        | the most recent such month, the current one included (default); for a range the end is read first          |
| This, last, next week, month, quarter, year |                                                                              | the whole current, previous or following unit; weeks start on the week start (default Monday)              |
| Previous, preceding, prior with a unit      | "the previous quarter"                                                       | like last, when no comparison word is present                                                              |
| The week of a date                          | "the week of 27 April"                                                       | the week that contains it                                                                                  |
| A week by its number                        | "week 23 of 2026", "wk 49", "2026-W23"                                       | that ISO week, Monday to Sunday. With no year: the most recent such week                                   |
| A unit before last                          | "the week before last", "the year before last", "Friday before last"         | two back; for a weekday, the one before the most recent                                                    |
| A quarter                                   | "Q1 2026", "the first quarter of 2026", "2025 Q3", "Q3 last year", "Q2"      | its three calendar months; with no year the most recent such quarter, the current one included             |
| A half year, a semester                     | "H1 2026", "the first half of 2025", "last semester"                         | January to June, or July to December                                                                       |
| A trimester                                 | "last trimester"                                                             | read as a quarter (default)                                                                                |
| A range of months or years                  | "from March to May 2026", "between 2024 and 2025"                            | start of the first to the end of the last                                                                  |
| A month or day in an earlier year           | "in November 2 years ago", "in May last year", "last November"               | that month or day in the year counted back; "last" with a month is the most recent such month that is over |
| A decade                                    | "in the 90s", "the 2010s", "the nineties of the twentieth century"           | its ten years                                                                                              |
| An ordinal unit of a period                 | "the second month of last year", "the first month of this year"              | that unit                                                                                                  |
| The next N whole units                      | "next 2 full calendar months", "the next 3 complete weeks"                   | that many whole units starting just after the current one                                                  |
| A year alone after a time word              | "in 2024", "since 2020", "in '24", "for 2024", "across 2023"                 | that year, unless the number counts the next word ("for 2024 contacts")                                    |
| A year and month in digits                  | "2025-11", "11/2025", "09.2020"                                              | that month                                                                                                 |
| The coming month                            | "this coming February", "feb 1 next yr"                                      | the next one after today                                                                                   |
| The weekend                                 | "last weekend", "the weekend of 9 May", "the first full weekend of May 2026" | that Saturday and Sunday                                                                                   |

### Rolling periods and lengths

| Form                                          | Examples                                                                                                                                         | Reading                                                                                                                                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A rolling period                              | "last 7 days", "past 3 days", "the past week", "last 2 months"                                                                                   | a window that ends at the end of today and includes today (default, option `rollingIncludesToday`). N days: today and the N-1 days before. N weeks: 7 times N days. N months or years: from the same day back |
| A length with no start                        | "for a month", "over two weeks", "within a year"                                                                                                 | the rolling period of that length (days to years only). "For 10 minutes" is a duration, not a date                                                                                                            |
| Whole units counted back                      | "the last 3 complete calendar months", "last full week", "the quarter before this one"                                                           | that many whole units ending before the current one. Without complete, full, whole or calendar, "last 2 months" stays rolling                                                                                 |
| A rolling number of hours, minutes or seconds | "the last 24 hours", "the past 90 minutes", "the past 90 seconds"                                                                                | from that long before the request clock up to it                                                                                                                                                              |
| A length ago                                  | "3 days ago", "2 weeks ago", "a year ago", "13 quarters ago"                                                                                     | days and weeks: that whole day counted back. Months, quarters and years: the whole calendar unit that many back (default, option `unitsAgo`); the answer names the other reading                              |
| A combined length ago                         | "1 year and a week ago", "2 months and 3 days ago", "a year and a half ago"                                                                      | that whole day, years and months first; "a year and a half" is 18 months. Half of another unit: asked                                                                                                         |
| A length ago pinned to the day                | "a year ago today", "three weeks ago to the day", "a month back to the date", "exactly a month ago"                                              | the exact day counted back, also for months and years                                                                                                                                                         |
| A range of two lengths ago                    | "from 7 to 5 hours ago"                                                                                                                          | between those two instants                                                                                                                                                                                    |
| A length ago from a named day                 | "a week ago yesterday", "six weeks ago today"                                                                                                    | that length before the named day                                                                                                                                                                              |
| Hours or minutes ago                          | "3 hours ago", "20 mins ago", "45 seconds ago"                                                                                                   | that minute (or second) counted back from the request clock; with since or "up to now", a range to the request clock                                                                                          |
| A length back in other words                  | "3 days back", "5 days prior"                                                                                                                    | as ago                                                                                                                                                                                                        |
| A fortnight                                   | "a fortnight ago", "the past fortnight"                                                                                                          | 14 days                                                                                                                                                                                                       |
| Decimal and spoken lengths                    | "1.5 years ago", "the last 1.5 hours", "half an hour ago", "the past quarter of an hour", "a day and a half ago"                                 | years as months, hours as minutes, days as hours, when whole. "A quarter of an hour" is never a calendar quarter                                                                                              |
| A future length                               | "in two weeks", "3 days from now", "over the next 2 weeks"                                                                                       | "in N" and "N from now" are that whole day ahead; "over the next N" runs from the request clock                                                                                                               |
| To-date periods                               | "year to date", "YTD", "MTD", "QTD", "so far this month", "earlier this week", "so far today"                                                    | from the start of the unit to the request clock, minute precision                                                                                                                                             |
| A window with a start or end                  | "for a week starting today", "5 days ending Friday", "the 36 hours ending at noon", "the year ending 31 Dec 2023", "20:00 for 90 mins yesterday" | that length from the start or back from the end; the end day is included                                                                                                                                      |
| A window around a point                       | "2 mins either side of 06:30 UTC yesterday"                                                                                                      | the same length on each side                                                                                                                                                                                  |
| Days counted with one day named               | "seven calendar days with last Saturday as day seven"                                                                                            | the days counted from or back to that day                                                                                                                                                                     |
| The first or last N units of a period         | "the first 10 days of this month", "the final hour of yesterday"                                                                                 | exactly those units                                                                                                                                                                                           |
| A length before or after an anchor            | "three days before last Monday", "half an hour before 8am today"                                                                                 | one day, or one instant for a clock anchor                                                                                                                                                                    |
| The N units before or after an anchor         | "the two days immediately before last Wednesday", "the 10 minutes leading up to noon yesterday"                                                  | a window of that length that touches the anchor and does not include it                                                                                                                                       |
| N days leading up to a day                    | "the 7 days leading up to 2 May 2025"                                                                                                            | the N days before it; "ending", "up to and including" include it                                                                                                                                              |
| A period plus the next N units                | "last Friday plus the next 2 days", "2 May 2025 and the 3 days before"                                                                           | the period and N more units                                                                                                                                                                                   |

### Since, until, from

| Form                                       | Examples                                                                                                                           | Reading                                                                                                                                                           |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Since or from one date                     | "since 3 May", "from 1 May onwards", "starting from last Monday"                                                                   | start of that day to the end of today (default)                                                                                                                   |
| After one date                             | "after 5 May"                                                                                                                      | from the start of the next day to the end of today; a date after today: asked                                                                                     |
| Until or before one date                   | "until 5 May", "before 6 May", "as of 3 May"                                                                                       | from the start of the context range to the end of that day ("before": the day before), when the context range starts earlier (default). Otherwise asked from when |
| "From" a day right after the records named | "the texts from last Tuesday", "calls from 10 days ago"                                                                            | that day or period itself                                                                                                                                         |
| "From" a clock time right after one record | "the message from quarter to seven this morning", "her call from 14:30 yesterday", "that email from ten past three this afternoon" | that minute, since one record has one time. After records in the plural the time starts a range to the end of that day ("calls from 18:00 on 3 May")              |
| "From" a day with a verb that goes on      | "he had two phones from last Monday", "she was roaming from Friday"                                                                | start of that day to the end of today. The verbs: have, keep, own, carry, use, hold, wear, live, stay, work, run, remain, "be" with a state, an -ing form         |
| "From" a period "to" a person              | "calls from last week to his brother"                                                                                              | "to" names the receiver; it opens a range end only before a time word or a clause                                                                                 |
| Now as an end or start                     | "between now and noon tomorrow", "up to now", "to the present"                                                                     | the request clock; a range that ends at now never ends at the end of today                                                                                        |
| A boundary as a range end or start         | "until the start of this week", "since the end of 2022", "since the end of last year"                                              | "the start of" a unit is its first instant; "the end of" a unit is the first instant after it                                                                     |
| A period with a contrast after it          | "last week, not this week", "in January, not February"                                                                             | the period wanted; the part after "not" names a period that does not overlap it. When it overlaps, it is an exclusion                                             |
| A range whose end points back to its start | "from noon last Saturday until noon the following Sunday", "until 06:14:26 that same morning"                                      | the end is the first such day or time after the start                                                                                                             |

### Clock times

| Form                                | Examples                                                                                         | Reading                                                                                                                                                                                                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A clock range inside one day        | "on 7 May between 14:00 and 16:30", "2026-12-05 13:15-14:15", "from 2026-12-04 18:00 til 19:00"  | minute precision; the end minute is not included ("from 9am to 1pm" stops at the start of 13:00), also when the day is written in digits before the first time                                                                                                                        |
| A clock range across midnight       | "from 22:00 on 8 May to 03:00 on 9 May", "on 8 May from 22:00 to 03:00"                          | the end is on the next day (default)                                                                                                                                                                                                                                                  |
| A point in time                     | "at 14:30 on 6 May", "right now", "this time yesterday"                                          | that minute                                                                                                                                                                                                                                                                           |
| A clock and its day in either order | "0900 to 1700 last Monday", "14:30 yesterday", "Last Tuesday, at exactly 7:50 am, where was it?" | that day at that time                                                                                                                                                                                                                                                                 |
| An open clock bound                 | "after 6pm yesterday", "before 9am on 6 May", "since 9am"                                        | to the end of the day, from the start of the day, or to the request clock                                                                                                                                                                                                             |
| Clock styles                        | "14h30", "0900-1700", "2.30pm", "quarter to 9 am", "noon", "midnight"                            | that time when the hour is certain. Midnight ends a range at the end of the day and starts one at 00:00                                                                                                                                                                               |
| A day-part that settles the hour    | "six yesterday evening", "ten at night last Friday", "7 this morning", "last night at 11pm"      | the hour the day-part allows (option `dayPartHours`); last night is yesterday, and a time after midnight in "last night" belongs to today                                                                                                                                             |
| An open hour next to a 24-hour one  | "between 8:05 and 17:40 yesterday"                                                               | the 24-hour end settles the other                                                                                                                                                                                                                                                     |
| A clock with a zone                 | "yesterday 14:00-16:00 UTC", "8 pm Singapore time", "09:00 +04:00"                               | converted from that zone; names are UTC, GMT, Z, written offsets and the cities of the time zone database; "local time" is the reading's zone                                                                                                                                         |
| Exact instants                      | "from 2026-05-04T19:00:00Z to 2026-05-04T19:00:09Z", "20 Oct 2025 21:11:09Z through 21:16:04Z"   | exactly those instants, the written end unit included. An end is an instant when it has seconds or a zone (Z, UTC, GMT or an offset); an end that is a plain clock time stops the range at the start of its minute, as in a clock range ("from 2026-12-05 13:15 to 2026-12-05 14:15") |
| Since a clock time                  | "since yesterday at 6pm", "since 7 this morning"                                                 | to the request clock                                                                                                                                                                                                                                                                  |

## Asked about

| Form                                         | Examples                                                                                                                                         | The question                                                                                                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A numeric date that reads two ways           | "03/04/2026", "08-09-2025", "9-8"                                                                                                                | 3 April or 4 March (a year written first is not asked about)                                                                                                                                                                                                  |
| A number that is a day or a year             | "May 24"                                                                                                                                         | 24 May or May 2024                                                                                                                                                                                                                                            |
| Today's weekday alone                        | "on Monday" asked on a Monday, "since Monday"                                                                                                    | today or a week ago                                                                                                                                                                                                                                           |
| "Next" with a weekday, until or by a weekday | "next Friday", "til Friday"                                                                                                                      | which one                                                                                                                                                                                                                                                     |
| A vague period                               | "recently", "lately", "a while ago", "around March", "early May", "the other day", "several weeks ago", "some time last year"                    | which period                                                                                                                                                                                                                                                  |
| A hedge                                      | "about an hour ago", "a couple of weeks or so", "last Friday or so"                                                                              | which period, with the reading without the hedge as the choice                                                                                                                                                                                                |
| A part of the day or a habit                 | "at night", "yesterday evening", "tonight", "business hours", "over lunch", "first thing Tuesday"                                                | which hours, with the day kept; never the whole day                                                                                                                                                                                                           |
| A clock time with no day                     | "between 14:00 and 16:30" with no context range, or one longer than a day                                                                        | which day                                                                                                                                                                                                                                                     |
| An hour that is not certain                  | "at 5", "half past three yesterday", "at 5.30"                                                                                                   | morning or afternoon, both offered                                                                                                                                                                                                                            |
| Midnight alone                               | "at midnight on 2 May", "between 23:50 and 00:10 either side of 3 June"                                                                          | the midnight that starts the day or the one that ends it. "Midnight this morning" is 00:00 today                                                                                                                                                              |
| Two instants joined by "and"                 | "yesterday 8 AM and today 8 AM only", "at 2pm and 4pm yesterday"                                                                                 | separate requests, never the time between; "between ... and ..." is a range                                                                                                                                                                                   |
| The weekend of a weekday date                | "the weekend of 10 June 2025"                                                                                                                    | the weekend before it or the one after                                                                                                                                                                                                                        |
| A weekday that may be a name                 | "Friday's device list", "Monday's phone number"                                                                                                  | a name or that day                                                                                                                                                                                                                                            |
| A unit finer than a second, or not a unit    | "the last 5 milliseconds", "the last 10 ticks", "the second tertial of 2025", "the last 90s"                                                     | which unit or which period                                                                                                                                                                                                                                    |
| A time counted from an event, a closing time | "T+2", "T minus 5 minutes", "the prior 72-hour window", "by EOD", "by COP"                                                                       | which date, or which hours                                                                                                                                                                                                                                    |
| A dotted pair with no year                   | "on 11.12"                                                                                                                                       | which day and month                                                                                                                                                                                                                                           |
| A time tied to an event                      | "after the meeting", "since the move", "before he travelled", "since then", "three days later"                                                   | which date                                                                                                                                                                                                                                                    |
| A range written backwards                    | "from 10 May to 4 May"                                                                                                                           | which order. A range with no year whose end month is earlier crosses the new year and is read ("from 28 December to 3 January")                                                                                                                               |
| This weekend, the weekend                    | "over the weekend"                                                                                                                               | the one just past or the coming one                                                                                                                                                                                                                           |
| A named period or a moving holiday           | "at Christmas", "at Easter", "over New Year", "Diwali", "Vesak", "Carnival", "Twelfth Night", "over the summer", "the bank holiday", "last term" | which dates; never 1 January for another calendar's new year                                                                                                                                                                                                  |
| A name with several days                     | "Eid", "Passover", "Shavuot", "the summer bank holiday", "Eid al-Fitr 2033"                                                                      | which one, each offered as an exact period: Eid al-Fitr or Eid al-Adha; Passover of seven days (read with `country` IL) or eight; Shavuot of one day (read with `country` IL) or two; England and Wales or Scotland; a lunar day that falls twice in one year |
| A holiday whose day is not certain           | "Chinese New Year 2027", "Eid al-Fitr" where the runtime has no Umm al-Qura calendar                                                             | which dates: the runtime lacks the calendar (a small-ICU build), a Chinese or Korean month starts with a new moon within minutes of midnight, where calendars disagree, or the year is outside 1900 to 2099                                                   |
| The first or last week of a month            | "the first week of May"                                                                                                                          | the first seven days or the first full week                                                                                                                                                                                                                   |
| The start, middle or end of a period         | "end of May", "mid April", "end of last quarter"                                                                                                 | which days                                                                                                                                                                                                                                                    |
| Since a date after today                     | "since 20 May" asked on 11 May                                                                                                                   | which period                                                                                                                                                                                                                                                  |
| "The last week" with the article             | "in the last week"                                                                                                                               | the previous calendar week or the last 7 days                                                                                                                                                                                                                 |
| A Hijri date                                 | "15 Ramadan 1447"                                                                                                                                | always asked, because the day can differ by one between countries; the Umm al-Qura day is offered when it can be computed                                                                                                                                     |
| Several separate periods or alternatives     | "on 4 May and on 10 May only", "three or four weeks ago", "Monday and Friday last week separately"                                               | separate requests, or which one; never the days between                                                                                                                                                                                                       |
| An end with no usable start                  | "before 1 May" when the context range starts later                                                                                               | from when                                                                                                                                                                                                                                                     |
| A fiscal or working period                   | "FY25", "this fiscal year", "the last business day", "the first business day after New Year's Day 2026"                                          | which dates (resolved once `fiscalYear` or `workingDays` is set, for the forms listed there)                                                                                                                                                                  |
| A year alone with no time word               | "calls 2024"                                                                                                                                     | whether the year is meant                                                                                                                                                                                                                                     |
| Eight digits with no date word               | "20260506"                                                                                                                                       | whether it is a date                                                                                                                                                                                                                                          |
| A date that does not exist                   | "31 April 2025", "29 Feb 2025", "25:17"                                                                                                          | says so and asks which                                                                                                                                                                                                                                        |
| An exclusion                                 | "not including today", "every day bar Sunday", "all of March apart from the 3rd"                                                                 | which period; never the excluded part alone, never the period with it dropped                                                                                                                                                                                 |
| A recurring time                             | "every Friday", "on weekends", "every 48 hours"                                                                                                  | which dates                                                                                                                                                                                                                                                   |
| A zone left open                             | "UTC or local", "CST", "messages yesterday GMT"                                                                                                  | which zone, or that zone's day or the reader's day                                                                                                                                                                                                            |
| A unit that cannot be read                   | "the last 3m", "last lustrum", "the first bimester of 2025"                                                                                      | which unit or which period                                                                                                                                                                                                                                    |
| A share that sounds like a period            | "the last quarter of her messages"                                                                                                               | the calendar quarter or a quarter of the records                                                                                                                                                                                                              |
| A range that was not finished                | "from the fifth to, well"                                                                                                                        | where it ends                                                                                                                                                                                                                                                 |

## Never a date

Left alone, with no question:

- Counts and ordinals of things: "top 5", "last 3 contacts", "first call", "second
  SIM", "calls on 3 May 2026 10 times" (3 May 2026 and a count).
- Durations and clock-like lengths: "longer than 5 minutes", "duration 2:30", "a
  2:15 call", "that 4:40 call" with no day word.
- Phone numbers, device and account identifiers, version numbers, network
  addresses, coordinates, prices, speeds, sizes, percentages, ratios and
  fractions ("3/4", "50/50", "1-2 sims", "2 out of 3", "24/7").
- Labels with a number (a room, gate, port, model or mode: "night mode", "the 12h
  toggle", "1st May Ave"), text inside a file name or a reference (after named,
  called, saved as, label, file, ref, part, version, alias; "Last Friday.wav"),
  and a place name that contains a date ("6th of October City").
- A label or an id with digits and marks after its noun: "bus route 12/5", "build
  4.2.1", "ticket 3051", "gate 12-05". A written date with its year after the
  noun stays a date.
- Quoted text and text that is named: after subject, title, caption, nickname,
  playlist, alarm, note, code, says, reads, the word, the text, typed; anything in
  quotation marks.
- Text that is searched for: after containing, mentioning, matching, quoting, the
  word, the words, the phrase, the term, keyword, "literally says", a message
  "saying"; before literally, verbatim, word for word, "exact match" ("show texts
  containing 7daysago literally", "notes mentioning the phrase last week"). The
  text runs to the end of the clause, or to sent, received or dated: "texts
  containing see you Friday sent last week" is last week.
- A time word inside the name of a thing, a place, a show or a document: right
  before a noun such as island, street, market, show, paper, ticket, pass, card,
  costume, tree, party, report, plan or version ("the Christmas Island address",
  "the Today show", "Weekend Pass", "the Halloween costume", "the Q1 report", "her
  season ticket", "the Sunday paper"), and a capitalised time word that cannot be
  read alone right before another capitalised name in a sentence written in
  sentence case ("was he on the Midnight Express?"). A month or a weekday before
  a capitalised place word (Hill, Street, Road, Lane, Park, Avenue, Square,
  Bridge, Island and the like) is part of the place name, also after "in", "at",
  "near" or "from" ("the recorded stops in May Hill"). Otherwise a time that
  reads alone (a day, a weekday, a month, a quarter, a decade, a named day) keeps
  its reading with no determiner before it and at the start of a sentence,
  whatever follows it ("Q2 2025 SHOW UNIQUE CUSTOMERS", "Yesterday Karim
  called"). A noun followed
  by an object is a verb ("today show me the calls"), a length stays a length
  ("plus a week show me"), and a noun followed by a code is a label ("6 May 2026
  version 3.12.6" is 6 May 2026).
- A named day inside a name: a holiday that names a contact, a group, a chat or
  another saved name is part of that name. That is a named day after a naming
  word (saved as, saved under, named, called, contact, user, the name, the
  label), or one written with capitals right before another capitalised word of
  the name in a sentence written in sentence case ("Which number is saved under
  Christmas Eve Taxi?", "add her to the Boxing Day Crew chat", "text the New
  Year's Eve DJ", "message Halloween Crew"). A named day after a time word (on,
  at, in, during, since, until, before, after, by, over) stays a day ("on
  Christmas Eve Tom called"), and so does one at the start of a sentence or
  followed by a time word, a zone, AM or PM, or a country code.
- A person or a contact called May, April, June, Friday, Sunday, Noon, Dawn or
  similar ("Sunday Brightwell", "does Dawn have an email listed?"): also the one
  something is sent to in a sentence about sending, calling or writing ("how many
  SMS did Karim send to April?"), the one talked with ("calls with May"), a sender
  with what they wrote about ("messages from June about the car"), a month or a
  capitalised Dawn, Noon or Summer beside another name ("Karim and April"), and a
  capitalised Dawn, Noon, Summer or Eve that no time word governs. "From March to
  April" and "Monday to Friday" stay ranges, and a weekday beside a name stays a
  day ("for Otso and Friday").
- Sayings that hold a time word: "first things first", "once in a blue moon", "on
  and off", "now and then", "from time to time", "day in day out", "most of the
  time", "at the last minute", "wait a minute", "have a good weekend".
- A rate or a frequency word: "twice a week", "once a month", fortnightly,
  bimonthly, semiannually.
- A unit used to break results down: "per day", "by month", "which weekdays", "the
  busiest hour"; a real date next to them is still read.
- The baseline of a comparison: after "compared with", "versus", "than", "change
  from" or "against", "the previous week" is left to the caller.
- A quarter, half or period of a match or a game, and a part of a game or a show:
  halftime, full time, stoppage time, extra time, the first over, the second
  innings, the final whistle, kick-off, the intermission, the interval, the
  commercial break; "before I forget".

## The picker: options and suggestions

A question carries the words it doubts (`words`), the question (`text`), one exact
period per reading the rules name (`options`) and, where the rules give one, a
suggested period (`suggestion`). The answer chosen is sent back as exact dates.

Options:

| Question                                                                                       | Options                                                          |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| A bare hour ("at 5")                                                                           | 05:00 and 17:00 on the day read                                  |
| The weekend of a weekday date                                                                  | the weekend before it and the one after                          |
| A weekday that may be a name                                                                   | that day                                                         |
| Which midnight                                                                                 | the midnight that starts the day and the one that ends it        |
| A numeric date with two readings, today's weekday, next weekday, alternatives, several periods | one per period named, in the order said                          |
| A zone named with a day and no clock time                                                      | that zone's day and the reader's day                             |
| A name that differs by country, a name with several days                                       | each reading of the whole text, labelled with its name and dates |

Suggestions (option `suggestions`):

| Question                                                                              | Suggestion                                                                                                                                              |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Early, mid or late in a month ("early March")                                         | days 1 to 10, 11 to 20, 21 to the last day                                                                                                              |
| Around a day ("around 5 May")                                                         | that day and 2 days on each side, never past today                                                                                                      |
| Around a month or a year ("around March")                                             | that whole month or year                                                                                                                                |
| "The other day"                                                                       | the 7 days before today                                                                                                                                 |
| "Recently", "lately"                                                                  | the last 30 days, today included                                                                                                                        |
| A part of the day with its day ("yesterday morning", "last night")                    | morning 06:00 to 12:00, afternoon 12:00 to 18:00, evening 18:00 to 24:00, night 22:00 to 06:00, lunchtime 12:00 to 14:00, business hours 09:00 to 17:00 |
| An exclusion at the edge of a period ("this week excluding today", asked on a Monday) | the period without the part left out; none for a part inside                                                                                            |
| An end with no usable start ("until 4 October 2024")                                  | the end only                                                                                                                                            |
| Anything else                                                                         | none                                                                                                                                                    |

The example a question gives fits that question. It is the suggestion when
there is one, written as text that reads back to exactly that period: "errors
yesterday morning" asked on Monday 7 December 2026 gives "from 06:00 to 12:00 on
6 December 2026". With no suggestion it uses today: "on 7 December 2026", "from 1
to 7 December 2026" or "at 14:30 on 7 December 2026". An example never names a
fixed date.
