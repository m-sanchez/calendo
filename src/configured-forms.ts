import type { Civil } from "./civil";
import {
  WEEKDAY_NAMES,
  conventions,
  weekStartIndex,
  type FiscalYear
} from "./conventions";
import { NUMBER_WORD, numberOf } from "./lexicon";
import { rewrite, type Correction, type Rewritten } from "./normalise";
import { regExp } from "./pattern";

const MONTH_NAMES = [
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
const DAY_MS = 86_400_000;
const COUNT = `(\\d{1,3}|${NUMBER_WORD})`;
const WORKING = "(?:business|working|work)\\s*days?|workdays?";

const stamp = (civil: Civil): number =>
  Date.UTC(civil.year, civil.month - 1, civil.day);
const civilOf = (value: number): Civil => {
  const date = new Date(value);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate()
  };
};
const shift = (civil: Civil, days: number): Civil =>
  civilOf(stamp(civil) + days * DAY_MS);
const weekday = (civil: Civil): number => new Date(stamp(civil)).getUTCDay();
const dayText = (civil: Civil): string =>
  `${civil.day} ${MONTH_NAMES[civil.month - 1]} ${civil.year}`;
const span = (first: Civil, last: Civil): string =>
  stamp(first) === stamp(last)
    ? dayText(first)
    : `from ${dayText(first)} to ${dayText(last)}`;
const typedRange = (
  source: Rewritten,
  match: RegExpExecArray
): [number, number] => [
  source.starts[match.index] ?? 0,
  source.ends[match.index + match[0].length - 1] ?? 0
];
const countOf = (raw: string): number =>
  /^\d+$/.test(raw) ? Number(raw) : numberOf(raw.toLowerCase());

function workingDayForms(
  source: Rewritten,
  today: Civil,
  corrections: Correction[]
): Rewritten {
  const days = conventions().workingDays;
  if (!days?.length) return source;
  const open = new Set(days.map((day) => WEEKDAY_NAMES.indexOf(day)));
  const working = (civil: Civil) => open.has(weekday(civil));
  const step = (from: Civil, direction: 1 | -1, count: number): Civil => {
    let civil = from;
    for (let found = 0; found < count; ) {
      civil = shift(civil, direction);
      if (working(civil)) found++;
    }
    return civil;
  };
  const names = days
    .map((day) => `${day[0].toUpperCase()}${day.slice(1)}`)
    .join(", ");
  const note = `working days ${names}`;
  const forms: readonly (readonly [
    RegExp,
    (match: RegExpExecArray) => string | undefined
  ])[] = [
    [
      regExp(
        `\\b(?:(?:in|over|for|during)\\s+)?(?:the\\s+)?(?:last|past|previous)\\s+${COUNT}\\s+(?:${WORKING})\\b`,
        "gi"
      ),
      (match) => {
        const count = countOf(match[1]);
        if (!(count >= 1 && count <= 400)) return undefined;
        const last =
          working(today) && conventions().rollingIncludesToday
            ? today
            : step(today, -1, 1);
        return span(step(last, -1, count - 1), last);
      }
    ],
    [
      regExp(
        `\\b(?:(?:in|over|for|during)\\s+)?(?:the\\s+)?next\\s+${COUNT}\\s+(?:${WORKING})\\b`,
        "gi"
      ),
      (match) => {
        const count = countOf(match[1]);
        if (!(count >= 1 && count <= 400)) return undefined;
        return span(step(today, 1, 1), step(today, 1, count));
      }
    ],
    [
      regExp(`\\b${COUNT}\\s+(?:${WORKING})\\s+ago\\b`, "gi"),
      (match) => {
        const count = countOf(match[1]);
        return count >= 1 && count <= 400
          ? dayText(step(today, -1, count))
          : undefined;
      }
    ],
    [
      regExp(
        `\\b(?:in\\s+${COUNT}\\s+(?:${WORKING})|${COUNT}\\s+(?:${WORKING})\\s+from\\s+(?:now|today))\\b`,
        "gi"
      ),
      (match) => {
        const count = countOf(match[1] ?? match[2]);
        return count >= 1 && count <= 400
          ? dayText(step(today, 1, count))
          : undefined;
      }
    ],
    [
      regExp(
        `\\b(?:the\\s+)?(last|previous|prior|next|following)\\s+(?:${WORKING})\\b`,
        "gi"
      ),
      (match) =>
        dayText(step(today, /^(?:next|following)$/i.test(match[1]) ? 1 : -1, 1))
    ],
    [
      /\b(?:the\s+)?(this|current|last|previous|next)\s+(?:working|work|business)\s*weeks?\b/gi,
      (match) => {
        const which = match[1].toLowerCase();
        const offset =
          which === "next"
            ? 7
            : which === "last" || which === "previous"
              ? -7
              : 0;
        const start = shift(
          today,
          offset - ((weekday(today) - weekStartIndex() + 7) % 7)
        );
        const week = Array.from({ length: 7 }, (_, index) =>
          shift(start, index)
        );
        const open = week.filter(working);
        return open.length ? span(open[0], open[open.length - 1]) : undefined;
      }
    ]
  ];
  let result = source;
  for (const [pattern, replace] of forms)
    result = rewrite(result, pattern, (match) => {
      const replacement = replace(match);
      if (replacement !== undefined)
        corrections.push({
          from: match[0],
          to: `${replacement}, ${note}`,
          counted: typedRange(result, match)
        });
      return replacement;
    });
  return result;
}

