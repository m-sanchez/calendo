# Changelog

All notable changes to calendo are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## 0.2.5 - 2026-12-15

### Fixed

Readings found wrong after 0.2.4, each fixed as a rule in RULES.md with generated tests.

- The caller's own period is no date, whatever word comes before it: "calls this period", "how many sms this period", "texts in the current period" and "calls this window" asked which period and "calls this period so far" asked from when; they have no date and no question, as "the current period" and "the selected range" had none. A date said beside them is still read ("calls this period on Friday" is that Friday), and a unit that cannot be read is asked about in its own words, never with a noun before them ("calls next period" asks about "next period").
- The same period a year back is the range in view a year back: "the same period last year", "this period last year" and "calls in the corresponding period last year" read the whole of last year and are the range in view one year back (1 to 7 Dec 2025 for a range of 1 to 7 Dec 2026); with no range in view they ask which period. A day, week, month or quarter is the current one a year back: "this week last year" and "texts this month last year" asked whether this week or month or all of last year was meant, and "the same week last year", "the same month last year", "same day last year" and "the same quarter a year ago" asked what they meant.
- The period before the range in view is the period as long as it that ends where it starts: "the previous period", "the prior period", "the period before" and "last period" had no date, "calls in the previous period" asked which period and "texts during the prior period" asked about an event; for a range of 1 to 7 Dec 2026 they are 24 to 30 Nov 2026, and "the period before last" is 17 to 23 Nov 2026. With no range in view they ask which period. A comparison stays no date, also after "compare" with "to" or "with": "compare calls this week to last week" asked between the two weeks.
- A month directly before a venue or street noun is part of a name: "august cafe wifi in her scans pls", "march street cameras", "calls on march street" and "at may tower" read the month and "texts from may street" asked what "may" meant; they have no date. The nouns are cafe, café, restaurant, bar, hotel, tower, mall, plaza, square, park, street, st, road, rd, avenue, lane, station, gym, salon, store, shop and market. The month stays where the next words name a record type ("december road trips", "march bar chart", "april bank transfers", "august texts from omar"), and a venue followed by a record word with no other date said asks `name-or-day` and offers that month ("june gym visits" offers June 2026).

A period counted from `now` has basis `relative`, as the README says. 0.2.4 gave `explicit`, and for two ranges `inferred`, where a day or a named day counted from now was first written out as a date, or where a rule built the period from a year counted from now. Only the basis changes, never the dates. A day counted from a written date stays `explicit` ("2 weeks before 3 May"), and a date whose year is inferred stays `inferred` ("3 May"). The rules whose basis changed:

- A day counted from yesterday, today or tomorrow: "the day before yesterday", "the day after tomorrow", "2 days after tomorrow", "a week before yesterday", "a week ago yesterday", "a year ago tomorrow", "calls a week back from yesterday", "this day two years ago".
- Weekdays counted back: "three Mondays ago", "the second Friday back", "the 4th Wednesday back".
- A day of a month counted from now: "the 5th of two months ago", "the 3rd of the month before last", "day 15 of the month before last", "the middle day of next month", "the second-to-last day of this month", "the middle day of March next year", "Calls 2 months back on the 3rd", "On the 9th two months ago".
- A day of the week before last, and the week of a day counted from now: "the first day of the week before last", "the week of the day before yesterday".
- A day counted from another day counted from now: "the day after last Friday", "3 days after last Monday", "the Monday immediately before last Friday", "the Friday before the last day of last month", "the day after the first Monday of last month", "3 days before the 12th".
- A quarter or half of a year counted from now: "Q1 2 years ago", "Q2 of the year before last", "the fourth quarter of 2 years ago", "H2 two years ago", "H1 next year", "the first half of last year".
- A month of a year counted from now: "March last year", "June next year", "two years ago in March", "June the year before last", "last March", "this June", "this coming April", "upcoming May", "the month after March last year", "calls in the final month of last year".
- A range of months or days in a year counted from now: "March to May last year", "June to August inclusive, the year before last", "from last month through this month", "last month to next month", "3-5 March last year", "March 1st to 10th last year", "the first 3 days of March last year", and "3 May to 5 May last year" and "March 3 to March 10 last year", which were `inferred`.
- An ISO week of a year counted from now: "week 3 of next year", "ISO week one of this year".
- Until a day counted from now, in a range in view: "until tomorrow", "up to yesterday", "before yesterday", "through Friday", "by the day after tomorrow", "before the start of this week".
- A named day counted from now: "last Christmas Day", "next Good Friday", "this Hanukkah", "last Ramadan", "next US Thanksgiving", "Good Friday last year", "Hanukkah a year ago".
- Working days and fiscal periods counted from now, when those conventions are set: "the last 3 working days", "next working day", "2 working days ago", "this working week", "this fiscal year", "last fiscal quarter".
- The other way round, an nth weekday or a first or last day of a written month or year is not counted from now: "the first Monday of December 2026", "the final Sunday of August 2026", "the last day of 2025", "the week beginning the first Monday of January 2027" and "from the last day of 2025 to 3 January 2026" were `relative` and are `explicit`, and "the first Monday of December" and "the last Friday of November" were `relative` and are `inferred`.

