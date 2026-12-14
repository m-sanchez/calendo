/** Time words whose role in the sentence is not time: they are never a date. */
import { conventions, type NamedDay } from "./conventions";
import {
  CODE_NOUN,
  FUNCTION_WORD,
  GOING_ON,
  LABEL_NOUN,
  LASTING_THING,
  LISTED_WORD,
  MONTH,
  NAMING_NOUN,
  NAMING_VERB,
  NUMBER_WORD,
  ORDINAL_THING,
  ORDINAL_WORDS,
  SPAN_EDGE,
  SPAN_JOIN,
  TEN_WORDS,
  UNIT_WORDS,
  WD,
  ZONE_ABBREVIATION
} from "./lexicon";
import { DEFAULT_NAMED_DAYS } from "./holidays";
import { namedDayRanges } from "./named-days";
import { regExp } from "./pattern";

const blank = (found: string): string => " ".repeat(found.length);

/** A named day whose name runs on past the time word: "Spring Festival". */
const inNamedDay = (text: string, from: number, to: number): boolean =>
  namedDayRanges(text).some(([start, end]) => start <= from && end > to);

const blankAt = (text: string, from: number, to: number): string =>
  to > from
    ? text.slice(0, from) + blank(text.slice(from, to)) + text.slice(to)
    : text;

const nameForm = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) =>
      word.replace(/[.'’*+?^${}()|[\]\\]/g, (mark) =>
        mark === "."
          ? "\\.?"
          : mark === "'" || mark === "’"
            ? "['’]?"
            : `\\${mark}`
      )
    )
    .join("[\\s-]+");

const DAY_WORDS =
  "today|tonight|tomorrow|yesterday|yday|ydy|yest|ystd|tday|tdy|2day|tmrw|tmw|2moro|2morrow|tomoz|tmoz|2nite|tonite|tnite|noon|midday|midnight|now|valentine['’]?s?|hallowe['’]?en|q[1-4]|h[12]|(?:19|20)\\d{2}s?";

const THING = `(?:${[
  "islands?",
  "hills?",
  "lanes?",
  "drives?",
  "crescents?",
  "terraces?",
  "mounts?",
  "mountains?",
  "heights",
  "fields?",
  "woods?",
  "greens?",
  "walks?",
  "quays?",
  "wharfs?",
  "docks?",
  "piers?",
  "isles?",
  "streets?",
  "roads?",
  "avenues?",
  "ave",
  "st",
  "rd",
  "blvd",
  "boulevards?",
  "squares?",
  "parks?",
  "bridges?",
  "stations?",
  "airports?",
  "hotels?",
  "caf[eé]s?",
  "restaurants?",
  "bars?",
  "pubs?",
  "clubs?",
  "nightclubs?",
  "malls?",
  "markets?",
  "shops?",
  "stores?",
  "cent(?:re|er)s?",
  "halls?",
  "church(?:es)?",
  "chapels?",
  "mosques?",
  "temples?",
  "cathedrals?",
  "schools?",
  "colleges?",
  "hospitals?",
  "beach(?:es)?",
  "creeks?",
  "rivers?",
  "lakes?",
  "valleys?",
  "villages?",
  "towns?",
  "harbou?rs?",
  "gardens?",
  "plazas?",
  "arenas?",
  "stadiums?",
  "theat(?:re|er)s?",
  "cinemas?",
  "museums?",
  "camps?",
  "resorts?",
  "lodges?",
  "cottages?",
  "castles?",
  "shows?",
  "programm?es?",
  "episodes?",
  "series",
  "specials?",
  "broadcasts?",
  "bulletins?",
  "podcasts?",
  "films?",
  "movies?",
  "songs?",
  "albums?",
  "playlists?",
  "books?",
  "novels?",
  "articles?",
  "papers?",
  "newspapers?",
  "magazines?",
  "editions?",
  "columns?",
  "headlines?",
  "blogs?",
  "newsletters?",
  "digests?",
  "quiz(?:zes)?",
  "crosswords?",
  "puzzles?",
  "comics?",
  "concerts?",
  "gigs?",
  "festivals?",
  "agreements?",
  "accords?",
  "treat(?:y|ies)",
  "massacres?",
  "uprisings?",
  "offensives?",
  "fairs?",
  "parades?",
  "carols?",
  "hymns?",
  "services?",
  "mass(?:es)?",
  "sermons?",
  "prayers?",
  "leagues?",
  "races?",
  "part(?:y|ies)",
  "weddings?",
  "exams?",
  "classes?",
  "lessons?",
  "courses?",
  "pass(?:es)?",
  "tickets?",
  "cards?",
  "fares?",
  "deals?",
  "offers?",
  "sales?",
  "promos?",
  "promotions?",
  "bundles?",
  "packages?",
  "subscriptions?",
  "tariffs?",
  "vouchers?",
  "coupons?",
  "discounts?",
  "bonus(?:es)?",
  "gifts?",
  "presents?",
  "hampers?",
  "costumes?",
  "outfits?",
  "dress(?:es)?",
  "jumpers?",
  "sweaters?",
  "hats?",
  "masks?",
  "trees?",
  "lights",
  "decorations?",
  "ornaments?",
  "wreaths?",
  "stockings?",
  "crackers?",
  "eggs?",
  "bunn(?:y|ies)",
  "cand(?:y|ies)",
  "sweets",
  "cakes?",
  "puddings?",
  "cookies",
  "roasts?",
  "menus?",
  "collections?",
  "releases?",
  "updates?",
  "builds?",
  "versions?",
  "models?",
  "rates?",
  "plans?",
  "bags?",
  "jobs?",
  "blues",
  "madness",
  "reports?",
  "summar(?:y|ies)",
  "reviews?",
  "files?",
  "folders?",
  "decks?",
  "slides?",
  "presentations?",
  "budgets?",
  "rosters?",
  "rotas?",
  "schedules?",
  "timetables?",
  "sheets?",
  "spreadsheets?",
  "timesheets?",
  "memos?",
  "results?",
  "figures",
  "earnings",
  "forecasts?",
  "statements?",
  "audits?",
  "briefings?",
  "agendas?",
  "invoices?",
  "bills?",
  "loans?",
  "lenders?",
  "advances?",
  "receipts?",
  "returns"
].join("|")})`;

