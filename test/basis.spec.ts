import { describe, expect, it } from "@jest/globals";
import { read } from "../src";

/** Monday 7 December 2026, 12:00 in Paris. */
const options = { now: "2026-12-07T11:00:00Z", timeZone: "Europe/Paris" };

describe("Every period says whether it was read as written, counted from now or inferred", () => {
  it.each([
    ["sales last week", "relative", "weeks start on Monday"],
    [
      "calls this Friday",
      "relative",
      "the day of the current week, weeks start on Monday"
    ],
    ["orders next week", "relative", "weeks start on Monday"],
    [
      "texts on Friday next week",
      "relative",
      "that day of the Monday to Sunday week named"
    ],
    ["logins yesterday", "relative", "counted from now"],
    ["calls on 2 December 2026", "explicit", "as written"],
    ["refunds in 2025", "explicit", "as written"],
    ["calls on 2 December", "inferred", "no year was given, so 2026 is used"]
  ])("%s is %s, with its rule as before", (text, basis, rule) => {
    const reading = read(text, options);
    expect(
      reading.kind === "period" ? [reading.basis, reading.rule] : reading.kind
    ).toEqual([basis, rule]);
  });

  it("next with a weekday asks which one, so it has no period and no basis", () => {
    expect(read("calls next Friday", options)).toMatchObject({
      kind: "question",
      reason: "next-weekday"
    });
  });
});
