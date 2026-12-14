import {
  DEFAULT_CONVENTIONS,
  conventionsOf,
  withConventions,
  type ConventionsInput,
  type Holiday
} from "./conventions";
import { optionsFor, suggestionFor } from "./picker";
import {
  questionText,
  readDates,
  type CalendarRange,
  type Outcome,
  type Precision,
  type QuestionReason
} from "./reader";
import { CalendoError } from "./errors";
import { localIso, zones } from "./zones";

export {
  DEFAULT_CONVENTIONS,
  DEFAULT_NAMED_DAYS,
  type Conventions,
  type ConventionsInput,
  type CalendarNamedDay,
  type DatedNamedDay,
  type DayPart,
  type EasterNamedDay,
  type FiscalYear,
  type FixedNamedDay,
  type HebrewMonth,
  type Holiday,
  type HourSpan,
  type HourWindow,
  type NamedDay,
  type OtherCalendar,
  type RelativeNamedDay,
  type SharedName,
  type Suggestions,
  type Weekday,
  type WeekdayNamedDay
} from "./conventions";
export type { Precision, QuestionReason } from "./reader";
export { CalendoError, type CalendoErrorCode } from "./errors";

/** The longest text read unless `maxLength` says otherwise. */
export const DEFAULT_MAX_LENGTH = 10_000;

export type Instant = Date | string | number;

export interface ReadOptions {
  readonly now: Instant;
  readonly timeZone: string;
  /** The range the user is looking at; its end is exclusive. */
  readonly context?: { readonly start: Instant; readonly end: Instant };
  readonly conventions?: ConventionsInput;
  /** Longer text throws a CalendoError with code "input-too-long". */
  readonly maxLength?: number;
}

export interface LocalTimes {
  readonly start: string;
  readonly end: string;
  readonly timeZone: string;
}

export interface ExactPeriod {
  readonly start: string;
  readonly end: string;
  readonly local: LocalTimes;
  readonly precision: Precision;
  readonly label: string;
  /** The named days the period was read from, with the calendar each comes from. */
  readonly holidays?: readonly Holiday[];
}

export interface Period extends ExactPeriod {
  readonly kind: "period";
  readonly text: string;
  readonly rule: string;
  /** As written, counted from `now`, or with a part such as the year inferred. */
  readonly basis: "explicit" | "relative" | "inferred";
}

export interface Suggestion {
  readonly start?: string;
  readonly end?: string;
  readonly local: Partial<LocalTimes> & { readonly timeZone: string };
  readonly label: string;
}

export interface Question {
  readonly kind: "question";
  readonly reason: QuestionReason;
  readonly words: string;
  readonly text: string;
  readonly options: readonly ExactPeriod[];
  readonly suggestion?: Suggestion;
}

export interface NoDate {
  readonly kind: "none";
}

export type Reading = Period | Question | NoDate;

const BASIS_RULE: Record<CalendarRange["basis"], string> = {
  explicit: "as written",
  relative: "counted from now",
  inferred: "the most recent such date that is not after today"
};

const ISO_INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?(Z|[+-]\d{2}(?::?\d{2})?)$/i;
const ISO_LOCAL =
  /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?)?$/i;

/** An ISO 8601 date and time with its offset, so it names one instant everywhere. */
function isoInstant(value: string, name: string): Date {
  const found = ISO_INSTANT.exec(value);
  if (!found) {
    if (ISO_LOCAL.test(value.trim()))
      throw new RangeError(
        `${name} "${value}" has no offset, so the instant would depend on the computer's time zone. Add "Z" for UTC or an offset such as "+01:00"`
      );
    throw new RangeError(
      `${name} "${value}" is not an ISO 8601 date and time with an offset, such as "2026-12-07T11:00:00Z"`
    );
  }
  const [, year, month, day, hour, minute, second = "00", fraction, zone] =
    found;
  const digits = zone.slice(1).replace(":", "");
  const offset = /^z$/i.test(zone)
    ? "Z"
    : `${zone[0]}${digits.slice(0, 2)}:${digits.slice(2) || "00"}`;
  const milliseconds = (fraction ?? "").padEnd(3, "0").slice(0, 3);
  const wall = new Date(
    Date.UTC(+year, +month - 1, +day, +hour, +minute, +second)
  );
  const stamp = Date.parse(
    `${year}-${month}-${day}T${hour}:${minute}:${second}.${milliseconds}${offset}`
  );
  if (
    !Number.isFinite(stamp) ||
    wall.getUTCMonth() !== +month - 1 ||
    wall.getUTCDate() !== +day ||
    wall.getUTCHours() !== +hour ||
    wall.getUTCMinutes() !== +minute ||
    wall.getUTCSeconds() !== +second
  )
    throw new RangeError(`${name} "${value}" is not a valid date and time`);
  return new Date(stamp);
}

