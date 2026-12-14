/** The time vocabulary shared by the date reader and the whole-sentence check. */

export const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
export const WD =
  "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)";

export const UNIT_WORDS = [
  "zero",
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
export const TEN_WORDS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety"
];
export const ORDINAL_WORDS: Readonly<Record<string, number>> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
  eleventh: 11,
  twelfth: 12,
  thirteenth: 13,
  fourteenth: 14,
  fifteenth: 15,
  sixteenth: 16,
  seventeenth: 17,
  eighteenth: 18,
  nineteenth: 19,
  twentieth: 20,
  thirtieth: 30
};
const TENS = TEN_WORDS.filter(Boolean).join("|");
const ONES = UNIT_WORDS.slice(1, 10).join("|");
const TEENS = UNIT_WORDS.slice(10).join("|");
export const BELOW_HUNDRED = `(?:(?:${TENS})(?:[\\s-](?:${ONES}))?|${UNIT_WORDS.slice(1).reverse().join("|")})`;
export const NUMBER_WORD = `(?:(?:an?|${ONES})\\s+hundred(?:\\s+(?:and\\s+)?${BELOW_HUNDRED})?|${BELOW_HUNDRED}|an?)`;

/** Digits or English number words; "a" and "an" are one. */
export function numberOf(raw: string): number {
  const text = raw.trim().toLowerCase();
  if (/^\d+$/.test(text)) return Number(text);
  let total = 0;
  let part = 0;
  for (const word of text.split(/[\s-]+/)) {
    if (word === "and") continue;
    if (word === "a" || word === "an") part += 1;
    else if (word === "hundred") part = (part || 1) * 100;
    else if (word === "thousand") {
      total += (part || 1) * 1000;
      part = 0;
    } else if (UNIT_WORDS.includes(word)) part += UNIT_WORDS.indexOf(word);
    else if (TEN_WORDS.includes(word)) part += TEN_WORDS.indexOf(word) * 10;
    else return Number.NaN;
  }
  return total + part;
}

const PAIR = `(?:(?:${TENS})(?:[\\s-](?:${ONES}))?|${TEENS}|ten)`;
/** A year said aloud, whole: "two thousand and twenty-two", "nineteen ninety-eight". */
export const SPOKEN_YEAR = `(?:two\\s+thousand(?:(?:\\s+and)?\\s+${BELOW_HUNDRED})?|(?:nineteen|twenty)[\\s-](?:hundred(?:\\s+and\\s+${BELOW_HUNDRED})?|oh[\\s-](?:${ONES})|${PAIR}))`;

export function spokenYear(raw: string): number | undefined {
  const text = raw.trim().toLowerCase().replace(/\s+/g, " ");
  const thousand = /^two thousand(?:(?: and)? (.+))?$/.exec(text);
  if (thousand) {
    const rest = thousand[1] ? numberOf(thousand[1]) : 0;
    return rest >= 0 && rest < 100 ? 2000 + rest : undefined;
  }
  const paired = /^(nineteen|twenty)[ -](.+)$/.exec(text);
  if (!paired) return undefined;
  const century = paired[1] === "nineteen" ? 1900 : 2000;
  const hundred = /^hundred(?: and (.+))?$/.exec(paired[2]);
  if (hundred) return century + (hundred[1] ? numberOf(hundred[1]) : 0);
  const oh = /^oh[ -](.+)$/.exec(paired[2]);
  const rest = numberOf(oh ? oh[1] : paired[2]);
  return rest >= (oh ? 1 : 10) && rest < 100 ? century + rest : undefined;
}