const OBJECT_AHEAD =
  /^\s+(?:me|us|him|her|them|it|all|the|an?|my|his|their|our|your|its|any|every|each|what|which|who|whom|how|where|when|why|whether|if|that|those|these|some|no|everything|anything|something|nothing|calls?|texts?|sms|messages?|records?|data|logs?|pings?|locations?|events?|e-?mails?|contacts?|numbers?|devices?|phones?|activity)\b/i;

const RELATIVE_BEFORE =
  "(?<!\\b(?:last|this|next|past|previous|every|each|coming|following|preceding|early|late|mid|since|until|till|before|after|by|plus|minus)\\s+)";

const VERB_NOUN =
  /^(?:shows?|reports?|pass(?:es)?|plans?|reviews?|files?|books?|deals?|offers?|schedules?|releases?|updates?|builds?|services?|markets?|presents?|bills?|returns|masks?|gifts?|cards?|tickets?|classes?|courses?|races?|parades?)$/i;
const VERB_AHEAD =
  /^\s+(?:on|in|at|for|from|to|with|by|about|up|down|out|over|into|onto|off|back|again|only|just)\b/i;
const COUNT_BEFORE =
  /(?:\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|hundred|few|several|couple(?:\s+of)?|half))[\s-]*$/i;

const DETERMINER =
  "(?:the|a|an|his|her|their|its|my|our|your|some|any|no|that|those|these)";

interface Forms {
  readonly time: string;
  readonly thingDirect: RegExp;
  readonly thingSpaced: RegExp;
  readonly capital: RegExp;
  readonly timeAt: RegExp;
  readonly readsAlone: RegExp;
}

const formsFor = new WeakMap<readonly NamedDay[], Forms>();

function forms(): Forms {
  const named = conventions().namedDays;
  const known = formsFor.get(named);
  if (known) return known;
  const names = named
    .flatMap((day) => day.names)
    .sort((a, b) => b.length - a.length)
    .map(nameForm)
    .join("|");
  const word = `(?:${names ? `${names}|` : ""}${LISTED_WORD}|${WD}|${MONTH}|${DAY_WORDS})`;
  const one = `${word}(?![\\w'’])`;
  const run = `${one}(?:[\\s-]+${one})*`;
  const made: Forms = {
    time: word,
    thingDirect: regExp(
      `(?<![\\w'’/.:-])${RELATIVE_BEFORE}(?<lead>${DETERMINER}\\s+)?(?<time>(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?)?${run})[\\s-]+${THING}(?![\\w'’-])`,
      "gi"
    ),
    thingSpaced: regExp(
      `(?<![\\w'’/.:-])${RELATIVE_BEFORE}(?<lead>${DETERMINER}\\s+)(?<time>${run})\\s+(?!(?:${FUNCTION_WORD}|${one})\\b)[a-z]{3,}\\s+${THING}(?![\\w'’-])`,
      "gi"
    ),
    capital: regExp(
      `(?<![\\w'’/.:-])(?<day>\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?)?(?<time>${run})(?=\\s+(?<name>\\p{L}[\\p{L}'’]+)(?![\\p{L}\\p{N}-]))`,
      "giu"
    ),
    timeAt: regExp(`^${one}`, "i"),
    readsAlone: regExp(
      `(?<![\\w'’-])(?:${names ? `${names}|` : ""}${WD}|${MONTH}|today|yesterday|tomorrow|yday|ydy|yest|ystd|tday|tdy|2day|tmrw|tmw|2moro|2morrow|tomoz|tmoz|now|q[1-4]|h[12]|(?:19|20)\\d0s|['’]\\d0s)(?![\\w'’])`,
      "i"
    )
  };
  formsFor.set(named, made);
  return made;
}

/** "The 3 month subscription that started on 1 June" is a length, not a name. */
const COUNTED_UNIT = regExp(
  `^(?:\\d{1,4}|${NUMBER_WORD})[\\s-]+(?:seconds?|minutes?|hours?|days?|weeks?|months?|quarters?|years?)$`,
  "i"
);
const EDGE_AHEAD = regExp(`^\\s+(?:${SPAN_EDGE}\\b|${SPAN_JOIN})`, "i");
/** "A year earlier sales": the article counts the unit, so it is a length. */
const SHIFTED_UNIT =
  /^(?:second|minute|hour|day|night|week|fortnight|month|quarter|year|decade)s?\s+(?:earlier|later|ago|back|before|after|prior|on|hence)\b/i;

