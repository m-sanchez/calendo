import { conventions, type DayPart } from "./conventions";
import type { Outcome } from "./reader";
import { inZone, localIso, zones } from "./zones";
import type { ExactPeriod, Suggestion } from "./index";

type Asked = Extract<Outcome, { status: "clarify" }>;
type Resolved = Extract<Outcome, { status: "resolved" }>;
type Read = (text: string) => Outcome | undefined;

const DAY_MS = 86_400_000;

const resolved = (outcome: Outcome | undefined): Resolved | undefined =>
  outcome?.status === "resolved" ? outcome : undefined;

const before = (instant: string): string =>
  new Date(Date.parse(instant) - 1).toISOString();

const label = (start: string, end: string, zone: string, hours: boolean) => {
  const format = hours ? "D MMM YYYY HH:mm" : "D MMM YYYY";
  const first = inZone(start, zone).format(format);
  const second = inZone(hours ? end : before(end), zone).format(format);
  return first === second ? first : `${first} to ${second}`;
};

function suggestion(
  start: string | undefined,
  end: string | undefined,
  zone: string,
  hours = false
): Suggestion {
  return {
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    local: {
      ...(start ? { start: localIso(start, zone) } : {}),
      ...(end ? { end: localIso(end, zone) } : {}),
      timeZone: zone
    },
    label:
      start && end
        ? label(start, end, zone, hours)
        : end
          ? `until ${inZone(before(end), zone).format("D MMM YYYY")}`
          : ""
  };
}

function dayStart(instant: string, zone: string, days = 0): string {
  const civil = zones.civilAt(instant, zone);
  const moved = new Date(
    Date.UTC(civil.year, civil.month - 1, civil.day) + days * DAY_MS
  );
  return zones.wholeDays(
    {
      year: moved.getUTCFullYear(),
      month: moved.getUTCMonth() + 1,
      day: moved.getUTCDate()
    },
    {
      year: moved.getUTCFullYear(),
      month: moved.getUTCMonth() + 1,
      day: moved.getUTCDate()
    },
    zone
  ).lower!.instant;
}

/** A clock hour on a day, 24 and up running on; none for an hour that repeats. */
function hourOn(day: string, hour: number, zone: string): string | undefined {
  const civil = zones.civilAt(day, zone);
  const extra = Math.floor(hour / 24);
  const moved = new Date(
    Date.UTC(civil.year, civil.month - 1, civil.day) + extra * DAY_MS
  );
  const result = zones.possibleInstants(
    {
      year: moved.getUTCFullYear(),
      month: moved.getUTCMonth() + 1,
      day: moved.getUTCDate(),
      hour: hour % 24
    },
    zone
  );
  if (result.status === "resolved") return result.instants[0];
  if (result.status === "ambiguous") return undefined;
  if (result.reason !== "nonexistent-local-clock")
    return new Date(Date.parse(day) + hour * 3_600_000).toISOString();
  const wall = Date.UTC(
    moved.getUTCFullYear(),
    moved.getUTCMonth(),
    moved.getUTCDate(),
    hour % 24
  );
  const before = zones.offsetAt(new Date(wall - DAY_MS).toISOString(), zone);
  return new Date(wall - before * 60_000).toISOString();
}

export function optionsFor(asked: Asked, read: Read): ExactPeriod[] {
  if (asked.offered)
    return asked.offered.map(({ label, range }) => ({
      start: range.start,
      end: range.endExclusive,
      local: {
        start: localIso(range.start, range.zone),
        end: localIso(range.endExclusive, range.zone),
        timeZone: range.zone
      },
      precision: range.precision,
      label,
      ...(range.holidays ? { holidays: range.holidays } : {})
    }));
  const periods: ExactPeriod[] = [];
  for (const choice of asked.choices ?? []) {
    const said =
      asked.reason === "bare-hour" || asked.reason === "time-or-date"
        ? choice.replace(
            /\b(1[0-2]):(\d{2})\b/g,
            (_hour, hour: string, minute: string) =>
              `${hour}:${minute}${hour === "12" ? "pm" : "am"}`
          )
        : choice;
    const found = resolved(read(said));
    if (!found) continue;
    periods.push({
      start: found.range.start,
      end: found.range.endExclusive,
      local: {
        start: localIso(found.range.start, found.range.zone),
        end: localIso(found.range.endExclusive, found.range.zone),
        timeZone: found.range.zone
      },
      precision: found.range.precision,
      label: choice,
      ...(found.range.holidays ? { holidays: found.range.holidays } : {})
    });
  }
  return periods;
}