/** Offset in minutes for zone abbreviations with one common meaning. */
export const ZONE_OFFSETS: Readonly<Record<string, number>> = {
  utc: 0,
  gmt: 0,
  zulu: 0,
  wet: 0,
  cet: 60,
  cest: 120,
  eet: 120,
  eest: 180,
  msk: 180,
  pkt: 300,
  ict: 420,
  sgt: 480,
  hkt: 480,
  awst: 480,
  jst: 540,
  kst: 540,
  aest: 600,
  aedt: 660,
  nzst: 720,
  nzdt: 780,
  edt: -240,
  mdt: -360,
  pdt: -420,
  akst: -540,
  hst: -600
};
/** Abbreviations with more than one common meaning are always asked about. */
export const AMBIGUOUS_ZONES = [
  "cst",
  "ist",
  "bst",
  "est",
  "ast",
  "pst",
  "gst",
  "mst",
  "cdt",
  "adt",
  "ect",
  "sst",
  "wst",
  "amt"
];
export const READ_ZONE = `(?:${Object.keys(ZONE_OFFSETS).join("|")})`;
export const ZONE_ABBREVIATION = `(?:${[...Object.keys(ZONE_OFFSETS), ...AMBIGUOUS_ZONES].join("|")})`;

/** Hours named by a part of the day or by habit: asked about, never a whole day. */
export const DAY_PART_PHRASE =
  `(?:(?<=\\b(?:yesterday|today|tomorrow|${WD})\\s)(?:first|last)\\s+thing\\b|(?<!\\b(?:the|one|that|this|very)\\s)(?:first|last)\\s+thing(?!\\s+(?:he|she|they|i|we|you|that|to|about|which|is|was)\\b)|` +
  "(?:small|wee|early|late)\\s+hours|(?:business|office|working|opening|school|peak|visiting)\\s+hours|after[\\s-]hours|out[\\s-]of[\\s-]hours|rush\\s+hour|close\\s+of\\s+business|mid[\\s-]?(?:morning|afternoon|evening)|(?:lunch|dinner|tea|breakfast|supper|bed)[\\s-]?time|after\\s+dark|(?:early|late)[\\s-]?ish|night[\\s-]?time|day[\\s-]?time)";
export const DAY_PART_WORD =
  "(?:mornings?|afternoons?|evenings?|nights?|tonight|overnight|dawn|dusk|daybreak|sunrise|sunset|nightfall)";
export const MEAL_WORD =
  "(?:lunch|dinner|breakfast|brunch|supper|brekk(?:ie|y))";

/** How a clause begins that names an event, not a time. */
export const CLAUSE_START =
  "(?:when(?:ever)?|whatever|whichever|while|once|either|neither|he|she|they|it|we|i|you|his|her|their|its|someone|somebody|anyone|everybody|everyone)";
/** A hedge on a period, said after it or before it. */
export const HEDGE_TAIL =
  "(?:or\\s+(?:so|thereabouts|something(?:\\s+like\\s+that)?|whenever|near\\s+enough|around\\s+then)|give\\s+or\\s+take|more\\s+or\\s+less|thereabouts|roughly|approximately|approx\\.?|-?\\s?ish)";

/** Words that a number before them cannot be counting. */
export const FUNCTION_WORD =
  "(?:with|near|by|from|to|at|in|on|for|of|and|or|but|if|when|while|as|than|that|which|who|whom|whose|what|where|why|how|he|she|they|it|we|i|you|his|her|their|its|him|them|us|me|is|are|was|were|be|been|did|does|do|has|have|had|can|could|will|would|should|might|must|please|pls|thanks|the|an?|this|these|those|any|some|all|no|not|also|too|then|so|because|about|around|via|per|versus|vs|under|over|after|before|until|till|since|during|between|through|within|without|against|into|onto|off|out|up|down|there|here|again|only|just|still|yet|ever|never|though|although|unless|whether|either|neither|both|each|every|such|same|other|another)";

/** Nouns whose number, even one that looks like a year, is a label or a title. */
export const LABEL_NOUN =
  "(?:room|gate|locker|port|extension|ext|seat|row|platform|flat|apt|apartment|suite|box|bay|lane|exit|floor|bus|tram|train|flight|route|channel|camera|tower|mast|sector|building|terminal|pier|dock|invoice|receipt|ticket|booking|reservation|batch|lot|shipment|parcel|sku|ref|reference|exhibit|docket|warrant|badge|pin|otp|code|password|passcode|model|version|firmware|serial|episode|chapter|appendix|annex|section|article|clause|agent|ward|cabin|deck|berth|game|app|film|movie|song|album|podcast|novel|scale|ratio|rating|mode|size|number|id)";

