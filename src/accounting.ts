/** Every date-like word must belong to the period the module read. */
import {
  CLAUSE_START,
  DAY_PART_PHRASE,
  DAY_PART_WORD,
  FUNCTION_WORD,
  HEDGE_TAIL,
  MEAL_WORD,
  MONTH,
  ORDINAL_WORDS,
  TEN_WORDS,
  UNIT_WORDS,
  WD,
  ZONE_ABBREVIATION
} from "./lexicon";
import { regExp } from "./pattern";

const WEEKDAY = `(?:${WD}|(?:mon|tues|wednes|thurs|fri|satur|sun)days|weds)`;
const CARDINALS = `(?:${[...UNIT_WORDS.slice(1), ...TEN_WORDS.filter(Boolean)].join("|")}|hundred|half|couple|several|few)`;

const MONTH_RE = regExp(`^${MONTH}$`, "i");
const WEEKDAY_RE = regExp(`^${WEEKDAY}$`, "i");
const DAY_WORD_RE =
  /^(?:today|yesterday|tomorrow|tonight|now|noon|midnight|ago|hence|morning|afternoon|evening|night|lunchtime|overnight|weekends?|fortnights?|q[1-4]|h[12]|ytd|mtd|qtd|wtd|\d{1,2}(?:st|nd|rd|th))$/i;
const CLOCK_RE =
  /^(?:\d{1,2}[:.h]\d{2}(?:[:.]\d{2})?(?:\s?[ap]\.?m\.?)?|\d{1,2}[ap]\.?m\.?|[ap]\.?m\.?|utc|gmt|[+]\d{2}:?\d{2})$/i;
const YEAR_RE = /^(?:['’]\d{2}|(?:19|20)\d{2}s?)$/;
const CALENDAR_UNIT_RE =
  /^(?:days?|weeks?|months?|quarters?|years?|decades?|weekends?|fortnights?)$/i;
const DURATION_UNIT_RE = /^(?:hours?|minutes?|mins?|seconds?|secs?)$/i;
const NUMBER_RE = regExp(`^(?:\\d{1,4}|${CARDINALS}|an?)$`, "i");
const SHY = /^(?:may|mar|march|sat|sun|wed|dec|jan|june|april|august|now)$/i;
const LEFT_DIRECTION =
  /^(?:before|after|since|until|till|through|thru|by|starting|ending|except|excluding|including|minus|every|each|around|about|early|late|mid|earlier|later|following|prior|between|as)$/i;
const RIGHT_SELF =
  /^(?:onwards?|ago|hence|exclusive|excluded|earlier|later|back|before|after|prior)$/i;
const JOIN =
  /^(?:and|or|to|from|until|till|through|thru|plus|minus|then|vs|last|next|this|past|previous|coming|same|up|starting|ending|since|by|-|–|\.\.)$/i;
const GLUE =
  /^(?:the|of|on|in|at|for|during|over|within|that|,|just|also|maybe|perhaps|possibly|then|what|was|it|is|pls|please|inclusive|included|inclusively)$/i;
const PART_EDGE = /^(?:start|end|beginning|middle)$/i;
const COUNTED =
  /^(?:calls?|messages?|texts?|sms|times?|contacts?|numbers?|people|persons?|attempts?|entries|entry|results?|rows?|records?|items?|ones?|floor|place|line|page|caller|sender|row)$/i;
const CLOCK_LEAD =
  /^(?:at|from|to|until|till|between|by|since|before|after|around)$/i;
const MONTH_LEAD =
  /^(?:in|during|since|until|till|from|on|by|before|after|last|this|next|early|late|mid)$/i;
const TIME_WORD =
  /^(?:at|from|to|until|till|between|by|since|before|after|around|on|in|during|of|last|next|this|past|previous|every|each|ago|starting|ending)$/i;

interface Token {
  readonly start: number;
  readonly end: number;
  readonly word: string;
}

const tokensOf = (text: string): Token[] =>
  [
    ...text.matchAll(
      /\d{1,2}[:.h]\d{2}(?:[:.]\d{2})?(?:\s?[ap]\.?m\.?)?|[+]\d{2}:?\d{2}|['’]\d{2}\b|[\p{L}\p{N}]+(?:['’][\p{L}]+)?|\.\.|[,–-]/gu
    )
  ].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    word: match[0]
  }));

class Reading {
  readonly tokens: Token[];
  readonly used: boolean[];

  constructor(text: string, rest: string) {
    this.tokens = tokensOf(text);
    this.used = this.tokens.map(
      (token) => !rest.slice(token.start, token.end).trim()
    );
  }

  word(index: number): string {
    return this.tokens[index]?.word ?? "";
  }

  plain(index: number): boolean {
    if (index < 0 || index >= this.tokens.length) return true;
    if (this.used[index]) return false;
    const word = this.word(index);
    return !(
      MONTH_RE.test(word) ||
      WEEKDAY_RE.test(word) ||
      DAY_WORD_RE.test(word) ||
      CLOCK_RE.test(word) ||
      YEAR_RE.test(word) ||
      CALENDAR_UNIT_RE.test(word) ||
      DURATION_UNIT_RE.test(word) ||
      NUMBER_RE.test(word) ||
      LEFT_DIRECTION.test(word) ||
      RIGHT_SELF.test(word) ||
      JOIN.test(word) ||
      GLUE.test(word) ||
      PART_EDGE.test(word)
    );
  }