const AROUND_RE =
  /^(?:(?:some\s*time|sometime)\s+)?(?:around|about|roughly|approximately|circa|round|some\s*time(?:\s+(?:in|during))?|sometime(?:\s+(?:in|during))?)\s+(.+)$/i;
const THIRD_RE =
  /^(?:the\s+)?(early|earlier\s+in|beginning\s+of|start\s+of|mid|mid-|middle\s+of|late|later\s+in|end\s+of)\s*-?\s*(.+)$/i;
const OTHER_DAY_RE = /^the\s+other\s+(?:day|night)$/i;
const RECENT_RE = /^(?:recently|lately|of\s+late)$/i;
const EXCLUSION_RE =
  /^(.+?)\s*,?\s+(?:excluding|except(?:\s+for)?|but\s+not|not\s+including|apart\s+from|other\s+than|without|minus|bar)\s+(.+)$/i;
const DAY_PARTS: readonly (readonly [
  RegExp,
  DayPart | "lunchtime" | "business hours",
  string
])[] = [
  [/\blast\s+night\b/i, "night", "yesterday"],
  [/\btonight\b/i, "night", "today"],
  [/\b(?:in\s+the\s+)?mornings?\b/i, "morning", ""],
  [/\b(?:in\s+the\s+)?afternoons?\b/i, "afternoon", ""],
  [/\b(?:in\s+the\s+)?evenings?\b/i, "evening", ""],
  [/\b(?:at\s+|during\s+the\s+)?night\b/i, "night", ""],
  [
    /\b(?:at\s+|over\s+|around\s+)?lunch\s*time\b|\bover\s+lunch\b/i,
    "lunchtime",
    ""
  ],
  [
    /\b(?:during\s+|in\s+)?(?:business|office|working)\s+hours\b/i,
    "business hours",
    ""
  ]
];

const cleanDay = (text: string): string =>
  text
    .replace(/\s+/g, " ")
    .replace(/^(?:on|of|the|,)\s+|\s+(?:on|of|the|,)$/gi, "")
    .trim();

function aroundSuggestion(
  rest: string,
  read: Read,
  now: Date,
  zone: string
): Suggestion | undefined {
  const found = resolved(read(rest));
  if (!found) return undefined;
  const range = found.range;
  if (range.precision === "month" || range.precision === "year")
    return suggestion(range.start, range.endExclusive, zone);
  if (range.precision !== "day" || range.startDay !== range.endDay)
    return undefined;
  const margin = conventions().suggestions.aroundDays;
  const endOfToday = dayStart(now.toISOString(), zone, 1);
  const end = dayStart(range.start, zone, margin + 1);
  return suggestion(
    dayStart(range.start, zone, -margin),
    Date.parse(end) > Date.parse(endOfToday) ? endOfToday : end,
    zone
  );
}

function thirdSuggestion(
  which: string,
  rest: string,
  read: Read,
  zone: string
): Suggestion | undefined {
  const found = resolved(read(rest));
  if (!found || found.range.precision !== "month") return undefined;
  if (found.range.startDay.slice(0, 7) !== found.range.endDay.slice(0, 7))
    return undefined;
  const [first, second] = conventions().suggestions.monthThirds;
  const days = Number(found.range.endDay.slice(8, 10));
  const word = which.toLowerCase();
  const [from, to] = /^(?:early|earlier|beginning|start)/.test(word)
    ? [1, Math.min(first, days)]
    : /^(?:mid|middle)/.test(word)
      ? [first + 1, Math.min(second, days)]
      : [second + 1, days];
  if (from > to) return undefined;
  const start = found.range.start;
  return suggestion(
    dayStart(start, zone, from - 1),
    dayStart(start, zone, to),
    zone
  );
}

