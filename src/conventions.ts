import {
  HEBREW_MONTHS,
  OTHER_CALENDARS,
  type HebrewMonth,
  type OtherCalendar
} from "./calendars";
import { DEFAULT_NAMED_DAYS } from "./holidays";

export { DEFAULT_NAMED_DAYS };

export type Weekday =
  | "sunday"
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday";

export const WEEKDAY_NAMES: readonly Weekday[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday"
];

export type DayPart = "morning" | "afternoon" | "evening" | "night";

/** Inclusive 24-hour clock hours, for example [18, 23]. */
export type HourSpan = readonly [number, number];

/** A start hour and an end hour; an end of 24 or more runs into the next day. */
export type HourWindow = readonly [number, number];

export type { HebrewMonth, OtherCalendar };

interface NamedDayRule {
  /** The names that mean the day, in any letter case; the first is shown. */
  readonly names: readonly string[];
  /** Days added to the day the rule gives: -2 for Good Friday from Easter. */
  readonly offset?: number;
  /** Days the period lasts; "month" lasts the month of the other calendar. */
  readonly length?: number | "month";
  /** The named day the period lasts through, by one of its names. */
  readonly through?: string;
  /** Moves the day when it falls on a weekday: King's Day before a Sunday. */
  readonly shift?: { readonly on: Weekday; readonly days: number };
  /** The first year the rule holds; earlier years are asked about. */
  readonly since?: number;
  /** Years the day did not follow its rule; they are asked about. */
  readonly except?: readonly number[];
  /** How a period's rule describes the day; made from the rule if left out. */
  readonly description?: string;
}

/** A day with a fixed date, such as 25 December. */
export interface FixedNamedDay extends NamedDayRule {
  readonly month: number;
  readonly day: number;
}

/**
 * The nth weekday of a month: nth 1 to 5 count from its first day, or from
 * `day`; -1 to -5 count back from its end, or from before `day`.
 */
export interface WeekdayNamedDay extends NamedDayRule {
  readonly month: number;
  readonly weekday: Weekday;
  readonly nth: number;
  readonly day?: number;
}

/** A day counted from Western or Orthodox Easter Sunday with `offset`. */
export interface EasterNamedDay extends NamedDayRule {
  readonly easter: "western" | "orthodox";
}

/** A day counted from another named day with `offset`. */
export interface RelativeNamedDay extends NamedDayRule {
  readonly after: string;
}

/** A day of another calendar; Hebrew months go by name. */
export interface CalendarNamedDay extends NamedDayRule {
  readonly calendar: OtherCalendar;
  readonly month: number | HebrewMonth;
  readonly day: number;
}

/** A name that means different days, each given by one of its names. */
export interface SharedName {
  readonly names: readonly string[];
  /**
   * The day each country means, the most used first: "*" for no country set
   * and any other country, null where it can only be asked.
   */
  readonly byCountry?: Readonly<Record<string, string | null>>;
  /** Days the name can mean in every country, asked between. */
  readonly oneOf?: readonly string[];
}

/** Where a period read from a named day comes from. */
export interface Holiday {
  /** Its first name in the list of named days, for example "Eid al-Fitr". */
  readonly name: string;
  /** The calendar its date comes from; Orthodox Easter counts by the Julian one. */
  readonly calendar: "gregorian" | "julian" | OtherCalendar;
  /** A fixed date, a rule such as a weekday of a month or days from Easter, or a day of another calendar. */
  readonly basis: "fixed" | "rule" | "calendar";
  /** calendo calculates the date; where the day is kept, it can be another day. */
  readonly observance: "calculated";
  /** It begins at sunset the evening before; the period is the civil day or days. */
  readonly startsEvening?: true;
}

/** A named day with a rule for its date. */
export type DatedNamedDay =
  | FixedNamedDay
  | WeekdayNamedDay
  | EasterNamedDay
  | RelativeNamedDay
  | CalendarNamedDay;

export type NamedDay = DatedNamedDay | SharedName;

export interface FiscalYear {
  readonly startMonth: number;
  readonly startDay?: number;
  readonly named?: "start-year" | "end-year";
}

export interface Suggestions {
  readonly monthThirds: readonly [number, number];
  readonly aroundDays: number;
  readonly otherDayDays: number;
  readonly recentDays: number;
  readonly dayParts: Readonly<
    Record<DayPart | "lunchtime" | "business hours", HourWindow>
  >;
}

export interface Conventions {
  readonly weekStart: Weekday;
  readonly rollingIncludesToday: boolean;
  readonly unitsAgo: "calendar-unit" | "same-day";
  readonly dayPartHours: Readonly<Record<DayPart, readonly HourSpan[]>>;
  readonly weekdayAlone: "past" | "coming";
  readonly workingDays?: readonly Weekday[];
  readonly fiscalYear?: FiscalYear;
  readonly namedDays: readonly NamedDay[];
  /** ISO 3166-1 alpha-2, for example "US": settles names that differ by country. */
  readonly country?: string;
  /** "ask" asks about Islamic and Jewish holidays, offering the calculated day, instead of reading it. */
  readonly religiousHolidays: "read" | "ask";
  /** "ask" asks about written fractions of a second, offering the whole seconds. */
  readonly fractionalSeconds: "keep" | "ask";
  readonly suggestions: Suggestions;
}

