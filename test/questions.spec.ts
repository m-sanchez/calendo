import { describe, expect, it } from "@jest/globals";
import { read, type Question } from "../src";

/** Monday 7 December 2026, 12:00 in Paris. */
const NOW = "2026-12-07T11:00:00Z";
const ZONES = ["Europe/Paris", "Asia/Dubai", "America/New_York"];

const PARTS = ["morning", "afternoon", "evening", "night"];
const DAYS = ["yesterday", "on 3 May 2026", "last Friday", "this", "tomorrow"];
const ASKED = [
  ...PARTS.flatMap((part) =>
    DAYS.map((day) =>
      day === "this" ? `calls this ${part}` : `calls ${day} ${part}`
    )
  ),
  "calls last night",
  "texts tonight",
  "texts at night",
  "calls at lunchtime yesterday",
  "calls during business hours on 3 May 2026",
  "calls around 5 May",
  "calls around yesterday",
  "photos from around March",
  "orders from early March",
  "orders from late February",
  "texts recently",
  "calls the other day",
  "calls on 03/04/2026",
  "calls since Monday",
  "the meeting at 5",
  "calls between 14:00 and 16:30",
  "calls at 14:00 CST on 3 March 2026",
  "calls 2024",
  "calls on 31 April 2025",
  "calls this month except Sunday",
  "calls during the summer",
  "calls in the first week of May",
  "calls at the end of May"
];

const examplesIn = (question: Question): string[] =>
  [...question.text.matchAll(/For example "([^"]+)"(?: or "([^"]+)")?/g)]
    .flatMap((match) => [match[1], match[2]])
    .filter((example): example is string => Boolean(example));

describe("The example in a question fits it and reads back to what it shows", () =>
  it.each(ZONES.flatMap((zone) => ASKED.map((text) => [text, zone] as const)))(
    "%s in %s",
    (text, zone) => {
      const asked = read(text, { now: NOW, timeZone: zone });
      expect(asked.kind).toBe("question");
      if (asked.kind !== "question") return;
      expect(asked.text).not.toContain("2 December 2026");
      const examples = examplesIn(asked);
      for (const example of examples) {
        const reading = read(example, { now: NOW, timeZone: zone });
        expect([example, reading.kind]).toEqual([example, "period"]);
      }
      const suggested = asked.suggestion;
      if (suggested?.start && suggested.end && examples.length) {
        const first = read(examples[0], { now: NOW, timeZone: zone });
        expect(first.kind === "period" && [first.start, first.end]).toEqual([
          suggested.start,
          suggested.end
        ]);
      }
    }
  ));

/** Madrid: the clock skips 02:00 on 29 March 2026 and repeats it on 25 October 2026. */
const MADRID = "Europe/Madrid";
const CHANGES = ["2026-03-29T10:00:00Z", "2026-10-25T10:00:00Z"];
const HOURS: readonly (readonly [number, number])[] = [
  [6, 12],
  [22, 30],
  [0, 3],
  [1, 2],
  [2, 6],
  [2, 3],
  [3, 4],
  [23, 27]
];

describe("A suggestion across a change of the clock reads back to itself, or is not made", () =>
  it.each(
    CHANGES.flatMap((now) =>
      HOURS.flatMap((hours) =>
        ["calls this morning", "calls last night", "calls tonight"].map(
          (text) => [text, now, hours] as const
        )
      )
    )
  )("%s at %s with hours %j", (text, now, hours) => {
    const part = /morning/.test(text) ? "morning" : "night";
    const conventions = { suggestions: { dayParts: { [part]: hours } } };
    const asked = read(text, { now, timeZone: MADRID, conventions });
    expect(asked.kind === "question" && asked.reason).toBe("part-of-day");
    if (asked.kind !== "question") return;
    const suggested = asked.suggestion;
    const day = /last night/.test(text) ? -1 : 0;
    const repeated = (hour: number): boolean =>
      now.startsWith("2026-10-25") &&
      day + Math.floor(hour / 24) === 0 &&
      hour % 24 === 2;
    const skippedWhole =
      now.startsWith("2026-03-29") &&
      day + Math.floor(hours[0] / 24) === 0 &&
      hours[0] % 24 === 2 &&
      hours[1] === hours[0] + 1;
    if (hours.some(repeated) || skippedWhole) {
      expect(suggested).toBeUndefined();
      return;
    }
    expect(suggested?.start && suggested.end).toBeTruthy();
    const [example] = examplesIn(asked);
    const back = read(example, { now, timeZone: MADRID, conventions });
    expect([example, back.kind === "period" && [back.start, back.end]]).toEqual(
      [example, [suggested!.start, suggested!.end]]
    );
  }));

describe("A part of a day suggests its own hours on its own day", () =>
  it.each([
    ["errors yesterday morning", "from 06:00 to 12:00 on 6 December 2026"],
    ["errors yesterday afternoon", "from 12:00 to 18:00 on 6 December 2026"],
    [
      "errors yesterday evening",
      "between 18:00 and midnight on 6 December 2026"
    ],
    [
      "errors last night",
      "from 22:00 on 6 December 2026 to 06:00 on 7 December 2026"
    ],
    ["errors this morning", "from 06:00 to 12:00 on 7 December 2026"],
    ["errors on the morning of 3 May 2026", "from 06:00 to 12:00 on 3 May 2026"]
  ])("%s", (text, example) => {
    const asked = read(text, { now: NOW, timeZone: "Europe/Paris" });
    expect(asked).toMatchObject({ kind: "question", reason: "part-of-day" });
    expect(asked.kind === "question" && asked.text).toContain(
      `For example "${example}".`
    );
  }));
