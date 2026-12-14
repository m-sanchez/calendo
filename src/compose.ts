/** Composed forms: a length related to an anchor, or one anchor to another. */
import moment from "moment-timezone/moment-timezone";
import { weekStartIndex } from "./conventions";
import { inZone, startOfUnit } from "./zones";
import {
  FUNCTION_WORD,
  GOING_ON,
  LASTING_THING,
  MONTH,
  NUMBER_WORD,
  ORDINAL_WORDS,
  TIME_AHEAD,
  WD,
  numberOf
} from "./lexicon";
import { partOf, regExp } from "./pattern";

export type Grain = "second" | "minute" | "day" | "week" | "month" | "year";

export interface Span {
  readonly lower: string;
  readonly upper: string;
  readonly precision: Grain;
  /** Read from parts, not by one of the reader's own rules. */
  readonly composed?: boolean;
}

export interface Composed extends Span {
  readonly start: number;
  readonly end: number;
  readonly rule: string;
}

export interface ComposeHost {
  readonly zone: string;
  readonly clock: Date;
  /** This text is itself a part of a composed form. */
  readonly nested: boolean;
  /** Expressions the reader found in this text, and whether it read them. */
  readonly hints: readonly {
    readonly start: number;
    readonly end: number;
    readonly read: boolean;
  }[];
  /** Where the reader finds expressions in another text. */
  readonly spans: (
    text: string
  ) => readonly { readonly start: number; readonly end: number }[];
  /** Where the range in view starts. */
  readonly viewStart?: string;
  /** One expression standing alone, read whole by the reader. */
  readonly alone: (text: string, after?: string) => Span | undefined;
  /** Charges work done; throws a CalendoError once a read has done too much. */
  readonly spend: (units?: number) => void;
}

type Unit =
  | "second"
  | "minute"
  | "hour"
  | "day"
  | "week"
  | "month"
  | "quarter"
  | "year";

interface Length {
  readonly parts: readonly { readonly count: number; readonly unit: Unit }[];
  readonly unit: Unit;
  readonly whole: boolean;
  /** One unit with no count: "the month starting", "the year ending". */
  readonly bare: boolean;
}

interface Anchor extends Span {
  readonly start: number;
  readonly end: number;
  readonly kind: "instant" | "day" | "period";
  /** The start or the end of a period, named as such. */
  readonly edge?: "start" | "end";
  /** The precision of the period whose edge this is. */
  readonly edged?: Grain;
  /** The request clock itself. */
  readonly now?: boolean;
}

const UNIT =
  "(?:seconds?|minutes?|hours?|days?|weeks?|months?|quarters?|years?)";
const SMALL_UNIT = "(?:seconds?|minutes?|hours?)";
const ONE_UNIT = "(?:second|minute|hour|day|week|month|quarter|year)";
const QUAL =
  "(?:(?:full|complete|whole|calendar|entire|straight|consecutive|clear|clock)\\s+){0,3}";
const AMOUNT = `(?:\\d{1,4}|half\\s+an?|(?:an?\\s+)?quarter\\s+of\\s+an?|${NUMBER_WORD})`;
const TAIL = `(?:\\s+and\\s+a\\s+(?:half|quarter)|,?\\s+and\\s+${AMOUNT}(?:\\s+|-)${UNIT})*`;
const COUNTED_TAIL = `(?:\\s+and\\s+a\\s+(?:half|quarter)|,?\\s+(?:and\\s+)?${AMOUNT}(?:\\s+|-)${UNIT})*`;
const LENGTH = `${AMOUNT}(?:\\s+|-)${QUAL}${UNIT}${COUNTED_TAIL}`;
const SMALL_LENGTH = `${AMOUNT}(?:\\s+|-)${QUAL}${SMALL_UNIT}${COUNTED_TAIL}`;
const ADJECTIVE =
  "(?:(?:most\\s+recent|last|past|previous|final|first|next|whole|full|entire)\\s+)?";
/** A length, or after "the" a unit alone: "the hour that finished at noon". */
const SIZE = `(?:${LENGTH}|(?<=\\bthe\\s+${ADJECTIVE})${QUAL}${ONE_UNIT}${TAIL})`;
const START = "(?<![\\w/.:-])";
const LEAD = "(?:(?:for|during|in|over|across|within|throughout|take|of)\\s+)?";
const ARTICLE = "(?:(?:the|an?|that|this)\\s+)?";
const NOUN_WORD =
  "(?:(?:long\\s+)?(?:window|slice|span|period|block|stretch|chunk|interval|slot)\\b)";
/** Up to two words that say what a span is: "accounting period", "fiscal year". */
const KIND = `(?:(?!(?:${FUNCTION_WORD}|last|next|past|previous|coming|current|first|final|starting|beginning|commencing|ending|counted|counting|immediately|right|directly|just|straight)\\b)[a-z][a-z-]*\\s+){0,2}`;
const NOUN = `(?:(?:${NOUN_WORD}|(?:long\\s+)?${KIND}${LASTING_THING})\\b(?:\\s+of\\s+(?!the\\s+(?:start|end|beginning)\\b)[^,.;?!]{1,40}?)?\\s+)?`;
const CLOSE =
  "(?:immediately\\s+|right\\s+|directly\\s+|just\\s+|straight\\s+)";
const ORDINAL = `(?:\\d{1,2}(?:st|nd|rd|th)|(?:twenty|thirty)[\\s-](?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)|${Object.keys(ORDINAL_WORDS).join("|")})`;
const FIRST = "first|1st|opening|initial|earliest";
const NTH_DAY =
  "first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|final";
const WEEKDAY_STARTS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const LAST = "last|final|closing|latest";

const MONTH_ALONE_RE = regExp(
  `^(?:the\\s+month\\s+of\\s+)?(${MONTH})\\.?$`,
  "i"
);
const MONTH_STARTS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec"
];
const TIMED_RE = regExp(
  `\\d|\\b(?:${MONTH}|${WD}|now|today|yesterday|tomorrow|tonight|noon|midnight|morning|afternoon|evening|night|day|date|week|weekend|fortnight|month|quarter|year|hour|minute|second|moment|time|start|beginning|end|close|one|then|christmas|easter|eid|ramadan|eve)`,
  "i"
);

