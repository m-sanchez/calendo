import {
  BELOW_HUNDRED,
  FUNCTION_WORD,
  GOING_ON,
  MEAL_WORD,
  MONTH,
  NUMBER_WORD,
  ORDINAL_THING,
  ORDINAL_WORDS,
  SPOKEN_YEAR,
  TIME_WORDS,
  UNIT_WORDS,
  WD,
  numberOf,
  spokenYear,
  timeWordDecision
} from "./lexicon";
import { editDistance } from "./spelling";
import {
  conventions,
  weekStartIndex,
  WEEKDAY_NAMES,
  type DayPart,
  type Holiday
} from "./conventions";
import { regExp } from "./pattern";

/** A rewritten question that knows which typed words each character came from. */
export interface Rewritten {
  readonly text: string;
  readonly starts: readonly number[];
  readonly ends: readonly number[];
}

export function unchanged(text: string): Rewritten {
  return {
    text,
    starts: [...text].map((_char, index) => index),
    ends: [...text].map((_char, index) => index + 1)
  };
}

const GLOBAL = new WeakMap<RegExp, RegExp>();

export function rewrite(
  source: Rewritten,
  pattern: RegExp,
  replacer: (match: RegExpExecArray) => string | undefined
): Rewritten {
  let text = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  const keep = (to: number) => {
    text += source.text.slice(at, to);
    starts.push(...source.starts.slice(at, to));
    ends.push(...source.ends.slice(at, to));
  };
  let global = GLOBAL.get(pattern);
  if (!global)
    GLOBAL.set(
      pattern,
      (global = regExp(
        pattern.source,
        pattern.global ? pattern.flags : `${pattern.flags}g`
      ))
    );
  for (const match of source.text.matchAll(global)) {
    const replacement = replacer(match);
    if (replacement === undefined || replacement === match[0]) continue;
    const from = match.index;
    const to = from + match[0].length;
    keep(from);
    const first = source.starts[from] ?? source.text.length;
    const last = to > from ? source.ends[to - 1] : first;
    text += replacement;
    for (let index = 0; index < replacement.length; index++) {
      starts.push(first);
      ends.push(last);
    }
    at = to;
  }
  if (!at) return source;
  keep(source.text.length);
  return { text, starts, ends };
}

export function typedSpan(
  rewritten: Rewritten,
  typed: string,
  start: number,
  end: number
): string {
  if (end <= start) return "";
  const from = rewritten.starts[start] ?? typed.length;
  const to = rewritten.ends[end - 1] ?? typed.length;
  return typed.slice(from, to).trim();
}

const MONTH_NAMES =
  "january|february|march|april|may|june|july|august|september|october|november|december";
const MONTH_SHORT = "jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec";
const MONTH_WORDS = `${MONTH_NAMES}|${MONTH_SHORT}`;
const GLUE_MONTH = `(?:${MONTH_WORDS})`;
const YEAR_GLUED_RE = regExp(
  `(?<![\\w/.:])(?<!\\p{L}[-_])(?:(?<year>(?:19|20)\\d{2})(?<join>[-/.]?)(?<month>${GLUE_MONTH})(?:\\k<join>(?<day>\\d{1,2})(?:st|nd|rd|th)?)?|(?<first>${GLUE_MONTH})[-/.](?<then>(?:19|20)\\d{2})(?![-/.]\\d)|(?<named>${GLUE_MONTH})(?<cut>[-/.])(?<date>\\d{1,2})\\k<cut>(?<full>(?:19|20)\\d{2})|(?<lead>\\d{1,2})(?<mark>[/.])(?<inner>${GLUE_MONTH})\\k<mark>(?<tail>(?:19|20)\\d{2}))(?![a-z\\d])`,
  "i"
);
const UNIT =
  "(?:days?|weeks?|wks?|months?|mths?|mnths?|years?|yrs?|quarters?|qtrs?|hours?|hrs?|minutes?|mins?|decades?)";
const RELATIVE = "(?:last|this|next|past|previous)";
const PERIOD =
  "(?:weekend|week|month|year|quarter|night|days|weeks|months|years|wks?|mn?ths?|yrs?|qtrs?|wke?nd)";
const HOUR_WORDS = [
  "twelve",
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
  "eleven"
];
const ORDINAL_WORD = `(?:(?:twenty|thirty)[\\s-](?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)|${Object.keys(ORDINAL_WORDS).join("|")})`;

const suffixOf = (day: number): string =>
  day % 100 >= 11 && day % 100 <= 13
    ? "th"
    : (["th", "st", "nd", "rd"][day % 10] ?? "th");

const ordinalNumber = (raw: string): number => {
  const words = raw.toLowerCase().split(/[\s-]+/);
  return words.length === 2
    ? (words[0] === "twenty" ? 20 : 30) + ORDINAL_WORDS[words[1]]
    : ORDINAL_WORDS[words[0]];
};

const SPLIT_YEAR =
  "(?!(?:19|20)(?:00\\/0?1|01\\/0?2|02\\/0?3|03\\/0?4|04\\/0?5|05\\/0?6|06\\/0?7|07\\/0?8|08\\/0?9|09\\/10|10\\/11|11\\/12)(?!\\d))";
const MISSPELLINGS: readonly (readonly [RegExp, string])[] = [
  [
    regExp(
      `(?<![\\w/.:-])${SPLIT_YEAR}((?:19|20)\\d{2})\\/(0[1-9]|1[0-2])(?![\\w/:]|[.-]\\d)`,
      "i"
    ),
    "$1-$2"
  ],
  [
    regExp(
      `(?<![\\w/.:-])${SPLIT_YEAR}((?:19|20)\\d{2})\\/([1-9])(?![\\w/:]|[.-]\\d)`,
      "i"
    ),
    "$1-0$2"
  ],
  [/\b(?:tommorow|tommorrow|tomorow|tomorroww|tmorrow)\b/i, "tomorrow"],
  [/\b(?:yesterdy|yestday|yesteday|yestrday|yesturday)\b/i, "yesterday"],
  [/\b(?:toady|todya|tody)\b/i, "today"],
  [/\b(?:febuary|feburary|febrary|februrary)\b/i, "february"],
  [/\b(?:befre|befor|bfore)\b/i, "before"],
  [/\b(?:fom|fron)\b/i, "from"],
  [/\b(?:sinc|snce|sicne)\b/i, "since"],
  [/\b(?:untill|unitl|untl)\b/i, "until"],
  [/\b(?:aftr|afer|atfer)\b/i, "after"],
  [/\b(?:evry|evey|everey)\b/i, "every"],
  [/\b(?:frist|fisrt|firts)\b/i, "first"],
  [/\b(?:mornign|morinng|moring|mornin|mornng)\b/i, "morning"],
  [/\b(?:fortnigt|fortnite|fortnihgt)\b/i, "fortnight"],
  [/\b(?:decdes|decads)\b/i, "decades"],
  [/\b(?:thsi|tihs|htis)\b/i, "this"],
  [
    regExp(
      `\\b(?:lsat|lats|las|lst)\\b(?=\\s+(?:week|weekend|month|year|quarter|night|wk|wks|mth|yr|qtr|wkend|\\d|${WD}\\b|(?:${MONTH_WORDS})\\b))`,
      "i"
    ),
    "last"
  ],
  [/\b(?:dys|dayz|dyas|dasy|dsys)\b/i, "days"],
  [/\b(?:monts|mnoths)\b/i, "months"],
  [/\b(?:mintues|minuts)\b/i, "minutes"],
  [/\b(?:hous|horus|hrous)\b(?=\s+ago\b)/i, "hours"],
  [
    /(?<=(?:days?|dys|weeks?|wekes|wks?|months?|mths?|years?|yrs?|hours?|hrs?|minutes?|mins?)\s+)(?:ag|agp|aog)\b/i,
    "ago"
  ],
  [/\b(\d{1,4})\s?d(?=\s+(?:ago|back|before|b4|earlier|prior)\b)/i, "$1 days"],
  [
    /\bgo(?:ing)?\s+back\s+exactly\s+((?:\S+\s+){1,3}?(?:days?|weeks?|fortnights?|months?|years?))\s+from\s+today\b/i,
    "exactly $1 ago"
  ],
  [
    /\bgo(?:ing)?\s+back\s+((?:\S+\s+){1,3}?(?:days?|weeks?|fortnights?|months?|years?))\s+from\s+today(?=,?\s+(?:and\s+)?(?:\w+\s+){0,3}that\s+(?:day|date)\b)/i,
    "$1 ago to the day"
  ],
  [/\b(?:wek|weke)\b/i, "week"],
  [/\bmidnite\b/i, "midnight"],
  [/\btonite\b/i, "tonight"],
  [/\bnite\b/i, "night"],
  [/\b(?:hlf|hafl)\b/i, "half"],
  [/\b(?:wekend|wekeend|weeekend|weekedn)\b/i, "weekend"],
  [/\b(?:satrday|saterday)\b/i, "saturday"],
  [/\b(?:thurday|thrusday|thursdy)\b/i, "thursday"],
  [/\b(?:wenesday|wednsday|wedensday)\b/i, "wednesday"],
  [/\b(?:recentley|recentlly|recenlty|recntly)\b/i, "recently"],
  [/\b(?:whlie|wihle)\b/i, "while"],
  [/\b(?:arond|aroud|arund)\b/i, "around"],
  [/\b(?:busines|bussiness|buisness)\b/i, "business"],
  [/\b(?:weeknds|weekneds)\b/i, "weekends"],
  [/\b(?:ramdan|ramadhan|ramzan)\b/i, "ramadan"],
  [/\bshawal\b/i, "shawwal"],
  [/\b(?:montth|monht|mnoth)\b/i, "month"],
  [/\b(?:qaurter|quater|quartr)\b/i, "quarter"],
  [/(?<=\bto\s+)dat\b/i, "date"],
  [/\brght\b(?=\s+now\b)/i, "right"],
  [/(?<=\btwo\s+thousand\s+and\s+)for\b/i, "four"]
];

/** Forms around a written year, read again once a spoken year is in digits. */
const YEAR_FORMS: readonly (readonly [RegExp, string])[] = [
  [
    /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\s+of\s+(\d{4})\b/i,
    "$1 $2"
  ],
  [
    /\b(?:for\s+)?(?:the\s+)?(?:whole|entirety|all)\s+of\s+(?=\d{4}\b(?![-/.:]\d))/i,
    "in "
  ],
  [/\b(?:in\s+|to\s+)?(?:the\s+)?calendar\s+year\s+(?=\d{4}\b)/i, "in "],
  [
    /(?<=\b(?:in|of|for|during|within|across|over|throughout)\s+)(?:the\s+)?year\s+(?=(?:19|20)\d{2}\b)/i,
    ""
  ],
  [
    regExp(
      `(?<!\\b(?:after|before|since|until|till|by|from|pre|post)[\\s-]+)\\b(?:(?:at|over|during|around)\\s+)?(?:the\\s+)?(?:${MEAL_WORD}|tea)(?:[\\s-]?(?:time|hour|break))?\\s+((?:on\\s+)?(?:yesterday|today|tomorrow|(?:last|this|next)\\s+${WD}|${WD}))\\s*,?\\s+(?=(?:(?:at|from|between)\\s+)?(?:[01]?\\d|2[0-3])(?::[0-5]\\d|\\s*[ap]\\.?m\\b|\\s*[-–]\\s*(?:[01]?\\d|2[0-3])(?::[0-5]\\d)?\\s*[ap]\\.?m\\b))`,
      "i"
    ),
    "$1 "
  ],
  [
    regExp(
      `\\bmidnight(\\s+(?:UTC|GMT|Z))?\\s+(?:starting|beginning|that\\s+(?:starts|begins|opens))\\s+(?:on\\s+)?|\\bmidnight(\\s+(?:UTC|GMT|Z))\\s+at\\s+the\\s+(?:very\\s+)?(?:start|beginning)\\s+of\\s+(?=(?:today|yesterday|tomorrow|(?:last|this|next)\\s+${WD}|${WD})\\b)`,
      "i"
    ),
    "00:00$1$2 "
  ],
  [
    /\bmidnight(\s+(?:UTC|GMT|Z))?\s+(?:ending|closing|that\s+(?:ends|closes))\s+(?:on\s+)?/i,
    "midnight$1 at the end of "
  ],
  [
    regExp(
      `(?<!\\b(?:little|bit|shortly|just|soon|right|immediately|directly|straight|long|well|way|sometime|not|times?|ones?|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|nights?|mornings?|afternoons?|evenings?|weeks?|wks?|weekends?|fortnights?|months?|quarters?|years?|yrs?|${WD}s?|\\d+)\\s+)\\bafter\\s+(?:the\\s+)?(end|close|start|beginning)\\s+of\\s+(?=(?:(?:this|last|next|previous)\\s+)?(?:${MONTH}|(?:19|20)\\d{2}\\b|q[1-4]\\b|today\\b|yesterday\\b|tomorrow\\b|${WD}\\b|(?:week(?:end)?|month|quarter|year)\\b))(?![^,;.?!]*\\b(?:before|until|till|through|thru)\\b)`,
      "i"
    ),
    "since the $1 of "
  ],
  [
    regExp(
      `(?<!\\b(?:\\d{1,4}(?:st|nd|rd|th)?|${NUMBER_WORD}|${ORDINAL_WORD})[\\s,-]+)(?<!\\b(?:last|this|next|in|during)\\s+)\\b(?:(?:in|during)\\s+)?((?:(?:last|this|next)\\s+)?(?:${MONTH_WORDS})\\.?(?:\\s+(?:of\\s+)?(?:last|this|next)\\s+year|,?\\s+(?:19|20)\\d{2})?)(?:\\s*,\\s*(?:on\\s+)?|\\s+on\\s+)(?:its|the)\\s+((?:${WD}\\w*\\s+(?:before|after)\\s+the\\s+)?(?:first|second|third|fourth|fifth|last|final|penultimate|1st|2nd|3rd|4th|5th)\\s+${WD}\\w*)\\b(?!\\s+(?:before|after)\\b|\\s+(?:of|in)\\s+(?:the\\s+)?(?:(?:last|this|next)\\s+)?(?:${MONTH_WORDS}|(?:19|20)\\d{2}|month|week|quarter|year|q[1-4])\\b)`,
      "i"
    ),
    "on the $2 of $1"
  ],
  [
    regExp(
      `\\b(?:the\\s+)?(first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\\s+(${WD}\\w*)\\.?\\s+(?=(?:${MONTH_WORDS})\\.?(?:\\s*,?\\s*(?:19|20)\\d{2}\\b|\\s+(?:of\\s+)?(?:last|this|next)\\s+year\\b|\\s*$|\\s*[,;.?!]|\\s+(?:at|from|between|to|until|till|and)\\b))`,
      "i"
    ),
    "the $1 $2 of "
  ],
  [
    regExp(
      `\\b(?:the\\s+)?(?:(?:second|next)[\\s-]+to[\\s-]+last|second[\\s-]+last|last\\s+but\\s+one|penultimate)\\s+(${WD}\\w*)\\s+(?=(?:of|in)\\s)|\\b(?:the\\s+)?last\\s+(${WD}\\w*)\\s+but\\s+one\\s+(?=(?:of|in)\\s)`,
      "i"
    ),
    "the $1$2 before the last $1$2 "
  ],
  [
    /\b(?:the\s+)?(?:(?:second|next)[\s-]+to[\s-]+last|second[\s-]+last|last\s+but\s+one|penultimate)\s+day\s+of\b/i,
    "the second-to-last day of"
  ],
  [
    regExp(
      `\\b(?:(?:the|last|past)\\s+)?((?:an?|\\d{1,4}|${NUMBER_WORD})\\s+(?:hours?|hrs?|minutes?|mins?|seconds?|secs?))\\s+(?:(?:counted|counting|going)\\s+)?back\\s+from\\s+(?:right\\s+)?now\\b`,
      "i"
    ),
    "the past $1"
  ],
  [
    regExp(
      `\\b(?:the\\s+)?((?:an?|\\d{1,4}|${NUMBER_WORD})\\s+(?:hours?|hrs?|minutes?|mins?|seconds?|secs?))\\s+(?:(?:counted|counting|going)\\s+)?back\\s+from\\s+(?=(?:\\d|noon\\b|midday\\b|midnight\\b|(?:(?:yesterday|today|tomorrow|${WD})\\s+(?:at\\s+)?(?:\\d|noon\\b|midday\\b|midnight\\b))))`,
      "i"
    ),
    "the $1 up to "
  ],
  [
    regExp(
      `(?<!\\b(?:the|last|past|those|these|over|for|during|in|within|throughout|go|going|look|looking|search|searching|count|counting)\\s+)\\b((?:an?|\\d{1,4}|${NUMBER_WORD})\\s+${UNIT})\\s+(?:back|ago)\\s+from\\s+(?!(?:now|today|tonight)\\b)(?=yesterday\\b|tomorrow\\b|(?:last|this|next|the)\\s|${WD}\\b|\\d|${MONTH})`,
      "i"
    ),
    "$1 before "
  ],
  [
    regExp(
      `\\b(the\\s+)(?:immediately|directly|very)\\s+(following|next|preceding|previous)(?=\\s+${WD}\\b)`,
      "i"
    ),
    "$1$2"
  ]
];