On the fresh set, 0.2.5 gives every sentence the dates and questions 0.2.4 gives: 88.2% right, 0.5% wrong dates, 11.3% needless questions and no silent answer.

## 0.2.4 - 2026-12-14

0.2.3 was not published; its changes are part of 0.2.4.

### Fixed

Readings found wrong after 0.2.2, each fixed as a rule in RULES.md with generated tests.

A period the text does not mean is no longer returned:

- A word that narrows a period is never dropped. An hour with a hedge ("around 3ish today", "4-ish yesterday", "about 3ish tmrw") asks which hours on that day; a meal, routine or business time with a day ("thurs this wk pre dinner", "EOD Monday", "early doors on Saturday") asks which part of the day; a share of a period ("the first part of March 2025", "most of yesterday") asks which part; an organisation's own period ("the third accounting period of 2024", "sprint 14") asks which period instead of reading its year; a condition on an event after a date ("from Monday onward but only while she was roaming") or an event at either end of a range ("from the start of the inquiry until Friday") asks about the event. A when clause about the records or the asker's own request still reads the date.
- A count or a number with a part missing asks which period: "a couple of hours before 6pm yesterday" read 16:00 and "texts in week 3" the third week of this year.
- Two periods joined by "and" or "&" are two periods. "During February and April of 2025" offered February 2026 and "Q1 and Q3 2025" Q1 2026, and "the 2nd & 4th of this month" and "1st & 3rd this mth" asked what they meant; each period is now offered with the words the two share, also when those words are short or follow a comma. Only "between" and "from ... to" make a range, touching days stay one, an "and" before a verb that carries one range on is one range ("begin on the first of March last year and carry on right through yesterday"), and beside another period each day is offered with it.
- A range opened by a start verb runs to its end: "texts begin last Monday and run to Thursday" read the Monday only and is Monday to Thursday, and "calls start at 9am yesterday and stop at 5pm" is 09:00 to 17:00.
- An end that names only a day or a month is the first such day or month from the start: "from 1 March through to the 9th" ended on 9 November and ends on 9 March, and "starting March 2025 through May" ran to May 2026 and runs to May 2025.
- "From Tuesday morning at 7 to midnight" ran from 23:53 and runs from 07:00, and "friday 08:00 until saturday 8 p.m." ran from 20:00 on Friday and runs from 08:00: a bare start hour takes the end's am or pm only when both ends are on the same day.
- "3 hours before midnight today" asks whether the start or the end of the day is meant, as "midnight today" does, and "midnight tonight" is the end of today.
- "At this exact time three days ago" read the whole day and "same time last Tuesday" read nothing; both are the minute of now on that day, and "from this exact time one month ago until now" starts at that minute instead of the start of the day.
- A zone spelled out is that zone: "today from 6 to 8 AM Gulf standard time" read as Paris time and is 02:00 to 04:00 UTC. India, Gulf, Arabia, Pacific, Eastern, Central, Mountain, Greenwich, Central and Eastern European, Japan, China, Singapore, Australian Eastern, UK and Nepal are known: their standard, daylight or summer time is a fixed offset and their time is their zone. One not known is asked about ("at 9am Narnia time yesterday" read as the user's own zone).
- Written fractions of a second are kept: "10:00:00.250Z through 10:00:00.750Z" was the whole second and is that window. A window counted in seconds ("the last 900 secs", "in the last sixty seconds") has second precision.
- A number inside a code or a count is no date and gets no question: "SIM 14-06-25-C" read as 14 June 2025, and "card SIM-20250312", "form 07-08", "rows 4-9", "prefix 2025 only", "an altitude above 2025 m", "the address 14/3", "durations 5..15mins", "Is the handset labeled 7pm still active?" and "LOAD 04.05.06.CAP" asked. A year and a month in digits after a record word is that month ("texts 2025/03 please").
- A quarter or period of a game or a show is no date: "texts in the 3rd quarter of the basketball game" read Q3 2026 and has no date, as "in injury time", "at half time" and "during the first period of the hockey game" have none. Idioms of speed ("in a flash", "in a jiffy", "once in a blue moon") stay no date.
- A misheard number is a number only where a clock or a count goes: "between ate and ten this morning" read as 10:00 and is 08:00 to 10:00, "the last ate hours" is the last 8 hours, and "October ate twenty nineteen" read October 2026 and is 8 October 2019, while "calls for yesterday" stays yesterday.
- A correction reads the corrected part only, after "rather than", "instead of", "no sorry", "sorry I mean", "or rather", "wait", "no make that" or "I said ... but I meant": "four hours ago, no make that six" read four hours ago, "from 2 June through 9 June, wait, through 8 June" asked, and "the last three days up to now rather than the last three calendar days" read the calendar days. What the correction leaves out carries over ("from 3 March through 20 March last year, wait, through 19 March" stays in last year). A vague or partial correction asks about the corrected part and never keeps the old one ("texts from the 3rd of March, no sorry, April something" read 3 March and asks which day in April), and an open one asks between the two.
- A correction marked after the new words, or a contrast that keeps one part, reads the part kept: "calls for twenty sixteen, uh, twenty seventeen I mean" read 2016 and is 2017, and "not all of today, just the last hour" read the last hour of the day and is the hour before now.
- A length said for a day or from a day is that length: "For 3 April last year, only the first four hours" read the whole day and is 00:00 to 04:00, and "a 30-day billing month starting 1 March 2025" read March and is 1 to 30 March.
- A count back from today is one day or unit: "14d b4 today" asked, "go back exactly one week from today and look at that day" read a whole week, and "4 hrs back" and "2 calendar yrs back" asked; they are that day, that minute and that calendar year.
- "On the 12th, not sure which month" read the most recent 12th and "on 9 June, I can't remember which year" this year's; both ask.

A clear text is read where 0.2.2 asked or said nothing:

- A range with relative or boundary ends is one range: "after 8pm last Wednesday but before 3am the following day", "from the first day of October last year up to November 1 at 00:00 that same year", "from start of May until end of July last year", "from now back as far as the start of the previous calendar week", "from this month's first day through yesterday", "from the start of 2019 up to but excluding the start of 2021", "in the coming 72hrs", and a clock range said again with its day parts ("Tuesday from eight to four, eight in the morning to four in the afternoon").
- A range between boundaries has the precision of its ends: month or quarter edges give month ("from the start of March until the end of May last year"), year edges give year ("from the start of 2021 up to but not including the start of 2023"), mixed units or a plain day give day ("start of last quarter to end of last week"), and a clock or now gives minute. An edge opens a range without "from".
- A clock with its day is that time on that day: "yesterday lunch 13:00-13:45", "at midnight starting 16aug 2024", "from 6 p.m. last Sunday through midnight at the end of that Sunday", "after 19:15 yday until midnight ending yday".
- A range across days with a clock at each end reads each end with its own day: "the weekend just gone, sat 08:00 to sun 20:00", "between eleven last night and half six this morning", "overnight into 4 May 2025, from 10pm to 4am", "Saturday at 10 pm right up to midnight", "on Saturday from midnight at the start of the day until 9am", "noon to three on Saturday", "from half an hour before midnight on the night of 9 August 2025 until an hour after it".
- A window at an anchor is that window: "a twenty-minute span centred on 3pm last Monday", "3 mins either side of 07:15 UTC yesterday", "midnight UTC at the start of today"; "after end of march 2024" runs from 1 April 2024 on.
- Hours, minutes or seconds back from now or from a clock time are the window that ends there: "36h back from now" is the 36 hours before now and "12hrs back from 8pm yesterday" is 08:00 to 20:00 yesterday. Without "from" it stays one minute ("4 hrs back"), and days or weeks back from a day stay one day ("a week back from Friday").
- Lengths in hours, minutes and seconds: "the past 1 hour 45 minutes", "the past three quarters of an hour", "two and a half days ago", "between 8 and 3 hrs ago", "90 mins from 2230 on sat", "starting 14:45 last Thursday, two and a half hours of his data", "from the start of yesterday and for the following four hours", "the preceding 7,200 seconds". "nxt 4hrs", "the coming 30 hrs" and "in the next 20 minutes" run forward from now, and "a rolling 14-day period that ends now", "the 10 days ending now", "three months counted back from now" and "half a dozen weeks ending now" read as the matching rolling period.
- "Now", "the current time" and "onwards" end a range at the request clock: "Since 7 in the morning last Wednesday through to now", "from the 1st of last month up to the current time", "from 10am last Thursday onwards", "from the very first minute of today up to now".
- Date parts split across the sentence are one date: "Oct/7/2024", "after 22:00 yesterday and before 02:00 today", "last April, the one last year, on its final Saturday".
- Spoken and short forms read as their full form: "the last half hr", "from Tuesday of last week through Friday of that same week", "last completed wknd"; "in terms of" names no school term.
- Spoken dates and misheard numbers: "the ninth of the ninth twenty nineteen", "the month of March twenty twenty-four", "August to twenty fifteen, meaning August the second", "ate weeks ago" (eight weeks), "for weeks ago did he call her" (four weeks), "from eight two ten on Saturday morning" (08:00 to 10:00).
- Short, glued and misspelled forms: "texts ystday", "calls yestrdy" and "a week bak", which said nothing, "3 days aft 2day", "0800 12MAR2025", "Three nights ago at quarter to eleven", "fri lunch 12:15-12:50". "This coming" or "coming" with a weekday or a month is the first one after today ("this coming thrusday", "this coming feburary", "18h30 on the coming tuesday"), where 0.2.2 asked. A year with "only" or "just", or after "calendar year", is that year ("the contact saved as April, 2016 only", "limit it to calendar year 2022", "calendar yrs 2019-2021").
- An offset from an anchor reads from it: "a month back from yesterday", "over the weekend of last week, Saturday and Sunday", "from the second Monday in March twenty twenty-two through the immediately following Thursday", "from 4 calendar wks ago".
- A month, day or weekday of a counted unit: "for the full month of March two years ago", "November next year", "day 15 of the month before last", "9 Oct of the year before last", "Thursday of the current week", "Thursday as well as Friday of last week", "the third Tuesday back, where last Tuesday is number one", "Last month: anything on its final Wednesday?", "between the 2nd Thursday and the last Thursday of last month", "all of September 2021 and also the first day of October that year", "the wknd before the last full wknd", "the last full calendar week (Mon to Sun)", "the first 3 weeks of Feb 2025, from Feb 1", "ISO week one of this year", "ISO weeks 2 to 4 of 2024".
- Quarters and periods to date in other words: "Q3 of calendar 2025", "from this year's opening day through last Friday", "week-to-date (week starts Monday)", "ytd up to 8am today", and glued or spaced forms that said nothing ("month2date", "weektodate", "texts M T D", "y.t.d.").
- Zones and written instants read as written: "UTC−03:00" with a Unicode minus, "yesterday 1500-1545z", "at 11:15 pm UTC-03:00 on 2 June 2025", "starting 2025-07-11T09:10:04+02:00 and ending 2025-07-11T09:11:20+02:00", "from 2025-10-05T06:00:00Z to now". A zone said after a range holds for both ends ("between 2024-11-20 21:30 and 2024-11-21 03:00 UTC" asked about the zone), and a start and an end given by role are the range between them ("Use 2026-05-02T08:01:05Z for the start and 2026-05-02T08:03:40Z for the end", to the second).
- An nth weekday is that day: "3rd thu mar 2025", "the last but one Monday in October 2025", "in June 2024, on the Friday before the last Sunday", "March last year, the third Tuesday".
- A four-digit hour with hours, or after "at" or a day word, is that clock: "1300 hours yesterday", "at 0930 yesterday", "Calls at 1400 hrs on 9 June".
- Corrections and contrasts read the corrected part after "hang on", "correction", "my mistake", "actually", "to be precise" and "I mean" too: "the 2nd of August last year, my mistake, the 12th", "the past ten days, hours I mean", "a month ago, a month ago today to be precise", "Friday afternoon from 2 till 4, actually 2 till 5", "last Thursday, no, the Wednesday right before it", "the last 5 weeks no sorry 5 days", "Q1 last year, hang on, Q1 this year", "I meant July 2024, not June", "the whole of October 2023 rather than its first week", and "last month, no, the month before that", which said nothing.
- Range ends with other words between them: "From June last year, pull the roaming records through March this year", "Ending with the last day of June 2023, beginning May 1st that year", "from 1 March three years ago to the end of February the following year", "from the final day of August to the first three days of September two years ago", "the previous month through yesterday inclusive", "Take this year's opening day as day one of twelve days", "Look at the year before last and find his logins for October".
- "Prior to" is before ("prior to 3pm yesterday"), and "the month three before this one" counts back from this month.
- A restatement confirms the date said first: "I want the middle day of April twenty twenty, April fifteenth that is" is 15 April 2020, "end of last month, just the final day" is that day, and a holiday given with its date ("US Thanksgiving, 26 Nov 2026") is that date.
- The asker's own words are not times: "I'm after" and "we're after" are "I want" unless a clock follows ("We're after his last location on Friday" asked and is Friday), "We're after where he last was as of 7am on Saturday" ends at 07:00 on Saturday ("as of" is "until"), "the payment went through two days after last Monday" is that Wednesday ("went through" is a verb), "Looking at five numbers here, which one texted her a week ago yesterday?" has no clock in "at five numbers", and "Calls from June at 10 am on Saturday" names a sender.
- A record source after "from" is not an anchor: "logins from her account 4 days ago" asked and is 4 days ago. A SIM, handset, phone, number, line, device, account, IMEI, tablet or laptop after "from" is a source.
- Records left out by kind are no exclusion: "texts last month except the deleted ones" asked and is last month.
- A month that opens the text reads as the month alone: "March from desk 3" and "Jan on the Pixel 9" said nothing and "june to his brother" asked, and each is that month, while "Jan said no" and "June called her" stay names.

A question is asked where 0.2.2 said nothing or named another doubt:

- A named period it cannot place asks which one: "payday", "the Michaelmas term", "Trinity term", school holidays, "texts that winter", "calls in tax season", "texts in revision week", "calls during Fashion Week", "texts within the warranty period", "calls during the quarter close", "texts during the probation period" and "texts in the Cold War years" ask named-period. Another name of the Night Journey ("Lailat al-Miraj") reads as that night.
- A folk time of day asks which hours: "at knocking-off time", "at closing time", "texts at golden hour yesterday". The example in the question is on the day said ("calls at lunchtime on Friday" suggested today's lunchtime).
- A vague period asks which period: "a little further back than that", "at the usual time", "texts in the near future", "texts in the meantime", "recent stuff only", "the last five-ish days or so", "texts a short time ago", and an era ("calls in the late nineties", "texts from the 1800s", "calls in the last era").
- A time tied to an event with no date asks which date: "since Lina went offline", "while the spare handset was at the repair shop", "at the final whistle", and "that same week" with nothing before it; an event after while, when, the day, the same day, for as long as, between, around the time of or in the lead-up to ("texts while the laptop was being fixed", "texts when she started at the bank", "calls the day the router was reset", "texts for as long as she's had this number", "calls between the two bank visits", "calls around the time of the crash", "texts in the lead-up to the wedding", "calls around the filing deadline", "texts a week either side of the arrest"); a moment of a game in any spelling ("at the closing siren", "at the opening bell", "at the starting gun", "at the final buzzer"); a match said as an event ("texts in the replay"); and a pointer with nothing before it ("calls the week after that", "calls during the week that followed"). A "when" after a date said is about the records and keeps that date ("which cell served it yesterday when he called?" is yesterday).
- Two readings said with "or", "or was it", "maybe" or "possibly", or a range of two counts, ask which one and offer both: "last month or was it the month before" and "last year or possibly the year before" said nothing, "10am last wed, possibly 10pm" and "the past 2 to 3 days" asked what they meant, and "Calls at 9 or 10 this morning" offers 09:00 and 10:00 today, while "texts from 7 to 5 hours ago" stays one range. A list of more than two readings offers none.
- A question names the real doubt. An hour past 23 asks whether the date exists ("at twenty five hundred hours", "at 25:17"), and minutes that cannot be read ask which time ("calls at 4:2X pm"); a time that repeats asks with the reason `recurring` ("every weekday 9 to 5", "Mondays 9-11", "texts only on weekends", "texts at the start of every month"); an open or lost end asks until when ("10pm to ?? last fri", "from 9am to ...", "from March until, um, I can't recall", "from 3pm to... hang on, lost it"); "before 2023" asks from when, as "until 2023" does, and so does "before midnight at the start of Saturday"; two numbers joined by a dash after "on" are a day and a month ("on 9-8" offers 9 August and 8 September), beside a day word they are hours ("8-9 yesterday"), and with no other date both readings are offered ("calls 8-9"). A year with no word that makes it a time offers that year ("2024 Lina call count"); a part of the day left out asks about the exclusion ("all of Saturday bar 3 to 4pm", "Thursday, other than the morning"); a count or a share with no unit or number asks which period ("the last 9, the unit is cut off", "some of the Fridays in May", "the last third of May 2025"); "half six on Friday" and "texts 5 to 6 on Saturday" offer the morning and the evening; a clock with no day asks which day ("calls between one and three", "my note just says nine fifteen"); and numbers said aloud that read two ways ask their order ("three slash four slash twenty three", "the note says June twenty two").

On the fresh set, 0.2.4 reads 88.2% right with 0.5% wrong dates, 11.3% needless questions and no silent answer, where 0.2.2 read 87.2% right, 0.5% wrong dates and 12.3% needless questions. The seven wrong dates left are the conventions 0.2.1 kept.

### Added

- The `fractionalSeconds` convention. `"keep"`, the default, keeps written fractions of a second; `"ask"` asks with the reason `fractional-seconds` when the written times carry fractions, and offers the whole seconds they fall in.
- The question reasons `until-when`, for a range with a start and no end, and `time-or-date`, for two numbers joined by a dash that may be hours or a date.
- The question reasons `year-alone`, for a year with no word that makes it a time, offered as the one choice; `clock-invalid`, for minutes that cannot be read; and `recurring`, for a time that repeats, which mostly asked `several-dates` before.
- Laylat al-Qadr, the Night of Power, on 27 Ramadan: `DEFAULT_NAMED_DAYS` has 191 holidays and named days.

### Changed

- The demo page deploys to GitHub Pages from a GitHub workflow on every push to main, and the workflow checks that the live page serves it.

## 0.2.2 - 2026-12-11

### Fixed

Readings found wrong after 0.2.1, each fixed as a rule in RULES.md with generated tests:

- A text in capitals reads as it does in small letters. "SHOW BRUNO DEVICE ACTIVITY JANUARY THROUGH JUNE 2025" asked from when and "CALLS FROM FEBRUARY TO APRIL 2026" read as April only, because a month before a capitalised word looked like a first name; a city before "time", "not" in a contrast, a verb that goes on and a label word before a number also matched only in small letters. In capitals a weekday or month is taken for a name only before a word no date rule uses ("SMS FROM SUNDAY BRIGHTWELL").
- Minutes past or to midnight or noon are that minute: "five past midnight this morning" asked, and is 00:05 today; "five past midnight at the end of Friday" asked, and is 00:05 on Saturday; "at twenty five past midnight yesterday" read as 00:05 and "at twenty five to noon yesterday" as 11:55, because "at twenty five" was taken for 20:05; they are 00:25 and 11:35.
- A date is never read without words that belong to it. "H1 2026 + Thursday TOTAL BY DEVICE PLEASE" read as H1 2026 and "fri 1may 2026 first thing first voicemail" as the whole day. A weekday joined to a date, before a named day or before a word in capitals is not a first name, and "first thing first" is the saying only when no noun follows. "A year earlier" after a date ("last week most a year earlier sales" read as last week), a named day before "Tokyo time", a month alone before a zone or a hedge ("calls june UTC"), a year before a zone ("on 3 May 2026 UTC" read as 20:26 UTC) and a label before a zone now read whole or ask, and so does a contrast whose part after "not" is another kind of period or has a year of its own; a decimal number after a contrast ("last week, not this week version 3.12.6") no longer makes it ask.
- A bare hour with no day offers both readings: "at 5" asked with no options, and now offers 05:00 and 17:00 on the day in view when that is one day, otherwise today. With a day, 10, 11 and 12 offered one reading only ("at 11 yesterday" offered 23:00 alone) and "between 10 and 12 yesterday" offered 10:00 to 00:00 or 22:00 to 12:00; they offer both readings, and 10:00 to 12:00 or 22:00 to 00:00.
- A length named after what lasts it reads from or to a day: "a 4 week course from 2 November" read as 2 November alone, and runs from 2 to 29 November; "a two-week trial to 30 November" ends on 30 November, and "the 5 day sale from Friday to his brother" keeps its five days.
- The week, month, quarter or year containing a day is that whole unit: "the week containing the last day of September 2026" and "the month containing the first Monday of 2027" read nothing, because "containing" was taken for a search.
- A numeric date keeps its year: "errors frm 7/7/26" read nothing, because a pair of the same number was taken for a ratio, and "train booking 01/06/27" read nothing, because a two-digit year did not count after a label noun. They read as 7 July 2026, and as a question between 1 June and 6 January 2027.
- A year glued to a month inside a code is part of the code: "INV-2023feb" asked which dates "2023feb" meant, and is no date.
- "A customer called Friday about the refund" read nothing; after called, a weekday followed by about, regarding, asking or to and a verb is the day someone phoned. "A customer called Friday" stays a name.
- A text in title case reads as it does in small letters: "Calls At Five To Noon Yesterday" offered 05:00 or 17:00 and is 11:55 yesterday, and "Last Wk Sales Total" read nothing and is last week, because capitals on a clock, joining or time word were taken for a name. Capitals before such a word no longer make a name either ("THE FRIDAY THAT FOLLOWS"), while a word that may be a name keeps its reading ("Who Put Sunday Under Favourites?" has no date).
- A year said with thousand after a day word is a year: "today two thousand and five" read as 20:05, a wrong date, and asks whether today or 2005 is meant, as "today in 2005" does.
- A range of hours with o'clock and no day offers both readings: "from 9 to 11 o'clock" read nothing and offers 09:00 to 11:00 and 21:00 to 23:00 on the day in view or today.
- The nth or last weekday of a quarter or another period is that day: "the first Tuesday of Q4 2026" asked and is 6 October 2026, so "the month containing the first Tuesday of Q4 2026" is October 2026.

On the fresh set, 0.2.2 reads 87.2% right with 0.5% wrong dates, 12.3% needless questions and no silent answer, where 0.2.1 read 83.8% right, 0.5% wrong dates, 15.3% needless questions and 0.4% silent. The seven wrong dates left are the conventions 0.2.1 kept.

### Added

- `basis` on every period: `explicit` when it was read as written, `relative` when it was counted from `now`, `inferred` when a part such as the year was filled in. A caller can now tell that "last week" was counted from now although its `rule` names the week start. The `rule` is unchanged, and so is every reading.

## 0.2.1 - 2026-12-10

### Fixed

Six kinds of reading that a fresh, independent set of 1,500 sentences found wrong ([benchmarks/fresh-2026-12](benchmarks/fresh-2026-12/)), each fixed as a rule in RULES.md with generated tests:

- A name is not a date. The name after named, titled, entitled, codenamed, nicknamed or dubbed, after a surname or another name, or after "called" following a thing, is one word or a title, and so is a title right after "the document", "the folder", "the project" and other things with a title: "customers whose surname is Friday", "the project codenamed Tomorrow", "the folder Around the World in 80 Days" and "the report titled The Last Seven Days" read as no date. A real date elsewhere in the sentence still reads.
- A year glued to a month is that month: "2023feb" read as all of 2023, and "2027feb" or "2026may" read nothing. "2023-feb", "feb-2023" and "2025/nov" read too, and a day glued after the month is that day ("2026dec3", "2026-dec-25").
- A holiday with the word holiday after it is the holiday itself: "the Assumption holiday in France in 2026" read as all of 2026. Public, bank, federal, national or official may come before holiday; after "the", holiday can stand for the last word Day ("the MLK holiday"), but not after a country ("the Canada holiday" is a trip). A country may stand between a holiday and its year ("Veterans Day in the US in 2025"), and a country named after a name that differs by country settles it as the `country` option does ("Independence Day in India").
- "From" a clock time right after one record is that minute: "the message from quarter to seven this morning" ran until midnight. After records in the plural the time still starts a range.
- A length named after what lasts it, from or to a day, is exactly that length: "the four-week accounting period starting 2 November 2026" ran until today, and "the twelve-month fiscal year that began on 1 January 2024" was one day.
- A clock range after a date in digits ends at its second time, as every clock range does: "2026-12-05 13:15-14:15" ended at 14:16. An end written with seconds or a zone is still an exact instant and stays included.

On the fresh set, 0.2.1 reads 83.8% right with 0.5% wrong dates, where 0.2.0 read 80.7% right with 1.4% wrong dates. The set is now a development set, because these fixes came from it.

### Added

- [docs/llms.txt](docs/llms.txt), a short map of the docs for AI tools, by @luctuannguyennnnn-prog in #1.

### Changed

- The holiday list moved from the README to [docs/HOLIDAYS.md](docs/HOLIDAYS.md).
- A Performance section in the README, measured by `npm run check:performance`, which now also prints the warm read times, the heap used and the browser bundle size.
- The README, API.md and the demo page agree on Node 22 or later, the bundled `moment` and `moment-timezone` with their notices in `dist/THIRD-PARTY-LICENSES.txt`, the error codes and where the options are described.
- Releases publish to npm with provenance from a GitHub workflow, through npm trusted publishing.

## 0.2.0 - 2026-12-09

### Added

- Holidays read as exact dates: 190 named days by rule, from Christmas Day and Good Friday to Thanksgiving, Eid al-Fitr, Yom Kippur, Hanukkah, Chinese New Year and national days around the world. Each works in every form a day does: with a year, with no year, `next`, `last`, `this`, `the week before`, `since` and ranges.
- Named-day rules in `namedDays`: a weekday of a month, days from Western or Orthodox Easter, days from another named day, a day of the Umm al-Qura, Hebrew, Chinese or Korean calendar through `Intl`, and periods with a length (Ramadan, Hanukkah, Lent, Advent). Fixed dates work as before.
- The `country` convention, an ISO 3166-1 alpha-2 code: a name that means a different day in different countries ("Thanksgiving", "Independence Day", "Mother's Day", "National Day") reads as that country's day.
- The question reason `country`: without the setting, such a name asks, with the common countries' days as exact options.
- Questions about a name with several days ("Eid", "Passover") offer each day.
- The `calendo` command: `npx calendo "orders last month"`, with `--now`, `--zone`, `--country` and `--json`.
- `holidays` on every period and option read from a named day: its name, the calendar its date comes from, the basis (a fixed date, a rule, or a day of another calendar), `observance: "calculated"`, and `startsEvening` for a day that begins at sunset.
- The `religiousHolidays` convention: `"ask"` makes Islamic and Jewish holidays ask, with the new reason `observance` and the calculated period as the option. Reading stays the default.
- The `maxLength` option and `CalendoError`, a `RangeError` with a `code`. Text longer than `maxLength` (10,000 characters by default) throws one with the code `input-too-long`, and a text that names more dates and times than one reading can cover throws one with the code `complexity-limit`. A text is never cut short or read in part.
- An ES module build next to the CommonJS one, each with its own type declarations, for `import` and `require`.
- A JSON Schema of what `read` returns, at `calendo/schema`.
- A "Report a wrong reading" button on the demo page, which opens a GitHub issue with the text, clock, zone, version and result filled in.
- `npm run test:quick`, which skips the generated suites; `npm run check:package`, which installs the packed package in a new project and checks both module formats, the types under `node16`, `nodenext` and `bundler`, the command and that an app's own `moment-timezone` is left alone; and `npm run check:performance`, which times loading, the first read and long texts, each in its own process.

### Changed

- The public name is Calendo.js; the npm package stays `calendo`. Calendo.js is an independent project, not affiliated with other products called Calendo.
- The benchmark table in the README separates wrong dates from needless questions.
- The example in a question fits the question: its suggestion written as text that reads back to it ("from 06:00 to 12:00 on 6 December 2026" for yesterday morning), or today. Before, every question showed fixed December 2026 dates.
- "Good Friday", "Black Friday", "Ramadan", "Chinese New Year 2025" and other holidays that were asked about now read; "the week before Christmas Day" and "the day before Christmas Eve" read instead of being taken for a comparison. A holiday name inside a contact, group or other saved name ("saved under Christmas Eve Taxi") stays part of the name.
- `now`, `context.start` and `context.end` take a `Date`, milliseconds since 1970, or an ISO 8601 string with `Z` or an offset. A string without one throws a `RangeError` that says why, where it was read in the computer's own time zone before, and `now` must fall between the years 1900 and 2099. The command's `--now` follows the same rule.
- Faster: the first read in a new process takes about 0.2 s instead of several seconds, loading takes under 0.1 s, and any text up to 10,000 characters reads within 100 ms. Large patterns are compiled for the words each text contains, which finds the same matches.
- No runtime dependencies: the build carries its own copy of `moment` and of the data-free `moment-timezone`, and loads its pinned zones into that copy as they are used, so a `moment-timezone` your app loads is never changed. Node 22 or later.
- The browser bundle on the demo page no longer carries `moment-timezone`'s own zone data next to calendo's: 1,109 KB and 167 KB gzipped, down from 1,808 KB and 197 KB.
- Local times keep milliseconds when the instant has them.
- A picker suggestion across a change of the clock: an hour the clock skips starts where the clock jumps to, and a part of a day that starts or ends on a repeated hour, or lies inside a skipped one, gets no suggestion rather than a wrong one.
- A run of more than 64 blanks reads as its first and last 32 characters with one of each kind of blank between them; the words returned keep the run as typed.
- Installed from npm: `npm install calendo`.

### Fixed

- A reading no longer depends on what the same process read before: in a zone far ahead of UTC, such as Pacific/Kiritimati, a day such as "yesterday" could come out a day early after reads in other zones.

## 0.1.0 - 2026-12-09

The first release.

### Added

- `read(text, options)`: reads the dates in English text and returns exactly one of three things: a period, a question, or no date.
- Periods are exact: a start and an exclusive end in UTC, the same in local time, a precision from second to year, a readable label, the words that were read, and the rule used in plain words.
- Questions name the words in doubt, ask in plain English, offer the readings as exact periods where they exist, and suggest a period for a date picker where one makes sense. Each carries a reason from a fixed list your code can switch on.
- Every convention is a setting: week start, rolling windows, units ago, day-part hours, a weekday alone, working days, fiscal years, named days and the picker suggestions.
- Sloppy typing (typos, glued words, chat shorthand, capitals), voice dictation (spoken numbers and sound-alikes), composed forms, and time zones by name, offset and city.
- A vocabulary of 400+ time words, each read, asked about, or left alone.
- Durations, versions, counts, ids, products and names are never read as dates.
- Time zone rules pinned to tzdb 2026f.
- The reading rules in [RULES.md](RULES.md), with 8,700+ tests.
- A live demo page, with a browser bundle of the library in `docs/calendo.js`.
- An npm-ready package: `dist/` with type declarations, built on install from GitHub.
