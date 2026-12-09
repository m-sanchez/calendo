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
  <img src="https://img.shields.io/badge/tests-11%2C500%2B-0d9488" alt="11,500+ tests">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#using-it-with-an-ai-model">With an AI model</a> ·
  <a href="#see-it-read">See it read</a> ·
  <a href="#it-asks-instead-of-guessing">Questions</a> ·
  <a href="#every-convention-is-a-setting">Settings</a> ·
  <a href="#holidays">Holidays</a> ·
  <a href="#try-it-from-a-terminal">Terminal</a> ·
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

Every period has an exclusive `end`, comes in UTC with the local times alongside, and carries a `rule` that says in plain words how it was read.

`now` is a `Date`, milliseconds since 1970, or an ISO 8601 string with `Z` or an offset; a string without one throws a `RangeError`, since it names a different instant in each zone. Text longer than `maxLength` (10,000 characters by default) throws a `CalendoError` with the code `input-too-long`; it is never cut short. calendo has no runtime dependencies and ships CommonJS and ES module builds with their types.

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

The reasons are a fixed list your code can switch on: `numeric-order`, `bare-hour`, `next-weekday`, `vague-period`, `part-of-day`, `from-when`, `event-relative`, `several-dates`, `alternatives`, `exclusion`, `named-period`, `country`, `time-zone` and more.

The full API, every option and every result field: [API.md](API.md).

## What it reads