/** The weekend of a week is its Saturday and Sunday when the week holds both in order. */
const WEEKEND_OF_WEEK_RE =
  /\b(?:(?:over|during|on|at|in)\s+)?the\s+weekend\s+of\s+((?:last|this|next)\s+week|the\s+week\s+before\s+last)(?:,?\s+(?:on\s+)?(?:the\s+)?(?:saturday|sat)\s+(?:and|&)\s+(?:sunday|sun))?\b/i;

const NIGHT_CLOCK =
  "(?:\\d{1,2}(?:[:.]\\d{2})?\\s*(?:[ap]\\.?m\\.?)?|noon|midnight)";
const NIGHT_DAY = `(?:(?:last|this|next|the)\\s+)?(?:${WD}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|today|tomorrow|yesterday)`;
const NIGHT_INTO =
  "(?:overnight|(?:(?:on|during|over)\\s+)?the\\s+night)\\s+(?:into|before|leading\\s+into|going\\s+into)";
const NIGHT_OF =
  "(?:(?:on|during|over)\\s+)?the\\s+night\\s+of|overnight\\s+on";
const SPAN_COUNT = `(?:\\d{1,4}|${NUMBER_WORD})`;
const SPOKEN_HOUR =
  "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const ORDINAL_DAY = `(?:${ORDINAL_WORD}|\\d{1,2}(?:st|nd|rd|th))`;
const ordinalOf = (raw: string): number =>
  /^\d/.test(raw) ? parseInt(raw, 10) : ordinalNumber(raw);
/** Spoken words heard as other words: "ate" for eight, "for" for four, "to" for two. */
const MISHEARD: readonly (readonly [RegExp, string])[] = [
  [
    regExp(
      `(?<=\\b${MONTH}\\s+(?:the\\s+)?)ate\\b(?=,?\\s+(?:${SPOKEN_YEAR}|(?:19|20)\\d{2})\\b)`,
      "i"
    ),
    "eight"
  ],
  [
    /\bate(?=\s+(?:days?|weeks?|months?|years?|hours?|minutes?)\s+(?:ago|back)\b)/i,
    "eight"
  ],
  [regExp(`(?<=\\bthe\\s+)ate(?=\\s+of\\s+${MONTH})`, "i"), "eighth"],
  [/\bfor(?=\s+(?:days|weeks|months|years)\s+ago\b)/i, "four"],
  [
    regExp(
      `(?<!\\b(?:from|between|since|starting|through|thru)\\s+(?:the\\s+)?${MONTH}\\s+)(?<=\\b${MONTH}\\s+)to(?=\\s+${SPOKEN_YEAR}\\b)`,
      "i"
    ),
    "two"
  ],
  [
    regExp(
      `(?<=\\bfrom\\s+${SPOKEN_HOUR}\\s+)two(?=\\s+${SPOKEN_HOUR}\\b)`,
      "i"
    ),
    "to"
  ]
];
/** "October eight twenty nineteen": a spoken day between a month and a spoken year. */
const SPOKEN_DAY_RE = regExp(
  `(?<=\\b${MONTH}\\s+(?:the\\s+)?)(?<day>${BELOW_HUNDRED})(?=\\s+${SPOKEN_YEAR}\\b)`,
  "i"
);
/** "The ninth of the ninth": a month said by its number. */
const NTH_OF_NTH_RE = regExp(
  `\\bthe\\s+(?<day>${ORDINAL_DAY})\\s+of\\s+the\\s+(?<month>${ORDINAL_DAY})\\b(?!\\s+(?:week|month|day|year|quarter|half|hour)s?\\b)`,
  "i"
);
/** "August 2 twenty fifteen, meaning August the second": the day said again settles it. */
const MEANING_DAY_RE = regExp(
  `\\b(?<month>${MONTH})\\s+(?:the\\s+)?\\S+\\s+(?<year>${SPOKEN_YEAR}|\\d{4})\\s*,?\\s+(?:meaning|i\\s+mean|that\\s+is)\\s+\\k<month>\\s+(?:the\\s+)?(?<day>${ORDINAL_DAY})\\b`,
  "i"
);
/** "September 2021 and the first day of October that year": the year said before. */
const THAT_YEAR_RE = regExp(
  `(?<=\\b(?<year>(?:19|20)\\d{2})\\b(?:(?!\\b(?:19|20)\\d{2}\\b)[^.?!;]){0,60}?\\band\\s+(?:also\\s+)?(?:(?!\\b(?:19|20)\\d{2}\\b)[^.?!;]){0,50}?)\\b(?:that|the\\s+same)\\s+year\\b`,
  "i"
);
/** "ISO week one": a week number said as a word. */
const WEEK_NUMBER_RE = regExp(
  `(?<=\\b(?:iso\\s+)?weeks?\\s+)(?<count>${BELOW_HUNDRED})(?=\\s+(?:of|in|to|and|through|thru)\\b)`,
  "i"
);
/** "Day 15 of the month before last": a day of a month said by its number. */
const DAY_OF_MONTH_RE = regExp(
  `\\bday\\s+(?<day>\\d{1,2})\\s+of\\s+(?=(?:the\\s+)?(?:(?:last|this|next|previous|current)\\s+)?month\\b|(?:the\\s+)?month\\s+before\\s+last\\b|${MONTH}(?![\\w]))`,
  "i"
);
/** "The third Tuesday back": counted from the most recent one. */
const NTH_BACK_RE = regExp(
  `\\bthe\\s+(?<nth>first|second|third|fourth|fifth|sixth|1st|2nd|3rd|4th|5th|6th)\\s+(?<day>${WD})\\s+back\\b`,
  "i"
);
/** "The first 3 weeks of Feb 2025, from Feb 1": weeks counted from the first day. */
/** "Ending with 30 June 2023, beginning May 1st that year": the ends said in reverse. */
const ENDS_REVERSED_RE = regExp(
  `\\b(?:ending|ends?|finishing)\\s+(?:with|on|at)\\s+(?<end>[^,;.?!]{1,60}?)\\s*,\\s*(?:and\\s+)?(?:beginning|starting)\\s+(?:on\\s+|with\\s+|at\\s+)?(?<start>[^,;.?!]{1,60}?)(?=\\s*(?:$|[.?!]))`,
  "i"
);
/** "To the first three days of September": the last of those days. */
const FIRST_DAYS_END_RE = regExp(
  `\\b(?<lead>to|until|till|through|thru)\\s+the\\s+first\\s+(?<count>${SPAN_COUNT})\\s+days\\s+of\\s+(?=${MONTH}\\b)`,
  "i"
);
/** "Take 1 January as day one of twelve days": the days from that day. */
const DAY_ONE_OF_RE = regExp(
  `\\b(?:(?:take|use|count)\\s+)?(?<day>[^,;.?!]{1,50}?)\\s+as\\s+day\\s+(?:one|1)\\s+of\\s+(?:the\\s+)?(?<count>${SPAN_COUNT})\\s+days\\b`,
  "i"
);
/** "Three slash four slash twenty three": a numeric date said aloud. */
const SLASHED_WORDS_RE = regExp(
  `\\b(?<day>${BELOW_HUNDRED}|\\d{1,2})\\s+slash\\s+(?<month>${BELOW_HUNDRED}|\\d{1,2})\\s+slash\\s+(?<year>${BELOW_HUNDRED}|\\d{2}|\\d{4})\\b`,
  "i"
);
/** "Three nights ago at quarter to eleven": an evening clock of that night. */
const NIGHTS_AGO_AT_RE = regExp(
  `\\b(?<count>${SPAN_COUNT})\\s+nights?\\s+ago\\s+at\\s+(?<clock>(?:(?:quarter|half|\\d{1,2}|${NUMBER_WORD})\\s+(?:past|to)\\s+)?(?:\\d{1,2}(?:[:.][0-5]\\d)?|${NUMBER_WORD}))\\b(?!\\s*(?:[ap]\\.?m\\b|o['’]?clock\\s+in\\b|in\\s+the\\b))`,
  "i"
);
/** "Lunch 12:15-12:50": a clock range said with lunch is around midday. */
const LUNCH_RANGE_RE =
  /\blunch(?:time)?\s+(?:from\s+)?(?<from>\d{1,2})(?<fromMinutes>[:.][0-5]\d)\s*(?<join>-|–|to|until|till)\s*(?<to>\d{1,2})(?<toMinutes>[:.][0-5]\d)\b(?!\s*[ap]\.?m\b)/i;
const FIRST_WEEKS_FROM_RE = regExp(
  `\\bthe\\s+first\\s+(?<count>${SPAN_COUNT})\\s+weeks\\s+of\\s+(?<month>${MONTH})(?<year>\\s+\\d{4})?\\s*,?\\s+(?:from|starting(?:\\s+(?:on|from))?|beginning(?:\\s+on)?)\\s+(?:the\\s+)?(?:(?<again>${MONTH})\\s+(?:the\\s+)?)?(?:1st|1|first)(?:\\s+(?:of\\s+)?(?<after>${MONTH}))?(?![\\w])`,
  "i"
);
/** "The last full week (Mon to Sun)": the week's own days said again. */
const WEEK_DAYS_SAID_RE = regExp(
  `(?<=\\bweek\\s*)[(,]\\s*(?<from>${WD})\\s*(?:to|-|–|through|thru)\\s*(?<to>${WD})(?:\\s*\\))?`,
  "i"
);
/** "Week to date (week starts Monday)": the week start said again. */
const WEEK_START_SAID_RE = regExp(
  `(?<=\\b(?:date|weeks?|wtd)\\s*)[(,]\\s*(?:with\\s+)?(?:the\\s+|our\\s+)?weeks?\\s+(?:starts?|starting|begins?|beginning)\\s+(?:on\\s+)?(?:an?\\s+)?(?<day>${WD})s?(?:\\s*\\))?`,
  "i"
);
/** "Between 8 and 3 hours ago": the larger count is the earlier end. */
const BETWEEN_AGO_RE = regExp(
  `\\bbetween\\s+(?<one>${SPAN_COUNT})\\s+and\\s+(?<two>${SPAN_COUNT})\\s*(?<unit>hours?|hrs?|minutes?|mins?|days?|weeks?)\\s+(?<ago>ago|back)\\b`,
  "i"
);
/** "Overnight into 4 May, from 10pm to 4am": a range over midnight starts the day before. */
const NIGHT_INTO_RE = regExp(
  `\\b(?:(?<into>${NIGHT_INTO})|${NIGHT_OF})\\s+(?<day>${NIGHT_DAY}),?\\s+(?:from\\s+)?(?<from>${NIGHT_CLOCK})\\s*(?:to|until|till|-|–)\\s*(?<to>${NIGHT_CLOCK})(?![\\w:])|\\b(?:from\\s+)?(?<from2>${NIGHT_CLOCK})\\s*(?:to|until|till|-|–)\\s*(?<to2>${NIGHT_CLOCK}),?\\s+(?:(?<into2>${NIGHT_INTO})|${NIGHT_OF})\\s+(?<day2>${NIGHT_DAY})(?![\\w])`,
  "i"
);
const minuteOfDay = (clock: string): number | undefined => {
  if (/^noon$/i.test(clock)) return 720;
  if (/^midnight$/i.test(clock)) return 0;
  const match = /^(\d{1,2})(?:[:.](\d{2}))?\s*(?:([ap])\.?m\.?)?$/i.exec(clock);
  if (!match) return undefined;
  const hour = match[3]
    ? (Number(match[1]) % 12) + (/p/i.test(match[3]) ? 12 : 0)
    : Number(match[1]);
  return hour * 60 + Number(match[2] ?? 0);
};

