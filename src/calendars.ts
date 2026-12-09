import type { Civil } from "./civil";
import { newMoonNear, solarTermNear } from "./astronomy";

export type OtherCalendar = "islamic-umalqura" | "chinese" | "dangi" | "hebrew";

export type HebrewMonth =
  | "tishrei"
  | "heshvan"
  | "kislev"
  | "tevet"
  | "shevat"
  | "adar i"
  | "adar"
  | "nisan"
  | "iyar"
  | "sivan"
  | "tammuz"
  | "av"
  | "elul";

export const OTHER_CALENDARS: readonly OtherCalendar[] = [
  "islamic-umalqura",
  "chinese",
  "dangi",
  "hebrew"
];

export const HEBREW_MONTHS: readonly HebrewMonth[] = [
  "tishrei",
  "heshvan",
  "kislev",
  "tevet",
  "shevat",
  "adar i",
  "adar",
  "nisan",
  "iyar",
  "sivan",
  "tammuz",
  "av",
  "elul"
];

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export const stampOf = (civil: Civil): number =>
  Date.UTC(civil.year, civil.month - 1, civil.day);

export function civilOf(stamp: number): Civil {
  const date = new Date(stamp);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate()
  };
}

export const addDays = (civil: Civil, days: number): Civil =>
  civilOf(stampOf(civil) + days * DAY_MS);

export const weekdayOf = (civil: Civil): number =>
  new Date(stampOf(civil)).getUTCDay();

/** Western Easter Sunday by the Gregorian computus. */
export function westernEaster(year: number): Civil {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h =
    (19 * a +
      b -
      Math.floor(b / 4) -
      Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) +
      15) %
    30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return { year, month: Math.floor(n / 31), day: (n % 31) + 1 };
}

/** Orthodox Easter Sunday by the Julian computus, as a Gregorian date. */
export function orthodoxEaster(year: number): Civil {
  const d = (19 * (year % 19) + 15) % 30;
  const e = (2 * (year % 4) + 4 * (year % 7) - d + 34) % 7;
  const n = d + e + 114;
  const julianToGregorian = Math.floor(year / 100) - Math.floor(year / 400) - 2;
  return addDays(
    { year, month: Math.floor(n / 31), day: (n % 31) + 1 },
    julianToGregorian
  );
}

/**
 * The nth weekday counted forward from `day` (default the 1st) for nth 1 to
 * 5, or back from before `day` (default the end of the month) for -1 to -5.
 */
export function nthWeekday(
  year: number,
  month: number,
  weekday: number,
  nth: number,
  day?: number
): Civil | undefined {
  let found: Civil;
  if (nth > 0) {
    const from = { year, month, day: day ?? 1 };
    found = addDays(
      from,
      ((weekday - weekdayOf(from) + 7) % 7) + 7 * (nth - 1)
    );
  } else {
    const end =
      day === undefined
        ? civilOf(Date.UTC(year, month, 1) - DAY_MS)
        : addDays({ year, month, day }, -1);
    found = addDays(end, -((weekdayOf(end) - weekday + 7) % 7) + 7 * (nth + 1));
  }
  return day === undefined && found.month !== month ? undefined : found;
}

interface Parts {
  readonly year: number;
  readonly month: number;
  readonly leapMark: boolean;
  readonly day: number;
}

const KNOWN: Readonly<
  Record<OtherCalendar, readonly [string, Partial<Parts>]>
> = {
  "islamic-umalqura": ["2025-03-30", { year: 1446, month: 10, day: 1 }],
  chinese: ["2025-01-29", { year: 2025, month: 1, day: 1 }],
  dangi: ["2025-01-29", { year: 2025, month: 1, day: 1 }],
  hebrew: ["2025-09-23", { year: 5786, day: 1 }]
};

const formats = new Map<OtherCalendar, Intl.DateTimeFormat | null>();

function partsOf(format: Intl.DateTimeFormat, stamp: number): Parts {
  let year = Number.NaN;
  let related = Number.NaN;
  let month = Number.NaN;
  let leapMark = false;
  let day = Number.NaN;
  for (const part of format.formatToParts(new Date(stamp + 12 * HOUR_MS))) {
    const type: string = part.type;
    if (type === "day") day = Number.parseInt(part.value, 10);
    else if (type === "year") year = Number.parseInt(part.value, 10);
    else if (type === "relatedYear") related = Number.parseInt(part.value, 10);
    else if (type === "month") {
      month = Number.parseInt(part.value, 10);
      leapMark = !/^\d+$/.test(part.value);
    }
  }
  return {
    year: Number.isNaN(related) ? year : related,
    month,
    leapMark,
    day
  };
}

