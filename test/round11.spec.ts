import { describe, expect, it } from "@jest/globals";
import moment from "moment-timezone";
import { readText, type Answer } from "./support";

const ZONE = "Europe/Paris";
const MONDAY = {
  clock: new Date("2026-12-07T11:00:00.000Z"),
  inView: { start: "2026-11-30T23:00:00.000Z", end: "2026-12-07T22:59:59.999Z" }
};
const THURSDAY = {
  clock: new Date("2026-10-15T14:45:00.000Z"),
  inView: { start: "2026-10-08T22:00:00.000Z", end: "2026-10-15T21:59:59.999Z" }
};
type At = typeof MONDAY;
const CLOCKS = [MONDAY, THURSDAY] as const;

const read = (text: string, at: At = MONDAY): Answer | undefined =>
  readText(text, ZONE, at.clock, at.inView);

const local = (text: string): string =>
  moment
    .tz(
      text,
      ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD HH:mm", "YYYY-MM-DD"],
      true,
      ZONE
    )
    .toISOString();

const shown = (text: string, at: At = MONDAY): string => {
  const reading = read(text, at);
  if (!reading) return "none";
  return reading.kind === "period"
    ? `${reading.start} ${reading.end} ${reading.precision}`
    : `ask ${reading.reason}`;
};

const span = (from: string, to: string, precision: string): string =>
  `${local(from)} ${local(to)} ${precision}`;

/** Sentences whose reading is not the one wanted, with what they read as. */
const misread = (
  cases: readonly (readonly [string, string])[],
  at: At = MONDAY
): string[] =>
  cases
    .map(([text, want]) => [text, want, shown(text, at)])
    .filter(([, want, got]) => want !== got)
    .map(([text, want, got]) => `${text}: wanted ${want}, read ${got}`);

const CARRIERS: readonly ((time: string) => string)[] = [
  (time) => `orders ${time}`,
  (time) => `Which tickets were opened ${time}?`,
  (time) => `${time}: list the failed payments`,
  (time) => `show me the server errors ${time} please`,
  (time) => `How many parcels went out ${time}?`,
  (time) => `${time}, any refunds?`,
  (time) => `export the meeting notes ${time} as a pdf`,
  (time) => `did anyone log in ${time}`
];
const carried = (index: number, time: string): string =>
  CARRIERS[index % CARRIERS.length](time);

const nextDay = (day: string): string =>
  moment.tz(day, ZONE).add(1, "day").format("YYYY-MM-DD");

describe("A clock range after a day written in digits ends at the second clock", () => {
  const days = ["2026-11-23", "2026-10-04", "2025-02-28", "2026-12-07"];
  const pairs = [
    ["07:30", "09:00"],
    ["13:15", "14:15"],
    ["20:00", "22:00"],
    ["00:05", "06:40"],
    ["16:45", "17:10"],
    ["09:00", "17:00"]
  ] as const;
  const joiners = [
    "-",
    " - ",
    "–",
    " to ",
    " until ",
    " til ",
    " till ",
    " through ",
    " thru "
  ];
  it.each(joiners.map((joiner) => [joiner] as const))(
    "joined by %p",
    (joiner) => {
      let index = 0;
      const cases: [string, string][] = [];
      for (const day of days)
        for (const [first, last] of pairs)
          for (const lead of ["", "from ", "on "])
            cases.push([
              carried(index++, `${lead}${day} ${first}${joiner}${last}`),
              span(`${day} ${first}`, `${day} ${last}`, "minute")
            ]);
      for (const at of CLOCKS) expect(misread(cases, at)).toEqual([]);
    }
  );

  it("between the first clock and the second", () => {
    const cases = days.flatMap((day, index) =>
      pairs.map(
        ([first, last]) =>
          [
            carried(index, `between ${day} ${first} and ${last}`),
            span(`${day} ${first}`, `${day} ${last}`, "minute")
          ] as const
      )
    );
    expect(misread(cases)).toEqual([]);
  });

  it("an end earlier than the start is on the next day, as in any clock range", () => {
    const cases = days.flatMap((day, index) =>
      [
        ["22:00", "02:00"],
        ["23:30", "00:15"],
        ["18:45", "07:00"]
      ].map(
        ([first, last]) =>
          [
            carried(index, `${day} ${first}-${last}`),
            span(`${day} ${first}`, `${nextDay(day)} ${last}`, "minute")
          ] as const
      )
    );
    expect(misread(cases)).toEqual([]);
  });

  it("both ends written with their day stop at the start of the second minute", () => {
    const cases = days.flatMap((day, index) =>
      pairs.flatMap(([first, last]) => [
        [
          carried(index, `from ${day} ${first} to ${day} ${last}`),
          span(`${day} ${first}`, `${day} ${last}`, "minute")
        ] as const,
        [
          carried(index + 1, `between ${day}T${first} and ${day}T${last}`),
          span(`${day} ${first}`, `${day} ${last}`, "minute")
        ] as const
      ])
    );
    expect(misread(cases)).toEqual([]);
  });

  it("an end written to the second or with a zone is an exact instant, and stays included", () => {
    const cases = days.flatMap((day, index) =>
      pairs.flatMap(([first, last]) => [
        [
          carried(index, `${day} ${first}:00-${last}:30`),
          span(`${day} ${first}:00`, `${day} ${last}:31`, "second")
        ] as const,
        [
          carried(index + 1, `from ${day}T${first}Z to ${day}T${last}Z`),
          `${moment.utc(`${day} ${first}`, "YYYY-MM-DD HH:mm").toISOString()} ${moment
            .utc(`${day} ${last}`, "YYYY-MM-DD HH:mm")
            .add(1, "minute")
            .toISOString()} minute`
        ] as const
      ])
    );
    expect(misread(cases)).toEqual([]);
  });
});