function thingNames(text: string): string {
  const { thingDirect, thingSpaced, readsAlone } = forms();
  let masked = text;
  for (const pattern of [thingDirect, thingSpaced])
    for (const match of text.matchAll(pattern)) {
      const groups = match.groups ?? {};
      const end = match.index + match[0].length;
      const ahead = text.slice(end);
      const noun = /(\p{L}+)$/u.exec(match[0])?.[1] ?? "";
      if (/^\s*(?:no\.?|number|#|:)?\s*[\w./-]*\d/i.test(ahead)) continue;
      if (COUNTED_UNIT.test(groups.time ?? "") && EDGE_AHEAD.test(ahead))
        continue;
      const verb = VERB_NOUN.test(noun);
      // With no determiner, a time that reads alone keeps its reading.
      if (!groups.lead && (verb || readsAlone.test(groups.time ?? "")))
        continue;
      if (verb && /^\p{Lu}+$/u.test(noun) && /\p{Ll}/u.test(groups.time ?? ""))
        continue;
      if ((!groups.lead || verb) && OBJECT_AHEAD.test(ahead)) continue;
      const from = match.index + (groups.lead?.length ?? 0);
      if (COUNT_BEFORE.test(text.slice(0, from))) continue;
      if (
        /^(?:an?|one)\s+$/i.test(groups.lead ?? "") &&
        SHIFTED_UNIT.test(groups.time ?? "")
      )
        continue;
      if (inNamedDay(text, from, from + (groups.time?.length ?? 0))) continue;
      masked = blankAt(masked, from, from + (groups.time?.length ?? 0));
    }
  return masked;
}

/** Capitals mark a name in sentence case; in title case only a place noun does. */
export function sentenceCase(text: string): boolean {
  if (!/\p{Ll}/u.test(text)) return false;
  if (/^[^\p{L}]*\p{Ll}/u.test(text)) return true;
  const later = (text.match(/\p{L}[\p{L}'’]*/gu) ?? [])
    .slice(1)
    .filter(
      (word) =>
        !/^(?:a|an|the|and|or|nor|but|of|in|on|at|to|for|by|from|with|as|vs)$/i.test(
          word
        )
    );
  return later.length < 2 || later.some((word) => /^\p{Ll}/u.test(word));
}

const NOT_A_NAME = regExp(
  `^(?:${FUNCTION_WORD}|${ZONE_ABBREVIATION}|${[...UNIT_WORDS, ...TEN_WORDS.filter(Boolean), ...Object.keys(ORDINAL_WORDS)].join("|")}|hundred|thousand|ago|hence|plus|minus|ending|starting|onwards?|earlier|later|last|this|next|past|previous|every|each|coming|following|preceding|final|calls?|texts?|sms|messages?|records?|data|logs?|pings?|activity|show|list|find|give|get|pull|check|tell|search|map|count|display|export|please|pls|thanks|ok|okay|yes|no|local|time|times|zone|morning|afternoon|evening|night|day|eve)$`,
  "i"
);
const RELATIVE_WORD_BEFORE = /\b(?:last|this|next|past|previous|coming)\s+$/i;
const TEMPORAL_BEFORE =
  /\b(?:on|at|in|during|since|until|till|before|after|by|from|through|throughout|over|around|for|of|to|last|this|next|every|each)\s+$/i;

function capitalNames(text: string): string {
  const titled = !sentenceCase(text);
  const { capital, timeAt, readsAlone } = forms();
  const thing = regExp(`^${THING}$`, "i");
  let masked = text;
  for (const match of text.matchAll(capital)) {
    const time = match.groups?.time ?? "";
    const name = (match.groups?.name ?? "").replace(/['’]s$/i, "");
    if (!/^[\p{Lu}\d]/u.test(time) || !/^\p{Lu}\p{Ll}/u.test(name)) continue;
    const at = match.index + match[0].length;
    const after = text.slice(at).replace(/^[\s-]+/, "");
    if (NOT_A_NAME.test(name) || timeAt.test(after)) continue;
    if (inNamedDay(text, match.index, at)) continue;
    if (/^\s+time\b/i.test(after.slice(name.length))) continue;
    const before = text.slice(0, match.index);
    const named = thing.test(name);
    if (
      titled &&
      (!named || VERB_NOUN.test(name) || RELATIVE_WORD_BEFORE.test(before))
    )
      continue;
    if (
      named &&
      VERB_NOUN.test(name) &&
      (OBJECT_AHEAD.test(after.slice(name.length)) ||
        VERB_AHEAD.test(after.slice(name.length)))
    )
      continue;
    if (
      !named &&
      (match.groups?.day !== undefined ||
        TEMPORAL_BEFORE.test(before) ||
        /^\s*$|[.?!:;(“"'‘]\s*$/.test(before) ||
        readsAlone.test(time))
    )
      continue;
    masked = blankAt(masked, match.index, match.index + match[0].length);
  }
  return masked;
}

const NAMING_BEFORE = regExp(
  `(?:\\b(?:${NAMING_VERB}|called|contact|user|subscriber|(?:the|a|an|his|her|their|its|my|our|your)\\s+${NAMING_NOUN})(?:\\s+(?:is|was|of))?\\s*:?|\\b(?:saved?|stored?|listed|filed|entered|kept|renamed)\\b[^.?!,]{0,40}?\\b(?:as|under))\\s+(?:the\\s+)?["“‘']?$`,
  "i"
);
const DAY_BEFORE =
  /\b(?:on|at|in|during|since|until|till|before|after|by|through|throughout|over|around|of|last|this|next|every|each)\s+(?:the\s+)?$/i;
const NAME_NEXT = /^[\s-]+(\p{Lu}[\p{Ll}'’]+|\p{Lu}{2,})(?![\p{L}\p{N}])/u;
const COUNTRY_CODES = new Set([
  "UK",
  "USA",
  "UAE",
  "KSA",
  "EU",
  ...DEFAULT_NAMED_DAYS.flatMap((day) =>
    "byCountry" in day ? Object.keys(day.byCountry ?? {}) : []
  )
]);
const NOT_NAME_CAPS = /^(?:[ap]m|ad|bc|bce|ce)$/i;
const CITY_TIME_AHEAD =
  /^[\s-]+\p{Lu}[\p{L}'’-]*(?:\s+\p{Lu}[\p{L}'’-]*){0,2}\s+(?:local\s+)?time\b/u;

/** A named day that names a contact, a group or a chat is part of that name. */
function namedDayNames(text: string): string {
  const spans = namedDayRanges(text);
  if (!spans.length) return text;
  const sentence = sentenceCase(text);
  const { timeAt } = forms();
  let masked = text;
  for (const [from, to] of spans) {
    const before = text.slice(0, from);
    if (NAMING_BEFORE.test(before)) {
      masked = blankAt(masked, from, to);
      continue;
    }
    if (!sentence || !/^\p{Lu}/u.test(text.slice(from, to))) continue;
    if (/^\s*$|[.?!:;(“"'‘]\s*$/.test(before) || DAY_BEFORE.test(before))
      continue;
    const word = NAME_NEXT.exec(text.slice(to))?.[1] ?? "";
    if (
      !word ||
      NOT_A_NAME.test(word) ||
      timeAt.test(word) ||
      NOT_NAME_CAPS.test(word) ||
      COUNTRY_CODES.has(word) ||
      CITY_TIME_AHEAD.test(text.slice(to))
    )
      continue;
    masked = blankAt(masked, from, to);
  }
  return masked;
}

const LEAD_WORDS = String.raw`(?<!\b(?:week|weekend|fortnight|month|quarter|year)\s+(?:(?:that|which)\s+)?)(?<!\b(?:week|weekend|fortnight|month|quarter|year)\b[^.?!;]{0,40}?\bthe\s+one\s+(?:(?:that|which)\s+)?)contain(?:s|ed|ing)?|mentioning|(?<=\b(?:texts?|sms(?:es)?|msgs?|messages?|notes?|e-?mails?|chats?|posts?|comments?|captions?|replies|reply|status|voicemails?|records?|files?|documents?|reports?|anything|something|everything|ones?|that|which)\s+)mention(?:s|ed)?|quoting|matching|(?:that|which)\s+match(?:es)?|(?:that|which)\s+(?:literally\s+)?(?:say|says|said|read|reads)|literally\s+(?:say|says|said|saying|read|reads|reading)|(?:say|says|said|saying)\s+literally|(?<=\b(?:texts?|sms(?:es)?|msgs?|messages?|notes?|e-?mails?|chats?|posts?|comments?|captions?|replies|reply|status|voicemails?)\s+(?:(?:that|which)\s+(?:was|were|is|are)\s+)?)saying|(?:the|an?)\s+(?:exact\s+)?(?:words?|phrases?|keywords?|hashtags?|strings?|search\s+(?:terms?|strings?))|(?<!\b(?:during|in|of|for|over|throughout|this|that|whole|entire|end|start|beginning|middle)\s+)the\s+term|(?:with|including|using|having|has|have|had)\s+the\s+text|(?:with|having|has|had)\s+(?:the\s+)?(?:subject|title|caption|heading)(?:\s+line)?(?:\s+(?:of|is|was|reading))?|key\s*words?|search\s+(?:terms?|strings?)`;
const SEARCH_LEAD = regExp(String.raw`\b(?:${LEAD_WORDS})\b\s*:?\s*`, "gi");
const SPAN_STOP =
  /[,;:?!()“”«»]|(?<!\b(?:st|mr|mrs|ms|dr|jr|sr|no|vs|ave|rd|approx))\.(?=\s|$)|\s(?=(?:literally|verbatim|word\s+for\s+word|exact(?:ly)?\s+match(?:es|ing)?|(?:as\s+an?\s+)?exact\s+(?:phrase|string)|in\s+quotes|case[\s-]sensitive)\b)|\s(?=(?:(?:that|which|and)\s+(?:were|was|are|is|had\s+been|have\s+been|got)\s+)?(?:sent|received|dated|logged|recorded|posted|exchanged|delivered|written|created|saved|stored)\b)/i;
const RECORDS_AHEAD =
  /^(?:(?:the|all|any|every|his|her|their|those|these|some)\s+)?(?:calls?|texts?|sms|messages?|records?|entries|logs?|data|pings?|locations?|events?|sessions?|e-?mails?|files?|photos?|contacts?|transactions?|payments?|items?|rows?)\b/i;
const TRAILING =
  /\b(?:literally|verbatim|word\s+for\s+word|exact(?:ly)?\s+match(?:es|ing)?|(?:as\s+an?\s+)?exact\s+(?:phrase|string)|case[\s-]sensitive)\b/gi;
const TEXT_CUE =
  /\b(?:texts?|sms(?:es)?|msgs?|messages?|notes?|e-?mails?|chats?|posts?|comments?|captions?|subjects?|titles?|strings?|phrases?|words?|keywords?|search(?:ed|ing)?|find|grep|match(?:es|ing)?|filter|typed|query)\b/i;
const BACK_STOP = regExp(
  `[,;:?!()“”«»]|\\.(?=\\s)|\\b(?:texts?|sms(?:es)?|msgs?|messages?|notes?|e-?mails?|chats?|posts?|comments?|captions?|subjects?|titles?|strings?|phrases?|words?|keywords?|hashtags?|search(?:ed|ing)?|find|grep|match(?:es|ing)?|filter|typed|query|for|${LEAD_WORDS})\\b`,
  "gi"
);

function searchedText(text: string): string {
  let masked = text;
  for (const lead of text.matchAll(SEARCH_LEAD)) {
    const from = lead.index + lead[0].length;
    const rest = text.slice(from);
    if (RECORDS_AHEAD.test(rest)) continue;
    const stop = SPAN_STOP.exec(rest);
    masked = blankAt(masked, from, from + (stop ? stop.index : rest.length));
  }
  for (const marker of text.matchAll(TRAILING)) {
    const before = text.slice(0, marker.index);
    const clause = before.slice(
      Math.max(
        0,
        ...[...before.matchAll(/[;?!]|\.(?=\s)/g)].map((cut) => cut.index + 1)
      )
    );
    if (/^literally$/i.test(marker[0]) && !TEXT_CUE.test(clause)) continue;
    const stops = [...before.matchAll(BACK_STOP)];
    const last = stops[stops.length - 1];
    const from = last ? last.index + last[0].length : 0;
    masked = blankAt(masked, from, marker.index);
  }
  return masked;
}

const PERSON_WORD =
  "(?:january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|dawn|dusk|noon|summer|autumn|winter|eve)";
const DATE_PART_AHEAD =
  /^(?:\s*,?\s*(?:\d|['’]\d)|\s+(?:the\s+)?(?:\d|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth|twenty|thirty)\b|\s+of\b|\s+(?:last|this|next)\s+year\b|\s*[-–/.]\s*\d)/i;
const COMMUNICATION =
  /\b(?:send|sends|sent|sending|text|texts|texted|texting|txts?|txted|message|messages|messaged|messaging|msgs?|sms(?:es|ed)?|call|calls|called|calling|ring|rings|rang|phone|phones|phoned|e-?mails?|e-?mailed|mails?|mailed|write|writes|wrote|written|forward|forwards|forwarded|reply|replies|replied|talk|talks|talked|speak|speaks|spoke|chat|chats|chatted|transfers?|transferred|pay|pays|paid|payments?|dms?|voicemails?|letters?|notes?|whatsapps?)\b/i;
const RANGE_WORD_BEFORE = regExp(
  `(?:^|\\s)(?:\\d[\\w:./]*|${MONTH}|${WD}|today|tonight|tomorrow|yesterday|now|noon|midnight|day|week|weekend|month|quarter|year|morning|afternoon|evening|night|ago|hours?|minutes?|[ap]\\.?m\\.?|o['’]?clock|up|prior|leading|close|next|back|right|through|thru|until|till|due|from)\\s+$`,
  "i"
);

/** "start on 1 March and run to Friday": the and carries one range on. */
const GOING_ON_BEFORE = regExp(
  `\\band\\s+(?:then\\s+)?${GOING_ON}(?:\\s+(?:right|straight|on|onwards?|all\\s+the\\s+way))*\\s+$`,
  "i"
);
const RANGE_OPENED = regExp(
  `\\b(?:start(?:s|ed|ing)?|begin(?:s|ning)?|began|commenc(?:e|es|ed|ing))\\s+[^,;.?!]{0,80}?(?:\\d|\\b(?:${MONTH}|${WD}|today|yesterday|tomorrow|tonight|last|this|next|previous)\\b)`,
  "i"
);

const PART_NAME = /^(?:dawn|dusk|noon|summer|autumn|winter|eve)$/i;
const MINUTES = `(?:\\d{1,2}|(?:a\\s+)?quarter|half|${NUMBER_WORD})(?:\\s+minutes?)?`;
/** "Five to Noon" is a clock time, not a message to someone named Noon. */
const MINUTES_BEFORE = regExp(`\\b${MINUTES}\\s+$`, "i");
const CLOCK_WORD_BEFORE = regExp(
  `\\b${MINUTES}\\s+(?:to|till|past|after|before)\\s+$`,
  "i"
);
const LASTING_BEFORE = regExp(`\\b${LASTING_THING}\\s+$`, "i");
/** "Three days back from Friday" counts from a day, not from a person. */
const COUNTED_BACK_BEFORE = /\b(?:back|ago)\s+$/i;
/** Weekdays stay times beside a name: "for Otso and Friday". */
const PAIRED_WORD =
  "(?:january|february|march|april|may|june|july|august|september|october|november|december|dawn|dusk|noon|summer|autumn|winter|eve)";

function people(text: string): string {
  let masked = text;
  const named = (word: string): boolean =>
    !PART_NAME.test(word) || /^\p{Lu}\p{Ll}/u.test(word);
  const clauseOf = (at: number): string => {
    const before = text.slice(0, at);
    const cuts = [...before.matchAll(/[;?!]|\.(?=\s)/g)];
    return before.slice(cuts.length ? cuts[cuts.length - 1].index + 1 : 0);
  };
  const mark = (from: number, to: number): void => {
    masked = blankAt(masked, from, to);
  };
  for (const match of text.matchAll(
    regExp(`\\bto\\s+(${PERSON_WORD})(?![\\w'’-])`, "gi")
  )) {
    const end = match.index + match[0].length;
    const before = text.slice(0, match.index);
    if (!named(match[1])) continue;
    if (DATE_PART_AHEAD.test(text.slice(end))) continue;
    if (RANGE_WORD_BEFORE.test(before)) continue;
    if (
      GOING_ON_BEFORE.test(before) &&
      RANGE_OPENED.test(clauseOf(match.index))
    )
      continue;
    if (/^(?:noon|midnight)$/i.test(match[1]) && MINUTES_BEFORE.test(before))
      continue;
    if (!COMMUNICATION.test(clauseOf(match.index))) continue;
    mark(match.index, end);
  }
  for (const match of text.matchAll(
    regExp(`\\bwith\\s+(${PERSON_WORD})(?![\\w'’-])`, "gi")
  )) {
    const end = match.index + match[0].length;
    if (!named(match[1])) continue;
    if (DATE_PART_AHEAD.test(text.slice(end))) continue;
    if (
      /\b(?:start(?:s|ed|ing)?|begin(?:s|ning)?|began|end(?:s|ed|ing)?|finish(?:es|ed|ing)?|together|compared|coincid(?:e|es|ed|ing))\s+$/i.test(
        text.slice(0, match.index)
      )
    )
      continue;
    mark(match.index, end);
  }
  for (const match of text.matchAll(
    regExp(
      `\\bfrom\\s+(${PERSON_WORD})(?=\\s+(?:about|regarding|re|concerning|asking|saying|telling|who|that\\s+(?:says?|said|asks?|asked)|to\\s+(?:him|her|them|me|us|you|his|their)\\b|to\\s+\\p{Lu}))`,
      "giu"
    )
  )) {
    const end = match.index + match[0].length;
    if (!named(match[1])) continue;
    const lead = text.slice(0, match.index);
    if (LASTING_BEFORE.test(lead) || COUNTED_BACK_BEFORE.test(lead)) continue;
    const ahead = /^\s+to\s+(\p{L}+)/iu.exec(text.slice(end));
    if (
      ahead &&
      (forms().timeAt.test(ahead[1]) ||
        (!/^\p{Lu}/u.test(ahead[1]) &&
          !/^(?:him|her|them|me|us|you|his|their)$/i.test(ahead[1])))
    )
      continue;
    mark(match.index, end);
  }
  for (const match of text.matchAll(
    regExp(
      `(?<!\\p{Lu})(?<first>\\p{Lu}[\\p{L}'’]+)\\s+(?:and|&|or)\\s+(?<name>${PAIRED_WORD})(?![\\w'’-])|(?<![\\w'’-])(?<lead>${PAIRED_WORD})\\s+(?:and|&|or)\\s+(?<second>\\p{Lu}[\\p{L}'’]+)`,
      "giu"
    )
  )) {
    const groups = match.groups ?? {};
    const other = groups.first ?? groups.second ?? "";
    if (!/^\p{Lu}/u.test(other) || forms().timeAt.test(other)) continue;
    if (NOT_A_NAME.test(other)) continue;
    if (groups.first && match.index === 0) continue;
    const word = groups.name ?? groups.lead ?? "";
    if (!named(word)) continue;
    const end = match.index + match[0].length;
    if (groups.name && DATE_PART_AHEAD.test(text.slice(end))) continue;
    const at = groups.name ? end - word.length : match.index;
    if (groups.lead && TEMPORAL_BEFORE.test(text.slice(0, at))) continue;
    if (
      namedDayRanges(text).some(
        ([start, stop]) => start <= at && stop >= at + word.length
      )
    )
      continue;
    mark(at, at + word.length);
  }
  if (sentenceCase(text))
    for (const match of text.matchAll(
      /(?<![\w'’-])(Dawn|Dusk|Noon|Summer|Autumn|Winter|Eve)(?![\w'’-])/g
    )) {
      const before = text.slice(0, match.index);
      if (!before.trim() || /[.?!]\s*$/.test(before)) continue;
      if (CLOCK_WORD_BEFORE.test(before)) continue;
      if (inNamedDay(text, match.index, match.index + match[0].length - 1))
        continue;
      if (
        /\b(?:at|in|on|during|before|after|until|till|since|around|by|through|throughout|over|this|last|next|every|each|early|late|mid|of|the|that|same|towards?)\s+$/i.test(
          before
        ) ||
        regExp(`\\b${forms().time}['’]?s?\\s+$`, "i").test(before)
      )
        continue;
      const after = text.slice(match.index + match[0].length);
      if (DATE_PART_AHEAD.test(after)) continue;
      if (/^\s+(?:to|until|till|through|-|–)\s+\d/i.test(after)) continue;
      mark(match.index, match.index + match[0].length);
    }
  return masked;
}

const FIRST_THINGS_FIRST = regExp(
  `\\bfirst\\s+things?['’]?s?\\s+first\\b(?!\\s+${ORDINAL_THING})`,
  "gi"
);
const IDIOM =
  /\b(?:once\s+in\s+a\s+blue\s+moon|on\s+and\s+off|off\s+and\s+on|(?:every\s+)?now\s+and\s+(?:then|again)|from\s+time\s+to\s+time|time\s+and\s+(?:time\s+)?again|time\s+after\s+time|(?:day|week|month|year|night)\s+after\s+(?:day|week|month|year|night)|from\s+(?:day|week|month|year)\s+to\s+(?:day|week|month|year)|day\s+in[\s,]+day\s+out|day\s+and\s+night|night\s+and\s+day|(?:all|most|half|some|much)\s+of\s+the\s+time|half\s+the\s+time|all\s+the\s+time|(?:in|within)\s+no\s+time|for\s+the\s+time\s+being|in\s+the\s+nick\s+of\s+time|ahead\s+of\s+time|behind\s+the\s+times|a\s+month\s+of\s+sundays|(?:sunday|easter)\s+best|last-minute|(?<=\ban?\s+)last\s+minute(?=\s+(?!of\b|on\b|in\b|before\b|after\b)[a-z])|at\s+the\s+(?:very\s+)?last\s+minute(?!\s+(?:of|on|in|before|after|yesterday|today|tomorrow|last|this|\d)\b)|(?:have|has|had|having)\s+a\s+(?:good|nice|great|lovely|happy|safe)\s+(?:day|weekend|week|evening|night|morning|afternoon|time|holiday|christmas|new\s+year)|(?:wait|hang\s+on|hold\s+on|give\s+me|just)\s+(?:a|one|half\s+a)\s+(?:sec|second|minute|min|moment|mo)\b(?!\s+(?:ago|before|after|later|earlier|back)\b)|in\s+a\s+(?:sec|second|minute|min|moment|mo)\b(?!\s+(?:ago|before|after|later|earlier|back|from)\b)|(?:^|(?<=[.!?]\s*))(?:one|a)\s+(?:sec|second|minute|moment)(?=\s*,)|(?:^|(?<=[.!?]\s*)|\b(?:but|and|so|well)\s+)at\s+the\s+end\s+of\s+the\s+day(?=\s*,))/gi;

const GAME_PART =
  /(?:\b(?:at|in|during|before|after|until|till|since|by|around|through|throughout|from)\s+)?(?:\b(?:the|a)\s+)?\b(?:half[\s-]?time|full[\s-]time(?!\s+(?:job|work|staff|employee|role|position|contract)\b)|stoppage[\s-]time|injury[\s-]time|extra[\s-]time|added[\s-]time|overtime|intermission|interval(?!\s+(?:of|between|from)\b)|kick[\s-]?off|tip[\s-]?off|face[\s-]?off|(?:final|half[\s-]time|full[\s-]time|opening|first)\s+whistle|penalty\s+shoot[\s-]?out|(?:pre|post)[\s-]?(?:game|match|show|fight|race)|(?:commercial|ad|advert|advertising)\s+break|encore|curtain\s+call|(?:opening|closing)\s+(?:credits|titles|ceremony|act|scene)|(?:bottom|top)\s+of\s+the\s+(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|\d(?:st|nd|rd|th))|seventh[\s-]inning\s+stretch|(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|final|last|opening|closing|1st|2nd|3rd|4th|5th)\s+(?:over|overs|innings|inning|set|frame|round|act|scene|lap|leg|bout|heat|chukka)|(?:first|second|third|fourth|fifth|final|last|opening|closing|1st|2nd|3rd|4th|5th|\d)\s+(?:quarter|period|half|set|round|inning|innings|frame|act)\s+of\s+(?:the|a|an|his|her|their|that|this|our|its)\s+(?:[\w'’-]+\s+){0,3}?(?:game|match|fixture|bout|fight|race|show|concert|play|gig|performance|tournament|final|semi-?final|derby|contest))\b/gi;

const LABEL_OWNER = `(?:${LABEL_NOUN}|${CODE_NOUN}|line|lines|track|platform|unit|block|plot|cell|stop|stand|table|desk|court|pitch|hole|level|stage|phase|item|question|part|volume|case|lot|route|routes)`;
const LABEL = regExp(
  `\\b${LABEL_OWNER}\\s+(?:no\\.?\\s*|number\\s+|#\\s*)?(?!\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}[-/.](?:\\d{4}|\\d{2}(?!\\d)))(\\d+(?:\\s*[/.:-]\\s*\\d+)+[a-z]?)(?![\\w/:]|\\.\\d)`,
  "gi"
);

function marked(text: string, pattern: RegExp): string {
  let masked = text;
  for (const match of text.matchAll(pattern))
    masked = blankAt(masked, match.index, match.index + match[0].length);
  return masked;
}

/** Things with a title, not people: "a customer called Friday" may have phoned. */
const TITLED_THING =
  "(?:document|doc|folder|file|project|report|book|novel|film|movie|song|album|playlist|podcast|show|series|episode|campaign|presentation|deck|spreadsheet|sheet|workbook|video|course|article|newsletter|channel|group|chat|page|repo|repository|branch|product|app|brand|game|event|list|tag)";
const NAMING_RE = regExp(
  `\\b(?:named|titled|entitled|code-?named|nicknamed|dubbed|(?:sur|first\\s+|last\\s+|family\\s+|given\\s+|maiden\\s+|middle\\s+|nick|user\\s*|code\\s*|pen\\s+)name(?:\\s+(?:is|was))?|${TITLED_THING}\\s+called)\\s*:?\\s+`,
  "giu"
);
const THING_AHEAD_RE = regExp(
  `\\b(?:the|this|that|my|our|your|his|her|their)\\s+${TITLED_THING}\\s+`,
  "giu"
);
const SMALL_WORD =
  "(?:a|an|the|of|in|on|at|to|for|and|or|but|nor|with|by|from|as|vs|into|upon)";
// A city before "time" is a zone, as in "Tokyo time", not part of a title.
const TITLE_WORD = `(?:\\p{Lu}[\\p{L}\\p{N}'’&-]*(?![\\p{L}\\p{N}'’&-])(?!(?:\\s+\\p{Lu}[\\p{L}'’-]*){0,2}\\s+(?:local\\s+)?time\\b)|\\p{N}+(?:[.,:/-]\\p{N}+)*)`;
const TITLE_AT = regExp(
  `^(?:the\\s+)?${TITLE_WORD}(?:\\s+(?:${SMALL_WORD}\\s+)*${TITLE_WORD})*`,
  "u"
);
const SMALL_SPLIT = regExp(`(\\s+(?:${SMALL_WORD}\\s+)+)`, "u");
const SMALL_END = regExp(`(?:\\s+${SMALL_WORD})*\\s*$`, "u");
const OF_BETWEEN = /^\s+(?:(?:the|an?)\s+)*of\s+(?:(?:the|an?)\s+)*$/;
const WORD_AT = /^(?:the\s+)?[\p{L}\p{N}'’-]+/iu;
const PROPER_WORD = regExp(`^(?:${MONTH}|${WD})$`, "i");
const ZONE_WORD = regExp(`^(?:${ZONE_ABBREVIATION})$`, "i");

/** A capital English does not need: "The Last Seven Days", not "May 2025". */
const titleCapital = (run: string): boolean =>
  run
    .split(/\s+/)
    .some(
      (word) =>
        /^\p{Lu}\p{Ll}/u.test(word) &&
        !PROPER_WORD.test(word.replace(/['’]s$/, ""))
    );

/** The title a text starts with; it ends before a zone or a date. */
function titleAt(text: string, capitalFirst: boolean): string | undefined {
  let run = TITLE_AT.exec(text)?.[0];
  const zone = [...(run ?? "").matchAll(/\S+/g)].find((word) =>
    ZONE_WORD.test(word[0])
  );
  if (run && zone) run = run.slice(0, zone.index).replace(SMALL_END, "");
  if (!run) return undefined;
  const parts = run.split(SMALL_SPLIT);
  if (capitalFirst && !titleCapital(parts[0])) return undefined;
  let title = parts[0];
  let at = 1;
  while (
    at + 1 < parts.length &&
    (OF_BETWEEN.test(parts[at]) || titleCapital(parts[at + 1]))
  ) {
    title += parts[at] + parts[at + 1];
    at += 2;
  }
  return title;
}

/** A name after a naming word, or the title of a thing, is never a date. */
function namedTitles(text: string): string {
  const sentence = sentenceCase(text);
  const named = namedDayRanges(text);
  let masked = text;
  for (const match of text.matchAll(NAMING_RE)) {
    const from = match.index + match[0].length;
    const ahead = text.slice(from);
    const name =
      (sentence ? titleAt(ahead, false) : undefined) ??
      WORD_AT.exec(ahead)?.[0];
    const day = named.find(([start]) => start === from)?.[1] ?? 0;
    const to = Math.max(from + (name?.length ?? 0), day);
    // The naming words go too, so no shorter rule reaches past the name.
    if (to > from) masked = blankAt(masked, match.index, to);
  }
  if (!sentence) return masked;
  for (const match of text.matchAll(THING_AHEAD_RE)) {
    const from = match.index + match[0].length;
    const title = titleAt(text.slice(from), true);
    if (!title) continue;
    const to = from + title.length;
    if (named.some(([start, end]) => start < to && from < end)) continue;
    masked = blankAt(masked, match.index, to);
  }
  return masked;
}

export function maskRoles(text: string): string {
  let masked = namedDayNames(thingNames(searchedText(namedTitles(text))));
  masked = capitalNames(masked);
  masked = marked(masked, FIRST_THINGS_FIRST);
  masked = marked(masked, IDIOM);
  masked = marked(masked, GAME_PART);
  masked = marked(masked, LABEL);
  return people(masked);
}