export interface ConventionsInput
  extends Partial<Omit<Conventions, "dayPartHours" | "suggestions">> {
  readonly dayPartHours?: Partial<Conventions["dayPartHours"]>;
  readonly suggestions?: Partial<
    Omit<Suggestions, "dayParts"> & {
      readonly dayParts: Partial<Suggestions["dayParts"]>;
    }
  >;
}

export const DEFAULT_CONVENTIONS: Conventions = {
  weekStart: "monday",
  rollingIncludesToday: true,
  unitsAgo: "calendar-unit",
  dayPartHours: {
    morning: [[0, 11]],
    afternoon: [[12, 23]],
    evening: [[12, 23]],
    night: [
      [18, 23],
      [0, 5]
    ]
  },
  weekdayAlone: "past",
  namedDays: DEFAULT_NAMED_DAYS,
  religiousHolidays: "read",
  fractionalSeconds: "keep",
  suggestions: {
    monthThirds: [10, 20],
    aroundDays: 2,
    otherDayDays: 7,
    recentDays: 30,
    dayParts: {
      morning: [6, 12],
      afternoon: [12, 18],
      evening: [18, 24],
      night: [22, 30],
      lunchtime: [12, 14],
      "business hours": [9, 17]
    }
  }
};

const check = (ok: boolean, message: string): void => {
  if (!ok) throw new RangeError(message);
};

const isHour = (value: number, max: number): boolean =>
  Number.isInteger(value) && value >= 0 && value <= max;

const validDate = (month: number, day: number): boolean =>
  Number.isInteger(month) &&
  Number.isInteger(day) &&
  month >= 1 &&
  month <= 12 &&
  day >= 1 &&
  day <= new Date(Date.UTC(2024, month, 0)).getUTCDate();

export function conventionsOf(input: ConventionsInput = {}): Conventions {
  const merged: Conventions = {
    ...DEFAULT_CONVENTIONS,
    ...Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined)
    ),
    dayPartHours: {
      ...DEFAULT_CONVENTIONS.dayPartHours,
      ...input.dayPartHours
    },
    suggestions: {
      ...DEFAULT_CONVENTIONS.suggestions,
      ...input.suggestions,
      dayParts: {
        ...DEFAULT_CONVENTIONS.suggestions.dayParts,
        ...input.suggestions?.dayParts
      }
    }
  };
  check(
    WEEKDAY_NAMES.includes(merged.weekStart),
    `weekStart must be a weekday name, not ${String(merged.weekStart)}`
  );
  check(
    merged.weekdayAlone === "past" || merged.weekdayAlone === "coming",
    'weekdayAlone must be "past" or "coming"'
  );
  check(
    merged.unitsAgo === "calendar-unit" || merged.unitsAgo === "same-day",
    'unitsAgo must be "calendar-unit" or "same-day"'
  );
  check(
    merged.religiousHolidays === "read" || merged.religiousHolidays === "ask",
    'religiousHolidays must be "read" or "ask"'
  );
  check(
    merged.fractionalSeconds === "keep" || merged.fractionalSeconds === "ask",
    'fractionalSeconds must be "keep" or "ask"'
  );
  for (const [part, spans] of Object.entries(merged.dayPartHours))
    check(
      spans.length > 0 &&
        spans.every(
          ([from, to]) => isHour(from, 23) && isHour(to, 23) && from <= to
        ),
      `dayPartHours.${part} must list hour spans from 0 to 23`
    );
  if (merged.workingDays)
    check(
      merged.workingDays.length > 0 &&
        merged.workingDays.every((day) => WEEKDAY_NAMES.includes(day)),
      "workingDays must list weekday names"
    );
  if (merged.fiscalYear)
    check(
      validDate(merged.fiscalYear.startMonth, merged.fiscalYear.startDay ?? 1),
      "fiscalYear must start on a valid month and day"
    );
  if (merged.country !== undefined)
    check(
      typeof merged.country === "string" &&
        /^[A-Za-z]{2}$/.test(merged.country),
      `country must be a two-letter ISO 3166-1 code such as "US", not ${String(merged.country)}`
    );
  checkNamedDays(merged.namedDays);
  const s = merged.suggestions;
  check(
    isHour(s.monthThirds[0], 31) &&
      isHour(s.monthThirds[1], 31) &&
      s.monthThirds[0] < s.monthThirds[1],
    "suggestions.monthThirds must be two increasing day numbers"
  );
  for (const key of ["aroundDays", "otherDayDays", "recentDays"] as const)
    check(
      Number.isInteger(s[key]) && s[key] >= (key === "aroundDays" ? 0 : 1),
      `suggestions.${key} must be a whole number of days`
    );
  for (const [part, [from, to]] of Object.entries(s.dayParts))
    check(
      isHour(from, 23) && Number.isInteger(to) && to > from && to <= from + 24,
      `suggestions.dayParts.${part} must be a start hour and a later end hour`
    );
  if (merged.country === undefined) return merged;
  const country = merged.country.toUpperCase();
  return { ...merged, country: country === "UK" ? "GB" : country };
}