function fiscalStart(fiscal: FiscalYear, beginYear: number): Civil {
  return {
    year: beginYear,
    month: fiscal.startMonth,
    day: fiscal.startDay ?? 1
  };
}

function fiscalText(fiscal: FiscalYear, first: Civil, months: number): string {
  const total = first.month - 1 + months;
  const after = {
    year: first.year + Math.floor(total / 12),
    month: (total % 12) + 1,
    day: first.day
  };
  const last = shift(after, -1);
  if ((fiscal.startDay ?? 1) === 1) {
    const firstMonth = `${MONTH_NAMES[first.month - 1]} ${first.year}`;
    const lastMonth = `${MONTH_NAMES[last.month - 1]} ${last.year}`;
    return firstMonth === lastMonth
      ? `in ${firstMonth}`
      : `from ${firstMonth} to ${lastMonth}`;
  }
  return span(first, last);
}

function fiscalForms(
  source: Rewritten,
  today: Civil,
  corrections: Correction[]
): Rewritten {
  const fiscal = conventions().fiscalYear;
  if (!fiscal) return source;
  const startDay = fiscal.startDay ?? 1;
  const januaryFirst = fiscal.startMonth === 1 && startDay === 1;
  const byEnd = (fiscal.named ?? "end-year") === "end-year" && !januaryFirst;
  const currentBegin =
    today.month > fiscal.startMonth ||
    (today.month === fiscal.startMonth && today.day >= startDay)
      ? today.year
      : today.year - 1;
  const beginOfNamed = (name: number) => (byEnd ? name - 1 : name);
  const yearOf = (raw: string) =>
    raw.length === 2 ? 2000 + Number(raw) : Number(raw);
  const quarterStart = (begin: number, quarter: number): Civil => {
    const months = fiscal.startMonth - 1 + 3 * quarter;
    return {
      year: begin + Math.floor(months / 12),
      month: (months % 12) + 1,
      day: startDay
    };
  };
  const currentQuarter = (() => {
    for (let quarter = 3; quarter >= 0; quarter--)
      if (stamp(quarterStart(currentBegin, quarter)) <= stamp(today))
        return quarter;
    return 0;
  })();
  const yearText = (begin: number) =>
    fiscalText(fiscal, fiscalStart(fiscal, begin), 12);
  const quarterText = (begin: number, quarter: number) => {
    const index = begin * 4 + quarter;
    const first = quarterStart(Math.floor(index / 4), index % 4);
    return fiscalText(fiscal, first, 3);
  };
  const ordinal = (raw: string) =>
    ["first", "second", "third", "fourth"].indexOf(raw.toLowerCase()) >= 0
      ? ["first", "second", "third", "fourth"].indexOf(raw.toLowerCase())
      : Number(raw[0]) - 1;
  const relative = (raw: string | undefined) =>
    /^(?:last|previous|prior)$/i.test(raw ?? "")
      ? -1
      : /^next$/i.test(raw ?? "")
        ? 1
        : 0;
  const note = `fiscal years start on ${startDay} ${MONTH_NAMES[fiscal.startMonth - 1]}${
    januaryFirst ? "" : `, named by the year they ${byEnd ? "end" : "start"}`
  }`;
  const KIND = "(?:fiscal|financial|tax)";
  const FY =
    "(?:FY|fiscal\\s+year|financial\\s+year|tax\\s+year)\\s*['’]?(\\d{4}|\\d{2})(?![/–-]\\d)";
  const forms: readonly (readonly [
    RegExp,
    (match: RegExpExecArray) => string | undefined,
    boolean?
  ])[] = [
    [
      regExp(`\\b(?:Q([1-4])\\s+${FY}|${FY}\\s+Q([1-4]))\\b`, "gi"),
      (match) =>
        quarterText(
          beginOfNamed(yearOf(match[2] ?? match[3])),
          Number(match[1] ?? match[4]) - 1
        )
    ],
    [
      regExp(`\\b${KIND}\\s+Q([1-4])(?:\\s+(?:of\\s+)?${FY})?\\b`, "gi"),
      (match) =>
        quarterText(
          match[2] ? beginOfNamed(yearOf(match[2])) : currentBegin,
          Number(match[1]) - 1
        )
    ],
    [
      regExp(
        `\\b(?:the\\s+)?(first|second|third|fourth|1st|2nd|3rd|4th)\\s+${KIND}\\s+quarter(?:\\s+of\\s+${FY})?\\b`,
        "gi"
      ),
      (match) =>
        quarterText(
          match[2] ? beginOfNamed(yearOf(match[2])) : currentBegin,
          ordinal(match[1])
        )
    ],
    [
      regExp(
        `\\b(?:the\\s+)?(this|current|last|previous|prior|next)\\s+${KIND}\\s+quarter\\b`,
        "gi"
      ),
      (match) => quarterText(currentBegin, currentQuarter + relative(match[1])),
      true
    ],
    [
      regExp(
        `\\b(?:${KIND}\\s+year|FY)\\s*(?:to\\s+date|-?TD)\\b|\\bFYTD\\b`,
        "gi"
      ),
      () => `from ${dayText(fiscalStart(fiscal, currentBegin))} to now`
    ],
    [
      regExp(
        `\\b(?:the\\s+)?(this|current|last|previous|prior|next)\\s+${KIND}\\s+year\\b`,
        "gi"
      ),
      (match) => yearText(currentBegin + relative(match[1])),
      true
    ],
    [
      regExp(`\\b${FY}\\b`, "gi"),
      (match) => yearText(beginOfNamed(yearOf(match[1])))
    ]
  ];
  let result = source;
  for (const [pattern, replace, fromNow] of forms)
    result = rewrite(result, pattern, (match) => {
      const replacement = replace(match);
      if (replacement !== undefined)
        corrections.push({
          from: match[0],
          to: `${replacement}, ${note}`,
          ...(fromNow ? { counted: typedRange(result, match) } : {})
        });
      return replacement;
    });
  return result;
}

/** Working-day and fiscal forms, read only when those conventions are set. */
export function configuredForms(
  source: Rewritten,
  today: Civil,
  corrections: Correction[]
): Rewritten {
  return fiscalForms(
    workingDayForms(source, today, corrections),
    today,
    corrections
  );
}