/** Each form's pattern, made once. */
const PATTERNS = new Map<string, RegExp>();
const MONTH_NO_YEAR_RE = regExp(
  `^(?!.*(?:\\d{4}|['’]\\d{2}\\b|\\b(?:years?|ago|last|this|next|previous|coming|yesterday|today|tomorrow|tonight|now|week(?:end)?)\\b)).*\\b${MONTH}\\b`,
  "i"
);
const YEAR_NAMED_RE =
  /(?:^|\s)(?:(?:19|20)\d{2}|['’]\d{2})(?![\w:-])|\b(?:(?:last|this|next|previous)\s+year|years?\s+ago|year\s+before\s+last)\b/i;
const AFTER_END_RE =
  /,?\s+(?:(?:and|but)\s+(?:also\s+|still\s+)?(before)|(?:and\s+)?(?:right\s+)?(?:up\s+)?(?:until|till|through|thru))\s+/gi;
/** The dots of "a.m." and "p.m." do not end a clause. */
const CLAUSE_STOP_RE = /[;?!]|:(?=\s)|(?<!\b[ap]\.\s?m)\.(?=\s|$)/gi;
const SPACE_RE = /\s/;
const isSpace = (mark: string | undefined): boolean =>
  mark !== undefined && SPACE_RE.test(mark);

function wordEnds(text: string, count: number): number[] {
  const ends: number[] = [];
  const pattern = /\S(?=\s|$)/g;
  for (let found = pattern.exec(text); found; found = pattern.exec(text)) {
    ends.push(found.index + 1);
    if (ends.length === count) break;
  }
  return ends;
}

function wordStarts(text: string, count: number): number[] {
  const starts: number[] = [];
  for (let at = text.length - 1; at >= 0 && starts.length < count; at--)
    if (!isSpace(text[at]) && (at === 0 || isSpace(text[at - 1])))
      starts.unshift(at);
  return starts;
}

const UNIT_ORDER: readonly Unit[] = [
  "second",
  "minute",
  "hour",
  "day",
  "week",
  "month",
  "quarter",
  "year"
];
const unitOf = (raw: string): Unit =>
  raw.toLowerCase().replace(/s$/, "") as Unit;
/** Ends on year edges give year, on month or year edges month, others day. */
const boundary = (first: Anchor, second: Anchor): Grain => {
  const [one, two] = [first, second].map((anchor) =>
    anchor.edged === "week"
      ? "day"
      : (anchor.edged ?? (anchor.kind === "instant" ? "day" : anchor.precision))
  );
  if (one === two) return one;
  return [one, two].every((grain) => grain === "month" || grain === "year")
    ? "month"
    : "day";
};
const small = (unit: Unit): boolean =>
  unit === "second" || unit === "minute" || unit === "hour";

function lengthOf(raw: string): Length | undefined {
  const parts: { count: number; unit: Unit }[] = [];
  const pattern = regExp(
    `(?:(${AMOUNT})(?:\\s+|-))?(${QUAL})(${UNIT})|\\band\\s+a\\s+(half|quarter)\\b`,
    "gi"
  );
  let whole = false;
  let counted = 0;
  for (const match of raw.matchAll(pattern)) {
    if (match[4]) {
      const last = parts[parts.length - 1];
      if (!last) return undefined;
      parts.push({ count: match[4] === "half" ? 0.5 : 0.25, unit: last.unit });
      continue;
    }
    const amount = (match[1] ?? "").toLowerCase();
    if (amount) counted++;
    const count = !amount
      ? 1
      : /^half/.test(amount)
        ? 0.5
        : /quarter/.test(amount)
          ? 0.25
          : numberOf(amount);
    if (!(count > 0)) return undefined;
    whole ||= /\S/.test(match[2]);
    parts.push({ count, unit: unitOf(match[3]) });
  }
  const exact: { count: number; unit: Unit }[] = [];
  for (const { count, unit } of parts) {
    if (Number.isInteger(count)) exact.push({ count, unit });
    else if (unit === "hour") exact.push({ count: count * 60, unit: "minute" });
    else if (unit === "minute")
      exact.push({ count: count * 60, unit: "second" });
    else if (unit === "day") exact.push({ count: count * 24, unit: "hour" });
    else if (unit === "year") exact.push({ count: count * 12, unit: "month" });
    else return undefined;
  }
  if (!exact.length || exact.some(({ count }) => !Number.isInteger(count)))
    return undefined;
  const unit = exact.reduce<Unit>(
    (least, part) =>
      UNIT_ORDER.indexOf(part.unit) < UNIT_ORDER.indexOf(least)
        ? part.unit
        : least,
    "year"
  );
  return {
    parts: exact,
    unit,
    whole,
    bare: parts.length === 1 && counted === 0
  };
}

const ordinalOf = (raw: string): number => {
  const text = raw.toLowerCase();
  if (/^\d/.test(text)) return Number.parseInt(text, 10);
  const [first, second] = text.split(/[\s-]+/);
  return second
    ? (first === "twenty" ? 20 : 30) + (ORDINAL_WORDS[second] ?? Number.NaN)
    : (ORDINAL_WORDS[first] ?? Number.NaN);
};

class Composer {
  private taken: Composed[] = [];

  constructor(
    private readonly text: string,
    private readonly host: ComposeHost
  ) {}

  private at(instant: string): moment.Moment {
    return inZone(instant, this.host.zone);
  }

  private move(instant: string, length: Length, sign: 1 | -1): string {
    const moved = this.at(instant);
    for (const { count, unit } of length.parts) moved.add(sign * count, unit);
    return moved.toISOString();
  }

  private midnight(instant: string): boolean {
    const local = this.at(instant);
    return (
      local.hour() === 0 &&
      local.minute() === 0 &&
      local.second() === 0 &&
      local.millisecond() === 0
    );
  }

  /** Whole weeks, months or years only when the window is said in whole units. */
  private grain(
    lower: string,
    upper: string,
    unit: Unit,
    whole: boolean,
    seconds = false
  ): Grain {
    if (unit === "second" || seconds) return "second";
    if (small(unit) || !this.midnight(lower) || !this.midnight(upper))
      return "minute";
    if (!whole) return "day";
    const first = this.at(lower);
    const last = this.at(upper);
    if (unit === "year" && first.dayOfYear() === 1 && last.dayOfYear() === 1)
      return "year";
    if (
      (unit === "month" || unit === "quarter" || unit === "year") &&
      first.date() === 1 &&
      last.date() === 1
    )
      return "month";
    return unit === "week" && first.day() === weekStartIndex() ? "week" : "day";
  }

  private span(
    lower: string,
    upper: string,
    precision: Grain,
    from: number,
    to: number,
    rule: string
  ): Composed | undefined {
    const first = Date.parse(lower);
    if (!(first < Date.parse(upper))) return undefined;
    const year = new Date(first).getUTCFullYear();
    if (year < 1900 || year > 2100) return undefined;
    return { lower, upper, precision, start: from, end: to, rule };
  }

  private kindOf(found: Span): Anchor["kind"] {
    const length = Date.parse(found.upper) - Date.parse(found.lower);
    if (found.precision === "minute" || found.precision === "second")
      return length <= 60_000 ? "instant" : "period";
    return found.precision === "day" &&
      this.at(found.lower).add(1, "day").toISOString() === found.upper
      ? "day"
      : "period";
  }

  private clauseEnd(from: number): number {
    CLAUSE_STOP_RE.lastIndex = from;
    const stop = CLAUSE_STOP_RE.exec(this.text);
    return stop ? stop.index : this.text.length;
  }

  private read(piece: string, after?: string): Span | undefined {
    const text = piece.trim();
    if (!TIMED_RE.test(text)) return undefined;
    const later = after ? this.laterMonth(text, after) : undefined;
    if (later) return this.host.alone(later, after);
    return (
      this.host.alone(text, after) ??
      (/^(?:(?:19|20)\d{2}\b|[a-z]{3,9}\b(?:\s+(?:19|20)\d{2})?$)/i.test(text)
        ? this.host.alone(`in ${text}`, after)
        : undefined)
    );
  }

  /** A month ending a range is the first such month from the start, if begun. */
  private laterMonth(text: string, after: string): string | undefined {
    const month = MONTH_ALONE_RE.exec(text);
    if (!month) return undefined;
    const begins = this.at(after);
    const today = this.at(this.host.clock.toISOString());
    const index = MONTH_STARTS.indexOf(month[1].slice(0, 3).toLowerCase());
    const year = begins.year() + (index < begins.month() ? 1 : 0);
    return year * 12 + index <= today.year() * 12 + today.month()
      ? `in ${month[1]} ${year}`
      : undefined;
  }

  /** The longest run of words from a position that reads whole alone. */
  private readFrom(
    from: number,
    after?: string,
    to?: number
  ): Anchor | undefined {
    const region = this.text.slice(from, to ?? this.clauseEnd(from));
    partOf(region, this.text);
    const word = wordEnds(region, 7);
    const hinted = this.host.hints
      .filter((hint) => hint.start >= from && hint.start - from <= 4)
      .map((hint) => hint.end - from);
    if (!hinted.length && to === undefined)
      this.host.spend(Math.ceil(region.length / 64));
    const local =
      hinted.length || to !== undefined
        ? []
        : this.host
            .spans(region)
            .filter((found) => found.start <= 4)
            .map((found) => found.end);
    const ends = (
      to !== undefined
        ? [region.length]
        : [...new Set([...hinted, ...local, ...word.slice(0, 7).reverse()])]
    ).filter((end) => end > 0 && end <= region.length);
    for (const end of ends) {
      const piece = region.slice(0, end).replace(/[,.]+$/, "");
      if (
        !piece.trim() ||
        /(?:^|\s)(?:the|of|at|on|in|to|an?|and|from|for|by|until|till|through)$/i.test(
          piece
        )
      )
        continue;
      if (
        to === undefined &&
        /\s(?:to|through|thru|until|till|and|plus|then)\s|\s[-–&+]\s/i.test(
          piece
        )
      )
        continue;
      if (
        /(?<![\d:./-])\d{1,3}$/.test(piece) &&
        /^\s+(?:times?|calls?|sms|messages?|texts?|contacts?|people|records?)\b/i.test(
          region.slice(end)
        )
      )
        return undefined;
      const found = this.read(piece, after);
      if (found)
        return {
          ...found,
          start: from + (piece.length - piece.trimStart().length),
          end: from + piece.length,
          kind: this.kindOf(found)
        };
    }
    return undefined;
  }

  /** The longest run of words ending at a position that reads whole alone. */
  private readBefore(to: number): Anchor | undefined {
    let floor = 0;
    for (let at = to - 1; at >= 0; at--) {
      const mark = this.text[at];
      if (
        mark === ";" ||
        mark === "?" ||
        mark === "!" ||
        ((mark === ":" || mark === ".") &&
          at + 1 < to &&
          isSpace(this.text[at + 1]))
      ) {
        floor = at + 1;
        break;
      }
    }
    let end = to;
    while (
      end > floor &&
      (this.text[end - 1] === "," || isSpace(this.text[end - 1]))
    )
      end--;
    const region = this.text.slice(floor, end);
    const hinted = this.host.hints
      .filter(
        (hint) => hint.start >= floor && hint.end <= floor + region.length + 1
      )
      .map((hint) => hint.start - floor);
    const word = wordStarts(region, 7);
    for (const start of [...new Set([...hinted, ...word])].sort(
      (a, b) => a - b
    )) {
      const piece = region.slice(start);
      if (!piece.trim() || /^(?:and|or|but|then|so|also)\b/i.test(piece))
        continue;
      const found = this.anchor(
        floor + start,
        undefined,
        undefined,
        floor + region.length
      );
      if (found?.end === floor + region.length)
        return { ...found, start: floor + start };
    }
    return undefined;
  }

  /** A clock before a length, its day after: "20:00 for 90 minutes yesterday". */
  private readAround(to: number, from: number): Anchor | undefined {
    let last = to;
    while (last > 0 && isSpace(this.text[last - 1])) last--;
    let start = last;
    while (start > 0 && !isSpace(this.text[start - 1])) start--;
    if (start === last) return undefined;
    const clock = this.text.slice(start, last);
    const region = this.text.slice(from, this.clauseEnd(from));
    const ends = wordEnds(region, 5).reverse();
    for (const end of ends) {
      const found = this.read(`${clock} ${region.slice(0, end).trim()}`);
      if (found)
        return {
          ...found,
          start,
          end: from + end,
          kind: this.kindOf(found)
        };
    }
    return undefined;
  }

  /** Now, an edge of a period, or what the reader reads alone. */
  private anchor(
    from: number,
    unit?: Unit,
    after?: string,
    to?: number
  ): Anchor | undefined {
    this.host.spend();
    const lead = /^\s*(?:(?:at|on|exactly|precisely|just|right)\s+)*/i.exec(
      this.text.slice(from)
    );
    const start = from + (lead?.[0].length ?? 0);
    const rest = this.text.slice(start);
    const now = /^(?:right\s+)?now\b(?:\s+today\b)?/i.exec(rest);
    if (now) {
      const instant = this.host.clock.toISOString();
      return {
        lower: instant,
        upper: instant,
        precision: "minute",
        start,
        end: start + now[0].length,
        kind: "instant",
        now: true
      };
    }
    const here = regExp(`^this\\s+(?:one|(${ONE_UNIT}))\\b`, "i").exec(rest);
    const named = here?.[1] ? unitOf(here[1]) : unit;
    if (here && named && !small(named)) {
      const first = startOfUnit(this.at(this.host.clock.toISOString()), named);
      return {
        lower: first.toISOString(),
        upper: first.clone().add(1, named).toISOString(),
        precision:
          named === "week" || named === "year" || named === "day"
            ? named
            : "month",
        start,
        end: start + here[0].length,
        kind: named === "day" ? "day" : "period"
      };
    }
    const back = after
      ? regExp(
          `^(?:(?<same>that(?:\\s+same)?|the\\s+same)|(?:the\\s+)?(?:following|next))\\s+(?:(?<wd>${WD})|(?<day>day))\\b`,
          "i"
        ).exec(rest)
      : null;
    if (back && after) {
      const day = this.at(after).startOf("day");
      if (!back.groups?.same) day.add(1, "day");
      if (back.groups?.wd) {
        const wanted = moment().day(back.groups.wd).day();
        while (day.day() !== wanted) day.add(1, "day");
      }
      return {
        lower: day.toISOString(),
        upper: day.clone().add(1, "day").toISOString(),
        precision: "day",
        start,
        end: start + back[0].length,
        kind: "day"
      };
    }
    const edge =
      /^(?:the\s+)?(?:very\s+)?(?:(midnight)\s+(?:at\s+)?(?:the\s+)?)?(start|beginning|end|close)\s+of\s+(?:the\s+)?/i.exec(
        rest
      ) ?? /^(midnight)\s+(start|end)ing\s+(?:on\s+)?(?:the\s+)?/i.exec(rest);
    if (edge) {
      const inner = this.anchor(start + edge[0].length, unit, after, to);
      if (!inner || inner.kind === "instant") return undefined;
      const instant = /^(?:start|beginning)$/i.test(edge[2])
        ? inner.lower
        : inner.upper;
      return {
        lower: instant,
        upper: instant,
        precision: edge[1] ? "minute" : "day",
        start,
        end: inner.end,
        kind: "instant",
        ...(edge[1]
          ? {}
          : {
              edge: instant === inner.lower ? "start" : "end",
              edged: inner.precision
            })
      };
    }
    return this.readFrom(start, after, to);
  }

  /** The reader's own rules already read this stretch as one period. */
  private covered(from: number, to: number): boolean {
    return this.host.hints.some(
      (hint) => hint.read && hint.start <= from && hint.end >= to
    );
  }

  private each(
    source: string,
    build: (match: RegExpExecArray, end: number) => Composed | undefined
  ): void {
    let pattern = PATTERNS.get(source);
    if (!pattern) PATTERNS.set(source, (pattern = regExp(source, "gi")));
    for (const match of this.text.matchAll(pattern)) {
      const entry = build(match, match.index + match[0].length);
      if (entry) this.adopt(entry);
    }
  }

  /** A form that holds an earlier one whole takes its place. */
  private adopt(entry: Composed): void {
    const over = this.taken.filter(
      (other) => entry.start < other.end && other.start < entry.end
    );
    if (
      over.some(
        (other) =>
          other.start < entry.start ||
          other.end > entry.end ||
          (other.start === entry.start && other.end === entry.end)
      )
    )
      return;
    this.taken = [
      ...this.taken.filter((other) => !over.includes(other)),
      entry
    ];
  }

  /** A window in whole units snaps to the edge of the unit holding the anchor. */
  private snapped(
    anchor: Anchor,
    length: Length,
    side: "lower" | "upper"
  ): string {
    const instant = anchor[side];
    if (!length.whole || small(length.unit) || length.unit === "day")
      return instant;
    const edge = startOfUnit(this.at(instant), length.unit);
    return edge.toISOString() === instant || side === "lower"
      ? edge.toISOString()
      : edge.add(1, length.unit).toISOString();
  }

  private window(
    lower: string,
    upper: string,
    length: Length,
    anchor: Anchor,
    from: number,
    to: number,
    rule: string
  ): Composed | undefined {
    return this.span(
      lower,
      upper,
      this.grain(
        lower,
        upper,
        length.unit,
        length.whole ||
          (length.bare && length.unit !== "week" && anchor.kind !== "day") ||
          anchor.kind === "period",
        anchor.precision === "second"
      ),
      from,
      to,
      rule
    );
  }

  private windowsEnding(): void {
    const included = `ending(?:\\s+(?:at|on|with))?|ended|finishing|finished|(?:that|which)\\s+(?:ended|finished|ends|finishes)(?:\\s+(?:at|on|with))?|up\\s+to\\s+and\\s+including|up\\s+to|until|till|(?<=\\b${LASTING_THING}\\s+)(?:to|through|thru)`;
    const excluded = `leading\\s+up\\s+to|running\\s+up\\s+to|${CLOSE}?(?:before|preceding|prior\\s+to)`;
    this.each(
      `${START}${LEAD}(?<the>${ARTICLE})${ADJECTIVE}(?<len>${SIZE})\\s+${NOUN}(?:(?<in>${included})|(?<out>${excluded}))\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const length = lengthOf(groups.len ?? "");
        if (!length) return undefined;
        const marked =
          /^(?:the|that|this)\b/i.test(groups.the ?? "") ||
          /\b(?:last|past|previous|final|first|next|recent)\s+$/i.test(
            this.text.slice(0, match.index + match[0].indexOf(groups.len ?? ""))
          );
        if (/^(?:before|prior\s+to)$/i.test(groups.out ?? "") && !marked)
          return undefined;
        const anchor = this.anchor(end, length.unit);
        if (!anchor) return undefined;
        if (small(length.unit) && anchor.kind !== "instant") return undefined;
        if (!small(length.unit) && anchor.now) return undefined;
        const stop =
          anchor.kind === "instant" || groups.out
            ? this.snapped(anchor, length, "lower")
            : anchor.upper;
        return this.window(
          this.move(stop, length, -1),
          stop,
          length,
          anchor,
          match.index,
          anchor.end,
          groups.out && anchor.kind !== "instant"
            ? "that length up to the day named, which is not included"
            : "exactly that length back from the end named"
        );
      }
    );
  }

  private unitsContaining(): void {
    this.each(
      `${START}(?:the\\s+)?(?<unit>week|month|quarter|year)\\s+(?:containing|(?:that|which)\\s+contains)\\s+`,
      (match, end) => {
        const unit = unitOf(match.groups?.unit ?? "");
        const anchor = this.anchor(end, "day");
        if (!anchor || anchor.kind !== "day") return undefined;
        const first = startOfUnit(this.at(anchor.lower), unit);
        return this.span(
          first.toISOString(),
          first.clone().add(1, unit).toISOString(),
          unit === "week" || unit === "year" ? unit : "month",
          match.index,
          anchor.end,
          `the ${unit} that contains it`
        );
      }
    );
  }

  private windowsStarting(): void {
    const from =
      "starting|beginning|commencing|counted\\s+from|counting\\s+from|from|(?:that|which)\\s+(?:started|began|starts|begins)";
    const after = `${CLOSE}?(?:after|following)`;
    this.each(
      `${START}${LEAD}(?<the>${ARTICLE})${ADJECTIVE}(?<len>${SIZE})\\s+(?<noun>${NOUN})(?:(?<from>${from})(?:\\s+(?:at|on|with|from))?|(?<after>${after}))\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const length = lengthOf(groups.len ?? "");
        if (!length) return undefined;
        const marked =
          /^(?:the|that|this)\b/i.test(groups.the ?? "") ||
          /^(?:immediately|right|directly|just|straight)/i.test(
            groups.after ?? ""
          ) ||
          /\b(?:last|past|previous|final|first|next|recent)\s+$/i.test(
            this.text.slice(0, match.index + match[0].indexOf(groups.len ?? ""))
          );
        if (groups.after && !marked) return undefined;
        const anchor = this.anchor(end, length.unit);
        if (!anchor) return undefined;
        if (small(length.unit) && anchor.kind !== "instant") return undefined;
        if (
          /^from$/i.test(groups.from ?? "") &&
          !groups.noun &&
          !small(length.unit) &&
          /^\s*(?:(?:right\s+)?now|today)\b/i.test(this.text.slice(end))
        )
          return undefined;
        const go =
          groups.after && anchor.kind !== "instant"
            ? this.snapped(anchor, length, "upper")
            : anchor.lower;
        return this.window(
          go,
          this.move(go, length, 1),
          length,
          anchor,
          match.index,
          anchor.end,
          "exactly that length from the start named"
        );
      }
    );
  }

  /** A day or a longer period and that many more units next to it. */
  private widened(
    anchor: Anchor,
    length: Length,
    forward: boolean,
    from: number,
    to: number
  ): Composed | undefined {
    const lower = forward ? anchor.lower : this.move(anchor.lower, length, -1);
    const upper = forward ? this.move(anchor.upper, length, 1) : anchor.upper;
    return this.span(
      lower,
      upper,
      this.grain(lower, upper, length.unit, false),
      from,
      to,
      "the period named and that many more units next to it"
    );
  }

  private windowsAroundAnchor(): void {
    this.each(
      `${START}(?:(?:for|during|in|over|across|throughout)\\s+)?(?:within\\s+(?<within>${LENGTH})\\s+of(?!\\s+(?:now|today|tonight|the\\s+present)\\b)|(?<side>${LENGTH})\\s+(?:(?:on\\s+)?(?:either|each|both)\\s+sides?\\s+of|before\\s+and\\s+after)|${ARTICLE}(?<span>${LENGTH})\\s+(?:${NOUN_WORD}\\s+)?(?:centred|centered|centring|centering)\\s+(?:on|around|at))\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const length = lengthOf(
          groups.within ?? groups.side ?? groups.span ?? ""
        );
        const anchor = length && this.anchor(end, length.unit);
        if (!length || !anchor) return undefined;
        if (small(length.unit) && anchor.kind !== "instant") return undefined;
        if (groups.span) {
          if (anchor.kind !== "instant") return undefined;
          const point = Date.parse(anchor.lower);
          const half =
            (Date.parse(this.move(anchor.lower, length, 1)) - point) / 2;
          return this.window(
            new Date(point - half).toISOString(),
            new Date(point + half).toISOString(),
            length,
            anchor,
            match.index,
            anchor.end,
            "that length with the point named in its middle"
          );
        }
        return this.window(
          this.move(anchor.lower, length, -1),
          this.move(
            anchor.kind === "instant" ? anchor.lower : anchor.upper,
            length,
            1
          ),
          length,
          anchor,
          match.index,
          anchor.end,
          "the same length on each side of the point named"
        );
      }
    );
    this.each(
      `,?\\s+(?:plus|and|then|with)\\s+the\\s+(?<len>${LENGTH})\\s+(?<dir>after|before|following|preceding)(?:\\s+(?:that|it))?(?![\\w-])(?!\\s+${TIME_AHEAD})`,
      (match, end) => {
        const length = lengthOf(match.groups?.len ?? "");
        const anchor = length && this.readBefore(match.index);
        if (!length || !anchor || anchor.kind === "instant") return undefined;
        return this.widened(
          anchor,
          length,
          /^(?:after|following)$/i.test(match.groups?.dir ?? ""),
          anchor.start,
          end
        );
      }
    );
    this.each(
      `,?\\s+(?:(?:start|begin|open|take|run|count)(?:ing)?\\s+(?:an?|the)\\s+(?<len>${LENGTH})(?:\\s+${NOUN_WORD})?|(?:plus|and|then)\\s+the\\s+(?:(?:next|following|subsequent|succeeding|ensuing)\\s+(?<more>${LENGTH}|${QUAL}${ONE_UNIT}${TAIL})|(?<next>(?:(?:one|1)\\s+)?${QUAL}(?:second|minute|hour))\\s+(?:(?:(?:right|immediately|directly|just|straight)\\s+)?(?:after|following)(?:\\s+(?:that|it))?|(?:that|which)\\s+(?:follows|comes\\s+after))(?![\\w-])(?!\\s+${TIME_AHEAD}))|for\\s+(?:the\\s+next\\s+|exactly\\s+)?(?<span>${SMALL_LENGTH})(?!\\s+(?:ago|before|after|earlier|later|back)\\b))`,
      (match, end) => {
        const groups = match.groups ?? {};
        const more = groups.more ?? groups.next;
        const length = lengthOf(groups.len ?? more ?? groups.span ?? "");
        if (
          !length ||
          (groups.span &&
            !/\d|noon|midnight|now|ago/i.test(this.text.slice(0, match.index)))
        )
          return undefined;
        const anchor =
          this.readBefore(match.index) ??
          (groups.span ? this.readAround(match.index, end) : undefined);
        if (!anchor) return undefined;
        if (more && anchor.kind !== "instant")
          return this.widened(
            anchor,
            length,
            true,
            anchor.start,
            Math.max(end, anchor.end)
          );
        if (anchor.kind === "period") return undefined;
        if (small(length.unit) && anchor.kind !== "instant") return undefined;
        // "Plus the next minute" on a clock time is its own minute and one more.
        const point = anchor.lower === anchor.upper;
        const own =
          more !== undefined &&
          anchor.precision === "minute" &&
          !anchor.edge &&
          !anchor.now &&
          (point
            ? length.parts.length === 1 &&
              length.parts[0].count === 1 &&
              length.parts[0].unit === "minute"
            : this.move(anchor.lower, length, 1) === anchor.upper);
        const from =
          own && point ? this.move(anchor.lower, length, 1) : anchor.lower;
        return this.window(
          anchor.lower,
          this.move(own && !point ? anchor.upper : from, length, 1),
          length,
          anchor,
          anchor.start,
          Math.max(end, anchor.end),
          "exactly that length from the start named"
        );
      }
    );
    this.each(
      `${START}(?:(?:go|going|look|looking|search|searching|count|counting)\\s+)?back\\s+(?:over\\s+)?(?:the\\s+)?(?<len>${LENGTH})\\s+from\\s+`,
      (match, end) => {
        const length = lengthOf(match.groups?.len ?? "");
        const anchor = length && this.anchor(end, length.unit);
        if (!length || !anchor || anchor.kind === "period") return undefined;
        if (small(length.unit) && anchor.kind !== "instant") return undefined;
        return this.window(
          this.move(anchor.lower, length, -1),
          anchor.lower,
          length,
          anchor,
          match.index,
          anchor.end,
          "exactly that length back from the point named"
        );
      }
    );
  }

  private moved(
    anchor: Anchor,
    length: Length,
    sign: 1 | -1,
    from: number,
    to: number
  ): Composed | undefined {
    if (anchor.kind === "period") return undefined;
    if (small(length.unit) && anchor.kind !== "instant") return undefined;
    const instant = this.move(anchor.lower, length, sign);
    const one: Unit =
      anchor.kind === "day"
        ? "day"
        : length.unit === "second" || anchor.precision === "second"
          ? "second"
          : "minute";
    return this.span(
      instant,
      this.at(instant).add(1, one).toISOString(),
      one === "day" ? "day" : one,
      from,
      to,
      "the day or time named, moved by that length"
    );
  }

  private shifts(): void {
    this.each(
      `${START}(?:the\\s+)?day\\s+${CLOSE}?(?<rel>before|after)\\s+`,
      (match, end) => {
        const anchor = this.anchor(end);
        if (anchor?.kind !== "day") return undefined;
        const day = this.at(anchor.lower).add(
          /^after$/i.test(match.groups?.rel ?? "") ? 1 : -1,
          "day"
        );
        return this.span(
          day.toISOString(),
          day.clone().add(1, "day").toISOString(),
          "day",
          match.index,
          anchor.end,
          "the day next to the day named"
        );
      }
    );
    this.each(
      `${START}(?<!\\b(?:the|first|last|next|final|past|previous)\\s+)(?:exactly\\s+|precisely\\s+|just\\s+)?(?<len>${LENGTH})\\s+(?<rel>before|after|prior\\s+to|ahead\\s+of)\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const length = lengthOf(groups.len ?? "");
        const anchor = length && this.anchor(end, length.unit);
        if (!length || !anchor) return undefined;
        const lead = /\bthe\s+(?:day|date|time|moment|minute)\s+$/i.exec(
          this.text.slice(0, match.index)
        );
        return this.moved(
          anchor,
          length,
          /^after$/i.test(groups.rel ?? "") ? 1 : -1,
          lead ? lead.index : match.index,
          anchor.end
        );
      }
    );
    this.each(
      `\\s+(?<sign>minus|plus|less)\\s+(?:exactly\\s+)?(?<len>${LENGTH})(?![\\w-])`,
      (match, end) => {
        const groups = match.groups ?? {};
        const length = lengthOf(groups.len ?? "");
        const anchor = length && this.readBefore(match.index);
        if (!length || !anchor) return undefined;
        return this.moved(
          anchor,
          length,
          /^plus$/i.test(groups.sign ?? "") ? 1 : -1,
          anchor.start,
          end
        );
      }
    );
    this.each(
      `${START}(?<n>${AMOUNT})\\s+(?<wd>${WD})s\\s+(?<rel>before|after)\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const anchor = this.anchor(end);
        const count = numberOf(groups.n ?? "");
        if (!anchor || anchor.kind !== "day" || !(count >= 1)) return undefined;
        const wanted = moment()
          .day(groups.wd ?? "")
          .day();
        const sign = /^after$/i.test(groups.rel ?? "") ? 1 : -1;
        const day = this.at(anchor.lower);
        for (let left = count; left > 0; ) {
          day.add(sign, "day");
          if (day.day() === wanted) left--;
        }
        return this.span(
          day.toISOString(),
          day.clone().add(1, "day").toISOString(),
          "day",
          match.index,
          anchor.end,
          "that many such weekdays from the day named"
        );
      }
    );
    this.each(
      `${START}the\\s+(?:(?<wd>${WD})|(?<m>${MONTH}))\\s+${CLOSE}?(?<rel>before|after|following|preceding)\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const anchor = this.anchor(end);
        if (!anchor || anchor.kind === "instant") return undefined;
        const forward = /^(?:after|following)$/i.test(groups.rel ?? "");
        if (groups.wd) {
          if (anchor.kind !== "day") return undefined;
          const wanted = moment().day(groups.wd).day();
          const day = this.at(anchor.lower);
          do day.add(forward ? 1 : -1, "day");
          while (day.day() !== wanted);
          return this.span(
            day.toISOString(),
            day.clone().add(1, "day").toISOString(),
            "day",
            match.index,
            anchor.end,
            "the first such weekday from the day named"
          );
        }
        const wanted = moment()
          .month(groups.m ?? "")
          .month();
        const month = this.at(forward ? anchor.upper : anchor.lower).startOf(
          "month"
        );
        if (!forward) month.subtract(1, "month");
        while (month.month() !== wanted) month.add(forward ? 1 : -1, "month");
        return this.span(
          month.toISOString(),
          month.clone().add(1, "month").toISOString(),
          "month",
          match.index,
          anchor.end,
          "the first such month from the period named"
        );
      }
    );
    this.each(
      `${START}the\\s+(?<nth>${ORDINAL})\\s+(?<u>day|week|month|hour|minute)\\s+(?<rel>after|following|before|preceding)\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const unit = unitOf(groups.u ?? "");
        const anchor = this.anchor(end, unit);
        const count = ordinalOf(groups.nth ?? "");
        if (!anchor || anchor.kind === "period" || !(count >= 1))
          return undefined;
        if (small(unit) !== (anchor.kind === "instant")) return undefined;
        const from = /^(?:after|following)$/i.test(groups.rel ?? "")
          ? this.at(anchor.upper).add(count - 1, unit)
          : this.at(anchor.lower).subtract(count, unit);
        return this.span(
          from.toISOString(),
          from.clone().add(1, unit).toISOString(),
          small(unit) ? "minute" : unit === "day" ? "day" : "day",
          match.index,
          anchor.end,
          "that unit counted from the day or time named"
        );
      }
    );
  }

  private part(
    anchor: Anchor,
    length: Length,
    opening: boolean,
    from: number,
    to: number,
    whole = false
  ): Composed | undefined {
    if (anchor.kind === "instant") return undefined;
    const lower = opening ? anchor.lower : this.move(anchor.upper, length, -1);
    const upper = opening ? this.move(anchor.lower, length, 1) : anchor.upper;
    if (
      Date.parse(lower) < Date.parse(anchor.lower) ||
      Date.parse(upper) > Date.parse(anchor.upper) ||
      (!whole && lower === anchor.lower && upper === anchor.upper)
    )
      return undefined;
    return this.span(
      lower,
      upper,
      this.grain(lower, upper, length.unit, true),
      from,
      to,
      `exactly those units at the ${opening ? "start" : "end"} of the period named`
    );
  }

  private parts(): void {
    const opens = regExp(`^(?:${FIRST})$`, "i");
    this.each(
      `${START}${LEAD}${ARTICLE}(?<edge>${FIRST}|${LAST})\\s+(?:(?<n>${AMOUNT})(?:\\s+|-))?(?<q>${QUAL})(?<u>${UNIT})\\s+(?:of|in|from)\\s+(?:the\\s+day\\s+(?:on|of)\\s+)?`,
      (match, end) => {
        const groups = match.groups ?? {};
        const length = lengthOf(
          `${groups.n ?? "1"} ${groups.q ?? ""}${groups.u ?? ""}`
        );
        const anchor = length && this.anchor(end);
        const single =
          length && length.parts.length === 1 && length.parts[0].count === 1;
        if (!length || !anchor || length.unit === "week") return undefined;
        if (!groups.n && /s$/i.test(groups.u ?? "")) return undefined;
        return this.part(
          anchor,
          length,
          opens.test(groups.edge ?? ""),
          match.index,
          anchor.end,
          !!single
        );
      }
    );
    this.each(
      `['’]s\\s+(?<edge>${FIRST}|${LAST})\\s+(?:(?<n>${AMOUNT})(?:\\s+|-))?(?<q>${QUAL})(?<u>${UNIT})(?![\\w-])`,
      (match, end) => {
        const groups = match.groups ?? {};
        const length = lengthOf(
          `${groups.n ?? "1"} ${groups.q ?? ""}${groups.u ?? ""}`
        );
        const anchor = length && this.readBefore(match.index);
        if (!length || !anchor || length.unit === "week") return undefined;
        if (!groups.n && /s$/i.test(groups.u ?? "")) return undefined;
        return this.part(
          anchor,
          length,
          opens.test(groups.edge ?? ""),
          anchor.start,
          end
        );
      }
    );
    this.each(
      `${START}${LEAD}${ARTICLE}(?<nth>${ORDINAL})\\s+${QUAL}(?<u>day|hour|minute|month)\\s+(?:of|in)\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const unit = unitOf(groups.u ?? "");
        const count = ordinalOf(groups.nth ?? "");
        if (!(count >= 2)) return undefined;
        const anchor = this.anchor(end);
        if (!anchor || anchor.kind === "instant") return undefined;
        const from = this.at(anchor.lower).add(count - 1, unit);
        const upper = from.clone().add(1, unit).toISOString();
        if (Date.parse(upper) > Date.parse(anchor.upper)) return undefined;
        return this.span(
          from.toISOString(),
          upper,
          this.grain(from.toISOString(), upper, unit, true),
          match.index,
          anchor.end,
          "that unit counted from the start of the period named"
        );
      }
    );
  }

  private weekdaysOfPeriod(): void {
    this.each(
      `${START}${LEAD}${ARTICLE}(?<nth>${NTH_DAY})\\s+(?<wd>${WD})\\s+(?:of|in)\\s+`,
      (match, end) => {
        const groups = match.groups ?? {};
        const anchor = this.anchor(end);
        if (!anchor || anchor.kind !== "period") return undefined;
        if (!this.midnight(anchor.lower) || !this.midnight(anchor.upper))
          return undefined;
        const wanted = WEEKDAY_STARTS.indexOf(
          (groups.wd ?? "").toLowerCase().slice(0, 3)
        );
        const days: moment.Moment[] = [];
        for (
          const day = this.at(anchor.lower);
          day.toISOString() < anchor.upper;
          day.add(1, "day")
        )
          if (day.day() === wanted) days.push(day.clone());
        const nth = (groups.nth ?? "").toLowerCase();
        const day = /^(?:last|final)$/.test(nth)
          ? days[days.length - 1]
          : days[ordinalOf(nth) - 1];
        if (!day) return undefined;
        return this.span(
          day.toISOString(),
          day.clone().add(1, "day").toISOString(),
          "day",
          match.index,
          anchor.end,
          "that weekday counted in the period named"
        );
      }
    );
  }

  private wholeUnits(): void {
    const whole = "(?:(?:complete|full|whole|calendar|entire|clock)\\s+){1,3}";
    this.each(
      `${START}${LEAD}${ARTICLE}(?:last|previous|past|preceding|prior|most\\s+recent)\\s+(?:(?<n>${AMOUNT})\\s+)?${whole}(?<u>${UNIT})(?![\\w-])(?:\\s+${CLOSE}?(?:before|preceding|prior\\s+to)\\s+(?:today|now|the\\s+current\\s+one|this\\s+(?:one|hour|day|week|month|quarter|year))\\b)?(?!\\s+ago\\b|\\s+(?:of|in|before|after|preceding|following|ending|starting|from)\\s+${TIME_AHEAD})`,
      (match, end) => {
        const groups = match.groups ?? {};
        const unit = unitOf(groups.u ?? "");
        const count = groups.n ? numberOf(groups.n) : 1;
        if (!(count >= 1) || unit === "second" || unit === "minute")
          return undefined;
        const stop = startOfUnit(this.at(this.host.clock.toISOString()), unit);
        const lower = stop.clone().subtract(count, unit).toISOString();
        return this.span(
          lower,
          stop.toISOString(),
          this.grain(lower, stop.toISOString(), unit, true),
          match.index,
          end,
          "that many whole units ending just before the current one"
        );
      }
    );
    this.each(
      `${START}${LEAD}${ARTICLE}(?:next|following|coming|upcoming)\\s+(?:(?<n>${AMOUNT})\\s+)?${whole}(?<u>${UNIT})(?![\\w-])(?!\\s+(?:ago|from|after|before|of|in)\\b)`,
      (match, end) => {
        const groups = match.groups ?? {};
        const unit = unitOf(groups.u ?? "");
        const count = groups.n ? numberOf(groups.n) : 1;
        if (!(count >= 1) || unit === "second" || unit === "minute")
          return undefined;
        const first = startOfUnit(
          this.at(this.host.clock.toISOString()),
          unit
        ).add(1, unit);
        const upper = first.clone().add(count, unit).toISOString();
        return this.span(
          first.toISOString(),
          upper,
          this.grain(first.toISOString(), upper, unit, true),
          match.index,
          end,
          "that many whole units starting just after the current one"
        );
      }
    );
  }

  private range(
    opener: number,
    from: number,
    joins: readonly RegExpExecArray[]
  ): Composed | undefined {
    for (const join of joins) {
      const cut = from + join.index;
      const start = this.anchor(from, undefined, undefined, cut);
      if (!start || start.end !== cut) continue;
      const later = this.anchor(cut + join[0].length, undefined, start.lower);
      if (!later) continue;
      const second = later;
      const first = this.yearOf(start, second);
      const stamped = (anchor: Anchor): boolean =>
        anchor.kind === "instant" &&
        /\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}:\d{2}|\d{4}\s+\d{1,2}:\d{2}/.test(
          this.text.slice(anchor.start, anchor.end)
        );
      if (stamped(first) || stamped(second)) return undefined;
      // The reader's own ranges keep their reading unless an end is an edge.
      if (
        this.covered(opener, second.end) &&
        ![first, second].some((anchor) => anchor.edge ?? anchor.composed)
      )
        return undefined;
      const upper = second.kind === "instant" ? second.lower : second.upper;
      const clocked = [first, second].some(
        (anchor) => anchor.kind === "instant" && !anchor.edge
      );
      const seconds = [first, second].some(
        (anchor) => anchor.precision === "second"
      );
      const precision: Grain = seconds
        ? "second"
        : clocked
          ? "minute"
          : boundary(first, second);
      return this.span(
        first.lower,
        upper,
        precision,
        opener,
        second.end,
        "from the start named to the end named"
      );
    }
    return undefined;
  }

  /** A start month with no year takes the year an end names, as late as fits. */
  private yearOf(first: Anchor, second: Anchor): Anchor {
    if (
      !MONTH_NO_YEAR_RE.test(this.text.slice(first.start, first.end)) ||
      !YEAR_NAMED_RE.test(this.text.slice(second.start, second.end))
    )
      return first;
    const begins = this.at(first.lower);
    const end = this.at(second.lower);
    let years = end.year() - begins.year();
    if (begins.clone().add(years, "year").valueOf() > end.valueOf()) years -= 1;
    if (!years) return first;
    const moved = (iso: string): string =>
      this.at(iso).add(years, "year").toISOString();
    return { ...first, lower: moved(first.lower), upper: moved(first.upper) };
  }

  private ranges(): void {
    const joiner =
      "(?:right\\s+)?(?:up\\s+)?(?:to|until|till|through|thru)(?:\\s+to)?(?:\\s+and\\s+including)?";
    const closer = `(?:,?\\s+(?:and\\s+)?(?:${GOING_ON}\\s+)?(?:(?:right|straight|on|onwards?|all\\s+the\\s+way)\\s+)*${joiner}|,?\\s+(?:and\\s+)?(?:end(?:s|ed|ing)?|stop(?:s|ped|ping)?|finish(?:es|ed|ing)?|clos(?:e|es|ed|ing))(?:\\s+(?:at|on|with))?)\\s+`;
    for (const [source, between] of [
      [
        `${START}(?:from|(?:starting|beginning|commencing)(?:\\s+(?:at|on|from|in))?|(?:start|begin|commence)(?:s|ed)?\\s+(?:at|on|from|in)|began\\s+(?:at|on|from|in))\\s+`,
        false
      ],
      [`${START}between\\s+`, true],
      [
        `${START}(?<!\\b(?:from|between|since|until|till|to|through|thru|after|before|of|and)\\s+)(?=(?:the\\s+)?(?:very\\s+)?(?:start|beginning|end)\\s+of\\s)`,
        false
      ]
    ] as const)
      this.each(source, (match, end) =>
        this.range(match.index, end, [
          ...this.text
            .slice(end, this.clauseEnd(end))
            .matchAll(regExp(between ? ",?\\s+and\\s+" : closer, "gi"))
        ])
      );
    this.each(`${START}after\\s+`, (match, end) => {
      for (const join of this.text
        .slice(end, this.clauseEnd(end))
        .matchAll(AFTER_END_RE)) {
        const cut = end + join.index;
        const first = this.anchor(end, undefined, undefined, cut);
        if (!first || first.end !== cut) continue;
        const second = this.anchor(
          cut + join[0].length,
          undefined,
          first.lower
        );
        if (!second) continue;
        const ends = [first, second];
        const before = join[1] !== undefined;
        return this.span(
          first.kind === "instant" ? first.lower : first.upper,
          before || second.kind === "instant" ? second.lower : second.upper,
          ends.some((anchor) => anchor.precision === "second")
            ? "second"
            : ends.some((anchor) => anchor.kind === "instant" && !anchor.edge)
              ? "minute"
              : "day",
          match.index,
          second.end,
          before
            ? "after the first point named and before the second"
            : "after the first point named until the second"
        );
      }
      return undefined;
    });
    this.each(`${START}since\\s+`, (match, end) => {
      const anchor = this.anchor(end);
      if (!anchor || this.covered(match.index, anchor.end)) return undefined;
      const clocked = anchor.kind === "instant" && !anchor.edge;
      const upper = clocked
        ? this.host.clock.toISOString()
        : this.at(this.host.clock.toISOString())
            .startOf("day")
            .add(1, "day")
            .toISOString();
      return this.span(
        anchor.lower,
        upper,
        clocked ? (anchor.precision === "second" ? "second" : "minute") : "day",
        match.index,
        anchor.end,
        clocked
          ? "from the time named to when this was asked"
          : "from the start named to the end of today"
      );
    });
    this.each(
      `${START}(?:at\\s+|on\\s+)?(?=midnight\\s+(?:at\\s+)?(?:the\\s+)?(?:start|beginning|end|close)\\b)`,
      (match, end) => {
        const anchor = this.anchor(end);
        if (!anchor || anchor.kind !== "instant") return undefined;
        return this.span(
          anchor.lower,
          this.at(anchor.lower).add(1, "minute").toISOString(),
          "minute",
          match.index,
          anchor.end,
          "midnight at the edge named"
        );
      }
    );
    this.each(
      `${START}(?:until|till|up\\s+to|up\\s+until)\\s+(?=(?:the\\s+)?(?:very\\s+)?(?:midnight|start|beginning|end)\\b)`,
      (match, end) => {
        const anchor = this.anchor(end);
        const from = this.host.viewStart;
        if (!anchor || anchor.kind !== "instant" || !from) return undefined;
        return this.span(
          from,
          anchor.lower,
          "minute",
          match.index,
          anchor.end,
          "from the start of the range in view to the point named"
        );
      }
    );
    for (const hint of [
      ...this.host.hints.filter((found) => found.read),
      ...this.taken
    ]) {
      const join = /^\s+(?:through|thru|until|till|up to|up until)\s+/i.exec(
        this.text.slice(hint.end)
      );
      if (!join) continue;
      const first = this.anchor(hint.start, undefined, undefined, hint.end);
      if (first?.end !== hint.end) continue;
      // A window before "until" is not a start: which end is meant is open.
      if (
        first.kind === "period" &&
        !/^(?:week|month|year)$/.test(first.precision)
      )
        continue;
      const entry = this.range(hint.start, hint.start, [
        Object.assign(join, {
          index: hint.end - hint.start
        }) as RegExpExecArray
      ]);
      if (entry) this.adopt(entry);
    }
  }

  /** A period said "so far" or "up to now" runs from its start to the clock. */
  private toDate(): void {
    this.each(
      `,?\\s+(?:so\\s+far|to\\s+date|(?:right\\s+)?(?:up\\s+)?(?:to|until|till|through|thru)\\s+(?:and\\s+including\\s+)?(?:right\\s+)?(?:now|the\\s+present(?:\\s+(?:moment|time|day))?|this\\s+(?:minute|moment|second|instant|point)))(?![\\w-])`,
      (match, end) => {
        const anchor = this.readBefore(match.index);
        const clock = this.host.clock.toISOString();
        if (!anchor || anchor.kind === "instant" || anchor.lower >= clock)
          return undefined;
        // A length counted back from today keeps its own end.
        if (
          this.covered(anchor.start, end) ||
          regExp(
            `\\b(?:${AMOUNT}(?:\\s+|-)${QUAL}${UNIT}|past\\s+${QUAL}${UNIT})\\b`,
            "i"
          ).test(this.text.slice(anchor.start, anchor.end))
        )
          return undefined;
        return this.span(
          anchor.lower,
          clock,
          "minute",
          anchor.start,
          end,
          "from the start of the period named to when this was asked"
        );
      }
    );
  }

  /** "Last month and the month before that": the unit next to the one named. */
  private chained(): void {
    this.each(
      `,?\\s+(?<join>and|plus|then|&|but)?\\s*the\\s+(?<u>day|week|month|quarter|year)\\s+(?<rel>before|after)(?:\\s+(?:that|it))?(?![\\w])(?!\\s+${TIME_AHEAD})`,
      (match, end) => {
        const groups = match.groups ?? {};
        const unit = unitOf(groups.u ?? "");
        const anchor = this.readBefore(match.index);
        if (!anchor || anchor.kind === "instant") return undefined;
        // "The week after that" behind a day can be seven days or a calendar week.
        if (this.at(anchor.lower).add(1, unit).toISOString() !== anchor.upper)
          return undefined;
        const length: Length = {
          parts: [{ count: 1, unit }],
          unit,
          whole: true,
          bare: true
        };
        const forward = /^after$/i.test(groups.rel ?? "");
        const lower = forward
          ? anchor.upper
          : this.move(anchor.lower, length, -1);
        const upper = forward
          ? this.move(anchor.upper, length, 1)
          : anchor.lower;
        const denied = /\bnot\s+$/i.exec(this.text.slice(0, anchor.start));
        if (denied && !groups.join)
          return this.span(
            lower,
            upper,
            this.grain(lower, upper, unit, true),
            denied.index,
            end,
            "the unit before the one that was ruled out"
          );
        if (!groups.join || /^but$/i.test(groups.join)) return undefined;
        const first = forward ? anchor.lower : lower;
        const last = forward ? upper : anchor.upper;
        return this.span(
          first,
          last,
          this.grain(first, last, unit, true),
          anchor.start,
          end,
          "the period named and the unit next to it, as one period"
        );
      }
    );
  }

  private weekdayAlone(anchor: Anchor): boolean {
    return regExp(`^(?:on\\s+)?${WD}$`, "i").test(
      this.text.slice(anchor.start, anchor.end).trim()
    );
  }

  /** Two periods that touch, joined by "and" or "plus", are one period. */
  private touching(): void {
    const timed = `(?:today|yesterday|tomorrow|week|month|year|quarter|${WD}|${MONTH}|\\d{4}|\\d{1,2}(?:st|nd|rd|th))`;
    this.each(
      `(?<=\\b${timed})\\s*,?\\s+(?:and|plus|&|\\+)\\s+(?=(?:the\\s+)?(?:today|yesterday|tomorrow|last|this|next|day|week|month|first|${WD}|${MONTH}|\\d))`,
      (match, end) => {
        const first = this.readBefore(match.index);
        const second = first && this.anchor(end);
        if (!first || !second) return undefined;
        if (first.kind === "instant" || second.kind === "instant")
          return undefined;
        if ([first, second].some((anchor) => this.weekdayAlone(anchor)))
          return undefined;
        if (first.upper !== second.lower && second.upper !== first.lower)
          return undefined;
        const tail =
          /^\s+(?:taken\s+together|combined|together|as\s+one(?:\s+period)?)\b/i.exec(
            this.text.slice(second.end)
          );
        return this.span(
          first.lower < second.lower ? first.lower : second.lower,
          first.upper > second.upper ? first.upper : second.upper,
          first.precision === second.precision ? first.precision : "day",
          first.start,
          second.end + (tail?.[0].length ?? 0),
          "two periods that touch, as one period"
        );
      }
    );
  }

  /** A clock next to a day read alone: "3:15 pm a week ago today". */
  private clockOnDay(): void {
    const clock =
      "(?:\\d{1,2}(?::\\d{2}){0,2}\\s*[ap]\\.?m\\b\\.?|(?:[01]?\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?|noon)";
    const onDay = (
      day: Anchor | undefined,
      said: string,
      from: number,
      to: number
    ): Composed | undefined => {
      if (day?.kind !== "day" || this.covered(from, to)) return undefined;
      const found = this.read(
        `${said} on ${this.at(day.lower).format("D MMMM YYYY")}`
      );
      return (
        found &&
        this.span(
          found.lower,
          found.upper,
          found.precision,
          from,
          to,
          "that time on the day named"
        )
      );
    };
    const hourOn = (
      day: Anchor | undefined,
      said: string,
      from: number,
      to: number
    ): Composed | undefined => {
      const start = onDay(day, said, from, to);
      if (!start || this.at(start.lower).minute() !== 0) return undefined;
      return this.span(
        start.lower,
        this.at(start.lower).add(1, "hour").toISOString(),
        "minute",
        from,
        to,
        "the hour that starts at that time on the day named"
      );
    };
    const whole = "(?:the\\s+)?(?:(?:whole|entire|full)\\s+)?";
    this.each(
      `${START}${LEAD}${whole}(?<c>${clock})\\s+hour\\s+(?:(?:on|of)\\s+)?`,
      (match, end) => {
        const day = this.anchor(end);
        return hourOn(day, match.groups?.c ?? "", match.index, day?.end ?? end);
      }
    );
    this.each(
      `,?\\s+(?:(?:in|during|for|over)\\s+)?${whole}(?<c>${clock})\\s+hour(?![\\w-])`,
      (match, end) => {
        const day = this.readBefore(match.index);
        return hourOn(
          day,
          match.groups?.c ?? "",
          day?.start ?? match.index,
          end
        );
      }
    );
    this.each(
      `${START}(?:at\\s+)?(?<c>${clock})\\s+(?=(?:on\\s+)?\\S)`,
      (match, end) => {
        const day = this.anchor(end);
        return onDay(day, match.groups?.c ?? "", match.index, day?.end ?? end);
      }
    );
    this.each(`,?\\s+(?:at\\s+)?(?<c>${clock})(?![\\w:])`, (match, end) => {
      const day = this.readBefore(match.index);
      return onDay(day, match.groups?.c ?? "", day?.start ?? match.index, end);
    });
  }

  run(): Composed[] {
    this.wholeUnits();
    this.parts();
    this.weekdaysOfPeriod();
    this.windowsEnding();
    this.windowsAroundAnchor();
    this.windowsStarting();
    this.unitsContaining();
    this.shifts();
    this.ranges();
    this.toDate();
    if (!this.host.nested) {
      this.chained();
      this.touching();
    }
    this.clockOnDay();
    return this.taken.sort((a, b) => a.start - b.start);
  }
}

/** The composed forms of a sentence, each read from its parts. */
export function compose(text: string, host: ComposeHost): Composed[] {
  return new Composer(text, host).run();
}
