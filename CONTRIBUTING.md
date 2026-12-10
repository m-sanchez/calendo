# Contributing to calendo

Thank you for helping calendo read better. The most useful thing you can send is a sentence it gets wrong.

## Reporting

- **A date it read wrong**: a wrong period, a question where the text was clear, or a date read out of something that is not one. Open an issue with the "A date it read wrong" template.
- **A word it does not know**: a time word or phrase that calendo asks about or misses, although it has one clear meaning. Open an issue with the "A word it does not know" template.

Every report needs the exact text, `now` and the time zone, because the same text, `now` and time zone always give the same answer. The [live demo](https://m-sanchez.github.io/calendo/) shows the call and the JSON, ready to copy, and its "Report a wrong reading" button opens the issue with them filled in.

## The method

calendo aims to return a date only when it has one reading, and to ask otherwise. Every change follows the same three steps, in this order.

1. **The rule first.** Write the rule in [RULES.md](RULES.md): the form, its examples, and the reading or the question it gets. If a sentence needs a rule that does not exist yet, the rule is the change. A fix for one sentence is not.
2. **Tests in your own wording.** Generate the tests from the rule, not from the report: build sentences from parts, so the form is tested in every position and style (typed, short forms, typos, dictated, inside a longer sentence), each with its exact period, its question reason or no date. The suites in `test/` show the pattern.
3. **Then the code.** Make the new tests pass without changing the answer of any other test.

A wrong date weighs more than a missing answer. A change that turns ten questions into right periods and one sentence into a wrong period is not ready. When a reading is in doubt, calendo asks.

## Development

You need Node 22 or later.

```bash
npm install          # installs and builds dist/
npm run typecheck    # TypeScript, strict
npm run test:quick   # every suite but the generated ones, in a few minutes
npm test             # the full suite; the generated suites take a while
npm run build        # dist/: CommonJS and ES module builds with their type declarations
npm run build:docs   # docs/calendo.js, the browser bundle the demo page runs
npm run check:package # builds, packs, installs in a new project, checks require, import, types and the command
npm run check:performance # load, first read and long texts against their budgets, and the README's Performance numbers
```

Run one suite with `npx jest test/configuration.spec.ts`, and format with `npm run format`.

The demo page is static: open `docs/index.html` in a browser, or serve the `docs/` folder. When `src/` or the README chart changes, run `npm run build:docs` and commit `docs/` with the change; `node scripts/check-docs.js` checks that the bundle reads the demo's examples like the library and that the chart is current.

## Pull requests

- One rule or one fix per pull request, with its change to RULES.md and its tests.
- `npm run typecheck` and `npm test` pass. `npm run test:quick` is the fast check while you work; CI runs the same on Node 22, 24 and 26.
- English only for now. Another language starts with rules of its own.
- No code comments by default; one short sentence where an invariant is not clear from the code.

## Releases

Publishing a GitHub release runs `.github/workflows/release.yml`. It checks that the release tag matches the version in `package.json`, runs the type check, the build, the quick tests, the docs check and the package check, and publishes to npm with `npm publish --provenance`. It uses npm trusted publishing, so no npm token is stored in the repository or its secrets.

The owner must enable trusted publishing for this repository on npmjs.com once: in the `calendo` package settings, add a trusted publisher for GitHub Actions with the repository `m-sanchez/calendo` and the workflow `release.yml`.

By contributing, you agree that your contribution is licensed under the MIT licence.
