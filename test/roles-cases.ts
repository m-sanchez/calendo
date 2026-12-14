import { DEFAULT_NAMED_DAYS } from "../src";
import { TIME_WORDS } from "../src/lexicon";

/** A word of the lexicon with a phrase that uses it as a time. */
export interface TimeWord {
  readonly word: string;
  readonly time?: string;
}

const PLURAL_UNIT = /(?:s|halves)$/i;

function timeForm(word: string): string | undefined {
  const decision = TIME_WORDS.get(word);
  if (!decision) return undefined;
  switch (decision.kind) {
    case "none":
      return undefined;
    case "now":
      return word;
    case "unit":
      return PLURAL_UNIT.test(word) ? `the last 3 ${word}` : `last ${word}`;
    case "read":
      if (/^(?:yesterday|today|tomorrow|tonight|right now)$/.test(decision.as))
        return word;
      if (/^(?:christmas|small hours)$/.test(decision.as))
        return `in the ${word}`;
      return PLURAL_UNIT.test(decision.as)
        ? `the last 3 ${word}`
        : `last ${word}`;
    case "ask":
    case "named":
      return decision.alone ? word : `last ${word}`;
  }
}

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday"
];
const MONTHS = [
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

/** Every time word of the lexicon, and the day, month and code words beside it. */
export const TIME_WORD_CASES: readonly TimeWord[] = [
  ...[...TIME_WORDS.keys()].map((word) => ({ word, time: timeForm(word) })),
  ...WEEKDAYS.map((word) => ({ word, time: `last ${word}` })),
  ..."mon tue tues wed thu thurs fri sat sun"
    .split(" ")
    .map((word) => ({ word, time: `last ${word}` })),
  ...MONTHS.map((word) => ({ word, time: `in ${word} 2025` })),
  ..."jan feb mar apr jun jul aug sep sept oct nov dec"
    .split(" ")
    .map((word) => ({ word, time: `in ${word} 2025` })),
  ..."today yesterday tomorrow yday tmrw 2day 2moro"
    .split(" ")
    .map((word) => ({ word, time: word })),
  { word: "noon", time: "yesterday at noon" },
  { word: "midnight", time: "from midnight to 2am yesterday" },
  ...["Q1", "Q2", "Q3", "Q4", "H1", "H2"].map((word) => ({
    word,
    time: `${word} 2025`
  })),
  { word: "2024", time: "in 2024" },
  ...DEFAULT_NAMED_DAYS.flatMap((day) => day.names).map((word) => ({
    word,
    time: `on ${word} 2025`
  }))
];

/** The time words that stand alone as one word, for a name or a thing. */
export const SINGLE_WORDS: readonly TimeWord[] = TIME_WORD_CASES.filter(
  ({ word }) => !/[\s-]/.test(word)
);

/** Words that are also given names. */
export const NAME_WORDS: readonly TimeWord[] = [
  ...MONTHS.map((word) => ({ word, time: `in ${word} 2025` })),
  ...WEEKDAYS.map((word) => ({ word, time: `last ${word}` })),
  { word: "Dawn", time: "at dawn yesterday" },
  { word: "Dusk", time: "at dusk yesterday" },
  { word: "Noon", time: "yesterday at noon" },
  { word: "Summer", time: "last summer" },
  { word: "Autumn", time: "last autumn" },
  { word: "Winter", time: "last winter" },
  { word: "Eve", time: "on Christmas Eve 2025" }
];

const capital = (word: string): string =>
  word.charAt(0).toUpperCase() + word.slice(1);

/** One way of placing a word in a role, and the same phrase with the word as a time. */
export interface Placement {
  readonly role: (word: string, time: string) => string;
  readonly time: (time: string) => string;
}

export const SEARCHED: readonly Placement[] = [
  { role: (_w, t) => `texts containing ${t}`, time: (t) => `texts ${t}` },
  { role: (_w, t) => `notes mentioning ${t}`, time: (t) => `notes ${t}` },
  {
    role: (_w, t) => `messages with the phrase ${t}`,
    time: (t) => `messages ${t}`
  },
  { role: (_w, t) => `sms that literally say ${t}`, time: (t) => `sms ${t}` },
  { role: (_w, t) => `chats with the words ${t}`, time: (t) => `chats ${t}` },
  { role: (_w, t) => `emails saying ${t}`, time: (t) => `emails ${t}` },
  {
    role: (_w, t) => `posts with "${t}" in them`,
    time: (t) => `posts ${t}`
  },
  {
    role: (_w, t) => `${t} exact match in her texts`,
    time: (t) => `her texts ${t}`
  }
];

export const THINGS: readonly Placement[] = [
  { role: (w) => `the ${w} costume`, time: (t) => `texts ${t}` },
  { role: (w) => `the ${w} report`, time: (t) => `texts ${t}` },
  { role: (w) => `her ${w} ticket`, time: (t) => `texts ${t}` },
  { role: (w) => `a ${w} pass`, time: (t) => `texts ${t}` },
  { role: (w) => `the ${capital(w)} Show`, time: (t) => `texts ${t}` },
  { role: (w) => `the ${capital(w)} Island`, time: (t) => `texts ${t}` },
  { role: (w) => `the ${w} newsletter`, time: (t) => `texts ${t}` },
  { role: (w) => `the ${w} market`, time: (t) => `texts ${t}` }
];

export const PEOPLE: readonly Placement[] = [
  { role: (w) => `texts sent to ${w}`, time: (t) => `texts sent ${t}` },
  { role: (w) => `calls with ${w}`, time: (t) => `calls ${t}` },
  {
    role: (w) => `a message from ${w} about the car`,
    time: (t) => `a message about the car ${t}`
  },
  { role: (w) => `the messages ${w} sent`, time: (t) => `the messages ${t}` }
];

/** Beside another name a month is a person; a weekday stays a time there. */
export const PAIRED_PEOPLE: readonly Placement[] = [
  ...PEOPLE,
  {
    role: (w) => `texts between Karim and ${w}`,
    time: (t) => `texts from Karim ${t}`
  },
  { role: (w) => `${w} and Karim chatting`, time: (t) => `chatting ${t}` }
];

/** Sayings that hold a time word and name no time. */
export const IDIOMS: readonly string[] = [
  "first things first",
  "once in a blue moon",
  "on and off",
  "now and then",
  "every now and again",
  "from time to time",
  "time and again",
  "day in day out",
  "day and night",
  "night and day",
  "most of the time",
  "half the time",
  "all the time",
  "in no time",
  "for the time being",
  "a month of Sundays",
  "in his Sunday best",
  "day after day",
  "week after week",
  "year after year",
  "with a last-minute change",
  "at the last minute",
  "have a good weekend",
  "wait a minute",
  "hang on a sec",
  "give me a second"
];

/** Labels and ids with digits, and the same digits where they are a date. */
export const LABELS: readonly (readonly [string, string | undefined])[] = [
  ["on bus route 12/5", "texts on 12/5"],
  ["on build 4.2.1", undefined],
  ["for ticket 3051", undefined],
  ["on line 3/4", "texts on 3/4"],
  ["at gate 12-05", "texts on 12-05"],
  ["on version 2024.1", undefined],
  ["in case 11/2025", undefined],
  ["at platform 9/10", "texts on 9/10"],
  ["for item 3.4", undefined],
  ["on flight 1230", undefined]
];

/** Moments of a game, a match or a show. */
export const GAME_MOMENTS: readonly string[] = [
  "at full time",
  "after the final whistle",
  "at kick-off"
];

/** Periods of a game, a match or a show. */
export const GAME_PERIODS: readonly string[] = [
  "at halftime",
  "at half-time",
  "in stoppage time",
  "in injury time",
  "in extra time",
  "during the intermission",
  "during the interval",
  "in the first over",
  "in the second innings",
  "during the commercial break",
  "in the bottom of the ninth",
  "during the pre-game show"
];

/** Rounds and sets that may count other things than a game. */
export const GAME_ROUNDS: readonly string[] = [
  "in the final round",
  "in the first round of calls",
  "in the second set"
];

/** Expressions that keep their reading whatever words follow them. */
export const FOLLOWED: readonly string[] = [
  "thisweek up to now",
  "12..14 feb 2025",
  "Q2 2025",
  "the other day",
  "yesterday",
  "today",
  "last week",
  "this month",
  "3 days ago",
  "a year ago today",
  "on 6 May 2026",
  "2026-05-06",
  "13/05/2026",
  "between Apr 20 and Apr 26 2026",
  "from 1 May to 5 May 2026",
  "the week before last",
  "the last 24 hours",
  "since 3 May",
  "from 9am to 1pm yesterday",
  "noon yesterday",
  "this time yesterday",
  "Q3 last year",
  "H1 2026",
  "week 23 of 2026",
  "the first Monday of May 2026",
  "the 3rd of last month",
  "last night at 11pm",
  "the 2010s",
  "in '24",
  "2025-11",
  "Halloween",
  "Christmas Day 2025",
  "last Friday",
  "in May 2025",
  "at Christmas",
  "this weekend",
  "next Friday",
  "around March",
  "this morning"
];

/** Sentences that hold a placed phrase. */
export const CARRIERS: readonly ((phrase: string) => string)[] = [
  (phrase) => phrase,
  (phrase) => `Show me ${phrase}.`,
  (phrase) => `${phrase}, who sent them?`,
  (phrase) => `pull ${phrase} please`,
  (phrase) => `Any ${phrase}?`,
  (phrase) => `how many ${phrase} were there`
];

export const PLACE_WORDS: readonly string[] = [
  "Hill",
  "Street",
  "Road",
  "Lane",
  "Park",
  "Avenue",
  "Square",
  "Bridge",
  "Island"
];
export const PLACE_LEADS: readonly string[] = ["in", "at", "near", "from"];
