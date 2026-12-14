import type { Civil } from "./civil";
import {
  addDays,
  calendarDays,
  nthWeekday,
  orthodoxEaster,
  stampOf,
  weekdayOf,
  westernEaster,
  type HebrewMonth
} from "./calendars";
import {
  WEEKDAY_NAMES,
  conventions,
  isSharedName,
  nameKey,
  type DatedNamedDay,
  type Holiday,
  type NamedDay,
  type SharedName
} from "./conventions";
import { NUMBER_WORD, ORDINAL_WORDS, numberOf } from "./lexicon";
import {
  replaceSpans,
  rewrite,
  type Correction,
  type Rewritten
} from "./normalise";
import { regExp } from "./pattern";

type DayEntry = DatedNamedDay;

interface Day {
  readonly kind: "day";
  readonly entry: DayEntry;
  readonly display: string;
  /** A fixed date and nothing more: written without a year, so the reader infers it. */
  readonly plain: boolean;
}

interface Shared {
  readonly kind: "shared";
  readonly entry: SharedName;
}

interface Compiled {
  readonly mention: RegExp;
  readonly leading: RegExp;
  readonly targets: ReadonlyMap<string, Day | Shared>;
  readonly days: ReadonlyMap<string, Day>;
  readonly spelled: ReadonlyMap<string, string>;
  readonly longest: RegExp;
  readonly list: readonly NamedDay[];
  readonly alternation: string;
}

/** Country names load ICU data, so these wait for a text that needs them. */
interface WithCountries {
  readonly mention: RegExp;
  /** A name, or a name without its last word Day, then holiday. */
  readonly holiday: RegExp;
  readonly shortNames: ReadonlySet<string>;
  readonly places: ReadonlyMap<string, string>;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];
const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  "Jumada al-Ula",
  "Jumada al-Akhirah",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhu al-Qa'dah",
  "Dhu al-Hijjah"
];
const HEBREW_TITLES: Readonly<Record<HebrewMonth, string>> = {
  tishrei: "Tishrei",
  heshvan: "Heshvan",
  kislev: "Kislev",
  tevet: "Tevet",
  shevat: "Shevat",
  "adar i": "Adar I",
  adar: "Adar, Adar II in a leap year",
  nisan: "Nisan",
  iyar: "Iyar",
  sivan: "Sivan",
  tammuz: "Tammuz",
  av: "Av",
  elul: "Elul"
};
const COUNT_WORDS = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten"
];
const NTH_WORDS = ["", "first", "second", "third", "fourth", "fifth"];
const DAY_MS = 86_400_000;

/** Names that are also ordinary words or given names: read only beside a time word. */
const GUARDED = new Set(["lent", "advent", "ramadan", "ramadhan", "ramzan"]);
const TIME_BEFORE =
  /\b(?:during|in|for|through|throughout|over|before|after|since|until|till|from|to|between|and|by|of|at|on|around|across|ahead\s+of|prior\s+to)\s+(?:the\s+)?$/i;
const NOT_THE_DAY = /^\s+(?:of|him|her|them|me|us|you|it|out|money)\b/i;

/** A day named in another calendar falls on another date: "Chinese New Year's Day". */
const OTHER_CALENDAR =
  "(?<!\\b(?:chinese|lunar|vietnamese|korean|tibetan|mongolian|islamic|hijri|muslim|jewish|hebrew|persian|iranian|ethiopian|orthodox|julian|coptic|armenian|thai|hindu|sikh|tamil|bengali|nepali|sinhalese|khmer|lao|balinese)\\s+)";