function dayPartSuggestion(
  words: string,
  read: Read,
  now: Date,
  zone: string,
  said?: string
): Suggestion | undefined {
  for (const [pattern, part, day] of DAY_PARTS) {
    const found = pattern.exec(words);
    if (!found) continue;
    const rest = cleanDay(
      `${words.slice(0, found.index)} ${day} ${words.slice(found.index + found[0].length)}`
    );
    const named = rest.replace(/^this$/i, "today");
    const dayRead = named ? resolved(read(named)) : undefined;
    if (named && (!dayRead || dayRead.range.precision !== "day"))
      return undefined;
    if (dayRead && dayRead.range.startDay !== dayRead.range.endDay)
      return undefined;
    const start =
      dayRead?.range.start ?? said ?? dayStart(now.toISOString(), zone);
    const [from, to] = conventions().suggestions.dayParts[part];
    const first = hourOn(start, from, zone);
    const last = hourOn(start, to, zone);
    return first && last && last > first
      ? suggestion(first, last, zone, true)
      : undefined;
  }
  return undefined;
}

function exclusionSuggestion(
  words: string,
  read: Read,
  zone: string
): Suggestion | undefined {
  const parts = EXCLUSION_RE.exec(words);
  if (!parts) return undefined;
  const whole = resolved(read(parts[1]));
  const left = resolved(read(parts[2].replace(/^the\s+/i, "")));
  if (!whole || !left) return undefined;
  const [a, b] = [whole.range.start, whole.range.endExclusive].map(Date.parse);
  const [c, d] = [left.range.start, left.range.endExclusive].map(Date.parse);
  if (c <= a && d > a && d < b)
    return suggestion(left.range.endExclusive, whole.range.endExclusive, zone);
  if (c > a && c < b && d >= b)
    return suggestion(whole.range.start, left.range.start, zone);
  return undefined;
}

export function suggestionFor(
  asked: Asked,
  read: Read,
  now: Date,
  zone: string
): Suggestion | undefined {
  const words = asked.span.trim().replace(/[.?!]+$/, "");
  const today = dayStart(now.toISOString(), zone);
  const s = conventions().suggestions;
  switch (asked.reason) {
    case "vague-period":
    case "part-of-period": {
      if (OTHER_DAY_RE.test(words))
        return suggestion(dayStart(today, zone, -s.otherDayDays), today, zone);
      if (RECENT_RE.test(words))
        return suggestion(
          dayStart(today, zone, 1 - s.recentDays),
          dayStart(today, zone, 1),
          zone
        );
      const around = AROUND_RE.exec(words);
      if (around) return aroundSuggestion(around[1], read, now, zone);
      const third = THIRD_RE.exec(words);
      if (third) return thirdSuggestion(third[1], third[2], read, zone);
      return undefined;
    }
    case "part-of-day":
      return dayPartSuggestion(words, read, now, zone, asked.day?.start);
    case "exclusion":
      return exclusionSuggestion(words, read, zone);
    case "from-when": {
      const end =
        /^(?:until|till|til|up\s+to|through|thru|before|by|as\s+of)\s+(.+)$/i.exec(
          words
        );
      const found = resolved(read(end ? `on ${end[1]}` : words));
      if (!found) return undefined;
      const before = end && /^before$/i.test(words.split(/\s+/)[0]);
      return suggestion(
        undefined,
        before ? found.range.start : found.range.endExclusive,
        zone
      );
    }
    default:
      return undefined;
  }
}