/** Names compare without case, full stops, apostrophes or hyphens. */
export const nameKey = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[.'’]/g, "")
    .replace(/[\s-]+/g, " ")
    .trim();

const isWhole = (value: unknown, min: number, max: number): boolean =>
  Number.isInteger(value) &&
  (value as number) >= min &&
  (value as number) <= max;

/** A name shared by several days, rather than a day with a rule. */
export const isSharedName = (named: NamedDay): named is SharedName =>
  "byCountry" in named || "oneOf" in named;

function checkNamedDays(list: readonly NamedDay[]): void {
  check(Array.isArray(list), "namedDays must be a list");
  const days = new Map<string, NamedDay>();
  for (const named of list)
    if (!isSharedName(named))
      for (const name of named.names ?? []) days.set(nameKey(name), named);
  const known = (name: unknown): boolean =>
    typeof name === "string" && days.has(nameKey(name));
  for (const named of list) {
    const label = `namedDays entry ${(named.names ?? []).join(", ")}`;
    check(
      Array.isArray(named.names) &&
        named.names.length > 0 &&
        named.names.every(
          (name) => typeof name === "string" && /\p{L}/u.test(name)
        ),
      `${label} needs a name`
    );
    if (isSharedName(named)) {
      const countries = Object.entries(named.byCountry ?? {});
      check(
        countries.every(
          ([code, day]) =>
            /^(?:[A-Z]{2}|\*)$/.test(code) && (day === null || known(day))
        ) && (named.oneOf ?? []).every(known),
        `${label} must name days of the list by two-letter country codes`
      );
      check(
        countries.length + (named.oneOf?.length ?? 0) > 0,
        `${label} needs byCountry or oneOf`
      );
      continue;
    }
    const valid =
      "calendar" in named
        ? OTHER_CALENDARS.includes(named.calendar) &&
          isWhole(named.day, 1, 30) &&
          (named.calendar === "hebrew"
            ? HEBREW_MONTHS.includes(named.month as HebrewMonth)
            : isWhole(named.month, 1, 12))
        : "easter" in named
          ? named.easter === "western" || named.easter === "orthodox"
          : "after" in named
            ? known(named.after)
            : "weekday" in named
              ? isWhole(named.month, 1, 12) &&
                WEEKDAY_NAMES.includes(named.weekday) &&
                (isWhole(named.nth, 1, 5) || isWhole(named.nth, -5, -1)) &&
                (named.day === undefined || validDate(named.month, named.day))
              : validDate(named.month, named.day);
    check(valid, `${label} needs a valid rule`);
    check(
      (named.offset === undefined || isWhole(named.offset, -366, 366)) &&
        (named.length === undefined ||
          isWhole(named.length, 1, 366) ||
          (named.length === "month" && "calendar" in named)) &&
        (named.through === undefined || known(named.through)) &&
        (named.shift === undefined ||
          (WEEKDAY_NAMES.includes(named.shift.on) &&
            isWhole(named.shift.days, -6, 6))) &&
        (named.since === undefined || Number.isInteger(named.since)) &&
        (named.except === undefined ||
          named.except.every((year) => Number.isInteger(year))),
      `${label} has an invalid offset, length, through, shift, since or except`
    );
  }
  for (const named of list) {
    const seen = new Set<NamedDay>();
    let next: NamedDay | undefined = named;
    while (next && !isSharedName(next) && "after" in next) {
      check(
        !seen.has(next),
        `namedDays entry ${named.names[0]} refers to itself`
      );
      seen.add(next);
      next = days.get(nameKey(next.after));
    }
  }
}

let active: Conventions = DEFAULT_CONVENTIONS;
let activeKey = "";

export const conventions = (): Conventions => active;

/** Part of every cache key, so a reading never leaks between conventions. */
export const conventionsKey = (): string => activeKey;

export function withConventions<T>(next: Conventions, run: () => T): T {
  const previous = [active, activeKey] as const;
  active = next;
  activeKey = next === DEFAULT_CONVENTIONS ? "" : JSON.stringify(next);
  try {
    return run();
  } finally {
    [active, activeKey] = previous;
  }
}

/** Index of the week start, 0 for Sunday. */
export const weekStartIndex = (): number =>
  WEEKDAY_NAMES.indexOf(active.weekStart);