const SHORT_DAY_BEFORE_CLOCK_RE =
  /\b(mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\.?(?=\s+(?:\d{1,2}(?:[:.h]\d{2}|\s*[ap]\.?m\b)|noon\b|midnight\b))/i;
const SAID_POINT = `(?:\\d{4}-\\d{2}-\\d{2}(?:[T\\s]\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:\\s?(?:Z|[+-]\\d{2}:?\\d{2}|UTC|GMT))?)?|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?)`;
const START_ROLE =
  "(?:for|as)\\s+(?:the\\s+)?(?:start|beginning)(?:\\s+(?:time|date|point))?";
const END_ROLE = "(?:for|as)\\s+(?:the\\s+)?end(?:\\s+(?:time|date|point))?";
const ROLE_JOIN = "\\s*[,;]?\\s+(?:and\\s+)?";
const ROLE_SAID = "(?:\\s+(?:time|date|point))?\\s*(?:is|=|:|at|on)?\\s*";
const NTH_WEEKDAY =
  "(?:first|second|third|fourth|fifth|last|final|1st|2nd|3rd|4th|5th)";
const SPAN_UNIT = "(?:hours?|hrs?|minutes?|mins?|seconds?|secs?|days?|weeks?)";
const SPAN_LENGTH = `(?:${SPAN_COUNT}(?:\\s+and\\s+a\\s+half)?|half\\s+an?)\\s*${SPAN_UNIT}`;
const WORDS: readonly (readonly [RegExp, string])[] = [
  [
    regExp(
      `(?<=\\b(?:from|starting|beginning)\\s+(?:(?!\\b(?:to|until|till|through|thru|and)\\b)[^,;.?!]){1,40}?),?\\s+(?:please\\s+)?(?:pull|show|get|find|list|give|check|see|fetch|grab|search)\\b[^,;.?!]{0,50}?\\s+(?=(?:through|thru|until|till|up\\s+to|to)\\s+(?:the\\s+)?(?:\\d|(?:${MONTH}|${WD}|last|this|next|yesterday|today|now|end)\\b))`,
      "i"
    ),
    " "
  ],
  [
    /(?<=\b(?:through|thru|until|till|to)\s+[^,;.?!]{1,40}?),?\s+\(?inclusive\)?(?=\s*(?:$|[,.;!?]))/i,
    ""
  ],
  [
    regExp(
      `\\b(?:for|on)\\s+([^,;.?!]{1,40}?),\\s+(?:only|just)\\s+(the\\s+(?:first|last)\\s+(?:${SPAN_COUNT}\\s+)?(?:hours?|minutes?))\\b`,
      "i"
    ),
    "$2 of $1"
  ],
  [
    regExp(
      `\\b(?:look\\s+at|take|check)\\s+(the\\s+year\\s+before\\s+last|(?:last|this)\\s+year|(?:19|20)\\d{2})\\s+and\\s+(?:find|get|pull|show|list|give|see|check)\\b[^,;.?!]{0,40}?\\b(?:for|in|during)\\s+(${MONTH})\\b`,
      "i"
    ),
    "in $2 $1"
  ],
  [
    regExp(
      `\\b(?:a|the)\\s+(\\d{1,3}|${NUMBER_WORD})[-\\s]days?\\s+(?:billing\\s+|reporting\\s+)?(?:month|cycle)\\s+(?=(?:starting|beginning|from|commencing)\\b)`,
      "i"
    ),
    "$1 days "
  ],
  [
    /(?<!\b(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s+)\bprior\s+to\b/i,
    "before"
  ],
  [
    /(?<=\b(?:before|until|till|up\s+to)\s+)midnight\s+(?:at|on)\s+the\s+(?:start|beginning)\s+of\s+(?!(?:the|that)\s+day\b)/i,
    "the start of "
  ],
  [
    regExp(
      `\\bthe\\s+(day|week|month|quarter|year)\\s+(${SPAN_COUNT})\\s+before\\s+this\\s+one\\b`,
      "i"
    ),
    "$2 calendar $1s ago"
  ],
  [
    regExp(
      `(?<!\\bthe\\s+)\\b(${SPAN_COUNT})\\s+(day|week|month|quarter|year)s?\\s+before\\s+this\\s+(?:one|\\2)\\b`,
      "i"
    ),
    "$1 calendar $2s ago"
  ],
  [
    regExp(
      `\\b(?:the\\s+)?(?:end\\s+of\\s+)?((?:last|this|next|previous)\\s+(?:week|month|quarter|year)|(?:${MONTH})(?:\\s+(?:19|20)\\d{2})?)\\s*,\\s+(?:just|only)\\s+the\\s+(final|last)\\s+day\\b`,
      "i"
    ),
    "the $2 day of $1"
  ],
  [
    regExp(
      `\\b(?:the\\s+)?(?:(?:start|beginning)\\s+of\\s+)?((?:last|this|next|previous)\\s+(?:week|month|quarter|year)|(?:${MONTH})(?:\\s+(?:19|20)\\d{2})?)\\s*,\\s+(?:just|only)\\s+the\\s+(first)\\s+day\\b`,
      "i"
    ),
    "the $2 day of $1"
  ],
  [
    /\bas\s+of\s+(?=\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?m\b|\d{1,2}[:.]\d{2}\b|noon\b|midnight\b)/i,
    "until "
  ],
  [
    /\b(went|came|got|goes|go|gone|come|comes|get|gets|getting|going|coming)\s+through\b(?!\s+(?:to|until|till)\b)/i,
    "$1"
  ],
  [
    /\b(?:I['’]?m|I\s+am|we['’]?re|we\s+are)\s+after\b(?!\s+(?:\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\b|hrs?\b|h\b|o['’]?clock\b|tonight\b|today\b|tomorrow\b|yesterday\b|this\b|last\b|on\b)|\d{1,2}[:.]\d{2}\b|\d{3,4}\s*(?:hrs?|hours)\b|(?:noon|midday|midnight|lunch|lunchtime|dinner|breakfast|work|school|dark|hours|dawn|dusk|sunrise|sunset)\b))/i,
    "I want"
  ],
  [regExp(`\\bthis\\s+coming\\s+(?=(?:${WD})\\b)`, "i"), "coming "],
  [
    /\b(?:ystday|ystrdy|yestrdy|yestrday|yesterdy|ysterday|yesturday|yday)\b/i,
    "yesterday"
  ],
  [
    /(?<=\b(?:weeks?|days?|months?|years?|hours?|hrs?|mins?|minutes?)\s+)bak\b/i,
    "back"
  ],
  [/(?<=\b(?:weeks?|days?|months?|years?|hours?|hrs?)\s+)aft\b/i, "after"],
  [/(?<=\b(?:after|before|from|since|until|till)\s+)2day\b/i, "today"],
  [
    regExp(`\\b(\\d{1,2})(${MONTH_WORDS})((?:19|20)\\d{2})\\b`, "i"),
    "$1 $2 $3"
  ],
  [
    regExp(
      `\\b([01]\\d|2[0-3])([0-5]\\d)\\s+(?=\\d{1,2}\\s*(?:${MONTH_WORDS})\\s*(?:19|20)\\d{2}\\b)`,
      "i"
    ),
    "$1:$2 on "
  ],
  [
    regExp(
      `\\b(?:(?:only|just)\\s+((?:19|20)\\d{2})|(?<!(?:(?:${MONTH_WORDS})\\.?\\s*|[/.-]|\\d\\s+|q[1-4]\\s+|\\bof\\s+))((?:19|20)\\d{2})\\s+(?:only|just))(?=\\s*(?:$|[,.;!?]))`,
      "i"
    ),
    "in $1$2"
  ],
  [/\b(?:to\s+)?calendar\s+(?:years?|yrs?)\s+(?=(?:19|20)\d{2}\b)/i, "in "],
  [
    /(\b(?:complete|full|whole|calendar)\s+(month|week|year|quarter)s?\b[^,;.?!]{0,20}?)\s*,?\s+(?:not\s+counting|excluding|except(?:\s+for)?|but\s+not|without|not\s+including)\s+(?:this|the\s+current|the\s+present)\s+\2\b/i,
    "$1"
  ],
  [
    regExp(
      `(?<![\\w:.-])(\\d{1,2})\\s+to\\s+(\\d{1,2})(?=\\s+(?:on\\s+|last\\s+|this\\s+|next\\s+)?(?:(?:${WD})\\b|yesterday\\b|today\\b|tomorrow\\b|the\\s+\\d{1,2}(?:st|nd|rd|th)\\b))`,
      "i"
    ),
    "$1-$2"
  ],
  [/\band\s+also\b/i, "and"],
  [
    regExp(
      `\\b(?:iso\\s+)?weeks\\s+(\\d{1,2})\\s*(?:to|-|\u2013|through|thru|and)\\s*(\\d{1,2})\\s+((?:of|in)\\s+(?:\\d{4}|(?:the\\s+)?(?:last|this|next|current|previous)\\s+year))`,
      "i"
    ),
    "from week $1 $3 to week $2 $3"
  ],
  [/\bas\s+well\s+as\b/i, "and"],
  [/\bof\s+the\s+current\s+(?=(?:week|month|year|quarter)\b)/i, "of this "],
  [
    /\bthe\s+(?:weekend|wknd)\s+before\s+(?:the\s+)?last\s+(?:full\s+)?(?:weekend|wknd)\b/i,
    "the weekend before last"
  ],
  [
    regExp(
      `,?\\s*(?:where|with|counting|taking)\\s+(?:last|the\\s+most\\s+recent)\\s+${WD}\\s+(?:is|as|being)\\s+(?:number\\s+)?(?:one|1|the\\s+first(?:\\s+one)?)\\b`,
      "i"
    ),
    ""
  ],
  [
    regExp(
      `\\b(between|from)\\s+(the\\s+${NTH_WEEKDAY}\\s+${WD})\\s+(and|to|until|till|through|thru)\\s+(the\\s+${NTH_WEEKDAY}\\s+${WD})\\s+(of\\s+(?:(?:last|this|next|previous)\\s+(?:month|year)|the\\s+month\\s+before\\s+last|${MONTH}(?:\\s+\\d{4})?))`,
      "i"
    ),
    "$1 $2 $5 $3 $4 $5"
  ],
  [
    regExp(
      `\\b((?:last|this|next|previous)\\s+(?:month|year))\\s*[:;\\-–]\\s*([^.?!,;:]{0,40}?)\\b(?:on\\s+)?its\\s+(${NTH_WEEKDAY})\\s+(${WD})`,
      "i"
    ),
    "the $3 $4 of $1: $2"
  ],
  [
    regExp(
      `\\b(?:iso\\s+)?week\\s+(?:1|one)\\s+of\\s+((?:the\\s+)?(?:last|this|next|current|previous)\\s+year|\\d{4}),?\\s+(?:the\\s+one|i\\.e\\.?|that\\s+is)\\s+(?:spanning|containing|including|with|over|that\\s+(?:spans|contains|includes|has))\\s+(?:new\\s+year['’]?s['’]?\\s+day|1(?:st)?\\s+jan(?:uary)?|jan(?:uary)?\\s+1(?:st)?)\\b`,
      "i"
    ),
    "the week of 1 January $1"
  ],
  [
    regExp(
      `(?<=\\b(?:in|during|for|over|throughout|from|since|until|till|by|of|to|through)\\s+)(?:the\\s+)?(?:(?:full|whole|entire|complete)\\s+)?month\\s+of\\s+(?=${MONTH}(?![\\w]))`,
      "i"
    ),
    ""
  ],
  [
    regExp(
      `\\b(?:the\\s+)?(?:(?:full|whole|entire|complete)\\s+)?month\\s+of\\s+(?=${MONTH}(?![\\w]))`,
      "i"
    ),
    "in "
  ],
  [
    regExp(
      `\\b(?:(?:use|take|with)\\s+)?(${SAID_POINT})\\s+${START_ROLE}${ROLE_JOIN}(${SAID_POINT})\\s+${END_ROLE}\\b`,
      "i"
    ),
    "from $1 to $2,"
  ],
  [
    regExp(
      `\\b(?:(?:use|take|with)\\s+)?(${SAID_POINT})\\s+${END_ROLE}${ROLE_JOIN}(${SAID_POINT})\\s+${START_ROLE}\\b`,
      "i"
    ),
    "from $2 to $1,"
  ],
  [
    regExp(
      `\\b(?:the\\s+)?(?:start|beginning)${ROLE_SAID}(${SAID_POINT})${ROLE_JOIN}(?:the\\s+)?end${ROLE_SAID}(${SAID_POINT})(?![\\w:-])`,
      "i"
    ),
    "from $1 to $2"
  ],
  [
    /\b(noon|midday)(\s*(?:to|until|till|through|-|–)\s*)(one|two|three|four|five|six|seven|eight|nine|ten|eleven|[1-9]|1[01])(?![\w:.]|\s*(?:[ap]\.?m\b|o['’]?clock|hours?|hrs?|minutes?|mins?))/i,
    "$1$2$3 pm"
  ],
  [
    /\bmidnight\s+at\s+the\s+(?:start|beginning)\s+of\s+the\s+day\b/i,
    "midnight"
  ],
  [
    /(?<=\b(?:to|until|till|through|thru)\s+)midnight\s+at\s+the\s+end\s+of\s+the\s+day\b/i,
    "midnight"
  ],
  [/\bmidnight\s+(?:on|of)\s+the\s+night\s+of\s+/i, "midnight at the end of "],
  [
    regExp(
      `\\b(before|after)\\s+((?:midnight|noon|midday|\\d{1,2}(?:[:.]\\d{2})?\\s*(?:[ap]\\.?m\\.?)?)(?:\\s+(?:on|at|of)\\s+[^,;]+?)?)(\\s+(?:until|till|to|and)\\s+)((?:an?|half\\s+an?|\\d{1,3}|${NUMBER_WORD})\\s+(?:hours?|hrs?|minutes?|mins?))\\s+(after|before)\\s+(?:it|that)\\b`,
      "i"
    ),
    "$1 $2$3$4 $5 $2"
  ],
  [
    /(?<![\d,.])(\d{1,3}),(\d{3})(?=\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?)\b)/i,
    "$1$2"
  ],
  [
    /(?<=\b(?:past|last|previous|preceding|next|coming|nxt)\s+)(?:three|3)\s+quarters\s+of\s+an?\s+hour\b|\b(?:three|3)\s+quarters\s+of\s+an?\s+hour(?=\s+(?:ago|back|earlier|before|after|later|from)\b)/i,
    "45 minutes"
  ],
  [
    /(?<=\b(?:past|last|previous|preceding|next|coming|nxt)\s+)(?:(?:a|one|1)\s+)?quarter\s+of\s+an?\s+hour\b/i,
    "15 minutes"
  ],
  [
    regExp(
      `\\b(${SPAN_COUNT})\\s*(?:hours?|hrs?|h)\\s*,?\\s*(\\d{1,2})\\s*(?:minutes?|mins?|m)\\b`,
      "i"
    ),
    "$1 hour and $2 minutes"
  ],
  [
    regExp(
      `\\b(${SPAN_COUNT})\\s+and\\s+a\\s+half\\s+days?\\s+(?=(?:ago|back|earlier)\\b)`,
      "i"
    ),
    "$1 days and 12 hours "
  ],
  [
    /\b(?:a|one|1)\s+day\s+and\s+a\s+half\s+(?=(?:ago|back|earlier)\b)/i,
    "a day and 12 hours "
  ],
  [
    regExp(
      `(?<=\\b(?:from|at|starting|since|until|till)\\s+)([01]\\d|2[0-3])([0-5]\\d)(?=\\s+(?:on\\s+(?:the\\s+)?(?:${WD}|\\d)|yesterday|today|tonight|(?:last|this)\\s+${WD})\\b)`,
      "i"
    ),
    "$1:$2"
  ],
  [
    regExp(
      `(\\b(?:starting|beginning)\\s+[^,;.?!]{1,60}?),\\s+(?!for\\b)(?=${SPAN_LENGTH}(?![\\w-])(?!\\s+(?:ago|back|earlier|later)\\b|\\s+(?:before|after|from|since|until|till|into)\\s+(?:his|her|their|its|my|our)\\b|\\s+(?:before|after|from|since|until|till|to|into)\\s+(?:(?:now|today|tonight|tomorrow|yesterday|noon|midnight|then|that|this|last|next|the|${WD}|${MONTH})\\b|\\d)))`,
      "i"
    ),
    "$1, for "
  ],
  [
    regExp(
      `\\bfrom\\s+([^,;.?!]{1,60}?)\\s*,?\\s+(?:and\\s+)?for\\s+the\\s+(?:following|next|subsequent)\\s+(${SPAN_LENGTH})\\b`,
      "i"
    ),
    "the $2 after $1"
  ],
  [
    regExp(
      `(?<!\\b(?:plus|and|then|with)\\s+(?:the\\s+)?)\\b(?:the\\s+)?(?:next|nxt|coming)\\s+(${SPAN_COUNT})\\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\\b(?!\\s+(?:of|ago|later)\\b|\\s+(?:from|after|before|following|starting|beginning|since|until|till)\\s+(?:his|her|their|its|my|our)\\b|\\s+(?:from|after|before|following|starting|beginning|since|until|till|to)\\s+(?:(?:now|today|tonight|tomorrow|yesterday|noon|midnight|then|that|this|last|next|the|${WD}|${MONTH})\\b|\\d))`,
      "i"
    ),
    "the next $1 $2 from now"
  ],
  [
    /\bhalf\s+a\s+dozen(?=\s+(?:days?|weeks?|months?|years?|hours?|minutes?)\b)/i,
    "six"
  ],
  [
    /\ba\s+dozen(?=\s+(?:days?|weeks?|months?|years?|hours?|minutes?)\b)/i,
    "twelve"
  ],
  [
    regExp(
      `\\b(?:an?\\s+)?rolling\\s+(${SPAN_COUNT})[\\s-](day|week|month|year)s?(?:\\s+(?:period|window|span))?\\s*,?\\s*(?:(?:that|which)\\s+)?(?:ends?|ending)\\s+(?:right\\s+)?now\\b`,
      "i"
    ),
    "the last $1 $2s"
  ],
  [
    regExp(
      `\\b(?:the\\s+)?(?:(?:last|past)\\s+)?(${SPAN_COUNT})\\s+(days?|weeks?|months?|years?)\\s+(?:(?:that|which)\\s+)?(?:ending|ends?|counted\\s+back\\s+from|up\\s+to|until|till)\\s+(?:right\\s+)?now\\b`,
      "i"
    ),
    "the last $1 $2"
  ],
  [
    regExp(
      `\\b(the\\s+(?:last|past)\\s+${SPAN_COUNT}\\s+(?:days?|weeks?|months?|years?))\\s+from\\s+(?:right\\s+)?now\\b`,
      "i"
    ),
    "$1"
  ],
  [
    /\bthe\s+very\s+(?=(?:first|last|start|beginning|end|earliest|latest)\b)/i,
    "the "
  ],
  [/\b(?:through|thru)\s+to\s+(?=(?:right\s+)?now\b)/i, "until "],
  [
    /\b(?:up\s+)?(?:to|until|till)\s+(?:the\s+)?(?:current|present)\s+(?:time|moment|minute)\b/i,
    "until now"
  ],
  [
    regExp(
      `\\bfrom\\s+(?=[^,;.?!]{0,80}?\\b(?:yesterday|last|ago|previous|${WD}|${MONTH}|\\d{1,2}(?:st|nd|rd|th)|\\d{4})\\b)([^,;.?!]{0,40}?(?:\\d\\s*[ap]\\.?m\\b\\.?|\\d{1,2}[:.h]\\d{2}|\\bnoon|\\bmidnight)[^,;.?!]{0,40}?)\\s+(?:onwards?\\b|on(?=[,;.?!]|$))`,
      "i"
    ),
    "since $1"
  ],
  [/\b(?:right|straight)\s+(?=up\s+(?:to|until|till)\b)/i, ""],
  [/\bup\s+(?=(?:until|till)\b)/i, ""],
  [/\b(?:right|straight)\s+(?:through|thru)(?:\s+to)?\b/i, "through"],
  [
    /(?<!\b(?:first|second|1st|2nd|other|a|in)\s+)(?<!\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+and\s+)\bhalf\s+(?=(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[1-9]|1[0-2])(?![\w:.])(?!\s*(?:-|–)?\s*(?:hours?|hrs?|minutes?|mins?|seconds?|days?|weeks?|months?|years?|dozen|%|percent|of|times|people|calls|texts)\b))/i,
    "half past "
  ],
  [
    /\bthe\s+(weekend|week|month|quarter|year)\s+(?:that\s+has\s+)?just\s+(?:gone|passed|ended|finished)\b/i,
    "last $1"
  ],
  [/\bsofar\b/i, "so far"],
  [/(?<![\w-]to)(?<=[\w.])\s*[-–]\s*(?=(?:right\s+)?now\b)/i, " to "],
  [/\bon\s+or\s+after\b/i, "since"],
  [/\bon\s+or\s+before\b/i, "until"],
  [/\bsec\b/i, "second"],
  [/\bTTM\b/i, "the last 12 months"],
  [/\bmidnight\s+this\s+morning\b/i, "midnight at the start of today"],
  [
    /\bfrom\s+(\d{1,4})\s+(?:to|until|till|-)\s+(\d{1,4})\s+(hours?|minutes?|days?|weeks?|months?|years?)\s+ago\b/i,
    "from $1 $3 ago to $2 $3 ago"
  ],
  [
    /\b(?:the\s+)?last\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+(before|after)\b(?!\s+last\b)/i,
    "the $1 $2"
  ],
  [/\b(?:tmrw|tmw|tmrow|2moro|2morrow|2morow)\b/i, "tomorrow"],
  [/\b(?:yday|ydy|yest)\b/i, "yesterday"],
  [/\b(?:tday|2day)\b/i, "today"],
  [/\bb4\b/i, "before"],
  [/\bfrm\b/i, "from"],
  [/\by['’]day\b/i, "yesterday"],
  [/\btod\s+ay\b/i, "today"],
  [/\bnxt\b/i, "next"],
  [/\b(\d{1,2})\.(\d{2})\s*([ap])\.?m\b\.?/i, "$1:$2$3m"],
  [/\b(year|month|week|quarter)-to-date\b/i, "$1 to date"],
  [/,\s*(?:let['’]s\s+say|let\s+us\s+say|say)\s*,/i, ""],
  [
    /\b(\d{1,4})\s*h\b(?=\s+(?:ending|up\s+to|leading|ago|before)\b)/i,
    "$1 hours"
  ],
  [/\b(2[4-9]|[3-9]\d|\d{3,4})\s*h\b/i, "$1 hours"],
  [/\bhrs\b/i, "hours"],
  [
    /(?<=\b(?:\d{1,4}|an?|one|first|last|final|the|this|that|half)\s*)hr\b/i,
    "hour"
  ],
  [/\b(?:btwn|btw)\b(?=\s+\d)|\bbtwn\b/i, "between"],
  [
    /(?<=\b(?:and|to|until|till|through|from|since|up\s+to|as\s+of|ending|starting)\s+)rn\b/i,
    "now"
  ],
  [/\bmins\b/i, "minutes"],
  [/\bsecs\b/i, "seconds"],
  [/(?<=\bover)(?=eid\b)/i, " "],
  [
    /\b(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+and\s+a\s+half\s+(days?|weeks?|months?|years?|hours?|minutes?)\b/i,
    "$1 $2 and a half"
  ],
  [/\b(\d{1,3})\.5\s+(years?)\b/i, "$1 $2 and a half"],
  [
    /(?<=\b(?:stop|stopping|finish|finishing)\b[^.?!]{0,40}?)\bat(?=\s+\d)/i,
    "until"
  ],
  [
    /\b(?:a|one)\s+(?:week|wk)\s+and\s+(?:a|one)\s+(?:dy|day)\b/i,
    "1 week and 1 day"
  ],
  [
    regExp(
      `(?<!\\b(?:(?:${MONTH_WORDS})\\.?|q[1-4]|h[12])\\s*,?\\s+(?:\\d{1,2}(?:st|nd|rd|th)?,?\\s+)?)\\b([01]\\d|2[0-3])([0-5]\\d)(?=\\s*(?:[-–]|to|thru|through|until|till)\\s*(?:[01]\\d|2[0-3])[0-5]\\d\\s*(?:UTC|GMT|Z)\\b)`,
      "i"
    ),
    "$1:$2"
  ],
  [
    regExp(
      `(?<!\\b(?:(?:${MONTH_WORDS})\\.?|q[1-4]|h[12])\\s*,?\\s+(?:\\d{1,2}(?:st|nd|rd|th)?,?\\s+)?)\\b([01]\\d|2[0-3])([0-5]\\d)(?=\\s*(?:UTC|GMT|Z)\\b)`,
      "i"
    ),
    "$1:$2"
  ],
  [/(?<![\w:.])([01]?\d|2[0-3])Z\b/, "$1:00Z"],
  [/(?<=\d)\s+\/\s+(?=\d)/, "/"],
  [/\b(UTC|GMT)\s+(\d{1,2}:\d{2}(?::\d{2})?)(?![\d:])/i, "$2 $1"],
  [/\b(?:wkend|wknd)\b/i, "weekend"],
  [
    /\b(?:the\s+)?(?:last|latest|most\s+recent|previous)\s+(?:full|whole|complete|completed|entire|finished)\s+(?:weekend|wkend|wknd)\b/i,
    "last weekend"
  ],
  [/\b(year|month|week|quarter|qtr)[-\s]?(?:2|to)[-\s]?date\b/i, "$1 to date"],
  [/\btodate\b/i, "to date"],
  [/\bthis\s+(?:exact|very|precise|same)\s+(?=time\b)/i, "this "],
  [/\b([YMWQ])\s+T\s+D\b/, "$1TD"],
  [/\b([ymwq])\.\s?t\.\s?d\b\.?/i, "$1td"],
  [
    /(?<=^|\b(?:of|in|for|during|over|throughout|across)\s+)calendar\s+(?=(?:19|20)\d{2}\b)/i,
    ""
  ],
  [/\bCY\s?((?:19|20)\d{2})\b/i, "$1"],
  [/(?<=\b(?:year|month|week|quarter)['’]s\s+)opening(?=\s+day\b)/i, "first"],
  [
    /\bthe\s+opening\s+day\s+of\s+(?=(?:this|last|next|the)\s+(?:year|month|week|quarter)\b)/i,
    "the first day of "
  ],
  [/\bcalendar\s+(?=year\b|month\b|quarter\b|half\b)/i, ""],
  [
    /(?<=\b(?:last|this|next|previous|past|current|the|a|one|whole|full)\s+)calendar\s+(?=weeks?\b(?!\s*(?:no\.?|number|#)?\s*\d))/i,
    ""
  ],
  [
    /(?<=\b(?:this|last|next|previous|current|first|second|1st|2nd|the)\s+)half[\s-]year\b/i,
    "half"
  ],
  [/(?<=\b(?:\d{1,4}|one|a|an)\s*)dys?\b/i, "day"],
  [/\b(first|last)day\b/i, "$1 day"],
  [
    /(?<=\b(?:\d{1,4}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:years?|months?|weeks?|days?)\s+)(?:n|&|\+|plus)(?=\s+(?:\d|an?\b|one\b|two\b))/i,
    "and"
  ],
  [/\bago\s+(?:from\s+)?today\b/i, "ago today"],
  [
    /(?<=\bago),?\s+to\s+the\s+(?:very\s+|exact\s+|same\s+)?(?:day|date)\b(?!\s+(?:he|she|they|we|i|you|it|that|when|of|before|after|his|her|their)\b)/i,
    " today"
  ],
  [
    /(?<=\b(?:days?|weeks?|months?|quarters?|years?)\s+)back,?\s+to\s+the\s+(?:very\s+|exact\s+|same\s+)?(?:day|date)\b(?!\s+(?:he|she|they|we|i|you|it|that|when|of|before|after|his|her|their)\b)/i,
    "ago today"
  ],
  [
    /\b(?:exactly|precisely)\s+((?:\d{1,4}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:months?|quarters?|years?)\s+(?:ago|back))\b(?!,?\s+(?:today|yesterday|tomorrow|to\s+the)\b)/i,
    "$1 today"
  ],
  [
    /\bthe\s+day\s+(?=(?:exactly\s+|precisely\s+)?(?:\d{1,4}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:days?|weeks?|months?|years?)\s+ago\b)/i,
    ""
  ],
  [
    /(?<=\b(?:days?|weeks?|months?|quarters?|years?|decades?)\s+)(?:back\b(?!\s+to\s+(?:\d|the\s+(?:start|beginning|end|day|week|month|year)|last|this|when|then|now|today|yesterday)\b)|(?<!\b(?:last|previous|past|preceding|full|complete|whole|calendar)\s+(?:\w+\s+){0,3})before\s+today\b|prior\b(?!\s+to\b(?!\s+(?:his|her|their|its|my|our|your|him|them|me|us|you)\b)))/i,
    "ago"
  ],
  [
    /(?<=\b(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\s+)back\b(?!\s+(?:to|from|in|into|at|on|then|when|of|home|up)\b)/i,
    "ago"
  ],
  [/\bthru\b/i, "through"],
  [/\btil\b/i, "until"],
  [/\bw\/c\b/i, "week commencing"],
  [/\bytd\b/i, "year to date"],
  [/\bmtd\b/i, "month to date"],
  [/\bqtd\b/i, "quarter to date"],
  [
    /\b(at|by|from|until|till|to|before|after)\s+(?:exactly|precisely)\s+(?=\d{1,2}:\d{2}|\d{1,2}\s*[ap]\.?m\b|noon\b|midnight\b)/i,
    "$1 "
  ],
  [/\b(?:twelve|12)\s+(noon|midnight)\b/i, "$1"],
  [/\b(between|from)\s+the\s+hours\s+of\b/i, "$1"],
  [/\bwtd\b/i, "week to date"],
  [
    /(?<!\b(?:last|previous|prior|next)\s+)\b(year|month|week|quarter)\s+to\s+date,?\s+(?:up\s+to|until|till|through|to)\s+(?=\d|(?:now|today|tonight|yesterday|noon|midnight|the\s+end|last|this|end)\b)/i,
    "from the start of this $1 until "
  ],
  [/\bwks\b/i, "weeks"],
  [/\bwk\b/i, "week"],
  [/\byrs\b/i, "years"],
  [/\byr\b/i, "year"],
  [/\b(?:mths|mnths)\b/i, "months"],
  [/\b(?:mth|mnth)\b/i, "month"],
  [/\bqtrs\b/i, "quarters"],
  [/\bqtr\b/i, "quarter"],
  [/\bweds\b/i, "wednesday"],
  [/\btrailing\b/i, "last"],
  [/\bcompleted\b/i, "complete"],
  [/\bprev\b/i, "previous"],
  [/\b12\s+(noon|midnight)\b/i, "$1"],
  [/\bday\s+one\s+of\b/i, "the first day of"],
  [/\b([QH][1-4])\s*[-/'’]\s*(\d{4})\b/i, "$1 $2"],
  [/\b([QH][1-4])\s*[/'’]\s*(\d{2})\b(?![\d/.:-])/i, "$1 20$2"],
  ...YEAR_FORMS,
  [/\bquarter\s+(?:one|1)\b/i, "Q1"],
  [/\bquarter\s+(?:two|2)\b/i, "Q2"],
  [/\bquarter\s+(?:three|3)\b/i, "Q3"],
  [/\bquarter\s+(?:four|4)\b/i, "Q4"],
  [
    /\b(?:the\s+)?(?:final|last)\s+month\s+of\s+(last|this|next)\s+year\b/i,
    "December $1 year"
  ],
  [
    /\b(?:the\s+)?first\s+month\s+of\s+(last|this|next)\s+year\b/i,
    "January $1 year"
  ],
  [
    /(?<=\b\d{1,4}\s+(?:full|complete|whole)\s+)calendar\s+(?=(?:days?|weeks?|months?|years?)\b)/i,
    ""
  ],
  [
    /(?<=\b\d{1,4}\s+)calendar\s+(?=(?:days?|weeks?|months?|years?)\b)(?!\w+\s+(?:ago|back)\b)/i,
    "full "
  ],
  [/\bthe\s+(?:preceding|prior)\s+(month|year|quarter)\b/i, "last $1"],
  [
    /\b(this|last|next|previous|current)\s+(week|month|quarter|year)['’]s\s+(first|second|third|fourth|fifth|last|final|\d{1,2}(?:st|nd|rd|th))\s+day\b/i,
    "the $3 day of $1 $2"
  ],
  [
    /\b(this|last|next)\s+year['’]s\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i,
    "$2 $1 year"
  ],
  [/\b(this|last|next)\s+year['’]s\b/i, "$1 year"],
  [/\s@\s*(?=\d)/, " at "],
  [
    /,?\s+meaning\s+the\s+whole\s+(?:preceding|previous|following|next)\s+day\b/i,
    ""
  ],
  [
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+at\s+the\s+(?:start|beginning)\s+of\s+(this|last|next)\s+week\b/i,
    "$1 $2 week"
  ],
  [
    /\b(this|last|next)\s+(?:calendar\s+)?(week|month|quarter|qtr|year)\s+(?:started|began|start(?:s|ed)?)\b/i,
    "the start of $1 $2"
  ],
  [/\bthis\s+(?:very\s+)?moment\b/i, "now"],
  [/\b(?:this\s+(?:very\s+)?minute|the\s+present(?:\s+moment)?)\b/i, "now"],
  [/(?<=\b(?:last|this|next|of|previous)\s+)mo\b/i, "month"],
  [
    /\b(this|last|next)\s+(month|year)['’]s\s+(first|second|third|fourth|fifth|last|final)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    "the $3 $4 of $1 $2"
  ],
  [
    /\b(first|second|third|fourth|fifth|last|final|1st|2nd|3rd|4th|5th)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\s+(?:of\s+)?(this|last|next)\s+month\b/i,
    "$1 $2 of $3 month"
  ],
  [
    /\bthis\s+past\s+(?=(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b)/i,
    "last "
  ],
  [/\bmidday\b/i, "noon"],
  [
    /\b(?:a\s+)?couple(?:\s+of)?\b(?=\s+(?:days|weeks|months|years|hours)\b(?!\s+(?:before|after|earlier\s+than|later\s+than|prior\s+to)\b))/i,
    "2"
  ],
  [/\b(?:an?\s+|one\s+)?fortnights?\b/i, "2 weeks"],
  [/\bhalf\s+(?:an\s+)?hour\b/i, "30 minutes"],
  [
    regExp(
      `\\b((?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH_WORDS})|(?:${MONTH_WORDS})\\s+(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?))\\s+(at\\s+(?:\\d{1,2}(?:[:.]\\d{2}){0,2}(?:\\s*[ap]\\.?m\\.?)?|noon|midnight))\\s+((?:of\\s+|in\\s+)?(?:(?:last|this|next)\\s+year|(?:that|the)\\s+same\\s+year|that\\s+year|(?:19|20)\\d{2}))(?![\\w:/.-])`,
      "i"
    ),
    "$1 $3 $2"
  ],
  [
    /\bafter\s+((?:\d{1,2}(?:[:.]\d{2}){1,2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?|noon|midnight)(?![\w:/-]|\.\d)[^,;?!]*?),?\s+(?:(?:and|but)\s+(?:also\s+)?before|until|till)\s+(?=(?:\d{1,2}(?:[:.]\d{2}){1,2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?|noon|midnight)(?![\w:/-]|\.\d))/i,
    "from $1 to "
  ],
  [
    /(?<=\bnow\s+)(?:going\s+)?(?:back\s+as\s+far\s+as|as\s+far\s+back\s+as|back\s+to)(?=\s)/i,
    "back to"
  ],
  [
    /\b(leading|running)\s+up\s+to\s+but\s+(?:not\s+includ(?:ing|e)|excluding|exclusive\s+of)\s+/i,
    "$1 up to "
  ],
  [
    /\b(?:up\s+to|until|till)\s+but\s+(?:not\s+includ(?:ing|e)|excluding|exclusive\s+of)\s+(?:the\s+(?:start|beginning)\s+of\s+)?(?!(?:\d{1,2}(?:[:.]\d{2}){0,2}\s*(?:[ap]\.?m\.?|h)|\d{1,2}[:.]\d{2}|\d{4}\s*(?:hrs|hours|h)|noon|midnight|now)(?![\w:]))/i,
    "until the start of "
  ],
  [
    regExp(
      `\\bcoming(?=\\s+(?:\\d{1,4}|${NUMBER_WORD}|few|couple(?:\\s+of)?)\\s*-?\\s*(?:hours?|hrs?|days?|weeks?|wks?|months?|minutes?|mins?|years?|yrs?|seconds?|secs?|fortnights?|quarters?)\\b)`,
      "i"
    ),
    "next"
  ],
  [
    regExp(
      `(?<!\\b(?:after|before|since|until|till|by|from|pre|post)[\\s-]+)\\b(?:(?:at|over|during|around)\\s+)?(?:the\\s+)?(?:${MEAL_WORD}|tea)(?:[\\s-]?(?:time|hour|break))?\\s*,?\\s+(?=(?:(?:at|from|between)\\s+)?(?:[01]?\\d|2[0-3])(?::[0-5]\\d|\\s*[ap]\\.?m\\b|\\s*[-–]\\s*(?:[01]?\\d|2[0-3])(?::[0-5]\\d)?\\s*[ap]\\.?m\\b))`,
      "i"
    ),
    ""
  ]
];

/** A 24-hour clock written so that 10, 11 and 12 are not read as evening hours. */
function sureClock(hour: string, minute: string, second?: string): string {
  const value = Number(hour);
  const half = value === 10 || value === 11 ? "am" : value === 12 ? "pm" : "";
  return `${hour.padStart(2, "0")}:${minute}${second ? `:${second}` : ""}${half}`;
}

/** The one reading of a bare hour that the day-part's hours allow. */
function settledHour(part: DayPart, hour: number): number | undefined {
  const spans = conventions().dayPartHours[part];
  const fits = [hour % 12, (hour % 12) + 12].filter((value) =>
    spans.some(([from, to]) => value >= from && value <= to)
  );
  return fits.length === 1 ? fits[0] : undefined;
}

export interface Correction {
  readonly from: string;
  readonly to: string;
  /** How the words were read, when the rule needs more than the new words. */
  readonly note?: string;
  /** The named day the words name, and where its name starts in the typed text. */
  readonly holiday?: { readonly day: Holiday; readonly at: number };
  /** Where the words start and end in the typed text, when counted from now. */
  readonly counted?: readonly [number, number];
}

function wordForms(
  source: Rewritten,
  table: readonly (readonly [RegExp, string])[] = WORDS,
  corrections?: Correction[]
): Rewritten {
  let result = source;
  for (const [pattern, word] of table)
    result = rewrite(result, pattern, (match) => {
      const shown = word.replace(
        /\$(\d)/g,
        (_whole, index: string) => match[Number(index)] ?? ""
      );
      corrections?.push({ from: match[0], to: shown });
      return shown;
    });
  return result;
}

const WHOLE_WORDS = new Set(
  "to day night week end mid fort sun mon sat fri wed may mar march dec nov oct jan feb ember row on in at an the no now us be me so".split(
    " "
  )
);
const SPLIT_WORD_RE = regExp(
  `\\b(?:${[
    ...MONTH_NAMES.split("|"),
    ..."monday tuesday wednesday thursday friday saturday sunday yesterday today tomorrow tonight midnight fortnight weekend".split(
      " "
    )
  ]
    .flatMap((word) =>
      Array.from({ length: word.length - 3 }, (_cut, index) => [
        word.slice(0, index + 2),
        word.slice(index + 2)
      ])
    )
    .filter((pieces) => !pieces.every((piece) => WHOLE_WORDS.has(piece)))
    .map(([head, tail]) => `${head}\\s+${tail}`)
    .join("|")})\\b`,
  "i"
);

/** "yester day": two pieces that only make a word together are one date word. */
function joinSplitWords(
  source: Rewritten,
  corrections: Correction[]
): Rewritten {
  return rewrite(source, SPLIT_WORD_RE, (match) => {
    const joined = match[0].replace(/\s+/g, "");
    corrections.push({ from: match[0], to: joined });
    return joined;
  });
}

const SOUND_ALIKES: Readonly<Record<string, string>> = {
  for: "four",
  fore: "four",
  forth: "fourth",
  to: "two",
  too: "two",
  ate: "eight",
  won: "one"
};
const PLURAL_UNIT =
  "(?:seconds|minutes|mins|hours|hrs|days|weeks|wks|fortnights|months|years|yrs|quarters)";
const SOUND_MONTH = `(?:jan(?:uary)?|feb(?:ruary)?|march|apr(?:il)?|may|june|july|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
const SOUND_ALIKE_RE = regExp(
  [
    `(?<=\\b${SOUND_MONTH}\\.?,?\\s+(?:the\\s+)?)(?<day>[a-z]{3,9})(?![\\w'’-])`,
    `(?<=\\bthe\\s+)(?<ord>[a-z]{3,9})(?=\\s+(?:of\\s+)?${SOUND_MONTH}\\b)`,
    `(?<=\\b(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[\\s-])(?<unit>for|fore|to|too|won|ate)(?=\\s+${PLURAL_UNIT}\\b)`,
    `(?<=\\b(?:and|last|past|previous|next|the)\\s+)(?<ago>for|fore|to|too)(?=\\s+${PLURAL_UNIT}\\s+(?:ago|back|before|earlier)\\b)`,
    `(?<=\\b(?:last|past|previous|next|first|final)\\s+)(?<count>for|fore|to|too|won|ate)(?=\\s+${PLURAL_UNIT}\\b)`,
    `(?<=\\b(?:two|2)\\s+thousand\\s+and\\s+)(?<year>for|fore|to|too|won|ate)(?![\\w'’-])`,
    `(?<![\\w'’-])(?<head>to|too|won)(?=\\s+(?:second|minute|hour|day|week|fortnight|month|year|quarter)\\s+(?:ago|back)\\b|\\s+${PLURAL_UNIT}\\s+(?:ago|back)\\b)`,
    `(?<![\\w'’-])(?<meridiem>pee|ay)\\s+em(?![\\w'’-])`,
    `(?<=\\b(?:from|at|to|until|till|between|and|by|since|before|after|around)\\s+)(?<clock>for|fore|to|too|won|ate)(?=\\s*[ap]\\.?\\s?m\\b)`,
    `(?<=\\b(?:at|between|until|till|around)\\s+|\\bbetween\\s+\\S+\\s+and\\s+|\\b(?:five|ten|twenty|twenty[\\s-]five|quarter|half|\\d{1,2})\\s+(?:to|past)\\s+)(?<hour>for|fore|to|too|won|ate)(?=\\s*(?:$|[,.?!])|\\s+(?:and|to|until|till)\\s+(?:\\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight)\\b|\\s+o['’]?clock\\b|\\s+(?:twenty|thirty|forty|fifty|fifteen|oh)\\b|\\s+(?:this\\s+(?:morning|afternoon|evening)|in\\s+the\\s+(?:morning|afternoon|evening)|at\\s+night|tonight|last\\s+night|yesterday|today|tomorrow)\\b|\\s+(?:on\\s+)?(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\\b|\\s+on\\s+(?:the\\s+)?\\d|\\s+(?:last|this|next)\\s+(?:night|morning|afternoon|evening)\\b)`
  ].join("|"),
  "gi"
);

const MONTH_BEFORE_RE = regExp(
  `(?:^|\\b(?:on|since|until|till|by|from|before|after|of|through|thru|to|between|and|during|for|in)\\s+)${SOUND_MONTH}\\.?,?\\s+$`,
  "i"
);
const SPOKEN_AFTER_RE = regExp(
  `[\\s-]+(?:thousand|hundred|oh|zero|\\d|${[...UNIT_WORDS.slice(1), "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"].join("|")}|${PLURAL_UNIT}|(?:second|minute|hour|day|week|fortnight|month|year|quarter)s?)\\b`,
  "iy"
);

/** The end of a text from the start of its third word from the end, or all of it. */
function lastWords(text: string): string {
  let at = text.length;
  for (let word = 0; word < 3; word++) {
    while (at > 0 && /\s/.test(text[at - 1])) at--;
    while (at > 0 && !/\s/.test(text[at - 1])) at--;
    if (at === 0) return text;
  }
  return text.slice(at);
}

/** A number said aloud and typed as a word that sounds the same: "April ate". */
function soundAlikes(source: Rewritten, corrections: Correction[]): Rewritten {
  return rewrite(source, SOUND_ALIKE_RE, (match) => {
    const groups = match.groups ?? {};
    const raw = match[0];
    const word = raw.toLowerCase();
    let read: string | undefined;
    if (groups.meridiem) read = word.startsWith("p") ? "pm" : "am";
    else if (groups.day !== undefined || groups.ord !== undefined) {
      if (word in ORDINAL_WORDS) return undefined;
      const lead = lastWords(source.text.slice(0, match.index));
      const dated =
        groups.ord !== undefined ||
        /\bthe\s+$/i.test(lead) ||
        MONTH_BEFORE_RE.test(lead);
      const said = SOUND_ALIKES[word] ?? word;
      const cardinal = UNIT_WORDS.indexOf(said);
      const value =
        said === "fourth"
          ? 4
          : cardinal > 0
            ? cardinal
            : said === "twenty"
              ? 20
              : said === "thirty"
                ? 30
                : 0;
      const ordinal = Object.keys(ORDINAL_WORDS).find(
        (key) => ORDINAL_WORDS[key] === value
      );
      SPOKEN_AFTER_RE.lastIndex = match.index + raw.length;
      const spoken = SPOKEN_AFTER_RE.test(source.text);
      if (ordinal && dated && !spoken && !/^(?:to|too|for|fore)$/.test(word))
        read = ordinal;
      else if (word.length >= 4 && cardinal < 0) {
        const near = Object.keys(ORDINAL_WORDS).filter(
          (key) => key.length >= 4 && editDistance(word, key, 1) === 1
        );
        if (near.length === 1) read = near[0];
      }
    } else read = SOUND_ALIKES[word];
    if (!read) return undefined;
    corrections.push({ from: raw, to: read });
    return read;
  });
}

const LISTED_READINGS = [...TIME_WORDS].filter(
  ([word, decision]) => decision.kind === "read" && word !== decision.as
);
const LISTED_READING_RE = regExp(
  `(?<![\\w'’-])(?:${LISTED_READINGS.map(([word]) => word.replace(/[-]/g, "\\-")).join("|")})(?![\\w'’-])`,
  "gi"
);

/** Words of the list read as another word: "trimester" is a quarter. */
function listedReadings(
  source: Rewritten,
  corrections: Correction[]
): Rewritten {
  return rewrite(source, LISTED_READING_RE, (match) => {
    const decision = timeWordDecision(match[0]);
    if (decision?.kind !== "read") return undefined;
    corrections.push({ from: match[0], to: decision.as });
    return decision.as;
  });
}

export function correctDateWords(
  source: Rewritten,
  corrections: Correction[],
  namedDays: (source: Rewritten) => Rewritten = (same) => same
): Rewritten {
  source = listedReadings(source, corrections);
  source = rewrite(
    source,
    RESTATED_MONTH_RE,
    (match) => `${match[1]} ${match[2]}`
  );
  let respoken = soundAlikes(joinSplitWords(source, corrections), corrections);
  for (const pattern of [SAID_AGAIN, SAID_AGAIN_AGO])
    respoken = rewrite(respoken, pattern, (match) => {
      const groups = match.groups ?? {};
      corrections.push({ from: groups.old ?? "", to: groups.new ?? "" });
      return "";
    });
  return namedDays(wordForms(respoken, MISSPELLINGS, corrections));
}

const COUNTED_THING_RE =
  /^\s+(?:times?|calls?|sms|messages?|texts?|contacts?|people|persons?|records?|numbers?|devices?|sims?|handsets?|phones?|euros?|dollars?|pounds?|dirhams?|hours?|minutes?|seconds?|days?|weeks?|months?|years?|km|kilomet(?:er|re)s?|miles?|met(?:er|re)s?|bytes?|mb|gb|photos?|pictures?|files?|emails?|entries|rows?|items?|results?|attempts?|sessions?|logins?|pings?|locations?|places?|steps?|points?|percent|units?)\b/i;

/** A year said aloud is read whole: "two thousand and twenty-two" is 2022. */
function spokenYears(source: Rewritten): Rewritten {
  const context = regExp(
    `(?:\\b(?:${GLUE_MONTH})\\.?|\\d(?:st|nd|rd|th)?|\\b${ORDINAL_WORD}|\\b(?:of|in|since|during|for|from|until|till|to|through|throughout|across|over|year|and|between|before|after|by|following|preceding)),?\\s+$`,
    "i"
  );
  const closing = regExp(
    `\\b(?:${GLUE_MONTH})\\.?\\s+(?:the\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?|${ORDINAL_WORD})\\b|\\b(?:\\d{1,2}(?:st|nd|rd|th)?|${ORDINAL_WORD})\\s+(?:of\\s+)?(?:${GLUE_MONTH})\\b`,
    "i"
  );
  return rewrite(source, regExp(`\\b${SPOKEN_YEAR}\\b`, "i"), (match) => {
    const year = spokenYear(match[0]);
    const after = source.text.slice(match.index + match[0].length);
    const dated =
      context.test(source.text.slice(0, match.index)) ||
      (/^\s*(?:$|[.,;?!])/.test(after) && closing.test(source.text));
    if (year === undefined || (!dated && COUNTED_THING_RE.test(after)))
      return undefined;
    if (/^two\s+thousand$/i.test(match[0]) && /^\s+and\b/i.test(after))
      return undefined;
    if (
      /\bthousand\b/i.test(match[0]) &&
      DAY_WORD_BEFORE_RE.test(source.text.slice(0, match.index))
    )
      return `in ${year}`;
    const sure =
      /^two\s+thousand\s+\S|^(?:nineteen|twenty)[\s-](?:oh\b|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)/i.test(
        match[0]
      );
    return sure || dated ? String(year) : undefined;
  });
}

/** After "first" or "second" these words make a phrase of their own, not a day. */
const ORDINAL_IDIOM_RE = regExp(
  `^\\s+(?:thing|time|half|quarter|part|party|parties|hand|place|name|class|weeks?|weekend|days?|months?|years?|hours?|minutes?|${WD})\\b`,
  "i"
);

/** "March third", "the fifteenth of May", "on the twelfth": the day as digits. */
function spokenOrdinals(source: Rewritten): Rewritten {
  const monthBefore = regExp(`\\b(?:${GLUE_MONTH})\\.?\\s+(?:the\\s+)?$`, "i");
  const monthAfter = regExp(`^\\s+(?:of\\s+)?${GLUE_MONTH}\\b`, "i");
  const countsNext = regExp(`^\\s+(?!${FUNCTION_WORD}\\b)\\p{L}`, "iu");
  const follower =
    /^(?:\s+(?:of\b|(?:last|this|next)\s+month\b|(?:to|and|until|till|through|-)\s)|\s*$|\s*[.,;?!])/i;
  const dated = rewrite(
    source,
    regExp(`\\b${ORDINAL_WORD}\\b`, "i"),
    (match) => {
      const before = source.text.slice(0, match.index);
      const after = source.text.slice(match.index + match[0].length);
      const day = ordinalNumber(match[0]);
      if (!day) return undefined;
      if (monthAfter.test(after)) return `${day}${suffixOf(day)}`;
      if (monthBefore.test(before)) {
        if (/\bthe\s+$/i.test(before)) return `${day}${suffixOf(day)}`;
        const modal =
          /\b(?:may|march|mar)\.?\s+$/i.test(before) &&
          !/\b(?:on|in|of|since|until|till|from|by|before|after|last|this|next|during)\s+\S+\s+$/i.test(
            before
          );
        return ORDINAL_IDIOM_RE.test(after) || (modal && countsNext.test(after))
          ? undefined
          : `${day}${suffixOf(day)}`;
      }
      return follower.test(after) &&
        /\b(?:the|on|of|from|since|until|till|to|and)\s+$/i.test(before)
        ? `${day}${suffixOf(day)}`
        : undefined;
    }
  );
  const alone = rewrite(
    dated,
    regExp(
      `(?<=\\bon\\s+the\\s+)${ORDINAL_WORD}\\b(?=\\s*(?:$|[,;?!()]|\\.(?:\\s|$)|\\d|(?!of\\b)${FUNCTION_WORD}\\b))`,
      "i"
    ),
    (match) => {
      const day = ordinalNumber(match[0]);
      return day ? `${day}${suffixOf(day)}` : undefined;
    }
  );
  const sizeable = rewrite(
    alone,
    regExp(
      `(?<=\\bon\\s+the\\s+)${ORDINAL_WORD}\\b(?!\\s+(?:of\\b|${ORDINAL_THING}))`,
      "i"
    ),
    (match) => {
      const day = ordinalNumber(match[0]);
      return day >= 4 ? `${day}${suffixOf(day)}` : undefined;
    }
  );
  return rewrite(
    sizeable,
    /\b(?<=\bthe\s+)(\d{1,2})d\b/i,
    (match) => `${match[1]}${suffixOf(Number(match[1]))}`
  );
}

const TENS_OF_CENTURY = [
  "twenties",
  "thirties",
  "forties",
  "fifties",
  "sixties",
  "seventies",
  "eighties",
  "nineties"
];

/** "begin on 1 March and run to Friday" is "from 1 March to Friday". */
const OPENED_RANGE_RE = regExp(
  `(?<!\\b(?:the|a|an|its|their|his|her|our|my|your)\\s+)\\b(?:start(?:s|ed|ing)?|begin(?:s|ning)?|began|commenc(?:e|es|ed|ing))(?!\\s+of\\b)(?:\\s+(?:on|at|from|in))?\\s+([^,;.?!]{1,80}?)(,?\\s+and\\s+(?:then\\s+)?(?:${GOING_ON}(?:\\s+(?:right|straight|on|onwards?|all\\s+the\\s+way))*(?=\\s+(?:right\\s+)?(?:up\\s+)?(?:to|until|till|through|thru)\\b)|(?:end(?:s|ed|ing)?|stop(?:s|ped|ping)?|finish(?:es|ed|ing)?|clos(?:e|es|ed|ing))(?!\\s+of\\b)(?:\\s+(?:at|on|with|in))?(?=\\s)))`,
  "gi"
);
const DATE_TOKEN_RE = regExp(
  `\\d|\\b(?:${MONTH}|${WD}|today|yesterday|tomorrow|tonight|now|noon|midnight|last|this|next|previous)\\b`,
  "i"
);

function openedRanges(source: Rewritten): Rewritten {
  const spans: Span[] = [];
  for (const match of source.text.matchAll(OPENED_RANGE_RE)) {
    const [whole, middle, closer] = match;
    if (!DATE_TOKEN_RE.test(middle)) continue;
    const middleAt = match.index + whole.length - closer.length - middle.length;
    const closerAt = middleAt + middle.length;
    spans.push(
      { from: match.index, to: middleAt, text: "from " },
      {
        from: closerAt,
        to: closerAt + closer.length,
        text: /\b(?:end|stop|finish|clos)/i.test(closer) ? " to" : ""
      }
    );
  }
  return replaceSpans(source, spans);
}

export function normaliseDateWords(source: Rewritten): Rewritten {
  let result = rewrite(
    openedRanges(source),
    /(?<=\b(?:UTC|GMT)\s*)\u2212(?=\s*\d)/i,
    () => "-"
  );
  result = rewrite(
    result,
    /(?<!\b(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|and|plus|single|whole|full)\s+)\b(?:the\s+)?day\s+(before|after)\s+today\b/i,
    (match) => (/^before$/i.test(match[1]) ? "yesterday" : "tomorrow")
  );
  result = rewrite(
    result,
    /\b(\d{1,3})\s*[x×*]\s*(\d{1,3})\s*(hours?|hrs?|h|days?|weeks?|minutes?|mins?)\b/i,
    (match) => `${Number(match[1]) * Number(match[2])} ${match[3]}`
  );
  result = rewrite(
    result,
    /\bthe\s+(twenties|thirties|forties|fifties|sixties|seventies|eighties|nineties)\s+of\s+the\s+(nineteenth|twentieth|twenty[\s-]first)\s+century\b/i,
    (match) => {
      const decade = TENS_OF_CENTURY.indexOf(match[1].toLowerCase()) + 2;
      const century = /^nineteenth$/i.test(match[2])
        ? 1800
        : /^twentieth$/i.test(match[2])
          ? 1900
          : 2000;
      return `the ${century + decade * 10}s`;
    }
  );
  for (const [pattern, word] of MISHEARD)
    result = rewrite(result, pattern, () => word);
  result = rewrite(result, SPOKEN_DAY_RE, (match) => {
    const day = numberOf(match.groups?.day ?? "");
    return day >= 1 && day <= 31 ? String(day) : undefined;
  });
  result = rewrite(result, NTH_OF_NTH_RE, (match) => {
    const month = ordinalOf(match.groups?.month ?? "");
    return month >= 1 && month <= 12
      ? `the ${match.groups?.day} of ${MONTH_NAMES.split("|")[month - 1]}`
      : undefined;
  });
  result = rewrite(
    result,
    MEANING_DAY_RE,
    (match) =>
      `${match.groups?.month} the ${match.groups?.day} ${match.groups?.year}`
  );
  result = rewrite(result, THAT_YEAR_RE, (match) => match.groups?.year);
  result = rewrite(result, WEEK_NUMBER_RE, (match) => {
    const week = numberOf(match.groups?.count ?? "");
    return week >= 1 && week <= 53 ? String(week) : undefined;
  });
  result = rewrite(result, DAY_OF_MONTH_RE, (match) => {
    const day = Number(match.groups?.day);
    return day >= 1 && day <= 31 ? `the ${day}${suffixOf(day)} of ` : undefined;
  });
  result = rewrite(result, NTH_BACK_RE, (match) => {
    const count = ordinalOf(match.groups?.nth ?? "");
    const day = WEEKDAY_NAMES.find((name) =>
      name.startsWith((match.groups?.day ?? "").toLowerCase().slice(0, 3))
    );
    if (!day) return undefined;
    return count === 1 ? `last ${day}` : `${count} ${day}s ago`;
  });
  result = rewrite(result, SLASHED_WORDS_RE, (match) => {
    const [day, month, year] = ["day", "month", "year"].map((part) =>
      numberOf(match.groups?.[part] ?? "")
    );
    return [day, month, year].every(Number.isFinite)
      ? `${day}/${month}/${year}`
      : undefined;
  });
  result = rewrite(result, NIGHTS_AGO_AT_RE, (match) => {
    const { count = "", clock = "" } = match.groups ?? {};
    const hour = numberOf(clock.split(/\s+/).pop()?.split(/[:.]/)[0] ?? "");
    return hour >= 6 && hour <= 11
      ? `${count} days ago at ${clock} pm`
      : undefined;
  });
  result = rewrite(result, LUNCH_RANGE_RE, (match) => {
    const {
      from = "",
      fromMinutes = "",
      join = "",
      to = "",
      toMinutes = ""
    } = match.groups ?? {};
    const half = (hour: number): string | undefined =>
      hour === 11
        ? "am"
        : hour === 12 || (hour >= 1 && hour <= 3)
          ? "pm"
          : undefined;
    const start = half(Number(from));
    const end = half(Number(to));
    return start && end
      ? `${from}${fromMinutes}${start} ${join} ${to}${toMinutes}${end}`
      : undefined;
  });
  result = rewrite(result, ENDS_REVERSED_RE, (match) => {
    const { end = "", start = "" } = match.groups ?? {};
    const year = /\b(?:19|20)\d{2}\b/.exec(end)?.[0];
    const begin = year
      ? start.replace(/\bthat\s+(?:same\s+)?year\b/i, year)
      : start;
    return `from ${begin} to ${end}`;
  });
  result = rewrite(result, FIRST_DAYS_END_RE, (match) => {
    const day = numberOf(match.groups?.count ?? "");
    return day >= 1 && day <= 31
      ? `${match.groups?.lead} the ${day}${suffixOf(day)} of `
      : undefined;
  });
  result = rewrite(
    result,
    DAY_ONE_OF_RE,
    (match) => `the ${match.groups?.count} days starting ${match.groups?.day}`
  );
  result = rewrite(result, FIRST_WEEKS_FROM_RE, (match) => {
    const {
      count = "",
      month = "",
      year = "",
      again,
      after
    } = match.groups ?? {};
    const same = (other: string | undefined) =>
      other === undefined ||
      other.slice(0, 3).toLowerCase() === month.slice(0, 3).toLowerCase();
    return same(again) && same(after)
      ? `the first ${numberOf(count) * 7} days of ${month}${year}`
      : undefined;
  });
  result = rewrite(result, WEEK_DAYS_SAID_RE, (match) => {
    const indexOf = (word: string) =>
      WEEKDAY_NAMES.findIndex((name) =>
        name.startsWith(word.toLowerCase().slice(0, 3))
      );
    const first = indexOf(match.groups?.from ?? "");
    const last = indexOf(match.groups?.to ?? "");
    return first === weekStartIndex() && last === (first + 6) % 7
      ? ""
      : undefined;
  });
  result = rewrite(result, WEEK_START_SAID_RE, (match) =>
    WEEKDAY_NAMES.findIndex((name) =>
      name.startsWith((match.groups?.day ?? "").toLowerCase().slice(0, 3))
    ) === weekStartIndex()
      ? ""
      : undefined
  );
  result = rewrite(result, BETWEEN_AGO_RE, (match) => {
    const { one = "", two = "", unit = "", ago = "" } = match.groups ?? {};
    const [far, near] =
      numberOf(one) >= numberOf(two) ? [one, two] : [two, one];
    return `between ${far} ${unit} ${ago} and ${near} ${unit} ${ago}`;
  });
  result = rewrite(result, NIGHT_INTO_RE, (match) => {
    const day = match.groups?.day ?? match.groups?.day2 ?? "";
    const from = match.groups?.from ?? match.groups?.from2 ?? "";
    const to = match.groups?.to ?? match.groups?.to2 ?? "";
    const [start, end] = [from, to].map(minuteOfDay);
    if (start === undefined || end === undefined) return undefined;
    const relative = /^(?:today|tomorrow|yesterday)$/i
      .exec(day)?.[0]
      .toLowerCase();
    const on = relative ?? `on ${day}`;
    if (!(match.groups?.into ?? match.groups?.into2))
      return end <= start ? `from ${from} to ${to} ${on}` : undefined;
    if (end > start) return `from ${from} to ${to} ${on}`;
    const before = relative
      ? ({ today: "yesterday", tomorrow: "today" }[relative] ??
        "the day before yesterday")
      : `the day before ${day}`;
    return `from ${from} ${before} to ${to} ${on}`;
  });
  result = rewrite(result, SHORT_DAY_BEFORE_CLOCK_RE, (match) =>
    WEEKDAY_NAMES.find((day) => day.startsWith(match[1].toLowerCase()))
  );
  result = wordForms(result);
  result = rewrite(result, RESTATED_RE, (match) => {
    const [, first, join, last, said, saidFirst, end, saidLast] = match;
    const parts = `${said.slice(saidFirst.length)}${end.slice(saidLast.length)}`;
    return /[a-z]/i.test(parts) &&
      saidHour(first) === saidHour(saidFirst) &&
      saidHour(last) === saidHour(saidLast)
      ? `${said}${join}${end}`
      : undefined;
  });
  result = rewrite(
    result,
    /\b(?:(an?)\s+)?(?:(half|quarter)[\s-]hour|hour[\s-]and[\s-]a[\s-]half)\b(?![\w-])(\s+(?:window|slice|span|period|block|stretch|chunk|interval|slot)\b)?/i,
    (match) => {
      if (!match[3] && !/(?:half|quarter)-hour|hour-and-a-half/i.test(match[0]))
        return undefined;
      const minutes = !match[2] ? 90 : /^half$/i.test(match[2]) ? 30 : 15;
      return match[3]
        ? `${match[1] ? "a " : ""}${minutes}-minute${match[3]}`
        : `${minutes} minutes`;
    }
  );
  result = rewrite(
    result,
    /\s+[-–—]+\s+(?=(?:how|what|which|who|whom|where|when|did|does|do|was|were|is|are|any|give|show|list|pull|get|find|tell|can|could|has|have|had)\b)/i,
    () => ": "
  );
  result = rewrite(
    result,
    /\b(\d{1,4})\s*(mos?|hr?s?|mins?|secs?)\b(?![\w/:-])/i,
    (match) => {
      const unit = match[2].toLowerCase();
      const after = result.text.slice(match.index + match[0].length);
      if (unit === "h" && Number(match[1]) <= 23) return undefined;
      if (
        /^(?:h|mos?)$/.test(unit) &&
        !/^(?:\s+ago\b|\s*$|[.,;?!])/i.test(after)
      )
        return undefined;
      const word = unit.startsWith("mo")
        ? "months"
        : unit.startsWith("h")
          ? "hours"
          : unit.startsWith("m")
            ? "minutes"
            : "seconds";
      return `${match[1]} ${word}`;
    }
  );
  result = rewrite(
    result,
    regExp(`\\b(${RELATIVE})\\s*(\\d{1,4})\\s*(h|hrs?|mins?)\\b`, "i"),
    (match) =>
      `${match[1]} ${match[2]} ${/^h/i.test(match[3]) ? "hours" : "minutes"}`
  );
  result = rewrite(result, YEAR_GLUED_RE, (match) => {
    const { year, month, day, first, then, named, date, full } =
      match.groups ?? {};
    const { lead, inner, tail } = match.groups ?? {};
    if (named) return `${date} ${named} ${full}`;
    if (lead) return `${lead} ${inner} ${tail}`;
    return year
      ? `${day ? `${day} ` : ""}${month} ${year}`
      : `${first} ${then}`;
  });
  for (const gap of [
    `(?<=\\b${RELATIVE})(?=${PERIOD}\\b|\\d)`,
    `(?<=\\d)(?=${UNIT}\\b)`,
    `(?<=\\b\\d{1,2})(?=${GLUE_MONTH}(?:\\d{4}|\\d{2})?\\b)`,
    `(?<=\\b\\d{1,2}\\s?${GLUE_MONTH})(?=(?:\\d{4}|\\d{2})\\b)`,
    `(?<=\\b${GLUE_MONTH})(?=(?:\\d|\\d{4})\\b)`,
    "(?<=\\b(?:yesterday|today|tomorrow))(?=\\d)",
    "(?<=\\d)(?=(?:yesterday|today|tomorrow|tonight)\\b)",
    `(?=\\d{1,4}\\s*(?:${UNIT}\\b|ago\\b))(?<=\\b[a-z]{3,})`,
    `(?<=\\d)(?=${UNIT}ago\\b)`,
    `(?<=\\b\\d{0,4}\\s?${UNIT})(?=ago\\b)`
  ])
    result = rewrite(result, regExp(gap, "i"), () => " ");
  result = wordForms(result);
  result = spokenOrdinals(wordForms(spokenYears(result), YEAR_FORMS));
  if (conventions().weekStart !== "sunday")
    result = rewrite(
      result,
      WEEKEND_OF_WEEK_RE,
      (match) => `from Saturday of ${match[1]} to Sunday of ${match[1]}`
    );
  result = rewrite(result, /\b(\d{1,3})\.(\d)\s+(hours?|days?)\b/i, (match) => {
    const whole = Number(match[1]);
    const tenth = Number(match[2]);
    const hours = /^h/i.test(match[3]);
    const tenths = hours ? whole * 600 + tenth * 60 : whole * 240 + tenth * 24;
    if (tenths % 10) return undefined;
    return `${tenths / 10} ${hours ? "minutes" : "hours"}`;
  });
  result = rewrite(
    result,
    regExp(
      `(?<=\\b(?:${WEEKDAY_WORD}|today|yesterday|tomorrow|night)\\s+)([01]\\d|2[0-3])([0-5]\\d)\\b(?!\\s*(?:hrs?|hours)\\b)(?!\\s*(?:[-–]|to|until|till|through)\\s*\\d)|\\b([01]\\d|2[0-3])([0-5]\\d)(?=\\s+(?:thru|through|to|until|till|-|–)\\s+${WEEKDAY_WORD})`,
      "i"
    ),
    (match) =>
      match[3] &&
      regExp(
        `(?:\\b(?:${GLUE_MONTH})\\.?|\\b\\d{1,2}(?:st|nd|rd|th)?|\\b(?:in|of|since|during|year)),?\\s+$`,
        "i"
      ).test(result.text.slice(0, match.index))
        ? undefined
        : sureClock(match[1] ?? match[3], match[2] ?? match[4])
  );
  result = rewrite(
    result,
    regExp(
      `(?<=\\b(?:${WEEKDAY_WORD}|today|yesterday|tomorrow|tonight)\\s+)(1[0-2]|0?[1-9])-(1[0-2]|0?[1-9])(?![\\w/:-]|\\.\\w)(?!\\s*(?:[ap]\\.?m|h|hours?|hrs?|mins?|minutes?|calls?|texts?|messages?|times?|people|of|${GLUE_MONTH})\\b)|(?<![\\w/.:,-])(1[0-2]|0?[1-9])-(1[0-2]|0?[1-9])(?=\\s+(?:on\\s+)?(?:${WEEKDAY_WORD}|today|yesterday|tomorrow|tonight|last\\s+night)\\b)`,
      "i"
    ),
    (match) => `from ${match[1] ?? match[3]} to ${match[2] ?? match[4]}`
  );
  result = rewrite(
    result,
    regExp(
      `(?<=\\bon\\s+(?:the\\s+)?)(\\d{1,2})-(\\d{1,2})(?![\\d/:-]|\\.\\d)(?!\\s*(?:st|nd|rd|th|[ap]\\.?m|h|hours?|hrs?|mins?|minutes?|o['’]?clock|of|${GLUE_MONTH})\\b)`,
      "i"
    ),
    (match) => {
      const [first, second] = [Number(match[1]), Number(match[2])];
      return first >= 1 &&
        second >= 1 &&
        first <= 31 &&
        second <= 31 &&
        (first <= 12 || second <= 12)
        ? `${match[1]}/${match[2]}`
        : undefined;
    }
  );
  result = rewrite(
    result,
    regExp(
      `(?<=\\b(?:at|from|to|until|till|by|since|before|after|between|and|around|about|${WEEKDAY_WORD}|today|yesterday|tomorrow|tonight|night)\\s+)([01]\\d|2[0-3])([0-5]\\d)(?:\\s*(?:hours|hrs?|h)\\b|(?<=\\bat\\s+\\d{4})(?=\\s+(?:on\\s+)?(?:${WEEKDAY_WORD}|today|yesterday|tomorrow|tonight|(?:last|this|next)\\s+(?:${WEEKDAY_WORD}|night))\\b))`,
      "i"
    ),
    (match) => sureClock(match[1], match[2])
  );
  result = rewrite(
    result,
    regExp(
      `(?<![\\w:.])(?<!\\b(?:for|lasting|lasted|lasts|duration|length|total|of|over|under|than|took|takes|taking|spent|logged|worked|nearly|almost|some|an?|the|that|this)\\s+)([01]\\d|2[0-3])([0-5]\\d)\\s*(?:hours|hrs?|h)\\b(?=\\s+(?:on\\s+)?(?:${WEEKDAY_WORD}|today|yesterday|tomorrow|tonight|(?:last|this|next)\\s+(?:${WEEKDAY_WORD}|night)|(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?(?:\\s+of)?\\s+${GLUE_MONTH}|${GLUE_MONTH}\\s+\\d{1,2})\\b)`,
      "i"
    ),
    (match) => sureClock(match[1], match[2])
  );
  result = rewrite(
    result,
    /\b([01]?\d|2[0-3])h([0-5]\d)?\b(?!\s*(?:19|20)\d{2}\b)/i,
    (match) => {
      const before = result.text.slice(
        Math.max(0, match.index - 12),
        match.index
      );
      if (/\b(?:last|past|previous)\s+$/i.test(before)) return undefined;
      return sureClock(match[1], match[2] ?? "00");
    }
  );
  result = rewrite(
    result,
    /\b([01]\d|2[0-3])([0-5]\d)(\s*(?:-|–|to|until|till|through|and)\s*)([01]\d|2[0-3])([0-5]\d)\b(?!\s*hrs?\b)/i,
    (match) =>
      /^(?:19|20)\d\d$/.test(match[1] + match[2]) &&
      /^(?:19|20)\d\d$/.test(match[4] + match[5])
        ? undefined
        : `${sureClock(match[1], match[2])}${match[3]}${sureClock(match[4], match[5])}`
  );
  result = rewrite(result, HUNDRED_HOURS, (match) => {
    const hour = minuteOf((match[1] ?? match[2]).toLowerCase());
    return hour >= 0 && hour <= 23 ? sureClock(String(hour), "00") : undefined;
  });
  result = rewrite(result, SPOKEN_24H, (match) => {
    const groups = match.groups ?? {};
    const said = (groups.h ?? groups.h0 ?? "").toLowerCase();
    const hour = minuteOf(said.replace(/^zero/, "oh"));
    const minute = minuteOf((groups.m ?? "").toLowerCase());
    return hour >= 0 && hour <= 23 && minute >= 0 && minute < 60
      ? sureClock(String(hour), String(minute).padStart(2, "0"))
      : undefined;
  });
  result = rewrite(result, SPOKEN_RANGE_START, (match) =>
    /^(?:five|ten)$/i.test(match[0]) && /^to$/i.test(match.groups?.join ?? "")
      ? undefined
      : String(hourOf(match[0].toLowerCase()))
  );
  result = rewrite(result, CLOCK_WORDS, (match) => {
    const groups = match.groups ?? {};
    const hourRaw = (
      groups.h1 ??
      groups.h2 ??
      groups.h3 ??
      groups.h4 ??
      groups.h5 ??
      ""
    ).toLowerCase();
    const named = /^(?:noon|midnight)$/.test(hourRaw);
    const hour = named
      ? 12
      : /\d/.test(hourRaw)
        ? Number(hourRaw)
        : hourOf(hourRaw);
    if (!(hour >= 1 && hour <= 12)) return undefined;
    const relative = groups.rel?.toLowerCase();
    const minute = relative
      ? relative.startsWith("half")
        ? 30
        : relative.startsWith("quarter")
          ? 15
          : minuteOf((groups.min ?? groups.min2 ?? "").toLowerCase())
      : (groups.min4 ?? groups.min5)
        ? minuteOf((groups.min4 ?? groups.min5 ?? "").toLowerCase())
        : 0;
    if (!(minute >= 0 && minute < 60)) return undefined;
    if (
      groups.min !== undefined &&
      relative !== undefined &&
      /\bto$/.test(relative) &&
      !/\bminutes?\b/.test(relative) &&
      FROM_DAY_AT_RE.test(result.text.slice(0, match.index)) &&
      !RANGE_END_RE.test(result.text.slice(match.index + match[0].length))
    )
      return undefined;
    const back = relative !== undefined && /\b(?:to|before)$/.test(relative);
    const shownHour = back ? ((hour + 10) % 12) + 1 : hour;
    const shownMinute = back ? 60 - minute : minute;
    const meridiem = named
      ? (hourRaw === "noon") === back
        ? "am"
        : "pm"
      : (groups.mer ?? groups.mer3 ?? groups.mer4 ?? groups.mer5 ?? "").replace(
          /[\s.]/g,
          ""
        );
    const pad = String(shownMinute).padStart(2, "0");
    const lead = CLOCK_PREPOSITION.test(result.text.slice(0, match.index))
      ? ""
      : "at ";
    const clock = meridiem
      ? `${lead}${shownHour}:${pad}${meridiem}`
      : groups.h2
        ? `${lead}${shownHour}`
        : `${lead}${shownHour}.${pad}`;
    const edge = groups.edge;
    if (!edge) return clock;
    const end = /\bend\s+of$/i.test(edge);
    if (hourRaw === "midnight" && (end || !back))
      return end && !back ? `${clock} the day after` : clock;
    return /\bbeginning\b/i.test(edge) ? `${clock}${edge}` : undefined;
  });
  result = dayParts(result);
  result = rewrite(
    result,
    /\bthe\s+(?:single\s+|one\s+)?minute\s+(?=from\s+(\d{1,2}):(\d{2})\s+(?:to|until|till|-)\s+(\d{1,2}):(\d{2})(?![\d:]|\s*[ap]\.?m))/i,
    (match) =>
      Number(match[3]) * 60 + Number(match[4]) ===
      Number(match[1]) * 60 + Number(match[2]) + 1
        ? ""
        : undefined
  );
  return rewrite(
    result,
    regExp(
      `(?<=\\bat\\s+)${HOUR_WORD}\\b(?!\\s+(?:minutes?|mins?|hours?|days?|weeks?|of|people|calls?|times?|thirty|fifteen|forty|past|to)\\b)`,
      "i"
    ),
    (match) => String(hourOf(match[0].toLowerCase()))
  );
}

const MINUTE_WORDS: Readonly<Record<string, number>> = {
  five: 5,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  "twenty-five": 25,
  "twenty five": 25,
  thirty: 30,
  "forty-five": 45,
  "forty five": 45,
  fifty: 50
};
const SMALL_NUMBERS = [
  "oh",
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
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen"
];
const TENS = ["twenty", "thirty", "forty", "fifty"];
const minuteOf = (raw: string): number => {
  if (/^\d+$/.test(raw)) return Number(raw);
  if (MINUTE_WORDS[raw] !== undefined) return MINUTE_WORDS[raw];
  const [first, second] = raw.split(/[\s-]+/);
  if (first === "oh") return SMALL_NUMBERS.indexOf(second ?? "") || Number.NaN;
  const ten = TENS.indexOf(first);
  if (ten < 0)
    return second ? Number.NaN : SMALL_NUMBERS.indexOf(first) || Number.NaN;
  const unit = second ? SMALL_NUMBERS.indexOf(second) : 0;
  return unit >= 0 && unit < 10 ? (ten + 2) * 10 + unit : Number.NaN;
};
const hourOf = (raw: string): number => {
  const index = HOUR_WORDS.indexOf(raw);
  return index < 0 ? Number.NaN : index || 12;
};
const HOUR_WORD = `(?:${HOUR_WORDS.join("|")})`;
const SAID_HOUR = `(\\d{1,2}(?::\\d{2})?|${HOUR_WORD})`;
const SAID_PART =
  "\\s*(?:[ap]\\.?\\s?m\\.?|o['’]clock|(?:in\\s+the|this|that)\\s+(?:morning|afternoon|evening)|at\\s+night|tonight)";
const SAID_JOIN = "\\s*(?:to|until|till|-|–)\\s*";
/** "eight to four, eight in the morning to four in the afternoon" says one range. */
const RESTATED_RE = regExp(
  `\\b${SAID_HOUR}(${SAID_JOIN})${SAID_HOUR},\\s*(?:(?:i\\.?e\\.?|that\\s+is|meaning|or|so)\\s*,?\\s*)?(${SAID_HOUR}(?:${SAID_PART})*)${SAID_JOIN}(${SAID_HOUR}(?:${SAID_PART})*)(?![\\w:])`,
  "i"
);
const saidHour = (raw: string): string => {
  const [hour, minute = "00"] = raw.split(":");
  return `${/\d/.test(hour) ? Number(hour) : hourOf(hour.toLowerCase())}:${minute}`;
};
const HOUR = `(?:1[0-2]|0?[1-9]|${HOUR_WORD})`;
const MINUTE_WORD =
  "(?:\\d{1,2}(?=\\s+minutes?\\b|\\s+(?:past|after|to|before)\\s+(?:noon|midnight)\\b)|(?:(?:twenty|thirty|forty|fifty)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?|one|two|three|four|six|seven|eight|nine|eleven|twelve|thirteen|fourteen|sixteen|seventeen|eighteen|nineteen)(?=\\s+minutes?\\b)|twenty[\\s-]five|forty[\\s-]five|five|ten|fifteen|twenty|thirty|fifty)";
const HOUR_NAME =
  "(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty(?:[\\s-](?:one|two|three))?)";
const HUNDRED_HOURS = regExp(
  `(?<=\\b(?:at|from|to|until|till|by|since|before|after|between|and)\\s+)(?:(?:zero|oh)\\s+)?${HOUR_NAME}\\s+hundred(?:\\s+hours)?\\b(?!\\s+(?:and|people|calls?|messages?|texts?|times?|records?)\\b)|(?<!\\btwenty[\\s-]+)\\b(?:(?:zero|oh)\\s+)?${HOUR_NAME}\\s+hundred\\s+hours\\b`,
  "i"
);
const OH_HOUR =
  "(?:zero|oh)\\s+(?:one|two|three|four|five|six|seven|eight|nine)";
const SPOKEN_MINUTE =
  "(?:(?:twenty|thirty|forty|fifty)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine)(?![\\w-]))?|oh\\s+(?:one|two|three|four|five|six|seven|eight|nine)|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|ten|five)";
/** "At twenty two forty", "oh three forty five": the 24-hour clock said in words. */
const SPOKEN_24H = regExp(
  `(?:(?<=\\bat\\s+)(?<h>${OH_HOUR}|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty(?:[\\s-](?:one|two|three))?)|\\b(?<h0>${OH_HOUR}))\\s+(?<m>${SPOKEN_MINUTE})(?![\\w-])(?!\\s*(?:minutes?|mins?|seconds?|secs?|hours?|days?|weeks?|months?|years?|people|calls?|messages?|texts?|times?|records?|percent|hundred)\\b)(?!\\s+(?:past|after|to|before)\\s+(?:${HOUR_WORD}|\\d|noon|midnight)\\b)`,
  "i"
);
/** The first hour of a range said in words that ends at an o'clock hour. */
const SPOKEN_RANGE_START = regExp(
  `(?<=\\b(?:from|between)\\s+)${HOUR_WORD}(?=\\s*(?<join>to|and|until|till|-|–)\\s*(?:${HOUR_WORD}|\\d{1,2})\\s+o['’]?clock\\b)`,
  "i"
);
const CLOCK_WORDS = regExp(
  [
    `\\b(?:a\\s+)?(?<rel>half\\s+past|quarter\\s+(?:past|after|to|before)|(?<min>${MINUTE_WORD})\\s+(?:minutes?\\s+)?(?:past|to)|(?<min2>five|ten|twenty|twenty[\\s-]five)\\s+(?:after|before)(?=\\s+(?:${HOUR_WORD}|noon|midnight)\\b))\\s+(?<h1>${HOUR}|noon|midnight)(?<mer>\\s*[ap]\\.?m\\.?)?(?![\\w:.])(?<edge>\\s+at\\s+the\\s+(?:start|beginning|end)\\s+of(?=\\s))?(?!\\s+at\\s+the\\s+(?:start|end)\\s+of)`,
    `\\b(?<h2>${HOUR})\\s+o['’]?clock\\b`,
    `\\b(?<h3>${HOUR_WORD})\\s*(?<mer3>[ap]\\.?m\\.?)(?![\\w])`,
    `(?<=\\b(?:at|from|to|until|till|between|since|before|after|and|by|stamped|following|ending|starting)\\s+)(?<h4>${HOUR_WORD})\\s+(?<min4>(?:twenty|thirty|forty|fifty)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine)(?![\\w-]))?|oh\\s+(?:one|two|three|four|five|six|seven|eight|nine)|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|ten|five)(?<mer4>\\s*[ap]\\.?m\\.?(?![\\w]))?(?!\\s*(?:minutes?|mins?|seconds?|secs?|hours?|days?)\\b)`,
    `\\b(?<h5>${HOUR_WORD})\\s+(?<min5>(?:twenty|thirty|forty|fifty)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine)(?![\\w-]))?|oh\\s+(?:one|two|three|four|five|six|seven|eight|nine)|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|ten|five)(?:(?<mer5>\\s*[ap]\\.?m\\.?(?![\\w]))|(?=\\s+(?:last\\s+night|tonight|this\\s+(?:morning|afternoon|evening)|yesterday|today|tomorrow|in\\s+the\\s+(?:morning|afternoon|evening)|at\\s+night)\\b))`
  ].join("|"),
  "i"
);
const SPOKEN_CLOCK = `(?:(?:(?:zero|oh)\\s+)?${HOUR_NAME}\\s+hundred(?:\\s+hours)?|(?:${HOUR}|\\d{1,2}(?:[:.]\\d{2})?)(?:\\s+(?:oh\\s+)?(?:twenty|thirty|forty|fifty|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|ten|five)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?)?(?:\\s*[ap]\\.?m\\.?)?)`;
const SAID_AGAIN = regExp(
  `(?<=\\b(?:at|from|to|until|till|by)\\s+)(?<old>${SPOKEN_CLOCK}),?\\s+(?:no\\s+wait|wait|sorry|no|i\\s+mean|i\\s+meant|rather|actually|make\\s+that|scratch\\s+that|correction),?\\s+(?=(?<new>${SPOKEN_CLOCK})(?![\\w]))`,
  "i"
);
/** "Last April, the one last year" names April of last year. */
const RESTATED_MONTH_RE = regExp(
  `\\b(?:last|this|next)\\s+(${MONTH_NAMES}),?\\s+(?:the\\s+one|that\\s+is|i\\.e\\.?|meaning(?:\\s+the\\s+one)?)\\s+(?:in\\s+)?((?:last|this|next)\\s+year|(?:19|20)\\d{2})\\b`,
  "i"
);
const CORRECTION_WORD =
  "(?:no\\s+sorry|no\\s+wait|wait|sorry|no|i\\s+mean|i\\s+meant|rather|actually|make\\s+that|scratch\\s+that|correction)";
const AGO_SAID =
  "[\\w-]+\\s+(?:minutes?|hours?|days?|weeks?|months?|years?)\\s+ago";
const SAID_AGAIN_AGO = regExp(
  `\\b(?<old>${AGO_SAID}),?\\s+${CORRECTION_WORD},?\\s+(?=(?<new>${AGO_SAID})\\b)`,
  "i"
);
const CLOCK_PREPOSITION =
  /\b(?:at|from|to|until|till|between|since|before|after|and|by|around|following|ending|starting)\s+$|[-–]\s*$/i;

const WEEKDAY_WORD =
  "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)";
/** "From Tuesday morning at 7 to midnight": the number starts the range. */
const FROM_DAY_AT_RE = regExp(
  `\\bfrom\\s+(?:(?:yesterday|today|tomorrow|tonight|this|last|next|the|on|of|${WEEKDAY_WORD}|${MONTH_WORDS}|morning|afternoon|evening|night|\\d{1,2}(?:st|nd|rd|th)?)[\\s,]+){1,4}at\\s+$`,
  "i"
);
const RANGE_END_RE =
  /^\s*(?:(?:until|till|to|through|thru|up\s+to)\s+|[-–]\s*)(?:\d|(?:noon|midnight|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b)/i;
/** After these, four digits are a 24-hour time, so a spoken year needs "in". */
const DAY_WORD_BEFORE_RE = regExp(
  `\\b(?:${WEEKDAY_WORD}|today|yesterday|tomorrow|tonight|night)\\s+$`,
  "i"
);
const PART_RE = regExp(
  `\\b(?:(?:in|during|on)\\s+the\\s+|at\\s+(?=night\\b))?(?:(?<lead>this|last|yesterday|tomorrow|today|that\\s+same|that|the\\s+following|the\\s+next|(?:(?:last|this|next)\\s+)?${WEEKDAY_WORD})\\s+)?(?<part>morning|afternoon|evening|night)(?<tail>,?\\s+(?:of\\s+)?(?:last|this|next)\\s+week)?\\b|\\b(?<tonight>tonight)\\b`,
  "gi"
);
const CLOCK_TOKEN = regExp(
  `(?<![\\w:.])(?:(?<hour>\\d{1,2})(?:[:.](?<minute>\\d{2})(?::(?<second>\\d{2}))?)?(?<mer>\\s*[ap]\\.?m\\.?)?(?![\\w:.]|\\s*(?:%|hours?|hrs?|mins?|minutes?|days?|weeks?)\\b)|(?<word>${HOUR_WORD})(?![\\w]))`,
  "gi"
);
const CLOCK_LEAD =
  /\b(?:at|from|to|until|till|between|since|before|after|and|by|around|up\s+to|following|ending|starting)\s+$|[-–]\s*$/i;

export interface Span {
  readonly from: number;
  readonly to: number;
  readonly text: string;
}

export function replaceSpans(
  source: Rewritten,
  spans: readonly Span[]
): Rewritten {
  if (!spans.length) return source;
  const sorted = [...spans].sort((a, b) => a.from - b.from);
  let text = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  for (const span of sorted) {
    if (span.from < at) continue;
    text += source.text.slice(at, span.from);
    starts.push(...source.starts.slice(at, span.from));
    ends.push(...source.ends.slice(at, span.from));
    const first = source.starts[span.from] ?? source.text.length;
    const last = span.to > span.from ? source.ends[span.to - 1] : first;
    text += span.text;
    for (let index = 0; index < span.text.length; index++) {
      starts.push(first);
      ends.push(last);
    }
    at = span.to;
  }
  text += source.text.slice(at);
  starts.push(...source.starts.slice(at));
  ends.push(...source.ends.slice(at));
  return { text, starts, ends };
}

const MONTH_AFTER_RE = regExp(
  `(?:st|nd|rd|th)?\\s*(?:of\\s+)?(?:${MONTH_WORDS})\\b`,
  "iy"
);
/** Tested at a position of the whole text, so no copy of its tail is scanned. */
const monthAt = (text: string, at: number): boolean => {
  MONTH_AFTER_RE.lastIndex = at;
  return MONTH_AFTER_RE.test(text);
};

/** A day-part word fixes am or pm on nearby clock times and names their day. */
function dayParts(source: Rewritten): Rewritten {
  const text = source.text;
  const parts = [...text.matchAll(PART_RE)];
  const spans: Span[] = [];
  parts.forEach((found, index) => {
    const groups = found.groups ?? {};
    const part = (groups.part ?? "night").toLowerCase();
    const lead = (groups.tonight ? "this" : (groups.lead ?? ""))
      .toLowerCase()
      .replace(/^that\s+same$/, "that");
    const previous = parts[index - 1];
    const next = parts[index + 1];
    const from = Math.max(
      previous ? previous.index + previous[0].length : 0,
      ...[...text.slice(0, found.index).matchAll(/[.;?!](?=\s|$)/g)].map(
        (stop) => stop.index + 1
      ),
      found.index - 70
    );
    const to = Math.min(
      next ? next.index : text.length,
      found.index + found[0].length + 70
    );
    const clocks: Span[] = [];
    let afterMidnight = false;
    let evening = false;
    for (const window of [
      [from, found.index],
      [found.index + found[0].length, to]
    ]) {
      const slice = text.slice(window[0], window[1]);
      for (const clock of slice.matchAll(CLOCK_TOKEN)) {
        const at = window[0] + clock.index;
        const g = clock.groups ?? {};
        const before = text.slice(Math.max(0, at - 14), at);
        const end = at + clock[0].length;
        if (
          (next && window[0] > found.index && next.index - end < 4) ||
          (previous &&
            window[0] < found.index &&
            at - (previous.index + previous[0].length) < 4 &&
            found.index - end >= 4) ||
          /\b(?:seconds?|secs?|minutes?)\s+(?:past|to)\s+$/i.test(
            text.slice(Math.max(0, at - 20), at)
          )
        )
          continue;
        const nearPart =
          Math.abs(at - found.index) < 4 ||
          (end <= found.index && /^\s*$/.test(text.slice(end, found.index))) ||
          Math.abs(at - (found.index + found[0].length)) < 4 ||
          /^\s*(?:last|this|yesterday|tomorrow|the\s+following)\b/i.test(
            text.slice(at + clock[0].length)
          );
        if (
          !g.mer &&
          !g.minute &&
          !CLOCK_LEAD.test(before) &&
          !nearPart &&
          !/^\s*(?:to|-|–|until|till)\s*\d/i.test(
            text.slice(at + clock[0].length)
          )
        )
          continue;
        if (!g.mer && !g.minute && monthAt(text, end)) continue;
        const hour = g.word ? hourOf(g.word.toLowerCase()) : Number(g.hour);
        const minute = g.minute ? Number(g.minute) : 0;
        if (!(hour >= 0 && hour <= 23) || minute > 59) continue;
        let value = hour;
        if (g.mer) value = (hour % 12) + (/p/i.test(g.mer) ? 12 : 0);
        else if (
          hour <= 12 &&
          !(g.hour?.startsWith("0") && g.hour.length === 2)
        ) {
          const settled = settledHour(part as DayPart, hour);
          if (settled === undefined) continue;
          value = settled;
        }
        if (value < 6 && part === "night") afterMidnight = true;
        if (value >= 12) evening = true;
        clocks.push({
          from: at,
          to: at + clock[0].length,
          text: sureClock(
            String(value),
            String(minute).padStart(2, "0"),
            g.second
          )
        });
      }
    }
    if (!clocks.length) return;
    spans.push(...clocks);
    const night = part === "night";
    const shifted = night && afterMidnight && !evening;
    const day =
      lead === "this" || lead === "today"
        ? shifted
          ? "tomorrow"
          : "today"
        : lead === "last"
          ? shifted
            ? "today"
            : "yesterday"
          : lead === "yesterday" || lead === "tomorrow"
            ? lead
            : /following|next/.test(lead)
              ? "the next day"
              : lead === "that" || lead === ""
                ? ""
                : `${groups.lead}${groups.tail ? ` ${groups.tail.replace(/^,?\s*/, "")}` : ""}`;
    spans.push({
      from: found.index,
      to: found.index + found[0].length,
      text: day
    });
  });
  return replaceSpans(source, spans);
}