function instantOf(value: Instant, name: string): Date {
  const date =
    value instanceof Date
      ? new Date(value.getTime())
      : typeof value === "number"
        ? new Date(value)
        : typeof value === "string"
          ? isoInstant(value, name)
          : undefined;
  if (!date)
    throw new TypeError(
      `${name} must be a Date, a number of milliseconds or an ISO 8601 string with an offset`
    );
  if (!Number.isFinite(date.getTime()))
    throw new RangeError(`${name} is not a valid date and time`);
  return date;
}

const exactPeriod = (range: CalendarRange): ExactPeriod => ({
  start: range.start,
  end: range.endExclusive,
  local: {
    start: localIso(range.start, range.zone),
    end: localIso(range.endExclusive, range.zone),
    timeZone: range.zone
  },
  precision: range.precision,
  label: range.label,
  ...(range.holidays ? { holidays: range.holidays } : {})
});

function readingOf(
  outcome: Outcome | undefined,
  read: (text: string) => Outcome | undefined,
  now: Date,
  timeZone: string
): Reading {
  if (!outcome) return { kind: "none" };
  if (outcome.status === "resolved")
    return {
      kind: "period",
      ...exactPeriod(outcome.range),
      text: outcome.clause,
      rule: outcome.range.normalisation ?? BASIS_RULE[outcome.range.basis],
      basis: outcome.range.basis
    };
  const suggestion = suggestionFor(outcome, read, now, timeZone);
  return {
    kind: "question",
    reason: outcome.reason,
    words: outcome.span,
    text: questionText(outcome, {
      zone: timeZone,
      now,
      ...(suggestion ? { suggestion } : {}),
      ...(outcome.day ? { day: outcome.day.start } : {})
    }),
    options: optionsFor(outcome, read),
    ...(suggestion ? { suggestion } : {})
  };
}

/** Reads the dates in English text: one exact period, one question, or none. */
export function read(text: string, options: ReadOptions): Reading {
  if (typeof text !== "string") throw new TypeError("text must be a string");
  const maxLength = options.maxLength ?? DEFAULT_MAX_LENGTH;
  if (!Number.isInteger(maxLength) || maxLength < 1)
    throw new RangeError("maxLength must be a whole number of characters");
  if (text.length > maxLength)
    throw new CalendoError(
      "input-too-long",
      `text is ${text.length} characters long, over the limit of ${maxLength}; read a shorter part, or pass a larger maxLength`
    );
  const now = instantOf(options.now, "now");
  const year = now.getUTCFullYear();
  if (year < 1900 || year > 2099)
    throw new RangeError("now must be between the years 1900 and 2099");
  const timeZone = options.timeZone;
  if (typeof timeZone !== "string" || !zones.zoneExists(timeZone))
    throw new RangeError(`Unknown time zone: ${String(timeZone)}`);
  const context = options.context
    ? {
        start: instantOf(options.context.start, "context.start"),
        end: instantOf(options.context.end, "context.end")
      }
    : undefined;
  if (context && context.end.getTime() <= context.start.getTime())
    throw new RangeError("context.end must be after context.start");
  const range = context
    ? {
        start: context.start.toISOString(),
        end: new Date(context.end.getTime() - 1).toISOString()
      }
    : undefined;
  const active = options.conventions
    ? conventionsOf(options.conventions)
    : DEFAULT_CONVENTIONS;
  return withConventions(active, () => {
    const readText = (words: string) => readDates(words, timeZone, now, range);
    return readingOf(readText(text), readText, now, timeZone);
  });
}