/** One thing an ordinal counts: "the 3rd call", "the 2nd attempt". */
export const ORDINAL_THING =
  "(?:(?:missed|incoming|outgoing|unanswered|failed|dropped|new|old|other|unknown|saved|blocked|different|same)\\s+)?(?:call|message|text|sms|attempt|try|time|occasion|ring|login|session|ping|contact|sim|entry|record|row|line|page|floor|number|device|phone|handset|visit|stop|item|one|person|caller|sender|place|result|go|day|week|month|year|quarter|hour|minute|anniversary|birthday|level|round|lap|leg|step|stage|shift|night|trip|ride|run|game|match|episode|chapter|slide|photo|image|picture|file|e-?mail|voicemail|recording|note|post|comment|reply|payment|transfer|delivery|invoice|bill|ticket|app|site|tower|cell|mast|sector|address|location|account|friend|man|woman|guy|party|car|vehicle|house|street|avenue|door|room|seat|tab|link|result|hit|match)\\b";

/** Things records come from: "from his work SIM" names a source, not a time. */
export const SOURCE_NOUN =
  "(?:sims?(?:\\s+cards?)?|handsets?|(?:mobile|cell|smart)\\s*phones?|phones?|mobiles?|cells?|numbers?|lines?|landlines?|devices?|accounts?|imeis?|imsis?|msisdns?|tablets?|ipads?|laptops?|computers?|pcs?|desktops?|routers?|modems?|hotspots?|burners?|iphones?|androids?|e-?mail(?:\\s+(?:address|account))?s?|addresses|address|apps?|whatsapp|telegram|profiles?)";
/** Nouns that carry a code: what follows them is never a date, glued or not. */
export const CODE_NOUN =
  "(?:serial|label|tag|sticker|imei|imsi|iccid|msisdn|model|part|batch|lot|reference|ref|sku|barcode|licen[cs]e|plate|registration|asset|inventory|tracking|order|invoice|ticket|voucher|coupon|promo|pin|puk|otp|passcode|password|ssid|hostname|username|handle|firmware|build|version)";
/** How a code is introduced after its noun. */
export const CODE_LINK =
  "(?:(?:number|no\\.?|#|code|id)\\s+)?(?:(?:that\\s+)?(?:is|was|reads?|says?|shows?|starts?|begins?|ends?|ending|starting|beginning|with|as)\\s+){0,3}";
/** Nouns after which pairs of digits with colons are an address, not a clock. */
export const PAIR_NOUN =
  "(?:mac|address|tail|suffix|prefix|octets?|bytes?|hex|hash|checksum|uuid|bssid|imei|imsi|serial)";
/** Words after which a pair of numbers with a slash is a count or a label. */
export const FRACTION_NOUN =
  "(?:says|shows|showed|reads|storage|memory|page|part|bag|box|slot|locker|disk|space|battery|step|item|question|slide|track|episode|chapter|photo|image|file|tab|seat|row|bin|shelf|drawer|folder|volume|vol|disc|tape|reel|sheet|exhibit)";
/** Fields a contact has: the one who has them is a person, whatever the name. */
export const CONTACT_FIELD =
  "(?:numbers?|e-?mails?|phones?|mobiles?|landlines?|addresses|address|accounts?|sims?|photos?|pictures?|avatars?|handsets?|profiles?|nicknames?|birthdays?|entry|entries|ringtones?)";
/** Lists of people. */
export const CONTACT_BOOK =
  "(?:contacts?(?:\\s+list)?|address\\s+book|phone\\s*book|favou?rites|speed\\s+dial|friends?\\s+list|blocked\\s+list|block\\s*list|buddy\\s+list)";
