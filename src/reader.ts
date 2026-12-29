import moment from "moment-timezone/moment-timezone";
import { hijriMention } from "./hijri";
import {
  fixedOffsetInstant,
  inZone,
  zoneNames,
  zones as calendarZones
} from "./zones";
import { KNOWN_WORDS, editDistance } from "./spelling";
import {
  correctDateWords,
  normaliseDateWords,
  type Correction,
  rewrite,
  typedSpan,
  unchanged,
  type Rewritten
} from "./normalise";
import { compose, type ComposeHost, type Span } from "./compose";
import { maskRoles, sentenceCase } from "./roles";
import {
  strayTimeWords,
  unaccountedSpan,
  unreadSpan,
  zoneRemark
} from "./accounting";
import {
  AMBIGUOUS_ZONES,
  CODE_LINK,
  CODE_NOUN,
  SOURCE_NOUN,
  CONTACT_BOOK,
  CONTACT_FIELD,
  FRACTION_NOUN,
  FUNCTION_WORD,
  GOING_ON,
  HEDGE_TAIL,
  LABEL_NOUN,
  LASTING_THING,
  LISTED_WORD,
  MEAL_WORD,
  MONTH,
  SPAN_EDGE,
  SPAN_JOIN,
  TIME_WORDS,
  NAME_LIKE,
  NAMING_NOUN,
  NAMING_VERB,
  NUMBER_WORD,
  ORDINAL_THING,
  ORDINAL_WORDS,
  PAIR_NOUN,
  TEN_WORDS,
  TIME_AHEAD,
  READ_ZONE,
  SHOWING_VERB,
  UNIT_WORDS,
  WD,
  ZONE_ABBREVIATION,
  ZONE_OFFSETS,
  numberOf,
  timeWordDecision
} from "./lexicon";
import type { Civil } from "./civil";
import { configuredForms } from "./configured-forms";
import {
  conventions,
  conventionsKey,
  weekStartIndex,
  type Holiday
} from "./conventions";
import {
  namedDayForms,
  namedDayRanges,
  startsWithNamedDay,
  type NamedDayForce,
  type NamedDayIssue
} from "./named-days";
import { CalendoError } from "./errors";
import { partOf, regExp } from "./pattern";

export type Precision = "second" | "minute" | "day" | "week" | "month" | "year";

export interface CalendarRange {
  readonly start: string;
  readonly end: string;
  readonly startDay: string;
  readonly endDay: string;
  readonly zone: string;
  readonly span: string;
  readonly label: string;
  readonly basis: "relative" | "inferred" | "explicit";
  readonly anchor?: string;
  readonly normalisation?: string;
  readonly clock?: true;
  readonly precision: Precision;
  readonly endExclusive: string;
  /** The named days the period was read from. */
  readonly holidays?: readonly Holiday[];
}

export type QuestionReason =
  | "numeric-order"
  | "weekday-today"
  | "weekday-mismatch"
  | "next-weekday"
  | "vague-period"
  | "part-of-day"
  | "clock-day"
  | "bare-hour"
  | "event-relative"
  | "backwards"
  | "hijri"
  | "several-dates"
  | "from-when"
  | "until-when"
  | "time-or-date"
  | "rolling-or-calendar"
  | "exclusion"
  | "invalid-date"
  | "unread"
  | "weekend"
  | "named-period"
  | "month-week"
  | "part-of-period"
  | "alternatives"
  | "time-zone"
  | "name-or-day"
  | "country"
  | "observance"
  | "fractional-seconds"
  | "year-alone"
  | "clock-invalid"
  | "recurring";

export type Outcome =
  | {
      readonly status: "resolved";
      readonly clause: string;
      readonly range: CalendarRange;
    }
  | {
      readonly status: "clarify";
      readonly span: string;
      readonly reason: QuestionReason;
      readonly choices?: readonly string[];
      /** Readings already read, for choices that are not text to read again. */
      readonly offered?: readonly {
        readonly label: string;
        readonly range: CalendarRange;
      }[];
      /** The day said beside a part of the day: "at teatime on Sunday". */
      readonly day?: CalendarRange;
    };

export interface ContextRange {
  readonly start: string;
  readonly end: string;
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december"
];
const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday"
];
const ORD = "\\d{1,2}(?:st|nd|rd|th)?(?!\\d)";
const YEAR = "\\d{4}(?!\\d|:\\d)";
const NOT_COUNTED =
  "(?!\\s*(?:times?|calls?|sms|messages?|texts?|contacts?|people|records?|hours?|hrs?|minutes?|mins?|[ap]\\.?m\\b|h\\b|o['’]?clock|days?|weeks?|months?|years?)\\b)";
const SHORT_YEAR = `(?!,?\\s+\\d{2}(?![\\d:.])${NOT_COUNTED})`;
const TWO_YEAR = `,?\\s+\\d{2}(?![\\d:.])${NOT_COUNTED}`;
const APOSTROPHE_YEAR = ",?\\s*['’]\\d{2}(?!\\d)";
const DMY = `(?:${WD}[.,]?\\s*)?(?:the\\s+)?${ORD}(?:\\s+of)?[\\s-]+${MONTH}(?:,?[\\s-]+${YEAR}|${APOSTROPHE_YEAR}|${TWO_YEAR})?${SHORT_YEAR}`;
const MDY = `(?:${WD}[.,]?\\s*)?${MONTH}\\s*(?:the\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)(?!\\d)|\\d{1,2}(?!\\d)${NOT_COUNTED})(?:(?:,\\s*|\\s+)${YEAR}|${APOSTROPHE_YEAR})?${SHORT_YEAR}`;
const ISO_DAY = "\\d{4}-\\d{1,2}-\\d{1,2}(?![T\\d]|\\s+\\d{2}:)";
const NUMERIC =
  "(?:\\d{1,2}[/.-]\\d{1,2}[/.-](?:\\d{4}|\\d{2})|\\d{4}[/.]\\d{1,2}[/.]\\d{1,2})(?![\\d/.])";
const NUMERIC_NO_YEAR =
  "(?<=\\b(?:on|since|from|until|till|before|by|between|to|and)\\s)\\d{1,2}/\\d{1,2}(?![/\\d])";
const RELATIVE_DAY =
  "(?:today|yesterday|(?:the\\s+)?day\\s+before\\s+yesterday|(?:the\\s+)?day\\s+after\\s+tomorrow|tomorrow)";
const MONTH_END = `(?:the\\s+)?(?:first|1st|last|final)\\s+day\\s+of\\s+(?:the\\s+month\\s+of\\s+)?(?:${MONTH}(?:,?\\s+${YEAR})?|(?:this|last|next|previous|the\\s+previous|the\\s+current|the)\\s+month)`;
/** A date word that stands alone ends at a mark or a word it cannot count. */
const FREE_AFTER = `(?![\\w])(?=\\s*(?:$|[,;:?!()]|\\.(?:\\s|$)|(?!of\\b)${FUNCTION_WORD}\\b))`;
const ALONE_AFTER = `(?![\\w])(?=\\s*(?:$|[,;:?!()]|\\.(?:\\s|$)|(?:with|near|for|via|per|versus|vs|please|pls|thanks|which|who|whom|whose|what|where|why|how|when|while|if|but|because|also|too|again|only|just|still|yet|though|although|unless|whether|without|against|did|does|do)\\b|${ZONE_ABBREVIATION}(?![\\w])|@[A-Za-z_]+\\/|[+-]\\d{1,2}(?::?\\d{2})?(?![\\w])|${HEDGE_TAIL}(?![\\w-])))`;
const MONTH_DAY_ALONE = `(?:(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)(?=\\s*(?:$|[.,;:?!()&]|(?:at|from|between|and|to|until|till|through|onwards?|on|give|show|list|pull|get|find|tell|which|what|who|how|did|was|were|any)\\b))|(?<=\\b(?:(?:on|since|until|till|from|by|before|after|through|between|for)\\s+|(?:\\d{1,2}(?:st|nd|rd|th)|yesterday|today|tomorrow|${WD}|${MONTH})\\s*(?:to|and|&|-|–)\\s+)(?:the\\s+)?)(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)(?![\\w])(?!\\s+${ORDINAL_THING}))`;
const COUNT_WORD = `(?:\\d{1,4}|${NUMBER_WORD})`;
const WD_LONG =
  "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tues|thurs?|fri)";
const NTH =
  "(?:first|second|third|fourth|fifth|last|final|1st|2nd|3rd|4th|5th)";
const REL_MONTH_DAY = `(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)\\s+(?:of\\s+)?(?:the\\s+)?(?:(?:last|this|next|previous|current)\\s+)?month(?![\\w])|(?:last|this|next)\\s+month,?\\s+on\\s+the\\s+\\d{1,2}(?:st|nd|rd|th)`;
const NTH_WD = `(?:the\\s+)?${NTH}\\s+${WD}\\s+(?:of|in)\\s+(?:${MONTH}(?:,?\\s+${YEAR})?(?:\\s+(?:of\\s+)?(?:last|this|next)\\s+year|\\s+${COUNT_WORD}\\s+years?\\s+ago|\\s+the\\s+year\\s+before\\s+last)?|(?:last|this|next)\\s+month|the\\s+month\\s+before\\s+last|(?:the\\s+)?(?:last|previous|this|next)\\s+year|${YEAR})`;
const EDGE_DAY = `(?:the\\s+)?(?:first|1st|last|final|second[\\s-]to[\\s-]last)\\s+day\\s+of\\s+(?:${YEAR}|(?:the\\s+)?(?:last|this|next|previous|current)\\s+(?:year|week|quarter)|the\\s+(?:year|week|quarter))(?:,?\\s+${WD})?`;
const UNIT_EDGE = `(?:the\\s+)?(?:start|beginning|end)\\s+of\\s+(?:(?:the\\s+)?(?:(?:last|this|next|previous|current)\\s+)?(?:week|month|quarter|year)|(?:last|this)\\s+${WD}|${DMY}|${MDY})`;
const WEEK_WD = `(?:the\\s+)?${WD}\\s+(?:of\\s+)?(?:the\\s+)?(?:(?:last|this|next|previous)\\s+week|week\\s+before\\s+last|${COUNT_WORD}\\s+weeks?\\s+ago)|(?:(?:last|this|next|previous)\\s+week|${COUNT_WORD}\\s+weeks?\\s+ago),?\\s+(?:on\\s+)?(?:the\\s+)?${WD}|${WD}\\s+before\\s+last|(?:the\\s+)?${WD},?\\s+(?:of\\s+|in\\s+)?(?:(?:that|the)\\s+same|that)\\s+week`;
const WEEKDAY_DAY = `(?:(?:last|this|next|coming|previous)\\s+${WD}|(?<=\\b(?:on|since|until|till|from|to|by|before|after|starting|through|and)\\s+)${WD}|${WD_LONG})(?![\\w]|\\.\\w)(?!\\s*,?\\s*(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?(?:\\s+(?:of\\s+)?${MONTH}|[/.-]\\d(?!\\d?(?::\\d{2})?\\s*[ap]\\.?m\\b)))`;
const YEAR_REL_DAY = `(?:(?:${ORD}(?:\\s+of)?[\\s-]+${MONTH}|${MONTH}\\s*(?:the\\s+)?${ORD}|(?:the\\s+)?(?:first|1st|last|final)\\s+day\\s+of\\s+${MONTH})(?![\\s,]*\\d{4}),?\\s+(?:of\\s+|in\\s+)?(?:(?:last|this|next)\\s+year|${COUNT_WORD}\\s+years?\\s+ago|the\\s+year\\s+before\\s+last|(?:that|the)\\s+same\\s+year|that\\s+year)|(?:${ORD}(?:\\s+of)?[\\s-]+${MONTH}|${MONTH}\\s*(?:the\\s+)?${ORD}|(?:the\\s+)?(?:(?:first|1st|last|final)\\s+day\\s+of|end\\s+of)\\s+${MONTH}),?\\s+(?:the\\s+following\\s+year|the\\s+next\\s+year|the\\s+year\\s+after))`;
const BASE_DAY = `(?:${YEAR_REL_DAY}|${REL_MONTH_DAY}|${NTH_WD}|${EDGE_DAY}|${UNIT_EDGE}|${WEEK_WD}|${MONTH_END}|${DMY}|${MDY}|${ISO_DAY}|${NUMERIC}|${NUMERIC_NO_YEAR}|${RELATIVE_DAY}|${MONTH_DAY_ALONE}|${WEEKDAY_DAY})`;
const ANCHOR_DAY = `(?:${BASE_DAY}|(?:the\\s+)?date\\s+${COUNT_WORD}\\s+(?:days?|weeks?|months?|years?)\\s+ago|(?:the\\s+)?(?:start|beginning|end)\\s+of\\s+(?:the\\s+)?(?:this|last|next|previous)\\s+(?:week|month|quarter|year))`;
const OFFSET_DAY = `(?:(?:the\\s+)?(?:(?:first|next)\\s+)?(?:day|${WD})|(?:the\\s+day\\s+)?(?:exactly\\s+)?${COUNT_WORD}\\s+(?:days?|weeks?))\\s+(?:(?:immediately|right|directly|exactly)\\s+)?(?:before|after|following|preceding|prior\\s+to)\\s+(?:the\\s+)?${ANCHOR_DAY}`;
const EXTRA_DAY = [
  `(?<!\\b(?:and|plus|days?|weeks?|months?|years?),?\\s+)(?:an?|${COUNT_WORD})\\s+(?:days?|weeks?|months?|years?)\\s+(?:ago\\s+(?:yesterday|tomorrow)|back\\s+from\\s+(?:yesterday|today|tomorrow))`,
  `this\\s+(?:very\\s+)?(?:day|date)\\s+${COUNT_WORD}\\s+years?\\s+ago`,
  `(?:the\\s+)?eve\\s+of\\s+(?:the\\s+)?${BASE_DAY}`,
  `${COUNT_WORD}\\s+${WD}s\\s+ago`,
  `(?:the\\s+)?${WD}\\s+${COUNT_WORD}\\s+weeks?\\s+(?:before|after)\\s+${BASE_DAY}`,
  `(?:the\\s+)?(?:second[\\s-]to[\\s-]last|middle)\\s+day\\s+of\\s+(?:${MONTH}(?:,?\\s+${YEAR}|\\s+(?:of\\s+)?(?:last|this|next)\\s+year)?|(?:last|this|next|the\\s+previous)\\s+month)`,
  `(?:the\\s+)?(?:first|1st|last|final)\\s+day\\s+of\\s+the\\s+week\\s+before\\s+last`,
  `(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)\\s+(?:of\\s+)?(?:(?:${COUNT_WORD})\\s+months?\\s+(?:ago|back)|the\\s+month\\s+before\\s+last)`
].join("|");
const DAY = BASE_DAY;
const RELATIVE_DAY_PHRASE = regExp(
  `(?<![\\w/.:-])(?<!\\b(?:second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\\d{1,2}(?:st|nd|rd|th))\\s+)(?:${OFFSET_DAY}|${EXTRA_DAY})(?![\\w/]|:\\S)`,
  "i"
);
const COLON_CLOCK =
  "(?:\\d{1,2}:\\d{2}(?::\\d{2})?(?:\\s*[ap]\\.?m\\.?)?|\\d{1,2}\\s*[ap]\\.?m\\.?|\\d{1,2}h\\d{2}|noon|midnight)";
const NOT_A_TIME =
  "(?!\\s*(?:mb|gb|kb|tb|%|percent|hours?|hrs?|mins?|minutes?|secs?|seconds?|days?|km|kg|aed|usd|eur|dollars?|euros?|dirhams?)\\b)";
const DOT_CLOCK = `(?<![$€£\\d.])\\d{1,2}\\.\\d{2}(?![\\d.])${NOT_A_TIME}`;
/** A sign glued to UTC is its offset unless another zone follows the number. */
const ZONE =
  "(?:\\s*(?:UTC|GMT)(?:\\s*[+-]\\s*\\d{1,2}(?::?\\d{2})?|(?![+-]\\d{1,2}(?::?\\d{2})?(?![\\d:])(?!\\s*(?:UTC|GMT|Z)\\b)))|(?<=\\d)Z|\\s*\\+\\d{2}:?\\d{2}|\\s*@[A-Za-z_]+(?:\\/[A-Za-z_+-]+)+)(?![\\w])";
const CLOCK = `(?:(?:${COLON_CLOCK}|${DOT_CLOCK})(?:${ZONE})?)`;
const CLOCK_START = `(?:${CLOCK}|\\d{1,2}(?=\\s*(?:-|–|to|until|and)\\s*\\d{1,2}\\s*[ap]\\.?m))`;
const BARE_HOUR = "\\d{1,2}(?:\\s*o['’]?clock)?(?![\\d:h.]|\\s*[ap]\\.?m)";
const INSTANT =
  "\\d{4}-\\d{2}-\\d{2}[T\\s]\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:Z|\\s?[+-]\\d{2}:?\\d{2}(?![\\d-])|\\s?(?:UTC|GMT))?";
const INSTANT_ZONE_RE = /(?:Z|\s?[+-]\d{2}:?\d{2}|\s?(?:UTC|GMT))$/i;
const TO = "\\s*(?:to|until|till|through|up\\s+to|and|&|-|–|\\.\\.)\\s*";
const COUNT = `(\\d{1,4}|${NUMBER_WORD})`;
const B = "(?<![\\w/.:-])";
const E = "(?![\\w/]|:\\S)";
/** Things a number counts: a year-like number before one of them is a count. */
const COUNTED_NOUN =
  "(?:calls?|sms|messages?|texts?|contacts?|records?|events?|times?|minutes?|hours?|seconds?|days?|people|persons?|numbers?|targets?|locations?|devices?|sims?|handsets?|phones?|photos?|pictures?|files?|e-?mails?|pings?|logins?|sessions?|entries|results?|rows?|items?|euros?|dollars?|pounds?|dirhams?|km|miles?|met(?:er|re)s?|bytes?|mb|gb|steps?|points?|units?|percent)\\b";
/** Matches the words in any letter case, also inside a pattern read with case. */
const caseless = (words: string): string =>
  words.replace(
    /[a-z]/gi,
    (letter) => `[${letter.toLowerCase()}${letter.toUpperCase()}]`
  );
const CALLED_FOR = "about|regarding|re|concerning|asking|wanting|complaining";
const CALLED_NOT_TO = "the|an?|his|her|their|my|our|your|its|him|them|me|us";
/** "Called Friday about the refund" phoned on Friday; it does not name Friday. */
const CALLED_ON = `(?!\\s+${caseless(WD)}\\s+(?:${caseless(CALLED_FOR)}|${caseless("to")}\\s+(?!(?:${caseless(CALLED_NOT_TO)})\\b)[a-zA-Z]+)\\b)`;
const CALLED_THEN_RE = regExp(
  `^\\s+(?:${CALLED_FOR}|to\\s+(?!(?:${CALLED_NOT_TO})\\b)[a-z]+)\\b`,
  "i"
);
const LABEL_WORD = `(?:named|(?<=\\b(?:file|contact|someone|somebody|person|thing|group|chat|folder|document|app|account|channel|one|is|was|alarm|note|reminder|event|playlist|album|song|tag|list|ringtone|shortcut|page)\\s+)called${CALLED_ON}|saved\\s+as|label(?:led)?|labelled|file|ref(?:erence)?|case|part|version|alias|serial(?:s+(?:no.?|number))?|model|sku|ticket(?:\\s+id)?|id|account|acct|parcel|imei|imsi|msisdn|number)`;
/** A unit followed by a word that shifts a date is a length, not a rate. */
const NOT_SHIFTED = `(?!\\s+(?:ago|back|hence|(?:earlier|later)(?!\\s+(?:this|last|that|today|yesterday|than)\\b|\\s+(?:in|on)\\s+(?:the\\s+)?(?:\\d|${WD}\\b|${MONTH}(?![\\w]))))\\b)`;

/** "Yesterday 1300 hrs": a four-digit hour after a day word or "at" is a clock. */
const MILITARY_HOUR_AHEAD = `(?!(?<=\\b(?:at|on|today|yesterday|tomorrow|tonight|night|${WD})\\s+)(?:[01]\\d|2[0-3])[0-5]\\d\\s*(?:hours|hrs?)\\b)`;
/** Records left out by kind, not by time: "except the deleted ones". */
const EXCLUDED_THING =
  "(?:the|those|these|his|her|their|my|our|any|all)\\s+(?:[a-z]+\\s+){0,3}(?:ones?|calls?|texts?|messages?|sms|e-?mails?|chats?|photos?|pictures?|images?|videos?|files?|contacts?|numbers?|records?|entries|spam|duplicates?|attachments?|drafts?|logs?|payments?|transfers?|transactions?|voicemails?|recordings?|notifications?|alerts?|replies|posts?|comments?|logins?|pings?)\\b(?!\\s+(?:on|in|from|during|since|before|after|at)\\b)";
/** One year or a few back from now: "last year", "a year ago", "two years back". */
const YEAR_BACK = `(?:last\\s+(?:year|yr)|(?:the\\s+)?(?:previous|prior|preceding)\\s+year|the\\s+year\\s+before(?:\\s+last)?|(?:an?|${COUNT_WORD})\\s+(?:years?|yrs?)\\s+(?:ago|back|earlier))`;
/** The caller's own period: "calls this period", "texts in the current period". */
const OWN_PERIOD = `\\b(?:this|(?:the\\s+)?(?:current|present|selected|chosen|displayed|active))\\s+(?:(?:time|date)\\s+)?(?:period|range|window|time\\s*frame|span|interval|view)\\b(?:\\s+(?:so\\s+far|to\\s+date|until\\s+now|till\\s+now|up\\s+(?:to|till|until)\\s+now)\\b)?(?!\\s+(?:(?:of|in|from)\\s+)?${YEAR_BACK}(?![\\w]))|\\bthe\\s+(?:(?:time|date)\\s+)?(?:period|range|window|time\\s*frame|dates)\\s+(?:shown|selected|chosen|displayed|in\\s+view|on\\s+(?:the\\s+)?screen)\\b`;

/** A place a month word can name: "august cafe", "march street", "may tower". */
const VENUE_NOUN =
  "(?:caf[eé]|restaurant|bar|hotel|tower|mall|plaza|square|park|street|st|road|rd|avenue|lane|station|gym|salon|store|shop|market)(?:['’]s)?";
/** A venue word that starts a record word, as in "road trips", names no place. */
const VENUE_COMPOUND =
  "(?:road\\s+(?:trips?|tests?)|bar\\s+(?:charts?|graphs?|exams?)|market\\s+(?:share|cap)|square\\s+(?:feet|foot|footage|met(?:re|er)s?|miles?))";
const VENUE_RECORD =
  "(?:calls?|texts?|messages?|sms|e-?mails?|payments?|transfers?|transactions?|purchases?|sales|orders?|receipts?|bookings?|reservations?|visits?|check-?ins?|deliveries|footage|logins?|withdrawals?|deposits?|takings|revenue|spending|invoices?|bills?|data|records?|logs?|activity|reports?)";
const MONTH_BEFORE_VENUE = `(?<!\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?)(?<!\\b(?:last|this|next|early|mid|late|(?:end|start|beginning|middle)\\s+of)[\\s-]+)(?<!\\b${MONTH}\\s*(?:and|to|until|till|through|thru|-|–)\\s*)\\b${MONTH}(?=\\s+(?!${VENUE_COMPOUND}(?![\\w]))${VENUE_NOUN}(?![\\w]))`;
/** A month before a venue and then a record word may be either: "june gym visits". */
const MONTH_VENUE_RE = regExp(
  `${MONTH_BEFORE_VENUE}\\s+${VENUE_NOUN}\\s+${VENUE_RECORD}(?![\\w])`,
  "i"
);
const VENUE_MONTH_RE = regExp(MONTH_BEFORE_VENUE, "gi");
const VENUE_RECORD_AHEAD_RE = regExp(
  `^${MONTH}\\s+${VENUE_NOUN}\\s+${VENUE_RECORD}(?![\\w])`,
  "i"
);

const NOT_DATES = [
  regExp(OWN_PERIOD, "gi"),
  regExp(
    `(?<![\\w'’-])(?:${[...TIME_WORDS]
      .filter(
        ([word, decision]) =>
          decision.kind === "none" &&
          /[\s-]/.test(word) &&
          !/^(?:once|twice)\b/.test(word)
      )
      .map(([word]) => word.replace(/[\s-]+/g, "[\\s-]+"))
      .join("|")})(?![\\w'’-])`,
    "gi"
  ),
  /\b(?:version|ver\.?|v|build|release|firmware|os|ios|android|update|patch)\s*\d+(?:\.\d+)+\b/gi,
  /\b\d{1,3}(?:\.\d{1,3}){3}\b/g,
  regExp(
    `(?<![\\w-])\\p{L}+[-_](?:(?:19|20)\\d{2}[-/.]?${MONTH}|${MONTH}[-/.]?(?:19|20)\\d{2})(?:[-_./]?[\\p{L}\\d]+)*(?![\\w-])`,
    "giu"
  ),
  /\b[0-9a-f]{2}(?::[0-9a-f]{2}){5}\b/gi,
  /(?<![\w:.'’])(?!\d{1,2}\s*-\s*\d{1,2}\s+(?:19|20)\d{2}(?!\d))\+?\d(?:[\s-]?\d){7,}/g,
  /\b24\s*\/\s*7\b/g,
  /\b(?:longer|shorter|more|less|greater|fewer|over|under)\s+(?:than\s+)?\d+(?:\.\d+)?\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\b(?!\s*,?\s*(?:\d|and\b|ago\b|back\b|leading\b|ending\b|up\s+to\b|before\b|until\b|till\b))/gi,
  regExp(
    `(?<!\\b(?:and|for|hours?|hrs?|last|past|next|coming|first|final)\\s+)\\b${MILITARY_HOUR_AHEAD}\\d+(?:\\.\\d+)?\\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\\s+(?:long|calls?|or\\s+(?:more|longer|less))\\b`,
    "gi"
  ),
  /\b(?:lasting|lasted)\s+\d+(?:\.\d+)?\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi,
  /(?<![^\s"'])[^\s"']+\.(?:wav|mp3|m4a|mp4|mov|avi|mkv|3gp|amr|aac|ogg|opus|flac|csv|tsv|pdf|xlsx?|docx?|pptx?|odt|ods|rtf|txt|md|jpe?g|png|gif|bmp|heic|tiff?|webp|apk|ipa|zip|7z|rar|gz|tgz|tar|bz2|json|xml|ya?ml|ini|cfg|conf|log|html?|cap|pcap|pcapng|erf|dat|db|sqlite|sql|bak|bin|img|iso|dmp|evtx|ufdr?|e01|kml|kmz|gpx|eml|msg|pst|mbox|vcf|ics)\b/gi,
  regExp(
    `\\b${LABEL_WORD}\\s{0,3}(?:is\\s+)?[#:]?\\s{0,3}(?:"[^"]*"|[+\\w./:-]*\\d[+\\w./:-]*|[A-Z][\\w-]*(?:\\s+[A-Z0-9][\\w-]*)*)`,
    "g"
  ),
  regExp(
    `\\b${LABEL_WORD}\\s{0,3}(?:is\\s+)?[#:]?\\s{0,3}(?:"[^"]*"|[+\\w./:-]*\\d[+\\w./:-]*)`,
    "gi"
  ),
  regExp(
    `\\b(?:named|saved\\s+as|alias|(?<=\\b(?:file|contact|someone|somebody|person|thing|group|chat|folder|document|app|account|channel|one|is|was|alarm|note|reminder|event|playlist|album|song|tag|list|ringtone|shortcut|page)\\s+)called${CALLED_ON})\\s+[A-Za-z]+(?:\\s+\\d{2,4}\\b)?`,
    "gi"
  ),
  /\b(?:duration|length|talk\s+time|longer\s+than|shorter\s+than|more\s+than|less\s+than)\s+(?:of\s+)?\d{1,2}:\d{2}(?::\d{2})?\b/gi,
  /\b\d{1,2}:\d{2}(?::\d{2})?\s+(?:of\s+(?:talk|call|air)|long\b|minutes?\b)/gi,
  /\ban?\s+\d{1,2}:\d{2}\s+(?:call|conversation)/gi,
  /\d+(?:\.\d+)?\s*°\s*(?:\d+(?:\.\d+)?\s*[′'])?\s*(?:\d+(?:\.\d+)?\s*[″"])?\s*[NSEW]?/g,
  /\b(?:lat(?:itude)?|lon(?:gitude)?|lng)\s*[:=]?\s*-?\d+(?:\.\d+)?/gi,
  /-?\b\d+\.\d+\s*(?:north|south|east|west|[NSEW]\b)/gi,
  /(?:[£$€]\s*\d+(?:\.\d+)?|\b\d+\.\d{2}\s*(?:euros?|dollars?|pounds?|dirhams?|aed|usd|eur|gbp)\b|\b(?:price|priced|cost|costs|paid|pay|quoting|quoted)\s+(?:of\s+)?\d+\.\d{2}\b|\bfor\s+\d+\.\d{2}(?![.\d])(?:\s*(?:euros?|dollars?|pounds?|dirhams?|aed|usd|eur|gbp)\b)?(?!\s*(?:[ap]\.?m|on|yesterday|today|tomorrow)\b))/gi,
  /\b\d+(?:\.\d+)?\s*(?:km\/h|kmh|kph|mph|m\/s|km|kilomet(?:er|re)s?|miles?)\b/gi,
  /\b\d{1,3}\s*\/\s*\d{1,3}(?=\s+(?:of|split|ratio)\b)|(?<![\d/.-])\b(\d{1,3})\/\1\b(?![/.-]\d)/gi,
  /\b(?:score|scored|rated|rating)\s+\d+\s*[-/]\s*\d+\b/gi,
  /(?<![\d/.:-])\d{1,2}\s*-\s*\d{1,2}(?=\s+(?:sims?|phones?|devices?|people|contacts?|numbers?|calls?|messages?|times?)\b)/gi,
  /\b(?:(?:(?:about|around)\s+)?(?:the\s+)?(?:first|second|third|fourth|final|last|opening|closing|1st|2nd|3rd|4th)\s+)?(?:quarter|half|period|innings|set|round)\s+of\s+(?:the|a|this|that|his|her|their)\s+(?:match|game|fixture|final)\b|\b(?:score|goals?|points?)\s+(?:from|in)\s+the\s+(?:first|second|third|fourth|final)\s+(?:quarter|half|period)\b/gi,
  /\b(?:\d{1,2}(?:st|nd|rd|th)|first|sixth|tenth)\s+of\s+[a-z]+\s+City\b/gi,
  /\b(?:label(?:led)?|labelled|file|ref(?:erence)?|case|part|version|alias|ticket(?:\s+id)?|id|account|acct|parcel)\s*(?:is\s+)?[#:]?\s*(?:"[^"]*"|[+\w./:-]*\d[+\w./:-]*)/gi,
  /\bbefore\s+I\s+forget\b/gi,
  /\b(?:before|b4)\s+i\s+(?:forget|lose\s+(?:the\s+thread|track))\b/gi,
  /\b(?:marked|label(?:l?ed)?|tag(?:ged)?|record|room|gate|locker|port|extension|ext|rating|scale|code|seat|row|platform|flat|apt|unit|box|odds\s+of)\s+[A-Za-z]*\d[\w:/.-]*/gi,
  /\b\d+\s*\/\s*\d+\s+(?:rating|stars?|odds|score)\b/gi,
  /\b\d{1,2}:\d{3,}\b/g,
  /\b(?:rated|rating\s+of|scored)\b[^?.!]{0,30}?\d+\s*\/\s*\d+/gi,
  /\b\d{1,2}:\d{2}(?::\d{2})?\s+in\s+(?:duration|length)\b/gi,
  /\bdifference\s+between\s+\w+\s+and\s+\w+/gi,
  /\b(?:nicknamed|contact\s+under)\s+[A-Z][\w'’]*(?:\s+[A-Z][\w'’]*)*/g,
  /\b(?:playlist|album|sticker\s+pack)\s+(?:called\s+|named\s+)?[\w'’]+(?:\s+[\w'’]+)?(?=\s+(?:with|to|from|on|in)\b|\s*[?.!,]|\s*$)/gi,
  /\b\d{1,2}(?:st|nd|rd|th)?\s+[A-Z][a-z]+\s+(?:Ave|Avenue|St|Street|Rd|Road|Blvd|Lane|Ln|Square|Sq)\b/g,
  /\b[\w’']+\s+o['’]clock\s+(?:emoji|icon)\b/gi,
  /\b(?:12|24)\s*h(?:our|r)?\s+(?:toggle|setting|format|clock|mode)\b/gi,
  /\b(?:sticker\s+pack|pack)\s+called\s+[A-Z][\w'’]*(?:\s+[A-Z][\w'’]*)*/g,
  /\b(?:[QH][1-4]|(?:week|wk)\s*(?:no\.?\s*|number\s+|#\s*)?\d{1,2})\s+(?:report|summary|review|file|folder|deck|plan|results|notes|presentation|budget|roster|rota|schedule|sheet|timesheet|newsletter|digest)\b/gi,
  regExp(
    `\\b(?:tagged|marked|flagged|labell?ed)\\s+(?:as\\s+)?(?:["'][^"']*["']|[a-z][\\w-]*(?:\\s+(?!(?:${FUNCTION_WORD}|plus|minus|last|next|yesterday|today|tomorrow|tonight|${WD}|${MONTH})\\b)[a-z][\\w-]*){0,2}(?=\\s*(?:$|[?.!,])))|\\b(?:tagged|marked|flagged)\\s+(?:as\\s+)?[a-z][\\w-]*`,
    "gi"
  ),
  /\b(?:with\s+(?:the\s+)?title|subject(?:\s+line)?(?:\s+(?:is|reads|says))?|heading|caption)\s*:?\s*(?:(?:re|fwd?)\s*:\s*)?["']?[\w']+/gi,
  /\b(?:reads?|literally\s+(?:says?|said)|the\s+word)\s+["']?[\w']+["']?(?=\s+(?:in\s+(?:capitals|caps|full)|with\s+the|as\s+an?\b|spelled|written))/gi,
  /\b(?:uses?|used)\s+[\w']+(?=\s+as\s+(?:an?\s+)?(?:discount|promo|coupon|code|password|keyword|nickname|tag|hashtag))/gi,
  regExp(
    `\\b${caseless("put")}\\s+[A-Z][\\w']*(?:\\s+[A-Z][\\w']*)?(?=\\s+(?:${caseless("under|in|into|on")})\\s+(?:${caseless("favou?rites|starred")}|${caseless("the")}\\s+${caseless("list")}|${caseless("speed")}\\s+${caseless("dial")}))`,
    "g"
  ),
  /\b[\w']+(?:\s+[\w']+)?(?=\s+(?:is|was)\s+the\s+(?:file|document|note|email|message)\s+(?:title|name|subject))/gi,
  /\b(?:which|what|per|by|each\s+(?=(?:hour|day|week|month)\s+of\b))\s+(?:(?:hour|time)\s+of\s+(?:the\s+)?day|day\s+of\s+(?:the\s+)?(?:week|month)|week\s+of\s+(?:the\s+)?(?:month|year)|weekdays?|weekends?|days?|hours?|weeks?|months?|years?|quarters?|minutes?|dates?|times?)\b(?!\s+(?:ago|back|before|after|later|earlier)\b)/gi,
  /\b(?!(?<=\b(?:at|around|about|by|before|after|from|since|until|till|during|outside|within|over)\s+(?:the|his|her|their|its|our|my|your)\s+)(?:typical|usual)\s+(?:times?|hours?)\b)(?:busiest|quietest|peak|average|typical|usual|most\s+active|least\s+active|top|worst|best)\s+(?:(?:hour|time)\s+of\s+(?:the\s+)?day|day\s+of\s+(?:the\s+)?week|weekdays?|days?|hours?|weeks?|months?|times?)\b/gi,
  /\b(?:(?<!\b(?:first|last|final|opening|closing|initial)\s+)(?:hour|time)\s+of\s+(?:the\s+)?day(?!\s+(?:before|after)\b)|(?<!\b(?:first|1st|last|final|middle|second|third|fourth|fifth|sixth|seventh)\s+)day\s+of\s+(?:the\s+)?week(?!\s+(?:before|after|of|starting|ending)\b))\b/gi,
  /\b(?:daily|weekly|monthly|hourly|yearly|nightly)\b/gi,
  /\b(?:serial(?:\s+(?:no\.?|number))?|imei|imsi|model|sku)\s*[#:]?\s*[\w./-]*\d[\w./-]*/gi,
  /\b(?:named|titled|saved\s+as)\s+[A-Za-z][\w-]*(?:\s+\d{2,4}\b)?/gi,
  /(?<![\w/.-])(?=[\w/.-]*\d)[\w/.-]+(?=\s+in\s+(?:its|the|his|her|their)\s+(?:alias|name|label|title)\b)/gi,
  /(?<![\w/.-])\d{1,4}(?:[-/.]\d{1,4}){1,3}(?:-[A-Za-z][A-Za-z\d]*|(?!(?:st|nd|rd|th|am|pm|a|p|h|hr|hrs|z|t|d|w|m|y|s|mo|mos|min|mins|sec|secs|wk|wks|yr|yrs|day|days|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?![A-Za-z]))[A-Za-z]{1,3}\d*)(?![\w/.-])/gi,
  regExp(
    `(?<![\\w-])(?!(?:${MONTH}|fy|q[1-4]|h[12]|cw|kw|wk|w\\d{1,2}|ytd|mtd|qtd|eoy|eom|eoq|boy|ad|bc|ce|bce)_)[a-z][a-z\\d]*_(?:19|20)\\d{2}(?:\\d{2}){0,2}(?:[-_][A-Za-z\\d]+)*(?![\\w-])`,
    "gi"
  ),
  regExp(
    `(?<![\\w-])(?!(?:${MONTH}|${MONTH.toUpperCase()})-(?:19|20)\\d{2}(?![\\w-]))(?!(?:fy|q[1-4]|h[12]|cw|kw|wk|w\\d{1,2}|FY|Q[1-4]|H[12]|CW|KW|WK|W\\d{1,2}|YTD|MTD|QTD|EOY|EOM|EOQ|BOY|AD|BC|CE|BCE)-)(?:[A-Z]{2,}[A-Z\\d]*|[A-Za-z]+\\d[A-Za-z\\d]*)-(?:19|20)\\d{2}(?:\\d{2}){0,2}(?:[-_][A-Za-z\\d]+)*(?![\\w-])`,
    "g"
  ),
  /\b(?:rows?|records|lines?|columns?|cols?)\s+(?!(?:19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])(?:[-/.]\d{1,2})?(?![\w/.-])|\d{1,2}[-/.]\d{1,2}[-/.](?:19|20)\d{2}(?![\w/.-]))(?:no\.?\s*|number\s+|#\s*)?\d[\w/.-]*(?:\s*(?:-|–|to|and)\s*\d[\w/.-]*)?/gi,
  /\b(?:forms?|prefix(?:es)?|suffix(?:es)?|address(?:es)?|lots?|batch(?:es)?)\s+(?:no\.?\s*|number\s+|#\s*)?\d[\w/.-]*(?:\s*(?:-|–|to|and)\s*\d[\w/.-]*)?/gi,
  /\b(?:numbers?|digits?|phones?|imeis?|imsis?|msisdns?|ids?|codes?|plates?|cards?)\s+(?:that\s+|which\s+)?(?:end(?:s|ing|ed)?|start(?:s|ing|ed)?|begin(?:s|ning)?)\s+(?:in\s+|with\s+)?\d(?:[\d/.-]*\d)?/gi,
  /\b(?:altitude|height|elevation|depth|distance|radius)\b[^.?!\d]{0,20}\d+(?:[.,]\d+)?\s*(?:m|metres?|meters?|ft|feet|km|miles?)\b/gi,
  /\b\d+(?:[.,]\d+)?\s*(?:metres?|meters?|feet)\b/gi,
  /\b(?:\d+(?:st|nd|rd|th)|first|second|third|fourth|fifth)[\s-]+degree\b/gi,
  /\b\d+(?:\.\d+)?\s*\.{2,3}\s*\d+(?:\.\d+)?\s*(?:mins?|minutes?|secs?|seconds?|hrs?|hours?|s|m|h)\b/gi,
  /\b(?:durations?|lengths?)\s+(?:of\s+|between\s+|from\s+)?\d+(?:\.\d+)?\s*(?:mins?|minutes?|secs?|seconds?|hrs?|hours?)?\s*(?:-|–|to|and)\s*\d+(?:\.\d+)?\s*(?:mins?|minutes?|secs?|seconds?|hrs?|hours?)\b/gi,
  /(?<![\d.:,])(?:0+|zero)\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi,
  /(?<!\b(?:[Ii]n|[Dd]uring|[Ss]ince|[Uu]ntil|[Tt]ill|[Bb]efore|[Aa]fter|[Oo]f|[Ee]arly|[Ll]ate|[Mm]id|[Ll]ast|[Nn]ext|[Tt]his|[Bb]y|[Tt]hrough|[Tt]hroughout|[Ff]or|[Oo]n|[Oo]ver|[Aa]cross|[Aa]round)\s+)\b(?:May|June?|April|August|Jan)\b(?=\s+(?:and|&|with)\s+(?!(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun|Easter|Christmas|Xmas|Ramadan|Eid|Diwali|Today|Yesterday|Tomorrow)[a-z]*\b)[A-Z][a-z]+\b(?!\s*\d))/g,
  /(?<=\b(?!(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun|Easter|Christmas|Xmas|Ramadan|Eid|Diwali|Today|Yesterday|Tomorrow|Between|From|Calls|Texts|Show|List|Find)[a-z]*\b)[A-Z][a-z]+\s+(?:and|&|with)\s+)(?:May|June?|April|August|Jan)\b(?!\s*(?:\d|of\b|last\b|this\b|next\b))/g,
  /(?<=\b[a-z][\w'’]*\s+)Twilight\b/g,
  /(?<!\b(?:last|past|next|this|that|a|an|one|two|per|every|each|the|previous|coming)\s+)\bFortnite\b(?!\s+(?:ago|back|before|after|earlier|later))/g,
  /\b[Tt]he\s+(?:band|group|film|movie|game|show|series|song|album|book|app|musical|novel|podcast|play)\s+(?:called\s+|named\s+)?[A-Z][\w'’]*(?:\s+[A-Z][\w'’]*)*/g,
  ...neverPatterns(),
  regExp(
    `\\bfrom\\s+(?:(?:this|that|these|those|his|her|their|its|my|our|your|the|an?|one|another|(?!(?:today|yesterday|tomorrow|tonight|${WD}|${MONTH})['’]s)[\\p{L}][\\p{L}-]*['’]s)\\s+)?(?:(?!(?:when|while|after|before|since|until|till|then|now|today|yesterday|tomorrow|tonight|last|this|next|previous|time|times|day|days|night|week|month|year|moment|start|beginning|end|morning|afternoon|evening|${WD}|${MONTH})(?![\\p{L}-]))[\\p{L}][\\p{L}-]*\\s+){0,2}?${SOURCE_NOUN}(?![\\p{L}'’-])(?!\\s+(?:\\d|${NUMBER_WORD}\\b)(?!\\S*\\s+(?:secs?|seconds?|mins?|minutes?|h|hrs?|hours?|d|dys?|days?|wks?|weeks?|fortnights?|mths?|mos?|months?|qtrs?|quarters?|yrs?|years?)\\s+(?:ago|back)\\b))(?!\\s+(?:was|were|is|are|being|been|went|came|got|switched|turned|died|broke|stopped|started|began|activated|reset|replaced|lost|stolen|seized)\\b)`,
    "giu"
  )
];

/** Named never-rules: rates, lengths used as a condition or a measure, labels, names. */
function neverPatterns(): RegExp[] {
  const count = `(?:\\d+(?:\\.\\d+)?|${NUMBER_WORD})`;
  const small = "(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)";
  const unit =
    "(?:second|minute|hour|day|night|week|fortnight|month|quarter|year)";
  const notCounted =
    "(?!\\s*,?\\s*(?:\\d|and\\b|ago\\b|back\\b|leading\\b|ending\\b|starting\\b|beginning\\b|at\\s+\\d|from\\s+\\d|up\\s+to\\b|before\\b|after\\b|until\\b|till\\b|earlier\\b|later\\b|either\\b))";
  const dateWord = `(?:${WD}|${MONTH}|Q[1-4]|H[12]|today|tomorrow|yesterday|tonight|${NAME_LIKE})`;
  const person = `(?:${WD}|${MONTH}|${NAME_LIKE})`;
  const some =
    "(?:(?:an?|any|no|some|two|three|four|another|the|his|her|their|only|just|one|\\d+|second|third|other|new|old|work|home|saved|listed)\\s+){0,4}";
  const lengthLike =
    "(?:st|nd|rd|th|[ap]\\.?m?|days?|weeks?|wks?|months?|mths?|years?|yrs?|hours?|hrs?|h|minutes?|mins?|seconds?|secs?)";
  const code = `(?:(?!\\d+\\s?${lengthLike}\\b)(?=[A-Za-z0-9_-]*[A-Za-z])(?=[A-Za-z0-9_-]*\\d)[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*|(?:${MONTH})\\s\\d{1,4}\\b(?!\\s*(?:st|nd|rd|th)\\b)|\\d[\\d/:.-]*(?![\\w])(?!\\s*(?:${lengthLike}|${MONTH})\\b|\\s*[:/.-]\\s*\\d))`;
  const naming = `(?:${NAMING_NOUN}|${NAMING_VERB})`;
  const labelled =
    "(?:bus|tram|train|flight|route|channel|camera|tower|mast|sector|building|block|terminal|pier|dock|slot|bay|lane|exit|floor|level|suite|apartment|ward|cabin|deck|berth|episode|chapter|page|slide|appendix|annex|section|article|clause|agent|invoice|receipt|booking|reservation|batch|lot|shipment|sku|exhibit|docket|warrant|badge|plate)";
  const notDatePart = `(?!\\s*(?:st|nd|rd|th|days?|weeks?|months?|years?|hours?|hrs?|minutes?|mins?|seconds?|secs?|[ap]\\.?m|${MONTH})\\b|\\s*[:/.-]\\s*\\d)`;
  const tokenEnd = "(?=\\s|$|[?!,;)\\]]|\\.(?:\\s|$))";
  return [
    regExp(
      `\\b(?:once|twice|thrice|${count}\\s+times?)\\s+(?:an?|per|each|every)\\s+${unit}\\b${NOT_SHIFTED}`,
      "gi"
    ),
    regExp(
      `\\b(?:longer|shorter|more|less|greater|fewer|over|under|above|below|exceeding|at\\s+least|at\\s+most)\\s+(?:than\\s+)?${count}\\s*${small}\\b${notCounted}`,
      "gi"
    ),
    regExp(
      `(?<!\\b(?:and|for|hours?|hrs?|last|past|next|coming|first|final)\\s+)\\b${MILITARY_HOUR_AHEAD}${count}\\s*${small}\\s+(?:long|calls?|or\\s+(?:more|longer|less|shorter)|each(?!\\s+sides?\\b)|apiece|in\\s+(?:length|duration|total))\\b`,
      "gi"
    ),
    regExp(
      `\\b(?:lasting|lasted|lasts|took|takes|taking|went\\s+on|ran|spoke|talked|chatted|stayed|waited|rang|on\\s+(?:the\\s+)?(?:phone|line|call|hold)|online|offline|connected|idle)\\s+(?:for\\s+)?(?:(?:about|around|roughly|nearly|almost|over|under|at\\s+least)\\s+)?${count}\\s*${small}\\b${notCounted}`,
      "gi"
    ),
    regExp(
      `\\bin\\s+(?:seconds|secs|minutes|mins|hours|hrs)\\b(?!\\s+(?:ago|before|after|since|of|to|from\\s+(?:now|then|today|that|the\\s+(?:start|end)))\\b)|\\b(?:total|sum|duration|length|average|avg|count|expressed|measured|converted)\\b[^.?!,]{0,30}?\\bin\\s+(?:days|weeks|months|years)\\b`,
      "gi"
    ),
    regExp(
      `\\b(?<!:\\d{0,2})(?:[2-9]|\\d{2,}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|sixty|ninety)[\\s-](?:second|minute|hour|day|week|month|year)\\s+(?!(?:ago|back|before|after|from|later|earlier|prior|hence|todate|span|window|period|block|interval|stretch|slot|slice|chunk|range|gap|and|or|to|of|in|on|at|the|ending|starting|beginning|up|until|till|last|this|next|since|during|within|over|for|is|was|that|which|either|centred|centered|immediately|right|leading)\\b)(?!(?:[a-z][a-z-]*\\s+){0,2}(?:${LASTING_THING}|month)\\s+(?:${SPAN_EDGE}\\b|${SPAN_JOIN}))[a-z]+`,
      "gi"
    ),
    regExp(
      `\\bat\\s+(?:\\d{1,2}|${NUMBER_WORD})\\s+(?!(?:minutes?|mins?|hours?|hrs?|seconds?|secs?|days?|dys|nights?|weeks?|wks?|fortnights?|months?|mths?|mnths?|mos|quarters?|qtrs?|years?|yrs?|decades?|o['’]?clock|past|to|in|on|at|and|or|[ap]m|sharp|exactly|precisely|tonight|today|tomorrow|yesterday|this|that|the|last|next|calls|texts|messages|sms|e-?mails|voicemails|${WD}|${MONTH})\\b)[a-z]+s\\b`,
      "gi"
    ),
    regExp(
      `(?<=\\b(?:calls?|texts?|sms|messages?|e-?mails?|voicemails?|payments?|transfers?)\\s+)from\\s+(?:${MONTH})(?=\\s+(?:at\\s+[^,;.?!]{1,25}?\\s+)?on\\s+(?:(?:(?:last|this|next)\\s+)?(?:${WD})\\b|(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})\\b))`,
      "gi"
    ),
    regExp(
      `\\b(?:except(?:\\s+for)?|excluding|minus|not\\s+including|but\\s+not|other\\s+than|bar|not\\s+counting|apart\\s+from|leaving\\s+out)\\s+${EXCLUDED_THING}`,
      "gi"
    ),
    /\bgood\s+(?:morning|afternoon|evening|night|day)\b/gi,
    /\b(?:night|day|dark|sleep|weekend|holiday)[\s-]mode\b/gi,
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)[-_/](?:\d{3}|\d{5,})(?![\w/-])/gi,
    regExp(
      `\\b(?:${LABEL_NOUN}|order)\\s+(?:no\\.?\\s*|number\\s+|#\\s*)?(?=[a-z0-9-]*[a-z])(?=[a-z0-9-]*\\d)(?!\\d{1,2}(?:st|nd|rd|th|[ap]m?)\\b)(?!\\d{0,2}(?:${MONTH})(?:\\d|\\b))(?!\\d{4}-\\d{2})[a-z0-9]+(?:-[a-z0-9]+)*${tokenEnd}`,
      "gi"
    ),
    regExp(
      `\\b${LABEL_NOUN}\\s+(?:no\\.?\\s*|number\\s+|#\\s*)?(?:19|20)\\d{2}${tokenEnd}${notDatePart}`,
      "gi"
    ),
    regExp(
      `\\b${labelled}\\s+(?:no\\.?\\s*|number\\s+|#\\s*)?\\d{1,4}[a-z]?${tokenEnd}${notDatePart}`,
      "gi"
    ),
    regExp(
      `\\b${naming}\\s+(?:is\\s+|was\\s+|of\\s+|as\\s+|:\\s*)?${dateWord}(?![\\w])`,
      "gi"
    ),
    regExp(
      `\\b${SHOWING_VERB}\\s+${dateWord}(?![\\w])(?!\\s+(?:twenty|thirty)\\b)(?![^]*?\\b(?:(?:for|on|from|during|about)\\s+that\\b(?!\\s+(?:call|number|contact|phone|device|sim|message|text|chat|screen|screenshot|one))|that\\s+(?:day|date|week|month|time)\\b))`,
      "gi"
    ),
    regExp(
      `(?<=\\b(?:is|was|isn['’]?t|wasn['’]?t)\\s+)${dateWord}(?=\\s+(?:the|an?|his|her|their|its|your|my)\\s+(?:[a-z-]+\\s+){0,2}${NAMING_NOUN}\\b)`,
      "gi"
    ),
    regExp(
      `\\b${dateWord}(?=\\s+as\\s+(?:(?:the|an?|his|her|their|its|your|my)\\s+)?(?:[a-z-]+\\s+){0,2}${NAMING_NOUN}\\b)`,
      "gi"
    ),
    regExp(
      `(?<=\\b(?:saved?|stored?|listed|filed|entered|kept|renamed)\\b[^.?!,]{0,40}?\\b(?:as|under)\\s+)${dateWord}(?![\\w])`,
      "gi"
    ),
    regExp(
      `(?=["'“‘]?[\\p{L}\\d])(?<=\\bthe\\s+(?:word|name|term|phrase)\\s+)["'“‘]?[\\p{L}\\d]+`,
      "giu"
    ),
    regExp(
      `\\b${person}(?=\\s+(?:(?:does\\s+not|doesn['’]?t|did\\s+not|didn['’]?t|still|also|even|ever|really|now)\\s+)*(?:has|have|had|got|with|without)\\s+${some}${CONTACT_FIELD}\\b)`,
      "gi"
    ),
    regExp(
      `(?<=\\b(?:is|was|isn['’]?t|wasn['’]?t)\\s+)${person}(?=\\s+(?:(?:still|also|not|even)\\s+)*(?:listed|saved|stored|registered|entered|blocked|starred|pinned)\\b)|\\b${person}(?=\\s+(?:is|was|isn['’]?t|wasn['’]?t)\\s+(?:(?:still|also|not|even)\\s+)*(?:listed|saved|stored|registered|entered|blocked|starred|pinned)\\b)`,
      "gi"
    ),
    regExp(
      `(?<=\\b(?:there\\s+(?:is|was)|there['’]s|is|was)\\s+(?:an?\\s+|one\\s+)?)${person}(?=\\s+(?:in|on|under|among)\\s+(?:his|her|their|the|my|our)\\s+${CONTACT_BOOK}\\b)`,
      "gi"
    ),
    regExp(
      `(?<=\\b${CONTACT_BOOK}\\b[^.?!]{0,30}?\\b(?:has|have|had|shows?|lists?|contains?|includes?|there\\s+(?:is|was)|there['’]s)\\s+(?:an?\\s+|one\\s+)?)${person}(?![\\w])`,
      "gi"
    ),
    regExp(
      `\\b${person}(?=\\s+(?:sent|texted|messaged|emailed|rang|phoned|replied|wrote|forwarded|answered|picked\\s+up|hung\\s+up)\\b)|(?<=\\b(?:did|does|has|had|will|would|could|can)\\s+)${person}(?=\\s+(?:send|text|message|email|ring|phone|reply|write|forward|answer|pick\\s+up|hang\\s+up|call\\s+(?:him|her|them|back|me|us))\\b)`,
      "gi"
    ),
    regExp(`\\b${CODE_NOUN}\\s+${CODE_LINK}${code}`, "gi"),
    regExp(
      `\\b${PAIR_NOUN}\\s+(?:(?:${PAIR_NOUN}|is|was|of|in|with|ending|starting|reads?|shows?)\\s+){0,3}[0-9a-f]{2}(?::[0-9a-f]{2})+\\b`,
      "gi"
    ),
    regExp(
      `\\b${FRACTION_NOUN}\\s+(?:(?!(?:on|at|from|since|until|till|for|in|of|by|to|dated)\\b)[a-z]+\\s+)?\\d{1,3}\\s*/\\s*\\d{1,3}(?:-[A-Za-z0-9]+)?(?![/\\d])`,
      "gi"
    )
  ];
}
const PERIOD_WORDS = `(?:(?:last|past|previous|next|first|second|third|fourth|final|whole|entire|same|current)\\s+)?(?:(?:\\d+|${NUMBER_WORD})\\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|days?|weeks?|weekends?|months?|years?|quarters?|half|halves|fortnights?|hours?|hrs?|minutes?|mins?|seconds?|decades?|mornings?|afternoons?|evenings?|nights?|period|dates?|time|start|beginning|middle|end|case|range|window|selected)\\b`;
/** A period that is asked about by its name alone: "the summer term", "payday". */
const NAMED_PERIOD_WORD = `(?:${[...TIME_WORDS]
  .filter(
    ([, decision]) =>
      (decision.kind === "named" ||
        (decision.kind === "ask" && decision.reason === "named-period")) &&
      decision.alone
  )
  .map(([word]) => word.replace(/[\s-]+/g, "[\\s-]+"))
  .sort((a, b) => b.length - a.length)
  .join("|")})(?![\\w'’-])`;
const EVENT_LEAD = [
  "after",
  "before",
  "since",
  "until",
  "till",
  "once",
  "while",
  "whilst",
  "ever since",
  "by the time",
  "as soon as",
  "the moment"
]
  .map((words) => words.split(" ").map(caseless).join("\\s+"))
  .join("|");
/** The rest of an event clause, so the question names the whole event. */
const EVENT_TAIL =
  "(?:\\s+(?!(?:and|or|but|please|pls|who|which|whose|that|did|does|do|was|were|is|are|from|to|for|with|between|if|so|then|on|during)(?![\\p{L}'’-]))[\\p{L}'’-]+){0,4}";
/** "Since Lina went offline": what a named person did sets the time. */
const NAMED_EVENT_RE = regExp(
  `(?<![\\p{L}'’-])(?:${EVENT_LEAD})\\s+(?<event>\\p{Lu}\\p{Ll}+(?:[\\s-]\\p{Lu}\\p{Ll}+)?)\\s+(?:had\\s+|has\\s+)?(?:went|got|was|were|left|came|arrived|landed|returned|moved|switched|turned|logged|rang|texted|messaged|met|saw|spoke|sent|took|made|flew|drove|ran|fell|lost|bought|sold|changed|stopped|started|joined|quit|died|disappeared|vanished|woke|slept|[\\p{Ll}]+ed)(?![\\p{L}'’-])${EVENT_TAIL}`,
  "u"
);
/** "While the spare handset was at the repair shop": a stay elsewhere is an event. */
const WHILE_ELSEWHERE_RE = regExp(
  `\\b(?:while|whilst)\\s+(?:he|she|they|we|i|you|(?:the|his|her|their|its|our|my|this|that)(?:\\s+[a-z]+){1,3}?)\\s+(?:was|were|is|are|had\\s+been|stayed|remained)\\s+(?:still\\s+)?(?:at|in|on|inside|outside|near|abroad|overseas|away|out\\s+of)\\b${EVENT_TAIL}`,
  "iu"
);
/** "That same week" with no date in the sentence refers to something unsaid. */
const UNSAID_PERIOD_RE =
  /(?<!\b(?:is|was|are|were|be|been|being)\s+)\bthat\s+(?:same\s+|very\s+)?(?:day|week|weekend|month|year|night|morning|afternoon|evening|fortnight|quarter)(?![\w-])/i;
/** "At the final whistle", "in the replay": a moment or a whole match is an event. */
const GAME_MOMENT_RE =
  /\b(?:at|in|during|before|after|until|till|since|by|around|from|through|throughout|on|upon)\s+(?:the\s+)?(?:kick[\s-]?off|tip[\s-]?off|face[\s-]?off|puck[\s-]?drop|(?:(?:final|half[\s-]?time|full[\s-]?time|opening|starting|first|last|closing|end)\s+)?(?:whistle|buzzer|siren|hooter)|(?:opening|closing|final|starting|first|last)\s+bell|(?:starting|starter['’]?s)\s+(?:gun|pistol)|full[\s-]time(?!\s+(?:job|work|staff|employee|role|position|contract)\b)|curtain\s+call|(?:opening|closing)\s+ceremony|re-?play|re-?match|(?:return|first|second|home|away)\s+leg|decider)\b/i;
const EVENT_RE = regExp(
  `\\b(?:after|before|since|until|till|following|prior\\s+to|ahead\\s+of|during)\\s+(?:(?:the|his|her|their|its|this|that|our|my|a|an)\\s+(?!${PERIOD_WORDS})(?!${NAMED_PERIOD_WORD})(?!(?:prior|preceding)\\s+(?:(?:time|date)\\s+)?(?:period|range|window|time\\s*frame)\\b)(?:(?:last|first|next|previous|final|same)\\s+)?(?!${FUNCTION_WORD}\\b)[a-z][a-z'’]*|(?:he|she|they|we|i|you)\\s+[a-z]+|it\\s+(?:was|is|went|got|came|had|has|did|does|lost|died|broke|fell|left|rang|[a-z]+ed)\\b)`,
  "i"
);
const EVENT_WINDOW_RE = regExp(
  `\\b(?:within|for)\\s+(?:the\\s+)?${COUNT}\\s+(?:days?|weeks?|months?|years?|hours?)\\s+(?:of|after|before|since|following)\\s+(?:the|his|her|their|its|this|that|our|my|a|an)\\s+[a-z]+`,
  "i"
);
const VAGUE_RE = regExp(
  [
    "\\b(?:recently|lately|a\\s+while\\s+ago|some\\s+time\\s+ago|the\\s+other\\s+day|a\\s+few\\s+days\\s+ago|for\\s+(?:a\\s+while|some\\s+time|ages|a\\s+long\\s+time))\\b",
    "\\b(?:the\\s+(?:recent|not\\s+too\\s+distant|distant)\\s+past|(?:in|over|during|for)\\s+recent\\s+(?:days|weeks|months|years|times)|(?:a|the\\s+(?:last|past))\\s+(?:little|short|long)\\s+while(?:\\s+(?:back|ago))?|not\\s+(?:so\\s+|too\\s+|that\\s+)?long\\s+ago|of\\s+late|the\\s+other\\s+(?:night|week|evening|morning|afternoon))\\b",
    "\\b(?:last|past|next|previous|prior)\\s+\\d{1,3}\\s?m\\b(?![\\w/:.-])",
    "\\b(?:the\\s+)?(?:last|past|previous|next)\\s+(?:few|several|couple(?:\\s+of)?)\\s+(?:days|weeks|months|years|hours)\\b",
    "\\b(?:a\\s+)?couple(?:\\s+of)?\\s+(?:minutes|hours|days|weeks|months|years)\\s+(?:before|after|earlier\\s+than|later\\s+than|prior\\s+to)\\b",
    "\\b(?:an?|one|two|three|few|couple(?:\\s+of)?|\\d+)\\s+(?:days?|weeks?|months?|years?|hours?)\\s+or\\s+so\\b|\\b(?:a\\s+while|some\\s+time|a\\s+bit)\\s+back\\b|\\bthe\\s+other\\s*day\\b|\\b(?:several|a\\s+few|some|many)\\s+(?:days|weeks|months|years|hours)\\s+(?:ago|back)\\b",
    `\\b(?:around|about|roughly|approximately|circa|early|late)[\\s-]+(?:the\\s+)?(?:${DAY}|${MONTH}(?:\\s+${YEAR})?|${YEAR})`
  ].join("|"),
  "i"
);
const NAMED_RE =
  /\b(?:(?:on|during|at|over|around|for|in|since|before|after|until|through|throughout)\s+(?:the\s+)?(?:summer|winter|spring|autumn|fall|holidays?|festive\s+season|school\s+(?:holidays?|break))|(?:christmas(?:\s+(?:day|eve))?|new\s+year['’]?s?(?:\s+(?:day|eve))?|easter(?:\s+(?:sunday|monday))?|eid(?:\s+al[-\s]?(?:fitr|adha))?|diwali|thanksgiving|halloween|valentine['’]?s\s+day|national\s+day))\b/i;
const PART_OF_PERIOD_RE = regExp(
  `\\b(?:(?:at|in|around|during)\\s+)?(?:the\\s+)?(?:middle\\s+of\\s+(?:the\\s+)?(?:${MONTH}(?:,?\\s+${YEAR})?|${YEAR}|(?:this|last|next|previous|current)\\s+(?:month|year|quarter|week)|(?:month|year|quarter|week))|(?<!\\b(?:since|from|between|before|after|until|till|through|thru|to|by|of|as\\s+of|up\\s+to|starting)\\s+(?:the\\s+)?)(?:start|beginning|end)\\s+of\\s+(?:the\\s+)?(?:${MONTH}(?:,?\\s+${YEAR})?|${YEAR}|(?:this|last|next|previous|current)\\s+(?:month|year|quarter|week)|(?:month|year|quarter|week))\\b(?!\\s*,?\\s*(?:to|until|till|through|thru|up\\s+to)\\s+(?:the\\s+)?(?:(?:very\\s+)?(?:start|beginning|end)\\s+of\\b|${MONTH}|${YEAR}|(?:last|this|next|yesterday|today|now)\\b|\\d))|mid[\\s-]*(?:${MONTH}|${YEAR}))`,
  "i"
);
const MONTH_THEN_WORD_RE = regExp(
  `\\b(?:on|since|until|till|by|from|before|after|through|thru)\\s+${MONTH}\\s+the\\s+(?!(?:${MONTH}|${WD}|${FUNCTION_WORD}|too|only|again|then|already|yet|please|pls|both|instead|itself|inclusive|onwards?|last|this|next|year|month|week|day|same|whole|entire|period|morning|afternoon|evening|night)\\b)[a-z]{2,}(?:(?=\\s*(?:$|[,;:?!]|\\.(?:\\s|$)))|(?=\\s+(?:please|pls|on|in|at|for)\\b))|\\b${MONTH}\\s+the\\s+(?!(?:${MONTH}|${WD}|${FUNCTION_WORD}|too|only|again|then|already|yet|please|pls|both|instead|itself|inclusive|onwards?|last|this|next|year|month|week|day|same|whole|entire|period|morning|afternoon|evening|night)\\b)[a-z]{2,}(?=\\s*(?:$|[,;:?!]|\\.(?:\\s|$)))`,
  "i"
);
const NAMED_DAY_RE =
  /\b(?:good|black|holy|maundy|easter|cyber|shrove|ash|palm|whit|plough|blue)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\bmay\s+day\b/i;
const MORE_VAGUE_RE = regExp(
  `\\b(?:(?:further|farther)\\s+back|earlier|later|sooner|longer\\s+ago)\\s+than\\s+(?:that|then|this)\\b|\\b(?:at|around|about|by|before|after|from|since|until|till|during|outside|within|over)\\s+(?:the|his|her|their|its|our|my|your)\\s+(?:usual|normal|regular|typical|customary)\\s+(?:time|hour)s?\\b|\\b(?:at\\s+)?the\\s+same\\s+time\\s+as\\s+(?:usual|normal|always|ever)\\b|\\bsome\\s*time\\s+(?:(?:last|this|next|in|during|around)\\s+)?(?:week|month|year|quarter|${MONTH}|${WD}|(?:19|20)\\d{2})\\b|\\b(?:around|back|about|since|before|after|until|from)\\s+then\\b|(?<!\\b(?:than|as)\\s+)\\bin\\s+the\\s+past\\b(?!\\s+(?:\\d|${NUMBER_WORD}\\b|few|couple|several|week|month|year|day|hour|minute|fortnight|quarter|decade))|(?<!\\b(?:the|an?|his|her|their|its|my|our|your|any|no|much|bit|little|slightly|even|ever|twice|once|days?|weeks?|months?|years?|hours?|minutes?|seconds?|fortnights?|quarters?|decades?|day|week|month|year|\\d+|${NUMBER_WORD})\\s+)\\bearlier\\b(?!\\s+(?:today|tonight|this|that|than|on|in|last|yesterday|the|at|from|calls?|messages?|texts?|one|ones)\\b)(?!\\s*,?\\s*(?:\\d|${WD}|${MONTH}))`,
  "i"
);
const MORE_EVENT_RE = regExp(
  `\\bonce\\s+(?:he|she|they|we|i|you)\\s+(?:had\\s+)?[a-z]+(?:ed|got|went|left|came|arrived|landed|ran|met|saw|took|made|did)?\\b|\\b(?:as\\s+soon\\s+as|the\\s+moment|by\\s+the\\s+time|whenever|right\\s+after|soon\\s+after|shortly\\s+after)\\s+(?:he|she|they|we|i|you|it|his|her|their|the\\s+[a-z]+)\\s+[a-z]+|\\bbetween\\s+(?:the|his|her|their)\\s+(?:two|both|three)\\s+[a-z]+s\\b|\\bthe\\s+(?:night|day|morning|evening|week|weekend)\\s+of\\s+(?:the|his|her|their)\\s+(?!(?:\\d|first|last|second|third|fourth|week|month|year|${MONTH})\\b)[a-z]+`,
  "i"
);
const EDGE_OF_PERIOD_RE = regExp(
  `\\b(?:early|late|mid)[\\s-]+(?:(?:last|this|next|the|previous)\\s+)?(?:week|month|year|quarter|fortnight)\\b`,
  "i"
);
const DAY_THEN_DOT_RE = regExp(`${DAY},?\\s+${DOT_CLOCK}`, "i");
const CLOCKISH_RE = regExp(
  `\\b(?:at|from|to|until|between|by)\\s+${DOT_CLOCK}|\\b\\d{3,4}\\s*hrs?\\b`,
  "i"
);
const PART_OF_DAY_RE =
  /\b(?:(?:in|during|at|over)\s+the\s+(?:morning|afternoon|evening|night)s?|at\s+night|tonight|overnight|night-?time|daytime|(?:yesterday|today|tomorrow)\s+(?:morning|afternoon|evening|night))\b/i;
const EXCLUDE_RE =
  /(?:^|\s)(?:not|except|excluding|other\s+than|apart\s+from|besides|outside(?:\s+of)?|without)(?:\s+(?:on|in|during|for|the))*\s*$/i;
const DAY_PART_RE =
  /\b(?:(?:this|last|yesterday|tomorrow|today)\s+(?:morning|afternoon|evening|night|eve)|(?:after|before|during)\s+work|lunch\s*time|lunch\s+(?:break|hour)|(?:at|after|over|during|around|before)\s+(?:lunch|dinner|breakfast|supper|brunch)|tea\s*time|(?:dinner|supper|breakfast)\s*time|(?:business|office|working)\s+hours|(?:shortly|just|soon|right)\s+(?:after|before)\s+(?:midnight|noon|\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?|\d{1,2}:\d{2}))\b/i;
const SAME_HOUR_PART_RE =
  /\b(?:morning|afternoon|evening|night)\s+(\d{1,2})\s*[-–]\s*\1(?![\d:])/i;
const RECURRING_CLOCK =
  "(?:\\d{1,2}(?:[:.]\\d{2})?\\s*(?:[ap]\\.?m\\.?)?|(?:[01]\\d|2[0-3])[0-5]\\d|noon|midnight)";
const RECURRING_DAYS = `(?:(?:every|each)\\s+(?:week\\s*day|working\\s+day|business\\s+day|work\\s*day|day|night|morning|afternoon|evening|${WD})|week\\s*days|weeknights|weekends|working\\s+days|business\\s+days|work\\s*days|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)s)`;
/** "Weekdays 0900-1700": hours that recur name every day they fall on. */
const RECURRING_HOURS_RE = regExp(
  `\\b(?:on\\s+)?${RECURRING_DAYS}\\s*,?\\s*(?:(?:from|between)\\s+)?${RECURRING_CLOCK}\\s*(?:-|–|to|until|till|and)\\s*${RECURRING_CLOCK}(?![\\w:])|\\b(?:(?:from|between)\\s+)?${RECURRING_CLOCK}\\s*(?:-|–|to|until|till|and)\\s*${RECURRING_CLOCK}\\s*,?\\s*(?:on\\s+)?${RECURRING_DAYS}(?![\\w])|\\b(?:every|each)\\s+(?:week\\s*day|working\\s+day|business\\s+day|work\\s*day)(?![\\w])`,
  "i"
);
const RECURRING_RE = regExp(
  `\\b(?:every|each)\\s+(?:other\\s+|single\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)\\s+|second\\s+|third\\s+)?(?:${WD}|day|week|weekend|month|year|morning|afternoon|evening|night|hour)\\b|\\bon\\s+weekends\\b|\\b(?:weekdays|weeknights)\\b|\\b(?:the\\s+odd|the\\s+occasional|an?\\s+occasional|most|some|certain|alternate|random)\\s+${WD}s?\\b|\\b(?:${WD}|day|night|morning|evening|weekend)s?\\b[^.?!]{0,30}?\\b(?:here\\s+and\\s+there|now\\s+and\\s+(?:then|again)|every\\s+so\\s+often|once\\s+in\\s+a\\s+while|from\\s+time\\s+to\\s+time|on\\s+and\\s+off)\\b`,
  "i"
);
const EXCLUDED_TIME = `(?:(?:(?:the|any|all|on|in|for|during|this|last|next|that|those)\\s+)*(?:(?:public|bank|school|national)\\s+)?(?:holidays?|weekends?|weekdays?|nights?|mornings?|evenings?|afternoons?|today|yesterday|tomorrow|tonight|days?|weeks?|months?|quarters?|years?|\\d{1,2}(?:st|nd|rd|th)|(?:19|20)\\d{2}|${WD}s?|${MONTH})(?![\\w]))`;
const EXCLUSION_RE = regExp(
  `\\b(?:except(?:\\s+for)?|excluding|apart\\s+from|minus|not\\s+including|but\\s+not|leaving\\s+out|(?:other\\s+than|besides|without|omitting|aside\\s+from|barring|bar|save\\s+for|skipping|ignoring|not\\s+counting)(?=\\s+${EXCLUDED_TIME}))\\b`,
  "i"
);
/** "Any day but today": a quantified unit with an exclusion. */
const QUANTIFIED_EXCLUSION_RE = regExp(
  `\\b(?:any|every|all|each)\\s+(?:(?:other|single|of|the|these|those|this|his|her)\\s+)*(?:(?:days?|nights?|weeks?|weekends?|months?|quarters?|years?|times?|weekdays?|mornings?|evenings?|afternoons?|${WD}s?|${MONTH})(?![\\w]))[^.?!,;]{0,30}?\\b(?:but(?:\\s+not)?|bar|save(?:\\s+for)?|besides|other\\s+than|except(?:\\s+for)?|excluding|apart\\s+from|aside\\s+from)\\s+(?:${EXCLUDED_TIME}|(?:this|that|the\\s+(?:last|first|current))\\s+one\\b)`,
  "i"
);
const ALTERNATIVE_RE = regExp(
  `(?:${DAY}|ago|${MONTH}|${WD})[^.?!]{0,40}?\\bor\\b(?:,?\\s*(?:maybe|perhaps|possibly|was\\s+it))?[^.?!]{0,20}?(?:${DAY}|ago|${MONTH}|${WD}|\\bone\\s+after)`,
  "i"
);
const MORE_EVENTS_RE =
  /\bthe\s+(?:day|night|morning|evening|week|time|moment)\s+(?:he|she|they|we|i|you|it|his|her|their)\b|\bbetween\s+(?:his|her|their|the)\s+[a-z]+\s+and\s+(?:his|her|their|the)\b|\b(?:before|after|at|by|around|until|till)\s+(?:sunrise|sunset|sunup|sundown|dawn|dusk|daybreak|nightfall)\b|\b(?:billing|payment|renewal|due)\s+dates?\b|\bthe\s+one\s+(?:i|we|you)\s+(?:mentioned|said|told\s+you|meant)\b|\bstarting\s+(?:with|from|at)\s+(?:his|her|their)\s+[a-z]+|^(?:(?!\b(?:after|before|from|since)\b).)*\b(?:\d+|a|an|one|two|three|four|five|six|seven|ten)\s+(?:days?|weeks?|months?|hours?)\s+later\b(?!\s+than)/i;
const MORE_NAMED_RE =
  /\bFY\s*['’]?\d{2,4}\b|\b(?:fiscal|financial|tax)\s+(?:(?:first|second|third|fourth|1st|2nd|3rd|4th|last|this|next|current|previous)\s+)?(?:q[1-4]|h[12]|years?|yrs?|quarters?|qtrs?|halves|half|months?|weeks?|periods?)\b|\bfiscal\s+(?:year|quarter|half)\b|\b(?:reporting|financial|fiscal|business|tax|academic|school)\s+(?:year|quarter)\b|\b(?:ramadan|eid(?:\s+al[-\s]?(?:fitr|adha))?|hajj|muharram)\b|(?<!\b(?:apart\s+from|aside\s+from|except(?:\s+for)?|excluding|besides|other\s+than|minus|not\s+including|not\s+counting|but\s+not|without|bar|barring|save\s+for|skipping|ignoring|omitting|leaving\s+out)\s+(?:(?:on|in|during|at|over)\s+)?(?:(?:the|any|all)\s+)?)\b(?:(?:bank|public|national|school|half[\s-]term|easter|summer|winter|christmas|xmas|new\s+year)\s+(?:holidays?|break|vacation|recess)|(?:school|academic|summer|autumn|spring|winter|fall|michaelmas|hilary|trinity|lent|easter)\s+(?:terms?|semesters?)|long\s+weekends?|half[\s-]term|(?:summer|winter)\s+solstice|(?:spring|autumn|vernal)\s+equinox|(?:billing|pay|payroll)\s+(?:month|cycle|period|week)|pay[\s-]?days?)\b/i;
const ALTERNATIVE_AMOUNT_RE = regExp(
  `\\b${COUNT_WORD}\\s+or\\s+${COUNT_WORD}\\s+(?:minutes?|hours?|days?|weeks?|months?|years?)\\s+ago\\b|\\b(?:at|around)\\s+(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\s+or\\s+(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b|\\b(?:ago|week|month|year|day)\\s*,?\\s+(?:maybe|perhaps|possibly)\\s+(?:\\d{1,2}|two|three|four|five|six)\\b`,
  "i"
);
const ZONE_CHOICE_RE = regExp(
  `(?<![\\w@])(?:(?:utc|gmt|zulu|local(?:\\s+time)?|${ZONE_ABBREVIATION})\\b|@[A-Za-z_/+-]+)\\s*,?\\s*or\\s+(?:maybe\\s+|perhaps\\s+)?(?:(?:utc|gmt|zulu|local|${ZONE_ABBREVIATION})\\b|@[A-Za-z_/+-]+)`,
  "i"
);
const TIME_ZONE_RE =
  /\b(?:our|my|local)\s+time\s+or\s+(?:hers|his|theirs|their(?:s|\s+time)|(?:his|her)\s+time|local)\b|\b(?:his|her|their)\s+time\s+or\s+(?:ours|mine|our\s+time|local)\b/i;
const UNTIL_WEEKDAY_RE = regExp(
  `(?<!\\b(?:from|since|between|starting)\\b[^.?!]{0,30})\\b(?:until|till|by|up\\s+to)\\s+(?:${WD})\\b(?![\\s,]*(?:the\\s+)?\\d|\\s+(?:last|next|this|week|of|at|after|before|morning|afternoon|evening|night|\\d))`,
  "i"
);
const RECORDS_START_RE =
  /\b(?:as\s+far\s+(?:back\s+)?as\s+(?:the\s+)?records?\s+go|since\s+records\s+began|all\s+the\s+way\s+back)\b/i;
const SHARE_OF_DATA_RE = regExp(
  `\\b(?:the\\s+)?(?:last|first|final)\\s+(?:quarter|half)\\s+of\\s+(?:her|his|their|its|the)\\s+(?!${PERIOD_WORDS})[a-z]+`,
  "i"
);
const EDGE_WEEKS_RE = regExp(
  `\\b(?:the\\s+)?(?:first|1st|last|final)\\s+(?:\\d{1,2}|${NUMBER_WORD})\\s+(?:(?:full|whole|complete|calendar)\\s+)?weeks\\s+(?:(?:of|in)\\s+)?(?:the\\s+)?(?:${MONTH}(?:,?\\s+(?:19|20)\\d{2})?|(?:19|20)\\d{2}|(?:last|this|next|previous)\\s+(?:year|month|quarter)|q[1-4](?:\\s+(?:19|20)\\d{2})?)(?![\\w-])`,
  "i"
);
const LONGER_THAN_YEAR_RE =
  /\b(?:the\s+)?(?:first|second|last|final)\s+(?:decade|century|millennium)\s+(?:(?:of|in)\s+)?(?:19|20)\d{2}\b/i;
const CLAUSE_END_RE =
  /(?<!\bas\s)\b(?:to|through|thru|till|until|up\s+to)\s+(?:when(?:ever)?|whatever\s+time|whichever)\b/i;
const WORKING_DAY_RE =
  /\b(?:business|working|work)[\s-]*days?\b|\bworkdays?\b/i;
const NAME_OR_DAY_RE = regExp(
  `\\b${WD}['’]s\\s+(?:(?:new|old|other|second|work|home|main|spare|burner)\\s+)?(?:device|devices|phone|phones|number|numbers|handset|handsets|sim|sims|mobile|address|addresses|e-?mail|account|accounts|profile|car|house|flat|wife|husband|partner|brother|sister|mother|father|son|daughter|friend|friends|boss|family|password|nickname|photo|photos|picture|pictures)\\b`,
  "i"
);
const ROUTINE_AFTER = `(?![\\w-])(?=\\s*(?:$|[,.;:?!)]|(?:on|in|at|of|last|this|next|yesterday|today|tonight|tomorrow|${WD}|${MONTH}|and|or|until|till|to|through|then|with|for|please|pls|did|was|were|when|where|who|which)\\b|\\d))`;
/** A meal, a routine or a business time narrows the day it is said with. */
const ROUTINE_TIME_RE = regExp(
  `\\b(?:(?:at|before|after|during|over|around|by|until|till|from|since|towards?)\\s+|(?:pre|post)[\\s-]?)(?:the\\s+)?(?:(?:${MEAL_WORD}|meal)[\\s-]?(?:times?|hour|break)?|tea(?:[\\s-]?time)?|elevenses|(?:bed|nap)[\\s-]?time|first\\s+light|(?:knocking|clocking)[\\s-]off[\\s-]time|(?:quitting|opening|closing)[\\s-]time|(?:going[\\s-])?home[\\s-]time|chucking[\\s-]out[\\s-]time|cock[\\s-]?crow|last\\s+orders)${ROUTINE_AFTER}|\\b(?:(?:after|before|during)\\s+|(?:pre|post)[\\s-]?)school${ROUTINE_AFTER}|\\b(?:(?:on|during|after|before)\\s+|(?:pre|post)[\\s-]?)(?:the\\s+)?school\\s+run${ROUTINE_AFTER}`,
  "i"
);
const BUSINESS_TIME =
  "(?:eod|eob|eop|close\\s+of\\s+(?:business|play)|(?:end|start)\\s+of\\s+(?:the\\s+)?(?:business|working|work)(?:\\s+day)?|end\\s+of\\s+day|(?:opening|closing|knocking[\\s-]off|clocking[\\s-]off)[\\s-]time)";
const BUSINESS_DAY = `(?:yesterday|today|tonight|tomorrow|(?:last|this|next)\\s+${WD}|${WD}|${MONTH}|\\d)`;
const BUSINESS_TIME_RE = regExp(
  `(?<![\\w-])(?:(?:by|at|before|until|till|after|around|from|since|on|for)\\s+)?(?:the\\s+)?${BUSINESS_TIME}(?![\\w-])(?=\\s*,?\\s*(?:on\\s+|of\\s+)?(?:the\\s+)?${BUSINESS_DAY})|(?:\\b(?:yesterday|today|tomorrow|${WD}|${MONTH})|\\d(?:st|nd|rd|th)?)\\s*,?\\s*(?:(?:by|at|before|after|around|until|till)\\s+)?(?:the\\s+)?${BUSINESS_TIME}(?![\\w-])`,
  "i"
);
const ANY_CASE_DAY = `(?:${caseless("(?:yesterday|today|tonight|tomorrow)")}|(?:${caseless("(?:last|this|next)")}\\s+)?${caseless(WD)}|${caseless(MONTH)}|\\d)`;
const BUSINESS_CAPITALS_RE = regExp(
  `(?<![\\w-])(?:COB|COP)(?![\\w-])(?=\\s*,?\\s*(?:${caseless("on")}\\s+|${caseless("of")}\\s+)?(?:${caseless("the")}\\s+)?${ANY_CASE_DAY})|(?:\\b${caseless(`(?:yesterday|today|tomorrow|${WD}|${MONTH})`)}|\\d(?:st|nd|rd|th)?)\\s*,?\\s*(?:${caseless("(?:by|at|before|after|around|until|till)")}\\s+)?(?:COB|COP)(?![\\w-])`
);
const PORTION_TARGET = `(?:(?:the\\s+)?(?:last|this|next|previous|past|current|coming)\\s+(?:${WD}|week(?:end)?|month|year|quarter|fortnight|night|morning|afternoon|evening|summer|winter|spring|autumn|fall|${MONTH})|yesterday|today|tonight|tomorrow|${WD}|${MONTH}(?:,?\\s+(?:19|20)\\d{2})?|(?:19|20)\\d{2}|q[1-4](?:\\s+(?:19|20)\\d{2})?|(?:the|that)\\s+(?:same\\s+)?(?:day|week(?:end)?|month|year|quarter|night|morning|afternoon|evening)(?=\\s+(?:yesterday|today|on|last|this|in|of)\\b))(?![\\w])`;
/** "Most of yesterday", "the first part of March": a share of a period is not the whole of it. */
const PORTION_RE = regExp(
  `\\b(?:(?:the\\s+)?(?:(?:first|second|third|last|final|early|earlier|later|latter|former|better|greater|best|biggest|larger|bigger|largest|main|major|middle|closing|opening|beginning|tail|back|front)\\s+)?(?:part|portion|chunk|bulk|majority|remainder|rest|balance)|most|much|(?:a\\s+)?(?:good|large|big|fair|small|great)\\s+(?:part|chunk|portion|bit|deal)|part|some)\\s+of\\s+(?:the\\s+)?${PORTION_TARGET}`,
  "i"
);
const ORGANISATION_WORD =
  "(?:accounting|reporting|trading|settlement|billing|invoicing|pay|payroll|statement|review|budget|budgeting|commission|bonus|sales|subscription|rental|lease|audit|planning|release|appraisal|close)";
const ORGANISATION_OF =
  "(?:\\s+(?:(?:of|in|for)\\s+)?(?:(?:19|20)\\d{2}|(?:this|last|next)\\s+year)|\\s+(?:of|in|for)\\s+(?:yesterday|today))?";
/** An organisation's own period: only the organisation knows its dates. */
const ORGANISATION_NOUN = `${ORGANISATION_WORD}\\s+(?:periods?|cycles?|runs?|windows?)`;
const ORGANISATION_ORDINAL =
  "(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|\\d{1,2}(?:st|nd|rd|th)|last|final|next|current|previous|this)";
const ORGANISATION_PERIOD_RE = regExp(
  `\\b(?:(?:(?:the|in|during|for|over|throughout|since|until|till|from|before|after|by)\\s+)+(?:${ORGANISATION_ORDINAL}\\s+)?|${ORGANISATION_ORDINAL}\\s+)${ORGANISATION_NOUN}(?:\\s*(?:#|no\\.?\\s*)?\\d{1,3})?${ORGANISATION_OF}(?![\\w-])|\\b${ORGANISATION_NOUN}(?:\\s*(?:#|no\\.?\\s*)?\\d{1,3}${ORGANISATION_OF}|\\s+(?:of|in|for)\\s+(?:(?:19|20)\\d{2}|(?:this|last|next)\\s+year))(?![\\w-])|\\b(?:sprint|iteration)\\s*(?:#|no\\.?\\s*|number\\s+)?\\d{1,3}${ORGANISATION_OF}(?![\\w.:/-])|\\b(?:the\\s+)?(?:(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|\\d{1,2}(?:st|nd|rd|th))\\s+period|period\\s*(?:#|no\\.?\\s*)?\\d{1,2})\\s+(?:of|in|for)\\s+(?:(?:19|20)\\d{2}|(?:this|last|next|the\\s+current)\\s+(?:fiscal\\s+|financial\\s+)?year)\\b`,
  "i"
);
const CONDITION_SUBJECT =
  "(?:he|she|they|it|we|you|i|(?:the|his|her|their|its|this|that)\\s+[a-z]+)";
const CONDITION_VERB =
  "(?:was|were|is|are|had|has|did|got|went|stayed|kept|used|worked|drove|could|would|left|came|met|saw|spoke|sent|took|made|rang|flew|slept|ran|[a-z]+ed)";
const CONDITION_LEAD =
  "(?:while|whilst|whenever|(?:at|during)\\s+(?:the\\s+)?times?(?:\\s+(?:when|that))?|on\\s+(?:the\\s+)?days?(?:\\s+(?:when|that))?)";
/** The one asking is not an event: "the 3rd is when I need the calls". */
const ASKER =
  "(?:i|we|you)(?:\\s+(?:asked|ask|said|say|told|tell|requested|request|mentioned|mention|wrote|write|meant|mean|wanted|want|needed|need|explained|explain|ordered|order|should|would|could|must|will|shall|can|might|may|look|looked|care|expect|expected|think|thought|like|have\\s+to|had\\s+to)\\b|['’](?:d|ll|ve|re|m)\\b)";
const CONDITION_STATE =
  "(?!(?:morning|evening|lunch|dinner|breakfast)\\b)(?:roaming|online|offline|abroad|connected|disconnected|away|[a-z]+ing)\\b";
/** "Since Tuesday, only while he was online": a condition after a date narrows it to an event. */
const CONDITION_RE = regExp(
  `(?<!\\b(?:except|excepting|excluding|apart\\s+from|other\\s+than|besides|not|unless)\\s+)\\b(?:(?:but\\s+)?(?:only|just)\\s+(?:if\\s+|(?:when|${CONDITION_LEAD})\\s+)|${CONDITION_LEAD}\\s+)(?!${ASKER})${CONDITION_SUBJECT}\\s+${CONDITION_VERB}\\b|(?<!\\b(?:except|excepting|excluding|apart\\s+from|other\\s+than|besides|not|unless)\\s+)\\b(?:(?:only|just)\\s+(?:while|whilst|when|whenever|during|if)|while|whilst|whenever)\\s+${CONDITION_STATE}`,
  "i"
);
const EVENT_NOUN =
  "(?:arrival|departure|release|arrest|raid|launch|landing|meeting|hearing|interview|trial|wedding|funeral|visit|move|call|crash|attack|incident|accident|death|birth|trip|flight|journey|transfer|warrant|election|party|match|game|case|complaint|report|alert|outage|breach|hack|lockdown|shutdown|inquiry|enquiry|investigation|audit|search|seizure|theft|robbery|fight|split|divorce|marriage|return|escape|disappearance|kidnapping|murder|assault|protest|strike|sale|purchase|order|delivery|upgrade|update|installation|reboot|reset|swap|activation|deactivation|suspension|ban|hiring|firing|resignation|retirement|appointment|payment|booking|signing|sentencing|conviction|detention|eviction|deportation|extradition|operation|inspection|explosion|collision|surgery|graduation|promotion|announcement|statement|settlement|engagement|deployment|outbreak|discovery|break-?in|shooting|stabbing|sighting|abduction|handover|takeover|merger|closure)s?";
const EVENT_SIDE = `(?:(?:the\\s+)?(?:start|beginning|opening|outset|onset|launch|kick-?off|end|close|conclusion)\\s+of\\s+(?:the|his|her|their|its|our|my|this|that)\\s+(?!(?!case\\b)${PERIOD_WORDS})[a-z]+|(?:the|his|her|their|its|our|my|this|that)\\s+(?:(?:first|last|latest|next|previous|final|initial)\\s+)?${EVENT_NOUN}(?![\\w-])|(?:the|his|her|their|its|our|my|this|that)\\s+[a-z]+\\s+(?:was|were|got)\\s+[a-z]+(?:ed|en)|when(?:ever)?\\s+(?:he|she|they|we|i|you|it|the\\s+[a-z]+)\\s+[a-z]+|(?:the\\s+(?:moment|minute|instant)|as\\s+soon\\s+as)\\s+(?:he|she|they|we|i|you|it|the\\s+[a-z]+)\\s+[a-z]+|day\\s+(?:one|1|zero|0))`;
const RANGE_TO = "(?:until|till|to|through|thru|up\\s+(?:to|until)|and)";
const RANGE_DATE = `(?:(?:the\\s+)?(?:yesterday|today|tonight|tomorrow|now|midnight|noon|present)|(?:last|this|next|past|previous)\\s+[a-z]+|${WD}|${MONTH}(?:\\s+\\d{1,2}(?:st|nd|rd|th)?)?(?:,?\\s+(?:19|20)\\d{2})?|\\d{1,4}(?:st|nd|rd|th)?(?:[/.:-]\\d{1,4})*(?:\\s+(?:of\\s+)?${MONTH})?(?:,?\\s+(?:19|20)\\d{2})?|(?:the\\s+)?(?:end|start|beginning|close)\\s+of\\s+(?:the\\s+)?(?:${PERIOD_WORDS}|last|this|next|${MONTH}|\\d))(?![\\w-])`;
const RANGE_DATE_SIDE = `(?:(?:yesterday|today|tonight)|(?:last|this|next)\\s+(?:${WD}|week|month|year|${MONTH})|${WD}|${MONTH}(?:\\s+\\d{1,2}(?:st|nd|rd|th)?)?(?:,?\\s+\\d{4})?|(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?(?:\\s+(?:of\\s+)?${MONTH})?(?:,?\\s+\\d{4})?)`;
/** "From the start of the inquiry until Friday": a range with an event at one end. */
const EVENT_RANGE_RE = regExp(
  `\\b(?:from|since|between|starting(?:\\s+(?:from|at|with))?)\\s+${EVENT_SIDE}\\s*,?\\s+${RANGE_TO}\\s+${RANGE_DATE}|\\b(?:from|since|between|starting(?:\\s+(?:from|on|at))?)\\s+${RANGE_DATE_SIDE}\\s*,?\\s+${RANGE_TO}\\s+${EVENT_SIDE}(?![\\w-])`,
  "i"
);
/** "At 25:17", "2500 hours": an hour past the end of the day does not exist. */
const IMPOSSIBLE_TIME_RE =
  /(?<![\d:.])(?<!\b(?:lasting|lasted|lasts|duration|length|for|of|over|under|than|took|takes|taking|an?|that|this|the)\s+)(?:2[4-9]):[0-5]\d(?::[0-5]\d)?(?![\d:])(?<!24:00)(?<!24:00:00)|\b(?:2[4-9])[0-5]\d\s*(?:hours|hrs?)\b(?<!2400\s*(?:hours|hrs?))|\btwenty[\s-](?:five|six|seven|eight|nine)\s+hundred(?:\s+hours)?\b/i;
const ORDINAL_WORD =
  "(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth)";
const MARKED_START = `(?:\\d{1,2}(?:[:.]\\d{2})?\\s*[ap]\\.?m\\.?|\\d{1,2}:\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}|${MONTH}(?:\\s+\\d{1,2}(?:st|nd|rd|th)?)?|(?:(?:last|this|next)\\s+)?${WD}|yesterday|today|tonight|noon|midnight)`;
const LED_START = `(?:${MARKED_START}|(?:the\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)|${ORDINAL_WORD})|\\d{1,2}(?:[:.]\\d{2})?|(?:[01]\\d|2[0-3])[0-5]\\d)`;
const OPEN_END_MARK =
  "(?:\\?{2,}|(?<=[^\\s][ \\t]{1,2})\\?|(?:tbc|tbd|tba|unknown|not\\s+sure|no\\s+idea|dunno|god\\s+knows)(?![\\w'’-])|(?:…|\\.{2,}|,?[ \\t]{0,2}(?:well|um+|uh+|erm?|hmm+|whenever)(?![\\w'’-]))(?=[ \\t]{0,2}[.?!…]*[ \\t]*$)|(?:…|\\.{2,}|,)?[ \\t]*(?:(?:um+|uh+|erm?|well|hmm+),?[ \\t]*)?(?:(?:hang|hold)\\s+on,?[ \\t]*)?(?:(?:i\\s+)?(?:can(?:no|['’])?t|don['’]?t|do\\s+not)\\s+(?:recall|remember|say|know)|lost\\s+it|forgot(?:\\s+it)?|no\\s+idea)(?=[ \\t]{0,2}[.?!…]*[ \\t]*$))";
/** "8-9" with no other date can be hours or a day and a month. */
const TIME_OR_DATE_RE = regExp(
  `(?<![\\w/.:,-])(?<!\\b(?:pages?|pp|chapters?|sections?|lines?|items?|rows?|columns?|cells?|rooms?|flats?|floors?|levels?|seats?|tables?|grades?|ages?|aged|sizes?|scores?|scored|won|lost|beat|drew|tied|versus|vs|v|odds|ratio|bands?|tiers?|steps?|stages?|phases?|rounds?|games?|sets?|years?|olds?|was|were|is|are|of)\\.?\\s+)(?:0?[1-9]|1[0-2])-(?:0?[1-9]|1[0-2])(?![\\w/:-]|\\.\\w)(?!\\s*(?:[ap]\\.?m\\.?|h|hours?|hrs?|mins?|minutes?|secs?|seconds?|o['’]?clock|of|times?|calls?|texts?|messages?|sms|emails?|people|persons?|records?|rows?|items?|numbers?|contacts?|devices?|phones?|sims?|days?|weeks?|months?|years?|nights?|percent|${MONTH})\\b|\\s*%)`,
  "i"
);
/** "10pm to ?? last fri": a range whose end is left open asks until when. */
const OPEN_END_RE = regExp(
  `(?<![\\w:.])(?:(?:from|since|starting(?:\\s+(?:at|on|from))?)\\s+${LED_START}|${MARKED_START})\\s*(?:to|until|till|til|thru|through|-|–)[ \\t]{0,2}${OPEN_END_MARK}|\\bbetween\\s+${MARKED_START}\\s+and[ \\t]{0,2}${OPEN_END_MARK}`,
  "i"
);
/** "At 4:2X pm": minutes that cannot be read. */
const CLOCK_INVALID_RE =
  /(?<![\w:])\d{1,2}:(?:\d[x?#*_]|[x?#*_]\d|[x?#*_]{2})(?:\s*[ap]\.?m\.?)?(?![\w])/i;
/** "All of Saturday bar 3 to 4pm": a part of the day left out. */
const EXCLUDED_PART_RE =
  /\b(?:bar|except(?:\s+for)?|excluding|other\s+than|apart\s+from|not\s+including|but\s+not)\s+(?:(?:the|in\s+the)\s+)?(?:mornings?|afternoons?|evenings?|nights?|lunch(?:time)?|(?:between\s+|from\s+)?\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?\s*(?:-|–|to|until|till|and)\s*\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?(?![\w:]))/i;
/** "The last 9, the unit is cut off": a count with no unit. */
const COUNT_WITHOUT_UNIT_RE =
  /\bthe\s+(?:last|past|previous|next|first)\s+\d{1,3}(?=\s*(?:[,;.?!]|$))/i;
/** "In week 3" with no month or year: a week of a month or of the year. */
const LOW_WEEK_NUMBER_RE = regExp(
  `\\b(?:week|wk)\\s*[1-5](?![\\w:./-])(?!\\s*(?:of|in|for|from|to|and|or|ago|later|before|after|(?:seconds?|minutes?|hours?|days?|nights?|weeks?|months?|years?)|${MONTH}|,?\\s*(?:19|20)\\d{2})\\b)`,
  "i"
);
/** "The opening days of last month", "the last third of May": a share of it. */
const SHARE_OF_PERIOD_RE =
  /\bthe\s+(?:(?:opening|closing|first|last|final|early|earliest|late|latter|dying)\s+(?:days|weeks|months)|(?:first|1st|middle|last|final)\s+(?:third|3rd|fifth|5th))\s+of\b(?:\s+(?:(?:the|this|that|last|next|previous|past|coming)\s+){0,2}[a-z\d]+)?/i;
/** "Some of the Fridays in May": an unsaid number of them. */
const SOME_OF_RE =
  /\b(?:some|a\s+few|several|most|many|a\s+couple|one|two|three)\s+of\s+(?:the|those|these)\s+(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days|weekends|evenings|mornings|nights)\b/i;
/** "Between one and three", "says nine fifteen": a clock time with no day. */
const SPELLED_CLOCK_RE =
  /\bbetween\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+and\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?![\w-])(?!\s+(?:of|in|days?|weeks?|months?|years?|hours?|minutes?|seconds?|times?|[a-z]+s)\b)|\b(?:says|said|reads|read|wrote|written|noted|shows?|showing)\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:fifteen|thirty|forty[\s-]five|o['’]?clock)\b/i;
/** "June twenty two": the 22nd of June or June 2022. */
const MONTH_TWENTY_RE = regExp(
  `\\b(?:${MONTH})\\s+twenty[\\s-](?:one|two|three|four|five|six|seven|eight|nine)\\b(?![\\s-]*(?:st|nd|rd|th|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)\\b)(?!\\s+(?:nineteen|twenty|two\\s+thousand|\\d))`,
  "i"
);
/** The rest of an event clause, up to a date word. */
const CLAUSE_REST =
  "(?:\\s+(?!(?:and|or|but|please|pls|who|which|whose|that|did|does|do|was|were|is|are|from|to|for|with|between|if|so|then|on|during|since|until|till|before|after|yesterday|today|tonight|tomorrow|last|this|next|ago)\\b)[a-z'’-]+){0,4}";
/** "While the laptop was being fixed", "the day the router was reset": events. */
const EVENT_CLAUSE_RE = regExp(
  [
    `\\b(?:while|whilst)\\s+(?:the|his|her|their|its|my|our|this|that)\\s+(?:[a-z]+\\s+){0,2}?(?:was|were|is|are|had\\s+been|has\\s+been)\\b(?!\\s+(?:still\\s+)?(?:at|in|on|inside|outside|near|abroad|overseas|away|out\\s+of)\\b)${CLAUSE_REST}`,
    `\\bthe\\s+(?:same\\s+)?(?:day|night|morning|evening|week|weekend|time|moment)\\s+(?:that\\s+)?(?:the|his|her|their|its|my|our)\\s+(?:[a-z]+\\s+){0,2}?(?:was|were|got|went|came|change[sd]?|[a-z]+ed)\\b${CLAUSE_REST}`,
    `\\bthe\\s+same\\s+(?:day|night|morning|evening|week)\\s+(?:he|she|they|we|i|you|it)\\s+[a-z]+${CLAUSE_REST}`,
    "\\bfor\\s+as\\s+long\\s+as\\b",
    "\\bbetween\\s+(?:the|his|her|their)\\s+(?:two|both|three)\\s+[a-z]+\\s+[a-z]+s\\b",
    "\\baround\\s+the\\s+time\\s+(?:of|when|that)\\b",
    "\\b(?:on|by|before|after|around)\\s+(?:the\\s+)?(?:completion|closing|exchange|settlement|delivery|expiry|expiration|filing|launch|go[\\s-]live)\\s+(?:date|day|deadline)\\b",
    "\\b(?:on|by|before|after|around)\\s+the\\s+(?:next\\s+|last\\s+)?(?:[a-z]+\\s+)?deadline\\b",
    "\\bin\\s+the\\s+(?:lead|run|build)[\\s-]?up\\s+to\\b",
    `\\bthe\\s+(?:first|second|third|fourth|fifth|last|final|\\d{1,2}(?:st|nd|rd|th))\\s+(?:day|night|week|morning|evening)\\s+of\\s+(?:the|his|her|their)\\s+(?!(?:month|year|week|weekend|quarter|term|semester|season|holidays?|summer|winter|spring|autumn|fall|first|second|third|fourth|fifth|last|final|next|previous|following|same|${MONTH})\\b)[a-z]+`,
    "\\beither\\s+side\\s+of\\s+(?:the|his|her|their)\\s+[a-z]+",
    "\\b(?:after|since|before|following)\\s+(?:sign[\\s-]?up|signing\\s+up|registration|onboarding|activation)\\b",
    "\\bcovering\\s+the\\s+[a-z]+\\s+period\\b"
  ].join("|"),
  "i"
);
/** "When she started at the bank": an event, unless a date is said. */
const WHEN_EVENT_RE = regExp(
  `(?<!\\b(?:show|list|find|see|check|know|tell\\s+(?:me|us)|ask|note|log|say|says|said|as\\s+to|idea|wonder(?:ing)?|out|unsure|sure|remember|recall)\\s+)\\bwhen\\s+(?!${ASKER})(?:he|she|they|we|i|you|(?:the|his|her|their|its|my|our)\\s+(?:[a-z]+\\s+){0,2}?[a-z]+)\\s+(?:had\\s+|has\\s+|first\\s+|was\\s+|were\\s+|got\\s+|(?:had|has)\\s+been\\s+)?(?:started|began|went|got|came|moved|left|joined|arrived|switched|landed|met|reset|stolen|lost|broken|taken|seized|sold|sent|paid|cut|shut|born|caught|found|[a-z]+ed)\\b${CLAUSE_REST}`,
  "i"
);
/** "That winter", "tax season", "Fashion Week": periods known only by name. */
const SEASON_NAMED_RE =
  /\bthat\s+(?:winter|summer|spring|autumn|fall)\b|\b(?:quarter|month|year)(?:[\s-]end)?[\s-]close\b|\b(?:busy|quiet|slow|high|low|rainy|monsoon)\s+season\b|\b(?:during|in|within|over|throughout|through|for|before|after|until|till|by|since|from|across|inside|outside|(?:end|start|beginning|close)\s+of)\s+(?:(?:the|his|her|their|my|our|its|a|an)\s+)?(?:[a-z]+\s+)?(?:probation(?:ary)?|trial|notice|warranty|guarantee|grace|cooling[\s-]off|induction)\s+period\b|\b(?:tax|exam|exams|revision|fashion|freshers['’]?|reading|festive|flu|hurricane|wedding|planting|harvest|transfer|awards?|holiday|ski|budget|earnings|results|enrolment|enrollment)\s+(?:season|week|fortnight)\b|\b(?:cold\s+war|wartime|war|post[\s-]?war|pre[\s-]?war|interwar|victorian|edwardian|soviet|colonial|lockdown|pandemic|covid)\s+(?:years|era|period|days|times)\b/i;
/** "Early doors", "golden hour": a folk time of day. */
const FOLK_TIME_RE =
  /\bearly\s+doors\b|\b(?:golden|blue|magic)\s+hour\b|\b(?:before|after|during)\s+(?:the|his|her|my|their|our)\s+(?:(?:afternoon|morning|after[\s-]?lunch)\s+)?(?:nap|siesta|snooze|kip|lie[\s-]?(?:down|in))\b/i;
/** "In the near future", "the late nineties", "the 1800s": no exact period. */
const VAGUE_WORDS_RE =
  /\bin\s+the\s+(?:near|distant|not\s+too\s+distant|foreseeable)\s+future\b|\bin\s+the\s+meantime\b|\bmeanwhile\b|\brecent\s+(?:stuff|things|bits|activity|ones|items|records|data)\b|\b(?:[a-z]+|\d{1,3}\s?)-?ish\s+(?:days?|weeks?|months?|years?|hours?|minutes?)\b(?!\s*,?\s+or\s+(?:was\s+it|maybe|perhaps|possibly)\b)|(?<!\bonce\s+)\bin\s+a\s+while\b|\b(?:a\s+)?(?:short|little|long)\s+(?:time|while)\s+(?:ago|back)\b|\b(?:the\s+(?:(?:early|mid|late)[\s-]+)?|(?:early|mid|late)[\s-]+)(?:nineteen[\s-]+)?(?:twenties|thirties|forties|fifties|sixties|seventies|eighties|nineties|noughties)\b|\b1[0-8]00s\b|\b(?:this|that|the\s+(?:last|previous|next|current))\s+(?:era|epoch|age)\b/i;
const EARLY_ASKS: readonly (readonly [RegExp, QuestionReason])[] = [
  [OPEN_END_RE, "until-when"],
  [TIME_OR_DATE_RE, "time-or-date"],
  [IMPOSSIBLE_TIME_RE, "invalid-date"],
  [RECURRING_HOURS_RE, "recurring"],
  [NAME_OR_DAY_RE, "name-or-day"],
  [MONTH_VENUE_RE, "name-or-day"],
  [PORTION_RE, "vague-period"],
  [CLOCK_INVALID_RE, "clock-invalid"],
  [EXCLUDED_PART_RE, "exclusion"],
  [COUNT_WITHOUT_UNIT_RE, "vague-period"],
  [LOW_WEEK_NUMBER_RE, "part-of-period"],
  [SHARE_OF_PERIOD_RE, "part-of-period"],
  [SOME_OF_RE, "vague-period"],
  [SPELLED_CLOCK_RE, "clock-day"],
  [/^\s*(?:midnight|noon|midday)[\s.?!]*$/i, "clock-day"],
  [MONTH_TWENTY_RE, "numeric-order"],
  [EVENT_CLAUSE_RE, "event-relative"],
  [WHEN_EVENT_RE, "event-relative"],
  [SEASON_NAMED_RE, "named-period"],
  [FOLK_TIME_RE, "part-of-day"],
  [VAGUE_WORDS_RE, "vague-period"],
  [ORGANISATION_PERIOD_RE, "named-period"],
  [CONDITION_RE, "event-relative"],
  [EVENT_RANGE_RE, "event-relative"],
  [/\b(?:last|past|previous|next|first|final)\s+\d{2,3}s\b/i, "part-of-period"],
  [/\bT\s*[+-]\s*\d+\b|\bT\s+(?:minus|plus)\s+\d+/, "event-relative"],
  [
    /\b(?:the\s+)?(?:prior|previous|preceding)\s+\d+[\s-](?:second|minute|hour|day|week)s?\s+(?:window|period|block|span|stretch|slot)\b/i,
    "event-relative"
  ],
  [
    /\b(?:by|at|before|until|till|after|around|from)\s+(?:the\s+)?(?:EOD|COB|COP|EOB|EOP|close\s+of\s+play)\b/i,
    "part-of-day"
  ],
  [BUSINESS_TIME_RE, "part-of-day"],
  [BUSINESS_CAPITALS_RE, "part-of-day"],
  [ROUTINE_TIME_RE, "part-of-day"],
  [
    /\bon\s+\d{1,2}\.\d{1,2}(?!\d|[.:]\d)(?!\s*(?:[ap]\.?m|h)\b)/i,
    "numeric-order"
  ],
  [TIME_ZONE_RE, "time-zone"],
  [QUANTIFIED_EXCLUSION_RE, "exclusion"],
  [CLAUSE_END_RE, "event-relative"],
  [RECORDS_START_RE, "from-when"],
  [SHARE_OF_DATA_RE, "rolling-or-calendar"],
  [LONGER_THAN_YEAR_RE, "vague-period"],
  [EDGE_WEEKS_RE, "month-week"],
  [ALTERNATIVE_AMOUNT_RE, "alternatives"],
  [UNTIL_WEEKDAY_RE, "next-weekday"],
  [NAMED_DAY_RE, "named-period"],
  [MORE_EVENTS_RE, "event-relative"],
  [MORE_EVENT_RE, "event-relative"],
  [MORE_VAGUE_RE, "vague-period"],
  [MORE_NAMED_RE, "named-period"],
  [RECURRING_RE, "recurring"],
  [ALTERNATIVE_RE, "alternatives"],
  [EDGE_OF_PERIOD_RE, "vague-period"],
  [DAY_PART_RE, "part-of-day"],
  [VAGUE_RE, "vague-period"],
  [NAMED_RE, "named-period"],
  [PART_OF_PERIOD_RE, "part-of-period"],
  [MONTH_THEN_WORD_RE, "part-of-period"],
  [PART_OF_DAY_RE, "part-of-day"],
  [EVENT_WINDOW_RE, "event-relative"],
  [EVENT_RE, "event-relative"],
  [WHILE_ELSEWHERE_RE, "event-relative"],
  [NAMED_EVENT_RE, "event-relative"],
  [UNSAID_PERIOD_RE, "event-relative"]
];
/** The baseline of a comparison is the period before the one in view, not a date. */
const COMPARISON_RE = regExp(
  `\\bcompar(?:e|es|ing)\\b[^.?!;]*?\\b(?:to|with|against|and)\\s+(?:(?:the|that|this|it|in|on|during|for)\\s+)*(?:previous|prior|preceding|earlier|last|same|one\\s+before|(?:week|month|year|quarter|fortnight|day|period|range|window)\\s+before)(?![\\w])|\\b(?:(?:compared\\s+(?:with|to)|in\\s+comparison\\s+(?:with|to)|versus|vs\\.?|relative\\s+to|change[sd]?\\s+from)(?=\\s+(?:(?:the|an?|that|this|what|how|it|in|on|during|for|his|her|their|\\d{1,2}(?:st|nd|rd|th)?|to|and|-)\\s+)*(?:previous|prior|preceding|earlier|last|same|usual|normal|typical|average|before|then|now|today|yesterday|tomorrow|weeks?|months?|years?|quarters?|periods?|days?|weekends?|one\\s+before|${MONTH}(?![\\w])|${WD}(?![\\w])|(?:19|20)\\d{2}\\b|\\d{1,2}[/.-]\\d))|(?<!\\b(?:other|rather)\\s+)(?:than|against)\\s+(?:in\\s+|during\\s+|on\\s+)?(?:the\\s+)?(?:previous|prior|preceding|earlier|last|same|one\\s+before|(?:week|month|year|quarter|period|day)\\s+before|${DAY}|${MONTH}|${WD}))(?![\\w])`,
  "i"
);
const BASELINE_RE = regExp(
  `(?<!\\b(?:yesterday|today|tomorrow|${WD})\\s+and\\s+)(?<!\\b(?:same|this|corresponding|equivalent|comparable)\\s+(?:(?:time|date)\\s+)?(?:period|range|window|time\\s*frame|span|dates|day|date|week|month|quarter|qtr)\\s+(?:(?:of|in|from|during)\\s+)?)\\bthe\\s+(?:week|month|day|year|fortnight|quarter)\\s+before(?:\\s+that|\\s+it)?\\b(?!\\s+(?:l\\w*st\\b|las\\b|y\\w*|t\\w*day|tom\\w*|tmr?w|2mor\\w*|this|next|the\\s+(?:last|\\d)|\\d|${MONTH}|${WD}))`,
  "i"
);

const CHAINED_BEFORE_RE = regExp(
  `\\b(?:today|yesterday|tomorrow|weeks?|months?|years?|quarters?|weekend|${WD}|${MONTH}|(?:19|20)\\d{2}|\\d{1,2}(?:st|nd|rd|th))\\s*(?:,|,?\\s*(?:and|or|plus|&|then|but))\\s*(?:also\\s+|then\\s+|maybe\\s+|perhaps\\s+)?$`,
  "i"
);

const TIME_AFTER_RE = regExp(
  `^\\s+(?:(?:the|an?)\\s+)?(?:(?:first|second|third|fourth|fifth|final|very|${NUMBER_WORD})\\s+)*${TIME_AHEAD}`,
  "i"
);

/** "The week before" with no period named beside it is the comparison's baseline. */
function comparedBaseline(typed: string): boolean {
  const baseline = BASELINE_RE.exec(typed);
  if (!baseline || CHAINED_BEFORE_RE.test(typed.slice(0, baseline.index)))
    return false;
  const rest = typed.slice(baseline.index + baseline[0].length);
  if (
    TIME_AFTER_RE.test(rest) ||
    startsWithNamedDay(rest) ||
    regExp(`^\\s+(?:the\\s+)?${NAMED_PERIOD_WORD}`, "i").test(rest)
  )
    return false;
  const before = baseline.index + baseline[0].search(/\bbefore\b/i);
  return EVENT_RE.exec(typed.slice(before))?.index !== 0;
}

/** Why the module leaves time words alone, so the app does not ask about them. */
export function leavesAlone(
  original: string
): "comparison" | "never" | undefined {
  const typed = maskQuotes(original).masked;
  if (COMPARISON_RE.test(typed) || comparedBaseline(typed)) return "comparison";
  return maskNames(maskNonDates(maskRoles(typed))) !== typed
    ? "never"
    : undefined;
}
const NAME_AFTER_WORD_RE = regExp(
  `\\b(?:called${CALLED_ON}|named|saved\\s+as|contact|user|subscriber|mr\\.?|mrs\\.?|ms\\.?|dr\\.?)\\s+(?:${WD}|${MONTH})(?![\\w])`,
  "gi"
);
const NAME_WORD_RE = regExp(
  `(?<!\\b(?:on|in|during|around|about|throughout|early|late|mid|last|this|next|every|since|until|till|by|before|after|of)\\s+)(?<!\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?)\\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Jan)(?=\\s+[A-Z][A-Za-z'’]+\\b)`,
  "gi"
);
const NAME_STOP = new Set([
  ..."of the a an and or to from at on in for with by who what which when where why how did does do was were is are has have had any all calls call sms texts text messages message please pls ago onwards onward last this next week weekend month year day morning afternoon evening night two three four five first second third fourth final only too again am pm noon midnight zulu local".split(
    " "
  ),
  ..."through thru till til until up immediately directly following preceding prior every each between inclusive exclusive hundred thousand iso".split(
    " "
  ),
  ...UNIT_WORDS,
  ...TEN_WORDS.filter(Boolean),
  ...Object.keys(ORDINAL_WORDS),
  ...Object.keys(ZONE_OFFSETS),
  ...AMBIGUOUS_ZONES
]);
const JOINED_TO_DATE_RE = regExp(
  `(?:[+&]\\s*|\\bplus\\s+|(?:\\d|\\b(?:${LISTED_WORD}|${WD}|${MONTH}|today|yesterday|tomorrow|tonight|last))\\S*\\s+(?:and|or)\\s+)$`,
  "i"
);
const BRAND_RE = regExp(`\\b${WD}(?:day)?\\.(?:com|net|org|io|ae|fr)\\b`, "gi");
const DATE_TITLE_RE = regExp(
  `^(?:${MONTH}|${WD}|last|this|next|at|on|in|from|to|until|and|or|morning|afternoon|evening|night|week|weekend|the|between|before|after|since)$`,
  "i"
);

/** In title case, a capitalised small word after a weekday is no surname. */
const SMALL_WORD_RE = regExp(`^${FUNCTION_WORD}$`, "i");

/** A month before a venue names it; before a record word too, only beside another date. */
function maskVenueMonths(text: string): string {
  return text.replace(VENUE_MONTH_RE, (month: string, offset: number) => {
    const either = VENUE_RECORD_AHEAD_RE.exec(text.slice(offset));
    if (!either) return " ".repeat(month.length);
    const rest =
      text.slice(0, offset) +
      " ".repeat(either[0].length) +
      text.slice(offset + either[0].length);
    return DAY_WORD_RE.test(rest) ? " ".repeat(month.length) : month;
  });
}

/** A weekday or month used as a name, or as part of a brand. */
function maskNames(text: string): string {
  const named = namedDayRanges(text);
  const titled = !sentenceCase(text);
  return maskVenueMonths(text)
    .replace(BRAND_RE, (found) => " ".repeat(found.length))
    .replace(NAME_AFTER_WORD_RE, (found) => " ".repeat(found.length))
    .replace(NAME_WORD_RE, (found, offset: number) => {
      const next = /^\s+([A-Z][A-Za-z'’]+)/.exec(
        text.slice(offset + found.length)
      );
      if (!next || !/^[A-Z]/.test(found)) return found;
      if (named.some(([from, to]) => from <= offset && offset < to))
        return found;
      const at = offset + found.length + next[0].length - next[1].length;
      if (
        named.some(([from]) => from === at) ||
        (/\bcalled\s+$/i.test(text.slice(0, offset)) &&
          CALLED_THEN_RE.test(text.slice(offset + found.length))) ||
        JOINED_TO_DATE_RE.test(text.slice(0, offset)) ||
        (next[1] === next[1].toUpperCase() && /\p{Ll}/u.test(text)) ||
        (titled && SMALL_WORD_RE.test(next[1]))
      )
        return found;
      if (
        /^\s+(?:\p{L}[\p{L}'’]+\s+){1,2}time\b/iu.test(
          text.slice(offset + found.length)
        )
      )
        return found;
      const word = next[1].toLowerCase().replace(/['’]s$/, "");
      return DATE_TITLE_RE.test(word) ||
        SHORT_FORMS.has(word) ||
        /^[ymwq]td$/i.test(word) ||
        NAME_STOP.has(word) ||
        KNOWN_WORDS.has(word) ||
        SPELLING_TARGETS.some((target) => editDistance(word, target, 1) <= 1)
        ? found
        : " ".repeat(found.length);
    });
}
const RESIDUE_RE = regExp(
  [
    `${B}${ORD}\\s+(?:of\\s+)?${MONTH}${E}`,
    `${B}${MONTH}\\s+${ORD}`,
    `\\b${WD}\\b`,
    "\\b(?:today|yesterday|tomorrow)\\b",
    "\\b(?:last|this|next|past|previous|coming)\\s+(?:weekend|quarter|night|weeks?|months?|years?|days?)\\b",
    "\\bweekends?\\b",
    "\\bQ[1-4]\\b",
    "\\b\\d{1,2}(?:st|nd|rd|th)\\b(?=\\s*$)",
    `${B}\\d{1,2}[/-]\\d{1,2}(?:[/.-]\\d{2,4})?${E}`,
    `${B}\\d{1,2}\\.\\d{1,2}\\.\\d{2,4}${E}`,
    `${B}\\d{1,2}:\\d{2}`,
    "\\b\\d{1,2}\\s*[ap]\\.?m\\b",
    `${B}\\d{4}-\\d{2}-\\d{2}`
  ].join("|"),
  "i"
);

interface Period {
  readonly clause: string;
  readonly lower: string;
  readonly upper: string;
  readonly precision: Precision;
  readonly relative: boolean;
  readonly inferred?: boolean;
  readonly rule?: string;
  /** Characters at the end of the match that belong to the words after it. */
  readonly unused?: number;
}

type Reading =
  | { readonly kind: "range"; readonly value: Period }
  | {
      readonly kind: "clarify";
      readonly reason: QuestionReason;
      readonly choices?: readonly string[];
    };

interface Context {
  readonly zone: string;
  readonly clock: Date;
  readonly today: Civil;
  readonly inView?: ContextRange;
  readonly question?: string;
  /** The start of the range whose end is being read. */
  readonly after?: Civil;
  /** The other end of the range is on the 24-hour clock, so this one is too. */
  readonly sureClock?: boolean;
  /** What was typed after a position, labels and codes included. */
  readonly typedAfter?: (end: number) => string;
  /** How deep inside a composed form this reading is. */
  readonly depth?: number;
}

/** O'clock that normalising dropped from a typed range of hours. */
const TYPED_CLOCK_RANGE_RE =
  /^(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:o['’]?clock\b|(?:to|and|until|till|through|thru|-|–)\s*(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*o['’]?clock\b)/i;

const SPOKEN_HOURS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve"
];
const SPOKEN_HOUR = `(?:${SPOKEN_HOURS.join("|")})`;
const HEDGE_BEFORE = "(?:around|about|roughly|approximately|approx\\.?|circa)";
const SHORT_DAY =
  "(?:tmrw|tmw|tmrow|tmoz|tomoz|2moro|2morrow|2morow|2mrw|yday|ydy|yest|ystd|ystrdy|tday|tdy|2day|2nite|2night|tonite|tnite)";
const HEDGED_DAY_AFTER = `(?:yesterday|today|tonight|tomorrow|${SHORT_DAY}|(?:this|last|next)\\s+(?:${WD}|morning|afternoon|evening|night)|(?:on\\s+)?(?:the\\s+)?(?:${WD}|${MONTH}|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}|\\d{4}-\\d{2}-\\d{2})|in\\s+the\\s+(?:morning|afternoon|evening)|at\\s+night)(?![\\w])`;
const HEDGED_CLOCK = `(?:\\d{1,2}|${SPOKEN_HOUR})(?:[:.]\\d{2})?(?:\\s?[ap]\\.?m\\.?)?\\s*-?\\s*ish(?!\\w|-(?!\\s*\\d))`;
const HEDGED_HOUR_RE = regExp(
  `(?<![\\w:.$£€/])(?<!(?<!ish\\s?)-)(?:at\\s+)?(?:(?:${HEDGE_BEFORE}\\s+(?:at\\s+)?)?(?<hour>\\d{1,2}|${SPOKEN_HOUR})(?<minutes>[:.]\\d{2})?(?<meridiem>\\s?[ap]\\.?m\\.?)?\\s*-?\\s*ish(?!\\w|-(?!\\s*\\d))(?=\\s*(?:[ap]\\.?\\s?m\\.?(?![\\w])|$|[,;:?!)]|\\.(?:\\s|$)|${HEDGED_DAY_AFTER}|(?:and|to|until|till|through|thru|-|–)\\s*(?:${HEDGE_BEFORE}\\s+)?${HEDGED_CLOCK}))|${HEDGE_BEFORE}\\s+(?:at\\s+)?(?<near>\\d{1,2}|${SPOKEN_HOUR})(?![\\w:.])(?!\\s+(?:of\\s+)?${MONTH})(?=\\s+${HEDGED_DAY_AFTER}))`,
  "gi"
);
const HEDGE_JOIN_RE = /^\s*(?:and|to|until|till|through|thru|-|–)\s*$/i;
const HEDGE_RANGE_RE = /\b(?:between|from)\s+$/i;

/** "Around 3ish today": the hour with its hedge is asked about, never dropped. */
function hedgedHour(
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  const hedges = [...original.matchAll(HEDGED_HOUR_RE)];
  if (!hedges.length) return undefined;
  const joined = (at: number): boolean =>
    at + 1 < hedges.length &&
    HEDGE_JOIN_RE.test(
      original.slice(
        hedges[at].index + hedges[at][0].length,
        hedges[at + 1].index
      )
    );
  const saids: string[] = [];
  for (const [at, hedged] of hedges.entries()) {
    const { hour, near, minutes, meridiem } = hedged.groups!;
    const spoken = hour ?? near;
    const value = /^\d/.test(spoken)
      ? Number(spoken)
      : SPOKEN_HOURS.indexOf(spoken.toLowerCase()) + 1;
    if (value > 23) return undefined;
    const clock =
      minutes || meridiem
        ? `${spoken}${minutes ?? ""}${meridiem ?? ""}`
        : value > 12 || value === 0
          ? `${String(value).padStart(2, "0")}:00`
          : spoken;
    const ends = at > 0 && joined(at - 1);
    const lead = HEDGE_RANGE_RE.test(original.slice(0, hedged.index))
      ? ""
      : "from ";
    saids.push(ends ? clock : joined(at) ? `${lead}${clock}` : `at ${clock}`);
  }
  let text = original;
  for (let at = hedges.length - 1; at >= 0; at--)
    text =
      text.slice(0, hedges[at].index) +
      saids[at] +
      text.slice(hedges[at].index + hedges[at][0].length);
  const reread = readDates(text, zone, referenceClock, inView);
  const first = hedges[0].index;
  const last = hedges[hedges.length - 1];
  const whole = original.slice(first, last.index + last[0].length).trim();
  const typed = (span: string): string => {
    let shown = span;
    let from = 0;
    for (const [at, said] of saids.entries()) {
      const found = shown.indexOf(said, from);
      if (found < 0) return whole;
      const put = hedges[at][0].trim();
      shown = shown.slice(0, found) + put + shown.slice(found + said.length);
      from = found + put.length;
    }
    return shown;
  };
  if (reread?.status === "clarify")
    return { ...reread, span: typed(reread.span) };
  if (reread && /^(?:minute|second)$/.test(reread.range.precision))
    return clarifyOf(typed(reread.clause), "vague-period", [
      reread.range.label
    ]);
  return clarifyOf(whole, "bare-hour");
}

const SURE_HOUR_RE = /(?:^|[^\d:.])(?:0\d|1[3-9]|2[0-3])[:h]\d{2}/;

const CONTAINING = "(?:containing|(?:that|which)\\s+contains)";

const BARE_WEEKDAY_RE = regExp(`^\\s*(?:the\\s+)?${WD}\\s*$`, "i");

/** A weekday that ends a range is the first such day after the start. */
const endAfter = (ctx: Context, startRaw: string, start: Civil): Context =>
  BARE_WEEKDAY_RE.test(startRaw) ? ctx : { ...ctx, after: start };

interface DayRead {
  readonly civil: Civil;
  readonly relative: boolean;
  readonly inferred?: number;
  readonly rule?: string;
  /** The unit this day starts or ends: "the end of this month". */
  readonly edge?: "month" | "year";
}

const ask = (reason: QuestionReason, choices?: readonly string[]): Reading => ({
  kind: "clarify",
  reason,
  ...(choices?.length ? { choices } : {})
});

const stamp = (civil: Civil): number =>
  Date.UTC(civil.year, civil.month - 1, civil.day);

function shiftDays(civil: Civil, days: number): Civil {
  const moved = new Date(stamp(civil) + days * 86_400_000);
  return {
    year: moved.getUTCFullYear(),
    month: moved.getUTCMonth() + 1,
    day: moved.getUTCDate()
  };
}

function shiftMonths(civil: Civil, months: number): Civil {
  const moved = moment
    .utc([civil.year, civil.month - 1, civil.day])
    .add(months, "months");
  return { year: moved.year(), month: moved.month() + 1, day: moved.date() };
}

const validDay = (civil: Civil): boolean => {
  const date = new Date(stamp(civil));
  return (
    date.getUTCFullYear() === civil.year &&
    date.getUTCMonth() === civil.month - 1 &&
    date.getUTCDate() === civil.day
  );
};

const weekdayOf = (civil: Civil): number => new Date(stamp(civil)).getUTCDay();

const dayText = (civil: Civil): string =>
  `${civil.day} ${MONTHS[civil.month - 1][0].toUpperCase()}${MONTHS[civil.month - 1].slice(1)} ${civil.year}`;

const monthTitle = (month: number): string =>
  `${MONTHS[month - 1][0].toUpperCase()}${MONTHS[month - 1].slice(1)}`;

const weekdayText = (civil: Civil): string => {
  const name = WEEKDAYS[weekdayOf(civil)];
  return `${name[0].toUpperCase()}${name.slice(1)} ${dayText(civil)}`;
};

const monthIndex = (raw: string): number =>
  MONTHS.findIndex((month) =>
    month.startsWith(raw.replace(/\.$/, "").toLowerCase().slice(0, 3))
  ) + 1;

const weekdayIndex = (raw: string): number =>
  WEEKDAYS.findIndex((day) => day.startsWith(raw.toLowerCase().slice(0, 3)));

const notAfterToday = (today: Civil, month: number, day: number): boolean =>
  month * 100 + day <= today.month * 100 + today.day;

function wholeDays(
  first: Civil,
  last: Civil,
  zone: string
): { lower: string; upper: string } | undefined {
  try {
    const range = calendarZones.wholeDays(first, last, zone);
    return range.type === "range" && range.lower && range.upper
      ? { lower: range.lower.instant, upper: range.upper.instant }
      : undefined;
  } catch {
    return undefined;
  }
}

function unitPeriod(
  civil: Civil,
  unit: "week" | "month" | "year",
  zone: string
): { lower: string; upper: string } | undefined {
  try {
    const range = calendarZones.calendarPeriod(civil, unit, zone);
    return range.type === "range" && range.lower && range.upper
      ? { lower: range.lower.instant, upper: range.upper.instant }
      : undefined;
  } catch {
    return undefined;
  }
}

function period(
  bounds: { lower: string; upper: string } | undefined,
  clause: string,
  precision: Precision,
  relative: boolean,
  rules: readonly (string | undefined)[] = [],
  inferred = false
): Reading {
  const rule = rules.filter((entry): entry is string => Boolean(entry));
  return bounds
    ? {
        kind: "range",
        value: {
          clause,
          lower: bounds.lower,
          upper: bounds.upper,
          precision,
          relative,
          ...(inferred ? { inferred } : {}),
          ...(rule.length ? { rule: rule.join("; ") } : {})
        }
      }
    : ask("invalid-date");
}

/** A reading made from a part counted from now is counted from now too. */
const countedWith = (reading: Reading, relative = true): Reading =>
  relative && reading.kind === "range" && !reading.value.relative
    ? { ...reading, value: { ...reading.value, relative: true } }
    : reading;

const yearRule = (year: number): string =>
  `no year was given, so ${year} is used`;

const lastOfMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

function monthEdge(edge: RegExpExecArray, ctx: Context): DayRead {
  const first = /^(?:first|1st)$/i.test(edge[1]);
  const today = ctx.today;
  if (edge[2]) {
    const month = monthIndex(edge[2]);
    const written = edge[3] ? Number(edge[3]) : undefined;
    const dayIn = (year: number) => (first ? 1 : lastOfMonth(year, month));
    let year = written ?? today.year;
    if (
      written === undefined &&
      stamp({ year, month, day: dayIn(year) }) > stamp(today)
    )
      year -= 1;
    return {
      civil: { year, month, day: dayIn(year) },
      relative: false,
      ...(written === undefined ? { inferred: year } : {})
    };
  }
  const which = edge[4].toLowerCase();
  const offset = /next/.test(which) ? 1 : /last|previous/.test(which) ? -1 : 0;
  const anchor = moment
    .utc([today.year, today.month - 1, 1])
    .add(offset, "months");
  const year = anchor.year();
  const month = anchor.month() + 1;
  return {
    civil: { year, month, day: first ? 1 : lastOfMonth(year, month) },
    relative: true
  };
}

/** "On the 5th": the most recent such day of a month that is not after today. */
function monthDayAlone(day: number, ctx: Context): DayRead | Reading {
  if (day < 1 || day > 31) return ask("invalid-date");
  let anchor = moment.utc([ctx.today.year, ctx.today.month - 1, 1]);
  if (day > ctx.today.day) anchor = anchor.subtract(1, "month");
  for (let guard = 0; guard < 12; guard++) {
    const civil = { year: anchor.year(), month: anchor.month() + 1, day };
    if (validDay(civil))
      return {
        civil,
        relative: true,
        rule: `the most recent ${ordinalText(day)} that is not after today`
      };
    anchor = anchor.subtract(1, "month");
  }
  return ask("invalid-date");
}

/** "From 1 March to the 9th": the first such day from the start, if past. */
function monthDayFrom(
  day: number,
  after: Civil,
  today: Civil
): DayRead | undefined {
  let anchor = moment.utc([after.year, after.month - 1, 1]);
  if (day < after.day) anchor = anchor.add(1, "month");
  for (let guard = 0; guard < 12; guard++) {
    const civil = { year: anchor.year(), month: anchor.month() + 1, day };
    if (validDay(civil))
      return stamp(civil) <= stamp(today)
        ? {
            civil,
            relative: true,
            rule: `the first ${ordinalText(day)} from the start named`
          }
        : undefined;
    anchor = anchor.add(1, "month");
  }
  return undefined;
}

const ordinalText = (day: number): string =>
  `${day}${
    day % 100 >= 11 && day % 100 <= 13
      ? "th"
      : (["th", "st", "nd", "rd"][day % 10] ?? "th")
  }`;

const WEEK_OFFSETS: Readonly<Record<string, number>> = {
  last: -1,
  previous: -1,
  this: 0,
  next: 1
};

const weekdayOffset = (weekday: number): number =>
  (weekday - weekStartIndex() + 7) % 7;

const weekStartOf = (civil: Civil): Civil =>
  shiftDays(civil, -weekdayOffset(weekdayOf(civil)));
const titled = (name: string): string =>
  `${name[0].toUpperCase()}${name.slice(1)}`;
const weekStartName = (): string => titled(WEEKDAYS[weekStartIndex()]);
const weekSpanText = (): string =>
  `${weekStartName()} to ${titled(WEEKDAYS[(weekStartIndex() + 6) % 7])}`;

const NTH_INDEX: Readonly<Record<string, number>> = {
  first: 1,
  "1st": 1,
  second: 2,
  "2nd": 2,
  third: 3,
  "3rd": 3,
  fourth: 4,
  "4th": 4,
  fifth: 5,
  "5th": 5,
  last: -1,
  final: -1
};

const asDay = (reading: Reading, ctx: Context): DayRead | Reading => {
  if (reading.kind !== "range") return reading;
  const first = inZone(reading.value.lower, ctx.zone);
  return {
    civil: { year: first.year(), month: first.month() + 1, day: first.date() },
    relative: true,
    ...(reading.value.rule ? { rule: reading.value.rule } : {})
  };
};

const dayOf = (civil: Civil, rule: string): DayRead | Reading =>
  validDay(civil) ? { civil, relative: true, rule } : ask("invalid-date");

/** A day fixed by its own words: a written year, or one inferred when none is said. */
const writtenDay = (
  day: DayRead | Reading,
  inferred?: number
): DayRead | Reading =>
  isDay(day)
    ? {
        ...day,
        relative: false,
        ...(inferred === undefined ? {} : { inferred })
      }
    : day;

const stepTo = (from: Civil, weekday: number, direction: 1 | -1): Civil => {
  let civil = shiftDays(from, direction);
  while (weekdayOf(civil) !== weekday) civil = shiftDays(civil, direction);
  return civil;
};

/** A day reached from another day: "the day after last Friday", "a week ago yesterday". */
function offsetDay(text: string, ctx: Context): DayRead | Reading | undefined {
  const today = ctx.today;
  const anchored = (raw: string): DayRead | Reading => {
    const unit = regExp(
      `^(?:the )?(start|beginning|end) of (?:the )?(this|last|next|previous) (week|month|quarter|year)$`,
      "i"
    ).exec(raw);
    if (unit) {
      const [first, last] = unitDays(
        unit[3].toLowerCase() as "week" | "month" | "quarter" | "year",
        undefined,
        WEEK_OFFSETS[unit[2].toLowerCase()] ?? 0,
        today
      );
      return { civil: /^end$/i.test(unit[1]) ? last : first, relative: true };
    }
    const dated = regExp(
      `^(?:the )?date (${COUNT_WORD}) (day|week|month|year)s? ago$`,
      "i"
    ).exec(raw);
    if (dated) {
      const count = numberOf(dated[1]);
      const unitName = dated[2].toLowerCase();
      return {
        civil:
          unitName === "day"
            ? shiftDays(today, -count)
            : unitName === "week"
              ? shiftDays(today, -7 * count)
              : shiftMonths(today, -(unitName === "year" ? 12 : 1) * count),
        relative: true
      };
    }
    return readDay(raw, ctx);
  };
  const moved = regExp(
    `^(?:(?:(first|next) )?(day|${WD})|(?:day )?(?:exactly )?(${COUNT_WORD}) (days?|weeks?)) (?:(?:immediately|right|directly|exactly) )?(before|after|following|preceding|prior to) (?:the )?(.+)$`,
    "i"
  ).exec(text);
  if (moved) {
    const base = anchored(moved[6]);
    if (!isDay(base)) return undefined;
    const forward = /after|following/i.test(moved[5]) ? 1 : -1;
    if (moved[2] && !/^day$/i.test(moved[2]))
      return {
        civil: stepTo(base.civil, weekdayIndex(moved[2]), forward),
        relative: base.relative
      };
    const days = moved[3]
      ? numberOf(moved[3]) * (/^w/i.test(moved[4]) ? 7 : 1)
      : 1;
    if (!(days >= 1)) return ask("unread");
    return {
      civil: shiftDays(base.civil, forward * days),
      relative: base.relative
    };
  }
  const agoFrom = regExp(
    `^(an?|${COUNT_WORD}) (day|week|month|year)s? (?:ago|back from) (yesterday|today|tomorrow)$`,
    "i"
  ).exec(text);
  if (agoFrom) {
    const base = readDay(agoFrom[3], ctx);
    if (!isDay(base)) return base;
    const count = numberOf(agoFrom[1]);
    const unitName = agoFrom[2].toLowerCase();
    return {
      civil:
        unitName === "day"
          ? shiftDays(base.civil, -count)
          : unitName === "week"
            ? shiftDays(base.civil, -7 * count)
            : shiftMonths(base.civil, -(unitName === "year" ? 12 : 1) * count),
      relative: true
    };
  }
  const yearsAgo = regExp(
    `^this (?:very )?(?:day|date) (${COUNT_WORD}) years? ago$`,
    "i"
  ).exec(text);
  if (yearsAgo)
    return {
      civil: shiftMonths(today, -12 * numberOf(yearsAgo[1])),
      relative: true
    };
  const eve = /^(?:the )?eve of (?:the )?(.+)$/i.exec(text);
  if (eve) {
    const base = readDay(eve[1], ctx);
    if (!isDay(base)) return base;
    return { civil: shiftDays(base.civil, -1), relative: base.relative };
  }
  const weekdaysAgo = regExp(`^(${COUNT_WORD}) (${WD})s ago$`, "i").exec(text);
  if (weekdaysAgo)
    return {
      civil: shiftDays(
        stepTo(today, weekdayIndex(weekdaysAgo[2]), -1),
        -7 * (numberOf(weekdaysAgo[1]) - 1)
      ),
      relative: true
    };
  const weeksFrom = regExp(
    `^(?:the )?(${WD}) (${COUNT_WORD}) weeks? (before|after) (.+)$`,
    "i"
  ).exec(text);
  if (weeksFrom) {
    const base = readDay(weeksFrom[4], ctx);
    if (!isDay(base)) return base;
    const sign = /after/i.test(weeksFrom[3]) ? 1 : -1;
    const moved7 = shiftDays(base.civil, sign * 7 * numberOf(weeksFrom[2]));
    const wanted = weekdayIndex(weeksFrom[1]);
    return {
      civil: weekdayOf(moved7) === wanted ? moved7 : stepTo(moved7, wanted, -1),
      relative: base.relative
    };
  }
  const monthDayEdge = regExp(
    `^(?:the )?(second[ -]to[ -]last|middle) day of (?:(${MONTH})(?:,? (\\d{4})| (?:of )?(last|this|next) year)?|(last|this|next|the previous) month)$`,
    "i"
  ).exec(text);
  if (monthDayEdge) {
    let year = today.year;
    let month = today.month;
    if (monthDayEdge[2]) {
      month = monthIndex(monthDayEdge[2]);
      year = monthDayEdge[3]
        ? Number(monthDayEdge[3])
        : monthDayEdge[4]
          ? today.year + (WEEK_OFFSETS[monthDayEdge[4].toLowerCase()] ?? 0)
          : monthYear(month, today);
    } else {
      const which = monthDayEdge[5].toLowerCase().replace("the ", "");
      ({ year, month } = shiftMonths(
        { ...today, day: 1 },
        which === "previous" ? -1 : (WEEK_OFFSETS[which] ?? 0)
      ));
    }
    const length = lastOfMonth(year, month);
    const day = /^middle$/i.test(monthDayEdge[1])
      ? Math.ceil(length / 2)
      : length - 1;
    const edgeDay = dayOf(
      { year, month, day },
      `that day of ${monthTitle(month)} ${year}`
    );
    return isDay(edgeDay)
      ? {
          ...edgeDay,
          relative: !monthDayEdge[2] || monthDayEdge[4] !== undefined
        }
      : edgeDay;
  }
  const dayMonthsAgo = regExp(
    `^(?:the )?(\\d{1,2})(?:st|nd|rd|th) (?:of )?(?:(${COUNT_WORD}) months? (?:ago|back)|the month before last)$`,
    "i"
  ).exec(text);
  if (dayMonthsAgo) {
    const months = dayMonthsAgo[2] ? numberOf(dayMonthsAgo[2]) : 2;
    const anchor = shiftMonths({ ...today, day: 1 }, -months);
    return dayOf(
      { ...anchor, day: Number(dayMonthsAgo[1]) },
      `that day of ${monthTitle(anchor.month)} ${anchor.year}`
    );
  }
  const weekBeforeLast =
    /^(?:the )?(first|1st|last|final) day of the week before last$/i.exec(text);
  if (weekBeforeLast) {
    const monday = shiftDays(weekStartOf(today), -14);
    return {
      civil: /^(?:first|1st)$/i.test(weekBeforeLast[1])
        ? monday
        : shiftDays(monday, 6),
      relative: true
    };
  }
  return undefined;
}

let cityZones: ReadonlyMap<string, string> | undefined;

/** "Singapore" names Asia/Singapore: the last part of each zone database name. */
function zoneOfCity(city: string): string | undefined {
  if (!cityZones) {
    const map = new Map<string, string>();
    const names = zoneNames;
    for (const name of names) {
      const last = name.split("/").pop() ?? "";
      if (name.includes("/") && !map.has(last.replace(/_/g, " ").toLowerCase()))
        map.set(last.replace(/_/g, " ").toLowerCase(), name);
    }
    cityZones = map;
  }
  return cityZones.get(city.toLowerCase());
}

const NOT_A_CITY_RE = /^(?:general|center|east|west|north|south|continental)$/i;
const CLOCK_BEFORE_RE =
  /(?:\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?|\d{1,2}h\d{2}|\bnoon|\bmidnight)\s*$/i;
const ZONE_TOKEN =
  "(?:\\b(?:UTC|GMT)(?:\\s*[+-]\\s*\\d{1,2}(?::?\\d{2})?)?(?![\\w])|@[A-Za-z_]+(?:\\/[A-Za-z_+-]+)+)";
const BARE_CLOCK_RE =
  /(?<![\w:.])(?:\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?|\d{1,2}h\d{2}|noon|midnight)(?![\w:]|\.\d)(?!\s*(?:UTC|GMT|Z\b|[+]\d{2}|@))/gi;

const offsetWords = (minutes: number): string => {
  const size = Math.abs(minutes);
  const part = size % 60 ? `:${String(size % 60).padStart(2, "0")}` : "";
  return minutes
    ? `UTC${minutes < 0 ? "-" : "+"}${Math.trunc(size / 60)}${part}`
    : "UTC";
};

/** A zone spelled out: its zone, and the fixed offsets of its standard and daylight time. */
const SPELLED_ZONES: Readonly<
  Record<string, readonly [zone: string, standard: number, daylight: number]>
> = {
  india: ["Asia/Kolkata", 330, 330],
  indian: ["Asia/Kolkata", 330, 330],
  gulf: ["Asia/Dubai", 240, 240],
  arabia: ["Asia/Riyadh", 180, 180],
  arabian: ["Asia/Riyadh", 180, 180],
  pacific: ["US/Pacific", -480, -420],
  eastern: ["US/Eastern", -300, -240],
  central: ["US/Central", -360, -300],
  mountain: ["US/Mountain", -420, -360],
  greenwich: ["UTC", 0, 0],
  "central european": ["Europe/Berlin", 60, 120],
  "eastern european": ["Europe/Athens", 120, 180],
  "western european": ["Europe/Lisbon", 0, 60],
  british: ["Europe/London", 0, 60],
  uk: ["Europe/London", 0, 60],
  nepal: ["Asia/Kathmandu", 345, 345],
  japan: ["Asia/Tokyo", 540, 540],
  japanese: ["Asia/Tokyo", 540, 540],
  china: ["Asia/Shanghai", 480, 480],
  chinese: ["Asia/Shanghai", 480, 480],
  singapore: ["Asia/Singapore", 480, 480],
  "australian eastern": ["Australia/Sydney", 600, 660]
};
const SPELLED_ZONE_RE = regExp(
  `(?<!\\b(?:australian|australia|african|africa|indonesian|indonesia|brazilian|brazil|greenland|mexican|mexico)\\s+)\\b(?<place>${Object.keys(
    SPELLED_ZONES
  )
    .sort((one, two) => two.length - one.length)
    .map((name) => name.replace(/ /g, "\\s+"))
    .join(
      "|"
    )})\\s+(?:(?<kind>standard|daylight|summer|mean)\\s+)?time(?:\\s*zone)?\\b(?!\\s+(?:series|trials?|slots?|frames?|lines?|tables?|limits?|outs?|stamps?)\\b)`,
  "i"
);
const CLOCK_SAID_RE =
  /\d{1,2}:\d{2}|\d\s*[ap]\.?m\.?(?![\w])|\b(?:noon|midnight)\b|o['’]?clock\b/i;
/** "9am Australian Central standard time": a zone named but not known is asked about. */
const UNKNOWN_ZONE_RE =
  /(?<=(?:\d|[ap]\.?m\.?|\bnoon|\bmidnight)\s+)(?:(?!(?:in|at|on|during|the|a|an|and|or|to|from)\b)\p{L}+\s+){1,2}(?:standard|daylight)\s+time\b/iu;
/** "9am Nepal time": a place named before "time" but not known, with no offset. */
const UNKNOWN_PLACE_TIME_RE =
  /(?<=(?:\d|[ap]\.?m\.?|\b[Nn]oon|\b[Mm]idnight)\s+)(?:\p{Lu}[\p{L}\x27\u2019-]*\s+){1,2}time\b(?!\s*[,(]?\s*(?:UTC|GMT)?\s*[+\-\u2212]\s*\d)/u;

/** A zone said by name is written in the form the clock reader takes. */
function namedZones(source: Rewritten): Rewritten {
  const spelled = CLOCK_SAID_RE.test(source.text)
    ? rewrite(source, SPELLED_ZONE_RE, (match) => {
        const groups = match.groups ?? {};
        const [zone, standard, daylight] =
          SPELLED_ZONES[groups.place.toLowerCase().replace(/\s+/g, " ")];
        const kind = groups.kind?.toLowerCase();
        if (!kind || kind === "mean")
          return zone === "UTC" ? "UTC" : `@${zone}`;
        return offsetWords(kind === "standard" ? standard : daylight);
      })
    : source;
  const cities = rewrite(
    spelled,
    /(?<!\p{L})((?:\p{L}+[ _]+){0,2}\p{L}+)\s+time(?:\s*zone)?\b/iu,
    (match) => {
      const words = match[1].split(/[ _]+/);
      for (let take = Math.min(3, words.length); take >= 1; take--) {
        const city = words.slice(-take).join(" ");
        const zone = NOT_A_CITY_RE.test(city) ? undefined : zoneOfCity(city);
        if (!zone) continue;
        const lead = words
          .slice(0, -take)
          .join(" ")
          .replace(/\b(?:in\s+the|in)$/i, "")
          .trim();
        return `${lead}${lead ? " " : ""}@${zone}`;
      }
      return undefined;
    }
  );
  const abbreviated = rewrite(
    cities,
    regExp(`\\b(${READ_ZONE})\\b(?!\\s*[+-]\\s*\\d)`, "i"),
    (match) => {
      const word = match[1];
      if (/^(?:utc|gmt)$/i.test(word)) return undefined;
      return CLOCK_BEFORE_RE.test(cities.text.slice(0, match.index)) ||
        word === word.toUpperCase()
        ? offsetWords(ZONE_OFFSETS[word.toLowerCase()])
        : undefined;
    }
  );
  return rewrite(
    abbreviated,
    /(?<=\d(?:\s?[ap]\.?m\.?)?|\bmidnight|\bnoon|\bmidday),?\s+(?:local|our|my)\s+time\b(?!\s*,?\s*or\b)/i,
    () => ""
  );
}

/** A zone said away from the clock is read with every clock that has none. */
function spreadZones(source: Rewritten): {
  readonly rewritten: Rewritten;
  readonly moved?: { readonly from: number; readonly to: number };
} {
  const text = source.text;
  const floating = [...text.matchAll(regExp(ZONE_TOKEN, "gi"))].filter(
    (zone) =>
      !CLOCK_BEFORE_RE.test(text.slice(0, zone.index)) &&
      !zoneRemark(text, zone.index)
  );
  const names = new Set(
    floating.map((zone) => zone[0].replace(/\s+/g, "").toLowerCase())
  );
  if (names.size !== 1 || text.search(BARE_CLOCK_RE) < 0)
    return { rewritten: source };
  const zone = floating[0][0].trim();
  const from = source.starts[floating[0].index] ?? 0;
  const last = floating[floating.length - 1];
  const to = source.ends[last.index + last[0].length - 1] ?? from;
  const freed = rewrite(
    source,
    regExp(
      `(?:,?\\s*\\b(?:both|all|each|every|everything|times?|that['’]?s|it['’]?s|is|are|in|at|as)\\b)*,?\\s*(?<zone>${ZONE_TOKEN})(?:\\s+(?:both|all|each))?`,
      "i"
    ),
    (match) => {
      const at = match.index + match[0].lastIndexOf(match.groups?.zone ?? "");
      return CLOCK_BEFORE_RE.test(text.slice(0, at)) || zoneRemark(text, at)
        ? undefined
        : "";
    }
  );
  return {
    rewritten: rewrite(freed, BARE_CLOCK_RE, (match) => `${match[0]} ${zone}`),
    moved: { from, to }
  };
}

const dayWords = (civil: Civil): string =>
  `${civil.day} ${monthTitle(civil.month)} ${civil.year}`;

/** Days reached from other days are written as dates so every rule reads them. */
function resolveDayPhrases(
  source: Rewritten,
  ctx: Context,
  fromNow: [number, number][] = []
): Rewritten {
  let result = source;
  for (let round = 0; round < 3; round++) {
    const next = rewrite(result, RELATIVE_DAY_PHRASE, (match) => {
      const before = result.text.slice(0, match.index);
      if (
        /\b(?:days?|weeks?|fortnights?|months?|quarters?|years?|decades?)\s*(?:,|,?\s*(?:and|plus))?\s*$/i.test(
          before
        )
      )
        return undefined;
      if (
        /^\s*(?:\d|[a-z]+\s+(?:days?|weeks?)\b)/i.test(match[0]) &&
        !/^\s*(?:the\s+day|exactly|this|an?\s)/i.test(match[0]) &&
        /\b(?:the|for|during|over|within|in)\s+(?:(?:last|first|full|whole|complete|past)\s+)?$/i.test(
          before
        )
      )
        return undefined;
      const day = offsetDay(
        match[0].trim().replace(/\s+/g, " ").replace(/^the /i, ""),
        ctx
      );
      if (!day || !isDay(day)) return undefined;
      if (day.relative)
        fromNow.push([
          result.starts[match.index] ?? 0,
          result.ends[match.index + match[0].length - 1] ?? 0
        ]);
      return dayWords(day.civil);
    });
    if (next === result) break;
    result = next;
  }
  return result;
}

/** Days named through a week, month, quarter or year. */
function composedDay(
  text: string,
  ctx: Context
): DayRead | Reading | undefined {
  const today = ctx.today;
  const offset = offsetDay(text, ctx);
  if (offset) return offset;
  const inYear = regExp(
    `^(.+?),? (?:of |in )?(?:(last|this|next) year|(${COUNT_WORD}) years? ago|the year before last|((?:that|the) same year|that year)|(the following year|the next year|the year after))$`,
    "i"
  ).exec(text);
  if (
    inYear &&
    regExp(
      `^(?:${DMY}|${MDY}|(?:the )?(?:(?:first|1st|last|final) day of|end of) ${MONTH})$`,
      "i"
    ).test(inYear[1])
  ) {
    if ((inYear[4] || inYear[5]) && !ctx.after) return ask("event-relative");
    const lastDay = regExp(
      `^(?:the )?(?:(?:last|final) day of|end of) (${MONTH})$`,
      "i"
    ).exec(inYear[1]);
    const inner = lastDay
      ? dayOf({ year: today.year, month: monthIndex(lastDay[1]), day: 1 }, "")
      : readDay(inYear[1], ctx);
    if (!isDay(inner)) return inner;
    const year =
      ctx.after && inYear[5]
        ? ctx.after.year + 1
        : ctx.after && inYear[4]
          ? ctx.after.year
          : inYear[2]
            ? today.year + (WEEK_OFFSETS[inYear[2].toLowerCase()] ?? 0)
            : today.year - (inYear[3] ? numberOf(inYear[3]) : 2);
    const civil = lastDay
      ? { ...inner.civil, year, day: lastOfMonth(year, inner.civil.month) }
      : { ...inner.civil, year };
    return validDay(civil)
      ? dayOf(civil, `${dayText(civil)}`)
      : ask("invalid-date");
  }
  const sameWeek = regExp(
    `^(${WD}),? (?:of |in )?(?:(?:that|the) same|that) week$`,
    "i"
  ).exec(text);
  if (sameWeek)
    return ctx.after
      ? dayOf(
          shiftDays(
            weekStartOf(ctx.after),
            weekdayOffset(weekdayIndex(sameWeek[1]))
          ),
          "that day of the week named before"
        )
      : ask("event-relative");
  const weekdayOnly = regExp(
    `^(?:(last|this|next|coming|previous) )?(${WD})$`,
    "i"
  ).exec(text);
  if (weekdayOnly && !weekdayOnly[1] && ctx.after)
    return {
      civil: shiftDays(
        ctx.after,
        (weekdayIndex(weekdayOnly[2]) - weekdayOf(ctx.after) + 7) % 7
      ),
      relative: true,
      rule: "the first such day after the start"
    };
  if (weekdayOnly)
    return asDay(
      weekdayDay(
        weekdayOnly[1]?.toLowerCase() === "previous" ? "last" : weekdayOnly[1],
        weekdayOnly[2],
        text,
        ctx
      ),
      ctx
    );
  const beforeLast = regExp(`^(${WD}) before last$`, "i").exec(text);
  if (beforeLast) {
    const recent = asDay(weekdayDay("last", beforeLast[1], text, ctx), ctx);
    return isDay(recent)
      ? dayOf(shiftDays(recent.civil, -7), "the one before the most recent")
      : recent;
  }
  const inWeek = regExp(
    `^(?:(${WD}) (?:of )?(?:the )?(?:(last|this|next|previous) week|week before last|(${COUNT_WORD}) weeks? ago)|(?:(last|this|next|previous) week|(${COUNT_WORD}) weeks? ago),? (?:on )?(?:the )?(${WD}))$`,
    "i"
  ).exec(text);
  if (inWeek) {
    const wanted = weekdayIndex(inWeek[1] ?? inWeek[6]);
    const which = (inWeek[2] ?? inWeek[4])?.toLowerCase();
    const count = inWeek[3] ?? inWeek[5];
    const weekStart =
      which !== undefined
        ? shiftDays(weekStartOf(today), 7 * WEEK_OFFSETS[which])
        : count !== undefined
          ? weekStartOf(shiftDays(today, -7 * numberOf(count)))
          : shiftDays(weekStartOf(today), -14);
    return dayOf(
      shiftDays(weekStart, weekdayOffset(wanted)),
      `that day of the ${weekSpanText()} week named`
    );
  }
  const monthDay = regExp(
    `^(?:(\\d{1,2})(?:st|nd|rd|th) (?:of )?(?:the )?(?:(last|this|next|previous|current) )?month|(last|this|next) month,? on the (\\d{1,2})(?:st|nd|rd|th))$`,
    "i"
  ).exec(text);
  if (monthDay) {
    const which = (monthDay[2] ?? monthDay[3] ?? "this").toLowerCase();
    const offset = which === "next" ? 1 : /last|previous/.test(which) ? -1 : 0;
    const anchor = shiftMonths({ ...today, day: 1 }, offset);
    return dayOf(
      { ...anchor, day: Number(monthDay[1] ?? monthDay[4]) },
      `that day of ${which === "current" ? "this" : which} month`
    );
  }
  const nthYear = regExp(
    `^(${NTH}) (${WD}) (?:of|in) (?:(?:the )?(last|previous|this|next) year|(\\d{4}))$`,
    "i"
  ).exec(text);
  if (nthYear) {
    const index = NTH_INDEX[nthYear[1].toLowerCase()];
    const wanted = weekdayIndex(nthYear[2]);
    const which = nthYear[3]?.toLowerCase();
    const year = nthYear[4]
      ? Number(nthYear[4])
      : today.year +
        (which === "previous" ? -1 : (WEEK_OFFSETS[which ?? "this"] ?? 0));
    const days: Civil[] = [];
    for (
      let civil = { year, month: 1, day: 1 };
      civil.year === year;
      civil = shiftDays(civil, 1)
    )
      if (weekdayOf(civil) === wanted) days.push(civil);
    const civil = index < 0 ? days[days.length - 1] : days[index - 1];
    if (!civil) return ask("invalid-date");
    const day = dayOf(
      civil,
      `the ${nthYear[1].toLowerCase()} ${WEEKDAYS[wanted]} of ${year}`
    );
    return nthYear[4] ? writtenDay(day) : day;
  }
  const nth = regExp(
    `^(${NTH}) (${WD}) (?:of|in) (?:(${MONTH})(?:,? (\\d{4}))?(?: (?:of )?(last|this|next) year| (${COUNT_WORD}) years? ago| (the year before last))?|(last|this|next) month|(the month before last))$`,
    "i"
  ).exec(text);
  if (nth) {
    const index = NTH_INDEX[nth[1].toLowerCase()];
    const wanted = weekdayIndex(nth[2]);
    let year: number;
    let month: number;
    if (nth[3]) {
      month = monthIndex(nth[3]);
      year = nth[4]
        ? Number(nth[4])
        : nth[5]
          ? today.year + (WEEK_OFFSETS[nth[5].toLowerCase()] ?? 0)
          : nth[6]
            ? today.year - numberOf(nth[6])
            : nth[7]
              ? today.year - 2
              : monthYear(month, today);
    } else if (nth[9]) {
      ({ year, month } = shiftMonths({ ...today, day: 1 }, -2));
    } else {
      const anchor = shiftMonths(
        { ...today, day: 1 },
        WEEK_OFFSETS[nth[8].toLowerCase()]
      );
      ({ year, month } = anchor);
    }
    const days = Array.from(
      { length: lastOfMonth(year, month) },
      (_day, at) => ({ year, month, day: at + 1 })
    ).filter((civil) => weekdayOf(civil) === wanted);
    const civil = index < 0 ? days[days.length - 1] : days[index - 1];
    if (!civil) return ask("invalid-date");
    const day = dayOf(
      civil,
      `the ${nth[1].toLowerCase()} ${WEEKDAYS[wanted]} of ${monthTitle(month)} ${year}`
    );
    return !nth[3] || nth[5] || nth[6] || nth[7]
      ? day
      : writtenDay(day, nth[4] ? undefined : year);
  }
  const yearEdge = regExp(
    `^(first|1st|last|final|second[ -]to[ -]last) day of (?:(\\d{4})|(?:the )?(last|this|next|previous|current) (year|week|quarter)|the (year|week|quarter))(?:,? (${WD}))?$`,
    "i"
  ).exec(text);
  if (yearEdge) {
    const edge = yearEdge[1].toLowerCase();
    const unit = (yearEdge[4] ?? yearEdge[5] ?? "year").toLowerCase();
    const offset = yearEdge[3]
      ? (WEEK_OFFSETS[yearEdge[3].toLowerCase()] ?? 0)
      : 0;
    const [first, last] = unitDays(
      unit as "week" | "quarter" | "year",
      yearEdge[2] ? Number(yearEdge[2]) : undefined,
      offset,
      today
    );
    const civil = /^(?:first|1st)$/.test(edge)
      ? first
      : /second/.test(edge)
        ? shiftDays(last, -1)
        : last;
    if (yearEdge[6] && weekdayIndex(yearEdge[6]) !== weekdayOf(civil))
      return ask("weekday-mismatch", [weekdayText(civil)]);
    const day = dayOf(civil, `the ${edge} day of that ${unit}`);
    return yearEdge[2] ? writtenDay(day) : day;
  }
  const unitEdge = regExp(
    `^(start|beginning|end) of (?:(?:the )?(?:(last|this|next|previous|current) )?(week|month|quarter|year)|(.+))$`,
    "i"
  ).exec(text);
  if (unitEdge) {
    const start = !/^end$/i.test(unitEdge[1]);
    if (unitEdge[4]) return readDay(unitEdge[4], ctx);
    const which = unitEdge[2]?.toLowerCase() ?? "this";
    const [first, last] = unitDays(
      unitEdge[3].toLowerCase() as "week" | "month" | "quarter" | "year",
      undefined,
      which === "current" ? 0 : (WEEK_OFFSETS[which] ?? 0),
      today
    );
    const unit = unitEdge[3].toLowerCase();
    const day = dayOf(
      start ? first : last,
      `the ${start ? "first" : "last"} day of ${which} ${unit}`
    );
    return isDay(day) && unit !== "week"
      ? { ...day, edge: unit === "year" ? "year" : "month" }
      : day;
  }
  return undefined;
}

function unitDays(
  unit: "week" | "month" | "quarter" | "year",
  year: number | undefined,
  offset: number,
  today: Civil
): [Civil, Civil] {
  if (unit === "week") {
    const monday = shiftDays(weekStartOf(today), 7 * offset);
    return [monday, shiftDays(monday, 6)];
  }
  if (unit === "month") {
    const first = shiftMonths({ ...today, day: 1 }, offset);
    return [first, { ...first, day: lastOfMonth(first.year, first.month) }];
  }
  if (unit === "quarter") {
    const index = today.year * 4 + Math.ceil(today.month / 3) - 1 + offset;
    const firstYear = Math.floor(index / 4);
    const month = (index % 4) * 3 + 1;
    return [
      { year: firstYear, month, day: 1 },
      {
        year: firstYear,
        month: month + 2,
        day: lastOfMonth(firstYear, month + 2)
      }
    ];
  }
  const target = year ?? today.year + offset;
  return [
    { year: target, month: 1, day: 1 },
    { year: target, month: 12, day: 31 }
  ];
}

/** One day expression of the DAY pattern, read without any third-party parser. */
function readDay(raw: string, ctx: Context): DayRead | Reading {
  const text = raw
    .trim()
    .replace(/(\d)-(?=[a-z])|([a-z])-(?=\d)/gi, "$1$2 ")
    .replace(regExp(`^(${WD})[.,]\\s*`, "i"), "$1 ")
    .replace(/([a-z])\.(?=\s*\d)/gi, "$1 ")
    .replace(/,(?=\d)/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/^the /i, "");
  const today = ctx.today;
  if (/^today$/i.test(text)) return { civil: today, relative: true };
  if (/^yesterday$/i.test(text))
    return { civil: shiftDays(today, -1), relative: true };
  if (/^(?:the )?day before yesterday$/i.test(text))
    return { civil: shiftDays(today, -2), relative: true };
  if (/^tomorrow$/i.test(text))
    return { civil: shiftDays(today, 1), relative: true };
  if (/^(?:the )?day after tomorrow$/i.test(text))
    return { civil: shiftDays(today, 2), relative: true };
  const composed = composedDay(text, ctx);
  if (composed) return composed;
  const edge = regExp(
    `^(first|1st|last|final) day of (?:the month of )?(?:(${MONTH})(?:,? (\\d{4}))?|(this|last|next|previous|the previous|the current|the) month)$`,
    "i"
  ).exec(text);
  if (edge) return monthEdge(edge, ctx);
  const alone = /^(\d{1,2})(?:st|nd|rd|th)$/i.exec(text);
  if (alone)
    return (
      (ctx.after && monthDayFrom(Number(alone[1]), ctx.after, ctx.today)) ||
      monthDayAlone(Number(alone[1]), ctx)
    );
  const short = /^(\d{1,2})\/(\d{1,2})$/.exec(text);
  if (short) {
    const [first, second] = [+short[1], +short[2]];
    const readings = [
      { month: second, day: first },
      { month: first, day: second }
    ]
      .filter((_entry, index) => index === 0 || first !== second)
      .map(({ month, day }) => ({
        month,
        day,
        year: notAfterToday(today, month, day) ? today.year : today.year - 1
      }))
      .filter(validDay);
    if (!readings.length) return ask("invalid-date");
    return readings.length === 1
      ? { civil: readings[0], relative: false, inferred: readings[0].year }
      : ask("numeric-order", readings.map(dayText));
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) {
    const civil = { year: +iso[1], month: +iso[2], day: +iso[3] };
    return validDay(civil) ? { civil, relative: false } : ask("invalid-date");
  }
  const yearFirst = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/.exec(text);
  if (yearFirst) {
    const civil = {
      year: +yearFirst[1],
      month: +yearFirst[2],
      day: +yearFirst[3]
    };
    return validDay(civil) ? { civil, relative: false } : ask("invalid-date");
  }
  const numeric = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(text);
  if (numeric) {
    const [first, second] = [+numeric[1], +numeric[2]];
    const year =
      numeric[3].length === 2 ? 2000 + Number(numeric[3]) : +numeric[3];
    const dayFirst = { year, month: second, day: first };
    const monthFirst = { year, month: first, day: second };
    const dotted = text.includes(".");
    const readings = [dayFirst, monthFirst].filter(
      (civil, index) =>
        validDay(civil) && (index === 0 || (first !== second && !dotted))
    );
    if (!readings.length) return ask("invalid-date");
    return readings.length === 1
      ? { civil: readings[0], relative: false }
      : ask("numeric-order", readings.map(dayText));
  }
  const words = regExp(
    `^(?:(${WD}),? )?(?:the )?(?:(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})|(${MONTH}) (?:the )?(\\d{1,2})(?:st|nd|rd|th)?)(?:,? (\\d{4})|,? ?['’](\\d{2})|,? (\\d{2}))?$`,
    "i"
  ).exec(text);
  if (!words) return ask("unread");
  const month = monthIndex(words[3] ?? words[4]);
  const day = Number(words[2] ?? words[5]);
  const shortYear = words[7] ?? words[8];
  const written = words[6]
    ? Number(words[6])
    : shortYear
      ? 2000 + Number(shortYear)
      : undefined;
  const carried =
    written === undefined && ctx.after
      ? laterYear(ctx.after, today, month, day)
      : undefined;
  let year =
    written ??
    carried ??
    (notAfterToday(today, month, day) ? today.year : today.year - 1);
  while (
    written === undefined &&
    carried === undefined &&
    month === 2 &&
    day === 29 &&
    !validDay({ year, month, day }) &&
    year > today.year - 8
  )
    year -= 1;
  const civil = { year, month, day };
  if (!validDay(civil)) return ask("invalid-date");
  if (words[1] && weekdayIndex(words[1]) !== weekdayOf(civil))
    return ask("weekday-mismatch", [weekdayText(civil)]);
  return {
    civil,
    relative: false,
    ...(written === undefined && carried === undefined
      ? { inferred: year }
      : {})
  };
}

const isDay = (value: DayRead | Reading): value is DayRead => "civil" in value;

interface Clock {
  readonly hour: number;
  readonly minute: number;
  readonly second?: number;
  readonly offset?: number;
  readonly zone?: string;
  readonly midnight?: true;
}

/** An hour of 1 to 12 with no leading zero, am or pm is open: either half of the day. */
const OPEN_HOUR_RE = /^\s*(?:[1-9]|1[0-2])[:.]\d{2}\s*$/;

function readClock(raw: string, sure = false): Clock | undefined {
  const named = /^(.*?)\s*@([A-Za-z_]+(?:\/[A-Za-z_+-]+)+)$/.exec(raw.trim());
  if (named) {
    const local = readClock(named[1], true);
    return local && calendarZones.zoneExists(named[2])
      ? { ...local, zone: named[2] }
      : undefined;
  }
  const zoned =
    /^(.*?)\s*(?:(?:UTC|GMT)(?:\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?)?|(?<=\d)Z|\+(\d{2}):?(\d{2}))$/i.exec(
      raw.trim()
    );
  if (zoned && zoned[1]) {
    const local = readClock(zoned[1], true);
    if (!local) return undefined;
    const offset = zoned[5]
      ? Number(zoned[5]) * 60 + Number(zoned[6])
      : zoned[2]
        ? (zoned[2] === "-" ? -1 : 1) *
          (Number(zoned[3]) * 60 + Number(zoned[4] ?? 0))
        : 0;
    return { ...local, offset };
  }
  const dotted = /^\s*([1-9]|1[0-2])\.\d{2}\s*$/.exec(raw);
  if (dotted || (!sure && OPEN_HOUR_RE.test(raw))) return undefined;
  const text = raw
    .trim()
    .toLowerCase()
    .replace(/^(\d{1,2})\.(\d{2})$/, "$1:$2")
    .replace(/\./g, "");
  if (text === "noon") return { hour: 12, minute: 0 };
  if (text === "midnight") return { hour: 0, minute: 0, midnight: true };
  const match = /^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(am|pm)?$/.exec(text);
  if (!match) return undefined;
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  if (match[4]) {
    if (hour < 1 || hour > 12) return undefined;
    hour = (hour % 12) + (match[4] === "pm" ? 12 : 0);
  } else if (!match[2]) return undefined;
  if (hour > 23 || minute > 59) return undefined;
  return {
    hour,
    minute,
    ...(match[3] ? { second: Number(match[3]) } : {})
  };
}

interface WrittenInstant {
  readonly instant: string;
  readonly seconds: boolean;
  readonly fraction?: number;
  readonly padded?: boolean;
}

/** The written unit of an instant; a fraction of zeros alone is padding. */
const writtenStep = (at: WrittenInstant, fine = false): number =>
  at.fraction !== undefined && (!at.padded || fine)
    ? at.fraction
    : at.seconds
      ? 1000
      : 60_000;

function readInstant(raw: string): WrittenInstant | undefined {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?\s?(Z|[+-]\d{2}:?\d{2}|(?:UTC|GMT))?$/i.exec(
      raw.trim()
    );
  if (!match) return undefined;
  const civil = {
    year: +match[1],
    month: +match[2],
    day: +match[3],
    hour: +match[4],
    minute: +match[5],
    second: match[6] ? +match[6] : 0,
    millisecond: match[7] ? Number(match[7].slice(0, 3).padEnd(3, "0")) : 0
  };
  if (!validDay(civil)) return undefined;
  const fraction = match[7]
    ? {
        fraction: 10 ** (3 - Math.min(3, match[7].length)),
        padded: /^0+$/.test(match[7])
      }
    : {};
  const zone = match[8];
  const offset =
    zone === undefined
      ? undefined
      : /^(?:Z|UTC|GMT)$/i.test(zone)
        ? 0
        : (zone.startsWith("-") ? -1 : 1) *
          (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2)));
  return offset === undefined
    ? { instant: "", seconds: Boolean(match[6]), ...fraction }
    : (() => {
        const result = fixedOffsetInstant(civil, offset);
        return result.status === "resolved"
          ? {
              instant: result.instants[0],
              seconds: Boolean(match[6]),
              ...fraction
            }
          : undefined;
      })();
}

function localInstant(
  civil: Civil,
  clock: Clock,
  zone: string
): string | undefined {
  const wall = {
    ...civil,
    hour: clock.hour,
    minute: clock.minute,
    second: clock.second ?? 0,
    millisecond: 0
  };
  const result =
    clock.offset !== undefined
      ? fixedOffsetInstant(wall, clock.offset)
      : calendarZones.possibleInstants(wall, clock.zone ?? zone);
  return result.status === "resolved" ? result.instants[0] : undefined;
}

const zoneRule = (...clocks: (Clock | undefined)[]): string | undefined => {
  const named = clocks.find((clock) => clock?.zone)?.zone;
  if (named) return `the times are read in the ${named} time zone`;
  const offset = clocks.find((clock) => clock?.offset !== undefined)?.offset;
  if (offset === undefined) return undefined;
  const hours = Math.trunc(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  return offset === 0
    ? "the times are read in UTC"
    : `the times are read at UTC${offset < 0 ? "-" : "+"}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

const clockSeconds = (clock: Clock): number =>
  clock.hour * 3600 + clock.minute * 60 + (clock.second ?? 0);

const zoned = (clock: Clock): boolean =>
  clock.offset !== undefined || clock.zone !== undefined;

function clockPeriod(
  clause: string,
  startDay: Civil,
  from: Clock,
  endDay: Civil | undefined,
  to: Clock,
  ctx: Context,
  relative: boolean,
  rules: readonly (string | undefined)[]
): Reading {
  const crosses = !endDay && clockSeconds(to) <= clockSeconds(from);
  const lastDay = endDay ?? (crosses ? shiftDays(startDay, 1) : startDay);
  const lower = localInstant(startDay, from, ctx.zone);
  const end = localInstant(lastDay, to, ctx.zone);
  if (!lower || !end) return ask("invalid-date");
  if (end <= lower)
    return ask("backwards", [
      `from ${dayText(lastDay)} to ${dayText(startDay)}`
    ]);
  const seconds = to.second !== undefined;
  const upper = seconds ? new Date(Date.parse(end) + 1000).toISOString() : end;
  return period(
    { lower, upper },
    clause,
    seconds ? "second" : "minute",
    relative,
    [
      ...rules,
      seconds ? "the end second is included" : undefined,
      crosses ? "the end time is on the next day" : undefined,
      zoneRule(from, to)
    ]
  );
}

const dayRule = (day: DayRead): string | undefined =>
  day.rule ?? (day.inferred !== undefined ? yearRule(day.inferred) : undefined);

/** The range in view is a single local day, so a time without a day belongs to it. */
function dayInView(ctx: Context): Civil | undefined {
  if (!ctx.inView) return undefined;
  const first = inZone(ctx.inView.start, ctx.zone);
  const last = inZone(ctx.inView.end, ctx.zone);
  if (!first.isValid() || !last.isValid()) return undefined;
  return first.format("YYYY-MM-DD") === last.format("YYYY-MM-DD")
    ? { year: first.year(), month: first.month() + 1, day: first.date() }
    : undefined;
}

interface Rule {
  readonly pattern: RegExp;
  readonly read: (
    match: RegExpExecArray,
    clause: string,
    ctx: Context
  ) => Reading | undefined;
}

const LEAD = "(?:(?:on|for|in|during|over|throughout|within)\\s+)?";

/** "4 and 5 May" joins two days; "4 May and 10 May" names two separate days. */
const separateDays = (clause: string): boolean =>
  /\band\b|[&+]/i.test(clause) && !/^between\b/i.test(clause.trim());

function dayRange(
  first: DayRead | Reading,
  last: DayRead | Reading,
  clause: string,
  ctx: Context
): Reading {
  if (!isDay(first)) return first;
  if (!isDay(last)) return last;
  if (
    separateDays(clause) &&
    stamp(last.civil) - stamp(first.civil) !== 86_400_000
  )
    return ask("several-dates", [dayText(first.civil), dayText(last.civil)]);
  if (stamp(first.civil) > stamp(last.civil))
    return ask("backwards", [
      `from ${dayText(last.civil)} to ${dayText(first.civil)}`
    ]);
  const edges = [first.edge, last.edge];
  return period(
    wholeDays(first.civil, last.civil, ctx.zone),
    clause,
    edges.every((edge) => edge === "year")
      ? "year"
      : edges.every((edge) => edge === "month" || edge === "year")
        ? "month"
        : "day",
    first.relative || last.relative,
    [dayRule(last) ?? dayRule(first)],
    first.inferred !== undefined || last.inferred !== undefined
  );
}

function sharedMonthRange(
  firstDay: number,
  lastDay: number,
  monthRaw: string,
  yearRaw: string | undefined,
  clause: string,
  ctx: Context
): Reading {
  const month = monthIndex(monthRaw);
  const written = yearRaw ? Number(yearRaw) : undefined;
  const year =
    written ??
    (notAfterToday(ctx.today, month, lastDay)
      ? ctx.today.year
      : ctx.today.year - 1);
  const first = { year, month, day: firstDay };
  const last = { year, month, day: lastDay };
  if (!validDay(first) || !validDay(last)) return ask("invalid-date");
  if (separateDays(clause) && lastDay - firstDay !== 1)
    return ask("several-dates", [dayText(first), dayText(last)]);
  if (firstDay > lastDay)
    return ask("backwards", [`from ${dayText(last)} to ${dayText(first)}`]);
  return period(
    wholeDays(first, last, ctx.zone),
    clause,
    "day",
    false,
    [written === undefined ? yearRule(year) : undefined],
    written === undefined
  );
}

const FOLLOWING_YEAR_RE =
  /\b(?:the\s+(?:following|next)\s+year|the\s+year\s+after)\b/i;

function twoDays(
  firstRaw: string,
  lastRaw: string,
  ctx: Context
): [DayRead | Reading, DayRead | Reading] {
  let first = readDay(firstRaw, ctx);
  if (
    isDay(first) &&
    BARE_WEEKDAY_RE.test(lastRaw) &&
    !BARE_WEEKDAY_RE.test(firstRaw)
  )
    return [first, readDay(lastRaw, { ...ctx, after: first.civil })];
  const last = readDay(
    lastRaw,
    isDay(first) &&
      ((first.inferred === undefined && !first.rule && !first.relative) ||
        FOLLOWING_YEAR_RE.test(lastRaw))
      ? { ...ctx, after: first.civil }
      : ctx
  );
  if (
    isDay(first) &&
    isDay(last) &&
    last.rule &&
    !first.rule &&
    !first.relative &&
    /^\s*(?:the\s+)?\d{1,2}(?:st|nd|rd|th)\s*$/i.test(lastRaw)
  ) {
    const civil = { ...first.civil, day: last.civil.day };
    return [
      first,
      validDay(civil)
        ? {
            civil,
            relative: false,
            ...(first.inferred ? { inferred: first.inferred } : {})
          }
        : ask("invalid-date")
    ];
  }
  if (
    isDay(first) &&
    isDay(last) &&
    first.inferred !== undefined &&
    !first.rule
  ) {
    const own = first.civil.month * 100 + first.civil.day;
    const end = last.civil.month * 100 + last.civil.day;
    // Within one month an earlier end is a range written backwards, not a year.
    const year =
      own <= end || first.civil.month === last.civil.month
        ? last.civil.year
        : last.civil.year - 1;
    const civil = { ...first.civil, year };
    first = validDay(civil)
      ? {
          civil,
          relative: false,
          ...(last.inferred !== undefined ? { inferred: year } : {})
        }
      : ask("invalid-date");
  } else if (
    isDay(first) &&
    isDay(last) &&
    first.rule &&
    /^\s*(?:the\s+)?\d{1,2}(?:st|nd|rd|th)\s*$/i.test(firstRaw)
  )
    first = monthDayAlone(first.civil.day, { ...ctx, today: last.civil });
  return [first, last];
}

function weekdayDay(
  modifier: string | undefined,
  raw: string,
  clause: string,
  ctx: Context
): Reading {
  const wanted = weekdayIndex(raw);
  const current = weekdayOf(ctx.today);
  const which = modifier?.toLowerCase();
  if (which === "coming") {
    const day = shiftDays(ctx.today, (wanted - current + 7) % 7 || 7);
    return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
      `the first ${titled(WEEKDAYS[wanted])} after today`
    ]);
  }
  if (which === "next") {
    const ahead = (wanted - current + 7) % 7 || 7;
    const first = shiftDays(ctx.today, ahead);
    return ask("next-weekday", [
      weekdayText(first),
      weekdayText(shiftDays(first, 7))
    ]);
  }
  if (which === "this") {
    const monday = shiftDays(
      ctx.today,
      -((current - weekStartIndex() + 7) % 7)
    );
    const day = shiftDays(monday, (wanted - weekStartIndex() + 7) % 7);
    return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
      `the day of the current week, weeks start on ${weekStartName()}`
    ]);
  }
  const coming = !which && conventions().weekdayAlone === "coming";
  if (!which && wanted === current)
    return ask("weekday-today", [
      weekdayText(ctx.today),
      weekdayText(shiftDays(ctx.today, coming ? 7 : -7))
    ]);
  if (coming) {
    const day = shiftDays(ctx.today, (wanted - current + 7) % 7);
    return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
      `the coming ${titled(WEEKDAYS[wanted])} after today`
    ]);
  }
  const back = (current - wanted + 7) % 7 || 7;
  const day = shiftDays(ctx.today, -back);
  return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
    `the most recent ${WEEKDAYS[wanted][0].toUpperCase()}${WEEKDAYS[wanted].slice(1)} before today`
  ]);
}

function dayOrWeekday(raw: string, ctx: Context): DayRead | Reading {
  const weekday = regExp(`^(?:(last)\\s+)?(${WD})$`, "i").exec(raw.trim());
  if (!weekday) return readDay(raw, ctx);
  const reading = weekdayDay(weekday[1], weekday[2], raw, ctx);
  if (reading.kind !== "range") return reading;
  const first = inZone(reading.value.lower, ctx.zone);
  return {
    civil: { year: first.year(), month: first.month() + 1, day: first.date() },
    relative: true,
    ...(reading.value.rule ? { rule: reading.value.rule } : {})
  };
}

function rolling(
  count: number,
  unit: string,
  clause: string,
  ctx: Context,
  lengthOnly = false
): Reading {
  const said = unit.toLowerCase().replace(/(?:ves|s)$/, "");
  const perUnit = /^(?:quarter|trimester)$/.test(said)
    ? 3
    : /^(?:semester|hal|half[\s-]year)$/.test(said)
      ? 6
      : 1;
  const base = perUnit > 1 ? "month" : said;
  if (count < 1 || count > 3660) return ask("invalid-date");
  const months = (base === "year" ? 12 : perUnit) * count;
  const withToday = conventions().rollingIncludesToday;
  const last = withToday ? ctx.today : shiftDays(ctx.today, -1);
  const endText = withToday ? "today" : "yesterday";
  const first =
    base === "day"
      ? shiftDays(last, 1 - count)
      : base === "week"
        ? shiftDays(last, 1 - count * 7)
        : shiftMonths(ctx.today, -months);
  const length = count === 1 ? said : `${count} ${unit.toLowerCase()}`;
  return period(wholeDays(first, last, ctx.zone), clause, "day", true, [
    lengthOnly ? `read as the last ${length} up to ${endText}` : undefined,
    base === "day" || base === "week"
      ? `the ${base === "day" ? count : count * 7} days ${withToday ? "up to and including today" : "before today"}`
      : perUnit > 1
        ? `${count} ${unit.toLowerCase()} counted as ${months} months, from the same day back to the end of ${endText}`
        : `from the same day ${count} ${base}${count === 1 ? "" : "s"} back to the end of ${endText}`
  ]);
}

function sinceDay(
  day: DayRead | Reading,
  clause: string,
  ctx: Context
): Reading {
  if (!isDay(day)) return day;
  if (stamp(day.civil) > stamp(ctx.today))
    return ask("backwards", [`from today to ${dayText(day.civil)}`]);
  return period(
    wholeDays(day.civil, ctx.today, ctx.zone),
    clause,
    "day",
    true,
    [dayRule(day), "up to the end of today"],
    day.inferred !== undefined
  );
}

type FromRole = "records" | "ongoing" | "ask";

/** One record has one time: "from" a clock time after it is that minute. */
const ONE_RECORD_RE = regExp(
  `\\b(?:the|that|this|my|his|her|their|our|your|a|an|one)\\s+(?:[\\p{L}-]+\\s+){0,2}(?:message|msg|text|sms|call|e-?mail|voicemail|chat|conversation|convo|meeting|appointment|appt|booking|reservation|order|payment|transfer|transaction|invoice|receipt|bill|ticket|request|alert|alarm|notification|error|crash|incident|outage|entry|note|photo|picture|video|recording|screenshot|file|document|report|upload|download|login|session|post|comment|reply|delivery|parcel|package|shipment|deposit|withdrawal|purchase|refund|charge|ping|backup|restart|reboot|update|visit|scan)\\s+$`,
  "iu"
);

const STATE_BEFORE_RE =
  /\b(?:(?:he|she|they|it|we|i|you|who)\s+(?:had|has|kept|keeps|owned|owns|carried|carries)|(?:was|were|is|are|been|be)\s+\p{L}+ing)\b/iu;
const NAMED_STATE_BEFORE_RE =
  /\b\p{Lu}\p{Ll}+\s+(?:had|has|kept|keeps|owned|owns|carried|carries)\b/u;

/** "From" a period: the records of it, a start that goes on, or unclear. */
function fromRole(before: string, after: string): FromRole {
  if (/^\s*(?:onwards?|forward)\b/i.test(after)) return "ongoing";
  const clause = before.split(/[.;?!]/).pop() ?? "";
  if (
    /\b(?:starting|beginning|effective|counting)\s*$/i.test(clause) ||
    STATE_BEFORE_RE.test(clause) ||
    NAMED_STATE_BEFORE_RE.test(clause)
  )
    return "ongoing";
  return /[\p{L}\p{N}'’)]\s*$/u.test(clause) &&
    !/\b(?:and|or|but|then|so|also)\s*$/i.test(clause)
    ? "records"
    : "ask";
}

/** A period that "from" stands before, read by the role "from" has there. */
function fromPeriod(
  reading: Reading,
  role: FromRole,
  clause: string,
  ctx: Context
): Reading {
  if (reading.kind !== "range" || role === "records") return reading;
  const value = reading.value;
  const start = inZone(value.lower, ctx.zone);
  const first = {
    year: start.year(),
    month: start.month() + 1,
    day: start.date()
  };
  const clocked = value.precision === "minute" || value.precision === "second";
  if (role === "ask")
    return ask("rolling-or-calendar", [
      rangeFromPeriod(value, ctx.zone, ctx.clock).label,
      clocked
        ? `from ${start.format("D MMM YYYY HH:mm")} until now`
        : `from ${dayText(first)} until today`
    ]);
  return clocked
    ? between(value.lower, ctx.clock.toISOString(), clause, "minute", [
        value.rule,
        "to when this was asked"
      ])
    : sinceDay(
        {
          civil: first,
          relative: value.relative,
          ...(value.rule ? { rule: value.rule } : {})
        },
        clause,
        ctx
      );
}

const roleAt = (match: RegExpExecArray, ctx: Context): FromRole => {
  const question = ctx.question ?? "";
  return fromRole(
    question.slice(0, match.index),
    question.slice(match.index + match[0].length)
  );
};

function untilDay(
  word: string,
  day: DayRead | Reading,
  clause: string,
  ctx: Context
): Reading {
  if (!isDay(day)) return day;
  const before = /^(?:before|prior\s+to)$/i.test(word);
  const last = before ? shiftDays(day.civil, -1) : day.civil;
  const bounds = wholeDays(last, last, ctx.zone);
  const start = ctx.inView?.start;
  if (!bounds || !start || !(Date.parse(start) < Date.parse(bounds.upper)))
    return ask("from-when");
  return period(
    { lower: new Date(start).toISOString(), upper: bounds.upper },
    clause,
    "day",
    day.relative,
    [dayRule(day), "from the start of the range in view"],
    day.inferred !== undefined
  );
}

function clockWithoutDay(
  from: Clock | undefined,
  to: Clock | undefined,
  clause: string,
  ctx: Context
): Reading {
  if (!from || (to === undefined && clause.includes(" to "))) {
    const dotted =
      to === undefined ? /\b([1-9]|1[0-2])[.:](\d{2})\b/.exec(clause) : null;
    if (!dotted) return ask("bare-hour");
    const [hour, minute] = [Number(dotted[1]), Number(dotted[2])];
    return ask(
      "bare-hour",
      [hour % 12, (hour % 12) + 12].map(
        (value) =>
          `${hoursText(value, minute)} on ${dayText(dayInView(ctx) ?? ctx.today)}`
      )
    );
  }
  const day = dayInView(ctx);
  if (!day) return ask("clock-day");
  const end =
    to ??
    (() => {
      const next = clockSeconds(from) + (from.second !== undefined ? 1 : 60);
      return {
        hour: Math.floor(next / 3600) % 24,
        minute: Math.floor((next % 3600) / 60),
        ...(from.second !== undefined ? { second: next % 60 } : {})
      };
    })();
  return clockPeriod(clause, day, from, undefined, end, ctx, false, [
    "the day of the range in view"
  ]);
}

function pointOnDay(
  day: DayRead | Reading,
  clock: Clock | undefined,
  clause: string,
  ctx: Context
): Reading {
  if (!isDay(day)) return day;
  if (!clock) {
    const dotted = /\b([1-9]|1[0-2])[.:](\d{2})\b/.exec(clause);
    if (!dotted) return ask("bare-hour");
    const [hour, minute] = [Number(dotted[1]), Number(dotted[2])];
    return ask(
      "bare-hour",
      [hour % 12, (hour % 12) + 12].map(
        (value) => `${hoursText(value, minute)} on ${dayText(day.civil)}`
      )
    );
  }
  if (clock.midnight)
    return ask("part-of-period", [
      `the start of ${dayText(day.civil)}`,
      `the end of ${dayText(day.civil)}`
    ]);
  const lower = localInstant(day.civil, clock, ctx.zone);
  if (!lower) return ask("invalid-date");
  const upper = new Date(
    Date.parse(lower) + (clock.second !== undefined ? 1000 : 60_000)
  ).toISOString();
  return period(
    { lower, upper },
    clause,
    clock.second !== undefined ? "second" : "minute",
    day.relative,
    [dayRule(day), zoneRule(clock)],
    day.inferred !== undefined
  );
}

const g = (source: string): RegExp => regExp(source, "gi");

/** "9-11am": a bare start hour on the same day takes the end's am or pm. */
function clockPair(
  fromRaw: string,
  toRaw: string,
  sameDay = true
): [Clock | undefined, Clock | undefined] {
  const sure = [fromRaw, toRaw].some((raw) =>
    /^\s*(?:0\d|1[3-9]|2[0-3])[:h]\d{2}|UTC|GMT|Z\s*$|[+]\d{2}|@|noon|midnight/i.test(
      raw
    )
  );
  const to = readClock(toRaw, sure);
  const bare = /^(?!0\d)(\d{1,2})(?::(\d{2}))?$/.exec(fromRaw.trim());
  const meridiem = /([ap])\.?m/i.exec(toRaw);
  const shared = (from: Clock | undefined): Clock | undefined =>
    from && to?.offset !== undefined && from.offset === undefined
      ? { ...from, offset: to.offset }
      : from && to?.zone && !from.zone && from.offset === undefined
        ? { ...from, zone: to.zone }
        : from;
  if (!sameDay || !bare || !to || !meridiem)
    return [shared(readClock(fromRaw, sure)), to];
  const hour = Number(bare[1]);
  const minute = Number(bare[2] ?? 0);
  if (hour < 1 || hour > 12 || minute > 59) return [undefined, to];
  const same = (hour % 12) + (meridiem[1].toLowerCase() === "p" ? 12 : 0);
  const from = same * 60 + minute < to.hour * 60 + to.minute ? same : hour % 12;
  return [shared({ hour: from, minute }), to];
}

const hoursText = (hour: number, minute = 0): string =>
  `${String(hour % 24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

function bareHourChoices(hours: readonly number[], suffix = ""): string[] {
  if (hours.some((hour) => hour < 1 || hour > 12)) return [];
  const morning = hours.map((hour) => hour % 12);
  for (let at = 1; at < morning.length; at++)
    if (morning[at] <= morning[at - 1]) morning[at] += 12;
  return [
    morning.map((hour) => hoursText(hour)).join(" to ") + suffix,
    morning.map((hour) => hoursText(hour + 12)).join(" to ") + suffix
  ];
}

/** The most recent Saturday and Sunday that are both over. */
function pastWeekend(today: Civil): [Civil, Civil] {
  const weekday = weekdayOf(today);
  const sunday = shiftDays(today, -(weekday === 0 ? 7 : weekday));
  return [shiftDays(sunday, -1), sunday];
}

function comingWeekend(today: Civil): [Civil, Civil] {
  const weekday = weekdayOf(today);
  const saturday =
    weekday === 0 ? shiftDays(today, -1) : shiftDays(today, 6 - weekday);
  return [saturday, shiftDays(saturday, 1)];
}

const weekendText = ([saturday, sunday]: [Civil, Civil]): string =>
  `${weekdayText(saturday)} to ${weekdayText(sunday)}`;

function monthsPeriod(
  first: { year: number; month: number },
  last: { year: number; month: number },
  clause: string,
  ctx: Context,
  precision: Precision,
  rules: readonly (string | undefined)[] = [],
  inferred = false
): Reading {
  if (first.year * 12 + first.month > last.year * 12 + last.month)
    return ask("backwards", [
      `from ${MONTHS[last.month - 1]} ${last.year} to ${MONTHS[first.month - 1]} ${first.year}`
    ]);
  return period(
    wholeDays(
      { year: first.year, month: first.month, day: 1 },
      {
        year: last.year,
        month: last.month,
        day: lastOfMonth(last.year, last.month)
      },
      ctx.zone
    ),
    clause,
    precision,
    false,
    rules,
    inferred
  );
}

/** A month named without a year is the most recent one, the current month included. */
const monthYear = (month: number, today: Civil): number =>
  month <= today.month ? today.year : today.year - 1;

/** A later end with no year is the first such date from the start on, if past. */
const laterYear = (
  start: Civil,
  today: Civil,
  month: number,
  day = 1
): number | undefined => {
  const year = month >= start.month ? start.year : start.year + 1;
  return stamp({ year, month, day }) <= stamp(today) ? year : undefined;
};

function quarterReading(
  quarter: number,
  year: number,
  clause: string,
  ctx: Context,
  relative: boolean,
  rule?: string
): Reading {
  if (quarter < 1 || quarter > 4) return ask("invalid-date");
  const first = quarter * 3 - 2;
  const bounds = wholeDays(
    { year, month: first, day: 1 },
    { year, month: first + 2, day: lastOfMonth(year, first + 2) },
    ctx.zone
  );
  return period(bounds, clause, "month", relative, [
    `quarter ${quarter} of ${year}, its three calendar months`,
    rule
  ]);
}

const QUARTER_WORDS: Readonly<Record<string, number>> = {
  first: 1,
  "1st": 1,
  second: 2,
  "2nd": 2,
  third: 3,
  "3rd": 3,
  fourth: 4,
  "4th": 4,
  last: 4,
  final: 4
};

const AGO_UNIT = "(?:days?|weeks?|months?|quarters?|years?|decades?)";
const ANY_UNIT = `(?:${AGO_UNIT}|hours?|hrs?|minutes?|mins?)`;
const AMOUNT = `(?:\\d{1,4}|${NUMBER_WORD}|half)`;
const DATE_WORDS = `(?:\\d{1,4}|${MONTH}|${WD}|today|yesterday|tomorrow|${ANY_UNIT})`;
const LEFT_PART_RE = regExp(
  `(?:${AMOUNT}\\s+${ANY_UNIT}(?:\\s*,?\\s*(?:and|or|plus))?|${DATE_WORDS}\\s*,?\\s*(?:and|or|plus)|\\b(?:half|first|second|third|fourth|fifth|every|each)|(?<!\\btop\\s)(?<![\\w.:,/-])\\d{1,4}|\\b${MONTH}|\\b${WD})\\s*$`,
  "i"
);
const RIGHT_PART_RE = regExp(
  `^\\s*(?:,?\\s*(?:and|or|plus)\\s+(?:${AMOUNT}\\s+${ANY_UNIT}|a\\s+half|\\d|${MONTH}|${WD}|today|yesterday|tomorrow)|${ANY_UNIT}\\b|(?:ago|before|after|later|earlier|hence|from\\s+now)\\b|(?:of|in)\\s+(?:${MONTH}|\\d{4})(?!\\w)|${AMOUNT}\\s+${ANY_UNIT}\\b|${MONTH}(?=\\s*(?:\\d|$|[.,?!]))|${WD}\\b|(?:at\\s+)?\\d{1,2}[:.]\\d{2}|\\d{4}(?!\\w))`,
  "i"
);

/** The words next to a match that still look like part of its date. */
function leftOver(
  rest: string,
  start: number,
  end: number
): { from: number; to: number } | undefined {
  const lookBack = Math.max(0, start - 48);
  const left = LEFT_PART_RE.exec(rest.slice(lookBack, start));
  const right = RIGHT_PART_RE.exec(rest.slice(end, end + 48));
  if (!left && !right) return undefined;
  return {
    from: left ? lookBack + left.index : start,
    to: right ? end + right[0].length : end
  };
}
const AGO_LENGTH = `(?:${COUNT.replace("(", "(?:")}|half\\s+an?)\\s+(?:${AGO_UNIT}|hours?|minutes?|seconds?)`;
const AGO = `(${AGO_LENGTH}(?:\\s*,?\\s*(?:and\\s+)?(?:${AGO_LENGTH}|a\\s+half))*)\\s+ago\\b`;

interface AgoPart {
  readonly count: number;
  readonly unit:
    | "day"
    | "week"
    | "month"
    | "quarter"
    | "year"
    | "decade"
    | "hour"
    | "minute"
    | "second";
  readonly half: boolean;
}

function agoParts(text: string): AgoPart[] | undefined {
  const parts: AgoPart[] = [];
  const pattern = regExp(
    `(half\\s+an?|\\d{1,4}|${NUMBER_WORD})\\s+(day|week|month|quarter|year|decade|hour|minute|second)s?\\b|\\band\\s+a\\s+half\\b`,
    "gi"
  );
  for (const match of text.matchAll(pattern)) {
    if (!match[1]) {
      const last = parts.pop();
      if (!last) return undefined;
      parts.push({ ...last, half: true });
      continue;
    }
    const half = /^half/i.test(match[1]);
    const count = half ? 0 : numberOf(match[1]);
    if (!half && !(count >= 1)) return undefined;
    parts.push({
      count,
      unit: match[2].toLowerCase() as AgoPart["unit"],
      half
    });
  }
  const descending = parts.every(
    (part, index) =>
      index === 0 ||
      UNIT_ORDER.indexOf(part.unit) > UNIT_ORDER.indexOf(parts[index - 1].unit)
  );
  return parts.length && descending ? parts : undefined;
}

/** Lengths said one after another go from the larger unit to the smaller. */
const UNIT_ORDER: readonly AgoPart["unit"][] = [
  "decade",
  "year",
  "quarter",
  "month",
  "week",
  "day",
  "hour",
  "minute",
  "second"
];

const UNIT_MONTHS: Readonly<Record<AgoPart["unit"], number>> = {
  day: 0,
  week: 0,
  month: 1,
  quarter: 3,
  year: 12,
  decade: 120,
  hour: 0,
  minute: 0,
  second: 0
};

const PART_MS: Readonly<Partial<Record<AgoPart["unit"], number>>> = {
  week: 7 * 86_400_000,
  day: 86_400_000,
  hour: 3_600_000,
  minute: 60_000,
  second: 1000
};

function agoInstant(parts: readonly AgoPart[], ctx: Context): Date | undefined {
  if (!parts.some((part) => /^(?:hour|minute|second)$/.test(part.unit)))
    return undefined;
  let stamp = ctx.clock.getTime();
  for (const part of parts) {
    const each = PART_MS[part.unit];
    if (each === undefined)
      stamp = moment(stamp)
        .subtract(part.count * UNIT_MONTHS[part.unit], "months")
        .valueOf();
    else stamp -= part.count * each + (part.half ? each / 2 : 0);
  }
  return new Date(stamp);
}

const quarterOf = (civil: Civil): number => Math.ceil(civil.month / 3);

/** "N units ago" and combinations such as "1 year and a week ago". */
function agoReading(
  raw: string,
  clause: string,
  ctx: Context,
  exact = false
): Reading {
  const parts = agoParts(raw);
  if (!parts) return ask("unread");
  if (
    parts.some(
      (part) => part.half && part.unit !== "year" && part.unit !== "hour"
    )
  )
    return ask("unread");
  const instant = agoInstant(parts, ctx);
  if (instant) {
    const seconds = parts.some((part) => part.unit === "second");
    return period(
      {
        lower: instant.toISOString(),
        upper: new Date(
          instant.getTime() + (seconds ? 1000 : 60_000)
        ).toISOString()
      },
      clause,
      seconds ? "second" : "minute",
      true,
      [`counted back from when this was asked: ${raw.trim().toLowerCase()}`]
    );
  }
  const today = ctx.today;
  const [only] = parts;
  if (parts.length === 1 && !only.half && !exact) {
    const { count, unit } = only;
    if (unit === "day" || unit === "week") {
      const day = shiftDays(today, -count * (unit === "week" ? 7 : 1));
      const week = unitPeriod(day, "week", ctx.zone);
      return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
        `counted back ${count} ${unit}${count === 1 ? "" : "s"} from today`,
        unit === "week" && week
          ? `the other reading is the whole week of ${dayText(day)}`
          : undefined
      ]);
    }
    if (conventions().unitsAgo === "same-day") {
      const day = shiftMonths(today, -count * UNIT_MONTHS[unit]);
      const whole = unit === "decade" ? "year" : unit;
      return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
        `the same day ${count} ${unit}${count === 1 ? "" : "s"} back from today`,
        `the other reading is the whole calendar ${whole}`
      ]);
    }
    const months = count * UNIT_MONTHS[unit];
    const exact = shiftMonths(today, -months);
    const other = `the other reading is the single day ${dayText(exact)}`;
    if (unit === "month") {
      const anchor = shiftMonths({ ...today, day: 1 }, -count);
      return period(
        unitPeriod(anchor, "month", ctx.zone),
        clause,
        "month",
        true,
        [`the calendar month ${count} back from the current one`, other]
      );
    }
    if (unit === "quarter") {
      const index = today.year * 4 + quarterOf(today) - 1 - count;
      return quarterReading(
        (index % 4) + 1,
        Math.floor(index / 4),
        clause,
        ctx,
        true,
        `the calendar quarter ${count} back from the current one; ${other}`
      );
    }
    const year = today.year - count * (unit === "decade" ? 10 : 1);
    return period(
      unitPeriod({ year, month: 1, day: 1 }, "year", ctx.zone),
      clause,
      "year",
      true,
      [
        `the calendar year ${today.year - year} back from the current one`,
        other
      ]
    );
  }
  const months = parts.reduce(
    (sum, part) =>
      sum + part.count * UNIT_MONTHS[part.unit] + (part.half ? 6 : 0),
    0
  );
  const days = parts.reduce(
    (sum, part) =>
      sum +
      (part.unit === "week"
        ? part.count * 7
        : part.unit === "day"
          ? part.count
          : 0),
    0
  );
  const day = shiftDays(shiftMonths(today, -months), -days);
  return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
    `counted back from today: ${raw.trim().replace(/\s+/g, " ").toLowerCase()}, years and months first`
  ]);
}

/** A written instant, placed in the reading's zone when it carries no offset. */
function instantIn(raw: string, ctx: Context): WrittenInstant | undefined {
  const read = readInstant(raw);
  if (!read || read.instant) return read;
  const day = readDay(raw.slice(0, 10), ctx);
  const clock = readClock(raw.slice(11, 19), true);
  const instant =
    isDay(day) && clock ? localInstant(day.civil, clock, ctx.zone) : undefined;
  const milliseconds = Number(
    (/\.(\d{1,3})/.exec(raw.slice(19))?.[1] ?? "").padEnd(3, "0")
  );
  return instant
    ? {
        ...read,
        instant: new Date(Date.parse(instant) + milliseconds).toISOString()
      }
    : undefined;
}

function unitStart(
  unit: "week" | "month" | "quarter" | "half" | "year",
  ctx: Context
): string | undefined {
  if (unit === "quarter" || unit === "half") {
    const size = unit === "half" ? 6 : 3;
    const month = Math.floor((ctx.today.month - 1) / size) * size + 1;
    const first = { year: ctx.today.year, month, day: 1 };
    return wholeDays(first, first, ctx.zone)?.lower;
  }
  return unitPeriod(ctx.today, unit, ctx.zone)?.lower;
}

const NOW = "(?:right\\s+)?now";
const UP_TO_NOW =
  "(?:,?\\s+(?:up\\s+to|until|till|to)\\s+(?:right\\s+)?now(?![\\w]))?";
const NEXT_DAY = "(?:the\\s+)?(?:next|following)\\s+day";
const AGO_PHRASE = AGO.replace("(", "(?:");
const SAT_SUN = "(?:,?\\s+sat(?:urday)?\\s*(?:and|&|\\+)\\s*sun(?:day)?)?";
const CLOCK_END = `(?!\\s*(?:[-–]\\s|(?:to|until|till|through|thru|and)\\s+${TIME_AHEAD}))`;

const groupsOf = (match: RegExpExecArray): Record<string, string | undefined> =>
  match.groups ?? {};

const dayStart = (civil: Civil, ctx: Context): string | undefined =>
  wholeDays(civil, civil, ctx.zone)?.lower;

const dayEnd = (civil: Civil, ctx: Context): string | undefined =>
  wholeDays(civil, civil, ctx.zone)?.upper;

function between(
  lower: string | undefined,
  upper: string | undefined,
  clause: string,
  precision: Precision,
  rules: readonly (string | undefined)[] = []
): Reading {
  if (!lower || !upper) return ask("invalid-date");
  if (Date.parse(upper) <= Date.parse(lower)) return ask("backwards", [clause]);
  return period({ lower, upper }, clause, precision, true, rules);
}

const unitCount = (raw: string | undefined): number =>
  !raw || /^(?:an?|the)$/i.test(raw) ? 1 : numberOf(raw);

function backFrom(end: Civil, count: number, unit: string): Civil {
  const base = unit.toLowerCase().replace(/s$/, "");
  if (base === "day") return shiftDays(end, 1 - count);
  if (base === "week") return shiftDays(end, 1 - 7 * count);
  return shiftDays(shiftMonths(end, -(base === "year" ? 12 : 1) * count), 1);
}

function forwardFrom(start: Civil, count: number, unit: string): Civil {
  const base = unit.toLowerCase().replace(/s$/, "");
  if (base === "day") return shiftDays(start, count - 1);
  if (base === "week") return shiftDays(start, 7 * count - 1);
  return shiftDays(shiftMonths(start, (base === "year" ? 12 : 1) * count), -1);
}

const UNIT_MS: Readonly<Record<string, number>> = {
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000
};

function clockOn(
  dayRaw: string | undefined,
  clockRaw: string,
  ctx: Context
): { day: DayRead | Reading; instant?: string; clock?: Clock } {
  const day: DayRead | Reading = dayRaw
    ? readDay(dayRaw, ctx)
    : { civil: ctx.today, relative: true };
  const clock = readClock(clockRaw);
  if (!isDay(day) || !clock) return { day };
  return { day, clock, instant: localInstant(day.civil, clock, ctx.zone) };
}

function weekendOf(saturday: Civil, clause: string, ctx: Context): Reading {
  return weekdayOf(saturday) === 6
    ? period(
        wholeDays(saturday, shiftDays(saturday, 1), ctx.zone),
        clause,
        "day",
        true,
        ["that Saturday and Sunday"]
      )
    : weekendAround(saturday);
}

function weekendAround(day: Civil): Reading {
  const back = (weekdayOf(day) + 1) % 7;
  const before = shiftDays(day, -back);
  return ask("weekend", [
    `the weekend of ${dayText(before)}`,
    `the weekend of ${dayText(shiftDays(before, 7))}`
  ]);
}

const yearOffset = (raw: string | undefined): number =>
  raw ? (WEEK_OFFSETS[raw.toLowerCase()] ?? 0) : 0;

const LEN_UNIT = "(?:hours?|minutes?|seconds?|days?|weeks?)";
const LEN_PART = `(?:(?:${COUNT_WORD}|half\\s+an?|a\\s+quarter\\s+of\\s+an?)(?:\\s+|-)(?:(?:complete|full|whole|calendar|entire|straight|consecutive)\\s+){0,2})?${LEN_UNIT}`;
const LENGTH = `(?:${COUNT_WORD}\\s+and\\s+a\\s+half\\s+${LEN_UNIT}|${LEN_PART}(?:\\s*,?\\s+and\\s+(?:${LEN_PART}|a\\s+(?:half|quarter)))*)`;
const POINT = `(?:(?:right\\s+)?now|${AGO_PHRASE}|midnight\\s+at\\s+the\\s+(?:start|end)\\s+of\\s+(?:the\\s+)?${DAY}|${CLOCK}(?:,?\\s+(?:on\\s+)?(?:the\\s+)?${DAY})?|${DAY},?\\s+at\\s+${CLOCK}|(?:the\\s+)?${DAY})`;
const OFFSET_POINT = `(?:${LENGTH}\\s+(?:before|after)\\s+${POINT})`;
const CLOCKED_POINT = `(?:${CLOCK}(?:,?\\s+(?:on\\s+)?(?:the\\s+)?${DAY})?|${DAY},?\\s+(?:at\\s+)?${CLOCK})`;
/** "Starting at 9:10 and ending at 9:20": the second time closes the range. */
const CLOSING_AND =
  "and\\s+(?:end(?:s|ed|ing)?|finish(?:es|ed|ing)?|stop(?:s|ped|ping)?)(?:\\s+(?:at|on))?";
const RANGE_OPENER =
  "(?:from|between|(?:starting|beginning|commencing)(?:\\s+(?:at|on|from))?)";
const SPECIAL_POINT = `(?:(?:right\\s+)?now(?:\\s+today)?|midnight\\s+at\\s+the\\s+(?:start|end)\\s+of\\s+(?:the\\s+)?${DAY}|(?:the\\s+)?(?:very\\s+)?(?:start|beginning|end)\\s+of\\s+(?:the\\s+)?${DAY}|(?:the\\s+)?(?:first|last)\\s+minute\\s+of\\s+(?:the\\s+)?${DAY}|${CLOCKED_POINT})`;
const ANY_POINT = `(?:${SPECIAL_POINT}|(?:the\\s+)?${DAY})`;
const END_REF = `(?:(?:${CLOCK}|\\d{1,2})\\s+)?(?:on\\s+)?(?:that(?:\\s+same)?|the\\s+same)\\s+(?:night|morning|afternoon|evening|day)|(?:(?:${CLOCK}|\\d{1,2})\\s+)?(?:on\\s+)?the\\s+(?:following|next)\\s+(?:day|${WD})`;
const POINT_SEP = `(?:to|until|till|through|thru|${CLOSING_AND}|and|(?:right\\s+)?up\\s+(?:to|until|till)(?:\\s+but\\s+excluding)?)`;
const SMALL_PART = `(?:(?:${COUNT_WORD}|half\\s+an?|a\\s+quarter\\s+of\\s+an?)(?:\\s+|-))?(?:hours?|minutes?|seconds?)`;
const ROLLING_LENGTH = `(?:${COUNT_WORD}\\s+and\\s+a\\s+half\\s+${LEN_UNIT}|${LEN_PART}(?:\\s*,?\\s+and\\s+(?:${LEN_PART}|a\\s+(?:half|quarter)))+|${SMALL_PART})`;
const WINDOW_NOUN =
  "(?:(?:long\\s+)?(?:period|window|span|stretch|block)\\s+)?";
const NOT_RELATIVE_DAY =
  "(?!(?:the\\s+)?day\\s+(?:before\\s+yesterday|after\\s+tomorrow)\\b)";

const LENGTH_UNIT_MS: Readonly<Record<string, number>> = {
  second: 1000,
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000
};

/** A spoken length such as "an hour and a half" or "2 hours and 10 minutes". */
function lengthOf(raw: string): { ms: number; unit: string } | undefined {
  const text = raw
    .toLowerCase()
    .replace(
      regExp(`(${COUNT_WORD})\\s+and\\s+a\\s+half\\s+(${LEN_UNIT})`, "i"),
      "$1 $2 and a half"
    );
  let ms = 0;
  let last = "";
  let smallest = "week";
  const order = ["second", "minute", "hour", "day", "week"];
  const pattern = regExp(
    `(?:(half\\s+an?|a\\s+quarter\\s+of\\s+an?|${COUNT_WORD})(?:\\s+|-)(?:(?:complete|full|whole|calendar|entire|straight|consecutive)\\s+){0,2})?(hour|minute|second|day|week)s?\\b|\\band\\s+a\\s+(half|quarter)\\b`,
    "gi"
  );
  for (const match of text.matchAll(pattern)) {
    if (match[3]) {
      if (!last) return undefined;
      ms += LENGTH_UNIT_MS[last] * (match[3] === "half" ? 0.5 : 0.25);
      continue;
    }
    if (!match[1] && /s$/.test(match[0])) return undefined;
    const count = !match[1]
      ? 1
      : /^half/.test(match[1])
        ? 0.5
        : /^a\s+quarter/.test(match[1])
          ? 0.25
          : numberOf(match[1]);
    if (!(count > 0)) return undefined;
    last = match[2];
    if (order.indexOf(last) < order.indexOf(smallest)) smallest = last;
    ms += count * LENGTH_UNIT_MS[last];
  }
  return ms > 0 ? { ms, unit: smallest } : undefined;
}

interface Point {
  readonly instant: string;
  readonly precision: "second" | "minute" | "day";
  readonly day?: Civil;
  readonly dayEnd?: string;
  readonly rule?: string;
}

/** One instant named by the sentence: now, an ago form, a clock time or a day. */
function readPoint(
  raw: string,
  ctx: Context,
  fallbackDay?: Civil,
  role: "start" | "end" = "end"
): Point | Reading {
  const text = raw.trim();
  if (/^(?:right\s+)?now(?:\s+today)?$/i.test(text))
    return { instant: ctx.clock.toISOString(), precision: "minute" };
  if (/\bago$/i.test(text)) {
    const parts = agoParts(text);
    if (!parts) return ask("unread");
    const instant = agoInstant(parts, ctx);
    if (instant)
      return {
        instant: instant.toISOString(),
        precision: parts.some((part) => part.unit === "second")
          ? "second"
          : "minute"
      };
    const day = asDay(agoReading(text, text, ctx, true), ctx);
    if (!isDay(day)) return day;
    const start = dayStart(day.civil, ctx);
    if (!start) return ask("invalid-date");
    return {
      instant: start,
      precision: "day",
      day: day.civil,
      dayEnd: dayEnd(day.civil, ctx)
    };
  }
  const reference =
    /^(?:(.+?)\s+)?(?:on\s+)?(?:(?:that(?:\s+same)?|the\s+same)\s+(night|morning|afternoon|evening|day)|the\s+(?:following|next)\s+(day|[a-z]+))$/i.exec(
      text
    );
  if (reference && fallbackDay) {
    const next = reference[3]?.toLowerCase();
    const civil =
      next === undefined
        ? fallbackDay
        : next === "day"
          ? shiftDays(fallbackDay, 1)
          : weekdayIndex(next) >= 0
            ? stepTo(fallbackDay, weekdayIndex(next), 1)
            : undefined;
    if (!civil) return ask("unread");
    if (!reference[1])
      return {
        instant: dayStart(civil, ctx) ?? "",
        precision: "day",
        day: civil,
        dayEnd: dayEnd(civil, ctx)
      };
    const part = reference[2]?.toLowerCase();
    const bare = /^\d{1,2}$/.exec(reference[1].trim());
    const clock: Clock | undefined = bare
      ? {
          hour:
            (Number(bare[0]) % 12) +
            (part === "night" || part === "evening" || part === "afternoon"
              ? 12
              : 0),
          minute: 0
        }
      : readClock(reference[1]);
    if (!clock) return ask("bare-hour");
    const instant = localInstant(civil, clock, ctx.zone);
    if (!instant) return ask("invalid-date");
    const rule = zoneRule(clock);
    return {
      instant,
      precision: clock.second !== undefined ? "second" : "minute",
      day: civil,
      ...(rule ? { rule } : {})
    };
  }
  const bound =
    /^(?:the\s+)?(?:very\s+)?(?:(start|beginning|end)\s+of|(first|last)\s+minute\s+of)\s+(?:the\s+)?(.+)$/i.exec(
      text
    );
  if (bound) {
    const day = readDay(bound[3], ctx);
    const unitBound = isDay(day)
      ? day
      : readDay(`${bound[1] ?? "start"} of ${bound[3]}`, ctx);
    if (!isDay(unitBound)) return unitBound;
    const end = /^(?:end|last)$/i.test(bound[1] ?? bound[2] ?? "");
    const start = dayStart(unitBound.civil, ctx);
    const finish = dayEnd(unitBound.civil, ctx);
    if (!start || !finish) return ask("invalid-date");
    if (bound[2])
      return {
        instant: end ? shifted(finish, -60_000) : start,
        precision: "minute",
        day: unitBound.civil
      };
    return {
      instant: end ? finish : start,
      precision: "day",
      day: unitBound.civil,
      dayEnd: end ? finish : start
    };
  }
  const edge =
    /^midnight\s+at\s+the\s+(start|end)\s+of\s+(?:the\s+)?(.+)$/i.exec(text);
  if (edge) {
    const day = readDay(edge[2], ctx);
    if (!isDay(day)) return day;
    const instant =
      edge[1].toLowerCase() === "start"
        ? dayStart(day.civil, ctx)
        : dayEnd(day.civil, ctx);
    if (!instant) return ask("invalid-date");
    return { instant, precision: "minute", day: day.civil };
  }
  const clocked =
    regExp(`^(${CLOCK})(?:,?\\s+(?:on\\s+)?(?:the\\s+)?(${DAY}))?$`, "i").exec(
      text
    ) ??
    regExp(`^(?:the\\s+)?(${DAY}),?\\s+(?:at\\s+)?(${CLOCK})$`, "i").exec(text);
  if (clocked) {
    const clockFirst = regExp(`^${CLOCK}`, "i").test(text);
    const clockRaw = clockFirst ? clocked[1] : clocked[2];
    const dayRaw = clockFirst ? clocked[2] : clocked[1];
    const clock = readClock(clockRaw, ctx.sureClock);
    if (!clock) return ask("bare-hour");
    const day: DayRead | Reading = dayRaw
      ? readDay(dayRaw, ctx)
      : fallbackDay
        ? { civil: fallbackDay, relative: true }
        : ask("clock-day");
    if (!isDay(day)) return day;
    const instant = localInstant(day.civil, clock, ctx.zone);
    const shifted =
      instant && clock.midnight && role === "end"
        ? localInstant(shiftDays(day.civil, 1), clock, ctx.zone)
        : instant;
    if (!shifted) return ask("invalid-date");
    return {
      instant: shifted,
      precision: clock.second !== undefined ? "second" : "minute",
      day: day.civil,
      ...(zoneRule(clock) ? { rule: zoneRule(clock) } : {})
    };
  }
  const day = readDay(text.replace(/^the\s+/i, ""), ctx);
  if (!isDay(day)) return day;
  const start = dayStart(day.civil, ctx);
  if (!start) return ask("invalid-date");
  return {
    instant: start,
    precision: "day",
    day: day.civil,
    dayEnd: dayEnd(day.civil, ctx),
    ...(dayRule(day) ? { rule: dayRule(day) } : {})
  };
}

const isPoint = (value: Point | Reading): value is Point => "instant" in value;

const shifted = (instant: string, ms: number): string =>
  new Date(Date.parse(instant) + ms).toISOString();

/** "half an hour before noon": a point moved by a length. */
function readOffsetPoint(
  raw: string,
  ctx: Context,
  fallbackDay?: Civil
): Point | Reading {
  const match = regExp(
    `^(${LENGTH})\\s+(before|after)\\s+(${POINT})$`,
    "i"
  ).exec(raw.trim());
  if (!match) return readPoint(raw, ctx, fallbackDay);
  const length = lengthOf(match[1]);
  if (!length) return ask("unread");
  const base = readPoint(match[3], ctx, fallbackDay);
  if (!isPoint(base)) return base;
  const before = match[2].toLowerCase() === "before";
  const anchor =
    base.precision === "day" && !before
      ? (base.dayEnd ?? base.instant)
      : base.instant;
  return {
    instant: shifted(anchor, before ? -length.ms : length.ms),
    precision:
      base.precision === "day" && length.ms % 86_400_000 === 0
        ? "day"
        : length.ms % 60_000 !== 0 || base.precision === "second"
          ? "second"
          : "minute",
    ...(base.day ? { day: base.day } : {})
  };
}

function pointPeriod(point: Point, clause: string, ctx: Context): Reading {
  if (point.precision === "day") {
    const day = calendarZones.civilAt(point.instant, ctx.zone);
    const civil = { year: day.year, month: day.month, day: day.day };
    return period(wholeDays(civil, civil, ctx.zone), clause, "day", true, [
      point.rule
    ]);
  }
  return between(
    point.instant,
    shifted(point.instant, point.precision === "second" ? 1000 : 60_000),
    clause,
    point.precision,
    [point.rule]
  );
}

function windowPeriod(
  lower: string,
  upper: string,
  precision: "second" | "minute" | "day",
  clause: string,
  ctx: Context,
  rules: readonly (string | undefined)[]
): Reading {
  if (precision === "day") {
    const first = calendarZones.civilAt(lower, ctx.zone);
    const last = calendarZones.civilAt(shifted(upper, -1), ctx.zone);
    return period(
      wholeDays(
        { year: first.year, month: first.month, day: first.day },
        { year: last.year, month: last.month, day: last.day },
        ctx.zone
      ),
      clause,
      "day",
      true,
      rules
    );
  }
  return between(lower, upper, clause, precision, rules);
}

/** A window of a stated length is exactly that long, also when counted in seconds. */
const lengthWindow = windowPeriod;

const windowPrecision = (
  point: Point,
  length: { ms: number; unit: string }
): "second" | "minute" | "day" =>
  point.precision === "day" && length.ms % 86_400_000 === 0
    ? "day"
    : length.ms % 60_000 !== 0 ||
        length.unit === "second" ||
        point.precision === "second"
      ? "second"
      : "minute";

const UNIT_LENGTH: Readonly<Record<string, number>> = {
  week: 0,
  fortnight: 0,
  month: 1,
  quarter: 3,
  year: 12
};

/** "the week starting Monday 17 March", "the year ending on 31 December". */
function unitFromDay(
  unitRaw: string,
  direction: "start" | "end",
  day: DayRead,
  explicit: boolean,
  clause: string,
  ctx: Context
): Reading {
  const unit = unitRaw.toLowerCase();
  const months = UNIT_LENGTH[unit];
  const first =
    direction === "start"
      ? day.civil
      : months
        ? shiftDays(shiftMonths(day.civil, -months), 1)
        : shiftDays(day.civil, unit === "week" ? -6 : -13);
  const last =
    direction === "end"
      ? day.civil
      : months
        ? shiftDays(shiftMonths(day.civil, months), -1)
        : shiftDays(day.civil, unit === "week" ? 6 : 13);
  const aligned =
    explicit &&
    (unit === "week"
      ? weekdayOf(first) === weekStartIndex()
      : first.day === 1 &&
        (unit === "month" ||
          (unit === "quarter" && first.month % 3 === 1) ||
          (unit === "year" && first.month === 1)));
  const precision: Precision = !aligned
    ? "day"
    : unit === "week"
      ? "week"
      : unit === "year"
        ? "year"
        : unit === "fortnight"
          ? "day"
          : "month";
  return period(
    wholeDays(first, last, ctx.zone),
    clause,
    precision,
    day.relative,
    [dayRule(day)]
  );
}

const windowLead = (lead: string | undefined): boolean =>
  /^(?:for|during|over|within)$/i.test(lead ?? "");

const UNIT_END: Readonly<Record<string, (day: Civil) => Civil>> = {
  day: (day) => day,
  week: (day) => shiftDays(weekStartOf(day), 6),
  month: (day) => ({ ...day, day: lastOfMonth(day.year, day.month) }),
  quarter: (day) => {
    const month = Math.ceil(day.month / 3) * 3;
    return { year: day.year, month, day: lastOfMonth(day.year, month) };
  },
  year: (day) => ({ year: day.year, month: 12, day: 31 })
};
const TIME_WORD_BETWEEN_RE = regExp(
  `\\d|\\b(?:${MONTH}|${WD}|today|yesterday|tomorrow|days?|weeks?|months?|years?|hours?|minutes?|except|excluding|but|not|or|until|till|through|since|before|after)\\b`,
  "i"
);

function composedRules(): Rule[] {
  return [
    {
      pattern: g(
        `${B}as\\s+of\\s+(?:(?:exactly|precisely)\\s+)?(?<p>${AGO_PHRASE}|${CLOCKED_POINT})(?![\\w/]|:\\d)`
      ),
      read: (match, clause, ctx) => {
        const point = readPoint(groupsOf(match).p ?? "", ctx, ctx.today);
        if (!isPoint(point)) return point;
        const start = ctx.inView?.start;
        const end =
          point.precision === "day"
            ? (point.dayEnd ?? point.instant)
            : point.instant;
        if (!start || Date.parse(start) >= Date.parse(end))
          return ask("from-when");
        return between(
          new Date(start).toISOString(),
          end,
          clause,
          point.precision === "day" ? "day" : "minute",
          ["from the start of the range in view", point.rule]
        );
      }
    },
    {
      pattern: g(
        `${B}(?:up\\s+to|until|till)\\s+${NOW},?\\s+(?:from|since|starting(?:\\s+(?:at|from))?)\\s+(?<p>${ANY_POINT})(?![\\w/]|:\\d)`
      ),
      read: (match, clause, ctx) => {
        const point = readPoint(
          groupsOf(match).p ?? "",
          ctx,
          ctx.today,
          "start"
        );
        if (!isPoint(point)) return point;
        return between(
          point.instant,
          ctx.clock.toISOString(),
          clause,
          "minute",
          [point.rule, "to when this was asked"]
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:only|just)\\s+)?(?:on\\s+)?days?\\s+(?<a>\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|through|until|till|-|–)\\s*(?<b>\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+inclusive)?,?\\s+(?:of|in)\\s+(?:(?<m>${MONTH})(?:,?\\s+(?<y>${YEAR}))?|(?<rel>this|last|next)\\s+month)${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        if (groups.m)
          return sharedMonthRange(
            Number(groups.a),
            Number(groups.b),
            groups.m,
            groups.y,
            clause,
            ctx
          );
        const [anchor] = unitDays(
          "month",
          undefined,
          yearOffset(groups.rel),
          ctx.today
        );
        return dayRange(
          { civil: { ...anchor, day: Number(groups.a) }, relative: true },
          { civil: { ...anchor, day: Number(groups.b) }, relative: true },
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:begin(?:ning)?|start(?:ing)?)\\s+(?:with|from|on|at)\\s+|from\\s+|since\\s+)(?:the\\s+)?(?<a>${DAY})(?<gap>[^.?!;]{0,60}?)\\b(?:through|until|till|to|up\\s+to)\\s+(?:the\\s+)?end\\s+of\\s+(?:that|the)\\s+(?:same\\s+)?(?<u>day|week|month|quarter|year)${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        if (TIME_WORD_BETWEEN_RE.test(groups.gap ?? "")) return undefined;
        const first = readDay(groups.a ?? "", ctx);
        if (!isDay(first)) return first;
        const unit = (groups.u ?? "day").toLowerCase();
        return dayRange(
          first,
          { civil: UNIT_END[unit](first.civil), relative: first.relative },
          clause.replace(/\band\b/gi, " "),
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?<point>${POINT})\\s+(?<sign>minus|plus)\\s+(?:exactly\\s+)?(?<len>${LENGTH})${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const length = lengthOf(groups.len ?? "");
        if (!length) return ask("unread");
        const point = readPoint(groups.point ?? "", ctx);
        if (!isPoint(point)) return point;
        const sign = /minus/i.test(groups.sign ?? "") ? -1 : 1;
        return pointPeriod(
          {
            instant: shifted(point.instant, sign * length.ms),
            precision: windowPrecision(point, length)
          },
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?:for\\s+)?(?:the\\s+whole\\s+of\\s+)?(?<d>${DAY})\\s+and\\s+the\\s+(?:(?<n>${COUNT_WORD})\\s+)?(?:(?:calendar|full|whole)\\s+)?days?\\s+(?:immediately\\s+|right\\s+)?before(?:\\s+(?:it|that))?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const day = readDay(groups.d ?? "", ctx);
        if (!isDay(day)) return day;
        const count = groups.n ? numberOf(groups.n) : 1;
        if (!(count >= 1)) return ask("unread");
        return period(
          wholeDays(shiftDays(day.civil, -count), day.civil, ctx.zone),
          clause,
          "day",
          day.relative,
          [dayRule(day)]
        );
      }
    },
    {
      pattern: g(
        `${B}count(?:ing)?\\s+back\\s+(?<n>${COUNT_WORD})\\s+(?:calendar\\s+)?days\\s+(?:with|from)\\s+(?<d>${DAY})\\s+as\\s+(?:day\\s+[a-z0-9]+|the\\s+last(?:\\s+day)?)${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const day = readDay(groups.d ?? "", ctx);
        if (!isDay(day)) return day;
        const count = numberOf(groups.n ?? "");
        if (!(count >= 1)) return ask("unread");
        return dayRange(
          { civil: shiftDays(day.civil, 1 - count), relative: day.relative },
          day,
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?:starting|beginning|from)\\s+(?:on\\s+)?(?:the\\s+)?(?<d>${DAY}),?\\s+for\\s+(?:the\\s+next\\s+)?(?<n>${COUNT_WORD})\\s+(?<u>days|weeks)${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const day = readDay(groups.d ?? "", ctx);
        if (!isDay(day)) return day;
        const count =
          numberOf(groups.n ?? "") * (/^w/i.test(groups.u ?? "") ? 7 : 1);
        if (!(count >= 1)) return ask("unread");
        return dayRange(
          day,
          { civil: shiftDays(day.civil, count - 1), relative: day.relative },
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:from|between)\\s+)?(?:the\\s+)?(?<a>${DAY})${TO}the\\s+(?:following|next)\\s+(?<wd>${WD})${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const first = readDay(groups.a ?? "", ctx);
        if (!isDay(first)) return first;
        return dayRange(
          first,
          {
            civil: stepTo(first.civil, weekdayIndex(groups.wd ?? ""), 1),
            relative: true
          },
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:for|in|during|over|within)\\s+)?(?:the\\s+)?(?<edge>first|last|final)\\s+(?<n>${COUNT_WORD})\\s+(?<u>days?)\\s+(?:of|in)\\s+(?:the\\s+)?(?<rel>last|this|next|previous|current)\\s+month${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const which = (groups.rel ?? "this").toLowerCase();
        const first = shiftMonths(
          { ...ctx.today, day: 1 },
          which === "previous"
            ? -1
            : which === "current"
              ? 0
              : (WEEK_OFFSETS[which] ?? 0)
        );
        const end = { ...first, day: lastOfMonth(first.year, first.month) };
        const days =
          numberOf(groups.n ?? "") * (/^w/i.test(groups.u ?? "") ? 7 : 1);
        if (!(days >= 1) || days > end.day) return ask("invalid-date");
        return /^first$/i.test(groups.edge ?? "")
          ? dayRange(
              { civil: first, relative: true },
              { civil: shiftDays(first, days - 1), relative: true },
              clause,
              ctx
            )
          : dayRange(
              { civil: shiftDays(end, 1 - days), relative: true },
              { civil: end, relative: true },
              clause,
              ctx
            );
      }
    },
    {
      pattern: g(
        `${B}(?:the\\s+)?(?<nth>first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\\s+(?:full|complete|whole)\\s+(?:monday\\s+to\\s+sunday\\s+)?week\\s+(?:of|in)\\s+(?<m>${MONTH})(?:,?\\s+(?<y>${YEAR}))?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const month = monthIndex(groups.m ?? "");
        const year = groups.y ? Number(groups.y) : monthYear(month, ctx.today);
        const firstDay = { year, month, day: 1 };
        const monday =
          weekdayOf(firstDay) === weekStartIndex()
            ? firstDay
            : stepTo(firstDay, weekStartIndex(), 1);
        const start = shiftDays(
          monday,
          7 * ((NTH_INDEX[(groups.nth ?? "").toLowerCase()] ?? 1) - 1)
        );
        const end = shiftDays(start, 6);
        if (end.month !== month) return ask("invalid-date");
        return period(wholeDays(start, end, ctx.zone), clause, "week", false);
      }
    },
    {
      pattern: g(
        `(?<!\\b(?:days?|weeks?|months?|years?|nights?|mornings?|evenings?|hours?|minutes?|one|shortly|soon|right|just|immediately|straight|directly|that|the|and|or|before|little|bit|while|well|long|way|sometime|time|ages|not|even|only|also|still|way)\\s+)${B}after\\s+(?<d>${DAY})${E}(?!['’]s)`
      ),
      read: (match, clause, ctx) => {
        const day = readDay(groupsOf(match).d ?? "", ctx);
        if (!isDay(day)) return day;
        if (stamp(day.civil) >= stamp(ctx.today)) return ask("from-when");
        return sinceDay(
          { civil: shiftDays(day.civil, 1), relative: day.relative },
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}since\\s+(?:the\\s+)?(?<edge>start|beginning|end)\\s+of\\s+(?:(?<y>${YEAR})|(?<u>(?:the\\s+)?(?:(?:last|this|next|previous|current)\\s+)?(?:week|month|quarter|year))|(?:the\\s+)?(?<d>${RELATIVE_DAY}|${DAY}))${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const end = /^end$/i.test(groups.edge ?? "");
        if (groups.u) {
          const unit = groups.u.replace(/^the\s+/i, "");
          const edge = readDay(
            `the ${end ? "last" : "first"} day of ${/^(?:week|month|quarter|year)$/i.test(unit) ? "the " : ""}${unit}`,
            ctx
          );
          if (!isDay(edge)) return edge;
          return sinceDay(
            end
              ? { civil: shiftDays(edge.civil, 1), relative: edge.relative }
              : edge,
            clause,
            ctx
          );
        }
        if (groups.y) {
          const year = Number(groups.y) + (end ? 1 : 0);
          return sinceDay(
            { civil: { year, month: 1, day: 1 }, relative: false },
            clause,
            ctx
          );
        }
        const raw = (groups.d ?? "").replace(/^the\s+/i, "");
        const day = readDay(raw, ctx);
        if (!isDay(day)) return day;
        if (end)
          return sinceDay(
            { civil: shiftDays(day.civil, 1), relative: day.relative },
            clause,
            ctx
          );
        if (/^today$/i.test(raw))
          return between(
            dayStart(ctx.today, ctx),
            ctx.clock.toISOString(),
            clause,
            "minute",
            ["from the start of today to when this was asked"]
          );
        return sinceDay(day, clause, ctx);
      }
    },
    {
      pattern: g(
        `${B}(?:(?:for|in|during|over|take)\\s+)?(?:the\\s+|an?\\s+)?(?:(?:full|whole|complete|calendar|entire)\\s+)?(?<u>week|fortnight|month|quarter|year)\\s+(?<rel>starting|beginning|commencing|ending)(?:\\s+(?:on|from|with))?\\s+(?:the\\s+)?(?<d>${DAY})${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const day = readDay(groups.d ?? "", ctx);
        if (!isDay(day)) return day;
        return unitFromDay(
          groups.u ?? "",
          /ending/i.test(groups.rel ?? "") ? "end" : "start",
          day,
          !/^(?:today|yesterday|tomorrow)$/i.test((groups.d ?? "").trim()),
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:in|during|for|over)\\s+)?the\\s+(?:(?:entire|whole|full|complete)\\s+)?(?<u>month)\\s+(?:immediately\\s+|right\\s+|directly\\s+)?(?<rel>after|before|following|preceding)\\s+(?<m>${MONTH})(?:,?\\s+(?<y>${YEAR})|\\s+(?:of\\s+)?(?<ry>last|this|next)\\s+year)?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const shift = /after|following/i.test(groups.rel ?? "") ? 1 : -1;
        const month = monthIndex(groups.m ?? "");
        const year = groups.y
          ? Number(groups.y)
          : groups.ry
            ? ctx.today.year + yearOffset(groups.ry)
            : monthYear(month, ctx.today);
        const civil = shiftMonths({ year, month, day: 1 }, shift);
        return countedWith(
          monthsPeriod(civil, civil, clause, ctx, "month"),
          groups.ry !== undefined
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:over|for|in)\\s+)?(?<n>${COUNT_WORD})\\s+days?,?\\s+counting\\s+(?:the\\s+)?(?<d>${DAY})\\s+as\\s+(?:day\\s+one|the\\s+first(?:\\s+day)?)${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const day = readDay(groups.d ?? "", ctx);
        if (!isDay(day)) return day;
        const count = numberOf(groups.n ?? "");
        if (!(count >= 1)) return ask("unread");
        return dayRange(
          day,
          { civil: shiftDays(day.civil, count - 1), relative: day.relative },
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:for|in|during|over)\\s+)?(?:the\\s+)?(?<edge>first|last|final)\\s+(?<n>${COUNT_WORD})\\s+(?<u>days?)\\s+(?:of|in)\\s+(?:the\\s+month\\s+of\\s+)?(?<m>${MONTH})(?:,?\\s+(?<y>${YEAR})|\\s+(?<rel>last|this|next)\\s+year)?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const month = monthIndex(groups.m ?? "");
        const year = groups.y
          ? Number(groups.y)
          : groups.rel
            ? ctx.today.year + yearOffset(groups.rel)
            : monthYear(month, ctx.today);
        const days =
          numberOf(groups.n ?? "") * (/^w/i.test(groups.u ?? "") ? 7 : 1);
        const first = { year, month, day: 1 };
        const end = shiftDays(shiftMonths(first, 1), -1);
        if (!(days >= 1) || days > end.day) return ask("invalid-date");
        const relative = groups.rel !== undefined;
        return /^first$/i.test(groups.edge ?? "")
          ? dayRange(
              { civil: first, relative },
              { civil: shiftDays(first, days - 1), relative },
              clause,
              ctx
            )
          : dayRange(
              { civil: shiftDays(end, 1 - days), relative },
              { civil: end, relative },
              clause,
              ctx
            );
      }
    },
    {
      pattern: g(
        `${B}(?:between|from)\\s+(?:(?<a>${OFFSET_POINT}|${AGO_PHRASE})\\s+(?:and|to|until|till|through)\\s+(?<b>${OFFSET_POINT}|${POINT})|(?<a2>${POINT})\\s+(?:and|to|until|till|through)\\s+(?<b2>${OFFSET_POINT}|${AGO_PHRASE}))(?![\\w/]|:\\d)`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const second = readOffsetPoint(groups.b ?? groups.b2 ?? "", ctx);
        if (!isPoint(second)) return second;
        const first = readOffsetPoint(
          groups.a ?? groups.a2 ?? "",
          ctx,
          second.day
        );
        if (!isPoint(first)) return first;
        const precision =
          first.precision === "second" || second.precision === "second"
            ? "second"
            : first.precision === "day" && second.precision === "day"
              ? "day"
              : "minute";
        const upper =
          second.precision === "day"
            ? (second.dayEnd ?? second.instant)
            : second.precision === "second"
              ? shifted(second.instant, 1000)
              : second.instant;
        return windowPeriod(first.instant, upper, precision, clause, ctx, [
          first.rule,
          second.rule
        ]);
      }
    },
    {
      pattern: g(
        `${B}${RANGE_OPENER}\\s+(?:(?<a>${SPECIAL_POINT})\\s*,?\\s*${POINT_SEP}\\s+(?<b>${END_REF}|${ANY_POINT})|(?<a2>${ANY_POINT})\\s*,?\\s*${POINT_SEP}\\s+(?<b2>${END_REF}|${SPECIAL_POINT}))(?![\\w/]|:\\d)`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const endRaw = groups.b ?? groups.b2 ?? "";
        const zoneTail =
          /(\s*(?:UTC|GMT)(?:\s*[+-]\s*\d{1,2}(?::?\d{2})?)?|(?<=\d)Z|\s*\+\d{2}:?\d{2}|\s*@[A-Za-z_]+(?:\/[A-Za-z_+-]+)+)(?=\s|,|$)/i.exec(
            endRaw
          );
        const bareStart = groups.a ?? groups.a2 ?? "";
        const startRaw =
          zoneTail && regExp(`^\\s*${COLON_CLOCK}\\s*$`, "i").test(bareStart)
            ? `${bareStart.trim()}${zoneTail[1]}`
            : bareStart;
        const nowEnd = /^(?:right\s+)?now(?:\s+today)?$/i.test(endRaw);
        const timed = SURE_HOUR_RE.test(`${startRaw} ${endRaw}`)
          ? { ...ctx, sureClock: true }
          : ctx;
        let first = readPoint(
          startRaw,
          timed,
          nowEnd ? ctx.today : undefined,
          "start"
        );
        let second: Point | Reading;
        let shared = false;
        if (isPoint(first))
          second = readPoint(
            endRaw,
            first.day ? endAfter(timed, startRaw, first.day) : timed,
            first.day
          );
        else {
          second = readPoint(endRaw, timed);
          if (!isPoint(second)) return undefined;
          first = readPoint(startRaw, timed, second.day, "start");
          shared = true;
        }
        if (!isPoint(first)) return first;
        if (!isPoint(second)) return second;
        const firstLower = first.instant;
        const upper =
          second.precision === "day"
            ? (second.dayEnd ?? second.instant)
            : second.precision === "second"
              ? shifted(second.instant, 1000)
              : second.instant;
        const precision =
          first.precision === "second" || second.precision === "second"
            ? "second"
            : first.precision === "day" && second.precision === "day"
              ? "day"
              : "minute";
        if (
          Date.parse(upper) <= Date.parse(firstLower) &&
          second.precision !== "day" &&
          (shared ||
            !/\b(?:on|day|\d{4}|yesterday|today|tomorrow|night|morning|afternoon|evening)\b/i.test(
              groups.b ?? groups.b2 ?? ""
            ))
        )
          return windowPeriod(
            firstLower,
            shifted(upper, 86_400_000),
            precision,
            clause,
            ctx,
            [first.rule, second.rule, "the end time is on the next day"]
          );
        return windowPeriod(firstLower, upper, precision, clause, ctx, [
          first.rule,
          second.rule
        ]);
      }
    },
    {
      pattern: g(
        `${B}since\\s+(?<p>(?:the\\s+)?(?:very\\s+)?(?:start|beginning)\\s+of\\s+(?:the\\s+)?${DAY}|(?:the\\s+)?(?:first|last)\\s+minute\\s+of\\s+(?:the\\s+)?${DAY}|midnight\\s+at\\s+the\\s+start\\s+of\\s+(?:the\\s+)?${DAY}|${CLOCKED_POINT})(?![\\w/]|:\\d)`
      ),
      read: (match, clause, ctx) => {
        const raw = groupsOf(match).p ?? "";
        if (/^(?:the\s+)?(?:very\s+)?(?:start|beginning)\s+of/i.test(raw)) {
          const point = readPoint(raw, ctx);
          if (!isPoint(point)) return point;
          if (!point.day || stamp(point.day) !== stamp(ctx.today))
            return point.day
              ? sinceDay({ civil: point.day, relative: true }, clause, ctx)
              : ask("unread");
        }
        const point = readPoint(raw, ctx, ctx.today, "start");
        if (!isPoint(point)) return point;
        return between(
          point.instant,
          ctx.clock.toISOString(),
          clause,
          "minute",
          [point.rule, "to when this was asked"]
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:search|look|looking|go|going)\\s+)?back\\s+(?:over\\s+)?(?:the\\s+)?(?:(?:exactly|precisely)\\s+)?(?<len>${LENGTH})\\s+from\\s+(?<point>${POINT})${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const length = lengthOf(groups.len ?? "");
        const point = readPoint(groups.point ?? "", ctx);
        if (!length) return ask("unread");
        if (!isPoint(point)) return point;
        return lengthWindow(
          shifted(point.instant, -length.ms),
          point.instant,
          windowPrecision(point, length),
          clause,
          ctx,
          [point.rule]
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?<lead>for|in|during|over|within|from|take|of)\\s+)?(?<art>(?:the|this|that)\\s+)?(?:(?<roll>last|past|previous|preceding|full|whole|complete|final)\\s+)?(?:(?:exactly|precisely)\\s+)?${NOT_RELATIVE_DAY}(?<len>${LENGTH})\\s+${WINDOW_NOUN}(?<rel>ending(?:\\s+(?:at|on|with))?|leading\\s+up\\s+to|up\\s+to|until|till|(?:immediately\\s+|right\\s+|just\\s+|directly\\s+)?(?:before|prior\\s+to))\\s+(?<point>${POINT})(?![\\w/]|:\\d)`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const length = lengthOf(groups.len ?? "");
        if (!length) return ask("unread");
        if (
          /^(?:right\s+)?now$/i.test(groups.point ?? "") &&
          (length.unit === "day" || length.unit === "week")
        )
          return undefined;
        const point = readPoint(groups.point ?? "", ctx);
        if (!isPoint(point)) return point;
        const before = /before|prior/i.test(groups.rel ?? "");
        const end =
          point.precision === "day" && !before
            ? (point.dayEnd ?? point.instant)
            : point.instant;
        if (before && !windowLead(groups.lead) && !groups.art && !groups.roll)
          return pointPeriod(
            {
              instant: shifted(end, -length.ms),
              precision: windowPrecision(point, length)
            },
            clause,
            ctx
          );
        return lengthWindow(
          shifted(end, -length.ms),
          end,
          windowPrecision(point, length),
          clause,
          ctx,
          [`the ${groups.len} up to that time`, point.rule]
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?<lead>for|in|during|over|within|take)\\s+)?(?<art>(?:the|this|that)\\s+)?(?:(?<first>first|next|following|full|whole|complete)\\s+)?(?:(?:exactly|precisely)\\s+)?${NOT_RELATIVE_DAY}(?<len>${LENGTH})\\s+${WINDOW_NOUN}(?<rel>starting(?:\\s+(?:at|on|from|with))?|beginning(?:\\s+(?:at|on|with))?|commencing|(?:immediately\\s+|right\\s+|just\\s+|directly\\s+)?(?:after|following))\\s+(?<point>${POINT})(?![\\w/]|:\\d)`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const length = lengthOf(groups.len ?? "");
        if (!length) return ask("unread");
        const point = readPoint(groups.point ?? "", ctx);
        if (!isPoint(point)) return point;
        const after = /after|following/i.test(groups.rel ?? "");
        const start =
          point.precision === "day" && after
            ? (point.dayEnd ?? point.instant)
            : point.instant;
        if (after && !windowLead(groups.lead) && !groups.art && !groups.first)
          return pointPeriod(
            {
              instant: shifted(start, length.ms),
              precision: windowPrecision(point, length)
            },
            clause,
            ctx
          );
        const reading = lengthWindow(
          start,
          shifted(start, length.ms),
          windowPrecision(point, length),
          clause,
          ctx,
          [`the ${groups.len} from that time`, point.rule]
        );
        return reading.kind === "range" &&
          reading.value.precision === "day" &&
          length.ms % LENGTH_UNIT_MS.week === 0 &&
          /\b(?:complete|full|whole)\b/i.test(groups.len ?? "") &&
          point.day &&
          weekdayOf(point.day) === weekStartIndex()
          ? { kind: "range", value: { ...reading.value, precision: "week" } }
          : reading;
      }
    },
    {
      pattern: g(
        `${B}(?:(?:in|during|over|for|within)\\s+)?(?:the\\s+)?(?:last|past|previous|preceding)\\s+(?<len>${ROLLING_LENGTH})(?:,?\\s+(?:ending|up\\s+to|until)\\s+(?:right\\s+)?now)?${E}(?!\\s+of\\b)`
      ),
      read: (match, clause, ctx) => {
        const length = lengthOf(groupsOf(match).len ?? "");
        if (!length) return ask("unread");
        const now = ctx.clock.toISOString();
        return between(
          shifted(now, -length.ms),
          now,
          clause,
          length.ms % 60_000 !== 0 || length.unit === "second"
            ? "second"
            : "minute",
          ["counted back from when this was asked"]
        );
      }
    }
  ];
}

const COVERAGE_RULES: readonly Rule[] = [
  ...composedRules(),
  {
    pattern: g(
      `${B}${COUNT}\\s+calendar\\s+(days?|weeks?|months?|quarters?|years?)\\s+(?:ago|back)${E}`
    ),
    read: (match, clause, ctx) => {
      const count = numberOf(match[1]);
      const unit = match[2].toLowerCase();
      const today = ctx.today;
      if (!(count > 0)) return ask("unread");
      const rule = `the calendar ${unit.replace(/s$/, "")} ${count} back from the current one`;
      if (/^d/.test(unit)) {
        const day = shiftDays(today, -count);
        return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
          rule
        ]);
      }
      if (/^w/.test(unit))
        return period(
          unitPeriod(shiftDays(today, -7 * count), "week", ctx.zone),
          clause,
          "week",
          true,
          [rule]
        );
      if (/^m/.test(unit))
        return period(
          unitPeriod(
            shiftMonths({ ...today, day: 1 }, -count),
            "month",
            ctx.zone
          ),
          clause,
          "month",
          true,
          [rule]
        );
      if (/^q/.test(unit)) {
        const index = today.year * 4 + quarterOf(today) - 1 - count;
        return quarterReading(
          (index % 4) + 1,
          Math.floor(index / 4),
          clause,
          ctx,
          true,
          rule
        );
      }
      return period(
        unitPeriod(
          { year: today.year - count, month: 1, day: 1 },
          "year",
          ctx.zone
        ),
        clause,
        "year",
        true,
        [rule]
      );
    }
  },
  {
    pattern: g(
      `${B}between\\s+${NOW}\\s+and\\s+(?:(?<clock>${CLOCK})\\s+(?:on\\s+)?(?:the\\s+)?(?<day>${DAY})|(?<day2>${DAY})(?:,?\\s+at\\s+(?<clock2>${CLOCK}))?)${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const clockRaw = groups.clock ?? groups.clock2;
      const dayRaw = groups.day ?? groups.day2;
      const upper = clockRaw
        ? clockOn(dayRaw, clockRaw, ctx)
        : { day: readDay(dayRaw ?? "today", ctx) };
      if (!isDay(upper.day)) return upper.day;
      return between(
        ctx.clock.toISOString(),
        "instant" in upper ? upper.instant : dayEnd(upper.day.civil, ctx),
        clause,
        "minute",
        ["from when this was asked"]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|since|starting|between)\\s+)?(?:this\\s+time\\s+(?<same>${DAY})|(?<clock>${CLOCK})(?:\\s+(?:on\\s+)?(?:the\\s+)?(?<cday>${DAY}))?|(?<day>${DAY})(?:,?\\s+(?:at\\s+)?(?<dclock>${CLOCK}))?|(?<ago>${AGO_PHRASE}))\\s*,?\\s*(?:until|till|to|up\\s+to|through|and)\\s+${NOW}(?:\\s+today)?${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const now = ctx.clock.toISOString();
      if (groups.same) {
        const day = readDay(groups.same, ctx);
        if (!isDay(day)) return day;
        const local = inZone(ctx.clock, ctx.zone);
        const at = localInstant(
          day.civil,
          { hour: local.hour(), minute: local.minute() },
          ctx.zone
        );
        return between(at, now, clause, "minute", [
          "from the same time of day, to when this was asked"
        ]);
      }
      const clockRaw = groups.clock ?? groups.dclock;
      if (clockRaw) {
        const start = clockOn(groups.cday ?? groups.day, clockRaw, ctx);
        if (!isDay(start.day)) return start.day;
        if (!start.clock) return ask("bare-hour");
        return between(start.instant, now, clause, "minute", [
          "to when this was asked",
          zoneRule(start.clock)
        ]);
      }
      if (groups.ago) {
        const parts = agoParts(groups.ago);
        const instant = parts && agoInstant(parts, ctx);
        if (instant)
          return between(instant.toISOString(), now, clause, "minute", [
            "to when this was asked"
          ]);
        const day = asDay(agoReading(groups.ago, clause, ctx, true), ctx);
        return sinceDay(day, clause, ctx);
      }
      const day = readDay(groups.day ?? "today", ctx);
      if (!isDay(day)) return day;
      const start = /^(?:the\s+)?end\s+of\b/i.test(groups.day ?? "")
        ? dayEnd(day.civil, ctx)
        : dayStart(day.civil, ctx);
      return between(start, now, clause, "minute", [
        dayRule(day),
        "to when this was asked"
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:(?<since>since|from)\\s+)?(?:at\\s+)?(?:exactly\\s+)?(?:this\\s+(?:(?:exact|very|same|precise)\\s+)?|the\\s+(?:(?:exact|very|precise)\\s+)?same\\s+|same\\s+)(?:time|minute|hour\\s+and\\s+minute)(?:\\s+as\\s+now)?,?\\s+(?:(?:on\\s+)?(?<same>${DAY})|(?<ago>${AGO_PHRASE})|(?:last|previous)\\s+(?<unit>week|month|year))(?![\\w/]|:\\d)|${B}(?<ago2>${AGO_PHRASE}),?\\s+at\\s+(?:this|the\\s+same)\\s+(?:time|minute)(?:\\s+of\\s+day)?(?![\\w/]|:\\d)`
    ),
    read: (match, clause, ctx) => {
      const raw = groupsOf(match);
      const groups: Record<string, string | undefined> = {
        ...raw,
        ago: raw.ago ?? raw.ago2
      };
      const unit = groups.unit?.toLowerCase();
      const day = unit
        ? {
            civil:
              unit === "week"
                ? shiftDays(ctx.today, -7)
                : shiftMonths(ctx.today, unit === "month" ? -1 : -12),
            relative: true
          }
        : groups.ago
          ? asDay(agoReading(groups.ago, clause, ctx, true), ctx)
          : readDay(groups.same ?? "", ctx);
      if (!isDay(day)) return day;
      const local = inZone(ctx.clock, ctx.zone);
      const at = localInstant(
        day.civil,
        { hour: local.hour(), minute: local.minute() },
        ctx.zone
      );
      if (!at) return ask("invalid-date");
      const rule = "at the time of day this was asked";
      return groups.since
        ? between(at, ctx.clock.toISOString(), clause, "minute", [
            rule,
            "to when this was asked"
          ])
        : between(
            at,
            new Date(Date.parse(at) + 60_000).toISOString(),
            clause,
            "minute",
            [rule]
          );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?<m>${MONTH})\\s*(?<a>\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|through|until|till|and)\\s*(?<b>\\d{1,2})(?:st|nd|rd|th)?,?\\s+(?<y>${YEAR})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const base = {
        year: Number(groups.y),
        month: monthIndex(groups.m ?? "")
      };
      const first = { ...base, day: Number(groups.a) };
      const last = { ...base, day: Number(groups.b) };
      if (!validDay(first) || !validDay(last)) return ask("invalid-date");
      return dayRange(
        { civil: first, relative: false },
        { civil: last, relative: false },
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:from\\s+)?now\\s+back\\s+to\\s+(?:(?<clock>${CLOCK})(?:\\s+(?:on\\s+)?(?:the\\s+)?(?<cday>${DAY}))?|(?<day>${DAY})(?:,?\\s+at\\s+(?<dclock>${CLOCK}))?)${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const now = ctx.clock.toISOString();
      const clockRaw = groups.clock ?? groups.dclock;
      if (clockRaw) {
        const start = clockOn(groups.cday ?? groups.day, clockRaw, ctx);
        if (!isDay(start.day)) return start.day;
        if (!start.clock) return ask("bare-hour");
        return between(start.instant, now, clause, "minute", [
          "to when this was asked",
          zoneRule(start.clock)
        ]);
      }
      const day = readDay(groups.day ?? "", ctx);
      if (!isDay(day)) return day;
      return between(dayStart(day.civil, ctx), now, clause, "minute", [
        dayRule(day),
        "to when this was asked"
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?<ago>${AGO_PHRASE}),?\\s+(?:on\\s+)?(?:this|that|the)\\s+(?:very\\s+|same\\s+|exact\\s+)?(?:date|day)${E}`
    ),
    read: (match, clause, ctx) => {
      const day = asDay(
        agoReading(groupsOf(match).ago ?? "", clause, ctx, true),
        ctx
      );
      if (!isDay(day)) return day;
      return period(
        wholeDays(day.civil, day.civil, ctx.zone),
        clause,
        "day",
        true,
        ["the same date"]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?:the\\s+)?(?<a>${DAY})${TO}(?:the\\s+)?(?<wd>${WD})\\s+(?:(?:immediately|right|directly)\\s+)?(?:following(?:\\s+(?:it|that))?|after(?:\\s+(?:it|that))?|that\\s+follows)${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const first = readDay(groups.a ?? "", ctx);
      if (!isDay(first)) return first;
      const gap =
        (weekdayIndex(groups.wd ?? "") - weekdayOf(first.civil) + 7) % 7;
      return dayRange(
        first,
        { civil: shiftDays(first.civil, gap || 7), relative: true },
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:the\\s+)?(?<edge>first|last|final)\\s+(?:(?<n>${COUNT_WORD})\\s+)?(?<unit>hours?|minutes?)\\s+of\\s+(?<day>${DAY})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const day = readDay(groups.day ?? "", ctx);
      if (!isDay(day)) return day;
      const start = dayStart(day.civil, ctx);
      const end = dayEnd(day.civil, ctx);
      if (!start || !end) return ask("invalid-date");
      const count = groups.n ? numberOf(groups.n) : 1;
      const length =
        count * UNIT_MS[/^h/i.test(groups.unit ?? "") ? "hour" : "minute"];
      return /^first$/i.test(groups.edge ?? "")
        ? between(
            start,
            new Date(Date.parse(start) + length).toISOString(),
            clause,
            "minute"
          )
        : between(
            new Date(Date.parse(end) - length).toISOString(),
            end,
            clause,
            "minute"
          );
    }
  },
  {
    pattern: g(
      `(?<!\\b(?:days?|weeks?|fortnights?|months?|quarters?|years?|hours?|minutes?|ago|today|yesterday|\\d)\\s*,?\\s*)${B}(?:up\\s+to|until|till)\\s+${NOW}${E}`
    ),
    read: (_match, clause, ctx) => {
      const start = ctx.inView?.start;
      if (!start || Date.parse(start) >= ctx.clock.getTime())
        return ask("from-when");
      return between(
        new Date(start).toISOString(),
        ctx.clock.toISOString(),
        clause,
        "minute",
        ["from the start of the range in view to when this was asked"]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:for|over|in|during|within)\\s+)?(?:the\\s+)?(?:(?:last|past|preceding|previous)\\s+)?(?<n>${COUNT_WORD}|an?)\\s*(?<unit>hours?|minutes?)\\s+(?:ending(?:\\s+at)?|leading\\s+up\\s+to|up\\s+to|until|till)\\s+(?:(?<now>${NOW})|(?:at\\s+)?(?<clock>${CLOCK})\\s+(?:on\\s+)?(?:the\\s+)?(?<day>${DAY})|(?<day2>${DAY})\\s+at\\s+(?<clock2>${CLOCK}))${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      let end = ctx.clock.toISOString();
      if (!groups.now) {
        const at = clockOn(
          groups.day ?? groups.day2,
          groups.clock ?? groups.clock2 ?? "",
          ctx
        );
        if (!isDay(at.day)) return at.day;
        if (!at.instant) return ask("bare-hour");
        end = at.instant;
      }
      const count = unitCount(groups.n);
      const unit = /^h/i.test(groups.unit ?? "") ? "hour" : "minute";
      return between(
        new Date(Date.parse(end) - count * UNIT_MS[unit]).toISOString(),
        end,
        clause,
        "minute",
        [`the ${count} ${unit}${count === 1 ? "" : "s"} up to that time`]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:for|over|in|during|within)\\s+)?(?:the\\s+)?(?:(?:last|past)\\s+)?(?<n>${COUNT_WORD}|an?|the)\\s+(?<unit>days?|weeks?|months?|years?)\\s+(?:ending(?:\\s+on)?|up\\s+to(?:\\s+and\\s+including)?)\\s+(?:the\\s+end\\s+of\\s+)?(?:the\\s+)?(?<day>${DAY})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const day = readDay(groups.day ?? "", ctx);
      if (!isDay(day)) return day;
      const count = unitCount(groups.n);
      const first = backFrom(day.civil, count, groups.unit ?? "day");
      return period(
        wholeDays(first, day.civil, ctx.zone),
        clause,
        "day",
        true,
        [
          `${count} ${(groups.unit ?? "").toLowerCase().replace(/s$/, "")}${count === 1 ? "" : "s"} ending ${dayText(day.civil)}`
        ]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:for|over|during)\\s+)?(?:the\\s+)?(?<n>${COUNT_WORD}|an?)\\s+(?<unit>days?|weeks?|months?|years?)\\s+(?:starting|beginning|commencing)\\s+(?:on\\s+|from\\s+)?(?:the\\s+)?(?<day>${DAY})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const day = readDay(groups.day ?? "", ctx);
      if (!isDay(day)) return day;
      const count = unitCount(groups.n);
      const last = forwardFrom(day.civil, count, groups.unit ?? "day");
      return period(wholeDays(day.civil, last, ctx.zone), clause, "day", true, [
        `${count} ${(groups.unit ?? "").toLowerCase().replace(/s$/, "")}${count === 1 ? "" : "s"} starting ${dayText(day.civil)}`
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:in\\s+(?<n1>${COUNT_WORD}|an?)\\s+(?<u1>days?|weeks?|months?|years?)(?!\\s+(?:ago|time|of|before|after|back)|\\s+from\\s+${TIME_AHEAD})|(?<!\\bwithin\\s+(?:the\\s+next\\s+)?)(?<n2>${COUNT_WORD}|an?)\\s+(?<u2>days?|weeks?|months?|years?)\\s+(?:from\\s+(?:now|today)|hence))${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const count = unitCount(groups.n1 ?? groups.n2);
      const unit = (groups.u1 ?? groups.u2 ?? "day").toLowerCase();
      const base = unit.replace(/s$/, "");
      const day =
        base === "day" || base === "week"
          ? shiftDays(ctx.today, count * (base === "week" ? 7 : 1))
          : shiftMonths(ctx.today, count * (base === "year" ? 12 : 1));
      return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
        `the day ${count} ${base}${count === 1 ? "" : "s"} after today`
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:(?:over|in|during|within|for)\\s+the\\s+next\\s+(?<n>${COUNT_WORD}|an?)\\s+(?<unit>days?|weeks?|months?|years?|hours?)|within\\s+(?:the\\s+next\\s+)?(?<n2>${COUNT_WORD}|an?)\\s+(?<unit2>days?|weeks?|months?|years?|hours?)\\s+(?:from|of)\\s+(?:today|now))${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const count = unitCount(groups.n ?? groups.n2);
      const base = (groups.unit ?? groups.unit2 ?? "day")
        .toLowerCase()
        .replace(/s$/, "");
      const upper =
        base === "month" || base === "year"
          ? moment(ctx.clock)
              .add(count * (base === "year" ? 12 : 1), "months")
              .toISOString()
          : new Date(ctx.clock.getTime() + count * UNIT_MS[base]).toISOString();
      return between(ctx.clock.toISOString(), upper, clause, "minute", [
        `from when this was asked, ${count} ${base}${count === 1 ? "" : "s"} forward`
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:(?:over|during|on|for|in)\\s+)?(?:the\\s+)?weekend\\s+of\\s+(?<a>\\d{1,2})\\s*(?:-|–|and|&)\\s*(?<b>\\d{1,2})\\s+(?<m>${MONTH})(?:,?\\s+(?<y>${YEAR}))?${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const month = monthIndex(groups.m ?? "");
      const year = groups.y ? Number(groups.y) : monthYear(month, ctx.today);
      const saturday = { year, month, day: Number(groups.a) };
      if (Number(groups.b) !== saturday.day + 1) return ask("unread");
      return weekendOf(saturday, clause, ctx);
    }
  },
  {
    pattern: g(
      `${B}(?:(?:over|during|on|for|in)\\s+)?(?:the\\s+)?(?:weekend\\s+ending\\s+(?:on\\s+)?(?<end>${DAY})|weekend\\s+(?:of|${CONTAINING})\\s+(?:(?:sat(?:urday)?|sun(?:day)?)\\s+)?(?<day>${DAY})${SAT_SUN})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const day = readDay(groups.end ?? groups.day ?? "", ctx);
      if (!isDay(day)) return day;
      const weekday = weekdayOf(day.civil);
      if (groups.end && weekday !== 0) return ask("weekend");
      if (weekday !== 0 && weekday !== 6) return weekendAround(day.civil);
      return weekendOf(
        weekday === 6 ? day.civil : shiftDays(day.civil, -1),
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:on|over|during)\\s+)?(?:the\\s+)?(?<nth>first|second|third|fourth|last)\\s+(?:full\\s+)?weekend\\s+(?:of|in)\\s+(?<m>${MONTH})(?:,?\\s+(?<y>${YEAR}))?${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const month = monthIndex(groups.m ?? "");
      const year = groups.y ? Number(groups.y) : monthYear(month, ctx.today);
      const saturdays = Array.from(
        { length: lastOfMonth(year, month) },
        (_day, at) => ({ year, month, day: at + 1 })
      ).filter(
        (civil) =>
          weekdayOf(civil) === 6 && civil.day < lastOfMonth(year, month)
      );
      const index = NTH_INDEX[(groups.nth ?? "").toLowerCase()];
      const saturday =
        index < 0 ? saturdays[saturdays.length - 1] : saturdays[index - 1];
      return saturday ? weekendOf(saturday, clause, ctx) : ask("invalid-date");
    }
  },
  {
    pattern: g(
      `${B}(?:(?:on|over|during|in)\\s+)?(?:the\\s+)?(?:last|past|previous|prior|preceding)\\s+(?:\\d{1,3}|${NUMBER_WORD})\\s+(?:full\\s+)?weekends${E}`
    ),
    read: () => ask("several-dates")
  },
  {
    pattern: g(
      `${B}(?:(?:on|over|during|in)\\s+)?(?:the\\s+)?(?<nth>first|last|final)\\s+(?:(?:full|whole|complete|calendar)\\s+)?(?<u>weekend|week)\\s+(?:of|in)\\s+(?:(?<y>${YEAR})|(?<rel>last|this|next)\\s+year)${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = groups.y
        ? Number(groups.y)
        : ctx.today.year +
          ({ last: -1, this: 0, next: 1 }[
            (groups.rel ?? "this").toLowerCase() as "last" | "this" | "next"
          ] ?? 0);
      const opening = /^first$/i.test(groups.nth ?? "");
      if (/^weekend$/i.test(groups.u ?? "")) {
        const jan1 = weekdayOf({ year, month: 1, day: 1 });
        const dec31 = weekdayOf({ year, month: 12, day: 31 });
        return weekendOf(
          opening
            ? { year, month: 1, day: 1 + ((6 - jan1 + 7) % 7) }
            : { year, month: 12, day: 31 - ((dec31 - 6 + 7) % 7 || 7) },
          clause,
          ctx
        );
      }
      const firstMonday =
        ((7 + weekStartIndex() - weekdayOf({ year, month: 1, day: 1 })) % 7) +
        1;
      const lastSunday =
        31 -
        ((weekdayOf({ year, month: 12, day: 31 }) - weekStartIndex() + 8) % 7);
      return ask(
        "month-week",
        opening
          ? [
              `${dayText({ year, month: 1, day: 1 })} to ${dayText({ year, month: 1, day: 7 })}`,
              `${weekdayText({ year, month: 1, day: firstMonday })} to ${weekdayText({ year, month: 1, day: firstMonday + 6 })}`
            ]
          : [
              `${dayText({ year, month: 12, day: 25 })} to ${dayText({ year, month: 12, day: 31 })}`,
              `${weekdayText({ year, month: 12, day: lastSunday - 6 })} to ${weekdayText({ year, month: 12, day: lastSunday })}`
            ]
      );
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(?:(?<before>weekend\\s+before\\s+last)|(?:last|past|previous)\\s+weekend)${SAT_SUN}${E}`
    ),
    read: (match, clause, ctx) => {
      const [saturday] = pastWeekend(ctx.today);
      return weekendOf(
        groupsOf(match).before ? shiftDays(saturday, -7) : saturday,
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `(?<!${MONTH}\\s+(?:of\\s+)?(?:the\\s+)?)(?<!\\b${WD}\\s+(?:of\\s+)?(?:the\\s+)?)${B}${LEAD}(?:the\\s+)?(?<unit>week|month|year|quarter)\\s+before\\s+(?:the\\s+)?last(?:\\s+(?:week|month|year|quarter))?${E}`
    ),
    read: (match, clause, ctx) => {
      const unit = (groupsOf(match).unit ?? "week").toLowerCase() as
        | "week"
        | "month"
        | "quarter"
        | "year";
      const [first, last] = unitDays(unit, undefined, -2, ctx.today);
      return period(
        wholeDays(first, last, ctx.zone),
        clause,
        unit === "quarter" ? "month" : unit,
        true,
        [`the ${unit} two back from the current one`]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:from\\s+)?(?<a>${WD})\\s*(?:to|until|till|through|and|-|–|&|\\+)\\s*(?<b>${WD}),?\\s+(?:of\\s+)?(?:the\\s+)?(?<rel>last|this|next|previous)\\s+week${E}|${B}(?<rel2>last|this|next|previous)\\s+week,?\\s+(?:on\\s+)?(?:from\\s+)?(?<c>${WD})\\s*(?:to|until|till|through|and|-|–|&|\\+)\\s*(?<d>${WD})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const which = (groups.rel ?? groups.rel2 ?? "this").toLowerCase();
      const weekStart = shiftDays(
        weekStartOf(ctx.today),
        7 * WEEK_OFFSETS[which]
      );
      const first = shiftDays(
        weekStart,
        weekdayOffset(weekdayIndex(groups.a ?? groups.c ?? ""))
      );
      const last = shiftDays(
        weekStart,
        weekdayOffset(weekdayIndex(groups.b ?? groups.d ?? ""))
      );
      return dayRange(
        { civil: first, relative: true },
        { civil: last, relative: true },
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:from\\s+)?(?<a>last|this|next)\\s+month\\s*(?:to|until|till|through|-|–)\\s*(?<b>last|this|next)\\s+month(?:\\s+inclusive)?${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const [first] = unitDays(
        "month",
        undefined,
        yearOffset(groups.a),
        ctx.today
      );
      const [, last] = unitDays(
        "month",
        undefined,
        yearOffset(groups.b),
        ctx.today
      );
      return countedWith(monthsPeriod(first, last, clause, ctx, "month"));
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between|in|during)\\s+)?(?<m1>${MONTH})\\s*(?:to|until|till|through|and|-|–)\\s*(?<m2>${MONTH})(?:,?\\s+(?:of\\s+)?(?<rel>last|this|next)\\s+year|\\s+(?<n>${COUNT_WORD})\\s+years?\\s+ago)${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = groups.n
        ? ctx.today.year - numberOf(groups.n)
        : ctx.today.year + yearOffset(groups.rel);
      return countedWith(
        monthsPeriod(
          { year, month: monthIndex(groups.m1 ?? "") },
          { year, month: monthIndex(groups.m2 ?? "") },
          clause,
          ctx,
          "month",
          [`the months of ${year}`]
        )
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|in|during)\\s+)?(?<m1>${MONTH})\\s*(?:to|until|till|through|-|–)\\s*(?<m2>${MONTH})(?![\\w.])(?!,?\\s*\\d)`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const firstMonth = monthIndex(groups.m1 ?? "");
      const lastMonth = monthIndex(groups.m2 ?? "");
      const lastYear = monthYear(lastMonth, ctx.today);
      const firstYear = firstMonth <= lastMonth ? lastYear : lastYear - 1;
      return monthsPeriod(
        { year: firstYear, month: firstMonth },
        { year: lastYear, month: lastMonth },
        clause,
        ctx,
        "month",
        [yearRule(lastYear)],
        true
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?:the\\s+)?(?<a>\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|until|till|through|and|-|–)\\s*(?:the\\s+)?(?<b>\\d{1,2})(?:st|nd|rd|th)?(?:\\s+inclusive)?,?\\s+(?:of\\s+)?(?<rel>this|last|next)\\s+month${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const [anchor] = unitDays(
        "month",
        undefined,
        yearOffset(groups.rel),
        ctx.today
      );
      return dayRange(
        { civil: { ...anchor, day: Number(groups.a) }, relative: true },
        { civil: { ...anchor, day: Number(groups.b) }, relative: true },
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?:the\\s+)?(?<a>${DMY}|${MDY})\\s*(?:to|until|till|through|-|–)\\s*(?:the\\s+)?(?<b>${DMY}|${MDY})(?:\\s+inclusive)?,?\\s+(?:of\\s+)?(?<rel>last|this|next)\\s+year${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = ctx.today.year + yearOffset(groups.rel);
      const inYear = { ...ctx, today: { year, month: 12, day: 31 } };
      const counted = (day: DayRead | Reading): DayRead | Reading =>
        isDay(day) ? { civil: day.civil, relative: true } : day;
      return dayRange(
        counted(readDay(groups.a ?? "", inYear)),
        counted(readDay(groups.b ?? "", inYear)),
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?!\\d{1,2}\\.\\d{2}\\s*(?:-|–|to|until|till|through)\\s*\\d{1,2}\\.\\d{2}(?![./\\d]))(?<a1>\\d{1,2})(?<sep>[/.])(?<a2>\\d{1,2})(?:[/.](?<ay>\\d{4}|\\d{2}))?\\.?\\s*(?:-|–|to|until|till|through)\\s*(?<b1>\\d{1,2})[/.](?<b2>\\d{1,2})(?:[/.](?<by>\\d{4}|\\d{2}))?\\.?(?![\\w/])`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const [a1, a2, b1, b2] = [groups.a1, groups.a2, groups.b1, groups.b2].map(
        Number
      );
      const dayFirst =
        groups.sep === "." ||
        a1 > 12 ||
        b1 > 12 ||
        /\bday[\s.-]*first\b/i.test(ctx.question ?? "")
          ? true
          : a2 > 12 || b2 > 12
            ? false
            : undefined;
      const years = (raw: string | undefined) =>
        raw ? (raw.length === 2 ? 2000 + Number(raw) : Number(raw)) : undefined;
      const read = (first: boolean): [Civil, Civil] => {
        const [startDay, startMonth, endDay, endMonth] = first
          ? [a1, a2, b1, b2]
          : [a2, a1, b2, b1];
        const endYear =
          years(groups.by) ??
          years(groups.ay) ??
          (notAfterToday(ctx.today, endMonth, endDay)
            ? ctx.today.year
            : ctx.today.year - 1);
        const startYear =
          years(groups.ay) ??
          (startMonth * 100 + startDay <= endMonth * 100 + endDay
            ? endYear
            : endYear - 1);
        return [
          { year: startYear, month: startMonth, day: startDay },
          { year: endYear, month: endMonth, day: endDay }
        ];
      };
      const options = (dayFirst === undefined ? [true, false] : [dayFirst])
        .map(read)
        .filter(([first, last]) => validDay(first) && validDay(last));
      if (!options.length) return ask("invalid-date");
      if (options.length > 1)
        return ask(
          "numeric-order",
          options.map(
            ([first, last]) => `${dayText(first)} to ${dayText(last)}`
          )
        );
      const [[first, last]] = options;
      return dayRange(
        { civil: first, relative: false },
        { civil: last, relative: false },
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?<c1>${CLOCK})\\s+(?:on\\s+)?(?:the\\s+)?(?<d1>${DAY})${TO}(?<c2>${CLOCK})(?:\\s+(?:on\\s+)?(?:the\\s+)?(?:(?<next>${NEXT_DAY})|(?<d2>${DAY})))?${E}`
    ),
    read: (match, clause, ctx) => clockSpan(groupsOf(match), clause, ctx)
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(?<d1>${DAY}),?\\s+(?:at\\s+)?(?<c1>${CLOCK})${TO}(?:the\\s+)?(?<d2>${DAY}),?\\s+(?:at\\s+)?(?<c2>${CLOCK})${E}`
    ),
    read: (match, clause, ctx) => clockSpan(groupsOf(match), clause, ctx)
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(?<d1>${DAY}),?\\s+(?:(?:from|between|at)\\s+)?(?<c1>${CLOCK_START})${TO}(?<c2>${CLOCK})(?:\\s+(?:on\\s+)?(?:the\\s+)?(?:(?<next>${NEXT_DAY})|(?<d2>${DAY})))?${E}`
    ),
    read: (match, clause, ctx) => clockSpan(groupsOf(match), clause, ctx, true)
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?<c1>${CLOCK_START})${TO}(?<c2>${CLOCK})(?:\\s+(?<next>${NEXT_DAY}))?,?\\s+(?:on\\s+)?(?:the\\s+)?(?<d1>${DAY})${E}`
    ),
    read: (match, clause, ctx) => clockSpan(groupsOf(match), clause, ctx)
  },
  {
    pattern: g(
      `${B}(?<w>after|since|from|starting(?:\\s+(?:at|from))?|before|until|till|by|up\\s+to)\\s+(?<c>${CLOCK})(?:\\s+(?:sharp|exactly))?(?:\\s+(?:on\\s+)?(?:the\\s+)?(?<d>${DAY}))?${CLOCK_END}${E}|${B}${LEAD}(?:the\\s+)?(?<d2>${DAY}),?\\s+(?<w2>after|since|from|before|until|till|by)\\s+(?<c2>${CLOCK})${CLOCK_END}${E}|${B}(?<w3>after|since|from|before|until|till|by)\\s+(?:the\\s+)?(?<d3>${DAY}),?\\s+at\\s+(?<c3>${CLOCK})${CLOCK_END}${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const word = (groups.w ?? groups.w2 ?? groups.w3 ?? "").toLowerCase();
      const dayRaw = groups.d ?? groups.d2 ?? groups.d3;
      const since = /^since/.test(word);
      if (!dayRaw && !since) return ask("clock-day");
      const at = clockOn(dayRaw, groups.c ?? groups.c2 ?? groups.c3 ?? "", ctx);
      if (!isDay(at.day)) return at.day;
      if (!at.clock) return ask("bare-hour");
      const rule = zoneRule(at.clock);
      if (since)
        return between(at.instant, ctx.clock.toISOString(), clause, "minute", [
          "to when this was asked",
          rule
        ]);
      if (
        word === "from" &&
        ONE_RECORD_RE.test((ctx.question ?? "").slice(0, match.index))
      )
        return pointOnDay(at.day, at.clock, clause, ctx);
      if (/^(?:after|from|starting)/.test(word))
        return between(
          at.instant,
          dayEnd(at.day.civil, ctx),
          clause,
          "minute",
          ["to the end of that day", rule]
        );
      const end = at.clock.midnight
        ? dayEnd(at.day.civil, ctx)
        : word === "before" || at.clock.second === undefined
          ? at.instant
          : at.instant && new Date(Date.parse(at.instant) + 1000).toISOString();
      return between(dayStart(at.day.civil, ctx), end, clause, "minute", [
        "from the start of that day",
        rule
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:at\\s+)?(?<c>${CLOCK})(?:\\s+(?:sharp|exactly))?\\s+(?:(?:on|at)\\s+)?(?:the\\s+)?(?<d>${DAY})${E}|${B}${LEAD}(?:the\\s+)?(?<d2>${DAY}),?\\s+at\\s+(?<c2>${CLOCK})\\s+(?:sharp|exactly)${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const dayRaw = groups.d ?? groups.d2 ?? "";
      const clock = readClock(groups.c ?? groups.c2 ?? "");
      const opening =
        clock?.midnight &&
        /^(?:the\s+)?(?:start|beginning)\s+of\b/i.test(dayRaw);
      return pointOnDay(
        readDay(dayRaw, ctx),
        opening
          ? {
              hour: 0,
              minute: 0,
              ...(clock.offset !== undefined ? { offset: clock.offset } : {})
            }
          : clock,
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:since|from)\\s+(?<y>${YEAR})(?:\\s+onwards?)?(?!\\s*(?:to|until|till|through|thru|-|–|and)\\s*\\d)${E}`
    ),
    read: (match, clause, ctx) => {
      const year = Number(groupsOf(match).y);
      const first = { year, month: 1, day: 1 };
      return /^from\b/i.test(clause) && !/\bonwards?$/i.test(clause)
        ? fromPeriod(
            period(unitPeriod(first, "year", ctx.zone), clause, "year", false),
            roleAt(match, ctx),
            clause,
            ctx
          )
        : sinceDay({ civil: first, relative: false }, clause, ctx);
    }
  },
  {
    pattern: g(
      `${B}(?<w>in|during|since|for|from)\\s+['’](?<y>\\d{2})(?![\\w'’])`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = 2000 + Number(groups.y);
      if (/^(?:since|from)$/i.test(groups.w ?? ""))
        return sinceDay(
          { civil: { year, month: 1, day: 1 }, relative: false },
          clause,
          ctx
        );
      return period(
        unitPeriod({ year, month: 1, day: 1 }, "year", ctx.zone),
        clause,
        "year",
        false,
        [`'${groups.y} read as ${year}`]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during|throughout)\\s+)?the\\s+(?<c>19|20)?(?<d>\\d)0['’]?s\\b`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const digit = Number(groups.d);
      const century = groups.c
        ? Number(groups.c) * 100
        : digit >= 3
          ? 1900
          : digit <= 1
            ? 2000
            : undefined;
      if (century === undefined) return ask("unread");
      const first = century + digit * 10;
      return monthsPeriod(
        { year: first, month: 1 },
        { year: first + 9, month: 12 },
        clause,
        ctx,
        "year",
        [`the ten years ${first} to ${first + 9}`]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during)\\s+)?(?<y>(?:19|20)\\d{2})-(?<m>0[1-9]|1[0-2])(?![-\\d\\w])`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = Number(groups.y);
      const month = Number(groups.m);
      return monthsPeriod(
        { year, month },
        { year, month },
        clause,
        ctx,
        "month"
      );
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(?:H(?<h>[12])|(?<h2>[12])H|(?<w>first|second|1st|2nd)\\s+half(?:\\s+of)?)\\s*(?:(?<y>${YEAR})|(?:of\\s+)?(?<rel>last|this|next)\\s+year)?${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const half = Number(
        groups.h ??
          groups.h2 ??
          (/^(?:first|1st)$/i.test(groups.w ?? "") ? 1 : 2)
      );
      if (!groups.y && !groups.rel && groups.w) return ask("part-of-period");
      const year = groups.y
        ? Number(groups.y)
        : groups.rel
          ? ctx.today.year + yearOffset(groups.rel)
          : half === 1 || ctx.today.month >= 7
            ? ctx.today.year
            : ctx.today.year - 1;
      return countedWith(
        monthsPeriod(
          { year, month: half === 1 ? 1 : 7 },
          { year, month: half === 1 ? 6 : 12 },
          clause,
          ctx,
          "month",
          [`${half === 1 ? "January to June" : "July to December"} ${year}`]
        ),
        groups.rel !== undefined
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during)\\s+)?(?<y>${YEAR})\\s*[-\\s]?\\s*Q(?<q>[1-4])${E}|${B}${LEAD}(?:the\\s+)?(?:Q(?<q2>[1-4])|(?<w>first|second|third|fourth|1st|2nd|3rd|4th|final|last)\\s+quarter)\\s+(?:of\\s+)?(?<rel>last|this|next)\\s+year${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const quarter = groups.q
        ? Number(groups.q)
        : groups.q2
          ? Number(groups.q2)
          : QUARTER_WORDS[(groups.w ?? "").toLowerCase()];
      const year = groups.y
        ? Number(groups.y)
        : ctx.today.year + yearOffset(groups.rel);
      return quarterReading(quarter, year, clause, ctx, !groups.y);
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during)\\s+)?(?:the\\s+)?(?<!\\b(?:last|this|next|previous|past|a|one|per|each|every|that|first|second|third|fourth|same)\\s+)(?:iso\\s+)?week\\s*(?:no\\.?|number|#)?\\s*(?<n>\\d{1,2})(?:\\s+(?:of|in)\\s+(?:(?<y>${YEAR})|(?:the\\s+)?(?<rel>last|this|next|current|previous)\\s+year)|,?\\s+(?<y2>${YEAR})|(?!\\s*(?:days?|weeks?|hours?)\\b))${E}|${B}(?<y3>${YEAR})-?W(?<n2>\\d{2})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const week = Number(groups.n ?? groups.n2);
      const written = groups.y ?? groups.y2 ?? groups.y3;
      const mondayIn = (year: number) =>
        moment.utc().isoWeekYear(year).isoWeek(week).isoWeekday(1);
      let monday = mondayIn(
        written ? Number(written) : ctx.today.year + yearOffset(groups.rel)
      );
      if (
        !written &&
        !groups.rel &&
        monday.isAfter(
          moment.utc([ctx.today.year, ctx.today.month - 1, ctx.today.day])
        )
      )
        monday = mondayIn(ctx.today.year - 1);
      if (week < 1 || week > 53 || monday.isoWeek() !== week)
        return ask("invalid-date");
      const first = {
        year: monday.year(),
        month: monday.month() + 1,
        day: monday.date()
      };
      return period(
        wholeDays(first, shiftDays(first, 6), ctx.zone),
        clause,
        "week",
        !written && groups.rel !== undefined,
        [`ISO week ${week}, Monday to Sunday`]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during)\\s+)?(?<rel>last|this|next)\\s+year,?\\s+(?:on|in)\\s+(?:the\\s+)?(?<d>${DMY}|${MDY})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = ctx.today.year + yearOffset(groups.rel);
      const day = readDay(groups.d ?? "", {
        ...ctx,
        today: { year, month: 12, day: 31 }
      });
      if (!isDay(day)) return day;
      return period(
        wholeDays(day.civil, day.civil, ctx.zone),
        clause,
        "day",
        true,
        [dayText(day.civil)]
      );
    }
  },
  {
    pattern: g(
      `${B}(?<n>${COUNT_WORD})\\s+years?\\s+ago,?\\s+(?:in|during)\\s+(?<m>${MONTH})${E}|${B}(?<!\\d(?:st|nd|rd|th)?\\s+(?:of\\s+)?)(?:(?:in|during|on)\\s+)?(?:the\\s+month\\s+of\\s+)?(?<m2>${MONTH})\\s+(?:of\\s+)?(?:the\\s+)?year\\s+before\\s+last${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = groups.n
        ? ctx.today.year - numberOf(groups.n)
        : ctx.today.year - 2;
      const month = monthIndex(groups.m ?? groups.m2 ?? "");
      return countedWith(
        monthsPeriod({ year, month }, { year, month }, clause, ctx, "month", [
          `${monthTitle(month)} of ${year}`
        ])
      );
    }
  },
  ...lateCoverageRules()
];

function instantToClockRules(): Rule[] {
  return [
    {
      pattern: g(
        `${B}(?:(?<lead>from|between)\\s+)?(?<i>${INSTANT})\\s*(?<j>to|until|till|through|-|–|and)\\s*(?<c>\\d{2}:\\d{2}(?::\\d{2})?(?:${ZONE})?)(?:\\s+(?:on\\s+)?(?:the\\s+)?same\\s+day)?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        if (
          /^and$/i.test(groups.j ?? "") &&
          !/^between$/i.test(groups.lead ?? "")
        )
          return undefined;
        const from = instantIn(groups.i ?? "", ctx);
        const clock = readClock(groups.c ?? "");
        const day = readDay((groups.i ?? "").slice(0, 10), ctx);
        if (!from || !clock || !isDay(day)) return ask("invalid-date");
        const to = localInstant(day.civil, clock, ctx.zone);
        const seconds = clock.second !== undefined;
        if (!seconds && !zoned(clock)) {
          const start = readClock((groups.i ?? "").slice(11), true);
          return start && !zoned(start)
            ? clockPeriod(
                clause,
                day.civil,
                start,
                undefined,
                clock,
                ctx,
                false,
                [dayRule(day)]
              )
            : between(
                from.instant,
                to,
                clause,
                from.seconds ? "second" : "minute",
                [zoneRule(start)]
              );
        }
        return between(
          from.instant,
          to &&
            new Date(Date.parse(to) + (seconds ? 1000 : 60_000)).toISOString(),
          clause,
          from.seconds || seconds ? "second" : "minute",
          [
            `the end instant is included, through the end of its ${seconds ? "second" : "minute"}`
          ]
        );
      }
    }
  ];
}

/** After an opening "March" or "Jan": a name, a verb, a list or another date. */
const OPENING_MONTH_STOP = new RegExp(
  `^\\.?\\s+(?:(?:is|isn['’]t|was|wasn['’]t|were|are|am|be|been|has|had|have|will|would|can|could|should|shall|may|might|must|said|says|told|tells|sent|sends|rang|rings|went|goes|came|comes|got|gets|took|takes|gave|gives|made|makes|left|met|meets|saw|sees|knew|knows|thought|thinks|wrote|writes|spoke|speaks|asks|wants|needs|likes|loves|lives|works|[a-z]+ed|and|or|nor|last|this|next|of|ago|back|before|after|${MONTH}|${WD})(?![\\w'’])|the\\s+\\d|(?:to|thru|through|until|till|plus)\\s+${TIME_AHEAD}|${COUNT_WORD}\\s+years?\\b)|\\b(?:yesterday|today|tonight|tomorrow|ago|weeks?|weekends?|fortnights?|months?|quarters?|years?|${WD}|${MONTH})(?![\\w'’])`,
  "i"
);

function lateCoverageRules(): Rule[] {
  return [
    {
      pattern: g(`${B}since\\s+(?<ago>${AGO_PHRASE})${E}`),
      read: (match, clause, ctx) => {
        const raw = groupsOf(match).ago ?? "";
        const parts = agoParts(raw);
        const instant = parts && agoInstant(parts, ctx);
        if (instant)
          return between(
            instant.toISOString(),
            ctx.clock.toISOString(),
            clause,
            "minute",
            ["to when this was asked"]
          );
        return sinceDay(
          asDay(agoReading(raw, clause, ctx, true), ctx),
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `(?<!\\d(?:st|nd|rd|th)?\\s+(?:of\\s+)?)${B}(?:(?:in|during|for)\\s+)?(?<m>${MONTH})\\s*['’](?<y>\\d{2})(?![\\w'’])`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const year = 2000 + Number(groups.y);
        const month = monthIndex(groups.m ?? "");
        return monthsPeriod(
          { year, month },
          { year, month },
          clause,
          ctx,
          "month",
          [`'${groups.y} read as ${year}`]
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:from|between)\\s+)?(?:the\\s+)?(?<a>${DAY})${TO}(?:the\\s+)?(?<b>${DAY})(?:\\s+inclusive)?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const [first, last] = twoDays(groups.a ?? "", groups.b ?? "", ctx);
        return dayRange(first, last, clause, ctx);
      }
    },
    {
      pattern: g(
        `${B}(?<w>since|starting(?:\\s+(?:on|from))?|from)\\s+(?:the\\s+)?(?<d>${DAY})(?<on>\\s+onwards?|\\s+on(?=\\s*(?:$|[,;?!(]|\\.(?:\\s|$))))?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const day = readDay(groups.d ?? "", ctx);
        const onward =
          groups.on !== undefined &&
          (/onward/i.test(groups.on) ||
            !ctx.typedAfter ||
            /^\s*(?:$|[,;?!(]|\.(?:\s|$))/.test(
              ctx.typedAfter(match.index + match[0].length)
            ));
        const reading =
          !isDay(day) || !/^from$/i.test(groups.w ?? "") || onward
            ? sinceDay(day, clause, ctx)
            : fromPeriod(
                period(
                  wholeDays(day.civil, day.civil, ctx.zone),
                  clause,
                  "day",
                  day.relative,
                  [dayRule(day)],
                  day.inferred !== undefined
                ),
                roleAt(match, ctx),
                clause,
                ctx
              );
        return groups.on && !onward && reading.kind === "range"
          ? {
              kind: "range",
              value: { ...reading.value, unused: groups.on.length }
            }
          : reading;
      }
    },
    {
      pattern: g(
        `${B}(?<!\\bday\\s)(?<!\\b(?:came|come|comes|went|go|goes|got|get|gets|put|been|going|coming|gone|went)\\s+)(?<w>until|till|up\\s+(?:to|until|till)(?:\\s+and\\s+including)?|through|before|prior\\s+to|by|no\\s+later\\s+than|as\\s+of)\\s+(?:the\\s+)?(?<d>${DAY})(?:\\s+inclusive)?${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        return untilDay(
          groups.w ?? "",
          readDay(groups.d ?? "", ctx),
          clause,
          ctx
        );
      }
    },
    {
      pattern: g(
        `${B}(?<!\\bweek\\s+(?:of|commencing|beginning|starting|${CONTAINING})\\s+(?:on\\s+)?(?:the\\s+)?)${LEAD}(?:the\\s+)?(?<d>${YEAR_REL_DAY}|${REL_MONTH_DAY}|${NTH_WD}|${EDGE_DAY}|${WEEK_WD})${E}`
      ),
      read: (match, clause, ctx) => {
        const day = readDay(groupsOf(match).d ?? "", ctx);
        if (!isDay(day)) return day;
        return period(
          wholeDays(day.civil, day.civil, ctx.zone),
          clause,
          "day",
          day.relative,
          [dayRule(day)],
          day.inferred !== undefined
        );
      }
    },
    {
      pattern: g(
        `(?<!\\b(?:of|to|from|with|for|by|named|called|and|or|last|this|next|coming|upcoming|since|until|till|in|during|before|after|through|thru|on)\\s+)(?<!\\d(?:st|nd|rd|th)?\\s*)${B}(?:(?<m>jan|mar|apr|january|march|april|june|august)\\.?${ALONE_AFTER}|(?<m3>jan|mar|apr|january|march|april|june|august)\\.?(?=\\s+[a-z])|(?<m2>feb|jun|jul|aug|sept?|oct|nov|dec|february|july|september|october|november|december)(?![\\w'’])(?!\\.?,?\\s*(?:\\d|the\\s+\\d|[-–/&+]|(?:last|this|next|of|ago|back|before|after)\\b|(?:to|thru|through|until|till|and|or|plus)\\s+${TIME_AHEAD}|${COUNT_WORD}\\s+years?\\b)))`
      ),
      read: (match, clause, ctx) => {
        const openingMonth = groupsOf(match).m3;
        if (openingMonth !== undefined) {
          const question = ctx.question ?? "";
          if (
            /^(?:April|June|August)$/.test(openingMonth) ||
            question.search(/[a-z\d]/i) !== match.index
          )
            return undefined;
          const after = question.slice(match.index + match[0].length);
          if (/^\.?\s+[A-Z]/.test(after) || OPENING_MONTH_STOP.test(after))
            return undefined;
        }
        const raw =
          groupsOf(match).m ?? openingMonth ?? groupsOf(match).m2 ?? "";
        if (/^(?:April|June|August)$/.test(raw) && !ctx.after)
          return ask("unread");
        const month = monthIndex(raw);
        const carried = ctx.after
          ? laterYear(ctx.after, ctx.today, month)
          : undefined;
        const year = carried ?? monthYear(month, ctx.today);
        return monthsPeriod(
          { year, month },
          { year, month },
          clause,
          ctx,
          "month",
          carried === undefined ? [yearRule(year)] : [],
          carried === undefined
        );
      }
    }
  ];
}

function clockSpan(
  groups: Record<string, string | undefined>,
  clause: string,
  ctx: Context,
  dayFirst = false
): Reading {
  const first = readDay(groups.d1 ?? "", ctx);
  if (!isDay(first)) return first;
  let lastDay: Civil | undefined;
  if (groups.next) lastDay = shiftDays(first.civil, 1);
  else if (groups.d2) {
    const second = readDay(
      groups.d2,
      endAfter(ctx, groups.d1 ?? "", first.civil)
    );
    if (!isDay(second)) return second;
    lastDay = second.civil;
    if (dayFirst && stamp(lastDay) - stamp(first.civil) > 86_400_000)
      return ask("several-dates", [dayText(first.civil), dayText(lastDay)]);
  }
  const before = (ctx.question ?? "").slice(
    0,
    Math.max(
      0,
      (ctx.question ?? "").toLowerCase().indexOf(clause.toLowerCase())
    )
  );
  if (
    /\s(?:and|&)\s/i.test(clause) &&
    !/\bbetween\b/i.test(clause) &&
    !/\bbetween\s+(?:the\s+)?$/i.test(before)
  )
    return ask("several-dates", [
      `${(groups.c1 ?? "").trim()} on ${dayText(first.civil)}`,
      `${(groups.c2 ?? "").trim()} on ${dayText(lastDay ?? first.civil)}`
    ]);
  const [from, to] = clockPair(
    groups.c1 ?? "",
    groups.c2 ?? "",
    !lastDay || stamp(lastDay) === stamp(first.civil)
  );
  if (!from || !to) return ask("bare-hour");
  return clockPeriod(
    clause,
    first.civil,
    from,
    lastDay,
    to.midnight && !lastDay ? { ...to, hour: 0, minute: 0 } : to,
    ctx,
    first.relative,
    [dayRule(first)]
  );
}

const yearsBack = (said: string): number =>
  /\bbefore\s+last\b/i.test(said)
    ? 2
    : unitCount(
        regExp(`^(an?|${COUNT_WORD})\\s+(?:years?|yrs?)\\b`, "i").exec(
          said
        )?.[1]
      );

/** The range in view in local time, its end exclusive, at the precision its edges allow. */
function viewEdges(view: ContextRange, zone: string) {
  const start = inZone(view.start, zone);
  const end = inZone(shifted(view.end, 1), zone);
  const precision: Precision = [start, end].every(
    (edge) => edge.format("HH:mm:ss.SSS") === "00:00:00.000"
  )
    ? "day"
    : [start, end].some((edge) => edge.format("ss.SSS") !== "00.000")
      ? "second"
      : "minute";
  return { start, end, precision };
}

/** The range in view, or the current day, week, month or quarter, a year back. */
function yearBackRules(): Rule[] {
  const back = `(?:(?:of|in|from|during)\\s+)?(?<back>${YEAR_BACK})`;
  return [
    {
      pattern: g(
        `${B}(?:(?:the\\s+)?(?:same|corresponding|equivalent|comparable)|this)\\s+(?:(?:time|date)\\s+)?(?:period|range|window|time\\s*frame|span|dates)\\s+${back}${E}`
      ),
      read: (match, clause, ctx) => {
        const years = yearsBack(groupsOf(match).back ?? "");
        if (!ctx.inView || !(years >= 1)) return ask("vague-period");
        const { start, end, precision } = viewEdges(ctx.inView, ctx.zone);
        return period(
          {
            lower: start.subtract(years, "years").toISOString(),
            upper: end.subtract(years, "years").toISOString()
          },
          clause,
          precision,
          false,
          [
            `the range in view, ${years === 1 ? "one year" : `${years} years`} back`
          ]
        );
      }
    },
    {
      pattern: g(
        `${B}(?:(?:(?:the\\s+)?same|this)\\s+(?<unit>day|date|week|month|quarter|qtr)|today)\\s+${back}${E}`
      ),
      read: (match, clause, ctx) => {
        const groups = groupsOf(match);
        const years = yearsBack(groups.back ?? "");
        if (!(years >= 1)) return ask("unread");
        const day = shiftMonths(ctx.today, -12 * years);
        const unit = (groups.unit ?? "day").toLowerCase();
        const counted = `${years === 1 ? "one year" : `${years} years`} back`;
        if (unit === "week") {
          const first = weekStartOf(day);
          return period(
            wholeDays(first, shiftDays(first, 6), ctx.zone),
            clause,
            "week",
            true,
            [
              `the week holding ${dayText(day)}, ${counted}; weeks start on ${weekStartName()}`
            ]
          );
        }
        if (unit === "month")
          return period(
            unitPeriod(day, "month", ctx.zone),
            clause,
            "month",
            true,
            [`the same month ${counted}`]
          );
        if (unit === "quarter" || unit === "qtr") {
          const quarter = Math.ceil(day.month / 3);
          const first = { year: day.year, month: quarter * 3 - 2, day: 1 };
          const last = {
            year: day.year,
            month: quarter * 3,
            day: lastOfMonth(day.year, quarter * 3)
          };
          return period(
            wholeDays(first, last, ctx.zone),
            clause,
            "month",
            true,
            [`quarter ${quarter} of ${day.year}, its three calendar months`]
          );
        }
        return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
          `the same day ${counted}`
        ]);
      }
    }
  ];
}

/** The period as long as the range in view that ends where it starts. */
const periodBeforeRule: Rule = {
  pattern: g(
    `${B}(?<!\\b(?:his|her|my|their|your|its|our|whose)\\s+)(?<!['’]s\\s+)(?:(?:the\\s+)?(?:previous|prior|preceding|last)\\s+(?:(?:time|date)\\s+)?(?:period|range|window|time\\s*frame)|the\\s+(?:(?:time|date)\\s+)?(?:period|range|window|time\\s*frame)\\s+before(?<last>\\s+last)?)(?!\\s+of\\b)${E}`
  ),
  read: (match, clause, ctx) => {
    if (!ctx.inView) return ask("vague-period");
    const steps = groupsOf(match).last ? 2 : 1;
    const { start, end, precision } = viewEdges(ctx.inView, ctx.zone);
    const rule =
      steps === 2
        ? "two lengths of the range in view, before it"
        : "as long as the range in view, ending where it starts";
    if (precision === "day") {
      const first = {
        year: start.year(),
        month: start.month() + 1,
        day: start.date()
      };
      const days =
        (stamp({ year: end.year(), month: end.month() + 1, day: end.date() }) -
          stamp(first)) /
        86_400_000;
      return period(
        wholeDays(
          shiftDays(first, -days * steps),
          shiftDays(first, -days * (steps - 1) - 1),
          ctx.zone
        ),
        clause,
        "day",
        false,
        [rule]
      );
    }
    const length = end.valueOf() - start.valueOf();
    return period(
      {
        lower: shifted(start.toISOString(), -length * steps),
        upper: shifted(start.toISOString(), -length * (steps - 1))
      },
      clause,
      precision,
      false,
      [rule]
    );
  }
};

const RULES: readonly Rule[] = [
  ...yearBackRules(),
  periodBeforeRule,
  {
    pattern: g(
      `${B}(?:on\\s+)?(?:the\\s+)?(?<wd>${WD})\\s+of\\s+the\\s+week\\s+(?:that\\s+is\\s+)?(?<n>${COUNT_WORD})\\s+weeks?\\s+(?<dir>from\\s+(?:now|today)|ahead|hence|later|ago|back|earlier)${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const count = unitCount(groups.n);
      if (!(count >= 1)) return ask("unread");
      const sign = /^(?:ago|back|earlier)$/i.test(groups.dir ?? "") ? -1 : 1;
      const week = weekStartOf(shiftDays(ctx.today, sign * 7 * count));
      const day = shiftDays(
        week,
        (weekdayIndex(groups.wd ?? "") - weekStartIndex() + 7) % 7
      );
      return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
        `that day of the week ${count} week${count === 1 ? "" : "s"} ${sign > 0 ? "ahead" : "back"}`
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:the\\s+)?(?<nth>first|second|third|last|final|1st|2nd|3rd)\\s+ten[\\s-]day\\s+(?:period|block|stretch|part)\\s+(?:of|in)\\s+(?<m>${MONTH})(?:,?\\s+(?<y>${YEAR}))?${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const month = monthIndex(groups.m ?? "");
      const year = groups.y ? Number(groups.y) : monthYear(month, ctx.today);
      const third = /^(?:first|1st)$/i.test(groups.nth ?? "")
        ? 0
        : /^(?:second|2nd)$/i.test(groups.nth ?? "")
          ? 1
          : 2;
      const first = { year, month, day: third * 10 + 1 };
      const last = {
        year,
        month,
        day: third === 2 ? lastOfMonth(year, month) : third * 10 + 10
      };
      return period(wholeDays(first, last, ctx.zone), clause, "day", false, [
        "that ten-day period of the month"
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:the\\s+)?(?:day\\s+(?<n>\\d{1,3})|(?<o>\\d{1,3})(?:st|nd|rd|th)\\s+day)\\s+(?:of|in)\\s+(?:the\\s+year\\s+)?(?<y>${YEAR})${E}`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const year = Number(groups.y);
      const index = Number(groups.n ?? groups.o);
      const day = shiftDays({ year, month: 1, day: 1 }, index - 1);
      if (index < 1 || day.year !== year) return ask("invalid-date");
      return period(wholeDays(day, day, ctx.zone), clause, "day", false, [
        "that day counted from the start of the year"
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during|for|over)\\s+)?(?:(?:(?:the|this)\\s+)?(year|month|week|quarter|half)\\s+to\\s+date|so\\s+far\\s+(?:this|the)\\s+(year|month|week|quarter|half)|(?:this|the\\s+current)\\s+(year|month|week|quarter|half)\\s+so\\s+far|earlier\\s+this\\s+(year|month|week|quarter|half)|so\\s+far\\s+(today)|(today)\\s+so\\s+far)\\b(?:,?\\s+from\\s+(?:the\\s+)?(?:${WD}|(?:start|beginning)\\s+of\\s+(?:the|this)\\s+(?:week|month|year|quarter))\\s+(?:up\\s+to|until|till|to)\\s+(?:right\\s+)?now\\b)?(?:,?\\s+(?:through|thru|up\\s+to(?:\\s+and\\s+including)?|until|till|to)\\s+(?<end>yesterday|today))?`
    ),
    read: (match, clause, ctx) => {
      const end = match.groups?.end;
      if (end && match[1] && !(match[5] ?? match[6])) {
        const lower = unitStart(
          match[1].toLowerCase() as
            | "week"
            | "month"
            | "quarter"
            | "half"
            | "year",
          ctx
        );
        const last = /^today$/i.test(end)
          ? ctx.today
          : shiftDays(ctx.today, -1);
        const upper = wholeDays(last, last, ctx.zone)?.upper;
        return lower && upper && lower < upper
          ? period({ lower, upper }, clause, "day", true, [
              `from the start of this ${match[1].toLowerCase()} to the end of ${end.toLowerCase()}`
            ])
          : ask("from-when");
      }
      if (match[5] ?? match[6])
        return between(
          dayStart(ctx.today, ctx),
          ctx.clock.toISOString(),
          clause,
          "minute",
          ["from the start of today to when this was asked"]
        );
      const unit = (
        match[1] ??
        match[2] ??
        match[3] ??
        match[4]
      ).toLowerCase() as "week" | "month" | "quarter" | "half" | "year";
      const lower = unitStart(unit, ctx);
      return period(
        lower ? { lower, upper: ctx.clock.toISOString() } : undefined,
        clause,
        "minute",
        true,
        [`from the start of this ${unit} to when this was asked`]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:from|(?:starting|beginning|commencing)(?:\\s+(?:at|from))?)\\s+(${INSTANT})\\s*(?:to|until|till|through|thru|up\\s+(?:to|until|till))\\s+(?:right\\s+)?now${E}`
    ),
    read: (match, clause, ctx) => {
      const from = instantIn(match[1], ctx);
      if (!from) return ask("invalid-date");
      if (from.instant > ctx.clock.toISOString())
        return ask("backwards", [`from now to ${match[1]}`]);
      return period(
        { lower: from.instant, upper: ctx.clock.toISOString() },
        clause,
        from.seconds ? "second" : "minute",
        true,
        ["from the time named to when this was asked"]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:${RANGE_OPENER}\\s+)?(${INSTANT})(?:${TO}|\\s*,?\\s*${CLOSING_AND}\\s+)(${INSTANT})${E}`
    ),
    read: (match, clause, ctx) => {
      const zone = INSTANT_ZONE_RE.exec(match[2])?.[0];
      // A zone said after a clock range holds for both ends of that range.
      const shared = zone !== undefined && !INSTANT_ZONE_RE.test(match[1]);
      const from = instantIn(shared ? `${match[1]}${zone}` : match[1], ctx);
      const to = instantIn(match[2], ctx);
      if (!from || !to) return ask("invalid-date");
      const plain = !to.seconds && (shared || !zone);
      if (plain ? to.instant <= from.instant : to.instant < from.instant)
        return ask("backwards", [`from ${match[2]} to ${match[1]}`]);
      if (plain)
        return period(
          { lower: from.instant, upper: to.instant },
          clause,
          from.seconds ? "second" : "minute",
          false
        );
      const step = writtenStep(to, from.fraction !== undefined && !from.padded);
      const unit =
        step < 1000
          ? "written fraction of a second"
          : step === 1000
            ? "second"
            : "minute";
      return period(
        {
          lower: from.instant,
          upper: new Date(Date.parse(to.instant) + step).toISOString()
        },
        clause,
        from.seconds || to.seconds ? "second" : "minute",
        false,
        [`the end instant is included, through the end of its ${unit}`]
      );
    }
  },
  ...instantToClockRules(),
  ...COVERAGE_RULES,
  {
    pattern: g(`${B}(?:(?:at|on)\\s+)?(${INSTANT})${E}`),
    read: (match, clause, ctx) => {
      const at = readInstant(match[1]);
      if (!at) return ask("invalid-date");
      if (!at.instant) {
        const day = readDay(match[1].slice(0, 10), ctx);
        return pointOnDay(
          day,
          readClock(match[1].slice(11, 19), true),
          clause,
          ctx
        );
      }
      return period(
        {
          lower: at.instant,
          upper: new Date(
            Date.parse(at.instant) + writtenStep(at)
          ).toISOString()
        },
        clause,
        at.seconds ? "second" : "minute",
        false
      );
    }
  },
  {
    pattern: g(
      `${B}(?:from|between)\\s+(${CLOCK})\\s+(?:on\\s+)?(?:the\\s+)?(${DAY})${TO}(${CLOCK})\\s+(?:on\\s+)?(?:the\\s+)?(${DAY})${E}`
    ),
    read: (match, clause, ctx) => {
      const [first, last] = twoDays(match[2], match[4], ctx);
      const from = readClock(match[1]);
      const to = readClock(match[3]);
      if (!isDay(first)) return first;
      if (!isDay(last)) return last;
      if (!from || !to) return ask("bare-hour");
      return clockPeriod(
        clause,
        first.civil,
        from,
        last.civil,
        to,
        ctx,
        first.relative,
        [dayRule(first)]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:from|between)\\s+(?:the\\s+)?(${DAY}),?\\s+(?:at\\s+)?(${CLOCK})${TO}(?:the\\s+)?(${DAY}),?\\s+(?:at\\s+)?(${CLOCK})${E}`
    ),
    read: (match, clause, ctx) => {
      const [first, last] = twoDays(match[1], match[3], ctx);
      const from = readClock(match[2]);
      const to = readClock(match[4]);
      if (!isDay(first)) return first;
      if (!isDay(last)) return last;
      if (!from || !to) return ask("bare-hour");
      return clockPeriod(
        clause,
        first.civil,
        from,
        last.civil,
        to,
        ctx,
        first.relative,
        [dayRule(first)]
      );
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(${DAY}),?\\s+(?:(?:from|between)\\s+)?(${CLOCK_START})${TO}(${CLOCK})${E}`
    ),
    read: (match, clause, ctx) => {
      const day = readDay(match[1], ctx);
      const [from, to] = clockPair(match[2], match[3]);
      if (!isDay(day)) return day;
      if (!from || !to) return ask("bare-hour");
      return clockPeriod(
        clause,
        day.civil,
        from,
        undefined,
        to,
        ctx,
        day.relative,
        [dayRule(day)]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:from|between)\\s+(${CLOCK_START})${TO}(${CLOCK}),?\\s+(?:on\\s+)?(?:the\\s+)?(${DAY})${E}`
    ),
    read: (match, clause, ctx) => {
      const day = readDay(match[3], ctx);
      const [from, to] = clockPair(match[1], match[2]);
      if (!isDay(day)) return day;
      if (!from || !to) return ask("bare-hour");
      return clockPeriod(
        clause,
        day.civil,
        from,
        undefined,
        to,
        ctx,
        day.relative,
        [dayRule(day)]
      );
    }
  },
  {
    pattern: g(
      `${B}at\\s+(${CLOCK})\\s+(?:on\\s+)?(?:the\\s+)?(${DAY})${E}|${B}${LEAD}(?:the\\s+)?(${DAY}),?\\s+(?:at\\s+(${CLOCK})|(${COLON_CLOCK}(?:${ZONE})?))${E}`
    ),
    read: (match, clause, ctx) =>
      pointOnDay(
        readDay(match[2] ?? match[3], ctx),
        readClock(match[1] ?? match[4] ?? match[5]),
        clause,
        ctx
      )
  },
  {
    pattern: g(`${B}(?:from|between)\\s+(${CLOCK_START})${TO}(${CLOCK})${E}`),
    read: (match, clause, ctx) => {
      const [from, to] = clockPair(match[1], match[2]);
      return from && to
        ? clockWithoutDay(from, to, clause, ctx)
        : ask("bare-hour");
    }
  },
  {
    pattern: g(`${B}at\\s+(${CLOCK})${E}`),
    read: (match, clause, ctx) =>
      clockWithoutDay(readClock(match[1]), undefined, clause, ctx)
  },
  {
    pattern: g(
      `${B}at\\s+(${BARE_HOUR})\\s+(?:on\\s+)?(?:the\\s+)?(${DAY})${E}|${B}${LEAD}(?:the\\s+)?(${DAY}),?\\s+at\\s+(${BARE_HOUR})\\b`
    ),
    read: (match, _clause, ctx) => {
      const day = readDay(match[2] ?? match[3], ctx);
      if (!isDay(day)) return day;
      const hour = Number(/\d+/.exec(match[1] ?? match[4])![0]);
      return ask(
        "bare-hour",
        bareHourChoices([hour], ` on ${dayText(day.civil)}`)
      );
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(${DAY}),?\\s+(?:from|between)\\s+(\\d{1,2})${TO}(\\d{1,2})(?:\\s*o['’]?clock)?${FREE_AFTER}|${B}(?:from|between)\\s+(\\d{1,2})${TO}(\\d{1,2})(?:\\s*o['’]?clock)?\\s+(?:on\\s+)?(?:the\\s+)?(${DAY})${E}`
    ),
    read: (match, _clause, ctx) => {
      const day = readDay(match[1] ?? match[6], ctx);
      if (!isDay(day)) return day;
      return ask(
        "bare-hour",
        bareHourChoices(
          [Number(match[2] ?? match[4]), Number(match[3] ?? match[5])],
          ` on ${dayText(day.civil)}`
        )
      );
    }
  },
  {
    pattern: g(
      `\\bat\\s+(\\d{1,2})(?:\\s*o['’]?clock)?(?![\\d:h.]|\\s*[ap]\\.?m)\\b|${B}(?:from|between)\\s+(\\d{1,2})${TO}(\\d{1,2})(?<clock>\\s*o['’]?clock\\b)?(?![\\w:.])`
    ),
    read: (match, _clause, ctx) => {
      if (
        !match[1] &&
        !match.groups?.clock &&
        !TYPED_CLOCK_RANGE_RE.test(
          ctx.typedAfter?.(match.index + match[0].indexOf(match[2])) ?? ""
        )
      )
        return undefined;
      return ask(
        "bare-hour",
        bareHourChoices(
          match[1] ? [Number(match[1])] : [Number(match[2]), Number(match[3])],
          ` on ${dayText(dayInView(ctx) ?? ctx.today)}`
        )
      );
    }
  },
  {
    pattern: g(
      `${B}(?:the\\s+)?(?:last|past|previous)\\s+${COUNT}\\s+(hours?|hrs?|minutes?|mins?)\\b|${B}(?:the\\s+)?(?:last|past|previous)\\s+(hour|minute)\\b`
    ),
    read: (match, clause, ctx) => {
      const count = match[1] ? numberOf(match[1]) : 1;
      const unit = (match[2] ?? match[3]).toLowerCase().startsWith("h")
        ? "hour"
        : "minute";
      if (count < 1 || count > 24 * 366) return ask("invalid-date");
      const upper = ctx.clock.toISOString();
      const lower = new Date(
        ctx.clock.getTime() - count * (unit === "hour" ? 3_600_000 : 60_000)
      ).toISOString();
      return period({ lower, upper }, clause, "minute", true, [
        `the ${count} ${unit}${count === 1 ? "" : "s"} up to when this was asked`
      ]);
    }
  },
  {
    pattern: g(
      `${B}(?:between\\s+(${MONTH})(?:,?\\s+(${YEAR}))?\\s+and\\s+|(?:from|in|during)\\s+(${MONTH})(?:,?\\s+(${YEAR}))?\\s*(?:to|until|till|through|-|–)\\s*)(${MONTH})(?:,?\\s+(${YEAR}))?${E}|${B}(${MONTH})(?:,?\\s+(${YEAR}))?\\s*(?:to|until|till|through|-|–)\\s*(${MONTH}),?\\s+(${YEAR})${E}`
    ),
    read: (match, clause, ctx) => {
      const firstMonth = monthIndex(match[1] ?? match[3] ?? match[7]);
      const lastMonth = monthIndex(match[5] ?? match[9]);
      const firstWritten = match[2] ?? match[4] ?? match[8];
      const lastWritten = match[6] ?? match[10];
      const lastYear = lastWritten
        ? Number(lastWritten)
        : firstWritten
          ? Number(firstWritten)
          : monthYear(lastMonth, ctx.today);
      const firstYear = firstWritten
        ? Number(firstWritten)
        : firstMonth <= lastMonth
          ? lastYear
          : lastYear - 1;
      const inferred = !firstWritten && !lastWritten;
      return monthsPeriod(
        { year: firstYear, month: firstMonth },
        { year: lastYear, month: lastMonth },
        clause,
        ctx,
        "month",
        [inferred ? yearRule(lastYear) : undefined],
        inferred
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between|in|during)\\s+)?(${YEAR})\\s*(?:to|until|till|through|and|-|–)\\s*(${YEAR})${E}`
    ),
    read: (match, clause, ctx) =>
      monthsPeriod(
        { year: Number(match[1]), month: 1 },
        { year: Number(match[2]), month: 12 },
        clause,
        ctx,
        "year"
      )
  },
  {
    pattern: g(
      `${B}(?:(?:in|during|for)\\s+)?(\\d{1,2})[/.-](\\d{4})(?![\\d/.-])`
    ),
    read: (match, clause, ctx) => {
      const month = Number(match[1]);
      const year = Number(match[2]);
      return month >= 1 && month <= 12
        ? monthsPeriod({ year, month }, { year, month }, clause, ctx, "month")
        : ask("invalid-date");
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(?:Q([1-4])|(first|1st|second|2nd|third|3rd|fourth|4th|final)\\s+quarter)(?:\\s+of)?(?:,?\\s+(${YEAR}))?${E}`
    ),
    read: (match, clause, ctx) => {
      const quarter = match[1]
        ? Number(match[1])
        : QUARTER_WORDS[match[2].toLowerCase()];
      const current = Math.ceil(ctx.today.month / 3);
      const written = match[3] ? Number(match[3]) : undefined;
      const year =
        written ?? (quarter <= current ? ctx.today.year : ctx.today.year - 1);
      return quarterReading(
        quarter,
        year,
        clause,
        ctx,
        false,
        written === undefined ? yearRule(year) : undefined
      );
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(this|current|last|previous|past|next|coming)\\s+quarter\\b`
    ),
    read: (match, clause, ctx) => {
      const which = match[1].toLowerCase();
      const offset =
        which === "next" || which === "coming"
          ? 1
          : which === "this" || which === "current"
            ? 0
            : -1;
      const index =
        ctx.today.year * 4 + Math.ceil(ctx.today.month / 3) - 1 + offset;
      return quarterReading(
        (index % 4) + 1,
        Math.floor(index / 4),
        clause,
        ctx,
        true
      );
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(?:(?<which>this|current|last|previous|past|next|coming)\\s+half(?:[\\s-]year)?|(?<n>${COUNT_WORD})\\s+half[\\s-]years?\\s+ago|(?<m>${COUNT_WORD})\\s+halves\\s+ago)(?![\\w-])(?!\\s+(?:of|an?|hour|day|dozen|the|past|to)\\b)`
    ),
    read: (match, clause, ctx) => {
      const groups = groupsOf(match);
      const which = groups.which?.toLowerCase();
      const back = groups.n ?? groups.m;
      const offset = which
        ? which === "next" || which === "coming"
          ? 1
          : which === "this" || which === "current"
            ? 0
            : -1
        : -numberOf(back ?? "");
      if (!Number.isInteger(offset)) return ask("unread");
      const index = ctx.today.year * 2 + (ctx.today.month > 6 ? 1 : 0) + offset;
      const year = Math.floor(index / 2);
      const first = (index % 2) * 6 + 1;
      return period(
        wholeDays(
          { year, month: first, day: 1 },
          { year, month: first + 5, day: lastOfMonth(year, first + 5) },
          ctx.zone
        ),
        clause,
        "month",
        true,
        [
          `the ${first === 1 ? "first" : "second"} half of ${year}, a calendar half-year`
        ]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during|over)\\s+)?(?:the\\s+)?(first|second|third|fourth|last|final)\\s+week\\s+of\\s+(?:the\\s+month\\s+of\\s+)?(${MONTH})(?:,?\\s+(${YEAR}))?${E}`
    ),
    read: (match, _clause, ctx) => {
      const month = monthIndex(match[2]);
      const year = match[3] ? Number(match[3]) : monthYear(month, ctx.today);
      const which = match[1].toLowerCase();
      const end = lastOfMonth(year, month);
      const index = ["first", "second", "third", "fourth"].indexOf(which);
      const firstSeven: [Civil, Civil] =
        index >= 0
          ? [
              { year, month, day: index * 7 + 1 },
              { year, month, day: index * 7 + 7 }
            ]
          : [
              { year, month, day: end - 6 },
              { year, month, day: end }
            ];
      const firstMonday =
        ((7 + weekStartIndex() - weekdayOf({ year, month, day: 1 })) % 7) + 1;
      const lastSunday =
        end -
        ((weekdayOf({ year, month, day: end }) - weekStartIndex() + 8) % 7);
      const monday = index >= 0 ? firstMonday + index * 7 : lastSunday - 6;
      const week: [Civil, Civil] = [
        { year, month, day: monday },
        { year, month, day: monday + 6 }
      ];
      return ask("month-week", [
        `${dayText(firstSeven[0])} to ${dayText(firstSeven[1])}`,
        `${weekdayText(week[0])} to ${weekdayText(week[1])}`
      ]);
    }
  },
  {
    pattern: g(`${B}${LEAD}(?:the\\s+)?(?:last|past|previous)\\s+weekend\\b`),
    read: (_match, clause, ctx) => {
      const [saturday, sunday] = pastWeekend(ctx.today);
      return period(
        wholeDays(saturday, sunday, ctx.zone),
        clause,
        "day",
        true,
        ["the most recent Saturday and Sunday that are both over"]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:on|at|over|during|for|in)\\s+)?(?:the\\s+)?(?:this|next|coming)?\\s*weekends?\\b`
    ),
    read: (_match, _clause, ctx) =>
      ask("weekend", [
        weekendText(pastWeekend(ctx.today)),
        weekendText(comingWeekend(ctx.today))
      ])
  },
  {
    pattern: g(
      `${B}(?:on\\s+)?(?:the\\s+)?(${WD})\\s+(?:of\\s+)?(last|this|next|previous)\\s+week\\b|${B}(last|this|next|previous)\\s+week(?:'s)?\\s+(${WD})\\b`
    ),
    read: (match, clause, ctx) => {
      const wanted = weekdayIndex(match[1] ?? match[4]);
      const which = (match[2] ?? match[3]).toLowerCase();
      const offset = which === "next" ? 7 : which === "this" ? 0 : -7;
      const monday = shiftDays(
        ctx.today,
        offset - ((weekdayOf(ctx.today) - weekStartIndex() + 7) % 7)
      );
      const day = shiftDays(monday, (wanted - weekStartIndex() + 7) % 7);
      return period(wholeDays(day, day, ctx.zone), clause, "day", true, [
        `that day of ${which === "previous" ? "last" : which} week, weeks start on ${weekStartName()}`
      ]);
    }
  },
  {
    pattern: g(`${B}(?:on\\s+)?(?!tues\\b|thurs\\b)(${WD})s\\b`),
    read: (match) => ask("recurring", [`every ${match[1]}`])
  },
  {
    pattern: g(`${B}${LEAD}(?:the\\s+)?this\\s+past\\s+(week|month|year)\\b`),
    read: (match) =>
      ask("rolling-or-calendar", [`last ${match[1]}`, `the past ${match[1]}`])
  },
  {
    pattern: g(
      `${B}(?:since\\s+(${MONTH})(?:,?\\s+(${YEAR}))?(?!\\s+\\d{1,2}(?!\\d))(?:\\s+onwards?)?|from\\s+(${MONTH})(?:,?\\s+(${YEAR}))?\\s+onwards?)${E}`
    ),
    read: (match, clause, ctx) => {
      const month = monthIndex(match[1] ?? match[3]);
      const written = match[2] ?? match[4];
      const year = written ? Number(written) : monthYear(month, ctx.today);
      return sinceDay(
        {
          civil: { year, month, day: 1 },
          relative: false,
          ...(written ? {} : { inferred: year })
        },
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?:since|from)\\s+(?:the\\s+(?:start|beginning)\\s+of\\s+)?(last|this|previous)\\s+(week|month|year)(?:\\s+onwards?)?\\b`
    ),
    read: (match, clause, ctx) => {
      if (
        /^from\s+(?:last|this|previous)\b/i.test(clause) &&
        !/\bonwards?$/i.test(clause)
      )
        return undefined;
      const unit = match[2].toLowerCase() as "week" | "month" | "year";
      const anchor = moment
        .utc([ctx.today.year, ctx.today.month - 1, ctx.today.day])
        .add(/this/i.test(match[1]) ? 0 : -1, unit)
        .startOf("day");
      if (unit === "week")
        anchor.subtract((anchor.day() - weekStartIndex() + 7) % 7, "days");
      else anchor.startOf(unit);
      return sinceDay(
        {
          civil: {
            year: anchor.year(),
            month: anchor.month() + 1,
            day: anchor.date()
          },
          relative: true,
          rule: `from the start of ${match[1].toLowerCase()} ${unit}`
        },
        clause,
        ctx
      );
    }
  },
  {
    pattern: g(
      `${B}(?<!\\d(?:st|nd|rd|th)?\\s+(?:of\\s+)?)(?:(?:in|during|on)\\s+)?(?:the\\s+month\\s+of\\s+)?(${MONTH})\\s+(?:of\\s+)?(?:${COUNT}\\s+years?\\s+ago|(last|this|next|the\\s+previous|previous)\\s+year|(the\\s+year\\s+before\\s+last))\\b`
    ),
    read: (match, clause, ctx) => {
      const month = monthIndex(match[1]);
      const back = match[2]
        ? numberOf(match[2])
        : match[4]
          ? 2
          : /this/i.test(match[3])
            ? 0
            : /next/i.test(match[3])
              ? -1
              : 1;
      const year = ctx.today.year - back;
      return countedWith(
        monthsPeriod({ year, month }, { year, month }, clause, ctx, "month", [
          `${monthTitle(month)} of ${year}`
        ])
      );
    }
  },
  {
    pattern: g(
      `${B}(?<!\\bweek\\s+(?:of|commencing|beginning|starting|${CONTAINING})\\s+(?:on\\s+)?(?:the\\s+)?)${LEAD}(?:the\\s+)?(${DMY}|${MDY}),?\\s+(?:of\\s+)?(?:${COUNT}\\s+years?\\s+ago|(last|this|next|the\\s+previous|previous)\\s+year|(the\\s+year\\s+before\\s+last))\\b`
    ),
    read: (match, clause, ctx) => {
      const back = match[2]
        ? numberOf(match[2])
        : match[4]
          ? 2
          : /this/i.test(match[3])
            ? 0
            : /next/i.test(match[3])
              ? -1
              : 1;
      if (/\d{4}|['’]\d{2}/.test(match[1])) return ask("unread");
      const day = readDay(match[1], {
        ...ctx,
        today: { year: ctx.today.year - back, month: 12, day: 31 }
      });
      if (!isDay(day)) return day;
      return period(
        wholeDays(day.civil, day.civil, ctx.zone),
        clause,
        "day",
        true,
        [
          back < 0
            ? `${dayText(day.civil)}, next year`
            : `${dayText(day.civil)}, ${back} year${back === 1 ? "" : "s"} back`
        ]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during)\\s+)?(?:the\\s+)?(last|this(?:\\s+coming)?|coming|upcoming)\\s+(${MONTH})(?!\\s*\\d)\\b`
    ),
    read: (match, clause, ctx) => {
      const month = monthIndex(match[2]);
      const last = /last/i.test(match[1]);
      const coming = /coming/i.test(match[1]);
      const year = last
        ? month < ctx.today.month
          ? ctx.today.year
          : ctx.today.year - 1
        : coming && month <= ctx.today.month
          ? ctx.today.year + 1
          : ctx.today.year;
      return countedWith(
        monthsPeriod({ year, month }, { year, month }, clause, ctx, "month", [
          last
            ? `the most recent ${monthTitle(month)} that is over`
            : coming
              ? `the next ${monthTitle(month)} after today`
              : `${monthTitle(month)} of this year`
        ])
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:on\\s+)?the\\s+(?:date|day)\\s+(?:of\\s+)?)${AGO}|${B}${AGO}\\s+today\\b`
    ),
    read: (match, clause, ctx) =>
      agoReading(match[1] ?? match[2], clause, ctx, true)
  },
  {
    pattern: g(`${B}${AGO}`),
    read: (match, clause, ctx) => agoReading(match[1], clause, ctx)
  },
  {
    pattern: g(
      `${B}(?:for|over|during|within)\\s+(?:the\\s+)?${COUNT}\\s+(days?|weeks?|months?|years?)\\b(?!\\s+(?:ago|later|after|before|of|since|earlier|prior|back|ending|starting|beginning)\\b|\\s+from\\s+${TIME_AHEAD})${UP_TO_NOW}`
    ),
    read: (match, clause, ctx) =>
      rolling(numberOf(match[1]), match[2], clause, ctx, true)
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(?:last|past|previous)\\s+${COUNT}\\s+(days?|weeks?|months?|years?|quarters|trimesters|semesters|halves|half[\\s-]years)\\b(?:,?\\s+(including|incl\\.?|excluding|not\\s+including)\\s+today\\b)?${UP_TO_NOW}`
    ),
    read: (match, clause, ctx) => {
      const count = numberOf(match[1]);
      const stretch = clause
        .replace(/,?\s+(?:excluding|not\s+including)\s+today$/i, "")
        .replace(/^(?:in|over|during|for|within)\s+/i, "");
      return match[3] && !/^incl/i.test(match[3])
        ? ask("rolling-or-calendar", [
            `${stretch} ending yesterday`,
            `${stretch} ending today`
          ])
        : rolling(count, match[2], clause, ctx);
    }
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?past\\s+(week|month|year)\\b(?:,?\\s+(?:including|incl\\.?)\\s+today\\b)?${UP_TO_NOW}`
    ),
    read: (match, clause, ctx) => rolling(1, match[1], clause, ctx)
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?:the\\s+)?(${DAY})${TO}(?:the\\s+)?(${DAY})${E}`
    ),
    read: (match, clause, ctx) => {
      const [first, last] = twoDays(match[1], match[2], ctx);
      return dayRange(first, last, clause, ctx);
    }
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?${TO}(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+(${MONTH})(?:,?\\s+(${YEAR}))?${E}`
    ),
    read: (match, clause, ctx) =>
      sharedMonthRange(
        Number(match[1]),
        Number(match[2]),
        match[3],
        match[4],
        clause,
        ctx
      )
  },
  {
    pattern: g(
      `${B}(?:(?:from|between)\\s+)?(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?${TO}(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(${YEAR}))?${E}`
    ),
    read: (match, clause, ctx) =>
      sharedMonthRange(
        Number(match[2]),
        Number(match[3]),
        match[1],
        match[4],
        clause,
        ctx
      )
  },
  {
    pattern: g(
      `${B}(?<!\\bday\\s)(?<!\\b(?:came|come|comes|went|go|goes|got|get|gets|put|been|going|coming|gone)\\s+)(until|till|up\\s+(?:to|until|till)(?:\\s+and\\s+including)?|through|before|prior\\s+to|by|no\\s+later\\s+than|as\\s+of)\\s+(?:the\\s+)?(${DAY}|(?:last\\s+)?${WD})(?:\\s+inclusive)?${E}`
    ),
    read: (match, clause, ctx) =>
      untilDay(match[1], dayOrWeekday(match[2], ctx), clause, ctx)
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?week\\s+(?:of|commencing|beginning|starting|${CONTAINING})\\s+(?:on\\s+)?(?:the\\s+)?(${DAY})(?:,?\\s+(?:of\\s+)?(?:the\\s+)?(last|this|next|current|previous)\\s+year)?${E}`
    ),
    read: (match, clause, ctx) => {
      const year = ctx.today.year + yearOffset(match[2]);
      const day = readDay(
        match[1],
        match[2] ? { ...ctx, today: { year, month: 12, day: 31 } } : ctx
      );
      if (!isDay(day)) return day;
      return period(
        unitPeriod(day.civil, "week", ctx.zone),
        clause,
        "week",
        day.relative,
        [`the ${weekSpanText()} week that contains it`, dayRule(day)],
        day.inferred !== undefined
      );
    }
  },
  {
    pattern: g(`${B}${LEAD}(?:the\\s+)?(${DAY})${E}`),
    read: (match, clause, ctx) => {
      const day = readDay(match[1], ctx);
      if (!isDay(day)) return day;
      return period(
        wholeDays(day.civil, day.civil, ctx.zone),
        clause,
        "day",
        day.relative,
        [dayRule(day)],
        day.inferred !== undefined
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during|throughout|over|across|within|for|on|at)\\s+(?:the\\s+month\\s+of\\s+)?(${MONTH})(?:,?\\s+(${YEAR}))?|(${MONTH}),?\\s+(${YEAR}))${E}`
    ),
    read: (match, clause, ctx) => {
      const month = monthIndex(match[1] ?? match[3]);
      const written = match[2] ?? match[4];
      const year = written
        ? Number(written)
        : month <= ctx.today.month
          ? ctx.today.year
          : ctx.today.year - 1;
      return period(
        unitPeriod({ year, month, day: 1 }, "month", ctx.zone),
        clause,
        "month",
        false,
        [written ? undefined : yearRule(year)],
        !written
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:in|during|throughout|over)\\s+(?:the\\s+year\\s+)?(${YEAR})(?!(?<=\\b(?:throughout|over)\\s+\\d{4})\\s+${COUNTED_NOUN})|(?:for|across|within|(?<!\\b(?:total|sum|count|number|average|out|maximum|minimum|limit|price|cost|balance|amount|pin|code|pack|set|batch)\\s+)of)\\s+(?:the\\s+(?:whole\\s+)?year\\s+)?((?:19|20)\\d{2})(?![\\d:/.-]\\d|\\w)(?!\\s+${COUNTED_NOUN})|(?<=^\\s*)((?:19|20)\\d{2})(?=\\s*[:,]\\s))`
    ),
    read: (match, clause, ctx) =>
      period(
        unitPeriod(
          { year: Number(match[1] ?? match[2] ?? match[3]), month: 1, day: 1 },
          "year",
          ctx.zone
        ),
        clause,
        "year",
        false
      )
  },
  {
    pattern: g(
      `${B}(?:right\\s+now|at\\s+(?:the\\s+moment|now|present)|as\\s+we\\s+speak)${E}`
    ),
    read: (_match, clause, ctx) => {
      const lower = new Date(
        Math.floor(ctx.clock.getTime() / 60_000) * 60_000
      ).toISOString();
      return between(lower, shifted(lower, 60_000), clause, "minute", [
        "the minute this was asked"
      ]);
    }
  },
  {
    pattern: g(`${B}${LEAD}the\\s+last\\s+(week|month|year)\\b`),
    read: (match) =>
      ask("rolling-or-calendar", [`last ${match[1]}`, `the past ${match[1]}`])
  },
  {
    pattern: g(
      `${B}${LEAD}(?:the\\s+)?(this|current|last|previous|next)\\s+(week|month|year)\\b`
    ),
    read: (match, clause, ctx) => {
      const unit = match[2].toLowerCase() as "week" | "month" | "year";
      const which = match[1].toLowerCase();
      const offset =
        which === "next"
          ? 1
          : which === "last" || which === "previous"
            ? -1
            : 0;
      const anchor = moment
        .utc([ctx.today.year, ctx.today.month - 1, ctx.today.day])
        .add(offset, unit);
      return period(
        unitPeriod(
          {
            year: anchor.year(),
            month: anchor.month() + 1,
            day: anchor.date()
          },
          unit,
          ctx.zone
        ),
        clause,
        unit,
        true,
        [unit === "week" ? `weeks start on ${weekStartName()}` : undefined]
      );
    }
  },
  {
    pattern: g(
      `${B}(?:(?:on|for)\\s+)?(?:(last|previous|this|next|coming)\\s+)?(${WD})(?:'s)?\\b(?!\\s*,?\\s*(?:the\\s+)?\\d)`
    ),
    read: (match, clause, ctx) => weekdayDay(match[1], match[2], clause, ctx)
  },
  {
    pattern: g(
      `${B}(?:the\\s+)?(?:week|month|quarter|year)\\s+${CONTAINING}${E}`
    ),
    read: () => ask("unread")
  }
];

const SPELLING_TARGETS = [
  ...MONTHS,
  ...WEEKDAYS,
  "yesterday",
  "today",
  "tomorrow",
  "week",
  "weeks",
  "weekend",
  "month",
  "months",
  "quarter",
  "quarters",
  "year",
  "years",
  "last",
  "past",
  "since",
  "until",
  "between",
  "ago",
  "day",
  "days",
  "fortnight",
  "weekends",
  "decade",
  "decades"
];
const SHORT_MONTHS = MONTHS.map((month) => month.slice(0, 3));
const SHORT_FORMS = new Set(
  "yday tday tmrw tmw tmrow wk wks yr yrs mth mths mnth mnths qtr qtrs hr hrs min mins sec secs tues thur thurs weds wkend wknd nite tonite thru til nxt frm sept".split(
    " "
  )
);
const DATE_NEIGHBOUR = regExp(
  `^(?:${SPELLING_TARGETS.join("|")}|${SHORT_MONTHS.join("|")})$`,
  "i"
);

const ZONE_NAME_RE = regExp(`^${ZONE_ABBREVIATION}$`, "i");

interface Respelled {
  readonly rewritten: Rewritten;
  readonly corrections: readonly { from: string; to: string }[];
  readonly doubtful?: string;
}

const SPACE_RE = /\s/;

interface NearWords {
  readonly targets: readonly string[];
  readonly month: boolean;
}

const NEAR_KEPT = 4096;
const nearWords = new Map<string, NearWords>();

function near(word: string): NearWords {
  let found = nearWords.get(word);
  if (!found) {
    if (nearWords.size >= NEAR_KEPT) nearWords.clear();
    found = {
      targets: SPELLING_TARGETS.filter(
        (target) => editDistance(word, target, 1) === 1
      ),
      month:
        word.length <= 4 &&
        [...SHORT_MONTHS, ...MONTHS].some(
          (month) => editDistance(word, month, 1) === 1
        )
    };
    nearWords.set(word, found);
  }
  return found;
}

function wordBefore(text: string, at: number): string {
  let end = at;
  while (end > 0 && SPACE_RE.test(text[end - 1])) end--;
  let start = end;
  while (start > 0 && !SPACE_RE.test(text[start - 1])) start--;
  return text.slice(start, end);
}

/** One-letter slips in date words; a short word needs a date word beside it. */
function respellDates(source: Rewritten): Respelled {
  const text = source.text;
  const corrections: { from: string; to: string }[] = [];
  let doubtful: string | undefined;
  const rewritten = rewrite(source, /\p{L}+/gu, (match) => {
    const raw = match[0];
    const word = raw.toLowerCase();
    if (
      SPELLING_TARGETS.includes(word) ||
      SHORT_FORMS.has(word) ||
      SHORT_MONTHS.includes(word) ||
      KNOWN_WORDS.has(word) ||
      ZONE_NAME_RE.test(word) ||
      word.length < 3
    )
      return undefined;
    // Found only when needed: scanning past a long token is costly.
    const before = (): string => wordBefore(text, match.index);
    const after = (): string =>
      text.slice(match.index + raw.length).match(/^\s*(\S+)/)?.[1] ?? "";
    const besideDate = (): boolean =>
      [before(), after()].some(
        (neighbour) =>
          DATE_NEIGHBOUR.test(neighbour.replace(/[^\p{L}\p{N}]/gu, "")) ||
          /^(?:\d|(?:a|an|one|per|every)$)/i.test(neighbour)
      );
    const nearDigit = (): boolean => /\d/.test(before()) || /\d/.test(after());
    const { targets, month } = near(word);
    const shortMonth =
      word.length <= 4 &&
      targets.length === 1 &&
      (MONTHS.includes(targets[0]) || WEEKDAYS.includes(targets[0]));
    if (
      targets.length === 1 &&
      (!shortMonth || nearDigit()) &&
      (word.length >= 5 || besideDate())
    ) {
      corrections.push({ from: raw, to: targets[0] });
      return targets[0];
    }
    if (month && nearDigit() && word !== "sun") doubtful ??= raw;
    return undefined;
  });
  return { rewritten, corrections, ...(doubtful ? { doubtful } : {}) };
}

/** "On 25-8 calls": a pair after "on" that counts down is a date, not a count. */
const datedPair = (text: string, found: string, at: number): boolean => {
  const pair = /^(\d{1,2})\s*-\s*(\d{1,2})$/.exec(found);
  return (
    !!pair &&
    Number(pair[1]) > Number(pair[2]) &&
    /\bon\s+(?:the\s+)?$/i.test(text.slice(0, at))
  );
};

/** "her account 4 days ago": a number before a unit counted back is a count. */
const countedBack = (text: string, found: string, at: number): boolean =>
  /\d$/.test(found) && COUNTED_BACK_RE.test(text.slice(at + found.length));
const COUNTED_BACK_RE =
  /^\s*(?:secs?|seconds?|mins?|minutes?|h|hrs?|hours?|d|dys?|days?|wks?|weeks?|fortnights?|mths?|mos?|months?|qtrs?|quarters?|yrs?|years?)\s+(?:ago|back|before|earlier|prior|later|after|hence|from\s+now)\b/i;

function maskNonDates(text: string): string {
  let masked = text;
  for (const pattern of NOT_DATES)
    masked = masked.replace(pattern, (found: string, ...rest: unknown[]) =>
      datedPair(
        masked,
        found,
        rest.find((value): value is number => typeof value === "number") ?? 0
      ) ||
      countedBack(
        masked,
        found,
        rest.find((value): value is number => typeof value === "number") ?? 0
      ) ||
      (!/[a-z]/i.test(found) &&
        /(?:^|\s)(?:[01]\d|2[0-3])[0-5]\d\s*-\s*(?:[01]\d|2[0-3])[0-5]\d(?:\s|$)|^(?:(?:19|20)\d{2}[-/]\d{1,2}(?:[-/]\d{1,2})?|\d{1,2}[-/]\d{1,2}[-/](?:19|20)\d{2}|(?:19|20)\d{2}-(?:19|20)\d{2})\s|^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$|^(?:19|20)\d{2}\s|^\d{4}-\d{2}-\d{2}|^\d{1,2}-\d{1,2}-\d{4}$|^(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}$/.test(
          found
        ))
        ? found
        : " ".repeat(found.length)
    );
  masked = masked.replace(/\b(?:the|a|an)(?=\s+)/gi, (word, at: number) => {
    const next =
      at +
      word.length +
      (/^\s+/.exec(text.slice(at + word.length))?.[0].length ?? 0);
    return next < text.length && masked[next] === " " && text[next] !== " "
      ? " ".repeat(word.length)
      : word;
  });
  return DAY_WORD_RE.test(masked)
    ? masked
    : masked.replace(CLOCK_LABEL_RE, (found) => " ".repeat(found.length));
}

/** "That 4:40 call": with no day in the question, a length or a label. */
const CLOCK_LABEL_RE =
  /(?<!\b(?:at|around|about|by|from|until|till|to|since|before|after|between|and)\s+)(?<![\w:.]|[-–]\s*)\d{1,2}:\d{2}(?=\s+(?:call|voicemail|voice\s+(?:note|memo|message)|message|recording|clip|video|audio|track|conversation|chat|session)\b)/gi;
const DAY_WORD_RE = regExp(
  `\\b(?:today|yesterday|tomorrow|tonight|ago|noon|midnight|(?:last|this|next|that)\\s+(?:day|week|month|year|night|morning|evening|afternoon|weekend)|(?:in|at|during)\\s+the\\s+(?:morning|afternoon|evening|night)|\\d{1,2}(?:st|nd|rd|th)|(?:19|20)\\d{2}|\\d{1,2}\\s?[ap]\\.?m|${WD}|${MONTH})(?![\\w])`,
  "i"
);

function maskQuotes(text: string): { masked: string; balanced: boolean } {
  let masked = "";
  let closer: string | undefined;
  const pairs: Readonly<Record<string, string>> = {
    '"': '"',
    "“": "”",
    "«": "»",
    "`": "`"
  };
  for (const char of text) {
    if (closer !== undefined) {
      masked += " ".repeat(char.length);
      if (char === closer) closer = undefined;
    } else if (pairs[char] !== undefined) {
      closer = pairs[char];
      masked += " ";
    } else masked += char;
  }
  return {
    masked: masked.replace(SINGLE_QUOTED_RE, (found) =>
      " ".repeat(found.length)
    ),
    balanced: closer === undefined
  };
}

/** Text in single quotes; an apostrophe inside a word opens none. */
const SINGLE_QUOTED_RE =
  /(?<![\p{L}\p{N}])['‘](?=\p{L})(?!(?:til|till|cause|round|bout|em|twas|tis)\b)[^'‘’\n]*?[\p{L}\p{N}?!.]['’](?![\p{L}\p{N}])/giu;

interface Found {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly reading: Reading;
  /** Read from its parts by the composed-form reader. */
  readonly composed?: boolean;
}

interface Scanned {
  readonly found: Found[];
  readonly rest: string;
}

const blanked = (text: string, start: number, end: number): string =>
  text.slice(0, start) + " ".repeat(end - start) + text.slice(end);

/** These narrow a date said before them, so alone they ask nothing. */
const AFTER_A_DATE: ReadonlySet<RegExp> = new Set([CONDITION_RE]);
const WITH_NO_DATE: ReadonlySet<RegExp> = new Set([
  SPELLED_CLOCK_RE,
  COUNT_WITHOUT_UNIT_RE,
  UNSAID_PERIOD_RE,
  NAMED_EVENT_RE,
  WHILE_ELSEWHERE_RE,
  TIME_OR_DATE_RE,
  WHEN_EVENT_RE
]);
const EARLY_ASKS_EACH = EARLY_ASKS.map(
  ([pattern, reason]) =>
    [
      regExp(pattern.source, `${pattern.flags.replace("g", "")}g`),
      reason,
      AFTER_A_DATE.has(pattern),
      WITH_NO_DATE.has(pattern)
    ] as const
);

/** Inner words of a composed form ask nothing by themselves. */
function earlyAsk(
  text: string,
  found: readonly Found[]
): readonly [RegExpExecArray, QuestionReason] | undefined {
  const composed = found.filter((entry) => entry.composed);
  for (const [pattern, reason, afterDate, noDate] of EARLY_ASKS_EACH)
    for (const match of text.matchAll(pattern)) {
      const end = match.index + match[0].length;
      if (afterDate && !found.some((entry) => entry.end <= match.index))
        continue;
      if (noDate && found.length) continue;
      const event = match.groups?.event;
      if (
        event &&
        (startsWithNamedDay(event) ||
          found.some((entry) => entry.start < end && entry.end > match.index))
      )
        continue;
      if (
        !composed.some(
          (entry) => entry.start <= match.index && end <= entry.end
        )
      )
        return [match, reason];
    }
  return undefined;
}

const pieces = new Map<string, Scanned>();

/** A part read as if it stood alone; kept, because anchors repeat. */
function scanPiece(text: string, ctx: Context): Scanned {
  const key = [
    ctx.zone,
    ctx.clock.getTime(),
    stamp(ctx.today),
    ctx.inView?.start,
    ctx.inView?.end,
    ctx.depth,
    ctx.after ? stamp(ctx.after) : "",
    conventionsKey(),
    text
  ].join("|");
  const known = pieces.get(key);
  if (known) return known;
  if (pieces.size > 4000) pieces.clear();
  const scanned = scan(text, ctx);
  pieces.set(key, scanned);
  return scanned;
}

const PIECE_FILLER_RE = /\b(?:the|of|in|on|at|for|an?|during|over)\b/gi;

/** The one period a piece names when every word of it is read. */
function wholePiece(text: string, ctx: Context): Span | undefined {
  const { found, rest } = scanPiece(text, ctx);
  const [only] = found;
  if (found.length !== 1 || only.reading.kind !== "range") return undefined;
  if (earlyAsk(text, found)) return undefined;
  if (/[\p{L}\p{N}]/u.test(rest.replace(PIECE_FILLER_RE, ""))) return undefined;
  if (strayTimeWords(text, rest)) return undefined;
  const { lower, upper, precision } = only.reading.value;
  return { lower, upper, precision, composed: only.composed === true };
}

function composeHost(ctx: Context, found: readonly Found[]): ComposeHost {
  const inner = (text: string, after?: string): Context => {
    const day = after ? calendarZones.civilAt(after, ctx.zone) : undefined;
    return {
      ...ctx,
      question: text,
      typedAfter: undefined,
      depth: (ctx.depth ?? 0) + 1,
      after: day
        ? { year: day.year, month: day.month, day: day.day }
        : undefined
    };
  };
  return {
    zone: ctx.zone,
    clock: ctx.clock,
    nested: (ctx.depth ?? 0) > 0,
    ...(ctx.inView
      ? { viewStart: new Date(ctx.inView.start).toISOString() }
      : {}),
    hints: found.map(({ start, end, reading }) => ({
      start,
      end,
      read: reading.kind === "range"
    })),
    spans: (text) =>
      scanPiece(text, inner(text))
        .found.filter((entry) => entry.reading.kind === "range")
        .map(({ start, end }) => ({ start, end })),
    alone: (text, after) => wholePiece(text, inner(text, after)),
    spend
  };
}

const COMPOSED_LEAD_RE =
  /^\s*(?:in|during|for|over|across|throughout|within|on)\s+$/i;

const ZONE_NOTE_RE = /the times are read (?:in|at) [^;]+/;

/** Composed forms take the place of the shorter readings they cover. */
function withComposed(text: string, ctx: Context, found: Found[]): Found[] {
  let result = found;
  for (const entry of compose(text, composeHost(ctx, found))) {
    const over = result.filter(
      (other) => other.start < entry.end && entry.start < other.end
    );
    const agreed = over.find(
      (other) =>
        other.reading.kind === "range" &&
        other.start <= entry.start &&
        other.end >= entry.end &&
        other.reading.value.lower === entry.lower &&
        other.reading.value.upper === entry.upper
    );
    if (agreed) {
      result = result.map((other) =>
        other === agreed ? { ...other, composed: true } : other
      );
      continue;
    }
    const lead = over.find(
      (other) =>
        other.start < entry.start &&
        other.end < entry.end &&
        COMPOSED_LEAD_RE.test(text.slice(other.start, entry.start))
    );
    const start = lead ? lead.start : entry.start;
    if (over.some((other) => other.start < start || other.end > entry.end))
      continue;
    const clause = text.slice(start, entry.end).trim();
    const zoneNote = over
      .map((other) =>
        other.reading.kind === "range"
          ? ZONE_NOTE_RE.exec(other.reading.value.rule ?? "")?.[0]
          : undefined
      )
      .find((note) => note !== undefined);
    result = [
      ...result.filter((other) => !over.includes(other)),
      {
        start,
        end: entry.end,
        text: clause,
        composed: true,
        reading: period(
          { lower: entry.lower, upper: entry.upper },
          clause,
          entry.precision,
          true,
          [zoneNote, entry.rule]
        )
      }
    ];
  }
  return result;
}

/** More dates than any one question can list: reading stops with an error. */
const FOUND_LIMIT = 32;

function scan(text: string, asked: Context): Scanned {
  const ctx =
    asked.question === text
      ? asked
      : { ...asked, question: text, typedAfter: undefined };
  let rest = text;
  let found: Found[] = [];
  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    for (const match of [...rest.matchAll(rule.pattern)]) {
      const start = match.index;
      const end = start + match[0].length;
      if (!match[0].trim() || /^\s+$/.test(rest.slice(start, end))) continue;
      const clause = text.slice(start, end).trim();
      const reading = rule.read(match, clause, ctx);
      if (!reading) continue;
      const stop =
        end - (reading.kind === "range" ? (reading.value.unused ?? 0) : 0);
      found.push({
        start,
        end: stop,
        text: text.slice(start, stop).trim(),
        reading
      });
      if (found.length > FOUND_LIMIT)
        throw new CalendoError(
          "complexity-limit",
          `the text names more than ${FOUND_LIMIT} dates and times, more than one reading can cover; read a shorter part`
        );
      rest = rest.slice(0, start) + " ".repeat(stop - start) + rest.slice(stop);
      partOf(rest, text);
    }
  }
  if ((ctx.depth ?? 0) < 2) {
    found = withComposed(text, ctx, found);
    rest = found.reduce(
      (open, entry) => blanked(open, entry.start, entry.end),
      text
    );
  }
  for (const [index, entry] of found.entries()) {
    if (entry.reading.kind !== "range") continue;
    const lead = /\bfrom\s+(?:(?:the|exactly|precisely|just|right)\s+)*$/i.exec(
      rest.slice(0, entry.start)
    );
    if (
      !lead ||
      /\b(?:apart|aside|away|far)\s+$/i.test(rest.slice(0, lead.index))
    )
      continue;
    const clause = text.slice(lead.index, entry.end).trim();
    found[index] = {
      ...entry,
      start: lead.index,
      text: clause,
      // "From 3 May 08:00 - 5 May 20:00" names both ends, so it is that range.
      reading: /\s[-–]\s|\s(?:to|until|till|through|thru)\s/i.test(entry.text)
        ? entry.reading
        : fromPeriod(
            entry.reading,
            fromRole(text.slice(0, lead.index), text.slice(entry.end)),
            clause,
            ctx
          )
    };
    rest =
      rest.slice(0, lead.index) +
      " ".repeat(entry.start - lead.index) +
      rest.slice(entry.start);
  }
  return { found: found.sort((a, b) => a.start - b.start), rest };
}

const FOR_LENGTH_RE = regExp(
  `\\bfor\\s+(?:the\\s+next\\s+|exactly\\s+)?(?<len>${LENGTH})(?![\\w-])(?!\\s+(?:ago|before|after|earlier|later|back)\\b)`,
  "i"
);

/** A clock start and its length said apart: "starting 01:20, ... for 30 minutes". */
function lengthFromStart(
  scanned: { found: Found[]; rest: string },
  text: string,
  ctx: Context
): { found: Found[]; rest: string } {
  const [only] = scanned.found;
  if (
    scanned.found.length !== 1 ||
    only.reading.kind !== "range" ||
    !/^(?:minute|second)$/.test(only.reading.value.precision) ||
    !/^(?:starting|beginning|commencing|from|at)\b/i.test(only.text)
  )
    return scanned;
  const said = FOR_LENGTH_RE.exec(scanned.rest);
  const length = said ? lengthOf(said.groups?.len ?? "") : undefined;
  if (!said || !length || length.ms >= LENGTH_UNIT_MS.day) return scanned;
  const value = only.reading.value;
  const start = Math.min(only.start, said.index);
  const end = Math.max(only.end, said.index + said[0].length);
  const clause = text.slice(start, end).trim();
  return {
    found: [
      {
        start,
        end,
        text: clause,
        reading: lengthWindow(
          value.lower,
          shifted(value.lower, length.ms),
          length.ms % 60_000 || value.precision === "second"
            ? "second"
            : "minute",
          clause,
          ctx,
          [`the ${said.groups?.len} from that time`]
        )
      }
    ],
    rest:
      scanned.rest.slice(0, said.index) +
      " ".repeat(said[0].length) +
      scanned.rest.slice(said.index + said[0].length)
  };
}

const clarifyOf = (
  span: string,
  reason: QuestionReason,
  choices?: readonly string[]
): Outcome => ({
  status: "clarify",
  span: span.trim(),
  reason,
  ...(choices?.length ? { choices } : {})
});

const spanOf = (reading: Reading): number =>
  reading.kind === "range"
    ? Date.parse(reading.value.upper) - Date.parse(reading.value.lower)
    : 0;

/** A frame and a part said apart, as in "Last year, who did he text on October 17?". */
/** The frame said as a plain date, for a part that has no frame of its own. */
function plainFrame(
  frame: { readonly lower: string; readonly upper: string },
  part: string,
  zone: string
): string[] {
  const first = inZone(frame.lower, zone);
  const one = (unit: "year" | "month" | "day"): boolean =>
    first.clone().startOf(unit).isSame(first) &&
    first.clone().add(1, unit).toISOString() === frame.upper;
  if (one("year")) return [`${part} ${first.format("YYYY")}`];
  if (one("month"))
    return [
      `${part} ${first.format("MMMM YYYY")}`,
      `${part} of ${first.format("MMMM YYYY")}`
    ];
  if (one("day"))
    return [
      `${part} on ${first.format("D MMMM YYYY")}`,
      `on ${first.format("D MMMM YYYY")} at ${part}`
    ];
  return [];
}

/** Three parts of one date: two of them join first, then the third. */
function foldParts(
  found: readonly Found[],
  text: string,
  ctx: Context
): Found | undefined {
  const [first, second, third] = found;
  const head = frameAndPart([first, second], text, ctx);
  const whole = head && frameAndPart([head, third], text, ctx);
  if (whole) return whole;
  const tail = frameAndPart([second, third], text, ctx);
  return tail && frameAndPart([first, tail], text, ctx);
}

function frameAndPart(
  found: readonly Found[],
  text: string,
  ctx: Context
): Found | undefined {
  const [first, second] = found;
  const gap = text.slice(first.end, second.start);
  if (
    /^[\s,]*(?:actually|no\s+wait|wait|sorry|i\s+mean|i\s+meant|rather|scratch\s+that|make\s+that|correction)\b/i.test(
      gap
    )
  )
    return second.reading.kind === "range"
      ? { ...second, start: first.start }
      : undefined;
  if (/\b(?:and|or|but|then|versus|vs|plus|also)\b|[;]/i.test(gap))
    return undefined;
  const counted = (entry: Found): boolean =>
    /\b(?:ago|back)\b/i.test(entry.text);
  const [frame, part] =
    counted(first) !== counted(second)
      ? counted(first)
        ? [first, second]
        : [second, first]
      : spanOf(first.reading) >= spanOf(second.reading)
        ? [first, second]
        : [second, first];
  if (frame.reading.kind !== "range") return undefined;
  const frameText = frame.text
    .replace(/^(?:go\s+back\s+to|take|in|during|for|on|over)\s+/i, "")
    .replace(/[,.]+$/, "");
  const tidy = (text: string): string =>
    text
      .replace(/^(?:on|in|at|during|for|that|specifically)\s+/i, "")
      .replace(/^(?:exactly|precisely|just|right)\s+(?:at\s+)?/i, "")
      .replace(/^,\s*/, "")
      .replace(/[,.]+$/, "");
  const span = {
    start: Math.min(first.start, second.start),
    end: Math.max(first.end, second.end)
  };
  const counts = /\bago\b/i.test(frameText);
  const lead = RANGE_LEAD_RE.exec(part.text);
  if (lead) {
    // One date expression is one end of a range, never both.
    const date = partInFrame(
      frame,
      frameText,
      tidy(part.text.slice(lead[0].length)),
      ctx,
      counts
    );
    if (
      date?.reading.kind === "range" &&
      plainPeriod(date.reading.value, ctx.zone)
    ) {
      const said = `${lead[0]}${date.text}`;
      const value = date.reading.value;
      const reading = ledReading(
        lead[0],
        value,
        said,
        ctx,
        () => value.relative
      );
      return reading && { ...span, text: said, reading };
    }
  }
  const partText = tidy(part.text);
  const zone = regExp(ZONE_TOKEN, "i").exec(partText)?.[0];
  const whole = partInFrame(
    frame,
    frameText,
    partText,
    ctx,
    counts || zone !== undefined
  );
  if (!whole) {
    // "Past 3 days, including today" adds a day; it does not narrow the frame.
    if (
      part.reading.kind !== "range" ||
      /\b(?:incl\w*|with|except|excluding|without|not|before|after|until|till|since|from|to|through|thru|between)\b/i.test(
        gap
      )
    )
      return undefined;
    const [inner, outer] = [part.reading.value, frame.reading.value].map(
      ({ lower, upper }) => [Date.parse(lower), Date.parse(upper)]
    );
    const clocked = /^(?:minute|second)$/.test(part.reading.value.precision);
    return (inner[0] === outer[0] && inner[1] === outer[1]) ||
      (clocked && inner[0] >= outer[0] && inner[1] <= outer[1])
      ? { ...span, text: part.text, reading: part.reading }
      : undefined;
  }
  if (!zone || whole.reading.kind !== "range") return { ...span, ...whole };
  // A zone removes no question: the clock must fit its day as that zone counts it.
  const outer = frame.reading.value;
  const opens = inZone(outer.lower, ctx.zone);
  const day =
    opens.clone().startOf("day").isSame(opens) &&
    opens.clone().add(1, "day").toISOString() === outer.upper
      ? civilDayIn(zone, opens.format("YYYY-MM-DD"))
      : undefined;
  const inner = whole.reading.value;
  return day &&
    (Date.parse(inner.lower) < day.lower || Date.parse(inner.upper) > day.upper)
    ? undefined
    : { ...span, ...whole };
}

/** One civil date as the zone named in the question counts it. */
function civilDayIn(
  token: string,
  date: string
): { readonly lower: number; readonly upper: number } | undefined {
  const fixed = /^(?:UTC|GMT)(?:\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?)?$/i.exec(
    token.trim()
  );
  const named = /^@(.+)$/.exec(token.trim());
  const start = fixed
    ? moment
        .utc(date)
        .subtract(
          (fixed[1] === "-" ? -1 : 1) *
            (Number(fixed[2] ?? 0) * 60 + Number(fixed[3] ?? 0)),
          "minutes"
        )
    : named && calendarZones.zoneExists(named[1])
      ? inZone(date, named[1])
      : undefined;
  return start
    ? { lower: start.valueOf(), upper: start.clone().add(1, "day").valueOf() }
    : undefined;
}

const LEAD_BEFORE_RE =
  /(?<!\b(?:came|come|comes|coming|went|go|goes|going|gone|got|get|gets|put|been|look|looked|read|ran|run))(?:^|\s)((?:right\s+)?(?:through|thru|until|till|up\s+to|up\s+until|since|as\s+of|before|prior\s+to)\s+(?:and\s+including\s+)?(?:the\s+(?:very\s+)?(?:end|start|beginning|close)\s+of\s+)?)$/i;

const LEAD_YEAR_RE = regExp(
  `${LEAD_BEFORE_RE.source.replace(/\$$/, "")}((?:19|20)\\d{2})(?![\\w:/.-])`,
  "i"
);

/** A range word left unread before a whole day, month or year. */
function leadApplied(scanned: Scanned, text: string, ctx: Context): Scanned {
  const [only, ...others] = scanned.found;
  if (!only) {
    // A plain year that no rule read behind the range word.
    const year = LEAD_YEAR_RE.exec(scanned.rest);
    if (!year) return scanned;
    const from = year.index + year[0].indexOf(year[1]);
    const to = year.index + year[0].length;
    const first = inZone(`${year[2]}-01-01`, ctx.zone);
    const said = text.slice(from, to).trim();
    const read = ledReading(
      year[1],
      {
        lower: first.toISOString(),
        upper: first.clone().add(1, "year").toISOString()
      },
      said,
      ctx
    );
    return read
      ? {
          found: [{ start: from, end: to, text: said, reading: read }],
          rest: blanked(scanned.rest, from, to)
        }
      : scanned;
  }
  if (others.length || only.reading.kind !== "range") return scanned;
  const own = /^of\s+/i.exec(text.slice(only.start))?.[0] ?? "";
  const lead = LEAD_BEFORE_RE.exec(scanned.rest.slice(0, only.start) + own);
  if (!lead) return scanned;
  const start = only.start + own.length - lead[1].length;
  const clause = text.slice(start, only.end).trim();
  const value = only.reading.value;
  const reading = ledReading(
    lead[1],
    value,
    clause,
    ctx,
    () => value.relative && movesWithClock(only.text, value, ctx)
  );
  return reading
    ? {
        found: [{ ...only, start, text: clause, reading }],
        rest: blanked(scanned.rest, start, only.end)
      }
    : scanned;
}

/** Whether the words give other dates when read 400 days later. */
function movesWithClock(
  words: string,
  value: Pick<Period, "lower" | "upper">,
  ctx: Context
): boolean {
  const clock = new Date(ctx.clock.valueOf() + 400 * 86_400_000);
  const later = {
    ...ctx,
    clock,
    today: calendarZones.civilAt(clock.toISOString(), ctx.zone)
  };
  const [again] = scan(words, later).found;
  return (
    again?.reading.kind !== "range" ||
    again.reading.value.lower !== value.lower ||
    again.reading.value.upper !== value.upper
  );
}

/** A range word before a whole day, month or year: read as before its plain date. */
function ledReading(
  lead: string,
  value: Pick<Period, "lower" | "upper">,
  clause: string,
  ctx: Context,
  fromNow: () => boolean = () => false
): Reading | undefined {
  const plain = plainPeriod(value, ctx.zone);
  if (!plain) return undefined;
  const [again, ...more] = scan(`${lead}${plain}`, ctx).found;
  if (again && !more.length && again.start === 0)
    return again.reading.kind === "range" &&
      !again.reading.value.relative &&
      fromNow()
      ? countedWith(again.reading)
      : again.reading;
  if (
    !/^(?:right\s+)?(?:through|thru|until|till|up\s|before\s|prior\s+to\s)/i.test(
      lead
    )
  )
    return undefined;
  const end =
    /(?:start|beginning)\s+of\s+$/i.test(lead) ||
    (/^(?:before|prior\s+to)\s/i.test(lead) &&
      !/(?:end|close)\s+of\s+$/i.test(lead))
      ? value.lower
      : value.upper;
  const from = ctx.inView
    ? new Date(ctx.inView.start).toISOString()
    : undefined;
  return from && from < end
    ? period({ lower: from, upper: end }, clause, "day", true, [
        "from the start of the range in view to the end named"
      ])
    : ask("from-when");
}

/** Words that make the date after them one end of a range. */
const RANGE_LEAD_RE =
  /^(?:right\s+)?(?:through|thru|until|till|up\s+to|up\s+until|since|as\s+of|before|after|by)\s+(?:and\s+including\s+)?(?:the\s+(?:very\s+)?(?:end|start|beginning|close)\s+of\s+)?/i;

/** A whole day, month or year as its plain date. */
function plainPeriod(
  period: { readonly lower: string; readonly upper: string },
  zone: string
): string | undefined {
  const first = inZone(period.lower, zone);
  const one = (unit: "year" | "month" | "day"): boolean =>
    first.clone().startOf(unit).isSame(first) &&
    first.clone().add(1, unit).toISOString() === period.upper;
  if (one("year")) return first.format("YYYY");
  if (one("month")) return first.format("MMMM YYYY");
  return one("day") ? first.format("D MMMM YYYY") : undefined;
}

/** The part read inside its frame, as one expression. */
function partInFrame(
  frame: Found,
  frameText: string,
  partText: string,
  ctx: Context,
  loose: boolean
): { readonly text: string; readonly reading: Found["reading"] } | undefined {
  if (frame.reading.kind !== "range") return undefined;
  const outer = frame.reading.value;
  const plain = plainFrame(outer, partText, ctx.zone);
  for (const candidate of [
    `${partText} ${frameText}`,
    `${partText} of ${frameText}`,
    `${partText} in ${frameText}`,
    `${partText} on ${frameText}`,
    `on ${frameText} ${partText}`,
    `on ${frameText} at ${partText}`,
    ...plain
  ]) {
    const counted: [number, number][] = [];
    const prepared = resolveDayPhrases(unchanged(candidate), ctx, counted).text;
    const scanned = scan(prepared, ctx);
    if (scanned.found.length !== 1) continue;
    const [only] = scanned.found;
    if (only.reading.kind !== "range") continue;
    if (/\w/.test(scanned.rest.replace(/\b(?:of|in|on|at|the)\b/gi, "")))
      continue;
    const inner = only.reading.value;
    if (
      !loose &&
      (Date.parse(inner.lower) < Date.parse(outer.lower) ||
        Date.parse(inner.upper) > Date.parse(outer.upper))
    )
      continue;
    return {
      text: candidate,
      reading: countedWith(
        only.reading,
        counted.length > 0 ||
          (plain.includes(candidate) &&
            outer.relative &&
            !inner.relative &&
            movesWithClock(frameText, outer, ctx))
      )
    };
  }
  return undefined;
}

const PRECISE_ASKS: readonly (readonly [RegExp, QuestionReason])[] = [
  [
    /\b\d{1,2}\s*\/\s*\d{1,2}(?:\/\d{2,4})?\b|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+twenty\s+\w+/i,
    "numeric-order"
  ],
  [
    /\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\s+week\b|\ba\s+week\s+(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i,
    "next-weekday"
  ],
  [/\b(?:in\s+the\s+evening|the\s+following\s+morning)\b/i, "clock-day"],
  [
    /\b(?:the\s+)?(?:alarm|handover|hndover|meeting|incident|arrest|clocks\s+went\s+back)\b|\b(?:leading\s+up\s+to|either\s+side\s+of)\s+(?:it|that|the)\b|\bbetween\s+the\s+first\s+and\s+second\s+\w+|\bday\s+(?:one|two|three|four|five)\b/i,
    "event-relative"
  ],
  [
    /\b(?<!\b(?:and|plus)\s+(?:the\s+|a\s+)?)(?:day|night|morning|afternoon|evening|week|weekend|fortnight|month|quarter|year)\s+(?:after|before)\s+(?:that|this|it|then)\b|\b(?:days?|nights?|weeks?|weekend|fortnight|months?|years?)\s+(?:that\s+)?(?:followed|preceded)\b|\b(?:starting|beginning|ending|from)\s+(?:a|an|one|two|three|four|five|six|seven|\d{1,2})\s+(?:days?|weeks?|fortnights?|months?|years?|hours?)\s+(?:before|after|earlier|later)(?=\s*(?:$|[,.;!?]))/i,
    "event-relative"
  ],
  [
    /\b(?:each|every)\s+(?:night|nite|day|working\s+day|quarter|month|week)\b|\bon\s+(?:mon|tues|wednes|thurs|fri|satur|sun)days\b/i,
    "recurring"
  ],
  [/\b\d{1,2}\s*[ap]m-ish\b/i, "several-dates"],
  [
    /\b(?:about|around|roughly|give\s+or\s+take|a\s+little\s+after|ages\s+ago|the\s+other\s+night|a\s+few\s+(?:minutes|weeks|days)|stroke\s+of)\b/i,
    "vague-period"
  ],
  [/\b(?:mother['’]s\s+day|carnival|ramazan|ramadan)\b/i, "named-period"],
  [
    /\bor\b(?:\s+(?:maybe|the))?|\bmaybe\s+through\b|\b(?:two|three|\d)\s+or\s+(?:three|four|\d)\b/i,
    "alternatives"
  ],
  [/\b(?:skip|leave\s+\w+\s+out|without|except)\b/i, "exclusion"],
  [
    /\b(?:evening|morning|afternoon|night)\s+(?:before|after)\s+\w+|\bend\s+of\s+the\s+(?:afternoon|morning|evening)|\bafter\s+hours\b|\bnight\s+shift\b/i,
    "part-of-day"
  ],
  [
    /\b(?:alongside|and\s+the\s+last|first\s+and\s+(?:second|third|fourth)|\w+\s+and\s+\w+\s+of\s+the\s+year|\d{1,2}:\d{2}\s*\/\s*\d{1,2}:\d{2})\b/i,
    "several-dates"
  ],
  [
    /\b(?:from|between)\s+(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:(?:and|to)\s+(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?!\s*(?:days?|weeks?|months?|years?|hours?|minutes?)\b)|last|yesterday)|\bround\s+\d{1,2}\b|\bten\s+thirty\b/i,
    "bare-hour"
  ],
  [
    /\b(?:prior\s+to|before|up\s+to)\s+(?:\d{4}-\d{2}-\d{2}|(?:the\s+)?end\s+of\s+(?:\d{4}|two\s+thousand))/i,
    "from-when"
  ],
  [/\b\d{1,2}[:h]\d{2}(?::\d{2})?\b/i, "clock-day"]
];

/** No pattern counts 64 blanks, so a run keeps only its ends and kinds of blank. */
const LONG_BLANK_RE = /\s{65,}/g;
const shortBlank = (run: string): string =>
  run.slice(0, 32) + [...new Set(run.slice(32, -32))].join("") + run.slice(-32);
const SHORTENED_RE = /(?<!\s)\s{64,}(?!\s)/g;

/** The words read, as typed before long blanks in them were shortened. */
function asTyped(
  outcome: Outcome | undefined,
  typed: string
): Outcome | undefined {
  if (!outcome) return outcome;
  const words = outcome.status === "resolved" ? outcome.clause : outcome.span;
  const source = words
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(SHORTENED_RE, (run) => `${run.slice(0, 32)}\\s*${run.slice(-32)}`);
  const found = new RegExp(source).exec(typed)?.[0];
  if (found === undefined || found === words) return outcome;
  return outcome.status === "resolved"
    ? { ...outcome, clause: found }
    : { ...outcome, span: found };
}

/** "Not all of today, just the last hour": the period after the comma. */
const LEADING_NOT_RE =
  /^\s*not\s+(?:all\s+of\s+|the\s+whole\s+of\s+|the\s+whole\s+)?(?<dropped>[^,;]+?)\s*[,;]\s*(?:(?:but|just|only|rather)\s+)*(?<kept>\S.*?)\s*[.?!]*$/i;
const MEANT_LEAD_RE = /^\s*i\s+mean[t]?\s+/i;
const BARE_NAME_RE = regExp(`^(?:${MONTH}|${WD})$`, "i");
const CONTRAST_RE =
  /^(.*?\S)\s*,?\s*(?:but\s+)?not\s+(?!(?:before|after|later|earlier|until|till|since|from|counting|including)\b)((?:[^,;.?!]|\.(?=\d))+?)\s*((?:[,;?!]|\.(?!\d)).*)?$/is;

/** Work composed forms may do in one read, many times what a sentence needs. */
const ANCHOR_LIMIT = 1_500;
let anchors = 0;
let depth = 0;

function spend(units = 1): void {
  anchors += units;
  if (anchors > ANCHOR_LIMIT)
    throw new CalendoError(
      "complexity-limit",
      "the text joins more dates and lengths than one reading can check; read a shorter part"
    );
}

/** The dates a new question names, by the module's own patterns; undefined means it names none. */
export function readDates(
  typedText: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  if (depth === 0) anchors = 0;
  depth++;
  try {
    const text = typedText.replace(LONG_BLANK_RE, shortBlank);
    const outcome = readDatesOnce(text, zone, referenceClock, inView);
    const typed = text === typedText ? outcome : asTyped(outcome, typedText);
    return depth === 1 ? fractionAsked(typed, referenceClock) : typed;
  } finally {
    depth--;
  }
}

const FRACTION_RE = /\d:\d{2}[.,]\d/;

/** Written fractions of a second ask for the whole seconds when the convention says so. */
function fractionAsked(
  outcome: Outcome | undefined,
  referenceClock: Date
): Outcome | undefined {
  if (
    outcome?.status !== "resolved" ||
    conventions().fractionalSeconds !== "ask" ||
    !FRACTION_RE.test(outcome.clause)
  )
    return outcome;
  const { range } = outcome;
  const lower = Math.floor(Date.parse(range.start) / 1000) * 1000;
  const upper = Math.ceil(Date.parse(range.endExclusive) / 1000) * 1000;
  if (
    lower === Date.parse(range.start) &&
    upper === Date.parse(range.endExclusive)
  )
    return outcome;
  const whole = rangeFromPeriod(
    {
      clause: range.span,
      lower: new Date(lower).toISOString(),
      upper: new Date(upper).toISOString(),
      precision: "second",
      relative: range.basis === "relative",
      inferred: range.basis === "inferred",
      ...(range.normalisation ? { rule: range.normalisation } : {})
    },
    range.zone,
    referenceClock
  );
  return {
    status: "clarify",
    span: outcome.clause,
    reason: "fractional-seconds",
    choices: [whole.label],
    offered: [{ label: whole.label, range: whole }]
  };
}

const LIST_JOIN_RE = /\s+(?:and|&)\s+/gi;
const COMPOUND_LENGTH_RE =
  /\b(?:ago|back|earlier|later|hence|from\s+now|before\s+(?:today|now)|after\s+(?:today|now))\b|\band\s+a\s+(?:half|quarter)\b|\bhundred\s+and\b/i;
const LIST_UNIT =
  "(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|fortnights?|months?|mths?|years?|yrs?)";
const LENGTH_JOIN_RE = regExp(
  `\\b(?:an?|${COUNT_WORD})\\s*${LIST_UNIT}\\s*,?\\s+(?:and|&)\\s+(?:an?|${COUNT_WORD})\\s*${LIST_UNIT}\\b`,
  "i"
);
/** "Yesterday and the next 2 hours": the length extends the period before it. */
const NEXT_LENGTH_RE = regExp(
  `^(?:the\\s+)?(?:next|following|coming|subsequent)\\s+(?:an?|${COUNT_WORD})\\s*${LIST_UNIT}$`,
  "i"
);
const LENGTH_SIDE_RE = regExp(
  `^(?:(?:the|a|an)\\s+)?(?:(?:last|past|next|previous|first|coming)\\s+)?(?:an?|${COUNT_WORD}|\\d+)?\\s*(?:${LEN_UNIT})s?$`,
  "i"
);
const SHARED_TAIL_RE = regExp(
  `^(?:(?:of|in|on)\\s+\\S.*|(?:19|20)\\d{2}|(?:last|this|next|nxt|previous|prev|following|coming)\\s+(?:week|wk|month|mth|mnth|year|yr|quarter|qtr|fortnight)|${MONTH}(?:,?\\s+(?:19|20)\\d{2})?)$`,
  "i"
);
const LIST_LEAD_RE = /^(?:in|on|during|for|at|over|throughout)\s+/i;
/** "and carry on through yesterday": the and goes on to the end of one range. */
const GOING_ON_RE = regExp(
  `^(?:then\\s+)?(?:${GOING_ON}\\b|(?:last(?:s|ed|ing)?|hold(?:s|ing)?|held)\\s+(?=(?:right\\s+|straight\\s+)?(?:up\\s+)?(?:to|until|till|through|thru)\\b)|(?:end(?:s|ed|ing)?|stop(?:s|ped|ping)?|finish(?:es|ed|ing)?|clos(?:e|es|ed|ing))\\b(?!\\s+of\\b)|(?:(?:right|straight)\\s+)?(?:up\\s+)?(?:to|until|till|through|thru)\\b)`,
  "i"
);
const LIST_LEAD_BEFORE_RE = /\b(?:in|on|during|for|at|over|throughout)\s+$/i;
const CLOCK_ONLY_RE = /^\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?$/i;
const LAST_CLOCK_RE =
  /^(.*?\S)\s+(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?$/i;

/** "February and April of 2025": two periods, each read with the words they share. */
function listedPeriods(
  reading: Outcome,
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  if (
    reading.status === "clarify" &&
    reading.reason !== "several-dates" &&
    reading.reason !== "unread"
  )
    return undefined;
  const span = reading.status === "resolved" ? reading.clause : reading.span;
  const joins = [...span.matchAll(LIST_JOIN_RE)];
  if (
    joins.length !== 1 ||
    COMPOUND_LENGTH_RE.test(span) ||
    LENGTH_JOIN_RE.test(span)
  )
    return undefined;
  const at = original.indexOf(span);
  if (
    at < 0 ||
    /\b(?:between|from)\b/i.test(span) ||
    /\b(?:between|from)\s+(?:the\s+)?$/i.test(original.slice(0, at))
  )
    return undefined;
  const left = span.slice(0, joins[0].index).trim().replace(/,$/, "");
  const right = span.slice(joins[0].index + joins[0][0].length).trim();
  const [opens, closes] = [
    /\b(?:start|beginning)\b(?!\s+of\b)/i,
    /\bend\b(?!\s+of\b)/i
  ];
  if (
    !left ||
    !right ||
    (opens.test(left) && closes.test(right)) ||
    (closes.test(left) && opens.test(right)) ||
    LENGTH_SIDE_RE.test(left) ||
    NEXT_LENGTH_RE.test(right) ||
    GOING_ON_RE.test(right) ||
    left.toLowerCase() === right.toLowerCase()
  )
    return undefined;
  const read = (text: string): Outcome | undefined =>
    readDates(text, zone, referenceClock, inView);
  const head = CLOCK_ONLY_RE.test(right) ? LAST_CLOCK_RE.exec(left) : null;
  const lead =
    LIST_LEAD_RE.exec(left)?.[0] ??
    LIST_LEAD_BEFORE_RE.exec(original.slice(0, at))?.[0] ??
    "";
  const readPart = (text: string): readonly [string, Outcome | undefined] => {
    const alone = read(text);
    return alone?.status === "resolved" || !lead || text.startsWith(lead)
      ? [text, alone]
      : [`${lead}${text}`, read(`${lead}${text}`)];
  };
  const [secondText, second] = readPart(
    head ? `${head[1]} at ${right}` : right
  );
  if (second?.status !== "resolved") return undefined;
  const words = right.split(/\s+/);
  let firstPart: readonly [string, Outcome | undefined] | undefined;
  for (let index = 1; index < words.length && !firstPart; index++) {
    const tail = words.slice(index).join(" ");
    if (!SHARED_TAIL_RE.test(tail)) continue;
    const outcome = read(`${left} ${tail}`);
    if (outcome?.status === "resolved")
      firstPart = [`${left} ${tail}`, outcome];
  }
  const [firstText, first] = firstPart ?? readPart(left);
  if (first?.status !== "resolved") return undefined;
  const parts = [
    [firstText, first.range],
    [secondText, second.range]
  ] as const;
  const [one, two] = [first.range, second.range];
  const apart =
    Date.parse(one.endExclusive) < Date.parse(two.start) ||
    Date.parse(two.endExclusive) < Date.parse(one.start);
  if (!apart && reading.status === "resolved") return undefined;
  const asked = reading.status === "clarify" ? (reading.choices ?? []) : [];
  if (
    asked.length === parts.length &&
    asked.every((choice, index) => {
      const again = read(choice);
      return (
        again?.status === "resolved" &&
        again.range.start === parts[index][1].start &&
        again.range.endExclusive === parts[index][1].endExclusive
      );
    })
  )
    return undefined;
  const labels = parts.map(([text]) => text.replace(LIST_LEAD_RE, ""));
  return {
    status: "clarify",
    span: span.trim(),
    reason: "several-dates",
    choices: labels,
    offered: parts.map(([, range], index) => ({ label: labels[index], range }))
  };
}

const MIDNIGHT_DATE = `(?:(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?|(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th))(?:,?\\s+(?:19|20)\\d{2})?|\\d{4}-\\d{2}-\\d{2}`;
const MIDNIGHT_DAY = `(?:today|yesterday|tomorrow|(?:(?:last|this|next)\\s+)?${WD}(?:,?\\s+(?:${MIDNIGHT_DATE}))?|${MIDNIGHT_DATE})(?![\\w])`;
/** "3 hours before midnight today": midnight may open or close the day. */
const MIDNIGHT_OFFSET_RE = regExp(
  `\\b(?<length>(?:${COUNT_WORD}|an?|half\\s+an?)\\s+(?:hours?|hrs?|minutes?|mins?|seconds?|secs?)(?:\\s+and\\s+(?:${COUNT_WORD}|a)\\s+(?:half|minutes?|mins?))?)\\s+(?<side>before|after)\\s+midnight\\s+(?:on\\s+)?(?<day>${MIDNIGHT_DAY})`,
  "i"
);
const MIDNIGHT_TONIGHT_RE =
  /\b(?:at\s+)?midnight\s+tonight\b|\btonight\s+at\s+midnight\b/i;
const OPEN_END_BEFORE_RE =
  /(?<!\b(?:hours?|hrs?|minutes?|mins?|seconds?|secs?)\s+)(?:\b(?:until|till|til|before|by|up\s+to|to|and|through|thru)\s+|[-–]\s*)$/i;

/** "Midnight tonight" closes today. */
function midnightTonight(
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  const said = MIDNIGHT_TONIGHT_RE.exec(original);
  if (!said) return undefined;
  const before = original.slice(0, said.index);
  const written = OPEN_END_BEFORE_RE.test(before)
    ? "midnight today"
    : /^(?:at|tonight)\b/i.test(said[0])
      ? "at midnight at the end of today"
      : "midnight at the end of today";
  const reread = readDates(
    before + written + original.slice(said.index + said[0].length),
    zone,
    referenceClock,
    inView
  );
  if (!reread) return undefined;
  const typed = (span: string): string =>
    span.includes(written) ? span.replace(written, said[0]) : span;
  return reread.status === "clarify"
    ? { ...reread, span: typed(reread.span) }
    : { ...reread, clause: typed(reread.clause) };
}

/** A length before or after midnight on a day: from the start or the end of it. */
function midnightOffset(
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  const said = MIDNIGHT_OFFSET_RE.exec(original);
  if (!said) return undefined;
  const { length, side, day } = said.groups!;
  const offered = ["start", "end"].flatMap((edge) => {
    const label = `${length} ${side} the ${edge} of ${day}`;
    const reread = readDates(
      original.slice(0, said.index) +
        label +
        original.slice(said.index + said[0].length),
      zone,
      referenceClock,
      inView
    );
    return reread?.status === "resolved"
      ? [{ label, range: reread.range }]
      : [];
  });
  return offered.length === 2
    ? {
        status: "clarify",
        span: said[0],
        reason: "part-of-period",
        choices: offered.map((entry) => entry.label),
        offered
      }
    : clarifyOf(said[0], "part-of-period");
}

const AFTER_FIX =
  "(?:i\\s+mean|i\\s+meant|to\\s+be\\s+(?:exact|precise)|rather)";
const FIX_UNIT =
  "(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|fortnights?|months?|years?|yrs?|quarters?)";
const FIX_MARKER =
  "(?:no,?\\s+sorry,?(?:\\s+i\\s+meant?)?|sorry,?\\s+i\\s+meant?|no,?\\s+i\\s+meant?|i\\s+meant?|or\\s+rather|no,?\\s+wait|wait|no,?\\s+make\\s+(?:that|it)|make\\s+(?:that|it)|scratch\\s+that|correction|but\\s+i\\s+meant|no,?\\s+actually|sorry|hang\\s+on|my\\s+mistake|no(?=,)|(?<=[,;]\\s*)actually)";
const CORRECTION_RE = regExp(
  `^(?:i\\s+said\\s+)?(?<said>.*?\\S)\\s*[,;:-]?\\s+${FIX_MARKER},?\\s+(?<fixed>\\S.*?)\\s*[.?!]*$`,
  "i"
);
const MARKER_RE = regExp(
  `\\s${FIX_MARKER}\\b|\\b(?:rather\\s+than|instead\\s+of)\\b|\\s${AFTER_FIX}\\s*[.?!]*$`,
  "i"
);
/** "Twenty sixteen, uh, twenty seventeen I mean": the marker after the new words. */
const TRAILING_FIX_RE = regExp(
  `^(?<said>.*?\\S)\\s*[,;]\\s*(?:(?:uh|um|erm|er|ah),?\\s+)?(?<fixed>\\S.*?)\\s*,?\\s+${AFTER_FIX}\\s*[.?!]*$`,
  "i"
);
const FIX_LENGTH_RE = regExp(
  `^(?:(?<count>${COUNT_WORD}|an?)\\s+)?(?<unit>${FIX_UNIT})$`,
  "i"
);
const SAID_LENGTH_RE = regExp(
  `\\b(?<count>${COUNT_WORD}|an?)\\s+(?<unit>${FIX_UNIT})(?![\\w])`,
  "gi"
);
const FIX_REFERENCE_RE =
  /^(?<head>.*\b(?:before|after))\s+(?:it|that|then)\b(?<tail>.*)$/i;
/** New words after a correction marker longer than this are read as they are. */
const FIX_WORDS = 24;
const LEADING_FIX_RE = regExp(`^(?:${FIX_MARKER}[,;:]?\\s+)+`, "i");
const INSTEAD_RE =
  /^(?<kept>.*?\S)\s*,?\s+(?:rather\s+than|instead\s+of)\s+(?<dropped>\S.*?)\s*[.?!]*$/i;
const DROPPED_ZONE_RE = regExp(
  `\\s(?<zone>${ZONE_ABBREVIATION}|(?:UTC|GMT)?[+-]\\d{1,2}(?::?\\d{2})?)$`,
  "i"
);
const PART_OF_KEPT_RE = /^(?:its|their)\s+\S/i;
const OPEN_FIX_RE = /^(?:maybe|perhaps|possibly|probably|or|i\s+think)\s+/i;
const VAGUE_FIX_RE =
  /\b(?:some\s*time|later|earlier|after\s+that|before\s+that|around\s+then|a\s+(?:bit|while|few\s+\w+)|another\s+(?:day|time|week|month))\b/i;
/** "No sorry, April something": a correction that is itself unsure is asked about. */
const UNSURE_FIX_RE =
  /\b(?:something|some\s*(?:time|day|date|point|while)|at\s+some\s+stage|or\s+so|or\s+thereabouts)\b/i;
const FIX_KEYWORD_RE =
  /^(?:through|thru|to|until|till|from|since|on|in|at|before|after|during|between|by)$/i;
const RANGE_END_WORD_RE = /^(?:through|thru|to|until|till|til)$/i;
const FIX_LEAD_RE = /^(?:on|in|at|during|for|from|since|by)\s/i;
const FIX_NUMBER_RE = regExp(
  `^(?<count>\\d{1,3}(?:[:.]\\d{2})?|${NUMBER_WORD})(?<meridiem>\\s?[ap]\\.?m\\b\\.?)?(?:\\s+(?<rest>.+))?$`,
  "i"
);
const SPOKEN_YEAR_FIX_RE =
  /^(?:(?:nineteen|twenty)(?:[\s-]+[a-z]+){1,2}|two\s+thousand(?:\s+and)?(?:[\s-]+[a-z]+){0,2})$/i;
const NUMBER_TOKEN_RE = regExp(
  `\\b(?:\\d{1,3}(?:[:.]\\d{2})?|${NUMBER_WORD})(?=\\b|\\s?[ap]\\.?m\\b)`,
  "gi"
);
const UNIT_OR_MONTH_RE = regExp(
  `^(?:(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|fortnights?|months?|years?|yrs?)\\b|${MONTH}\\b)`,
  "i"
);
const NUMBER_ATTACHED_RE =
  /^(?:o['’]?clock|[ap]\.?m\.?|in\s+the\s+(?:morning|afternoon|evening)|at\s+night)\b/i;
const RELATIVE_FIX_RE = /^the\s+(?:day|week|month|year)\s+(?:before|after)$/i;
const LONE_UNIT_RE =
  /^(?:days?|weeks?|months?|years?|quarters?|weekends?|morning|afternoon|evening|night)$/i;
const CALENDAR_WORD_RE = /\b(?:calendar|whole|full|complete|entire)\b/i;
const ROLLING_LAST_RE = regExp(
  `\\b(?:last|past|previous)\\s+(?<len>${COUNT_WORD}\\s+(?:days?|weeks?))\\b`,
  "i"
);

interface Repair {
  readonly text: string;
  readonly old: string;
}

const readsAsDate = (outcome: Outcome | undefined): outcome is Outcome =>
  outcome !== undefined &&
  (outcome.status === "resolved" || outcome.reason !== "unread");

const FIX_HOUR =
  "(?:\\d{1,2}(?:[:.]\\d{2})?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:\\s?[ap]\\.?m\\b\\.?)?";
const FIX_HOURS = `${FIX_HOUR}\\s*(?:-|–|to|until|till|through|thru)\\s*${FIX_HOUR}`;
const FIX_RANGE_RE = regExp(
  `^(?:from\\s+)?(?<hours>${FIX_HOURS})(?![\\w:])(?:\\s+(?<rest>.+))?$`,
  "i"
);
const HOURS_RE = regExp(`(?<![\\w:.])${FIX_HOURS}(?![\\w:])`, "gi");
/** The parts of a date a correction can leave out, so they carry over. */
const DATE_PARTS: readonly RegExp[] = [
  regExp(
    `(?:\\b(?:of|in)\\s+)?\\b(?:(?:19|20)\\d{2}(?![\\d:.])|(?:last|this|next|previous|coming)\\s+year\\b)`,
    "i"
  ),
  regExp(`(?:\\bof\\s+)?\\b${MONTH}(?![\\w])`, "i"),
  regExp(
    `\\b(?:on\\s+)?(?:(?:last|this|next)\\s+)?${WD}\\b|\\b(?:today|yesterday|tomorrow)\\b`,
    "i"
  ),
  /(?:\bin\s+the\s+)?\b(?:morning|afternoon|evening)\b|\b(?:at\s+)?night\b|\btonight\b/i,
  /(?:\bat\s+)?\b\d{1,2}(?::\d{2})?\s?[ap]\.?m\b\.?|(?:\bat\s+)?\b\d{1,2}:\d{2}\b/i
];

/** The parts of a date in the replaced words that the correction does not restate. */
function carried(old: string, fixed: string): readonly string[] {
  return DATE_PARTS.flatMap((part) => {
    const found = part.test(fixed) ? null : part.exec(old);
    return found && found[0].trim() !== old.trim()
      ? [[found.index, found[0].trim()] as const]
      : [];
  })
    .sort(([one], [other]) => one - other)
    .map(([, text]) => text);
}

const restates = (text: string): boolean =>
  DATE_PARTS.some((part) => part.test(text));
const TWO_SIDED_RE =
  /\b(?:from|between)\b.*\b(?:to|through|thru|until|till|and)\b|\S\s*(?:[-–]|\b(?:through|thru|to|until|till)\b)\s*\S/i;
const CLAUSE_LEAD_RE =
  /^(?:on|in|at|during|for|since|by|until|till|before|after|from)\s+/i;

/** "Four hours ago, no make that six": the said part with the correction put in. */
function corrected(
  said: Outcome,
  saidText: string,
  fixed: string,
  read: (text: string) => Outcome | undefined
): Repair | undefined {
  const fitted = (
    head: string,
    put: string,
    old: string,
    tail = ""
  ): string => {
    const extra = carried(old, put);
    if (!extra.length) return `${head}${put}${tail}`;
    const own = read(put);
    const words = own && (own.status === "resolved" ? own.clause : own.span);
    const at = words ? put.indexOf(words) : -1;
    const cut = at >= 0 && words ? at + words.length : put.length;
    const full = `${head}${put.slice(0, cut)} ${extra.join(" ")}${put.slice(cut)}${tail}`;
    return readsAsDate(read(full)) ? full : `${head}${put}${tail}`;
  };
  const words = saidText.split(/\s+/);
  const lower = words.map((word) => word.toLowerCase());
  const first = fixed.split(/\s+/)[0].toLowerCase();
  const end = RANGE_END_WORD_RE.test(first);
  const at = lower.reduce(
    (found, word, index) =>
      (end ? RANGE_END_WORD_RE.test(word) : word === first) ? index : found,
    -1
  );
  if (FIX_KEYWORD_RE.test(first) && at >= 0) {
    const head = words.slice(0, at).join(" ");
    return {
      text: fitted(head ? `${head} ` : "", fixed, words.slice(at).join(" ")),
      old: words.slice(at).join(" ")
    };
  }
  const hours = FIX_RANGE_RE.exec(fixed)?.groups;
  const span = hours && [...saidText.matchAll(HOURS_RE)].pop();
  if (hours && span?.index !== undefined) {
    const after = saidText.slice(span.index + span[0].length);
    const rest = hours.rest ?? "";
    const head = saidText.slice(0, span.index);
    return {
      text: restates(rest)
        ? fitted(head, `${hours.hours} ${rest}`, after)
        : `${head}${hours.hours}${after}${rest ? ` ${rest}` : ""}`,
      old: span[0]
    };
  }
  const number = FIX_NUMBER_RE.exec(fixed)?.groups;
  if (
    number &&
    !UNIT_OR_MONTH_RE.test(number.rest ?? "") &&
    !SPOKEN_YEAR_FIX_RE.test(fixed)
  ) {
    const last = [...saidText.matchAll(NUMBER_TOKEN_RE)].pop();
    if (last?.index !== undefined) {
      const rest = number.rest ?? "";
      const attached = NUMBER_ATTACHED_RE.test(rest);
      const end = last.index + last[0].length;
      const meridiem =
        /^\s?[ap]\.?m\b\.?/i.exec(saidText.slice(end))?.[0] ?? "";
      const after = saidText.slice(end + meridiem.length);
      const head = saidText.slice(0, last.index);
      const hour = `${number.count}${number.meridiem ?? ""}`;
      return {
        text:
          rest && !attached && restates(rest)
            ? fitted(head, `${hour} ${rest}`, after)
            : `${head}${hour}${attached ? ` ${rest}` : ""}${after}${rest && !attached ? ` ${rest}` : ""}`,
        old: `${last[0]}${meridiem}`
      };
    }
  }
  const length = FIX_LENGTH_RE.exec(fixed)?.groups;
  const saidLength = length && [...saidText.matchAll(SAID_LENGTH_RE)].pop();
  if (length && saidLength?.index !== undefined) {
    const count = length.count ?? saidLength.groups?.count ?? "";
    const single = /^(?:an?|one|1)$/i.test(count);
    const unit = single
      ? length.unit.replace(/s$/i, "")
      : length.unit.replace(/(?<!s)$/i, "s");
    const text = `${saidText.slice(0, saidLength.index)}${count} ${unit}${saidText.slice(saidLength.index + saidLength[0].length)}`;
    if (readsAsDate(read(text))) return { text, old: saidLength[0] };
  }
  const clause = said.status === "resolved" ? said.clause : said.span;
  const reference = FIX_REFERENCE_RE.exec(fixed)?.groups;
  if (reference && saidText.includes(clause)) {
    const text = saidText.replace(
      clause,
      `${reference.head} ${clause}${reference.tail}`
    );
    if (readsAsDate(read(text))) return { text, old: clause };
  }
  if (RELATIVE_FIX_RE.test(fixed) && saidText.includes(clause))
    return {
      text: saidText.replace(clause, `${fixed} ${clause}`),
      old: clause
    };
  const whole = saidText.indexOf(clause);
  if (
    whole >= 0 &&
    (said.status === "resolved" || said.reason !== "several-dates") &&
    !TWO_SIDED_RE.test(clause) &&
    (readsAsDate(read(fixed)) ||
      (CLAUSE_LEAD_RE.test(clause) &&
        !CLAUSE_LEAD_RE.test(fixed) &&
        readsAsDate(read(`${CLAUSE_LEAD_RE.exec(clause)?.[0] ?? ""}${fixed}`))))
  ) {
    const lead = CLAUSE_LEAD_RE.exec(clause)?.[0] ?? "";
    const text = fitted(
      saidText.slice(0, whole),
      CLAUSE_LEAD_RE.test(fixed) ? fixed : `${lead}${fixed}`,
      clause,
      saidText.slice(whole + clause.length)
    );
    if (readsAsDate(read(text))) return { text, old: clause };
  }
  for (let at = words.length - 1; at >= Math.max(0, words.length - 6); at--) {
    const part = words.slice(at).join(" ");
    if (
      part.toLowerCase() === fixed.toLowerCase() ||
      LONE_UNIT_RE.test(part) ||
      !readsAsDate(read(part))
    )
      continue;
    const lead = FIX_LEAD_RE.exec(part);
    const leads =
      lead && !FIX_LEAD_RE.test(fixed) ? [lead[0]] : ["", "in ", "on "];
    const head = words.slice(0, at).join(" ");
    for (const word of leads) {
      const text = fitted(head ? `${head} ` : "", `${word}${fixed}`, part);
      const outcome = read(text);
      if (!readsAsDate(outcome)) continue;
      if (
        said.status === "resolved" &&
        (outcome.status !== "resolved" ||
          said.range.precision !== outcome.range.precision)
      )
        continue;
      return { text, old: part };
    }
  }
  return undefined;
}
const sameRange = (one?: Outcome, other?: Outcome): boolean =>
  one?.status === "resolved" &&
  other?.status === "resolved" &&
  one.range.start === other.range.start &&
  one.range.endExclusive === other.range.endExclusive &&
  one.range.precision === other.range.precision;

const withClause = (
  outcome: Outcome,
  clause: string,
  note?: string
): Outcome =>
  outcome.status === "resolved"
    ? {
        ...outcome,
        clause,
        range: {
          ...outcome.range,
          span: clause,
          ...(note
            ? {
                normalisation: outcome.range.normalisation
                  ? `${note}; ${outcome.range.normalisation}`
                  : note
              }
            : {})
        }
      }
    : { ...outcome, span: clause };

/** A correction reads the corrected part only; an open one asks between the two. */
function correction(
  original: string,
  zone: string,
  referenceClock: Date,
  inView: ContextRange | undefined,
  plain: () => Outcome | undefined
): Outcome | undefined {
  const read = (text: string): Outcome | undefined =>
    readDates(text, zone, referenceClock, inView);
  const instead = INSTEAD_RE.exec(original)?.groups;
  if (instead && !MARKER_RE.test(instead.dropped)) {
    const zoneSaid = DROPPED_ZONE_RE.exec(instead.dropped)?.groups?.zone;
    const kept = read(
      zoneSaid && !DROPPED_ZONE_RE.test(instead.kept)
        ? `${instead.kept} ${zoneSaid}`
        : instead.kept
    );
    if (
      readsAsDate(kept) &&
      (readsAsDate(read(instead.dropped)) ||
        PART_OF_KEPT_RE.test(instead.dropped))
    ) {
      const rolling =
        CALENDAR_WORD_RE.test(instead.dropped) &&
        !CALENDAR_WORD_RE.test(instead.kept)
          ? ROLLING_LAST_RE.exec(instead.kept)?.groups?.len
          : undefined;
      const length = rolling ? lengthOf(rolling) : undefined;
      const counted = length && read(`the last ${length.ms / 3_600_000} hours`);
      const outcome =
        counted?.status === "resolved"
          ? withClause(
              counted,
              kept.status === "resolved" ? kept.clause : kept.span
            )
          : kept;
      const usual = plain();
      return sameRange(outcome, usual) ? usual : outcome;
    }
  }
  const trailing = CORRECTION_RE.test(original)
    ? undefined
    : TRAILING_FIX_RE.exec(original)?.groups;
  const fix = trailing
    ? CORRECTION_RE.exec(`${trailing.said}, I meant ${trailing.fixed}`)?.groups
    : CORRECTION_RE.exec(original)?.groups;
  if (fix && !trailing) partOf(fix.fixed, original);
  const words = fix?.fixed.replace(LEADING_FIX_RE, "");
  if (words) partOf(` ${words}`, original);
  if (
    !fix ||
    !words ||
    MARKER_RE.test(` ${words}`) ||
    words.split(/\s+/).length > FIX_WORDS
  )
    return plain();
  const said = read(fix.said);
  if (!readsAsDate(said)) return plain();
  const open = OPEN_FIX_RE.exec(words);
  const fixed = words.slice(open?.[0].length ?? 0);
  if (UNSURE_FIX_RE.test(fixed)) return clarifyOf(fixed, "vague-period");
  const saidClause = said.status === "resolved" ? said.clause : said.span;
  const span = original
    .slice(Math.max(0, original.indexOf(saidClause)))
    .replace(/[\s.?!]+$/, "");
  const change = corrected(said, fix.said, fixed, read);
  const outcome = change && read(change.text);
  if (!change || !readsAsDate(outcome))
    return VAGUE_FIX_RE.test(fixed)
      ? clarifyOf(fixed, "vague-period")
      : plain();
  if (open) return clarifyOf(span, "alternatives");
  const usual = plain();
  return sameRange(outcome, usual)
    ? usual
    : withClause(outcome, span, `"${change.old}" read as "${fixed}"`);
}

/** "April 2020, April fifteenth that is": new words that name the date again. */
const RESTATE_RE =
  /^(?<said>.*?\S)\s*,\s*(?:(?:that\s+is|that['’]s|i\.e\.?|namely),?\s+(?<before>\S.*?)|(?<after>\S.*?),?\s+that\s+is)\s*[.?!]*$/i;

function restatement(
  original: string,
  read: (text: string) => Outcome | undefined
): Outcome | undefined {
  const parts = RESTATE_RE.exec(original)?.groups;
  const again = parts?.before ?? parts?.after;
  if (!parts || !again) return undefined;
  const said = read(parts.said);
  if (said?.status !== "resolved") return undefined;
  const span = original
    .slice(Math.max(0, original.indexOf(said.clause)))
    .replace(/[\s.?!]+$/, "");
  const period = said.clause.replace(/^(?:in|on|during|for)\s+/i, "");
  for (const text of [
    again,
    `${again} ${said.range.startDay.slice(0, 4)}`,
    `${again} of ${period}`
  ]) {
    const outcome = read(text);
    if (
      outcome?.status === "resolved" &&
      Date.parse(outcome.range.start) >= Date.parse(said.range.start) &&
      Date.parse(outcome.range.endExclusive) <=
        Date.parse(said.range.endExclusive)
    )
      return withClause(outcome, span);
  }
  return undefined;
}

const YEAR_ALONE_RE = /^(?:19|20)\d{2}$/;
/** "Exactly 2024 euros", "more than 2026 connections": an amount, not a year. */
const AMOUNT_BEFORE_RE =
  /(?:\b(?:exactly|above|below|over|under|than|least|most|numbered|number|no\.?|band|id|code|rate|balance|size|total|count)|[\d.,#$€£])\s*$/i;
/** "Founders Day 2025": a year after a name the reader does not know. */
const NAME_BEFORE_RE =
  /(?:\b(?:day|days|eve|night|week|weekend|sale|sales|festival|fair|f[eê]te|carnival|parade|marathon|race|tournament|championships?|concert|gala|reunion|trip|tour|camp|retreat|ceremony|election|census|show|cup|games|season|term|holidays?|anniversary|party|conference|summit|expo|launch|release)|\b\p{Lu}\p{Ll}+(?:['’]s?)?)\s*$/u;
const AMOUNT_AFTER_RE =
  /^\s*(?:[a-z]+\s+)?(?:euros?|dollars?|pounds?|usd|eur|gbp|aed|dirhams?|riyals?|yen|bytes?|kb|mb|gb|tb|points?|items?|units?|rows?|people|users?|connections?|km|miles?|metres?|meters?|kg|grams?|%|percent|years|decades?|centur(?:y|ies)|era|millenni(?:um|a))\b/i;

/** "At first light on Friday": the hours are asked on the day that was said. */
function dayKept(
  outcome: Outcome | undefined,
  original: string,
  read: (text: string) => Outcome | undefined
): Outcome | undefined {
  if (outcome?.status !== "clarify" || outcome.reason !== "part-of-day")
    return outcome;
  const at = original.indexOf(outcome.span);
  const rest =
    at < 0
      ? ""
      : `${original.slice(0, at)} ${original.slice(at + outcome.span.length)}`;
  const day = /\p{L}/u.test(rest) ? read(rest) : undefined;
  return day?.status === "resolved" &&
    day.range.precision === "day" &&
    day.range.startDay === day.range.endDay
    ? { ...outcome, day: day.range }
    : outcome;
}

/** "2024 Lina call count": a year with no time word offers that year. */
function yearAlone(
  outcome: Outcome | undefined,
  original: string,
  read: (text: string) => Outcome | undefined
): Outcome | undefined {
  if (
    outcome?.status !== "clarify" ||
    outcome.reason !== "unread" ||
    !YEAR_ALONE_RE.test(outcome.span)
  )
    return undefined;
  const at = original.indexOf(outcome.span);
  const before = original.slice(0, at);
  const after = original.slice(at + outcome.span.length);
  if (
    AMOUNT_BEFORE_RE.test(before) ||
    NAME_BEFORE_RE.test(before) ||
    AMOUNT_AFTER_RE.test(after) ||
    // "On 9 June from the old handset 2024": the year may belong to that day.
    read(`${before} ${after}`)
  )
    return undefined;
  const year = read(`in ${outcome.span}`);
  if (year?.status !== "resolved") return undefined;
  return {
    status: "clarify",
    span: outcome.span,
    reason: "year-alone",
    choices: [year.range.label],
    offered: [{ label: year.range.label, range: year.range }]
  };
}

/** "Last month, or was it the month before": both readings are offered. */
const OR_SAID_RE =
  /^(?<first>.*?\S)\s*,?\s+(?:or(?:\s+(?:was\s+it|maybe|perhaps|possibly))?|possibly|maybe|perhaps)\s+(?:(?:it\s+was|was\s+it)\s+)?(?<second>\S.*?)\s*[.?!]*$/i;
const TWO_COUNTS_RE = regExp(
  `^(?<lead>.*?)(?<![\\w:/.-])(?<!\\b(?:from|between)\\s+)(?<low>\\d{1,3}|${NUMBER_WORD})(?:\\s*(?:to|or(?:\\s+(?:maybe|perhaps|possibly))?)\\s*|(?<=\\d)\\s*[-–]\\s*(?=\\d))(?<high>\\d{1,3}|${NUMBER_WORD})(?<tail>\\s+(?:seconds?|minutes?|hours?|days?|nights?|weeks?|fortnights?|months?|years?)\\b.*)$`,
  "i"
);
const COUNTED_TWICE_RE = regExp(
  `^(?<lead>.*?)(?<![\\w:/.-])(?<low>(?:\\d{1,3}|${NUMBER_WORD})\\s+(?:seconds?|minutes?|hours?|days?|nights?|weeks?|fortnights?|months?|years?))\\s*,?\\s+or(?:\\s+(?:maybe|perhaps|possibly))?\\s+(?<high>(?:\\d{1,3}|${NUMBER_WORD})\\s+(?:seconds?|minutes?|hours?|days?|nights?|weeks?|fortnights?|months?|years?))(?<tail>\\s.*)?$`,
  "i"
);
const COUNT_ALONE_RE = regExp(`^(?:\\d{1,3}|${NUMBER_WORD})$`, "i");
const COUNTED_RE = regExp(
  `\\b(?:an?|\\d{1,3}|${NUMBER_WORD})\\s+(seconds?|minutes?|hours?|days?|nights?|weeks?|fortnights?|months?|years?)\\b`,
  "i"
);
const YEAR_SAID_RE = /\b(?:19|20)\d{2}\b/;
const NEIGHBOUR_RE =
  /^(?:the\s+)?(?:(?<unit>day|week|month|year)|one)\s+(?<side>before|after)(?:\s+(?:that|it|then))?$/i;
const CLOCK_AGAIN_RE =
  /^(?:at\s+)?(?:\d{1,2}(?:[:.]\d{2})?(?:\s*[ap]\.?m\.?|\s+in\s+the\s+(?:morning|afternoon|evening)|\s+at\s+night)?|noon|midnight)$/i;
const CLOCK_TO_SWAP_RE =
  /(?<![\w:.])\d{1,2}(?:[:.]\d{2})?(?:\s*[ap]\.?m\.?)?(?![\w:])/i;
const CLOCK_LEAD_RE =
  /^(?:at\s+)?(?<clock>\d{1,2}(?:[:.]\d{2})?(?:\s*[ap]\.?m\.?)?)(?<tail>\s+\S.*)$/i;
const LISTED_BEFORE_RE =
  /\b\d{1,2}(?:st|nd|rd|th)?\s*,\s*\d{1,2}(?:st|nd|rd|th)?$/i;
const CLOCK_END_RE = /(?<![\w:.])\d{1,2}(?:[:.]\d{2})?(?:\s*[ap]\.?m\.?)?$/i;

function alternativesSaid(
  original: string,
  read: (text: string) => Outcome | undefined
): Outcome | undefined {
  const counts = TWO_COUNTS_RE.exec(original)?.groups;
  const twice = COUNTED_TWICE_RE.exec(original)?.groups;
  const said = counts
    ? {
        first: `${counts.lead}${counts.low}${counts.tail}`,
        second: `${counts.lead}${counts.high}${counts.tail}`
      }
    : twice
      ? {
          first: `${twice.lead}${twice.low}${twice.tail ?? ""}`,
          second: `${twice.lead}${twice.high}${twice.tail ?? ""}`
        }
      : OR_SAID_RE.exec(original)?.groups;
  // "4, 5 or 8 March" lists more readings than two.
  if (!said || LISTED_BEFORE_RE.test(said.first)) return undefined;
  const lead = CLOCK_END_RE.test(said.first)
    ? CLOCK_LEAD_RE.exec(said.second)?.groups
    : undefined;
  // "At 9 or 10 this morning": the words after the second clock fit both.
  const shared = lead && {
    first: `${said.first}${lead.tail}`,
    second: `${said.first.replace(CLOCK_END_RE, () => lead.clock)}${lead.tail}`
  };
  const year = YEAR_SAID_RE.exec(said.second);
  const first =
    (shared && read(shared.first)) ||
    (year &&
      !YEAR_SAID_RE.test(said.first) &&
      read(`${said.first} ${year[0]}`)) ||
    read(said.first);
  if (first?.status !== "resolved" && first?.reason !== "bare-hour")
    return undefined;
  const neighbour = NEIGHBOUR_RE.exec(said.second)?.groups;
  const unit =
    first.status === "resolved" &&
    (neighbour?.unit ??
      (["day", "week", "month", "year"].includes(first.range.precision)
        ? first.range.precision
        : undefined));
  const second = read(
    shared
      ? shared.second
      : neighbour && unit && first.status === "resolved"
        ? `the ${unit} ${neighbour.side} ${first.clause.replace(/^(?:in|on|during|for)\s+/i, "")}`
        : COUNT_ALONE_RE.test(said.second) && COUNTED_RE.test(said.first)
          ? said.first.replace(
              COUNTED_RE,
              (_counted, unit: string) =>
                `${said.second} ${unit.replace(/(?<!s)$/i, "s")}`
            )
          : CLOCK_AGAIN_RE.test(said.second) &&
              CLOCK_TO_SWAP_RE.test(said.first)
            ? said.first.replace(CLOCK_TO_SWAP_RE, () =>
                said.second.replace(/^at\s+/i, "")
              )
            : said.second
  );
  if (
    second?.status !== "resolved" &&
    !(shared && second?.reason === "bare-hour" && first.status !== "resolved")
  )
    return undefined;
  const ranges: CalendarRange[] = [];
  for (const outcome of [first, second])
    for (const range of outcome?.status === "resolved"
      ? [outcome.range]
      : (outcome?.choices ?? []).flatMap((choice) => {
          const chosen = read(choice);
          return chosen?.status === "resolved" ? [chosen.range] : [];
        }))
      if (
        !ranges.some(
          (kept) =>
            kept.start === range.start &&
            kept.endExclusive === range.endExclusive
        )
      )
        ranges.push(range);
  if (ranges.length < 2) return undefined;
  const clause = first.status === "resolved" ? first.clause : first.span;
  const from = [clause, clause.split(/\s+/).slice(0, 2).join(" ")]
    .map((part) => original.indexOf(part))
    .find((at) => at >= 0);
  return {
    status: "clarify",
    span: original.slice(from ?? 0).replace(/[\s.?!]+$/, ""),
    reason: "alternatives",
    choices: ranges.map((range) => range.label),
    offered: ranges.map((range) => ({ label: range.label, range }))
  };
}

function readDatesOnce(
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  const plain = (): Outcome | undefined =>
    readDatesPlain(original, zone, referenceClock, inView);
  const again =
    RESTATE_RE.test(original) &&
    restatement(original, (text) =>
      readDates(text, zone, referenceClock, inView)
    );
  if (again) return again;
  const outcome = MARKER_RE.test(original) ? corrected() : plain();
  // "Two or maybe three weeks ago" is never one of the two counts.
  if (outcome?.status === "resolved" && !TWO_COUNTS_RE.test(original))
    return outcome;
  const reread = (text: string): Outcome | undefined =>
    readDates(text, zone, referenceClock, inView);
  return dayKept(
    alternativesSaid(original, reread) ??
      yearAlone(outcome, original, reread) ??
      outcome,
    original,
    reread
  );

  function corrected(): Outcome | undefined {
    const spent = anchors;
    try {
      return correction(original, zone, referenceClock, inView, plain);
    } catch (error) {
      if (!(error instanceof CalendoError) || error.code !== "complexity-limit")
        throw error;
      // A correction that runs out of work falls back to the reading without it.
      anchors = spent;
      return plain();
    }
  }
}

const UNKNOWN_UNIT_RE =
  /[,;]?\s*(?:but\s+)?(?:(?:i\s+)?(?:can(?:no|['’])?t|don['’]?t|do\s+not)\s+(?:remember|recall|know|say)|(?:i['’]?m\s+)?not\s+(?:sure|certain)(?:\s+(?:of|about))?|unsure\s+(?:of|about)|no\s+idea(?:\s+of)?|(?:i\s+)?forg[eo]t)\s+(?:which|what|the)\s+(?<unit>month|year)\b(?:\s+it\s+was)?/i;
const MONTH_NAMED_RE = regExp(
  `\\b(?:${MONTH}|month)\\b|\\b\\d{1,2}[/.-]\\d{1,2}\\b|\\b(?:19|20)\\d{2}-\\d{2}\\b`,
  "i"
);
const YEAR_NAMED_RE =
  /\b(?:19|20)\d{2}\b|['’]\d{2}\b|\b(?:year|last|this|next|ago|previous|coming|today|yesterday|tomorrow|tonight|now)\b/i;
const DAY_NUMBER_RE = regExp(
  `\\b(?:\\d{1,2}(?:st|nd|rd|th)?|${Object.keys(ORDINAL_WORDS).join("|")})\\b`,
  "i"
);
const DAY_RELATIVE_RE =
  /\b(?:today|yesterday|tomorrow|tonight|now|ago|last|this|next|previous|coming)\b/i;

/** "The 12th, not sure which month": the unit said to be unknown is asked about. */
function unknownPartOfDate(
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  const said = UNKNOWN_UNIT_RE.exec(original);
  if (!said?.groups) return undefined;
  const rest = `${original.slice(0, said.index)}${original.slice(said.index + said[0].length)}`;
  const reading = readDates(rest, zone, referenceClock, inView);
  if (reading?.status !== "resolved") return undefined;
  const words = reading.clause;
  const unknown =
    said.groups.unit.toLowerCase() === "month"
      ? DAY_NUMBER_RE.test(words) &&
        !MONTH_NAMED_RE.test(words) &&
        !DAY_RELATIVE_RE.test(words)
      : (DAY_NUMBER_RE.test(words) || MONTH_NAMED_RE.test(words)) &&
        !YEAR_NAMED_RE.test(words);
  return unknown ? clarifyOf(words, "vague-period") : undefined;
}

function readDatesPlain(
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange
): Outcome | undefined {
  const unknown = unknownPartOfDate(original, zone, referenceClock, inView);
  if (unknown) return unknown;
  const hedged = hedgedHour(original, zone, referenceClock, inView);
  if (hedged) return hedged;
  const offset = midnightOffset(original, zone, referenceClock, inView);
  if (offset) return offset;
  const tonight = midnightTonight(original, zone, referenceClock, inView);
  if (tonight) return tonight;
  const negated = LEADING_NOT_RE.exec(original)?.groups;
  if (negated) {
    const kept = readDates(negated.kept, zone, referenceClock, inView);
    const dropped = readDates(negated.dropped, zone, referenceClock, inView);
    if (kept?.status === "resolved" && dropped?.status === "resolved")
      return kept;
  }
  const contrast = CONTRAST_RE.exec(original.replace(MEANT_LEAD_RE, ""));
  if (contrast) {
    const kept = readDates(
      contrast[1] + (contrast[3] ?? ""),
      zone,
      referenceClock,
      inView
    );
    const dropped = readDates(contrast[2], zone, referenceClock, inView);
    if (kept?.status === "resolved" && BARE_NAME_RE.test(contrast[2].trim()))
      return kept;
    if (
      kept?.status === "resolved" &&
      dropped?.status === "resolved" &&
      dropped.range.precision === kept.range.precision &&
      !(
        kept.range.basis === "inferred" && dropped.range.basis === "explicit"
      ) &&
      (Date.parse(dropped.range.start) >= Date.parse(kept.range.endExclusive) ||
        Date.parse(dropped.range.endExclusive) <= Date.parse(kept.range.start))
    )
      return kept;
  }
  const sink: { ask?: Outcome; framed?: boolean } = {};
  const reading = readOutcome(
    original,
    zone,
    referenceClock,
    inView,
    undefined,
    sink
  );
  if (sink.ask && (!reading || (reading.status === "resolved" && sink.framed)))
    return sink.ask;
  const listed =
    reading && listedPeriods(reading, original, zone, referenceClock, inView);
  if (listed) return listed;
  if (reading?.status !== "clarify" || reading.reason !== "unread")
    return reading;
  const visible = maskNames(
    maskNonDates(maskRoles(maskQuotes(original).masked))
  );
  const precise = PRECISE_ASKS.find(([pattern]) => pattern.test(visible));
  return precise ? { ...reading, reason: precise[1] } : (sink.ask ?? reading);
}

/** The readings a question asked before any rule ran can offer. */
function earlyChoices(
  reason: QuestionReason,
  span: string,
  ctx: Pick<Context, "today">
): readonly string[] | undefined {
  if (reason === "next-weekday") {
    const named = regExp(`\\b(${WD})\\b`, "i").exec(span);
    if (!named) return undefined;
    const ahead = (weekdayIndex(named[1]) - weekdayOf(ctx.today) + 7) % 7;
    const coming = shiftDays(ctx.today, ahead);
    return [weekdayText(shiftDays(coming, -7)), weekdayText(coming)];
  }
  const spoken = reason === "numeric-order" && MONTH_TWENTY_RE.exec(span);
  if (spoken) {
    const [month, , ones] = spoken[0].split(/[\s-]+/);
    const unit = numberOf(ones);
    return [`${20 + unit} ${month}`, `${month} ${2020 + unit}`];
  }
  if (reason === "name-or-day") {
    const month = regExp(`\\b(${MONTH})(?![\\w])`, "i").exec(span);
    if (month && !regExp(`\\b${WD}['’]s`, "i").test(span)) {
      const index = monthIndex(month[1]);
      return [`${monthTitle(index)} ${monthYear(index, ctx.today)}`];
    }
    const named = regExp(`\\b(${WD})`, "i").exec(span);
    if (!named) return undefined;
    const index = weekdayIndex(named[1]);
    const coming = conventions().weekdayAlone === "coming";
    const step = coming
      ? (index - weekdayOf(ctx.today) + 7) % 7 || 7
      : -((weekdayOf(ctx.today) - index + 7) % 7 || 7);
    return [weekdayText(shiftDays(ctx.today, step))];
  }
  if (reason === "time-or-date") {
    const pair = /(\d{1,2})-(\d{1,2})/.exec(span);
    if (!pair) return undefined;
    const [first, second] = [Number(pair[1]), Number(pair[2])];
    const days = [
      { month: second, day: first },
      { month: first, day: second }
    ]
      .filter((_entry, index) => index === 0 || first !== second)
      .map(({ month, day }) => ({
        month,
        day,
        year: notAfterToday(ctx.today, month, day)
          ? ctx.today.year
          : ctx.today.year - 1
      }))
      .filter(validDay)
      .map(dayText);
    return [
      ...bareHourChoices([first, second], ` on ${dayText(ctx.today)}`),
      ...days
    ];
  }
  if (reason === "rolling-or-calendar") {
    const share = /\b(quarter|half)\b/i.exec(span)?.[1].toLowerCase();
    return share
      ? [`the calendar ${share}`, `a ${share} of the records`]
      : undefined;
  }
  return undefined;
}

const ZONE_WORDS_RE = regExp(
  `@[A-Za-z_]+(?:\\/[A-Za-z_+-]+)+|\\b(?:${ZONE_ABBREVIATION}|times?|zone|local)\\b|[+-]\\s*\\d{1,2}(?::?\\d{2})?`,
  "gi"
);
const FAR_ZONES = ["Pacific/Kiritimati", "Pacific/Pago_Pago"] as const;

/** A zone whose clock never agrees with the user's. */
const farZone = (zone: string, clock: Date): string => {
  const offset = (name: string): number => inZone(clock, name).utcOffset();
  return offset(FAR_ZONES[0]) === offset(zone) ? FAR_ZONES[1] : FAR_ZONES[0];
};

const LISTED_RE = regExp(`(?<![\\w'’-])${LISTED_WORD}(?![\\w'’-])`, "gi");
const FRAME_WORDS = `(?:last|this|next|past|previous|preceding|prior|coming|current|same|whole|entire|full|first|second|third|fourth|fifth|final|1st|2nd|3rd|4th|5th|\\d{1,4}|${NUMBER_WORD}|every|each|during|throughout|over|in|for)`;
const FRAME_BEFORE_RE = regExp(
  `(?<![\\w'’-])${FRAME_WORDS}\\s+(?:(?:the|a|an)\\s+)?$`,
  "i"
);
const FRAME_AFTER_RE = regExp(
  `^\\s+(?:(?:of|in)\\s+(?:the\\s+)?)?(?:(?:19|20)\\d{2}(?!\\d)|(?:last|this|next)\\s+year\\b)|^\\s+(?:ago|before\\s+last)\\b`,
  "i"
);
const NOT_THEN_RE =
  /^\s+(?:[a-z]+ed|saved|blocked|deleted|known|used|unknown|seen|sent|stored|listed|called|named)\b/i;
const NOW_END_RE = regExp(
  `^\\s*(?:$|[?.!,;:]|(?:please|pls|plz|thanks)\\b|(?:to|for)\\s+(?:(?:his|her|their|the|my|our|your|a|an)\\s+)?(?!(?:${MONTH}|${WD}|when|whenever|while|once|then|now|today|tomorrow|yesterday|tonight|noon|midnight|next|last|this|end|start|beginning|close|present|moment|date|time|day|week|month|year|\\d)(?!\\p{L}))\\p{L})`,
  "iu"
);
const NOW_OPENS_RE =
  /(?:^|[.;:?!(,])\s*(?:(?:ok|okay|so|and|but|well|right|alright)[\s,]+)*$/i;
const NOW_LEADS_RE =
  /^\s*(?:,|(?:let'?s|show|list|give|tell|find|check|look|pull|get|what|who|whom|where|which|when|how|why|can|could|would|will|should|is|are|was|were|did|does|do|i|we|you|he|she|they|it|please|ok|okay|so)\b)/i;
const NOW_IDIOM_RE =
  /^\s*(?:that|and\s+(?:then|again)|on(?:\s?$|\s*[,.;:?!])|onwards?\b|or\s+never|then\b)/i;
const UNIT_FRAME_RE = regExp(
  `(?<![\\w'’-])(?:last|this|next|past|previous|preceding|coming|current)\\s+(?:(?:\\d{1,4}|${NUMBER_WORD})\\s+)?$`,
  "i"
);

interface Leftover {
  readonly from: number;
  readonly to: number;
  readonly reason: QuestionReason | "now";
  readonly framed?: boolean;
}

function listedLeftover(
  text: string,
  rest: string,
  nothingRead: boolean
): Leftover | undefined {
  for (const match of rest.matchAll(LISTED_RE)) {
    const found = timeWordDecision(match[0]);
    if (!found || found.kind === "none" || found.kind === "read") continue;
    const decision =
      found.kind === "named"
        ? {
            kind: "ask" as const,
            reason: "named-period" as const,
            alone: found.alone
          }
        : found;
    const to = match.index + match[0].length;
    const before = text.slice(0, match.index);
    const after = text.slice(to);
    const lead = FRAME_BEFORE_RE.exec(before);
    const framed = lead !== null || FRAME_AFTER_RE.test(after);
    const from = lead ? lead.index : match.index;
    const end =
      framed && !lead ? to + (FRAME_AFTER_RE.exec(after)?.[0].length ?? 0) : to;
    if (decision.kind === "now") {
      if (
        nothingRead &&
        (!/^now$/i.test(match[0]) ||
          (!(NOW_OPENS_RE.test(before) && NOW_LEADS_RE.test(after)) &&
            (NOW_END_RE.test(after) || !NOW_IDIOM_RE.test(after)) &&
            !/\b(?:until|till|up\s+to|from|by|as\s+of|and|or|than|then|right)\s+$/i.test(
              before
            )))
      )
        return { from: match.index, to, reason: "now" };
      continue;
    }
    if (decision.kind === "unit") {
      const counted = UNIT_FRAME_RE.exec(before);
      if (nothingRead && (counted || /^\s+ago\b/i.test(after)))
        return {
          from: counted ? counted.index : match.index,
          to: end,
          reason: "part-of-period",
          framed: true
        };
      continue;
    }
    if (
      /^terms$/i.test(match[0]) &&
      /\bin\s+$/i.test(before) &&
      /^\s+of\b/i.test(after)
    )
      continue;
    const late =
      decision.reason === "vague-period" || decision.reason === "from-when";
    if (
      late &&
      (!nothingRead ||
        NOT_THEN_RE.test(after) ||
        /\b(?:the|an?|his|her|their|its|my|our|your|any|no|twice|once|much|bit|little|days?|weeks?|months?|years?|hours?|minutes?|\d+)\s+$/i.test(
          before
        ))
    )
      continue;
    if (late && /\bup\s+$/i.test(before) && /^to\s+date$/i.test(match[0]))
      continue;
    if (decision.reason === "part-of-day" && /\bgood\s+$/i.test(before))
      continue;
    if (decision.alone || framed)
      return { from, to: end, reason: decision.reason, framed };
  }
  return undefined;
}

const KNOWN_AFTER_FRAME = regExp(
  `^(?:${MONTH}|${WD}|${ORDINAL_THING}|${CONTACT_FIELD}|${CONTACT_BOOK}|${FUNCTION_WORD}|one|ones|time|times|thing|things|person|people|number|numbers|call|calls|text|texts|message|messages|record|records|sim|sims|phone|phones|device|devices|week|weekend|day|month|quarter|year|night|minute|hour|second|half|fortnight|decade|moment|while|bit|lot|few|couple|several|some|many|more|most|least|other|others|same|whole|entire|known|seen|used|location|locations|cell|cells|tower|towers|ping|pings|address|place|places|login|logins|session|sessions|page|pages|item|items|entry|entries|result|results|row|rows|chance|option|step|steps|update|updates|version|order|orders|payment|payments|transaction|transactions|trip|trips|visit|visits|meeting|meetings|contact|contacts|caller|callers|name|names|report|reports|case|cases)$`,
  "i"
);
const UNKNOWN_FRAMES: readonly RegExp[] = [
  regExp(
    `\\b(?:the\\s+)?(?:first|second|third|fourth|fifth|last|final|1st|2nd|3rd|4th|5th)\\s+(?<word>[a-z]{4,})\\s+(?:of|in)\\s+(?:(?:19|20)\\d{2}(?!\\d)|(?:last|this|next)\\s+year\\b)`,
    "gi"
  ),
  regExp(
    `\\b(?:\\d{1,3}|${NUMBER_WORD})\\s+(?<word>[a-z]{4,})\\s+ago\\b`,
    "gi"
  ),
  regExp(
    `\\b(?:in|during|over|throughout|for|within|since)\\s+the\\s+(?:last|this|next|past|previous|current|coming)\\s+(?<word>[a-z]{4,})(?=\\s*(?:$|[,.;:?!]))`,
    "gi"
  ),
  regExp(
    `(?<=\\b(?:calls?|texts?|messages?|sms|records?|activity|pings?|data|logs?|usage)\\s+)(?:last|this|next)\\s+(?<word>[a-z]{4,})(?=\\s*(?:$|[,.;:?!]))`,
    "gi"
  )
];

/** A word the list does not know, in the place of a time unit: asked, never dropped. */
function unknownUnit(
  text: string,
  rest: string
): { from: number; to: number } | undefined {
  for (const frame of UNKNOWN_FRAMES)
    for (const match of text.matchAll(frame)) {
      const word = (match.groups?.word ?? "").toLowerCase();
      const at = match.index + match[0].toLowerCase().indexOf(word);
      if (!rest.slice(at, at + word.length).trim()) continue;
      const single = word.replace(/(?:es|s)$/, "");
      if (
        KNOWN_AFTER_FRAME.test(word) ||
        KNOWN_AFTER_FRAME.test(single) ||
        timeWordDecision(word) ||
        timeWordDecision(single)
      )
        continue;
      return { from: match.index, to: match.index + match[0].length };
    }
  return undefined;
}

/** A named day asked about: each reading it may have, read in the whole text. */
function namedDayQuestion(
  issue: NamedDayIssue,
  typed: string,
  read: (force: NamedDayForce) => Outcome | undefined,
  readWithout: (text: string) => Outcome | undefined
): Outcome {
  const said = typed.slice(issue.from, issue.to).trim();
  const name = typed.slice(issue.at, issue.atEnd);
  const offered: { label: string; range: CalendarRange }[] = [];
  const resolved: Outcome[] = [];
  let clause: string | undefined;
  issue.options.forEach((option, pick) => {
    const reading = read({ at: issue.at, pick });
    if (reading?.status !== "resolved") return;
    resolved.push(reading);
    clause ??= reading.clause;
    const where = reading.clause.indexOf(name);
    const shown =
      where < 0
        ? option.label
        : `${reading.clause.slice(0, where)}${option.label}${reading.clause.slice(where + name.length)}`;
    offered.push({
      label: `${shown.replace(/^(?:on|in|at|during|over|for|throughout)\s+/i, "")}, ${reading.range.label}`,
      range: reading.range
    });
  });
  // "Eid al-Fitr 2033, 3 Jan 2033": a date said with the name settles which day.
  const [only] = offered;
  const restated =
    offered.length === 1 && issue.options.length > 1
      ? readWithout(`${typed.slice(0, issue.from)} ${typed.slice(issue.to)}`)
      : undefined;
  if (
    restated?.status === "resolved" &&
    restated.range.start === only.range.start &&
    restated.range.endExclusive === only.range.endExclusive
  )
    return resolved[0];
  return {
    status: "clarify",
    span: clause ?? said,
    reason: issue.reason,
    ...(offered.length
      ? { choices: offered.map((entry) => entry.label), offered }
      : {})
  };
}

function readOutcome(
  original: string,
  zone: string,
  referenceClock: Date,
  inView?: ContextRange,
  probeZone?: string,
  sink?: { ask?: Outcome; framed?: boolean },
  force?: NamedDayForce
): Outcome | undefined {
  if (
    !calendarZones.zoneExists(zone) ||
    !Number.isFinite(referenceClock.getTime()) ||
    referenceClock.getUTCFullYear() < 1900 ||
    referenceClock.getUTCFullYear() > 2099
  )
    return undefined;
  const quoted = maskQuotes(original);
  if (!quoted.balanced) return undefined;
  const typed = quoted.masked;
  const visible = maskRoles(typed);
  const namedSpans = namedDayRanges(visible);
  const hijri = hijriMention(
    namedSpans.reduce(
      (text, [from, to]) =>
        text.slice(0, from) + " ".repeat(to - from) + text.slice(to),
      visible
    )
  );
  if (hijri)
    return clarifyOf(
      hijri.span,
      "hijri",
      hijri.gregorian
        ? [
            dayText({
              year: Number(hijri.gregorian.slice(0, 4)),
              month: Number(hijri.gregorian.slice(5, 7)),
              day: Number(hijri.gregorian.slice(8, 10))
            })
          ]
        : undefined
    );
  if (COMPARISON_RE.test(visible) || comparedBaseline(visible))
    return undefined;
  const moment = GAME_MOMENT_RE.exec(typed);
  const everyDay =
    /\b(?:daily|nightly|every\s+(?:day|night)|each\s+(?:day|night))\s+(?:(?:at|around|from)\s+\S+|\d{1,2}(?:[:.]?\d{2})?\s*(?:[ap]\.?m\.?)?\s*(?:-|–|to|until|till)\s*\d{1,2}(?:[:.]?\d{2})?(?:\s*[ap]\.?m\.?)?(?![\w:]))/i.exec(
      visible
    );
  if (everyDay) return clarifyOf(everyDay[0], "recurring");
  const corrected: Correction[] = [];
  const today = calendarZones.civilAt(referenceClock.toISOString(), zone);
  const dayContext: Context = { zone, clock: referenceClock, today };
  let namedIssue: NamedDayIssue | undefined;
  const respelled = respellDates(
    correctDateWords(
      rewrite(
        unchanged(
          namedSpans.reduce(
            (text, [from, to]) =>
              text.slice(0, from) + visible.slice(from, to) + text.slice(to),
            maskNames(maskNonDates(visible))
          )
        ),
        LONG_BLANK_RE,
        (match) => shortBlank(match[0])
      ),
      corrected,
      (source) => {
        const found = namedDayForms(
          source,
          {
            today,
            dayAt: (after) => {
              const words = after.trim().split(/\s+/).slice(0, 6);
              for (let count = words.length; count > 0; count--) {
                const day = readDay(
                  words
                    .slice(0, count)
                    .join(" ")
                    .replace(/[,.;:?!]+$/, ""),
                  dayContext
                );
                if (isDay(day)) return day.civil;
              }
              return undefined;
            },
            ...(force ? { force } : {})
          },
          corrected
        );
        namedIssue = found.issue;
        return found.rewritten;
      }
    )
  );
  if (namedIssue)
    return namedDayQuestion(
      namedIssue,
      typed,
      (chosen) =>
        readOutcome(
          original,
          zone,
          referenceClock,
          inView,
          probeZone,
          undefined,
          chosen
        ),
      (rest) => readOutcome(rest, zone, referenceClock, inView, probeZone)
    );
  if (respelled.doubtful) {
    const left = EXCLUDED_PART_RE.exec(visible);
    return left?.[0].includes(respelled.doubtful)
      ? clarifyOf(left[0], "exclusion")
      : clarifyOf(respelled.doubtful, "unread");
  }
  const sameHour = SAME_HOUR_PART_RE.exec(respelled.rewritten.text);
  if (sameHour)
    return clarifyOf(
      typedSpan(
        respelled.rewritten,
        typed,
        sameHour.index,
        sameHour.index + sameHour[0].length
      ),
      "part-of-day"
    );
  const base = {
    zone: probeZone ?? zone,
    clock: new Date(Math.floor(referenceClock.getTime() / 1000) * 1000),
    today: { year: today.year, month: today.month, day: today.day },
    ...(inView ? { inView } : {})
  };
  const named = namedZones(
    configuredForms(
      normaliseDateWords(respelled.rewritten),
      base.today,
      corrected
    )
  );
  const working = WORKING_DAY_RE.exec(named.text);
  if (working)
    return clarifyOf(
      typedSpan(named, typed, working.index, working.index + working[0].length),
      "part-of-period"
    );
  const zoneChoice =
    ZONE_CHOICE_RE.exec(named.text) ??
    UNKNOWN_ZONE_RE.exec(named.text) ??
    UNKNOWN_PLACE_TIME_RE.exec(named.text);
  if (zoneChoice)
    return clarifyOf(
      typedSpan(
        named,
        typed,
        zoneChoice.index,
        zoneChoice.index + zoneChoice[0].length
      ),
      "time-zone"
    );
  const zoned = spreadZones(named);
  const countedDays: [number, number][] = [];
  const normal = resolveDayPhrases(
    zoned.rewritten,
    { ...base, question: "" },
    countedDays
  );
  const text = normal.text;
  const quote = (start: number, end: number): string =>
    typedSpan(normal, typed, start, end);
  const lateHijri = hijriMention(text);
  if (lateHijri) {
    const at = text.indexOf(lateHijri.span);
    return clarifyOf(
      at < 0 ? lateHijri.span : quote(at, at + lateHijri.span.length),
      "hijri",
      lateHijri.gregorian
        ? [
            dayText({
              year: Number(lateHijri.gregorian.slice(0, 4)),
              month: Number(lateHijri.gregorian.slice(5, 7)),
              day: Number(lateHijri.gregorian.slice(8, 10))
            })
          ]
        : undefined
    );
  }
  const quoteMatch = (match: RegExpExecArray): string =>
    quote(match.index, match.index + match[0].length);
  const readAs = ([...corrected, ...respelled.corrections] as Correction[])
    .map(
      ({ from, to, note }) =>
        `"${from}" read as "${to}"${note ? `; ${note}` : ""}`
    )
    .join(", ");
  const otherDay =
    /\bthe\s+(\p{L}{3,6})\s+(?:day|night|week|evening|morning)\b/iu.exec(text);
  if (
    otherDay &&
    !KNOWN_WORDS.has(otherDay[1].toLowerCase()) &&
    !/^(?:mother|bother|ether|otter|others)$/i.test(otherDay[1]) &&
    editDistance(otherDay[1].toLowerCase(), "other", 1) === 1
  )
    return clarifyOf(quoteMatch(otherDay), "vague-period");
  const ctx: Context = {
    ...base,
    question: text,
    typedAfter: (end) => typed.slice(normal.ends[end - 1] ?? typed.length)
  };
  const { found, rest } = leadApplied(
    lengthFromStart(scan(text, ctx), text, ctx),
    text,
    ctx
  );
  const early = earlyAsk(text, found);
  if (early)
    return clarifyOf(
      quoteMatch(early[0]),
      early[1],
      earlyChoices(early[1], early[0][0], base)
    );
  if (moment && !found.length) return clarifyOf(moment[0], "event-relative");
  const residue = RESIDUE_RE.exec(rest);
  const leftover = listedLeftover(text, rest, !found.length);
  if (leftover?.reason === "now") {
    const said = text.slice(leftover.from, leftover.to);
    const atNow = original.search(
      regExp(`(?<![\\w'’-])${said.replace(/\s+/g, "\\s+")}(?![\\w'’-])`, "i")
    );
    if (atNow >= 0 && !probeZone) {
      const reread = readOutcome(
        `${original.slice(0, atNow)}right now${original.slice(atNow + said.length)}`,
        zone,
        referenceClock,
        inView,
        undefined,
        undefined,
        force
      );
      if (reread?.status === "resolved")
        return {
          ...reread,
          clause: said,
          range: { ...reread.range, span: said }
        };
      if (reread?.status === "clarify")
        return { ...reread, span: reread.span.replace(/right now/i, said) };
    }
  } else if (leftover && sink) {
    sink.ask = clarifyOf(quote(leftover.from, leftover.to), leftover.reason);
    sink.framed = leftover.framed;
  }
  const unknown = sink?.ask ? undefined : unknownUnit(text, rest);
  if (unknown && sink) {
    sink.ask = clarifyOf(quote(unknown.from, unknown.to), "vague-period");
    sink.framed = true;
  }
  if (!found.length) {
    const unread = strayTimeWords(text, rest);
    if (unread && unread.reason !== "unread")
      return clarifyOf(quote(unread.from, unread.to), unread.reason);
    if (residue) return clarifyOf(quoteMatch(residue), "unread");
    const span = unreadSpan(text) ?? unread;
    return span ? clarifyOf(quote(span.from, span.to), "unread") : undefined;
  }
  const clocked = found.some(
    (entry) =>
      entry.reading.kind === "range" &&
      (entry.reading.value.precision === "minute" ||
        entry.reading.value.precision === "second")
  );
  const allRead = found.every((entry) => entry.reading.kind === "range");
  let stray = strayTimeWords(text, rest, clocked);
  if (
    stray?.reason === "time-zone" &&
    found.length === 1 &&
    found[0].reading.kind === "range" &&
    !rest.slice(stray.from, stray.to).replace(ZONE_WORDS_RE, "").trim()
  ) {
    const value = found[0].reading.value;
    const [far] = scan(text, {
      ...ctx,
      zone: farZone(zone, referenceClock)
    }).found;
    const { from, to } = stray;
    const without = (words: string): string =>
      words.slice(0, from) + " ".repeat(to - from) + words.slice(to);
    // A period counted only from the request clock is the same in every zone.
    if (
      !/\bUTC\b|time zone/.test(value.rule ?? "") &&
      far?.reading.kind === "range" &&
      far.reading.value.lower === value.lower &&
      far.reading.value.upper === value.upper
    )
      stray = strayTimeWords(without(text), without(rest), clocked);
  }
  if (stray && stray.reason !== "unread") {
    const [first] = found;
    return clarifyOf(
      quote(stray.from, stray.to),
      stray.reason,
      stray.reason === "vague-period" &&
        found.length === 1 &&
        first.reading.kind === "range"
        ? [rangeFromPeriod(first.reading.value, zone, referenceClock).label]
        : undefined
    );
  }
  const excluded = EXCLUSION_RE.exec(text);
  if (excluded && rest.slice(excluded.index, excluded.index + 2).trim())
    return clarifyOf(
      quote(
        Math.min(excluded.index, found[0].start),
        Math.max(
          found[found.length - 1].end,
          excluded.index + excluded[0].length
        )
      ),
      "exclusion"
    );
  if (stray && allRead) return clarifyOf(quote(stray.from, stray.to), "unread");
  for (const entry of found) {
    const extra = leftOver(rest, entry.start, entry.end);
    if (extra) return clarifyOf(quote(extra.from, extra.to), "unread");
  }
  const loose = unaccountedSpan(text, rest, found);
  if (loose) return clarifyOf(quote(loose.from, loose.to), "unread");
  const clockish =
    residue ?? CLOCKISH_RE.exec(rest) ?? DAY_THEN_DOT_RE.exec(text);
  if (clockish) return clarifyOf(quoteMatch(clockish), "unread");
  const joined =
    found.length === 2
      ? frameAndPart(found, text, ctx)
      : found.length === 3
        ? foldParts(found, text, ctx)
        : undefined;
  // A whole year beside a list was meant to give the year its days lack.
  const yearBeside = found.some(
    (entry) =>
      entry.reading.kind === "range" && entry.reading.value.precision === "year"
  );
  if (
    found.length > 1 &&
    !joined &&
    found.some(
      (entry) =>
        entry.reading.kind === "clarify" && entry.reading.reason === "recurring"
    )
  )
    return clarifyOf(
      quote(found[0].start, found[found.length - 1].end),
      "recurring"
    );
  if (found.length > 1 && !joined)
    return clarifyOf(
      quote(found[0].start, found[found.length - 1].end),
      "several-dates",
      found.flatMap((entry) =>
        entry.reading.kind === "range"
          ? [rangeFromPeriod(entry.reading.value, zone, referenceClock).label]
          : !yearBeside &&
              entry.reading.reason === "several-dates" &&
              entry.reading.choices?.length
            ? entry.reading.choices
            : [quote(entry.start, entry.end)]
      )
    );
  const only = joined ?? found[0];
  if (stray && only.reading.kind === "range")
    return clarifyOf(quote(stray.from, stray.to), "unread");
  const zoneSaid =
    zoned.moved &&
    only.reading.kind === "range" &&
    /^(?:minute|second)$/.test(only.reading.value.precision)
      ? zoned.moved
      : undefined;
  const clause = zoneSaid
    ? typed
        .slice(
          Math.min(normal.starts[only.start] ?? 0, zoneSaid.from),
          Math.max(normal.ends[only.end - 1] ?? 0, zoneSaid.to)
        )
        .trim()
    : quote(only.start, only.end);
  if (EXCLUDE_RE.test(text.slice(0, only.start)))
    return clarifyOf(clause, "exclusion");
  if (only.reading.kind === "clarify")
    return clarifyOf(clause, only.reading.reason, only.reading.choices);
  const zoneWord = probeZone
    ? undefined
    : [...text.matchAll(regExp(ZONE_TOKEN, "gi"))].find(
        (token) => !zoneRemark(text, token.index)
      );
  if (zoneWord) {
    const elsewhere = readOutcome(
      original,
      zone,
      referenceClock,
      inView,
      farZone(zone, referenceClock),
      undefined,
      force
    );
    const value = only.reading.value;
    if (
      elsewhere?.status !== "resolved" ||
      elsewhere.range.start !== value.lower ||
      elsewhere.range.endExclusive !== value.upper
    ) {
      const at = normal.starts[zoneWord.index] ?? 0;
      const to = normal.ends[zoneWord.index + zoneWord[0].length - 1] ?? at;
      const said = typed.slice(at, to).trim();
      return clarifyOf(
        typed
          .slice(
            Math.min(normal.starts[only.start] ?? 0, at),
            Math.max(normal.ends[only.end - 1] ?? 0, to)
          )
          .trim(),
        "time-zone",
        [`the day and times as they are in ${said}`, "your own time zone"]
      );
    }
  }
  const from = normal.starts[only.start] ?? 0;
  const to = normal.ends[only.end - 1] ?? typed.length;
  const holidays = corrected
    .map((correction) => correction.holiday)
    .filter((named) => named && named.at >= from && named.at < to)
    .map((named) => named!.day);
  // Words counted from now may have been rewritten as plain dates.
  const counted = [
    ...countedDays,
    ...corrected.flatMap((correction) =>
      correction.counted ? [correction.counted] : []
    )
  ].some(([start, end]) => start < to && from < end);
  return {
    status: "resolved",
    clause,
    range: {
      ...rangeFromPeriod(
        {
          ...only.reading.value,
          ...(counted ? { relative: true } : {}),
          clause,
          ...(readAs
            ? {
                rule: [readAs, only.reading.value.rule]
                  .filter(Boolean)
                  .join("; ")
              }
            : {})
        },
        zone,
        referenceClock
      ),
      ...(holidays.length ? { holidays } : {})
    }
  };
}

function rangeFromPeriod(
  reading: Period,
  zone: string,
  referenceClock: Date
): CalendarRange {
  const end = new Date(Date.parse(reading.upper) - 1).toISOString();
  const startDay = inZone(reading.lower, zone).format("YYYY-MM-DD");
  const endDay = inZone(end, zone).format("YYYY-MM-DD");
  const clocked =
    reading.precision === "minute" || reading.precision === "second";
  const format =
    reading.precision === "second"
      ? "D MMM YYYY HH:mm:ss"
      : clocked
        ? "D MMM YYYY HH:mm"
        : "D MMM YYYY";
  const first = inZone(reading.lower, zone).format(format);
  const last = inZone(clocked ? reading.upper : end, zone).format(format);
  return {
    start: reading.lower,
    end,
    startDay,
    endDay,
    zone,
    span: reading.clause,
    label: first === last ? first : `${first} to ${last}`,
    basis: reading.relative
      ? "relative"
      : reading.inferred
        ? "inferred"
        : "explicit",
    ...(reading.relative ? { anchor: referenceClock.toISOString() } : {}),
    ...(reading.rule ? { normalisation: reading.rule } : {}),
    ...(clocked ? { clock: true as const } : {}),
    precision: reading.precision,
    endExclusive: reading.upper
  };
}

/** What an example in a question is written from. */
export interface ExampleContext {
  readonly zone: string;
  readonly now: Date;
  readonly suggestion?: { readonly start?: string; readonly end?: string };
  readonly day?: string;
}

const dateWords = (day: moment.Moment): string => day.format("D MMMM YYYY");

/** A suggestion written as text that reads back to it. */
function suggestionWords(
  start: string,
  end: string,
  zone: string
): string | undefined {
  const first = inZone(start, zone);
  const after = inZone(end, zone);
  if (!first.isValid() || !after.isValid() || !after.isAfter(first))
    return undefined;
  if (first.format("HH:mm") !== "00:00" || after.format("HH:mm") !== "00:00") {
    const last = after.clone().subtract(1, "minute");
    if (last.isSame(first, "day"))
      return after.format("HH:mm") === "00:00"
        ? `between ${first.format("HH:mm")} and midnight on ${dateWords(first)}`
        : `from ${first.format("HH:mm")} to ${after.format("HH:mm")} on ${dateWords(first)}`;
    return `from ${first.format("HH:mm")} on ${dateWords(first)} to ${after.format("HH:mm")} on ${dateWords(after)}`;
  }
  const last = after.clone().subtract(1, "day");
  if (last.isSame(first, "day")) return `on ${dateWords(first)}`;
  if (last.isSame(first, "month"))
    return `from ${first.format("D")} to ${dateWords(last)}`;
  if (last.isSame(first, "year"))
    return `from ${first.format("D MMMM")} to ${dateWords(last)}`;
  return `from ${dateWords(first)} to ${dateWords(last)}`;
}

/** The examples of a question: its suggestion, or the days up to today. */
function examples(context: ExampleContext): {
  readonly dates: string;
  readonly hours: string;
  readonly today: string;
} {
  const today = inZone(context.now, context.zone);
  const day = dateWords(today);
  const week = suggestionWords(
    today.clone().startOf("day").subtract(6, "days").toISOString(),
    today.clone().startOf("day").add(1, "day").toISOString(),
    context.zone
  );
  const suggested =
    context.suggestion?.start && context.suggestion.end
      ? suggestionWords(
          context.suggestion.start,
          context.suggestion.end,
          context.zone
        )
      : undefined;
  return {
    dates: suggested
      ? `For example "${suggested}".`
      : `For example "on ${day}" or "${week}".`,
    hours: `For example "${suggested ?? `from 09:00 to 12:00 on ${context.day ? dateWords(inZone(context.day, context.zone)) : day}`}".`,
    today: day
  };
}

const offered = (choices: readonly string[] | undefined): string =>
  choices?.length ? choices.map((choice) => `"${choice}"`).join(" or ") : "";

/** One question per reason, offering the readings where they are known. */
export function questionText(
  asked: Extract<Outcome, { status: "clarify" }>,
  context: ExampleContext
): string {
  const span = `"${asked.span}"`;
  const choices = offered(asked.choices);
  const example = examples(context);
  switch (asked.reason) {
    case "numeric-order":
      return choices
        ? `${span} can be read two ways: ${choices}. Which day do you mean?`
        : `${span} can be read with the day first or the month first. Which day do you mean? ${example.dates}`;
    case "weekday-today":
      return choices
        ? `${span} is today's weekday, so it can mean ${choices}. Which day do you mean?`
        : `${span} is today's weekday, so it can mean today or a week ago. Which day do you mean? ${example.dates}`;
    case "weekday-mismatch":
      return choices
        ? `In ${span} the weekday and the date are different days; the date is ${choices}. Which day do you mean?`
        : `In ${span} the weekday and the date are different days. Which day do you mean? ${example.dates}`;
    case "next-weekday":
      return choices
        ? `${span} can mean ${choices}. Which day do you mean?`
        : `${span} can mean the one just past or the coming one. Which day do you mean? ${example.dates}`;
    case "vague-period":
      return `${span} does not name exact dates, so no period is assumed. Which period do you mean? ${example.dates}`;
    case "part-of-day":
      return `${span} does not name exact hours, so no period is assumed. Which hours do you mean? ${example.hours}`;
    case "clock-day":
      return `${span} does not say which day, and the range in view covers more than one day. Which day do you mean? For example "on ${example.today} ${asked.span}".`;
    case "bare-hour":
      return choices
        ? `${span} can mean ${choices}. Which time do you mean?`
        : `The time in ${span} could not be read exactly. Which time do you mean? For example "at 14:30 on ${example.today}".`;
    case "event-relative":
      return `${span} depends on when something happened, which is not a date that can be read. Which dates do you mean? ${example.dates}`;
    case "backwards":
      return choices
        ? `${span} is written from the later end to the earlier one. Did you mean ${choices}?`
        : `${span} is written from the later end to the earlier one. Which dates do you mean? ${example.dates}`;
    case "hijri":
      return choices
        ? `${span} is a Hijri date, and the Hijri day can differ by one between countries. By the Umm al-Qura calendar it is ${choices}. Is that the day you mean, or which Gregorian date?`
        : `${span} is a Hijri date, and the Hijri day can differ by one between countries. Which Gregorian dates do you mean? ${example.dates}`;
    case "several-dates":
      return `${span} names separate periods (${choices || "more than one"}), and one reading covers one period, never the days between. Ask about each period on its own.`;
    case "from-when":
      return `${span} gives an end but no usable start, because the range in view does not start before it. From when do you mean?`;
    case "time-or-date":
      return choices
        ? `${span} can be hours or a date: ${choices}. Which do you mean?`
        : `${span} can be hours or a date. Which do you mean? ${example.dates}`;
    case "until-when":
      return `${span} gives a start but no end. Until when do you mean? ${example.dates}`;
    case "rolling-or-calendar":
      return choices
        ? `${span} can mean ${choices}. Which period do you mean?`
        : `${span} can be read as more than one period. Which period do you mean? ${example.dates}`;
    case "exclusion":
      return `${span} leaves part of a period out, and one reading covers one whole period, so no period is assumed. Which dates do you mean? ${example.dates}`;
    case "invalid-date":
      return `${span} does not name dates that exist in this time zone, so no period is assumed. Which dates do you mean? ${example.dates}`;
    case "weekend":
      return choices
        ? `${span} can mean more than one weekend: ${choices}. Which weekend do you mean?`
        : `${span} can mean the weekend just past or the coming one. Which weekend do you mean? ${example.dates}`;
    case "named-period":
      return choices
        ? `${span} can mean ${choices}. Which do you mean?`
        : `${span} names a holiday or season whose dates are not fixed here, so no period is assumed. Which dates do you mean? ${example.dates}`;
    case "observance":
      return choices
        ? `${span} is a religious holiday, and the dates it is kept can differ from the calculated ones: ${choices}. Is that what you mean?`
        : `${span} is a religious holiday, and the dates it is kept can differ from the calculated ones. Which dates do you mean? ${example.dates}`;
    case "fractional-seconds":
      return choices
        ? `${span} gives fractions of a second; the whole seconds are ${choices}. Is that what you mean?`
        : `${span} gives fractions of a second. Which period do you mean? ${example.dates}`;
    case "country":
      return choices
        ? `${span} falls on a different day in different countries: ${choices}. Which do you mean?`
        : `${span} falls on a different day in different countries. Which dates do you mean? ${example.dates}`;
    case "month-week":
      return choices
        ? `${span} can mean the first seven days or a ${weekSpanText()} week: ${choices}. Which do you mean?`
        : `${span} can mean seven days counted from the edge of the month or a ${weekSpanText()} week. Which do you mean? ${example.dates}`;
    case "part-of-period":
      return `${span} does not say which days, so no period is assumed. Which days do you mean? ${example.dates}`;
    case "name-or-day": {
      const unit = regExp(`\\b${WD}['’]s`, "i").test(asked.span)
        ? "day"
        : "month";
      return choices
        ? `${span} can be a name or the ${unit} ${choices}. Which do you mean?`
        : `${span} can be a name or a ${unit}. Which do you mean? ${example.dates}`;
    }
    case "alternatives":
      return choices
        ? `${span} can mean ${choices}. Which one do you mean?`
        : `${span} gives more than one possible time. Which one do you mean? ${example.dates}`;
    case "time-zone":
      return choices
        ? `${span} names a time zone, and the period depends on it. It can mean ${choices}. Which do you mean?`
        : `${span} does not say which time zone the time is in. Which zone should it be read in? For example "at 14:30 UTC on ${example.today}".`;
    case "year-alone":
      return `${span} is a year with no word saying it is a time. Do you mean ${choices || "that whole year"}?`;
    case "clock-invalid":
      return `${span} has minutes that cannot be read. Which time do you mean? For example "at 14:30 on ${example.today}".`;
    case "recurring":
      return `${span} names a time that repeats, and one reading covers one period. Which period do you mean? ${example.dates}`;
    case "unread":
      return `The date in ${span} could not be read exactly, so the range in view is not used in its place. Which dates do you mean? ${example.dates}`;
  }
}
