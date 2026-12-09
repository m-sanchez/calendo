import {
  DEFAULT_CONVENTIONS,
  conventionsOf,
  withConventions,
  type ConventionsInput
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
}

export interface Period extends ExactPeriod {
  readonly kind: "period";
  readonly text: string;
  readonly rule: string;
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

const instantOf = (value: Instant, name: string): Date => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime()))
    throw new RangeError(`${name} is not a valid date and time`);
  return date;
};

const exactPeriod = (range: CalendarRange): ExactPeriod => ({
  start: range.start,
  end: range.endExclusive,
  local: {
    start: localIso(range.start, range.zone),
    end: localIso(range.endExclusive, range.zone),
    timeZone: range.zone
  },
  precision: range.precision,
  label: range.label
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
      rule: outcome.range.normalisation ?? BASIS_RULE[outcome.range.basis]
    };
  const suggestion = suggestionFor(outcome, read, now, timeZone);
  return {
    kind: "question",
    reason: outcome.reason,
    words: outcome.span,
    text: questionText(outcome, {
      zone: timeZone,
      now,
      ...(suggestion ? { suggestion } : {})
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
