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
      [
        "YYYY-MM-DD HH:mm:ss.SSS",
        "YYYY-MM-DD HH:mm:ss",
        "YYYY-MM-DD HH:mm",
        "YYYY-MM-DD"
      ],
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

const dayOf = (at: At, days: number): string =>
  moment.tz(at.clock, ZONE).add(days, "days").format("YYYY-MM-DD");
const plusDays = (day: string, count: number): string =>
  moment.tz(day, "YYYY-MM-DD", ZONE).add(count, "days").format("YYYY-MM-DD");
const daySpan = (day: string): string => span(day, plusDays(day, 1), "day");
const hoursBack = (at: At, hours: number): string => {
  const minute = moment.tz(at.clock, ZONE).subtract(hours, "hours");
  return `${minute.toISOString()} ${minute.add(1, "minute").toISOString()} minute`;
};

describe("From before a record source is not an anchor", () => {
  const counts: readonly (readonly [string, (at: At) => string])[] = [
    ["4 days ago", (at) => daySpan(dayOf(at, -4))],
    ["2 dys ago", (at) => daySpan(dayOf(at, -2))],
    ["3 weeks ago", (at) => daySpan(dayOf(at, -21))],
    ["a week ago", (at) => daySpan(dayOf(at, -7))],
    ["10 days back", (at) => daySpan(dayOf(at, -10))],
    ["yesterday", (at) => daySpan(dayOf(at, -1))],
    ["2 hours ago", (at) => hoursBack(at, 2)]
  ];
  const sources = [
    "his work SIM",
    "that handset",
    "her phone",
    "the number",
    "his line",
    "this device",
    "her account",
    "the IMEI",
    "his tablet",
    "the laptop",
    "the burner",
    "Lina's work phone",
    "her old sim card"
  ];
  const leads = [
    "texts to Lina",
    "anything",
    "calls",
    "logins",
    "which towers did he hit"
  ];

  it("reads the count whether the source comes before or after it", () => {
    for (const at of CLOCKS)
      counts.forEach(([count, want], index) =>
        sources.forEach((source, turn) => {
          const lead = leads[(index + turn) % leads.length];
          for (const text of [
            `${lead} ${count} from ${source}`,
            `${lead} from ${source} ${count}`
          ])
            expect([text, shown(text, at)]).toEqual([text, want(at)]);
        })
      );
  });

  it("the examples", () => {
    expect(shown("texts to Lina 4 days ago from his work SIM")).toBe(
      daySpan("2026-12-03")
    );
    expect(shown("anything 2 dys ago from that handset")).toBe(
      daySpan("2026-12-05")
    );
  });

  it("keeps the date that follows the source", () => {
    expect(shown("texts from my old phone on 3 May")).toBe(
      daySpan("2026-05-03")
    );
    expect(shown("calls from Omar's phone yesterday")).toBe(
      daySpan("2026-12-06")
    );
    expect(shown("texts from the start of the week")).toBe(
      daySpan("2026-12-07")
    );
  });
});

describe("Hours or minutes back from a clock time or now are a window ending there", () => {
  const lengths: readonly (readonly [string, number])[] = [
    ["36h", 36 * 60],
    ["12hrs", 12 * 60],
    ["90 mins", 90],
    ["three hours", 180],
    ["an hour", 60],
    ["45 minutes", 45],
    ["2 hours", 120]
  ];
  const anchors: readonly (readonly [string, (at: At) => moment.Moment])[] = [
    ["now", (at) => moment.tz(at.clock, ZONE)],
    ["8pm yesterday", (at) => moment.tz(`${dayOf(at, -1)} 20:00`, ZONE)],
    ["09:30 today", (at) => moment.tz(`${dayOf(at, 0)} 09:30`, ZONE)],
    ["noon yesterday", (at) => moment.tz(`${dayOf(at, -1)} 12:00`, ZONE)],
    ["yesterday at 18:45", (at) => moment.tz(`${dayOf(at, -1)} 18:45`, ZONE)]
  ];
  const backs = ["back from", "counting back from", "counted back from"];
  const frames: readonly ((said: string) => string)[] = [
    (said) => `${said}, list what she dialled`,
    (said) => `who called him ${said}`,
    (said) => `texts ${said}`
  ];

  it("reads from that length before the anchor to the anchor", () => {
    for (const at of CLOCKS)
      lengths.forEach(([length, minutes], index) =>
        anchors.forEach(([anchor, end], turn) => {
          const text = frames[(index + turn) % frames.length](
            `${length} ${backs[(index + 2 * turn) % backs.length]} ${anchor}`
          );
          const until = end(at);
          const from = until.clone().subtract(minutes, "minutes");
          expect([text, shown(text, at)]).toEqual([
            text,
            `${from.toISOString()} ${until.toISOString()} minute`
          ]);
        })
      );
  });

  it("the examples", () => {
    expect(shown("36h back from now, list what she dialled")).toBe(
      span("2026-12-06 00:00", "2026-12-07 12:00", "minute")
    );
    expect(shown("12hrs back from 8pm yesterday who called him")).toBe(
      span("2026-12-06 08:00", "2026-12-06 20:00", "minute")
    );
  });

  it("without from it stays one minute, and days back from a day stay one day", () => {
    for (const at of CLOCKS) {
      const minute = moment.tz(at.clock, ZONE).subtract(4, "hours");
      expect(shown("4 hrs back", at)).toBe(
        `${minute.toISOString()} ${minute.clone().add(1, "minute").toISOString()} minute`
      );
    }
    expect(shown("a week back from Friday")).toBe(daySpan("2026-11-27"));
    expect(shown("3 days back from 10 May 2026")).toBe(daySpan("2026-05-07"));
  });
});

describe("A correction that is itself vague asks about the new part", () => {
  const olds = [
    "texts from the 3rd of March",
    "calls on Tuesday",
    "texts on 3 May",
    "calls in May",
    "texts at 3pm on Friday",
    "calls last week"
  ];
  const markers = ["no sorry", "no wait", "sorry", "wait", "no, sorry"];
  const vague = [
    "April something",
    "some day later that week",
    "sometime in June",
    "some time the week after",
    "the 5th or so",
    "June something",
    "some point on Thursday",
    "some date in April"
  ];

  it("asks which period the new part means and never reads the old one", () => {
    for (const at of CLOCKS)
      olds.forEach((old, index) =>
        vague.forEach((fix, turn) => {
          const text = `${old}, ${markers[(index + turn) % markers.length]}, ${fix}`;
          const reading = read(text, at);
          expect([
            text,
            reading?.kind === "question" ? reading.reason : shown(text, at),
            reading?.kind === "question" ? reading.words : ""
          ]).toEqual([text, "vague-period", fix]);
        })
      );
  });

  it("a correction that names the new part exactly still reads it", () => {
    expect(
      shown("texts from the 3rd of March, no sorry, the 3rd of April")
    ).toBe(daySpan("2026-04-03"));
    expect(shown("calls in May, sorry, June")).toBe(
      span("2026-06-01", "2026-07-01", "month")
    );
  });
});
