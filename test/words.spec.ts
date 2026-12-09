import { describe, expect, it } from "@jest/globals";
import { TIME_WORDS, type TimeWordDecision } from "../src/lexicon";
import { readText } from "./support";

const ZONE = "Europe/Paris";
/** Monday 7 December 2026, 12:00 in Paris, with 1 to 7 December in view. */
const CLOCK = new Date("2026-12-07T11:00:00.000Z");
const IN_VIEW = {
  start: "2026-11-30T23:00:00.000Z",
  end: "2026-12-07T22:59:59.999Z"
};

const outcome = (text: string): string => {
  const reading = readText(text, ZONE, CLOCK, IN_VIEW);
  if (!reading) return "none";
  if (reading.kind === "question") return `ask ${reading.reason}`;
  return `${reading.start} ${reading.end ?? ""} ${reading.precision ?? ""}`;
};

const CARRIERS: readonly ((time: string) => string)[] = [
  (time) => `calls ${time}`,
  (time) => `Show me his texts ${time}.`,
  (time) => `${time}, which cells did the phone use?`,
  (time) => `Which numbers did Bruno ring ${time}?`,
  (time) => `${time}: how many messages came in?`,
  (time) => `Was the handset online ${time}?`
];

type Frame = (word: string) => string;
const SINGULAR_FRAMES: readonly Frame[] = [
  (word) => `last ${word}`,
  (word) => `this ${word}`,
  (word) => `next ${word}`,
  (word) => `the first ${word} of 2025`
];
const PLURAL_FRAMES: readonly Frame[] = [
  (word) => `the past 2 ${word}`,
  (word) => `2 ${word} ago`
];
const ALONE: Frame = (word) => word;

const pluralWord = (word: string): boolean => {
  const last = word.split(/[\s-]+/).pop() ?? word;
  return /(?:[^s]s|ies|ia)$/.test(last) && !/(?:mas|us|as)$/.test(last);
};
const framesOf = (word: string): readonly Frame[] =>
  pluralWord(word) ? PLURAL_FRAMES : SINGULAR_FRAMES;
const pluralOf = (word: string): string =>
  word === "half" ? "halves" : `${word}s`;

const entries = (
  kind: TimeWordDecision["kind"]
): [string, TimeWordDecision][] =>
  [...TIME_WORDS].filter(([, decision]) => decision.kind === kind);

const DAY_WORDS = /^(?:yesterday|today|tomorrow|tonight|christmas)$/;

describe("Every word of the list ends in its decision", () => {
  it.each(entries("unit").concat(entries("read")))(
    "%s reads as its unit or word",
    (word, decision) => {
      if (decision.kind !== "unit" && decision.kind !== "read") return;
      const as =
        pluralWord(word) && !pluralWord(decision.as)
          ? pluralOf(decision.as)
          : decision.as;
      const frames = DAY_WORDS.test(decision.as) ? [ALONE] : framesOf(word);
      for (const frame of frames)
        for (const carrier of CARRIERS) {
          const said = outcome(carrier(frame(word)));
          expect(said).toBe(outcome(carrier(frame(as))));
          if (frame !== ALONE) expect(said).not.toBe("none");
        }
    }
  );

  it.each(entries("ask"))("%s asks its question", (word, decision) => {
    if (decision.kind !== "ask") return;
    const late =
      decision.reason === "vague-period" || decision.reason === "from-when";
    const frames = late
      ? [ALONE]
      : [...framesOf(word), ...(decision.alone ? [ALONE] : [])];
    for (const frame of frames)
      for (const carrier of CARRIERS)
        expect(outcome(carrier(frame(word)))).toMatch(/^ask (?!unread)/);
  });

  it.each(
    entries("ask").filter(
      ([, decision]) => decision.kind === "ask" && decision.alone
    )
  )("%s alone asks with its own reason", (word, decision) => {
    if (decision.kind !== "ask") return;
    const reading = readText(`calls ${word}`, ZONE, CLOCK, IN_VIEW);
    expect(reading?.kind).toBe("question");
  });

  it.each(entries("named"))(
    "%s reads through the named days, and asks without them",
    (word, decision) => {
      if (decision.kind !== "named") return;
      const frames: readonly Frame[] = [
        ...(decision.alone ? [ALONE] : []),
        (said) => `last ${said}`,
        (said) => `this ${said}`,
        (said) => `next ${said}`
      ];
      for (const frame of frames)
        for (const carrier of CARRIERS) {
          expect(outcome(carrier(frame(word)))).toMatch(/^(?!none|ask unread)/);
          const without = readText(carrier(frame(word)), ZONE, CLOCK, IN_VIEW, {
            namedDays: []
          });
          expect(without?.kind).toBe("question");
        }
    }
  );

  it.each(entries("now"))("%s is the request clock", (word) => {
    for (const carrier of CARRIERS.slice(0, 2))
      expect(outcome(carrier(word))).toBe(
        "2026-12-07T11:00:00.000Z 2026-12-07T11:01:00.000Z minute"
      );
  });

  it.each(entries("none"))("%s is not a period", (word) => {
    expect(outcome(`calls ${word}`)).toBe("none");
    expect(outcome(`calls ${word} last week`)).toBe(outcome("calls last week"));
  });
});

describe("A unit word the list does not know is asked about, never dropped", () => {
  const unknown = [
    "glorp",
    "lustrumoid",
    "zorbit",
    "fleem",
    "snarg",
    "quintal"
  ];
  const frames: readonly Frame[] = [
    (word) => `in the first ${word} of 2025`,
    (word) => `the second ${word} of last year`,
    (word) => `2 ${word}s ago`,
    (word) => `in the last ${word}`,
    (word) => `for the next ${word}`
  ];
  for (const word of unknown)
    for (const frame of frames)
      it(`${frame(word)} asks which period`, () => {
        for (const carrier of CARRIERS)
          expect(outcome(carrier(frame(word)))).toBe("ask vague-period");
      });
  it.each([
    "the first call of 2025",
    "the last message of 2025",
    "2 contacts ago",
    "in the last address",
    "who was his last contact"
  ])("%s raises no question about a period", (text) => {
    expect(outcome(text)).not.toBe("ask vague-period");
  });
});

describe("Words of the list used as ordinary words stay out of the date", () => {
  it.each([
    ["he lent her money yesterday", "calls yesterday"],
    ["Good morning, calls yesterday?", "calls yesterday"],
    ["is his phone up to date?", "none"],
    ["his previously saved contacts", "none"],
    ["now list his contacts", "none"],
    ["the terms of his contract last week", "calls last week"]
  ])("%s", (text, same) => {
    expect(outcome(text)).toBe(same === "none" ? "none" : outcome(same));
  });
});