function wordPattern(word: string): string {
  let pattern = "";
  for (const mark of word) {
    if (mark === "'" || mark === "’") pattern += "['’]?";
    else if (mark === ".") pattern += "\\.?";
    else pattern += mark.replace(/[*+?^${}()|[\]\\]/g, "\\$&");
  }
  if (/[^'’]s$/i.test(word) && word.length > 3)
    pattern = `${pattern.slice(0, -1)}['’]?s`;
  return /['’]$/.test(word) ? pattern : `${pattern}['’]?`;
}

const namePattern = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .split(/[\s-]+/)
    .map(wordPattern)
    .join("[\\s-]+");

const isPlain = (entry: DayEntry): boolean =>
  Object.keys(entry).every((key) =>
    ["names", "month", "day", "description"].includes(key)
  );

const SUB =
  "(?:the\\s+)?(?:(?<edge>first|last|final)|(?<nth>\\d{1,2})(?:st|nd|rd|th)|(?<nthWord>second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth))\\s+day\\s+of\\s+";
const PRE =
  "(?:(?<pre>this\\s+coming|coming|next|last|past|previous|this)\\s+|(?<yearPre>last|this|next)\\s+year['’]s\\s+)";
const POST = `,?\\s+(?:(?:of|in)\\s+)?(?:(?<year>(?:19|20)\\d{2})(?!\\d|:\\d)|['’](?<short>\\d{2})(?!\\d)|(?<relative>last|this|next)\\s+year\\b|(?<ago>\\d{1,2}|${NUMBER_WORD})\\s+years?\\s+ago\\b|(?<beforeLast>the\\s+year\\s+before\\s+last)\\b)`;

const compiledFor = new WeakMap<readonly NamedDay[], Compiled>();

const mentionRegExp = (alternation: string, country = ""): RegExp =>
  regExp(
    `(?<![\\p{L}\\p{N}'’-])(?<sub>${SUB})?${PRE}?${OTHER_CALENDAR}(?<name>${alternation})(?![\\p{L}\\p{N}]|['’]s\\b|(?:[\\s,-]+\\p{L}+){0,2}[\\s,]*1[3-6]\\d{2}(?!\\d))${country}(?<post>${POST})?`,
    "giu"
  );

function compiled(): Compiled {
  const list = conventions().namedDays;
  const known = compiledFor.get(list);
  if (known) return known;
  const targets = new Map<string, Day | Shared>();
  const days = new Map<string, Day>();
  const spelled = new Map<string, string>();
  for (const entry of list) {
    const target: Day | Shared = isSharedName(entry)
      ? { kind: "shared", entry }
      : {
          kind: "day",
          entry,
          display: entry.names[0].trim(),
          plain: isPlain(entry)
        };
    for (const name of entry.names) {
      const key = nameKey(name);
      targets.set(key, target);
      spelled.set(key, name.trim());
      if (target.kind === "day") days.set(key, target);
    }
  }
  const names = [...new Set(list.flatMap((entry) => entry.names))]
    .sort((a, b) => b.length - a.length)
    .map(namePattern);
  const alternation = names.length ? names.join("|") : "(?!)";
  const made: Compiled = {
    mention: mentionRegExp(alternation),
    leading: regExp(
      `^\\s*(?:(?:the|this|next|last|coming)\\s+)?(?:${alternation})(?![\\p{L}\\p{N}])`,
      "iu"
    ),
    targets,
    days,
    spelled,
    longest: regExp(`^(?:${alternation})(?![\\p{L}\\p{N}])`, "iu"),
    list,
    alternation
  };
  compiledFor.set(list, made);
  return made;
}

const withCountriesFor = new WeakMap<Compiled, WithCountries>();

function withCountries(): WithCountries {
  const base = compiled();
  const known = withCountriesFor.get(base);
  if (known) return known;
  const { list, targets, alternation } = base;
  const shortNames = new Set<string>();
  const countries = countryCodes();
  const places = new Map(
    [...countries].map(([name, code]) => [nameKey(name), code] as const)
  );
  const countryAlternation = [...countries.keys()]
    .sort((a, b) => b.length - a.length)
    .map(namePattern)
    .join("|");
  for (const name of list.flatMap((entry) => entry.names)) {
    const said = /^(.+?)[\s-]+day$/i.exec(name.trim())?.[1];
    const key = said ? nameKey(said) : "";
    if (!key || targets.has(key) || places.has(key) || DATE_WORDS.has(key))
      continue;
    const owners = new Set(
      [...targets]
        .filter(([other]) => other.startsWith(`${key} `))
        .map(([, target]) => target)
    );
    if (said && owners.size === 1) shortNames.add(said);
  }
  const shortAlternation =
    [...shortNames]
      .sort((a, b) => b.length - a.length)
      .map(namePattern)
      .join("|") || "(?!)";
  const made: WithCountries = {
    mention: mentionRegExp(
      alternation,
      `(?<country>,?\\s+in\\s+(?:the\\s+)?(?<place>${countryAlternation})(?![\\p{L}\\p{N}]))?`
    ),
    holiday: regExp(
      `(?<![\\p{L}\\p{N}'’-])(?:(?<name>${alternation})|(?<short>${shortAlternation}))(?:\\s+(?:public|bank|federal|national|official))?\\s+holiday(?![\\p{L}\\p{N}'’-])`,
      "giu"
    ),
    shortNames: new Set([...shortNames].map(nameKey)),
    places
  };
  withCountriesFor.set(base, made);
  return made;
}

/** Without a name and the word "in", no country can follow a name. */
function mentionPatternFor(text: string): RegExp {
  const { mention } = compiled();
  return /\sin\s/i.test(text) && text.search(mention) >= 0
    ? withCountries().mention
    : mention;
}

const DATE_WORDS = new Set([
  ...MONTHS.map((month) => month.toLowerCase()),
  ...WEEKDAY_NAMES
]);

let countries: ReadonlyMap<string, string> | undefined;

/** Country names in English and their ISO codes. */
function countryCodes(): ReadonlyMap<string, string> {
  if (countries) return countries;
  const found = new Map([
    ["US", "US"],
    ["USA", "US"],
    ["America", "US"],
    ["UK", "GB"],
    ["Britain", "GB"],
    ["Great Britain", "GB"],
    ["England", "GB"],
    ["Scotland", "GB"],
    ["Wales", "GB"],
    ["Northern Ireland", "GB"],
    ["UAE", "AE"],
    ["KSA", "SA"]
  ]);
  if (typeof Intl.DisplayNames === "function") {
    const regions = new Intl.DisplayNames(["en"], {
      type: "region",
      fallback: "none"
    });
    for (let first = 65; first <= 90; first++)
      for (let second = 65; second <= 90; second++) {
        const code = String.fromCharCode(first, second);
        const name = regions.of(code);
        if (!name || !/^[\p{L} .'’&-]+$/u.test(name) || found.has(name))
          continue;
        // An old code such as DD for Germany has the current name.
        if (
          typeof Intl.Locale !== "function" ||
          new Intl.Locale(`und-${code}`).region === code
        )
          found.set(name, code);
      }
  }
  return (countries = found);
}

/** "The Bastille Day holiday" and "the Assumption holiday" name the day itself. */
function holidayWords(source: Rewritten): Rewritten {
  if (!/holiday/i.test(source.text)) return source;
  const { longest } = compiled();
  const { holiday, shortNames } = withCountries();
  return rewrite(source, holiday, (match) => {
    const { name, short } = match.groups ?? {};
    const whole = longest.exec(source.text.slice(match.index))?.[0] ?? "";
    if (whole.length >= match[0].length) return undefined;
    if (name) return name;
    return short &&
      shortNames.has(nameKey(short)) &&
      /^\p{Lu}/u.test(short) &&
      /\bthe\s+$/i.test(source.text.slice(0, match.index))
      ? `${short} Day`
      : undefined;
  });
}

/** Whether a named day starts the text: "Thanksgiving" after "the week before". */
export const startsWithNamedDay = (text: string): boolean =>
  compiled().leading.test(text);

/** Where named days are mentioned, so other rules leave their words alone. */
export const namedDayRanges = (text: string): (readonly [number, number])[] =>
  [...text.matchAll(mentionPatternFor(text))].map(
    (match) => [match.index, match.index + match[0].length] as const
  );

interface Occurrence {
  readonly start: Civil;
  readonly days: number;
  /** The day may be one off, so it is asked about. */
  readonly unsure?: true;
}

type Found = readonly Occurrence[] | "unsupported" | "unsure";

const dayCalled = (name: string): Day | undefined =>
  compiled().days.get(nameKey(name));

function baseDates(entry: DayEntry, year: number): Found {
  if ("calendar" in entry) {
    const found = calendarDays(entry.calendar, entry.month, entry.day, year);
    if (typeof found === "string") return found;
    return found.map(({ start, monthDays, unsure }) => ({
      start,
      days: entry.length === "month" ? monthDays : 1,
      ...(unsure ? { unsure } : {})
    }));
  }
  if ("easter" in entry)
    return [
      {
        start:
          entry.easter === "western"
            ? westernEaster(year)
            : orthodoxEaster(year),
        days: 1
      }
    ];
  if ("weekday" in entry) {
    const found = nthWeekday(
      year,
      entry.month,
      WEEKDAY_NAMES.indexOf(entry.weekday),
      entry.nth,
      entry.day
    );
    return found ? [{ start: found, days: 1 }] : [];
  }
  if ("after" in entry) {
    const from = dayCalled(entry.after);
    return from ? occurrences(from, year) : "unsure";
  }
  const civil = { year, month: entry.month, day: entry.day };
  return new Date(stampOf(civil)).getUTCDate() === entry.day
    ? [{ start: civil, days: 1 }]
    : [];
}

const occurrenceCache = new WeakMap<
  readonly NamedDay[],
  Map<DayEntry, Map<number, Found>>
>();
let depth = 0;

/** Where a named day falls in a Gregorian year: none, one, or two for a lunar day. */
function occurrences(day: Day, year: number): Found {
  const list = conventions().namedDays;
  let entries = occurrenceCache.get(list);
  if (!entries) {
    entries = new Map();
    occurrenceCache.set(list, entries);
  }
  let cache = entries.get(day.entry);
  if (!cache) {
    cache = new Map();
    entries.set(day.entry, cache);
  }
  const known = cache.get(year);
  if (known) return known;
  if (depth > 8) return "unsure";
  depth++;
  try {
    const found = computeOccurrences(day.entry, year);
    cache.set(year, found);
    return found;
  } finally {
    depth--;
  }
}

function computeOccurrences(entry: DayEntry, year: number): Found {
  if (
    year < 1900 ||
    year > 2099 ||
    (entry.since !== undefined && year < entry.since) ||
    entry.except?.includes(year)
  )
    return "unsure";
  const base = baseDates(entry, year);
  if (typeof base === "string") return base;
  const result: Occurrence[] = [];
  for (const occurrence of base) {
    let start = addDays(occurrence.start, entry.offset ?? 0);
    if (
      entry.shift &&
      weekdayOf(start) === WEEKDAY_NAMES.indexOf(entry.shift.on)
    )
      start = addDays(start, entry.shift.days);
    let days =
      typeof entry.length === "number" ? entry.length : occurrence.days;
    if (entry.through !== undefined) {
      const until = dayCalled(entry.through);
      const ends = until ? occurrences(until, year) : "unsure";
      if (typeof ends === "string" || ends.length !== 1) return "unsure";
      const last = addDays(ends[0].start, ends[0].days - 1);
      days = Math.round((stampOf(last) - stampOf(start)) / DAY_MS) + 1;
      if (days < 1) return "unsure";
    }
    result.push({
      start,
      days,
      ...(occurrence.unsure ? { unsure: true } : {})
    });
  }
  return result;
}

const endOf = (occurrence: Occurrence): Civil =>
  addDays(occurrence.start, occurrence.days - 1);

const dateText = (civil: Civil): string =>
  `${civil.day} ${MONTHS[civil.month - 1]} ${civil.year}`;

const countWord = (count: number): string => COUNT_WORDS[count] ?? `${count}`;

const ordinalWord = (count: number): string =>
  Object.keys(ORDINAL_WORDS).find((word) => ORDINAL_WORDS[word] === count) ??
  `${count}th`;

const titled = (word: string): string =>
  `${word[0].toUpperCase()}${word.slice(1)}`;

function ruleText(entry: DayEntry): string {
  if ("calendar" in entry) {
    if (entry.calendar === "hebrew")
      return `${entry.day} ${HEBREW_TITLES[entry.month as HebrewMonth]} in the Hebrew calendar`;
    if (entry.calendar === "islamic-umalqura")
      return `${entry.day} ${HIJRI_MONTHS[Number(entry.month) - 1]} in the Umm al-Qura calendar`;
    return `the ${ordinalWord(entry.day)} day of the ${ordinalWord(Number(entry.month))} month in the ${entry.calendar === "chinese" ? "Chinese" : "Korean"} calendar`;
  }
  if ("easter" in entry)
    return entry.easter === "western"
      ? "Western Easter Sunday"
      : "Orthodox Easter Sunday, by the Julian calendar";
  if ("after" in entry)
    return compiled().spelled.get(nameKey(entry.after)) ?? entry.after;
  if ("weekday" in entry) {
    const weekday = titled(entry.weekday);
    const month = MONTHS[entry.month - 1];
    if (entry.day === undefined)
      return entry.nth > 0
        ? `the ${NTH_WORDS[entry.nth]} ${weekday} of ${month}`
        : entry.nth === -1
          ? `the last ${weekday} of ${month}`
          : `the ${NTH_WORDS[-entry.nth]} to last ${weekday} of ${month}`;
    return entry.nth > 0
      ? `the ${NTH_WORDS[entry.nth]} ${weekday} on or after ${entry.day} ${month}`
      : entry.nth === -1
        ? `the ${weekday} before ${entry.day} ${month}`
        : `the ${NTH_WORDS[-entry.nth]} ${weekday} before ${entry.day} ${month}`;
  }
  return `${entry.day} ${MONTHS[entry.month - 1]}`;
}

function calendarOf(entry: DayEntry, steps = 0): Holiday["calendar"] {
  if ("calendar" in entry) return entry.calendar;
  if ("easter" in entry)
    return entry.easter === "western" ? "gregorian" : "julian";
  const from =
    "after" in entry && steps < 8 ? dayCalled(entry.after) : undefined;
  return from ? calendarOf(from.entry, steps + 1) : "gregorian";
}

/** Where a named day's date comes from, for the reading. */
function holidayOf(day: Day): Holiday {
  const entry = day.entry;
  const calendar = calendarOf(entry);
  const fixed =
    "month" in entry &&
    !("weekday" in entry) &&
    !("calendar" in entry) &&
    !entry.offset &&
    !entry.shift;
  return {
    name: day.display,
    calendar,
    basis:
      calendar !== "gregorian" && calendar !== "julian"
        ? "calendar"
        : fixed
          ? "fixed"
          : "rule",
    observance: "calculated",
    ...(calendar === "hebrew" ? { startsEvening: true as const } : {})
  };
}

/** Islamic and Jewish holidays, asked about when the convention says so. */
const religious = (day: Day): boolean =>
  conventions().religiousHolidays === "ask" &&
  ["islamic-umalqura", "hebrew"].includes(calendarOf(day.entry));

/** How a named day is read, in plain words, for the period's rule. */
function describe(entry: DayEntry): string {
  const caveat =
    "calendar" in entry && entry.calendar === "islamic-umalqura"
      ? "; local moon sighting can move it by a day"
      : "calendar" in entry && entry.calendar === "hebrew"
        ? "; it begins at sunset the evening before"
        : "";
  if (entry.description) return `${entry.description}${caveat}`;
  let text = ruleText(entry);
  const offset = entry.offset ?? 0;
  if (Math.abs(offset) === 1)
    text = `the day ${offset > 0 ? "after" : "before"} ${text}`;
  else if (offset !== 0)
    text = `${countWord(Math.abs(offset))} days ${offset > 0 ? "after" : "before"} ${text}`;
  if (entry.shift) {
    const moved = entry.shift.days;
    const where =
      Math.abs(moved) === 1
        ? `the day ${moved > 0 ? "after" : "before"}`
        : `${countWord(Math.abs(moved))} days ${moved > 0 ? "after" : "before"}`;
    text += `, or ${where} when that is a ${titled(entry.shift.on)}`;
  }
  if (entry.through !== undefined)
    text = `from ${text} to ${compiled().spelled.get(nameKey(entry.through)) ?? entry.through}`;
  else if (entry.length === "month") text = `the month that starts on ${text}`;
  else if (typeof entry.length === "number" && entry.length > 1)
    text = `${countWord(entry.length)} days from ${text}`;
  return `${text}${caveat}`;
}

type YearSpec =
  | { readonly kind: "year"; readonly year: number }
  | { readonly kind: "next" | "last" | "this" }
  | { readonly kind: "plain"; readonly notAfter: Civil; readonly end: boolean };

type Picked =
  | { readonly occurrence: Occurrence; readonly note: string }
  | { readonly ask: true }
  | { readonly choose: readonly Occurrence[] };

const ASK: Picked = { ask: true };

function inYear(day: Day, year: number, note: string): Picked {
  const found = occurrences(day, year);
  if (typeof found === "string" || !found.length) return ASK;
  if (found.some((occurrence) => occurrence.unsure)) return ASK;
  return found.length === 1
    ? { occurrence: found[0], note }
    : { choose: found };
}

/**
 * The occurrence a year rule picks. Years are searched from the point
 * outwards; an unsure day near the point, or chosen, is asked about.
 */
function pick(day: Day, spec: YearSpec, today: Civil): Picked {
  if (spec.kind === "year") return inYear(day, spec.year, "");
  if (spec.kind === "this") return inYear(day, today.year, "the one this year");
  const point = spec.kind === "plain" ? spec.notAfter : today;
  const forward = spec.kind === "next";
  const fits = (occurrence: Occurrence): boolean =>
    forward
      ? stampOf(occurrence.start) > stampOf(point)
      : spec.kind === "last"
        ? stampOf(endOf(occurrence)) < stampOf(point)
        : stampOf(occurrence.start) <= stampOf(point);
  for (let step = 0; step < 3; step++) {
    const year = point.year + (forward ? step : -step);
    const found = occurrences(day, year);
    if (typeof found === "string") return ASK;
    const near = found.some(
      (occurrence) =>
        occurrence.unsure &&
        Math.abs(stampOf(occurrence.start) - stampOf(point)) <= DAY_MS
    );
    if (near) return ASK;
    const fitting = found.filter(fits);
    const chosen = forward ? fitting[0] : fitting[fitting.length - 1];
    if (!chosen) continue;
    if (chosen.unsure) return ASK;
    const note = forward
      ? "the next one after today"
      : spec.kind === "last"
        ? "the most recent one that is over"
        : spec.kind === "plain" && spec.end
          ? "the most recent one not after the end of the range"
          : "no year was given, so the most recent one is used";
    return { occurrence: chosen, note };
  }
  return ASK;
}

export interface NamedDayOption {
  readonly label: string;
}

/** A named day that is asked about, by its place in the typed text. */
export interface NamedDayIssue {
  readonly from: number;
  readonly to: number;
  /** Where its name starts, for a reading forced on it, and ends. */
  readonly at: number;
  readonly atEnd: number;
  readonly reason: "named-period" | "country" | "observance";
  readonly options: readonly NamedDayOption[];
}

/** The reading chosen for the named day whose name starts at a typed position. */
export interface NamedDayForce {
  readonly at: number;
  readonly pick: number;
}

export interface NamedDaySetting {
  readonly today: Civil;
  /** The first day a text names, as the reader reads it. */
  readonly dayAt?: (text: string) => Civil | undefined;
  readonly force?: NamedDayForce;
}

interface Mention {
  readonly groups: Record<string, string | undefined>;
  readonly from: number;
  readonly to: number;
  readonly nameFrom: number;
  readonly nameTo: number;
  readonly key: string;
  readonly target: Day | Shared;
}

interface Resolved {
  readonly from: number;
  readonly to: number;
  readonly text: string;
  readonly correction: Correction;
  readonly first: Civil;
}

const RANGE_JOIN =
  /^\s*,?\s*(?:to|until|till|through|thru|up\s+to|-|–|and)\s*$/i;
const RANGE_LEAD = /^\s*,?\s*(?:to|until|till|through|thru|up\s+to|-|–)\s+/i;
const START_ANCHOR =
  /\b(?:since|starting(?:\s+from)?|beginning|before|prior\s+to|ahead\s+of|leading\s+up\s+to|in\s+the\s+run[\s-]up\s+to)\s+(?:the\s+)?$/i;
const FROM_BEFORE = /\b(?:from|between)\s+(?:the\s+)?$/i;
const END_ANCHOR =
  /\b(?:after|following|until|till|up\s+to|through|thru|to)\s+(?:the\s+)?$/i;

function yearSpec(
  groups: Record<string, string | undefined>,
  today: Civil
): YearSpec | undefined {
  if (groups.year) return { kind: "year", year: Number(groups.year) };
  if (groups.short) return { kind: "year", year: 2000 + Number(groups.short) };
  const relative = (groups.relative ?? groups.yearPre)?.toLowerCase();
  if (relative)
    return {
      kind: "year",
      year:
        today.year + (relative === "next" ? 1 : relative === "last" ? -1 : 0)
    };
  if (groups.ago) {
    const count = /^\d+$/.test(groups.ago)
      ? Number(groups.ago)
      : numberOf(groups.ago);
    return { kind: "year", year: today.year - count };
  }
  if (groups.beforeLast) return { kind: "year", year: today.year - 2 };
  const pre = groups.pre?.toLowerCase().replace(/\s+/g, " ");
  if (pre === "next" || pre === "coming" || pre === "this coming")
    return { kind: "next" };
  if (pre === "last" || pre === "past" || pre === "previous")
    return { kind: "last" };
  if (pre === "this") return { kind: "this" };
  return undefined;
}

/** The day a shared name means here, or the days it may mean and why it asks. */
function sharedDays(
  shared: SharedName,
  place?: { readonly code: string; readonly said: string }
):
  | { readonly day: Day; readonly note: string }
  | {
      readonly ask: readonly Day[];
      readonly reason: "named-period" | "country" | "observance";
    } {
  const country = place?.code ?? conventions().country;
  const byCountry = shared.byCountry ?? {};
  const own = country !== undefined && country in byCountry;
  const settled = own
    ? byCountry[country]
    : "*" in byCountry
      ? byCountry["*"]
      : undefined;
  if (typeof settled === "string") {
    const day = dayCalled(settled);
    if (day)
      return {
        day,
        note: !own
          ? ""
          : place
            ? `the day in ${place.said}, the country named`
            : `the day in ${country}, the country set`
      };
  }
  if (settled === null) return { ask: [], reason: "named-period" };
  const found: Day[] = [];
  for (const name of shared.oneOf ?? Object.values(byCountry)) {
    const day = typeof name === "string" ? dayCalled(name) : undefined;
    if (day && !found.includes(day)) found.push(day);
  }
  return {
    ask: found.slice(0, 6),
    reason: shared.oneOf
      ? "named-period"
      : found.length && found.every(religious)
        ? "observance"
        : "country"
  };
}

function mentionsIn(text: string): Mention[] {
  const { targets } = compiled();
  const found: Mention[] = [];
  for (const match of text.matchAll(mentionPatternFor(text))) {
    const groups = match.groups ?? {};
    const name = groups.name ?? "";
    const key = nameKey(name);
    const target = targets.get(key);
    if (!target) continue;
    const lead = (groups.sub ?? "").length;
    const nameFrom = match.index + lead + match[0].slice(lead).indexOf(name);
    const nameTo = nameFrom + name.length;
    if (
      GUARDED.has(key) &&
      !groups.sub &&
      !groups.pre &&
      !groups.yearPre &&
      !groups.post &&
      (!TIME_BEFORE.test(text.slice(0, match.index)) ||
        (/\b(?:to|and)\s+(?:the\s+)?$/i.test(text.slice(0, match.index)) &&
          !/\b(?:from|between)\b/i.test(text.slice(0, match.index))) ||
        NOT_THE_DAY.test(text.slice(nameTo)))
    )
      continue;
    found.push({
      groups,
      from: match.index,
      to: match.index + match[0].length,
      nameFrom,
      nameTo,
      key,
      target
    });
  }
  return found;
}

/**
 * Named days written as the dates they fall on, so every other rule reads
 * them; a name that differs by country, or a day that cannot be told, is
 * reported instead.
 */
export function namedDayForms(
  input: Rewritten,
  setting: NamedDaySetting,
  corrections: Correction[]
): { readonly rewritten: Rewritten; readonly issue?: NamedDayIssue } {
  const source = holidayWords(input);
  const text = source.text;
  const mentions = mentionsIn(text);
  if (!mentions.length) return { rewritten: input };
  const { today, force } = setting;
  const typedStart = (index: number): number =>
    source.starts[index] ?? source.text.length;
  const typedEnd = (index: number): number =>
    source.ends[index - 1] ?? source.text.length;
  const resolved: (Resolved | undefined)[] = [];
  let issue: NamedDayIssue | undefined;
  for (let index = mentions.length - 1; index >= 0; index--) {
    const item = mentions[index];
    const groups = item.groups;
    const raise = (
      reason: "named-period" | "country" | "observance",
      options: readonly NamedDayOption[] = []
    ): void => {
      if (issue && issue.from < typedStart(item.from)) return;
      issue = {
        from: typedStart(item.from),
        to: typedEnd(item.to),
        at: typedStart(item.nameFrom),
        atEnd: typedEnd(item.nameTo),
        reason,
        options
      };
    };
    const forced =
      force && force.at === typedStart(item.nameFrom) ? force.pick : undefined;
    let day: Day;
    let countryNote = "";
    if (item.target.kind === "shared") {
      const code = groups.place
        ? withCountries().places.get(nameKey(groups.place))
        : undefined;
      const meant = sharedDays(
        item.target.entry,
        code
          ? { code, said: (groups.country ?? "").replace(/^,?\s+in\s+/i, "") }
          : undefined
      );
      if ("day" in meant) {
        day = meant.day;
        countryNote = meant.note;
      } else if (forced !== undefined && meant.ask[forced])
        day = meant.ask[forced];
      else {
        raise(
          meant.reason,
          meant.ask.map((option) => ({ label: option.display }))
        );
        continue;
      }
    } else day = item.target;
    const spec = yearSpec(groups, today);
    if (day.plain && !groups.pre) {
      const entry = day.entry as { month: number; day: number };
      const written = `${entry.day} ${MONTHS[entry.month - 1]}`;
      const thisYear =
        entry.month * 100 + entry.day <= today.month * 100 + today.day;
      resolved[index] = {
        from: item.nameFrom,
        to: item.nameTo,
        text: written,
        correction: {
          from: text.slice(item.nameFrom, item.nameTo),
          to: written,
          holiday: { day: holidayOf(day), at: typedStart(item.nameFrom) }
        },
        first: {
          year:
            spec?.kind === "year"
              ? spec.year
              : thisYear
                ? today.year
                : today.year - 1,
          month: entry.month,
          day: entry.day
        }
      };
      continue;
    }
    let notAfter = today;
    let rangeEnd = false;
    const after = resolved[index + 1];
    const between = text.slice(item.to, mentions[index + 1]?.from ?? item.to);
    if (
      !spec &&
      after &&
      RANGE_JOIN.test(between) &&
      (!/\band\s*$/i.test(between) ||
        /\bbetween\s+$/i.test(text.slice(0, item.from)))
    ) {
      notAfter = after.first;
      rangeEnd = true;
    } else if (!spec && setting.dayAt) {
      const lead = RANGE_LEAD.exec(text.slice(item.to));
      const ahead = lead
        ? setting.dayAt(text.slice(item.to + lead[0].length))
        : undefined;
      if (ahead) {
        notAfter = ahead;
        rangeEnd = true;
      }
    }
    const picked = pick(
      day,
      spec ?? { kind: "plain", notAfter, end: rangeEnd },
      today
    );
    if ("ask" in picked) {
      raise("named-period");
      continue;
    }
    let occurrence: Occurrence;
    let note = "";
    if ("choose" in picked) {
      if (
        forced === undefined ||
        item.target.kind === "shared" ||
        !picked.choose[forced]
      ) {
        raise(
          "named-period",
          picked.choose.map(() => ({ label: day.display }))
        );
        continue;
      }
      occurrence = picked.choose[forced];
    } else {
      occurrence = picked.occurrence;
      note = picked.note;
    }
    if (forced === undefined && religious(day)) {
      raise("observance", [{ label: day.display }]);
      continue;
    }
    const edge = groups.edge?.toLowerCase();
    const nth = groups.nth
      ? Number(groups.nth)
      : groups.nthWord
        ? ORDINAL_WORDS[groups.nthWord.toLowerCase()]
        : undefined;
    const before = text.slice(0, item.from);
    let from = item.from;
    let first = occurrence.start;
    let written: string;
    if (occurrence.days > 1 && (edge !== undefined || nth !== undefined)) {
      const offset =
        edge === "first" ? 0 : edge ? occurrence.days - 1 : (nth ?? 1) - 1;
      if (offset >= occurrence.days) {
        raise("named-period");
        continue;
      }
      first = addDays(occurrence.start, offset);
      written = dateText(first);
    } else {
      from += (groups.sub ?? "").length;
      written =
        occurrence.days === 1 ||
        START_ANCHOR.test(before) ||
        (FROM_BEFORE.test(before) && RANGE_LEAD.test(text.slice(item.to)))
          ? dateText(occurrence.start)
          : END_ANCHOR.test(before)
            ? dateText(endOf(occurrence))
            : `${dateText(occurrence.start)} to ${dateText(endOf(occurrence))}`;
    }
    const what =
      item.target.kind === "shared"
        ? day.display
        : (compiled().spelled.get(item.key) ?? day.display);
    resolved[index] = {
      from,
      to: item.to,
      text: written,
      first,
      correction: {
        from: text.slice(from, item.to),
        to: written,
        note: [`${what}: ${describe(day.entry)}`, countryNote, note]
          .filter(Boolean)
          .join("; "),
        holiday: { day: holidayOf(day), at: typedStart(item.nameFrom) },
        ...(spec && !groups.year && !groups.short
          ? { counted: [typedStart(from), typedEnd(item.to)] as const }
          : {})
      }
    };
  }
  const spans = resolved.filter((entry): entry is Resolved => !!entry);
  for (const span of spans) corrections.push(span.correction);
  return {
    rewritten: replaceSpans(source, spans),
    ...(issue ? { issue } : {})
  };
}
