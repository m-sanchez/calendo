# Changelog

All notable changes to calendo are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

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