function formatFor(calendar: OtherCalendar): Intl.DateTimeFormat | undefined {
  if (!formats.has(calendar)) {
    let made: Intl.DateTimeFormat | null = null;
    try {
      const format = new Intl.DateTimeFormat(`en-u-ca-${calendar}-nu-latn`, {
        timeZone: "UTC",
        year: "numeric",
        month: "numeric",
        day: "numeric"
      });
      const [date, expected] = KNOWN[calendar];
      const parts = partsOf(format, Date.parse(`${date}T00:00:00Z`));
      const agrees = (Object.keys(expected) as (keyof Parts)[]).every(
        (key) => parts[key] === expected[key]
      );
      if (format.resolvedOptions().calendar === calendar && agrees)
        made = format;
    } catch {
      made = null;
    }
    formats.set(calendar, made);
  }
  return formats.get(calendar) ?? undefined;
}

/** Whether the runtime has this calendar, as a full-ICU build does. */
export const hasCalendar = (calendar: OtherCalendar): boolean =>
  formatFor(calendar) !== undefined;

interface Month {
  /** Midnight UTC of its first Gregorian day. */
  readonly start: number;
  readonly days: number;
  /** The month's number in its year, or the Hebrew month's name. */
  readonly name: number | HebrewMonth;
  readonly leap: boolean;
}

const nextStart = (format: Intl.DateTimeFormat, start: number): number =>
  partsOf(format, start + 29 * DAY_MS).day === 1
    ? start + 29 * DAY_MS
    : start + 30 * DAY_MS;

const startOf = (format: Intl.DateTimeFormat, stamp: number): number =>
  stamp - (partsOf(format, stamp).day - 1) * DAY_MS;

/** The months of a year from its first day, until the year number changes. */
function monthsFrom(
  format: Intl.DateTimeFormat,
  first: number,
  year: number
): { start: number; days: number; number: number; leap: boolean }[] {
  const months: {
    start: number;
    days: number;
    number: number;
    leap: boolean;
  }[] = [];
  let start = first;
  for (let guard = 0; guard < 14; guard++) {
    const parts = partsOf(format, start);
    if (parts.year !== year) break;
    const next = nextStart(format, start);
    const previous = months[months.length - 1];
    months.push({
      start,
      days: (next - start) / DAY_MS,
      number: parts.month,
      leap:
        parts.leapMark ||
        (previous !== undefined && previous.number === parts.month)
    });
    start = next;
  }
  return months;
}

const years = new Map<string, readonly Month[] | null>();

function yearMonths(
  calendar: OtherCalendar,
  year: number
): readonly Month[] | undefined {
  const key = `${calendar}:${year}`;
  if (!years.has(key)) years.set(key, buildYear(calendar, year) ?? null);
  return years.get(key) ?? undefined;
}

function buildYear(
  calendar: OtherCalendar,
  year: number
): readonly Month[] | undefined {
  const format = formatFor(calendar);
  if (!format) return undefined;
  if (calendar === "hebrew") {
    let tishrei = startOf(format, Date.UTC(year - 3761, 8, 1));
    for (let guard = 0; guard < 3; guard++) {
      if (partsOf(format, tishrei).year >= year) break;
      tishrei = nextStart(format, tishrei);
    }
    const months = monthsFrom(format, tishrei, year);
    const names = HEBREW_MONTHS.filter(
      (name) => months.length === 13 || name !== "adar i"
    );
    return months.length === names.length
      ? months.map((month, index) => ({
          start: month.start,
          days: month.days,
          name: names[index],
          leap: false
        }))
      : undefined;
  }
  if (calendar === "islamic-umalqura") {
    if (year < 1300 || year > 1600) return undefined;
    let start = startOf(
      format,
      Date.UTC(622, 6, 16) + Math.round((year - 1) * 354.367) * DAY_MS
    );
    for (let guard = 0; guard < 4; guard++) {
      const parts = partsOf(format, start);
      if (parts.year === year && parts.month === 1) break;
      start =
        parts.year < year || (parts.year === year && parts.month < 1)
          ? nextStart(format, start)
          : startOf(format, start - DAY_MS);
    }
    const months = monthsFrom(format, start, year);
    return months.length === 12 && months[0].number === 1
      ? months.map((month) => ({ ...month, name: month.number }))
      : undefined;
  }
  let start = startOf(format, Date.UTC(year, 0, 21));
  for (let guard = 0; guard < 3; guard++) {
    const parts = partsOf(format, start);
    if (parts.year === year && parts.month === 1 && !parts.leapMark) break;
    start = nextStart(format, start);
  }
  const months = monthsFrom(format, start, year);
  return months.length >= 12 && months[0].number === 1
    ? months.map((month) => ({ ...month, name: month.number }))
    : undefined;
}

