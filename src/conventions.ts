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

export interface NamedDay {
  readonly names: readonly string[];
  readonly month: number;
  readonly day: number;
}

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

export const DEFAULT_NAMED_DAYS: readonly NamedDay[] = [
  { names: ["new year's day"], month: 1, day: 1 },
  { names: ["new year's eve"], month: 12, day: 31 },
  { names: ["christmas day", "xmas day"], month: 12, day: 25 },
  { names: ["christmas eve", "xmas eve"], month: 12, day: 24 },
  { names: ["boxing day"], month: 12, day: 26 },
  {
    names: ["saint valentine's day", "st. valentine's day", "valentine's day"],
    month: 2,
    day: 14
  },
  { names: ["hallowe'en"], month: 10, day: 31 },
  {
    names: ["saint patrick's day", "st. patrick's day", "st. paddy's day"],
    month: 3,
    day: 17
  },
  { names: ["juneteenth"], month: 6, day: 19 },
  { names: ["bastille day"], month: 7, day: 14 },
  { names: ["anzac day"], month: 4, day: 25 },
  { names: ["australia day"], month: 1, day: 26 },
  { names: ["waitangi day"], month: 2, day: 6 },
  { names: ["earth day"], month: 4, day: 22 },
  { names: ["epiphany"], month: 1, day: 6 },
  {
    names: ["the first day of kwanzaa", "first day of kwanzaa"],
    month: 12,
    day: 26
  },
  { names: ["leap day"], month: 2, day: 29 },
  {
    names: [
      "india's independence day",
      "indian independence day",
      "independence day of india"
    ],
    month: 8,
    day: 15
  },
  {
    names: [
      "india's republic day",
      "indian republic day",
      "republic day of india"
    ],
    month: 1,
    day: 26
  },
  { names: ["gandhi jayanti"], month: 10, day: 2 }
];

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
  for (const named of merged.namedDays)
    check(
      named.names.length > 0 &&
        named.names.every((name) => /\p{L}/u.test(name)) &&
        validDate(named.month, named.day),
      `namedDays entry ${named.names.join(", ")} needs a name and a valid date`
    );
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
  return merged;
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