/** Words that are also given names or ordinary words in text. */
export const NAME_LIKE =
  "(?:dawn|dusk|noon|midnight|sunrise|sunset|nightfall|daybreak|morning|evening|night|eve|summer|autumn|winter|spring|easter|christmas|weekend)";

/** Words that say the next or the previous word is a name or a piece of text. */
export const NAMING_NOUN =
  "(?:name|nickname|alias|username|user\\s+name|handle|label|title|caption|subject|heading|tag|hashtag|keyword|password|passcode|passphrase|ssid|hostname|codename|callsign|caller\\s+id|word|term|phrase|ringtone|playlist)";
export const NAMING_VERB =
  "(?:named|nicknamed|labell?ed|titled|captioned|tagged|spells|typed|searched\\s+for|looked\\s+up|googled|saved\\s+(?:as|under)|stored\\s+(?:as|under)|listed\\s+(?:as|under)|filed\\s+under|goes\\s+by|known\\s+as)";
/** Things that last, named after a length: "the four-week accounting period". */
export const LASTING_THING =
  "(?:window|slice|span|period|block|stretch|chunk|interval|slot|cycle|term|phase|sprint|spell|stint|shift|trial|break|holiday|vacation|leave|weekend|trip|stay|visit|tour|course|programme|program|campaign|contract|lease|subscription|promotion|sale|season|session|outage|freeze|(?:fiscal|financial|tax|accounting|budget|reporting|business|academic|school)\\s+(?:year|quarter|month|week))";
/** Words that tie a span to the day it starts or ends on. */
export const SPAN_EDGE =
  "(?:starting|beginning|commencing|ending|ended|finishing|finished|(?:that|which)\\s+(?:started|began|starts|begins|ended|ends|finished|finishes))";
const SPAN_DAY = `(?:the\\s+)?(?:\\d|(?:${MONTH})(?![\\w])|${WD}\\b|(?:today|yesterday|tomorrow|tonight|now|last|this|next)\\b)`;
/** From or to a day, after a thing that lasts: "a 4 week course from 2 November". */
export const SPAN_JOIN = `(?:from\\s+(?![^,.;?!]*\\b(?:to|until|till|through|thru)\\s+${SPAN_DAY})|(?:to|until|till|through|thru)\\s+)${SPAN_DAY}`;
/** A verb that carries a range on to its end: "start on 1 March and carry on through May". */
export const GOING_ON =
  "(?:go(?:es|ing)?|went|run(?:s|ning)?|ran|continu(?:e|es|ed|ing)|carr(?:y|ies|ied|ying)\\s+on|keep(?:s|ing)?\\s+(?:going|on)|kept\\s+(?:going|on)|stretch(?:es|ed|ing)?|extend(?:s|ed|ing)?)";
/** Verbs that quote what a screen or a record shows. */
export const SHOWING_VERB = "(?:says|reads|shows|showed|displays|displayed)";
/** A time word comes next, after its articles. */
export const TIME_AHEAD = `(?:(?:the|an?|that|this|last|next|previous)\\s+)*(?:now|today|yesterday|tomorrow|tonight|then|noon|midnight|start|end|beginning|day|date|week|weekend|month|quarter|year|morning|afternoon|evening|night|moment|time|\\d|${WD}\\b|${MONTH}(?![\\w]))`;

export type TimeWordDecision =
  | { readonly kind: "unit"; readonly as: string }
  | { readonly kind: "read"; readonly as: string }
  | {
      readonly kind: "ask";
      readonly reason:
        | "named-period"
        | "part-of-day"
        | "part-of-period"
        | "vague-period"
        | "from-when";
      /** A time word on its own, not only after "last", "this", a count or before a year. */
      readonly alone: boolean;
    }
  | { readonly kind: "now" }
  | { readonly kind: "none" }
  /** A holiday of the default named days: read through them, asked without them. */
  | { readonly kind: "named"; readonly alone: boolean };

type AskReason = Extract<TimeWordDecision, { kind: "ask" }>["reason"];