/** Hours east of UTC of the meridian each lunisolar calendar is reckoned at. */
const MERIDIAN: Readonly<Partial<Record<OtherCalendar, number>>> = {
  chinese: 8,
  dangi: 9
};
/** The first year each lunisolar calendar has been reckoned at that meridian. */
const FIRST_YEAR: Readonly<Partial<Record<OtherCalendar, number>>> = {
  chinese: 1929,
  dangi: 1962
};

const checked = new Map<string, number | null>();

/**
 * The first day of a Chinese or Korean month, from the new moon and the
 * solar term that define it; undefined when they fall too close to midnight
 * to tell the day for certain, or the runtime numbers the month differently.
 */
function lunisolarStart(
  calendar: OtherCalendar,
  month: Month
): number | undefined {
  const key = `${calendar}:${month.start}`;
  if (!checked.has(key)) {
    const offset = (MERIDIAN[calendar] ?? 0) * HOUR_MS;
    const moon = newMoonNear(month.start + DAY_MS / 2) + offset;
    const start = Math.floor(moon / DAY_MS) * DAY_MS;
    const year = new Date(start).getUTCFullYear();
    const margin = (year > 2050 ? 5 : 2) * 60_000;
    const next = newMoonNear(moon - offset + 29.53 * DAY_MS) + offset;
    const end = Math.floor(next / DAY_MS) * DAY_MS;
    const term =
      solarTermNear(
        (Number(month.name) * 30 + 300) % 360,
        start + 15 * DAY_MS
      ) + offset;
    const sure =
      start === month.start &&
      end === month.start + month.days * DAY_MS &&
      Math.min(moon - start, start + DAY_MS - moon) >= margin &&
      Math.min(next - end, end + DAY_MS - next) >= margin &&
      term >= start + HOUR_MS &&
      term < end - HOUR_MS;
    checked.set(key, sure ? start : null);
  }
  return checked.get(key) ?? undefined;
}

export interface CalendarDayFound {
  readonly start: Civil;
  /** Days in the month it falls in, for a holiday that lasts the month. */
  readonly monthDays: number;
  /** The day may be one off: the runtime's date, which could not be checked. */
  readonly unsure?: true;
}

/**
 * The Gregorian days of a Gregorian year whose date in another calendar is
 * the month and day given. "unsupported" when the runtime lacks the
 * calendar, "unsure" when the year cannot be told.
 */
export function calendarDays(
  calendar: OtherCalendar,
  month: number | HebrewMonth,
  day: number,
  year: number
): CalendarDayFound[] | "unsupported" | "unsure" {
  if (!hasCalendar(calendar)) return "unsupported";
  if (year < (FIRST_YEAR[calendar] ?? 1900) || year > 2099) return "unsure";
  const own =
    calendar === "hebrew"
      ? [year + 3760, year + 3761]
      : calendar === "islamic-umalqura"
        ? islamicYearsIn(year)
        : [year - 1, year];
  const found: CalendarDayFound[] = [];
  for (const ownYear of own) {
    const months = yearMonths(calendar, ownYear);
    if (!months) return "unsure";
    const wanted = months.find((entry) => entry.name === month && !entry.leap);
    if (!wanted || day > wanted.days) continue;
    const civil = civilOf(wanted.start + (day - 1) * DAY_MS);
    if (civil.year !== year) continue;
    const unsure =
      MERIDIAN[calendar] !== undefined &&
      lunisolarStart(calendar, wanted) === undefined;
    found.push({
      start: civil,
      monthDays: wanted.days,
      ...(unsure ? { unsure: true as const } : {})
    });
  }
  return found.sort((a, b) => stampOf(a.start) - stampOf(b.start));
}

function islamicYearsIn(year: number): number[] {
  const format = formatFor("islamic-umalqura");
  if (!format) return [];
  const first = partsOf(format, Date.UTC(year, 0, 1)).year;
  const last = partsOf(format, Date.UTC(year, 11, 31)).year;
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