  /** A token that names part of a date on its own, given its neighbours. */
  dated(index: number): boolean {
    if (index < 0 || index >= this.tokens.length || this.used[index])
      return false;
    const word = this.word(index);
    const before = this.word(index - 1);
    const after = this.word(index + 1);
    const nearDate = (other: number) =>
      this.used[other] ||
      NUMBER_RE.test(this.word(other)) ||
      TIME_WORD.test(this.word(other)) ||
      MONTH_RE.test(this.word(other)) ||
      YEAR_RE.test(this.word(other));
    if (/^\d{1,2}(?:st|nd|rd|th)$/i.test(word) && COUNTED.test(after))
      return false;
    if (MONTH_RE.test(word) || WEEKDAY_RE.test(word) || DAY_WORD_RE.test(word))
      return !SHY.test(word) || nearDate(index - 1) || nearDate(index + 1);
    if (/^(?:utc|gmt|[ap]\.?m\.?)$/i.test(word))
      return (
        this.used[index - 1] ||
        CLOCK_RE.test(before) ||
        /^\d{1,2}$/.test(before)
      );
    if (CLOCK_RE.test(word))
      return (
        !/^\d{1,2}[.]\d{2}$/.test(word) ||
        CLOCK_LEAD.test(before) ||
        this.used[index - 1] ||
        this.used[index + 1]
      );
    if (YEAR_RE.test(word))
      return (
        /^['’]/.test(word) ||
        TIME_WORD.test(before) ||
        MONTH_RE.test(before) ||
        this.used[index - 1] ||
        this.used[index + 1] ||
        /^(?:q[1-4]|h[12])$/i.test(before)
      );
    if (CALENDAR_UNIT_RE.test(word))
      return (
        /^(?:\d{1,4}|last|next|past|previous|coming|this|following|same)$/i.test(
          before
        ) ||
        NUMBER_RE.test(before) ||
        this.used[index - 1] ||
        RIGHT_SELF.test(after) ||
        /^(?:from|starting|ending|of)$/i.test(after)
      );
    if (DURATION_UNIT_RE.test(word))
      return (
        RIGHT_SELF.test(after) ||
        /^(?:last|past|previous|next)$/i.test(this.word(index - 2)) ||
        /^(?:last|past|previous|next)$/i.test(before) ||
        /^(?:up|from|ending|leading)$/i.test(after)
      );
    if (/^an?$/i.test(word))
      return (
        CALENDAR_UNIT_RE.test(after) ||
        (DURATION_UNIT_RE.test(after) && this.dated(index + 1))
      );
    if (NUMBER_RE.test(word))
      return (
        this.dated(index + 1) ||
        this.used[index + 1] ||
        (/^(?:at|around|about|by)$/i.test(before) &&
          (this.used[index - 2] || index + 1 >= this.tokens.length)) ||
        (index + 1 >= this.tokens.length && this.used[index - 1]) ||
        (!this.plain(index + 1) && !GLUE.test(after) && !JOIN.test(after))
      );
    return false;
  }

  /** Whether an unread date-like token lies further in that direction. */
  beyond(index: number, step: number): boolean {
    for (
      let next = index + step;
      next >= 0 && next < this.tokens.length;
      next += step
    ) {
      if (this.used[next]) return false;
      if (this.dated(next)) return true;
      if (/^\d{1,4}$/.test(this.word(next)) && next === index + step)
        return true;
      const word = this.word(next);
      if (GLUE.test(word) || JOIN.test(word)) continue;
      return false;
    }
    return false;
  }

  flags(index: number, step: number): boolean {
    const word = this.word(index);
    if (this.dated(index)) return true;
    if (PART_EDGE.test(word))
      return /^of$/i.test(this.word(index + 1)) && step < 0;
    if (step < 0 && LEFT_DIRECTION.test(word)) return true;
    if (step > 0 && RIGHT_SELF.test(word)) return true;
    if (JOIN.test(word) || LEFT_DIRECTION.test(word))
      return this.beyond(index, step);
    return false;
  }
}

export function unaccountedSpan(
  text: string,
  rest: string,
  matches: readonly { readonly start: number; readonly end: number }[]
): { from: number; to: number } | undefined {
  const reading = new Reading(text, rest);
  const { tokens, used } = reading;
  for (const match of matches) {
    const first = tokens.findIndex((token) => token.end > match.start);
    if (first < 0) continue;
    let last = first;
    while (last + 1 < tokens.length && tokens[last + 1].start < match.end)
      last++;
    const flagged: number[] = [];
    for (const step of [-1, 1]) {
      for (
        let index = step < 0 ? first - 1 : last + 1;
        index >= 0 && index < tokens.length;
        index += step
      ) {
        if (used[index] || GLUE.test(reading.word(index))) continue;
        if (reading.flags(index, step)) {
          flagged.push(index);
          continue;
        }
        if (reading.plain(index) || !JOIN.test(reading.word(index))) break;
      }
    }
    if (flagged.length)
      return {
        from: tokens[Math.min(first, ...flagged)].start,
        to: tokens[Math.max(last, ...flagged)].end
      };
  }
  return undefined;
}

/** Silence is never an outcome for date-like words. */
export function unreadSpan(
  text: string
): { from: number; to: number } | undefined {
  const reading = new Reading(text, text);
  const index = reading.tokens.findIndex((_token, at) => {
    const word = reading.word(at);
    const token = reading.tokens[at];
    const joined =
      /[-–/:.\w]/.test(text.charAt(token.start - 1)) ||
      /^(?:[-–/\w]|[:.][\w])/.test(text.slice(token.end, token.end + 2));
    if (/^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(word))
      return true;
    if (/^(?:19[5-9]\d|20[0-4]\d)$/.test(word))
      return !joined && !COUNTED.test(reading.word(at + 1));
    if (NUMBER_RE.test(word) && !/^\d/.test(word)) return false;
    if (/^\d{1,4}$/.test(word)) return false;
    if (CALENDAR_UNIT_RE.test(word) || DURATION_UNIT_RE.test(word)) {
      const before = reading.word(at - 1);
      const after = reading.word(at + 1);
      return (
        /^(?:ago|back|hence|later|earlier|before|after|from)$/i.test(after) ||
        /^(?:last|past|previous|next|coming|this)$/i.test(before) ||
        (CALENDAR_UNIT_RE.test(word) &&
          /^(?:\d{1,4}|[a-z]+)$/i.test(before) &&
          NUMBER_RE.test(before) &&
          !/^an?$/i.test(before) &&
          /^(?:in|within|over|for|during|last|past|next|previous)$/i.test(
            reading.word(at - 2)
          ))
      );
    }
    if (MONTH_RE.test(word) && !/^[a-z]/.test(word)) {
      const before = reading.word(at - 1);
      if (!MONTH_LEAD.test(before) && !NUMBER_RE.test(reading.word(at + 1)))
        return false;
    }
    return reading.dated(at);
  });
  if (index < 0) return undefined;
  const token = reading.tokens[index];
  return { from: token.start, to: token.end };
}

export type StrayReason =
  | "unread"
  | "time-zone"
  | "part-of-day"
  | "vague-period"
  | "exclusion"
  | "several-dates"
  | "recurring"
  | "alternatives"
  | "event-relative";

export interface Stray {
  readonly from: number;
  readonly to: number;
  readonly reason: StrayReason;
}

type Kind =
  | "clock"
  | "zone"
  | "year"
  | "number"
  | "ordinal"
  | "unit"
  | "month"
  | "weekday"
  | "daypart"
  | "day"
  | "relation"
  | "hedge"
  | "join"
  | "filler"
  | "preposition"
  | "other";

const STRONG: ReadonlySet<Kind> = new Set<Kind>([
  "clock",
  "zone",
  "year",
  "unit",
  "month",
  "weekday",
  "daypart",
  "day"
]);
const LINKING: ReadonlySet<Kind> = new Set<Kind>([
  "join",
  "filler",
  "preposition"
]);

const SENTENCE_TOKEN = regExp(
  [
    DAY_PART_PHRASE,
    "(?<![\\d.:/])\\d{1,2}[:.h]\\d{2}(?:[:.]\\d{2})?(?![.:/]?\\d)(?:\\s?[ap]\\.?m\\b\\.?)?",
    "\\d{1,2}\\s?[ap]\\.?m\\b\\.?",
    "(?<=\\d\\s?)[+]\\d{2}:?\\d{2}\\b",
    "@[A-Za-z_]+(?:\\/[A-Za-z_+-]+)+",
    "['’]\\d{2}\\b",
    "[\\p{L}\\p{N}]+(?:['’]\\p{L}+)?",
    "\\.\\.|[,–&+-]|[;?!()]|\\.(?=\\s|$)"
  ].join("|"),
  "giu"
);
const ORDINAL_WORD_RE = regExp(
  `^(?:\\d{1,2}(?:st|nd|rd|th)|${Object.keys(ORDINAL_WORDS).join("|")})$`,
  "i"
);
const UNIT_WORD_RE =
  /^(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|fortnights?|weekends?|months?|quarters?|years?|decades?)$/i;
const SMALL_UNIT_RE = /^(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)$/i;
const NUMBER_WORD_RE = regExp(`^(?:${CARDINALS}|thousand|dozen)$`, "i");
const RELATION_WORD_RE =
  /^(?:before|after|since|until|till|following|preceding|first|last|final|next|starting|ending|minus|previous|prior|past|coming|this|early|late|mid|start|end|beginning|middle|earlier|later|onwards?|between|from|by|except|excluding|every|each|either)$/i;
const CROSSES_PREPOSITION_RE =
  /^(?:early|late|mid|earlier|later|except|excluding|minus|until|till|since|before|after)$/i;
const POINTS_RIGHT_HEDGE_RE =
  /^(?:about|around|roughly|approximately|approx|circa)$/i;
const FUNCTION_WORD_RE = regExp(`^${FUNCTION_WORD}$`, "i");
const ATTACHES_LEFT_RE =
  /^(?:until|till|since|before|after|following|preceding|prior|earlier|later|early|late|mid|onwards?|minus|except|excluding)$/i;
const ZONE_REMARK_FILLER_RE = regExp(
  `^(?:${ZONE_ABBREVIATION}|local|times?|timestamps?|hours?|timezone|zone|in|at|as|is|are|was|were|all|both|each|every|everything|and|or|not|sure|i|think|guess|maybe|probably|please|pls|it|they|this|that|that's|thats|it's|its|by|the|way|btw|clocks?|these|those|read|shown|given|use|using|assume|assuming|hers|his|theirs|ours|mine|our|my|her|their)$`,
  "i"
);
const HEDGE_WORD_RE =
  /^(?:about|around|roughly|approximately|approx|circa|ish|thereabouts)$/i;
const JOIN_WORD_RE = /^(?:to|through|thru|and|or|plus|but|&|\+)$/i;
const FILLER_WORD_RE =
  /^(?:the|a|an|of|very|whole|full|complete|calendar|entire|same|that|exactly|precisely|just|only|both|all|not|,|-|–|\.\.)$/i;
const PREPOSITION_WORD_RE =
  /^(?:on|in|at|for|during|over|within|throughout|across)$/i;
const PART_PHRASE_RE = regExp(`^${DAY_PART_PHRASE}$`, "i");
const PART_WORD_RE = regExp(`^(?:${DAY_PART_WORD}|lunchtime|midday)$`, "i");
const MEAL_RE = regExp(`^${MEAL_WORD}$`, "i");
const ZONE_WORD_RE = regExp(`^${ZONE_ABBREVIATION}$`, "i");
const SURE_ZONE_RE = /^(?:utc|gmt|zulu)$/i;
const SHY_WORD_RE =
  /^(?:may|mar|march|sat|sun|wed|dec|jan|june|april|august)$/i;
const ANAPHORA_RE = /^(?:that|same|both|all|those|these|either)$/i;
const AMOUNT_LEAD_RE = /^(?:once|twice|thrice|times|per|than|least|most)$/i;
const MEASURE_LEAD_RE =
  /^(?:lasting|lasted|lasts|took|takes|only|age|aged|warranty|contract|plan|lifespan)$/i;
const RIGHT_SUPPORT_RE =
  /^(?:ago|back|hence|later|earlier|before|after|prior|from|ending|starting|to|until|till|through|thru|and|follows|followed|following|immediately|directly|right|just|comes)$/i;
const UNIT_LINK_RE =
  /^(?:the|of|a|an|-|–|,|that|same|very|whole|full|complete|calendar|entire)$/i;
const SUPPORT_RE =
  /^(?:in|on|since|until|till|from|last|this|next|by|before|after|during|of|through|thru|to|between|early|late|mid|every|each)$/i;
const UNIT_RELATION_RE =
  /^(?:before|after|since|until|till|through|thru|following|preceding|first|last|final|next|starting|ending|plus|minus|previous|prior|past|coming|either|leading|early|late|mid|start|end|beginning|middle|earlier|later|hence|onwards?|back|ago|this|subsequent|succeeding|ensuing)$/i;
const PRONOUN_LEAD_RE = /^(?:each|every|which|the|that|this|any|no|one)$/i;
const MEAL_LEAD_RE =
  /^(?:at|after|over|during|around|before|by|until|till|since|from|through)$/i;
const NOW_LEAD_RE = /^(?:to|until|till|through|and|between|from|right|up)$/i;
const SIZE_RE =
  /^(?:mb|gb|kb|tb|%|percent|km|kg|aed|usd|eur|dollars?|euros?|dirhams?)$/i;
const WINDOW_NOUN_RE =
  /^(?:span|window|period|block|interval|stretch|slot|range|gap)$/i;
const CLAUSE_START_RE = regExp(`^\\s*,?\\s*${CLAUSE_START}\\b`, "i");
const HEDGE_TAIL_RE = regExp(`^\\s*,?\\s*(?:${HEDGE_TAIL})(?![\\w-])`, "i");
const HEDGE_HEAD_RE = regExp(
  `(?<![\\w-])(?:${HEDGE_TAIL})\\s*,?\\s*(?:(?:on|in|at|for|during|over|within|throughout|across|the|an?)\\s+)*$`,
  "i"
);
const RANGE_OPENER_RE = /^(?:from|between|since|starting|beginning)$/i;
const POSSESSIVE_RE = /['’]s$/i;
const COUNT_LEAD_RE =
  /^(?:for|of|across|over|throughout|with|has|have|had|about|around|nearly|almost|exactly|all|those|these|the)$/i;
const SHIFT_WORD_RE = /^(?:ago|back|hence|earlier|later)$/i;
const SHIFT_NEXT_PHRASE_RE = /^(?:this|last|today|yesterday|than)$/i;
const QUANTIFIER_RE = /^(?:all|both|either)$/i;
/** After "to": a clause, an event or a time, so not the one who receives. */
const NOT_A_RECEIVER_RE = regExp(
  `^\\s*(?:when(?:ever)?|whatever|whichever|while|once|where(?:ver)?|(?:he|she|they|it|we|i|you|someone|somebody|anyone|everybody|everyone)\\s+\\p{L}|(?:(?:the|his|her|their|its|our|my|that|this)\\s+)?(?:${MEAL_WORD}|${DAY_PART_WORD}|arrest|arrival|departure|return|release|death|wedding|birthday|funeral|trip|flight|journey|meeting|interview|hearing|trial|appointment|shift|holidays?|vacation|party|surgery|operation|accident|incident|crash|move|visit|handover|check-?in|boarding|landing|end|start|beginning|close|present|moment|date|day|time|point|weekend)\\b)`,
  "iu"
);

const ZONE_REMARK_TIME_RE = regExp(
  `\\d{1,2}:\\d{2}|\\d\\s?[ap]\\.?m\\b|\\b(?:noon|midnight|today|yesterday|tomorrow|ago|${WEEKDAY}|(?:19|20)\\d{2})\\b`,
  "i"
);

const ZONE_REMARK_VERB_RE =
  /^(.*?\p{L}.*?)\s+(?:is|are|was|were|shows|showed|uses|used|switches|switched|runs|ran|displays|displayed|keeps|kept|flips|mixes|mixed|alternates|converts|stays)\b/iu;

/** A zone named in a statement about something else than the time asked for. */
export function zoneRemark(text: string, at: number): boolean {
  const cuts = [...text.slice(0, at).matchAll(/[,;?!()]|\.(?=\s)/g)];
  const from = cuts.length ? cuts[cuts.length - 1].index + 1 : 0;
  const stop = /[,;?!()]|\.(?=\s|$)/.exec(text.slice(at));
  const segment = text.slice(from, stop ? at + stop.index : text.length);
  if (ZONE_REMARK_TIME_RE.test(segment)) return false;
  const stated = ZONE_REMARK_VERB_RE.exec(text.slice(from, at));
  if (!stated) return false;
  const subject = stated[1].match(/\p{L}[\p{L}'’]*/gu) ?? [];
  return subject.some((word) => !ZONE_REMARK_FILLER_RE.test(word));
}

interface Run {
  readonly first: number;
  readonly last: number;
}

/** The sentence as runs of time words: each run is read whole or asked about. */
class Sentence {
  readonly tokens: Token[];
  readonly used: boolean[];
  readonly kinds: Kind[];
  /** Words written with 's: an ordinal that owns the next noun cannot count it. */
  private readonly owning: boolean[];
  private readonly anyUsed: boolean;
  private clocks: number;

  constructor(
    private readonly text: string,
    rest: string
  ) {
    this.tokens = [...text.matchAll(SENTENCE_TOKEN)].map((match) => {
      const word = match[0].replace(POSSESSIVE_RE, "");
      return {
        start: match.index,
        end: match.index + word.length,
        word
      };
    });
    this.owning = this.tokens.map((token) =>
      POSSESSIVE_RE.test(text.slice(token.end, token.end + 2))
    );
    this.used = this.tokens.map(
      (token) => !rest.slice(token.start, token.end).trim()
    );
    this.kinds = this.tokens.map((_token, index) => this.rawKind(index));
    this.anyUsed = this.used.some(Boolean);
    this.clocks = this.kinds.filter((kind) => kind === "clock").length;
    const timed = this.anyUsed || this.clocks > 0;
    for (let index = this.tokens.length - 1; index >= 0; index--) {
      if (this.used[index]) continue;
      const kind = this.settled(index, timed);
      this.clocks +=
        Number(kind === "clock") - Number(this.kinds[index] === "clock");
      this.kinds[index] = kind;
    }
  }

  word(index: number): string {
    return this.tokens[index]?.word ?? "";
  }

  private adjacent(index: number, step: number): string {
    const token = this.tokens[index];
    const other = this.tokens[index + step];
    if (!token || !other) return "";
    return (step < 0 ? other.end === token.start : other.start === token.end)
      ? other.word
      : "";
  }

  private rawKind(index: number): Kind {
    const word = this.word(index);
    if (
      /^(?:first|last)$/i.test(word) &&
      /^thing$/i.test(this.word(index + 1)) &&
      this.used[index - 1]
    )
      return "daypart";
    if (/^(?:@|[+]\d)/.test(word)) return "zone";
    if (/^\d{1,2}(?::\d{2}|h\d{2}|(?:[.]\d{2})?\s?[ap]\.?m\.?$)/i.test(word))
      return "clock";
    if (/^\d{1,2}\.\d{2}$/.test(word)) return "number";
    if (/^['’]\d{2}$/.test(word)) return "year";
    if (/^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(word))
      return "year";
    if (/^(?:19|20)\d{2}s?$/.test(word)) return "year";
    if (/^\d{1,4}$/.test(word)) return "number";
    if (/^\d/.test(word))
      return ORDINAL_WORD_RE.test(word) ? "ordinal" : "other";
    if (/^(?:noon|midnight)$/i.test(word)) return "clock";
    if (
      /^(?:today|yesterday|tomorrow|ago|hence|ytd|mtd|qtd|wtd|now|time)$/i.test(
        word
      )
    )
      return "day";
    if (/^(?:q[1-4]|h[12])$/i.test(word)) return "day";
    if (MONTH_RE.test(word)) return "month";
    if (WEEKDAY_RE.test(word)) return "weekday";
    if (/^second$/i.test(word))
      return /^(?:\d+|an?|per|one|split)$/i.test(this.word(index - 1))
        ? "unit"
        : "ordinal";
    if (UNIT_WORD_RE.test(word)) return "unit";
    if (
      PART_PHRASE_RE.test(word) ||
      PART_WORD_RE.test(word) ||
      MEAL_RE.test(word)
    )
      return "daypart";
    if (ZONE_WORD_RE.test(word)) return "zone";
    if (NUMBER_WORD_RE.test(word)) return "number";
    if (ORDINAL_WORD_RE.test(word)) return "ordinal";
    if (RELATION_WORD_RE.test(word)) return "relation";
    if (HEDGE_WORD_RE.test(word)) return "hedge";
    if (JOIN_WORD_RE.test(word)) return "join";
    if (FILLER_WORD_RE.test(word)) return "filler";
    if (PREPOSITION_WORD_RE.test(word)) return "preposition";
    return "other";
  }

  private skip(index: number, step: number, pattern: RegExp): number {
    let at = index + step;
    while (at >= 0 && at < this.tokens.length && pattern.test(this.word(at)))
      at += step;
    return at;
  }

  private dated(index: number): boolean {
    const word = this.word(index);
    return (
      this.used[index] ||
      /^\d/.test(word) ||
      ORDINAL_WORD_RE.test(word) ||
      MONTH_RE.test(word) ||
      WEEKDAY_RE.test(word)
    );
  }

  /** A word that is also a name or an ordinary word needs a date word beside it. */
  private supported(index: number): boolean {
    const before = this.skip(index, -1, /^(?:the|of)$/i);
    const after = this.skip(index, 1, /^(?:the|of|,)$/i);
    return (
      (before >= 0 &&
        (this.dated(before) || SUPPORT_RE.test(this.word(before)))) ||
      (after < this.tokens.length &&
        (this.dated(after) ||
          /^(?:(?:19|20)\d{2}|['’]\d{2})$/.test(this.word(after)) ||
          (/^(?:-|–|to|and|&|\+)$/i.test(this.word(after)) &&
            this.dated(after + 1))))
    );
  }

  /** "The end of that month", "until that day": an edge of the period pointed at. */
  private bounded(anaphor: number): boolean {
    const before = this.skip(
      anaphor,
      -1,
      /^(?:the|same|very|that|those|these)$/i
    );
    const word = this.word(before);
    if (/^(?:until|till|through|thru|since|before|after)$/i.test(word))
      return true;
    return (
      /^of$/i.test(word) &&
      /^(?:start|end|beginning|middle)$/i.test(
        this.word(this.skip(before, -1, /^the$/i))
      )
    );
  }

  /** A unit counts when a count or a relation holds it, not as a noun or a measure. */
  private held(index: number): boolean {
    const next = this.word(index + 1);
    if (/^as$/i.test(next)) return true;
    if (/^old$/i.test(next)) return false;
    const start = this.tokens[index - 1]?.start ?? 0;
    if (/[<>≤≥]\s*$/.test(this.text.slice(Math.max(0, start - 2), start)))
      return false;
    if (
      /^\d+$/.test(next) &&
      !this.used[index + 1] &&
      !SUPPORT_RE.test(this.word(index - 1)) &&
      !UNIT_RELATION_RE.test(this.word(index - 1)) &&
      /^[a-z]/i.test(this.word(index + 2))
    )
      return false;
    if (this.adjacent(index, -1) === "-") return WINDOW_NOUN_RE.test(next);
    const beyond = this.skip(index + 2, 1, /^the$/i);
    const shifted =
      SHIFT_WORD_RE.test(next) &&
      !(
        /^(?:earlier|later)$/i.test(next) &&
        (SHIFT_NEXT_PHRASE_RE.test(this.word(index + 2)) ||
          (/^that$/i.test(this.word(index + 2)) &&
            UNIT_WORD_RE.test(this.word(index + 3))) ||
          (/^(?:in|on)$/i.test(this.word(index + 2)) &&
            (/^\d/.test(this.word(beyond)) ||
              MONTH_RE.test(this.word(beyond)) ||
              WEEKDAY_RE.test(this.word(beyond)))))
      );
    let left = index - 1;
    while (
      left >= 0 &&
      (UNIT_LINK_RE.test(this.word(left)) ||
        (ORDINAL_WORD_RE.test(this.word(left)) &&
          ANAPHORA_RE.test(this.word(left - 1))))
    ) {
      if (ANAPHORA_RE.test(this.word(left))) return this.bounded(left);
      left -= 1;
    }
    if (shifted && QUANTIFIER_RE.test(this.word(left))) return true;
    if (ANAPHORA_RE.test(this.word(left))) return this.bounded(left);
    const counted = (word: string): boolean =>
      /^\d/.test(word) || NUMBER_RE.test(word) || ORDINAL_WORD_RE.test(word);
    let lead = left;
    while (lead >= 0 && (counted(this.word(lead)) || this.word(lead) === "-"))
      lead -= 1;
    const count = lead !== left;
    while (count && lead >= 0 && UNIT_LINK_RE.test(this.word(lead))) lead -= 1;
    if (shifted && (count || /^an?$/i.test(this.word(index - 1)))) return true;
    if (AMOUNT_LEAD_RE.test(this.word(lead))) return false;
    if (
      count &&
      (ANAPHORA_RE.test(this.word(lead)) ||
        MEASURE_LEAD_RE.test(this.word(lead)) ||
        (/^(?:is|was|of)$/i.test(this.word(lead)) &&
          MEASURE_LEAD_RE.test(this.word(lead - 1))))
    )
      return false;
    if (/^of$/i.test(next)) {
      const target = this.skip(index, 1, UNIT_LINK_RE);
      const word = this.word(target);
      if (
        !this.used[target] &&
        !/^\d/.test(word) &&
        !UNIT_WORD_RE.test(word) &&
        !MONTH_RE.test(word) &&
        !WEEKDAY_RE.test(word) &&
        !/^(?:today|yesterday|tomorrow|last|this|next|previous)$/i.test(word) &&
        !(
          count &&
          SMALL_UNIT_RE.test(this.word(index)) &&
          this.openClockStart()
        )
      )
        return false;
    }
    const before = this.word(left);
    const after = this.skip(index, 1, UNIT_LINK_RE);
    return (
      this.used[left] ||
      counted(before) ||
      SUPPORT_RE.test(before) ||
      UNIT_RELATION_RE.test(before) ||
      (after < this.tokens.length &&
        (this.used[after] ||
          /^\d/.test(this.word(after)) ||
          RIGHT_SUPPORT_RE.test(this.word(after))))
    );
  }

  /** A read start such as "from 15:30 last Friday", which a length can close. */
  private openClockStart(): boolean {
    return this.tokens.some(
      (_token, at) =>
        this.used[at] &&
        CLOCK_RE.test(this.word(at)) &&
        /^(?:from|starting|since)$/i.test(this.word(at - 1))
    );
  }

  private remark(index: number): boolean {
    const edge = (at: number): boolean =>
      at < 0 || at >= this.tokens.length || /^[,;?!.()]$/.test(this.word(at));
    let first = index;
    while (!edge(first - 1)) first--;
    let last = index;
    while (!edge(last + 1)) last++;
    for (let at = first; at <= last; at++)
      if (this.used[at] || this.kinds[at] === "clock") return false;
    return zoneRemark(this.text, this.tokens[index].start);
  }

  /** The kind a word has in this sentence, once its neighbours are known. */
  private settled(index: number, timed: boolean): Kind {
    const kind = this.kinds[index];
    const word = this.word(index);
    const before = this.word(index - 1);
    const next = this.tokens[index + 1];
    if (kind === "day" && /^now$/i.test(word))
      return NOW_LEAD_RE.test(before) ? "day" : "other";
    if (kind === "day" && /^time$/i.test(word))
      return /^(?:this|same)$/i.test(before) &&
        (/^at$/i.test(this.word(index - 2)) ||
          this.used[index + 1] ||
          /^(?:yesterday|tomorrow|last|next|ago|\d.*)$/i.test(
            this.word(index + 1)
          ))
        ? "day"
        : "other";
    if (kind === "month" || kind === "weekday") {
      if (
        /^[A-Z][a-z]/.test(this.word(index + 1)) &&
        this.kinds[index + 1] === "other"
      )
        return "other";
      return !SHY_WORD_RE.test(word) || this.supported(index) ? kind : "other";
    }
    if (kind === "unit") return this.held(index) ? "unit" : "other";
    if (kind === "year")
      return /[-/:.\w]/.test(this.adjacent(index, -1)) ||
        /[-/:\w]/.test(this.adjacent(index, 1)) ||
        /^(?:[:/]\S|\.\d)/.test(this.text.slice(this.tokens[index].end)) ||
        (/^(?:by|x)$/i.test(before) && /^\d+$/.test(this.word(index - 2))) ||
        (COUNTED.test(this.word(index + 1)) &&
          !this.used[index + 1] &&
          COUNT_LEAD_RE.test(before))
        ? "other"
        : "year";
    if (kind === "clock")
      return SIZE_RE.test(this.word(index + 1)) ? "other" : "clock";
    if (kind === "zone") {
      if (!timed || this.remark(index)) return "other";
      if (/^[@+]/.test(word) || SURE_ZONE_RE.test(word)) return "zone";
      const beside = [index - 1, index + 1].some(
        (other) => this.used[other] || this.kinds[other] === "clock"
      );
      const clocked =
        this.clocks > 0 &&
        !/^(?:wet|amt|sgt|est|ist|ect|sst|ast|hst)$/.test(word);
      return word === word.toUpperCase() || beside || clocked
        ? "zone"
        : "other";
    }
    if (kind === "daypart" && MEAL_RE.test(word))
      return MEAL_LEAD_RE.test(before) ||
        [index - 1, index + 1].some(
          (other) => this.used[other] || STRONG.has(this.kinds[other])
        )
        ? "daypart"
        : "other";
    if (kind === "number" || kind === "ordinal") {
      if (/^one$/i.test(word) && PRONOUN_LEAD_RE.test(before)) return "other";
      const compound =
        /^[-–]$/.test(before) && NUMBER_WORD_RE.test(this.word(index - 2));
      const head = compound ? index - 2 : index;
      const governed =
        kind === "ordinal" &&
        /^(?:on|since|until|till|from|by|before|after)$/i.test(
          this.word(this.skip(head, -1, /^the$/i))
        );
      const sizeable =
        /^\d/.test(word) ||
        compound ||
        (ORDINAL_WORDS[word.toLowerCase()] ?? 0) >= 4;
      const read = this.anyUsed;
      const counted = this.skip(index, 1, /^(?:of|the)$/i);
      const monthBefore = this.skip(head, -1, /^the$/i);
      if (
        kind === "ordinal" &&
        monthBefore >= 0 &&
        MONTH_RE.test(this.word(monthBefore)) &&
        (this.used[monthBefore] ||
          (this.kinds[monthBefore] === "month" &&
            !SHY_WORD_RE.test(this.word(monthBefore))))
      )
        return "day";
      if (
        !this.owning[index] &&
        this.kinds[counted] === "other" &&
        /^\p{L}/u.test(this.word(counted)) &&
        !FUNCTION_WORD_RE.test(this.word(counted)) &&
        !this.used[counted]
      )
        return governed && read && sizeable ? "day" : "other";
      if (
        governed ||
        (kind === "ordinal" &&
          read &&
          sizeable &&
          /^the$/i.test(this.word(head - 1)))
      )
        return "day";
      const labelled =
        /^\d{1,4}$/.test(word) &&
        index > 0 &&
        this.kinds[index - 1] === "other" &&
        /^\p{L}/u.test(before) &&
        !this.used[index - 1];
      const datePart =
        next !== undefined &&
        (this.kinds[index + 1] === "month" ||
          this.kinds[index + 1] === "unit" ||
          (/^(?:-|–|to|and|or)$/i.test(next.word) &&
            /^\d/.test(this.word(index + 2))));
      if (labelled && !datePart) return "other";
    }
    return kind;
  }

  private strong(index: number): boolean {
    return this.used[index] || STRONG.has(this.kinds[index]);
  }

  private member(index: number): boolean {
    return this.used[index] || this.kinds[index] !== "other";
  }

  runs(): Run[] {
    const runs: Run[] = [];
    const count = this.tokens.length;
    let index = 0;
    while (index < count) {
      if (!this.member(index)) {
        index++;
        continue;
      }
      let last = index;
      while (last + 1 < count && this.member(last + 1)) last++;
      let first = index;
      for (;;) {
        let preposition = first;
        while (preposition <= last && this.kinds[preposition] !== "preposition")
          preposition++;
        if (preposition > last) break;
        let attached = false;
        for (let at = first; at < preposition && !attached; at++)
          attached =
            this.used[at] ||
            this.strong(at) ||
            (this.kinds[at] === "relation" &&
              CROSSES_PREPOSITION_RE.test(this.word(at))) ||
            this.kinds[at] === "hedge";
        if (attached) break;
        first = preposition + 1;
      }
      let end = last;
      while (
        first <= end &&
        LINKING.has(this.kinds[first]) &&
        !this.used[first]
      )
        first++;
      while (
        end >= first &&
        !this.used[end] &&
        (LINKING.has(this.kinds[end]) ||
          (this.kinds[end] === "relation" &&
            !ATTACHES_LEFT_RE.test(this.word(end))) ||
          (this.kinds[end] === "hedge" &&
            POINTS_RIGHT_HEDGE_RE.test(this.word(end))))
      )
        end--;
      if (first <= end) runs.push({ first, last: end });
      index = last + 1;
    }
    return runs;
  }

  private reason(run: Run, index: number): StrayReason {
    const kind = this.kinds[index];
    const word = this.word(index);
    if (kind === "zone") return "time-zone";
    if (kind === "daypart") return "part-of-day";
    if (kind === "hedge") return "vague-period";
    if (/^(?:early|late|mid|earlier|later)$/i.test(word)) return "part-of-day";
    if (/^(?:except|excluding|minus)$/i.test(word)) return "exclusion";
    if (/^(?:every|each)$/i.test(word)) return "recurring";
    if (/^(?:until|till|before|after|since|following)$/i.test(word))
      return index === run.last ? "event-relative" : "unread";
    if (kind === "unit" && /^(?:earlier|later)$/i.test(this.word(index + 1)))
      return "event-relative";
    let join = index - 1;
    while (join > run.first && this.kinds[join] === "filler") join--;
    if (
      join > run.first &&
      ["weekday", "month", "day", "year"].includes(kind) &&
      this.kinds[join] === "join"
    )
      return /^or$/i.test(this.word(join))
        ? "alternatives"
        : /^(?:and|plus|&|\+)$/i.test(this.word(join))
          ? "several-dates"
          : "unread";
    return /^either$/i.test(word) ? "alternatives" : "unread";
  }

  private explained(run: Run, index: number, clocked: boolean): boolean {
    if (
      this.kinds[index] === "unit" &&
      /^the$/i.test(this.word(index - 1)) &&
      this.used[index + 1] &&
      /^\d/.test(this.word(index + 1))
    )
      return true;
    if (clocked || !/^for$/i.test(this.word(run.first - 1))) return false;
    for (let at = run.first; at <= run.last; at++)
      if (
        this.used[at] ||
        (this.strong(at) && !SMALL_UNIT_RE.test(this.word(at)))
      )
        return false;
    return true;
  }

  private clauseEnd(from: number): number {
    const stop = /[;?!]|\.(?=\s|$)/.exec(this.text.slice(from));
    return stop ? from + stop.index : this.text.length;
  }

  /** What follows a read run: an event, an unfinished range, or a hedge. */
  private tail(run: Run): Stray | undefined {
    let read = false;
    for (let at = run.first; at <= run.last; at++) read ||= this.used[at];
    if (!read) return undefined;
    const from = this.tokens[run.first].start;
    const end = this.tokens[run.last].end;
    const after = this.text.slice(end);
    const hedge = HEDGE_TAIL_RE.exec(after);
    if (hedge)
      return { from, to: end + hedge[0].length, reason: "vague-period" };
    const lead = HEDGE_HEAD_RE.exec(this.text.slice(0, from));
    if (lead) return { from: lead.index, to: end, reason: "vague-period" };
    let next = run.last + 1;
    while (this.kinds[next] === "filler" && !this.used[next]) next++;
    const join = this.tokens[next];
    if (!join || this.kinds[next] !== "join" || this.used[next])
      return undefined;
    const behind = this.text.slice(join.end);
    if (!/^\s*[\p{L}\p{N}]/u.test(behind)) return undefined;
    if (/^to$/i.test(join.word) && !NOT_A_RECEIVER_RE.test(behind))
      return undefined;
    const ranged = /^(?:to|through|thru)$/i.test(join.word);
    let opened = false;
    for (let at = run.first; at <= run.last && !opened; at++)
      opened = this.used[at] && RANGE_OPENER_RE.test(this.word(at));
    const clause = CLAUSE_START_RE.test(behind);
    const listed = /^(?:and|or|plus|&|\+)$/i.test(join.word);
    if (
      (ranged && (clause || opened)) ||
      (listed && /^\s*(?:when|whenever|whatever)\b/i.test(behind))
    )
      return { from, to: this.clauseEnd(join.end), reason: "event-relative" };
    return undefined;
  }

  stray(clocked: boolean): Stray | undefined {
    for (const run of this.runs()) {
      let live = false;
      for (let at = run.first; at <= run.last && !live; at++)
        live = this.strong(at);
      if (!live) continue;
      for (let at = run.first; at <= run.last; at++) {
        if (this.used[at] || LINKING.has(this.kinds[at])) continue;
        if (this.explained(run, at, clocked)) continue;
        const hedged = HEDGE_TAIL_RE.test(
          this.text.slice(this.tokens[run.last].end)
        );
        const reason = hedged ? "vague-period" : this.reason(run, at);
        const to =
          reason === "event-relative"
            ? this.clauseEnd(this.tokens[run.last].end)
            : this.tokens[run.last].end;
        return { from: this.tokens[run.first].start, to, reason };
      }
      const tail = this.tail(run);
      if (tail) return tail;
    }
    const open = this.anyUsed
      ? this.tokens.findIndex(
          (token, at) => !this.used[at] && /^(?:until|till)$/i.test(token.word)
        )
      : -1;
    return open < 0
      ? undefined
      : {
          from: this.tokens[open].start,
          to: this.clauseEnd(this.tokens[open].end),
          reason: "event-relative"
        };
  }
}

/** The first run of time words that the reading did not use whole. */
export function strayTimeWords(
  text: string,
  rest: string,
  clocked = false
): Stray | undefined {
  return new Sentence(text, rest).stray(clocked);
}
