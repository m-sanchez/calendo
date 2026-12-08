import { expect } from "@jest/globals";
import {
  read,
  type ConventionsInput,
  type Period,
  type Question
} from "../src";

/** A range in view as the carried specs write it, with an inclusive end. */
export interface ContextRange {
  readonly start: string;
  readonly end: string;
}

export function readText(
  text: string,
  timeZone: string,
  now: Date,
  context?: ContextRange,
  conventions?: ConventionsInput
): Period | Question | undefined {
  const reading = read(text, {
    now,
    timeZone,
    ...(context
      ? {
          context: {
            start: context.start,
            end: new Date(Date.parse(context.end) + 1).toISOString()
          }
        }
      : {}),
    ...(conventions ? { conventions } : {})
  });
  return reading.kind === "none" ? undefined : reading;
}

/** The readings a question names: exact ones as options, the others quoted in its text. */
export function expectChoices(
  question: Question,
  expected: readonly string[]
): void {
  const labels = question.options.map((option) => option.label);
  expect(labels).toEqual(expected.filter((choice) => labels.includes(choice)));
  for (const choice of expected)
    if (!labels.includes(choice))
      expect(question.text).toContain(`"${choice}"`);
}

export type Answer = Period | Question;