const listed = (
  decision: TimeWordDecision,
  words: string
): [string, TimeWordDecision][] =>
  words.split("|").map((word): [string, TimeWordDecision] => [word, decision]);
const unit = (as: string, words: string) => listed({ kind: "unit", as }, words);
const readAs = (as: string, words: string) =>
  listed({ kind: "read", as }, words);
const asked = (reason: AskReason, alone: boolean, words: string) =>
  listed({ kind: "ask", reason, alone }, words);
const named = (alone: boolean, words: string) =>
  listed({ kind: "named", alone }, words);

export const TIME_WORDS: ReadonlyMap<string, TimeWordDecision> = new Map([
  ...unit("second", "second|seconds|secs"),
  ...unit("minute", "minute|minutes|mins"),
  ...unit("hour", "hour|hours|hr|hrs"),
  ...unit("day", "day|days"),
  ...unit("week", "week|weeks|wk|wks"),
  ...unit("fortnight", "fortnight|fortnights"),
  ...unit("weekend", "weekend|weekends"),
  ...unit("month", "month|months|mth|mths"),
  ...unit("quarter", "quarter|quarters|qtr|qtrs"),
  ...unit("half", "half|halves|half-year|half-years|half year|half years"),
  ...unit("year", "year|years|yr|yrs"),
  ...unit("decade", "decade|decades"),
  ...readAs("right now", "this minute|this very minute"),
  ...readAs("half", "halfyear"),
  ...readAs("small hours", "wee hours"),
  ...readAs("quarter", "trimester"),
  ...readAs("quarters", "trimesters"),
  ...readAs("half", "semester"),
  ...readAs("halves", "semesters"),
  ...readAs("fortnight", "fortnite"),
  ...readAs("fortnights", "fortnites"),
  ...readAs("weekend", "wkend|wknd"),
  ...readAs("weekends", "wkends|wknds"),
  ...readAs("christmas", "xmas|x-mas|crimbo"),
  ...readAs("yesterday", "ystd|yest|ystrdy|ydy"),
  ...readAs("today", "tdy"),
  ...readAs("tomorrow", "tmoz|tomoz|2morrow|2mrw"),
  ...readAs("tonight", "2nite|2night|tonite|tnite"),
  ...asked(
    "part-of-period",
    false,
    "bimester|bimesters|millisecond|milliseconds|microsecond|microseconds|nanosecond|nanoseconds|tick|ticks|tertial|tertials"
  ),
  ...asked(
    "part-of-period",
    false,
    "century|centuries|millennium|millennia|millenniums|biennium|bienniums|biennia|triennium|quinquennium|lustrum|lustrums|olympiad|olympiads"
  ),
  ...asked(
    "part-of-period",
    true,
    "weekday|weekdays|working day|working days|workday|workdays|work day|work days|business day|business days|weeknight|weeknights|workweek|workweeks|work week|work weeks|working week|working weeks|business week|business weeks|school day|school days|school night|school nights"
  ),
  ...asked(
    "named-period",
    false,
    "season|seasons|term|terms|shift|shifts|cycle|cycles"
  ),
  ...asked(
    "named-period",
    true,
    "payday|paydays|pay day|pay days|michaelmas|michaelmas term|hilary term|trinity term|lent term|easter term|summer term|autumn term|spring term|winter term|fall term|pay period|pay periods|payroll period|billing cycle|billing cycles|billing period|billing periods|billing month|statement period|pay cycle|school year|school years|academic year|academic years|fiscal year|fiscal years|financial year|financial years|tax year|tax years|school term|school terms|half-term|half-terms|term time|spring break|summer break|winter break|christmas break|easter break|summer holidays|summer holiday|school holidays|school holiday|bank holiday|bank holidays|public holiday|public holidays|national holiday|holidays|hols|vacation|vacations|festive season|holiday season|long weekend|long weekends|annual leave|maternity leave|paternity leave|sick leave"
  ),
  ...asked(
    "named-period",
    false,
    "spring|summer|autumn|fall|winter|holiday|recess"
  ),
  ...named(false, "lent|advent"),
  ...asked(
    "named-period",
    true,
    "springtime|summertime|wintertime|midsummer|midwinter|solstice|equinox|high season|low season|off season|off-season|peak season|rainy season|dry season|monsoon season"
  ),
  ...asked(
    "named-period",
    true,
    "christmas|christmastime|yuletide|easter|eastertide|whitsun|diwali|deepavali|navratri|hajj|muharram|new year|new years|carnival|holi|dussehra|dasara|durga puja|ganesh chaturthi|janmashtami|raksha bandhan|makar sankranti|pongal|onam|vaisakhi|baisakhi|vesak|wesak|buddha purnima|qingming|tomb sweeping day|tet|nowruz|norooz|twelfth night"
  ),
  ...named(
    true,
    "holy week|good friday|easter monday|easter sunday|pentecost|passover|pesach|hanukkah|chanukah|hannukah|rosh hashanah|yom kippur|sukkot|purim|ramadan|ramzan|eid|eid al-fitr|eid al-adha|ashura|chinese new year|lunar new year|thanksgiving|labor day|labour day|memorial day|independence day|presidents day|black friday|cyber monday|mardi gras|shrove tuesday|pancake day|mother's day|father's day|hogmanay|kwanzaa|bonfire night|canada day"
  ),
  ...asked(
    "part-of-day",
    true,
    "morning|mornings|afternoon|afternoons|evening|evenings|night|nights|nighttime|night-time|daytime|midmorning|mid-morning|midafternoon|mid-afternoon|dawn|dusk|twilight|daybreak|sunrise|sunset|sundown|sunup|nightfall|first light|small hours|early hours|witching hour|lunchtime|lunch hour|teatime|dinnertime|suppertime|bedtime|breakfast time|rush hour|overnight|late night|early morning|early evening|late evening|late afternoon|early afternoon|after dark|office hours|business hours|working hours|opening hours|after hours|out of hours|graveyard shift|night shift|day shift|morning shift|evening shift|morn|arvo|nite|nites"
  ),
  ...listed(
    { kind: "now" },
    "now|right now|currently|at present|presently|at the moment|at this moment|this instant|as we speak|just now"
  ),
  ...asked(
    "vague-period",
    true,
    "nowadays|these days|this day and age|previously|formerly|back then|back in the day|in the past|long ago|a long time ago|ages ago|way back|yesteryear|in future|in the future|lately|recently|recentish|recent-ish|recent ish|of late|latterly|in recent times|the other day|the other week|the other month|the other night|some time ago|a while ago|a while back|a moment ago|moments ago|a moment back|a little while ago|not long ago|at some point|at one point|once upon a time|in days gone by|olden days|the old days|around then|about then|by then|since then|until then|earlier"
  ),
  ...asked(
    "from-when",
    true,
    "so far|to date|as of now|as yet|thus far|hitherto|to this day"
  ),
  ...listed(
    { kind: "none" },
    "daily|weekly|biweekly|bi-weekly|fortnightly|monthly|bimonthly|bi-monthly|semimonthly|quarterly|yearly|annually|biannually|semiannually|semi-annually|hourly|nightly|half-hourly|per day|per week|per month|per year|per hour|day by day|week by week|month by month|year on year|year-on-year|month on month|week on week|round the clock|around the clock|twice a day|twice a week|once a week|once a month|once a year"
  )
]);

const spacing = (word: string): string => word.replace(/[\s-]+/g, " ");
const WORD_DECISIONS = new Map(
  [...TIME_WORDS].map(([word, decision]) => [spacing(word), decision])
);

export const timeWordDecision = (raw: string): TimeWordDecision | undefined =>
  WORD_DECISIONS.get(spacing(raw.toLowerCase()));

export const LISTED_WORD = `(?:${[...TIME_WORDS.keys()]
  .sort((a, b) => b.length - a.length)
  .map((word) =>
    word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]+")
  )
  .join("|")})`;
