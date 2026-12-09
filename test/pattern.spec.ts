import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import { TRIMMING, TrimmedRegExp, regExp } from "../src/pattern";

const WORDS = [
  "mon",
  "monday",
  "Tue",
  "last",
  "next",
  "week",
  "day",
  "of",
  "the",
  "jan",
  "March",
  "1st",
  "2026",
  "ago",
  "before",
  "after",
  "and",
  "to",
  "ſun",
  "’s"
];

/** A small seeded generator, so a failure can be run again. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function patternFrom(next: () => number): string {
  let groups = 0;
  const pick = <T>(items: readonly T[]): T =>
    items[Math.floor(next() * items.length)];
  const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const alternation = (depth: number): string =>
    Array.from({ length: 1 + Math.floor(next() * 3) }, () =>
      sequence(depth)
    ).join("|");
  const sequence = (depth: number): string =>
    Array.from({ length: 1 + Math.floor(next() * 3) }, () => term(depth)).join(
      pick(["", "\\s+", "\\s*", " "])
    );
  const atom = (depth: number): string => {
    const roll = next();
    if (depth > 2 || roll < 0.45) return escape(pick(WORDS));
    if (roll < 0.55)
      return pick([
        "\\d{1,2}",
        "\\d",
        "[0-9]",
        "[ap]",
        "\\w+",
        ".",
        "[\\s-]",
        "\\b"
      ]);
    const inner = alternation(depth + 1);
    const kind = pick([
      "(?:",
      "(?:",
      "(",
      "(?<g>",
      "(?=",
      "(?!",
      "(?<=",
      "(?<!"
    ]);
    return kind === "(?<g>" ? `(?<g${groups++}>${inner})` : `${kind}${inner})`;
  };
  const term = (depth: number): string => {
    const made = atom(depth);
    if (made === "\\b" || made.startsWith("(?=") || made.startsWith("(?!"))
      return made;
    if (made.startsWith("(?<=") || made.startsWith("(?<!")) return made;
    return (
      made +
      (next() < 0.35 ? pick(["?", "*", "+", "{0,2}", "{1,2}", "??", "+?"]) : "")
    );
  };
  return alternation(0);
}

function subjectFrom(next: () => number): string {
  const words = Array.from({ length: Math.floor(next() * 9) }, () => {
    const word = WORDS[Math.floor(next() * WORDS.length)];
    return next() < 0.2 ? word.toUpperCase() : word;
  });
  return words.join(next() < 0.5 ? " " : " - ");
}

function everything(re: RegExp, text: string): string {
  const copy = (made: RegExp) => {
    made.lastIndex = 0;
    return made;
  };
  return JSON.stringify([
    text.replace(
      copy(re),
      (...args) => `<${JSON.stringify(args.slice(0, -2))}>`
    ),
    text.match(copy(re)),
    re.global
      ? [...text.matchAll(copy(re))].map((m) => [m.index, [...m], m.groups])
      : null,
    text.split(copy(re)),
    text.search(copy(re)),
    copy(re).test(text),
    copy(re).exec(text),
    re.lastIndex
  ]);
}

describe("a trimmed pattern matches like the whole pattern", () => {
  const settings = { ...TRIMMING };
  // Every copy stays trimmed and every group is parsed when needed, so that is what is compared.
  beforeAll(() => {
    TRIMMING.wholeUpTo = 0;
    TRIMMING.lazyFrom = 1;
  });
  afterAll(() => {
    Object.assign(TRIMMING, settings);
  });

  it("on generated patterns and texts", () => {
    const next = random(20261209);
    let compared = 0;
    for (let round = 0; round < 400; round++) {
      const source = patternFrom(next);
      for (const flags of ["g", "gi", "i", "giu", "gy", ""]) {
        let native: RegExp;
        try {
          native = new RegExp(source, flags);
        } catch {
          continue;
        }
        const trimmed = new TrimmedRegExp(source, flags);
        for (let text = 0; text < 8; text++) {
          const subject = subjectFrom(next);
          expect([
            source,
            flags,
            subject,
            everything(trimmed, subject)
          ]).toEqual([source, flags, subject, everything(native, subject)]);
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(10000);
  });

  it("keeps the numbers and names of the groups it leaves out", () => {
    const source = "(?:(?<a>jan)(\\d)|(?<b>feb)(x)?|(mar))\\s*(?<c>\\d+)";
    const trimmed = new TrimmedRegExp(source, "i");
    const native = new RegExp(source, "i");
    for (const text of ["mar 12", "MAR12", "jan5 7", "feb 3", "nothing"]) {
      const found = trimmed.exec(text);
      expect(found && [...found]).toEqual(
        native.exec(text) && [...native.exec(text)!]
      );
      expect(found?.groups).toEqual(native.exec(text)?.groups);
    }
  });

  it("keeps lastIndex as a global or sticky pattern does", () => {
    const source = "(?:monday|tuesday|wednesday)\\s+\\d+";
    for (const flags of ["g", "y", "gy", ""]) {
      const trimmed = new TrimmedRegExp(source, flags);
      const native = new RegExp(source, flags);
      for (const start of [0, 3, 7, 40]) {
        trimmed.lastIndex = start;
        native.lastIndex = start;
        const text = "monday 1, tuesday 22";
        expect(trimmed.exec(text)?.index).toBe(native.exec(text)?.index);
        expect(trimmed.lastIndex).toBe(native.lastIndex);
        expect(trimmed.exec("no days here")).toBe(native.exec("no days here"));
        expect(trimmed.lastIndex).toBe(native.lastIndex);
      }
    }
  });

  it("shows its whole source and flags", () => {
    const source = "(?:january|february)\\s+(?<day>\\d{1,2})";
    const whole = new TrimmedRegExp(source, "gi");
    expect(whole.source).toBe(source);
    expect(whole.flags).toBe("gi");
    expect(String(whole)).toBe(`/${source}/gi`);
  });

  it("trims large patterns and leaves small ones as they are", () => {
    const large = `(?:${Array.from({ length: 80 }, (_, i) => `word${i}`).join("|")})`;
    expect(regExp(large, "gi")).toBeInstanceOf(TrimmedRegExp);
    expect(regExp("(?:mon|tue)day", "i")).not.toBeInstanceOf(TrimmedRegExp);
    expect(regExp(`${large}\\1`, "i")).not.toBeInstanceOf(TrimmedRegExp);
    expect(() => regExp(`${large}(`, "i").test("word1")).toThrow(SyntaxError);
  });
});
