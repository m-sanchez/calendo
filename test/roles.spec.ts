import { describe, expect, it } from "@jest/globals";
import { readText } from "./support";
import {
  CARRIERS,
  FOLLOWED,
  GAME_MOMENTS,
  GAME_PERIODS,
  GAME_ROUNDS,
  IDIOMS,
  LABELS,
  NAME_WORDS,
  PAIRED_PEOPLE,
  PLACE_LEADS,
  PLACE_WORDS,
  PEOPLE,
  SEARCHED,
  SINGLE_WORDS,
  THINGS,
  TIME_WORD_CASES,
  type Placement,
  type TimeWord
} from "./roles-cases";

const ZONE = "Europe/Paris";
const CLOCK = new Date("2026-12-07T11:00:00.000Z");
const IN_VIEW = {
  start: "2026-11-30T23:00:00.000Z",
  end: "2026-12-07T22:59:59.999Z"
};

const seen = new Map<string, string>();
const outcome = (text: string): string => {
  const known = seen.get(text);
  if (known) return known;
  const reading = readText(text, ZONE, CLOCK, IN_VIEW);
  const shown = !reading
    ? "none"
    : reading.kind === "period"
      ? `${reading.start} ${reading.end} ${reading.precision}`
      : `ask ${reading.reason}`;
  seen.set(text, shown);
  return shown;
};

/** Each word in its role gives no date; the same word as a time keeps its reading. */
function roleCases(
  words: readonly TimeWord[],
  placements: readonly Placement[]
): void {
  it.each(words.map((entry, index) => [entry.word, entry, index] as const))(
    "%s",
    (_word, entry, index) => {
      const wrong: string[] = [];
      CARRIERS.forEach((carrier, slot) => {
        const placement = placements[(index + slot) % placements.length];
        const placed = carrier(
          placement.role(entry.word, entry.time ?? entry.word)
        );
        if (outcome(placed) !== "none")
          wrong.push(`${placed} => ${outcome(placed)}`);
        if (!entry.time) return;
        const bare = placement.time(entry.time);
        const timed = carrier(bare);
        if (outcome(bare) === "none" || outcome(timed) !== outcome(bare))
          wrong.push(`${timed} => ${outcome(timed)}, alone ${outcome(bare)}`);
      });
      expect(wrong).toEqual([]);
    }
  );
}

describe("Text that is searched for or quoted is never a date", () =>
  roleCases(TIME_WORD_CASES, SEARCHED));

describe("A time word inside the name of a thing, a place or a show is never a date", () =>
  roleCases(SINGLE_WORDS, THINGS));

describe("A person named like a month, a weekday or a part of the day is never a date", () => {
  roleCases(
    NAME_WORDS.filter(({ word }) => /day$/.test(word)),
    PEOPLE
  );
  roleCases(
    NAME_WORDS.filter(({ word }) => !/day$/.test(word)),
    PAIRED_PEOPLE
  );
});

describe("A moment of a game or a show is an event, never a date", () => {
  it.each(GAME_MOMENTS.map((phrase) => [phrase] as const))("%s", (phrase) =>
    expect(
      CARRIERS.map((carrier) => carrier(phrase)).filter(
        (text) => outcome(text) !== "ask event-relative"
      )
    ).toEqual([])
  );
});

describe("Idioms and the rounds or periods of a game are never a date", () => {
  it.each(
    [...IDIOMS, ...GAME_ROUNDS, ...GAME_PERIODS].map(
      (phrase) => [phrase] as const
    )
  )("%s", (phrase) =>
    expect(
      CARRIERS.map((carrier) => carrier(phrase)).filter(
        (text) => outcome(text) !== "none"
      )
    ).toEqual([])
  );
});

describe("A label or an id with digits is never a date", () => {
  it.each(LABELS.map(([label, time]) => [label, time] as const))(
    "%s",
    (label, time) => {
      const wrong = CARRIERS.flatMap((carrier) => [
        ...(outcome(carrier(label)) === "none" ? [] : [carrier(label)]),
        ...(time &&
        (outcome(time) === "none" || outcome(carrier(time)) !== outcome(time))
          ? [carrier(time)]
          : [])
      ]);
      expect(wrong).toEqual([]);
    }
  );
});

const opening = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);
const FOLLOWERS: readonly ((time: string) => string)[] = [
  (time) => `${opening(time)} SHOW UNIQUE CUSTOMERS`,
  (time) => `${opening(time)} Karim called someone new, who?`,
  (time) => `${opening(time)} show all orders`
];

describe("An expression keeps its reading at the start of a sentence, whatever follows it", () => {
  // An opening "Now" is a discourse word, not the clock.
  const read = [
    ...new Set(TIME_WORD_CASES.map(({ time }) => time ?? "").filter(Boolean))
  ].filter((time) => time !== "now" && outcome(time).startsWith("2"));
  it("covers every expression the generated tests read", () =>
    expect(read.length).toBeGreaterThan(100));
  it.each([...new Set([...read, ...FOLLOWED])].map((time) => [time] as const))(
    "%s",
    (time) =>
      expect(
        FOLLOWERS.map((follow) => follow(time)).filter(
          (text) => outcome(text) !== outcome(time)
        )
      ).toEqual([])
  );
});

describe("Each role still lets a real date beside it be read", () => {
  it.each([
    ["the Christmas Island address on 3 May 2026", "2026-05-02T22:00:00.000Z"],
    ["texts containing Friday sent last week", "2026-11-29T23:00:00.000Z"],
    ["calls with May last week", "2026-11-29T23:00:00.000Z"],
    ["her season ticket bought yesterday", "2026-12-05T23:00:00.000Z"],
    [
      "once in a blue moon he calls, show 2 March 2026",
      "2026-03-01T23:00:00.000Z"
    ],
    ["the q1 report from last week", "2026-11-29T23:00:00.000Z"],
    ["texts from Dawn yesterday", "2026-12-05T23:00:00.000Z"],
    ["at halftime on 6 May 2026", "2026-05-05T22:00:00.000Z"]
  ])("%s", (text, start) => {
    const reading = readText(text, ZONE, CLOCK, IN_VIEW);
    expect(reading?.kind === "period" && reading.start).toBe(start);
  });
});

describe("A month or a weekday inside a capitalised place name is never a date", () => {
  const named = NAME_WORDS.filter(({ time }) =>
    /^(?:in|last) /.test(time ?? "")
  );
  it.each(named.map((entry, index) => [entry.word, entry, index] as const))(
    "%s",
    (_word, entry, index) => {
      const wrong: string[] = [];
      PLACE_WORDS.forEach((place, at) =>
        PLACE_LEADS.forEach((lead, slot) => {
          const carrier = CARRIERS[(index + at + slot) % CARRIERS.length];
          const text = carrier(`${lead} ${entry.word} ${place}`);
          if (outcome(text) !== "none")
            wrong.push(`${text} => ${outcome(text)}`);
        })
      );
      const time = entry.time ?? "";
      for (const carrier of CARRIERS)
        if (
          outcome(time) === "none" ||
          outcome(carrier(time)) !== outcome(time)
        )
          wrong.push(`${carrier(time)} => ${outcome(carrier(time))}`);
      expect(wrong).toEqual([]);
    }
  );
});