- **Everyday dates**: today, yesterday, this quarter, H1 2025, the week before last, since March, until Friday.
- **Composed forms**: windows at an anchor, lengths before or after a day, the first or last N units of a period, whole units counted back, ranges between any two dates or times.
- **Sloppy typing**: typos, glued words, chat shorthand (`yday`, `tmrw`, `thru`, `wk`, `mths`), ALL CAPS.
- **Voice dictation**: sound-alike numbers (`April ate`, `the forth of March`).
- **Time zones**: UTC, GMT, offsets and city names, with daylight saving handled.
- **Holidays**: 190 named days read as exact dates, from Good Friday and Thanksgiving to Eid al-Fitr, Hanukkah and Chinese New Year, each in its own calendar. See [Holidays](#holidays).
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
| `namedDays` | 190 holidays and named days, each by its rule, extendable |
| `country` | not set: a holiday name that differs by country is asked about |
| `religiousHolidays` | read: set `"ask"` to have Islamic and Jewish holidays ask |
| `suggestions` | what a date picker is pre-filled with |

Asking instead of guessing is not a setting. It is the point.

## Holidays

calendo reads holidays as exact dates, in every form it reads a day: with a year (`Good Friday 2025`), with no year (the most recent one not after today), `next`, `last` and `this`, `the week before`, `since`, ranges and the rest. Each period's `rule` says how it was read: `Eid al-Fitr: 1 Shawwal in the Umm al-Qura calendar; local moon sighting can move it by a day`.

Days of other calendars come from the calendars built into `Intl` (Umm al-Qura, Hebrew, Chinese and Korean). Jewish days begin at sunset the evening before; the period is the civil day. A holiday is its own day, not the day off that replaces it on a weekend.

Each period read from a holiday lists it in `holidays`, so your app can see where the date comes from:

```ts
read("calls on Eid al-Fitr 2026", options);
// { kind: "period", label: "20 Mar 2026", ...,
//   holidays: [ { name: "Eid al-Fitr", calendar: "islamic-umalqura", basis: "calendar", observance: "calculated" } ] }
```

`observance: "calculated"` means calendo computed the date; where the day is kept by moon sighting, it can be a day apart. Set `religiousHolidays: "ask"` and Islamic and Jewish holidays ask instead, with the reason `observance` and the calculated period as the option.

<details>
<summary>🌍 Worldwide and Christian</summary>

| Holiday | Date |
|---|---|
| New Year's Day · New Year's Eve, NYE | 1 January · 31 December |
| Epiphany, Three Kings' Day | 6 January |
| Candlemas | 2 February |
| Valentine's Day | 14 February |
| Leap day | 29 February |
| International Women's Day | 8 March |
| St Joseph's Day | 19 March |
| April Fools' Day | 1 April |
| Earth Day | 22 April |
| May Day, International Workers' Day | 1 May |
| VE Day | 8 May |
| Assumption Day | 15 August |
| Halloween | 31 October |
| All Saints' Day · All Souls' Day | 1 November · 2 November |
| Armistice Day | 11 November |
| St Nicholas Day | 6 December |
| Immaculate Conception | 8 December |
| Christmas Eve · Christmas Day · Boxing Day, St Stephen's Day | 24 · 25 · 26 December |
| Shrove Tuesday, Pancake Day, Mardi Gras · Ash Wednesday | 47 · 46 days before Western Easter |
| Palm Sunday · Maundy Thursday · Good Friday · Holy Saturday | 7 · 3 · 2 · 1 days before Western Easter |
| Easter Sunday · Easter Monday | Western Easter by the Gregorian computus · the day after |
| Ascension Day · Pentecost, Whit Sunday · Whit Monday | 39 · 49 · 50 days after Western Easter |
| Trinity Sunday · Corpus Christi Day | 56 · 60 days after Western Easter |
| Lent · Holy Week | Ash Wednesday to Holy Saturday · Palm Sunday to Holy Saturday |
| Advent Sunday · Advent | the fourth Sunday before Christmas Day · from then to Christmas Eve |
| Orthodox Easter, Greek Easter · Orthodox Good Friday · Orthodox Easter Monday | Easter by the Julian computus, as a Gregorian date |

</details>

<details>
<summary>🇺🇸 United States · 🇨🇦 Canada</summary>

| | Holiday | Date |
|---|---|---|
| 🇺🇸 | Martin Luther King Jr. Day, MLK Day | third Monday of January |
| 🇺🇸 | Groundhog Day | 2 February |
| 🇺🇸 | Presidents' Day | third Monday of February, since 1971 |
| 🇺🇸 | Cinco de Mayo | 5 May |
| 🇺🇸 | US Memorial Day | last Monday of May, since 1971 |
| 🇺🇸 | US Flag Day | 14 June |
| 🇺🇸 | Juneteenth | 19 June |
| 🇺🇸 | US Independence Day, Fourth of July | 4 July |
| 🇺🇸 🇨🇦 | US Labor Day, Canadian Labour Day | first Monday of September |
| 🇺🇸 | US Constitution Day | 17 September |
| 🇺🇸 | Columbus Day · Indigenous Peoples' Day | second Monday of October; Columbus Day since 1971 |
| 🇺🇸 | Veterans Day | 11 November; asked for 1971 to 1977, when it moved |
| 🇺🇸 | US Thanksgiving | fourth Thursday of November, since 1942 |
| 🇺🇸 | Black Friday · Small Business Saturday · Cyber Monday · Giving Tuesday | 1 · 2 · 4 · 5 days after US Thanksgiving |
| 🇨🇦 | National Indigenous Peoples Day | 21 June |
| 🇨🇦 | Canada Day | 1 July |
| 🇨🇦 | Victoria Day | the Monday before 25 May, since 1952 |
| 🇨🇦 | Civic Holiday | first Monday of August |
| 🇨🇦 | Canadian Thanksgiving | second Monday of October, since 1957 |

</details>

<details>
<summary>🇬🇧 United Kingdom · 🇮🇪 Ireland · 🇦🇺 Australia · 🇳🇿 New Zealand</summary>

| | Holiday | Date |
|---|---|---|
| 🇬🇧 | Burns Night | 25 January |
| 🇬🇧 | St David's Day · St George's Day · St Andrew's Day | 1 March · 23 April · 30 November |
| 🇮🇪 | St Patrick's Day | 17 March |
| 🇬🇧 🇮🇪 | Mothering Sunday | the fourth Sunday of Lent |
| 🇬🇧 | Early May bank holiday | first Monday of May, since 1978; asked in 1995 and 2020, when it moved |
| 🇬🇧 | Spring bank holiday | last Monday of May, since 1971; asked in 1977, 2002, 2012 and 2022 |
| 🇬🇧 | Summer bank holiday in England and Wales | last Monday of August, since 1971 |
| 🇬🇧 🇮🇪 | Summer bank holiday in Scotland · August bank holiday in Ireland | first Monday of August |
| 🇮🇪 | June bank holiday · October bank holiday | first Monday of June · last Monday of October, since 1977 |
| 🇬🇧 | Bonfire Night, Guy Fawkes Night | 5 November |
| 🇬🇧 | Remembrance Sunday | second Sunday of November, since 1956 |
| 🇬🇧 | Hogmanay | 31 December |
| 🇦🇺 | Australia Day · ANZAC Day | 26 January · 25 April |
| 🇳🇿 | Waitangi Day · New Zealand's Labour Day | 6 February · fourth Monday of October |

</details>

<details>
<summary>🇦🇪 🇸🇦 🇶🇦 🇰🇼 🇧🇭 Gulf, and Islamic holidays</summary>

| | Holiday | Date |
|---|---|---|
| 🇦🇪 | UAE National Day, Eid Al Etihad | 2 December |
| 🇦🇪 | UAE Commemoration Day · UAE Flag Day | 30 November · 3 November |
| 🇸🇦 | Saudi National Day · Saudi Founding Day · Saudi Flag Day | 23 September · 22 February · 11 March |
| 🇶🇦 | Qatar National Day | 18 December |
| 🇰🇼 | Kuwait National Day · Kuwait Liberation Day | 25 February · 26 February |
| 🇧🇭 | Bahrain National Day | 16 December |
| 🇪🇬 | Egypt's National Day | 23 July |
| 🌍 | Ramadan | the month of Ramadan |
| 🌍 | Eid al-Fitr | 1 Shawwal |
| 🌍 | Arafat Day · Eid al-Adha | 9 · 10 Dhu al-Hijjah |
| 🌍 | Islamic New Year · Ashura | 1 · 10 Muharram |
| 🌍 | Isra and Mi'raj | 27 Rajab |
| 🌍 | Mawlid | 12 Rabi' al-Awwal in most countries, 17 in Iran: read with `country`, asked without |

Islamic days follow the Umm al-Qura calendar; local moon sighting can move them by a day, and the rule says so.

</details>

<details>
<summary>🌍 Jewish holidays</summary>

| Holiday | Date in the Hebrew calendar |
|---|---|
| Rosh Hashanah | 1 and 2 Tishrei |
| Yom Kippur | 10 Tishrei |
| Sukkot | 15 to 21 Tishrei |
| Hanukkah | eight days from 25 Kislev |
| Purim | 14 Adar, Adar II in a leap year |
| Passover | 15 to 21 Nisan in Israel, to 22 Nisan elsewhere: read with `country` IL, asked between the two otherwise |
| Shavuot | 6 Sivan in Israel, 6 and 7 Sivan elsewhere: read with `country` IL, asked between the two otherwise |
| Tisha B'Av | 9 Av, or 10 Av when 9 Av is a Saturday |

Each begins at sunset the evening before; the period is the civil day or days.

</details>

<details>
<summary>🇨🇳 Chinese · 🇰🇷 Korean</summary>

| | Holiday | Date |
|---|---|---|
| 🇨🇳 | Chinese New Year, Spring Festival · Chinese New Year's Eve | first day of the first month · the day before |
| 🇨🇳 | Lantern Festival | 15th day of the first month |
| 🇨🇳 | Dragon Boat Festival | 5th day of the fifth month |
| 🇨🇳 | Mid-Autumn Festival | 15th day of the eighth month |
| 🇰🇷 | Seollal · Chuseok | the same days in the Korean calendar |
| 🌏 | Lunar New Year | Chinese New Year; Seollal with `country` KR; asked with VN |

The day a month starts is checked against the new moon and its solar term. When the new moon falls within minutes of midnight in Beijing or Seoul, calendars disagree, so the day is asked about (Chinese New Year 2027 and 2030).

</details>

<details>
<summary>🗺️ National days</summary>

| | Holiday | Date |
|---|---|---|
| 🇫🇷 | Bastille Day | 14 July |
| 🇩🇪 | German Unity Day | 3 October, since 1990 |
| 🇮🇹 | Italy's Republic Day · Italy's Liberation Day | 2 June, since 2001 · 25 April |
| 🇪🇸 | Spain's National Day | 12 October |
| 🇵🇹 | Portugal Day · Portugal's Freedom Day | 10 June · 25 April |
| 🇳🇱 | King's Day · Dutch Liberation Day | 27 April, or 26 April when that is a Sunday, since 2014 · 5 May |
| 🇧🇪 | Belgian National Day | 21 July |
| 🇨🇭 | Swiss National Day | 1 August |
| 🇳🇴 | Norway's Constitution Day | 17 May |
| 🇸🇪 | Sweden's National Day | 6 June |
| 🇩🇰 | Denmark's Constitution Day | 5 June |
| 🇵🇱 | Polish Independence Day · Poland's Constitution Day | 11 November · 3 May |
| 🇬🇷 | Greek Independence Day | 25 March |
| 🇺🇦 | Ukrainian Independence Day | 24 August |
| 🇷🇺 | Russia's Victory Day · Russia's Unity Day | 9 May · 4 November |
| 🇹🇷 | Turkish Republic Day | 29 October |
| 🇲🇽 | Mexico's Independence Day | 16 September |
| 🇧🇷 | Brazil's Independence Day | 7 September |
| 🇦🇷 | Argentina's Independence Day | 9 July |
| 🇨🇱 | Chile's Independence Day | 18 September |
| 🇨🇴 | Colombia's Independence Day | 20 July |
| 🇵🇪 | Peru's Independence Day | 28 July |
| 🇮🇳 | India's Republic Day · India's Independence Day · Gandhi Jayanti | 26 January · 15 August · 2 October |
| 🇵🇰 | Pakistan Day · Pakistan's Independence Day | 23 March · 14 August |
| 🇧🇩 | Bangladesh's Independence Day · Bangladesh's Victory Day | 26 March · 16 December |
| 🇵🇭 | Philippine Independence Day | 12 June, since 1962 |
| 🇨🇳 | China's National Day | 1 October |
| 🇯🇵 | Japan's National Foundation Day · Japan's Constitution Day | 11 February · 3 May |
| 🇰🇷 | Korea's National Foundation Day · Korea's Liberation Day · Korea's Memorial Day | 3 October · 15 August · 6 June |
| 🇸🇬 | Singapore's National Day | 9 August |
| 🇲🇾 | Merdeka Day · Malaysia Day | 31 August · 16 September |
| 🇮🇩 | Indonesia's Independence Day | 17 August |
| 🇻🇳 | Vietnam's National Day | 2 September |
| 🇳🇬 | Nigeria's Independence Day | 1 October |
| 🇰🇪 | Jamhuri Day | 12 December |
| 🇿🇦 | South Africa's Freedom Day | 27 April |

</details>

<details>
<summary>💐 Mother's Day and Father's Day</summary>

| Mother's Day | Where |
|---|---|
| second Sunday of May | 🇺🇸 🇨🇦 🇦🇺 🇳🇿 🇮🇳 🇯🇵 🇨🇳 🇧🇷 🇮🇹 🇳🇱 🇹🇷 🇬🇷 and more |
| Mothering Sunday, the fourth Sunday of Lent | 🇬🇧 🇮🇪 |
| 21 March | Arab countries |
| 10 May | 🇲🇽 🇬🇹 🇸🇻 |
| first Sunday of May | 🇪🇸 🇵🇹 |
| 26 May · 12 August · 22 December | 🇵🇱 · 🇹🇭 · 🇮🇩 |
| third Sunday of October · last Sunday of November | 🇦🇷 · 🇷🇺 |

| Father's Day | Where |
|---|---|
| third Sunday of June | 🇺🇸 🇨🇦 🇬🇧 🇮🇪 🇮🇳 🇫🇷 🇲🇽 🇦🇷 🇯🇵 and more |
| first Sunday of September | 🇦🇺 🇳🇿 |
| 19 March, St Joseph's Day | 🇪🇸 🇮🇹 🇵🇹 |
| Ascension Day · second Sunday of August · 8 August | 🇩🇪 · 🇧🇷 · 🇹🇼 |

</details>

### Names that differ by country

Some names mean a different day in different countries. Set `country` (ISO 3166-1 alpha-2) and they read as that country's day; without it, or in a country without that day, calendo asks with the common countries' days as exact options, the most used first, at most six. A name that names its country reads either way: `US Thanksgiving`, `Canadian Thanksgiving`, `UAE National Day`, `India's Independence Day`.

```ts
read("sales since Thanksgiving", { now, timeZone, conventions: { country: "CA" } });
// the second Monday of October

read("sales since Thanksgiving", { now, timeZone });
// { kind: "question", reason: "country", options: [
//   { label: "since US Thanksgiving, 26 Nov 2026 to 7 Dec 2026", ... },
//   { label: "since Canadian Thanksgiving, 12 Oct 2026 to 7 Dec 2026", ... } ] }
```

The names: Thanksgiving, Independence Day, National Day, Republic Day, Labour Day and Labor Day, Memorial Day, Mother's Day, Father's Day, Flag Day, Constitution Day, Liberation Day, Victory Day, Freedom Day, Unity Day, National Foundation Day, Founding Day, Commemoration Day, Mawlid, Passover, Shavuot, the August bank holiday, Lunar New Year and the Mid-Autumn Festival.

### Names that ask instead

- **Christmas, Easter, New Year**: the day, the season or the weekend. "Christmas Day", "Easter Sunday" and "New Year's Day" read.
- **Eid, the summer bank holiday**: two days (Eid al-Fitr or Eid al-Adha; England and Wales or Scotland), both offered.
- **Diwali, Holi, Navratri, Dussehra, Vesak, Qingming, Tet, Nowruz**: their calendars are not built into `Intl`, so the day cannot be computed.
- **Carnival, Twelfth Night, Whitsun**: more than one meaning.
- **A day that cannot be told for certain**: a runtime without the calendar (a small-ICU build), a new moon at midnight, a year before a rule held ("Memorial Day 1965"), a year a bank holiday moved.

Your own days go in `namedDays`, with the same rules: a fixed date, a weekday of a month, days from Easter or from another named day, a day of another calendar, a length. See [API.md](API.md#named-days).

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

## How it compares

**A fresh, independent check.** 1,500 new sentences, written by another AI model in a clean chat that knew nothing about calendo, read once by 0.2.0 with no changes afterwards: **80.7% right, 1.4% wrong date, 16.9% needless question, 1.1% silent.** The sentences, the answer key, the prompt, the script and a list of the 21 wrong dates are in [benchmarks/fresh-2026-12](benchmarks/fresh-2026-12/).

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

- Every rule is written down first, in RULES.md, then turned into generated tests: **10,300+** of them, each sentence built from parts so a form works in every position, not only in one example.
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
No. It is a plain TypeScript library with no runtime dependencies. It carries its own copy of `moment` and `moment-timezone` with pinned zone data, and never changes a copy your app loads.

## Roadmap

- More languages
- Move from `moment-timezone` to the Temporal API

## Contributing

Issues are welcome, especially "it read this wrong" and "it does not know this word". The method that keeps it honest: the rule first, then tests in your own wording, never a fix for one sentence.

## Licence

MIT © 2026 Miguel Sanchez

Calendo.js is an independent open-source library. It is not affiliated with other products or companies called Calendo.
