# Changelog

All notable changes to calendo are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## 0.2.0 - 2026-12-09

### Added

- Holidays read as exact dates: 190 named days by rule, from Christmas Day and Good Friday to Thanksgiving, Eid al-Fitr, Yom Kippur, Hanukkah, Chinese New Year and national days around the world. Each works in every form a day does: with a year, with no year, `next`, `last`, `this`, `the week before`, `since` and ranges.
- Named-day rules in `namedDays`: a weekday of a month, days from Western or Orthodox Easter, days from another named day, a day of the Umm al-Qura, Hebrew, Chinese or Korean calendar through `Intl`, and periods with a length (Ramadan, Hanukkah, Lent, Advent). Fixed dates work as before.
- The `country` convention, an ISO 3166-1 alpha-2 code: a name that means a different day in different countries ("Thanksgiving", "Independence Day", "Mother's Day", "National Day") reads as that country's day.
- The question reason `country`: without the setting, such a name asks, with the common countries' days as exact options.
- Questions about a name with several days ("Eid", "Passover") offer each day.
- The `calendo` command: `npx calendo "orders last month"`, with `--now`, `--zone`, `--country` and `--json`.
- `npm run test:quick`, which skips the generated suites, and `npm run check:package`, which installs the packed package in a new project and checks `require`, `import`, the types and the command.

### Changed

- The example in a question fits the question: its suggestion written as text that reads back to it ("from 06:00 to 12:00 on 6 December 2026" for yesterday morning), or today. Before, every question showed fixed December 2026 dates.
- "Good Friday", "Black Friday", "Ramadan", "Chinese New Year 2025" and other holidays that were asked about now read; "the week before Christmas Day" and "the day before Christmas Eve" read instead of being taken for a comparison.
- Installed from npm: `npm install calendo`.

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
