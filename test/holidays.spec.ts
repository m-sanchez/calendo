import { describe, expect, it, jest } from "@jest/globals";
import moment from "moment-timezone";
import {
  DEFAULT_NAMED_DAYS,
  read,
  type ConventionsInput,
  type NamedDay,
  type QuestionReason,
  type Reading
} from "../src";

const ZONE = "Europe/Paris";
/** Monday 7 December 2026, 12:00 in Paris. */
const DECEMBER = new Date("2026-12-07T11:00:00.000Z");
/** Sunday 1 March 2026, 12:00 in Paris. */
const MARCH = new Date("2026-03-01T11:00:00.000Z");

const readAt = (
  text: string,
  now: Date = DECEMBER,
  conventions?: ConventionsInput
): Reading =>
  read(text, {
    now,
    timeZone: ZONE,
    ...(conventions ? { conventions } : {})
  });

const midnight = (day: string): string => moment.tz(day, ZONE).toISOString();
const plus = (day: string, days: number): string =>
  moment.utc(day).add(days, "days").format("YYYY-MM-DD");

/** First and last day, inclusive, or the question reason. */
type Want = readonly [string, string] | QuestionReason | "none";

const shown = (reading: Reading): string =>
  reading.kind === "period"
    ? `${reading.start} ${reading.end} ${reading.precision}`
    : reading.kind === "question"
      ? `ask ${reading.reason}`
      : "none";
const wanted = (want: Want): string =>
  typeof want === "string"
    ? want === "none"
      ? "none"
      : `ask ${want}`
    : `${midnight(want[0])} ${midnight(plus(want[1], 1))} day`;

const CARRIERS: readonly ((time: string) => string)[] = [
  (time) => `texts ${time}`,
  (time) => `Pull up her call log ${time}.`,
  (time) => `${time}, which masts did the handset hit?`,
  (time) => `Who did Ilse message ${time}?`,
  (time) => `${time}: any roaming events?`
];

/** A holiday, a year, its first day and, for a longer period, its last day. */
type Known = readonly [string, number, string, string?];

const KNOWN: readonly Known[] = [
  ["New Year's Day", 2025, "2025-01-01"],
  ["New Year's Eve", 2025, "2025-12-31"],
  ["NYE", 2025, "2025-12-31"],
  ["Christmas Eve", 2025, "2025-12-24"],
  ["Christmas Day", 2025, "2025-12-25"],
  ["Boxing Day", 2025, "2025-12-26"],
  ["St Stephen's Day", 2025, "2025-12-26"],
  ["Valentine's Day", 2025, "2025-02-14"],
  ["Halloween", 2025, "2025-10-31"],
  ["St Patrick's Day", 2025, "2025-03-17"],
  ["Juneteenth", 2025, "2025-06-19"],
  ["Bastille Day", 2025, "2025-07-14"],
  ["ANZAC Day", 2025, "2025-04-25"],
  ["Australia Day", 2025, "2025-01-26"],
  ["Waitangi Day", 2025, "2025-02-06"],
  ["Earth Day", 2025, "2025-04-22"],
  ["Epiphany", 2025, "2025-01-06"],
  ["Three Kings' Day", 2025, "2025-01-06"],
  ["the first day of Kwanzaa", 2025, "2025-12-26"],
  ["Kwanzaa", 2025, "2025-12-26", "2026-01-01"],
  ["Leap Day", 2024, "2024-02-29"],
  ["India's Independence Day", 2025, "2025-08-15"],
  ["India's Republic Day", 2025, "2025-01-26"],
  ["Gandhi Jayanti", 2025, "2025-10-02"],
  ["April Fools' Day", 2025, "2025-04-01"],
  ["International Women's Day", 2025, "2025-03-08"],
  ["May Day", 2025, "2025-05-01"],
  ["International Workers' Day", 2025, "2025-05-01"],
  ["All Saints' Day", 2025, "2025-11-01"],
  ["All Souls' Day", 2025, "2025-11-02"],
  ["Armistice Day", 2025, "2025-11-11"],
  ["St Nicholas Day", 2025, "2025-12-06"],
  ["Candlemas", 2025, "2025-02-02"],
  ["Assumption Day", 2025, "2025-08-15"],
  ["Immaculate Conception", 2025, "2025-12-08"],
  ["VE Day", 2025, "2025-05-08"],
  ["Groundhog Day", 2025, "2025-02-02"],
  ["Cinco de Mayo", 2025, "2025-05-05"],
  ["US Flag Day", 2025, "2025-06-14"],
  ["US Independence Day", 2025, "2025-07-04"],
  ["Fourth of July", 2025, "2025-07-04"],
  ["Canada Day", 2025, "2025-07-01"],
  ["Burns Night", 2025, "2025-01-25"],
  ["St David's Day", 2025, "2025-03-01"],
  ["St George's Day", 2025, "2025-04-23"],
  ["St Andrew's Day", 2025, "2025-11-30"],
  ["Bonfire Night", 2025, "2025-11-05"],
  ["Guy Fawkes Night", 2025, "2025-11-05"],
  ["Hogmanay", 2025, "2025-12-31"],
  ["National Indigenous Peoples Day", 2025, "2025-06-21"],
  ["Veterans Day", 2025, "2025-11-11"],
  ["UAE National Day", 2025, "2025-12-02"],
  ["UAE Commemoration Day", 2025, "2025-11-30"],
  ["UAE Flag Day", 2025, "2025-11-03"],
  ["Saudi National Day", 2025, "2025-09-23"],
  ["Saudi Founding Day", 2025, "2025-02-22"],
  ["Saudi Flag Day", 2025, "2025-03-11"],
  ["Qatar National Day", 2025, "2025-12-18"],
  ["Kuwait National Day", 2025, "2025-02-25"],
  ["Kuwait Liberation Day", 2025, "2025-02-26"],
  ["Bahrain National Day", 2025, "2025-12-16"],
  ["German Unity Day", 2025, "2025-10-03"],
  ["Italy's Republic Day", 2025, "2025-06-02"],
  ["Portugal Day", 2025, "2025-06-10"],
  ["Spain's National Day", 2025, "2025-10-12"],
  ["King's Day", 2025, "2025-04-26"],
  ["King's Day", 2024, "2024-04-27"],
  ["Norway's Constitution Day", 2025, "2025-05-17"],
  ["Sweden's National Day", 2025, "2025-06-06"],
  ["Swiss National Day", 2025, "2025-08-01"],
  ["Belgian National Day", 2025, "2025-07-21"],
  ["Greek Independence Day", 2025, "2025-03-25"],
  ["Polish Independence Day", 2025, "2025-11-11"],
  ["Ukrainian Independence Day", 2025, "2025-08-24"],
  ["Turkish Republic Day", 2025, "2025-10-29"],
  ["Mexico's Independence Day", 2025, "2025-09-16"],
  ["Brazil's Independence Day", 2025, "2025-09-07"],
  ["Argentina's Independence Day", 2025, "2025-07-09"],
  ["Chile's Independence Day", 2025, "2025-09-18"],
  ["Colombia's Independence Day", 2025, "2025-07-20"],
  ["Peru's Independence Day", 2025, "2025-07-28"],
  ["Pakistan Day", 2025, "2025-03-23"],
  ["Pakistan's Independence Day", 2025, "2025-08-14"],
  ["Bangladesh's Independence Day", 2025, "2025-03-26"],
  ["Bangladesh's Victory Day", 2025, "2025-12-16"],
  ["Philippine Independence Day", 2025, "2025-06-12"],
  ["China's National Day", 2025, "2025-10-01"],
  ["Japan's National Foundation Day", 2025, "2025-02-11"],
  ["Korea's National Foundation Day", 2025, "2025-10-03"],
  ["Korea's Liberation Day", 2025, "2025-08-15"],
  ["Korea's Memorial Day", 2025, "2025-06-06"],
  ["Singapore's National Day", 2025, "2025-08-09"],
  ["Malaysia Day", 2025, "2025-09-16"],
  ["Merdeka Day", 2025, "2025-08-31"],
  ["Indonesia's Independence Day", 2025, "2025-08-17"],
  ["Vietnam's National Day", 2025, "2025-09-02"],
  ["Nigeria's Independence Day", 2025, "2025-10-01"],
  ["South Africa's Freedom Day", 2025, "2025-04-27"],
  ["Jamhuri Day", 2025, "2025-12-12"],
  ["Egypt's National Day", 2025, "2025-07-23"],
  ["Portugal's Freedom Day", 2025, "2025-04-25"],
  ["Italy's Liberation Day", 2025, "2025-04-25"],
  ["Dutch Liberation Day", 2025, "2025-05-05"],
  ["Russia's Victory Day", 2025, "2025-05-09"],
  ["Japan's Constitution Day", 2025, "2025-05-03"],
  ["Poland's Constitution Day", 2025, "2025-05-03"],
  ["Denmark's Constitution Day", 2025, "2025-06-05"],
  ["US Constitution Day", 2025, "2025-09-17"],
  ["Russia's Unity Day", 2025, "2025-11-04"],
  ["US Mother's Day", 2025, "2025-05-11"],
  ["Arab Mother's Day", 2025, "2025-03-21"],
  ["Mexican Mother's Day", 2025, "2025-05-10"],
  ["Indonesian Mother's Day", 2025, "2025-12-22"],
  ["Russian Mother's Day", 2025, "2025-11-30"],
  ["Mother's Day in Spain and Portugal", 2025, "2025-05-04"],
  ["Argentine Mother's Day", 2025, "2025-10-19"],
  ["Polish Mother's Day", 2025, "2025-05-26"],
  ["Thai Mother's Day", 2025, "2025-08-12"],
  ["Mothering Sunday", 2025, "2025-03-30"],
  ["US Father's Day", 2025, "2025-06-15"],
  ["Father's Day in Australia", 2025, "2025-09-07"],
  ["St Joseph's Day", 2025, "2025-03-19"],
  ["German Father's Day", 2025, "2025-05-29"],
  ["Brazilian Father's Day", 2025, "2025-08-10"],
  ["Taiwanese Father's Day", 2025, "2025-08-08"],
  ["Shrove Tuesday", 2025, "2025-03-04"],
  ["Pancake Day", 2025, "2025-03-04"],
  ["Mardi Gras", 2025, "2025-03-04"],
  ["Ash Wednesday", 2025, "2025-03-05"],
  ["Palm Sunday", 2025, "2025-04-13"],
  ["Maundy Thursday", 2025, "2025-04-17"],
  ["Good Friday", 2025, "2025-04-18"],
  ["Holy Saturday", 2025, "2025-04-19"],
  ["Easter Sunday", 2025, "2025-04-20"],
  ["Easter Monday", 2025, "2025-04-21"],
  ["Ascension Day", 2025, "2025-05-29"],
  ["Pentecost", 2025, "2025-06-08"],
  ["Whit Monday", 2025, "2025-06-09"],
  ["Trinity Sunday", 2025, "2025-06-15"],
  ["Corpus Christi Day", 2025, "2025-06-19"],
  ["Lent", 2025, "2025-03-05", "2025-04-19"],
  ["Holy Week", 2025, "2025-04-13", "2025-04-19"],
  ["Orthodox Easter", 2025, "2025-04-20"],
  ["Orthodox Easter", 2024, "2024-05-05"],
  ["Orthodox Good Friday", 2024, "2024-05-03"],
  ["Orthodox Easter Monday", 2024, "2024-05-06"],
  ["Advent Sunday", 2025, "2025-11-30"],
  ["Advent", 2025, "2025-11-30", "2025-12-24"],
  ["Martin Luther King Jr. Day", 2025, "2025-01-20"],
  ["MLK Day", 2025, "2025-01-20"],
  ["Presidents' Day", 2025, "2025-02-17"],
  ["US Memorial Day", 2025, "2025-05-26"],
  ["Labor Day in the US", 2025, "2025-09-01"],
  ["New Zealand's Labour Day", 2025, "2025-10-27"],
  ["Columbus Day", 2025, "2025-10-13"],
  ["Indigenous Peoples' Day", 2025, "2025-10-13"],
  ["US Thanksgiving", 2025, "2025-11-27"],
  ["Black Friday", 2025, "2025-11-28"],
  ["Small Business Saturday", 2025, "2025-11-29"],
  ["Cyber Monday", 2025, "2025-12-01"],
  ["Giving Tuesday", 2025, "2025-12-02"],
  ["Victoria Day", 2025, "2025-05-19"],
  ["Canadian Thanksgiving", 2025, "2025-10-13"],
  ["Civic Holiday", 2025, "2025-08-04"],
  ["Early May Bank Holiday", 2025, "2025-05-05"],
  ["Spring Bank Holiday", 2025, "2025-05-26"],
  ["Summer Bank Holiday in England and Wales", 2025, "2025-08-25"],
  ["Summer Bank Holiday in Scotland", 2025, "2025-08-04"],
  ["August Bank Holiday in Ireland", 2025, "2025-08-04"],
  ["June Bank Holiday", 2025, "2025-06-02"],
  ["October Bank Holiday", 2025, "2025-10-27"],
  ["Remembrance Sunday", 2025, "2025-11-09"],
  ["Ramadan", 2025, "2025-03-01", "2025-03-29"],
  ["Eid al-Fitr", 2025, "2025-03-30"],
  ["Eid al-Adha", 2025, "2025-06-06"],
  ["Arafat Day", 2025, "2025-06-05"],
  ["Islamic New Year", 2025, "2025-06-26"],
  ["Ashura", 2025, "2025-07-05"],
  ["Mawlid on 12 Rabi' al-Awwal", 2025, "2025-09-04"],
  ["Mawlid on 17 Rabi' al-Awwal", 2025, "2025-09-09"],
  ["Isra and Mi'raj", 2025, "2025-01-27"],
  ["Rosh Hashanah", 2025, "2025-09-23", "2025-09-24"],
  ["Yom Kippur", 2025, "2025-10-02"],
  ["Sukkot", 2025, "2025-10-07", "2025-10-13"],
  ["Hanukkah", 2025, "2025-12-15", "2025-12-22"],
  ["Purim", 2025, "2025-03-14"],
  ["Purim", 2024, "2024-03-24"],
  ["seven-day Passover", 2025, "2025-04-13", "2025-04-19"],
  ["eight-day Passover", 2025, "2025-04-13", "2025-04-20"],
  ["one-day Shavuot", 2025, "2025-06-02"],
  ["two-day Shavuot", 2025, "2025-06-02", "2025-06-03"],
  ["Tisha B'Av", 2025, "2025-08-03"],
  ["Tisha B'Av", 2022, "2022-08-07"],
  ["Chinese New Year", 2025, "2025-01-29"],
  ["Chinese New Year's Eve", 2025, "2025-01-28"],
  ["Spring Festival", 2025, "2025-01-29"],
  ["Lantern Festival", 2025, "2025-02-12"],
  ["Dragon Boat Festival", 2025, "2025-05-31"],
  ["Chinese Mid-Autumn Festival", 2025, "2025-10-06"],
  ["Seollal", 2025, "2025-01-29"],
  ["Chuseok", 2025, "2025-10-06"]
];

const lowered = (name: string): string => name.toLowerCase();

/** Each form of a holiday with a year, and the days it names. */
function forms([name, year, first, last = first]: Known): [string, Want][] {
  const span = first !== last;
  return [
    [`${name} ${year}`, [first, last]],
    [`${span ? "during" : "on"} ${name} ${year}`, [first, last]],
    [`${name} of ${year}`, [first, last]],
    [`${lowered(name)}, ${year}`, [first, last]],
    [`the week before ${name} ${year}`, [plus(first, -7), plus(first, -1)]],
    span
      ? [`the last day of ${name} ${year}`, [last, last]]
      : [`the day after ${name} ${year}`, [plus(first, 1), plus(first, 1)]]
  ];
}

describe("Every holiday reads as its days, in every form and position", () =>
  it.each(KNOWN.map((known) => [`${known[0]} ${known[1]}`, known] as const))(
    "%s",
    (_label, known) => {
      const wrong: string[] = [];
      for (const [text, want] of forms(known))
        for (const carrier of CARRIERS) {
          const got = shown(readAt(carrier(text)));
          if (got !== wanted(want))
            wrong.push(`${carrier(text)}: ${got}, want ${wanted(want)}`);
        }
      expect(wrong).toEqual([]);
    }
  ));

/** A holiday read with no year, next, last or this, at a clock. */
const YEAR_RULE: readonly (readonly [string, Date, Want])[] = [
  ["Good Friday", DECEMBER, ["2026-04-03", "2026-04-03"]],
  ["next Good Friday", DECEMBER, ["2027-03-26", "2027-03-26"]],
  ["last Good Friday", DECEMBER, ["2026-04-03", "2026-04-03"]],
  ["this Good Friday", DECEMBER, ["2026-04-03", "2026-04-03"]],
  ["Good Friday last year", DECEMBER, ["2025-04-18", "2025-04-18"]],
  ["Good Friday", MARCH, ["2025-04-18", "2025-04-18"]],
  ["next Good Friday", MARCH, ["2026-04-03", "2026-04-03"]],
  ["US Thanksgiving", DECEMBER, ["2026-11-26", "2026-11-26"]],
  ["next US Thanksgiving", DECEMBER, ["2027-11-25", "2027-11-25"]],
  ["US Thanksgiving", MARCH, ["2025-11-27", "2025-11-27"]],
  ["Hanukkah", DECEMBER, ["2026-12-05", "2026-12-12"]],
  ["last Hanukkah", DECEMBER, ["2025-12-15", "2025-12-22"]],
  ["next Hanukkah", DECEMBER, ["2027-12-25", "2028-01-01"]],
  ["this Hanukkah", DECEMBER, ["2026-12-05", "2026-12-12"]],
  ["Hanukkah a year ago", DECEMBER, ["2025-12-15", "2025-12-22"]],
  ["Christmas Day", DECEMBER, ["2025-12-25", "2025-12-25"]],
  ["next Christmas Day", DECEMBER, ["2026-12-25", "2026-12-25"]],
  ["last Christmas Day", DECEMBER, ["2025-12-25", "2025-12-25"]],
  ["this Christmas Day", DECEMBER, ["2026-12-25", "2026-12-25"]],
  ["during Ramadan", MARCH, ["2026-02-18", "2026-03-19"]],
  ["last Ramadan", MARCH, ["2025-03-01", "2025-03-29"]],
  ["Chinese New Year", MARCH, ["2026-02-17", "2026-02-17"]],
  ["Chinese New Year", DECEMBER, ["2026-02-17", "2026-02-17"]],
  ["Eid al-Fitr", DECEMBER, ["2026-03-20", "2026-03-20"]],
  ["Eid al-Fitr", MARCH, ["2025-03-30", "2025-03-30"]],
  ["Yom Kippur", DECEMBER, ["2026-09-21", "2026-09-21"]],
  ["since Easter Monday", DECEMBER, ["2026-04-06", "2026-12-07"]],
  ["the week before Christmas Day", DECEMBER, ["2025-12-18", "2025-12-24"]],
  ["the day before Christmas Eve", DECEMBER, ["2025-12-23", "2025-12-23"]],
  [
    "from Black Friday to Christmas Eve",
    DECEMBER,
    ["2025-11-28", "2025-12-24"]
  ],
  [
    "between Christmas Eve and Boxing Day",
    DECEMBER,
    ["2025-12-24", "2025-12-26"]
  ],
  ["from Ramadan to Eid al-Fitr", DECEMBER, ["2026-02-18", "2026-03-20"]],
  ["since Ramadan", MARCH, ["2026-02-18", "2026-03-01"]],
  ["the week after Ramadan 2025", DECEMBER, ["2025-03-30", "2025-04-05"]],
  ["the third day of Hanukkah 2025", DECEMBER, ["2025-12-17", "2025-12-17"]]
];

describe("A holiday with no year, or next, last or this, follows the year rule", () =>
  it.each(
    YEAR_RULE.map(
      ([text, now, want]) =>
        [
          `${text} at ${now.toISOString().slice(0, 10)}`,
          text,
          now,
          want
        ] as const
    )
  )("%s", (_label, text, now, want) => {
    const wrong = CARRIERS.map((carrier) => carrier(text)).filter(
      (said) => shown(readAt(said, now)) !== wanted(want)
    );
    expect(wrong).toEqual([]);
  }));

/** Holiday names that are also words read only beside a time word. */
const WORDS = ["Lent", "Advent", "Ramadan"];

/** The default days with a rule of their own, by the name shown. */
const DATED = DEFAULT_NAMED_DAYS.filter(
  (day) => !("byCountry" in day || "oneOf" in day)
).map((day) => day.names[0]);

const periodOf = (text: string, now: Date = DECEMBER) => {
  const reading = readAt(text, now);
  return reading.kind === "period" ? reading : undefined;
};

describe("Every named day follows the year rule with no year, next, last and this", () =>
  it.each(DATED.map((name) => [name] as const))("%s", (name) => {
    const years = [2025, 2026, 2027].map((year) => periodOf(`${name} ${year}`));
    const today = DECEMBER.toISOString();
    const startOfToday = midnight("2026-12-07");
    const latest = (fits: (start: string, end: string) => boolean) =>
      [...years]
        .reverse()
        .find((found) => found && fits(found.start, found.end));
    const expected: readonly (readonly [string, string])[] = [
      [
        WORDS.includes(name) ? `during ${name}` : name,
        shown(latest((start) => start <= today) ?? readAt(name))
      ],
      [
        `last ${name}`,
        shown(
          latest((_start, end) => end <= startOfToday) ?? readAt(`last ${name}`)
        )
      ],
      [`this ${name}`, shown(years[1] ?? readAt(`this ${name}`))],
      [`${name} last year`, shown(years[0] ?? readAt(`${name} last year`))],
      [
        `next ${name}`,
        shown(
          years.find((found) => found && found.start > today) ??
            readAt(`next ${name}`)
        )
      ]
    ];
    const wrong = expected
      .map(([text, want]) => [text, shown(readAt(`texts ${text}`)), want])
      .filter(([, got, want]) => got !== want);
    expect(wrong).toEqual([]);
  }));

describe("A name that differs by country", () => {
  const question = (text: string, conventions?: ConventionsInput) => {
    const reading = readAt(text, DECEMBER, conventions);
    if (reading.kind !== "question")
      throw new Error(`${text} did not ask: ${shown(reading)}`);
    return reading;
  };

  it.each<[string, string, Want]>([
    ["Thanksgiving", "US", ["2026-11-26", "2026-11-26"]],
    ["Thanksgiving", "CA", ["2026-10-12", "2026-10-12"]],
    ["the week before Thanksgiving", "US", ["2026-11-19", "2026-11-25"]],
    ["Independence Day", "US", ["2026-07-04", "2026-07-04"]],
    ["Independence Day", "IN", ["2026-08-15", "2026-08-15"]],
    ["Independence Day 2025", "PK", ["2025-08-14", "2025-08-14"]],
    ["National Day", "AE", ["2026-12-02", "2026-12-02"]],
    ["National Day", "SA", ["2026-09-23", "2026-09-23"]],
    ["National Day 2025", "QA", ["2025-12-18", "2025-12-18"]],
    ["Mother's Day", "GB", ["2026-03-15", "2026-03-15"]],
    ["Mother's Day", "US", ["2026-05-10", "2026-05-10"]],
    ["Father's Day 2025", "DE", ["2025-05-29", "2025-05-29"]],
    ["Labour Day", "NZ", ["2026-10-26", "2026-10-26"]],
    ["Labour Day", "FR", ["2026-05-01", "2026-05-01"]],
    ["Labor Day", "US", ["2026-09-07", "2026-09-07"]],
    ["Memorial Day 2025", "US", ["2025-05-26", "2025-05-26"]],
    ["Republic Day", "TR", ["2026-10-29", "2026-10-29"]],
    ["Passover 2025", "IL", ["2025-04-13", "2025-04-19"]],
    ["Lunar New Year", "KR", ["2026-02-17", "2026-02-17"]],
    ["Lunar New Year 2028", "KR", ["2028-01-27", "2028-01-27"]],
    ["Mawlid 2025", "AE", ["2025-09-04", "2025-09-04"]],
    ["Mawlid 2025", "IR", ["2025-09-09", "2025-09-09"]],
    ["US Thanksgiving", "CA", ["2026-11-26", "2026-11-26"]],
    ["UAE National Day", "US", ["2026-12-02", "2026-12-02"]]
  ])("%s with country %s", (text, country, want) => {
    const conventions = { country };
    const wrong = CARRIERS.map((carrier) => carrier(text)).filter(
      (said) => shown(readAt(said, DECEMBER, conventions)) !== wanted(want)
    );
    expect(wrong).toEqual([]);
  });

  it("asks with no country, offering the common countries' days, the most used first", () => {
    const asked = question("calls on Thanksgiving");
    expect(asked).toMatchObject({
      reason: "country",
      words: "on Thanksgiving"
    });
    expect(
      asked.options.map((option) => [option.label, option.local.start])
    ).toEqual([
      ["US Thanksgiving, 26 Nov 2026", "2026-11-26T00:00:00+01:00"],
      ["Canadian Thanksgiving, 12 Oct 2026", "2026-10-12T00:00:00+02:00"]
    ]);
    expect(asked.text).toContain('"US Thanksgiving, 26 Nov 2026"');
    expect(question("Independence Day").options).toHaveLength(6);
    expect(question("National Day").options[2].label).toBe(
      "UAE National Day, 2 Dec 2026"
    );
  });

  it("offers each reading of a composed form", () => {
    expect(
      question("the week before Thanksgiving").options.map(
        (option) => option.label
      )
    ).toEqual([
      "the week before US Thanksgiving, 19 Nov 2026 to 25 Nov 2026",
      "the week before Canadian Thanksgiving, 5 Oct 2026 to 11 Oct 2026"
    ]);
  });

  it("asks in a country that has no such day", () => {
    expect(question("Thanksgiving", { country: "GB" }).reason).toBe("country");
    expect(question("Labour Day", { country: "AU" }).reason).toBe("country");
    expect(question("Lunar New Year", { country: "VN" })).toMatchObject({
      reason: "named-period",
      options: []
    });
  });

  it("asks between the days of a name with several meanings", () => {
    expect(question("Eid").options.map((option) => option.label)).toEqual([
      "Eid al-Fitr, 20 Mar 2026",
      "Eid al-Adha, 27 May 2026"
    ]);
    expect(question("Passover 2025", { country: "US" }).options).toHaveLength(
      2
    );
    expect(
      question("the summer bank holiday 2025", { country: "GB" }).reason
    ).toBe("named-period");
    expect(
      readAt("the August bank holiday 2025", DECEMBER, { country: "IE" })
    ).toMatchObject({ kind: "period", start: midnight("2025-08-04") });
  });

  it("names the country set in the rule", () => {
    const reading = readAt("calls on Thanksgiving", DECEMBER, {
      country: "ca"
    });
    expect(reading).toMatchObject({
      kind: "period",
      rule: expect.stringContaining("the day in CA, the country set")
    });
  });

  it("takes a two-letter code in any case, and UK for GB", () => {
    expect(
      shown(readAt("Mother's Day 2026", DECEMBER, { country: "uk" }))
    ).toBe(wanted(["2026-03-15", "2026-03-15"]));
    expect(() => readAt("today", DECEMBER, { country: "USA" })).toThrow(
      RangeError
    );
  });
});

describe("A day that cannot be told for certain is asked about", () => {
  it.each<[string, QuestionReason]>([
    ["Chinese New Year 2027", "named-period"],
    ["Chinese New Year 2030", "named-period"],
    ["Eid al-Fitr 2033", "named-period"],
    ["US Thanksgiving 1939", "named-period"],
    ["US Memorial Day 1965", "named-period"],
    ["Veterans Day 1975", "named-period"],
    ["the early May bank holiday 2020", "named-period"],
    ["the spring bank holiday 2022", "named-period"],
    ["King's Day 2010", "named-period"]
  ])("%s", (text, reason) => expect(shown(readAt(text))).toBe(`ask ${reason}`));

  it("offers both days of a lunar holiday that falls twice in a year", () => {
    const reading = readAt("Eid al-Fitr 2033");
    expect(
      reading.kind === "question" &&
        reading.options.map((option) => option.label)
    ).toEqual([
      "Eid al-Fitr 2033, 3 Jan 2033",
      "Eid al-Fitr 2033, 23 Dec 2033"
    ]);
  });

  it.each<[string, Want]>([
    ["Chinese New Year 2028", ["2028-01-26", "2028-01-26"]],
    ["Seollal 2027", ["2027-02-07", "2027-02-07"]],
    ["Seollal 2030", ["2030-02-03", "2030-02-03"]],
    ["US Memorial Day 1971", ["1971-05-31", "1971-05-31"]],
    ["Veterans Day 1980", ["1980-11-11", "1980-11-11"]],
    ["the early May bank holiday 2021", ["2021-05-03", "2021-05-03"]],
    ["Canada Day 2018", ["2018-07-01", "2018-07-01"]]
  ])("%s reads", (text, want) =>
    expect(shown(readAt(text))).toBe(wanted(want))
  );

  it("asks when the runtime has no other calendar, as a small-ICU build", () => {
    const Real = Intl.DateTimeFormat;
    const plain = function (
      locales?: string | string[],
      options?: Intl.DateTimeFormatOptions
    ) {
      return new Real(
        typeof locales === "string"
          ? locales.replace(/-u-ca-[\w-]+/, "")
          : locales,
        options
      );
    };
    Intl.DateTimeFormat = plain as unknown as typeof Intl.DateTimeFormat;
    try {
      jest.isolateModules(() => {
        const fresh = require("../src") as typeof import("../src");
        const at = { now: DECEMBER, timeZone: ZONE };
        for (const text of [
          "Eid al-Fitr 2025",
          "during Ramadan",
          "Yom Kippur",
          "Chinese New Year 2025"
        ])
          expect(fresh.read(text, at)).toMatchObject({
            kind: "question",
            reason: "named-period"
          });
        expect(fresh.read("Good Friday 2025", at).kind).toBe("period");
      });
    } finally {
      Intl.DateTimeFormat = Real;
    }
  });
});

describe("The rule says how a holiday was read", () => {
  it.each([
    [
      "Eid al-Fitr 2025",
      "Eid al-Fitr: 1 Shawwal in the Umm al-Qura calendar; local moon sighting can move it by a day"
    ],
    [
      "Yom Kippur 2025",
      "Yom Kippur: 10 Tishrei in the Hebrew calendar; it begins at sunset the evening before"
    ],
    [
      "Chinese New Year 2025",
      "Chinese New Year: the first day of the first month in the Chinese calendar"
    ],
    ["Black Friday 2025", "Black Friday: the day after US Thanksgiving"],
    ["Victoria Day 2025", "Victoria Day: the Monday before 25 May"],
    [
      "Good Friday",
      "Good Friday: two days before Western Easter Sunday; no year was given, so the most recent one is used"
    ],
    ["Mardi Gras 2025", "Mardi Gras: 47 days before Western Easter Sunday"]
  ])("%s", (text, rule) =>
    expect(readAt(text)).toMatchObject({
      kind: "period",
      rule: expect.stringContaining(rule)
    })
  );
});

/** Every default name that starts with a capital, as it is usually written. */
const CAPITALISED = DEFAULT_NAMED_DAYS.map((day) => day.names[0]).filter(
  (name) => /^\p{Lu}/u.test(name)
);

/** A named day inside a contact, a group or a chat name. */
const IN_A_NAME: readonly ((name: string) => string)[] = [
  (name) => `Which number is saved under ${name} Taxi?`,
  (name) => `add her to the ${name} Crew chat`,
  (name) => `text the ${name} DJ about the invoice`,
  (name) => `how many calls did the ${name} Bakery get?`,
  (name) => `message ${name} Florist`
];

/** The same name after a naming word, in any letter case. */
const AFTER_NAMING: readonly ((name: string) => string)[] = [
  (name) => `the contact saved as ${name.toLowerCase()}`,
  (name) => `is there a group named ${name}?`,
  (name) => `which phone has the label ${name}`
];

/** The calendar a named day's own rule counts in; a day after another counts in that one's. */
function calendarOf(day: NamedDay): string {
  if ("calendar" in day) return day.calendar;
  if ("easter" in day)
    return day.easter === "orthodox" ? "julian" : "gregorian";
  if ("after" in day) {
    const base = DEFAULT_NAMED_DAYS.find((other) =>
      other.names.includes(day.after)
    );
    return base ? calendarOf(base) : "gregorian";
  }
  return "gregorian";
}

describe("A period read from a holiday says where its date comes from", () => {
  const dated = DEFAULT_NAMED_DAYS.filter(
    (day) => !("byCountry" in day || "oneOf" in day)
  );

  it.each(dated.map((day) => [day.names[0], day] as const))(
    "%s",
    (name, day) => {
      const reading = [2025, 2026, 2024]
        .map((year) => readAt(`texts on ${name} ${year}`))
        .find((found) => found.kind === "period");
      if (reading?.kind !== "period") return;
      const calendar = calendarOf(day);
      const fixed =
        "month" in day &&
        !("weekday" in day) &&
        !("calendar" in day) &&
        !("offset" in day && day.offset) &&
        !("shift" in day);
      // "The first day of Kwanzaa" reads as the first day of the period.
      expect(reading.holidays).toEqual([
        {
          name: name.replace(/^the first day of /, ""),
          calendar,
          basis:
            calendar !== "gregorian" && calendar !== "julian"
              ? "calendar"
              : fixed
                ? "fixed"
                : "rule",
          observance: "calculated",
          ...(calendar === "hebrew" ? { startsEvening: true } : {})
        }
      ]);
    }
  );

  it("lists both days of a range, and none for a reading without one", () => {
    const range = readAt("from Christmas Eve to Boxing Day");
    expect(range.kind === "period" && range.holidays).toEqual([
      expect.objectContaining({ name: "Christmas Eve", basis: "fixed" }),
      expect.objectContaining({ name: "Boxing Day", basis: "fixed" })
    ]);
    expect(readAt("calls yesterday")).not.toHaveProperty("holidays");
    expect(readAt("the week before Christmas Day")).toMatchObject({
      holidays: [{ name: "Christmas Day" }]
    });
  });

  it("names the day a shared name means in the country set", () =>
    expect(
      readAt("calls on Thanksgiving 2025", DECEMBER, { country: "CA" })
    ).toMatchObject({
      holidays: [{ name: "Canadian Thanksgiving", basis: "rule" }]
    }));
});

describe("Religious holidays ask when the setting says so", () => {
  const religious = DEFAULT_NAMED_DAYS.filter(
    (day) =>
      "calendar" in day &&
      (day.calendar === "islamic-umalqura" || day.calendar === "hebrew")
  ).map((day) => day.names[0]);

  it.each(religious.map((name) => [name] as const))("%s", (name) => {
    const read = readAt(`texts on ${name} 2025`);
    const asked = readAt(`texts on ${name} 2025`, DECEMBER, {
      religiousHolidays: "ask"
    });
    if (read.kind !== "period") {
      expect(shown(asked)).toBe(shown(read));
      return;
    }
    expect(asked.kind === "question" && asked.reason).toBe("observance");
    if (asked.kind !== "question") return;
    expect(asked.options).toHaveLength(1);
    expect(asked.options[0]).toMatchObject({
      start: read.start,
      end: read.end,
      holidays: read.holidays
    });
  });

  it("leaves every other holiday as it reads", () => {
    for (const text of [
      "calls on Christmas Day",
      "texts on Good Friday 2025",
      "calls on Chinese New Year 2025",
      "texts on US Thanksgiving"
    ])
      expect(shown(readAt(text, DECEMBER, { religiousHolidays: "ask" }))).toBe(
        shown(readAt(text))
      );
  });
});

describe("A named day inside a name is part of the name", () => {
  it.each(CAPITALISED.map((name) => [name] as const))("%s", (name) => {
    const read = IN_A_NAME.map((frame) => frame(name)).filter(
      (text) => readAt(text).kind !== "none"
    );
    expect(read).toEqual([]);
  });

  it.each(DEFAULT_NAMED_DAYS.map((day) => [day.names[0]] as const))(
    "%s after a naming word",
    (name) => {
      const read = AFTER_NAMING.map((frame) => frame(name)).filter(
        (text) => readAt(text).kind !== "none"
      );
      expect(read).toEqual([]);
    }
  );

  it.each(CAPITALISED.map((name) => [name] as const))(
    "%s stays a day after a time word",
    (name) => {
      const alone = shown(readAt(`texts on ${name}`));
      const wrong = [`texts on ${name} Tom sent`, `on ${name} Sarah texted`]
        .map((text) => [text, shown(readAt(text))])
        .filter(([, got]) => got !== alone);
      expect(wrong).toEqual([]);
    }
  );
});

describe("A holiday name that is also a word", () => {
  it.each([
    ["he lent her money yesterday", "texts yesterday"],
    ["the advent of email last week", "texts last week"],
    ["calls during Lent 2025", "texts during Lent 2025"]
  ])("%s", (text, same) => {
    const reading = shown(readAt(text));
    expect(reading).toBe(same === "none" ? "none" : shown(readAt(same)));
  });

  it("is the holiday beside a time word", () => {
    expect(shown(readAt("calls during Lent 2025"))).toBe(
      wanted(["2025-03-05", "2025-04-19"])
    );
    expect(shown(readAt("since Advent", DECEMBER))).toBe(
      wanted(["2026-11-29", "2026-12-07"])
    );
  });
});

describe("Named days set by the user", () => {
  const mine: readonly NamedDay[] = [
    ...DEFAULT_NAMED_DAYS,
    { names: ["Founders' Day"], month: 3, weekday: "friday", nth: 1 },
    { names: ["the spring sale"], easter: "western", offset: -14, length: 3 },
    { names: ["picnic day"], after: "Founders' Day", offset: 8 },
    {
      names: ["the Rajab retreat"],
      calendar: "islamic-umalqura",
      month: 7,
      day: 1,
      length: 3
    },
    {
      names: ["Thanksgiving"],
      byCountry: { US: "US Thanksgiving", "*": "US Thanksgiving" }
    }
  ];

  it.each<[string, Want]>([
    ["Founders' Day 2025", ["2025-03-07", "2025-03-07"]],
    ["the spring sale 2025", ["2025-04-06", "2025-04-08"]],
    ["picnic day 2025", ["2025-03-15", "2025-03-15"]],
    ["the Rajab retreat 2024", ["2024-01-13", "2024-01-15"]],
    ["Thanksgiving 2025", ["2025-11-27", "2025-11-27"]]
  ])("%s", (text, want) =>
    expect(shown(readAt(text, DECEMBER, { namedDays: mine }))).toBe(
      wanted(want)
    )
  );

  it.each([
    [{ names: ["x day"], month: 3, weekday: "friday", nth: 6 }],
    [{ names: ["x day"], after: "no such day" }],
    [{ names: ["x day"], calendar: "persian", month: 1, day: 1 }],
    [{ names: ["x day"], calendar: "hebrew", month: 13, day: 1 }],
    [{ names: ["x day"], easter: "eastern" }],
    [{ names: ["x day"], byCountry: { USA: "Christmas Day" } }],
    [{ names: ["x day"], oneOf: ["no such day"] }],
    [{ names: ["x day"], month: 3, day: 1, length: 0 }]
  ])("refuses %j", (entry) =>
    expect(() =>
      readAt("today", DECEMBER, {
        namedDays: [...DEFAULT_NAMED_DAYS, entry as unknown as NamedDay]
      })
    ).toThrow(RangeError)
  );

  it("asks when a lunar day of its own falls twice in the year", () =>
    expect(
      shown(readAt("the Rajab retreat 2025", DECEMBER, { namedDays: mine }))
    ).toBe("ask named-period"));

  it("refuses a day counted from itself", () =>
    expect(() =>
      readAt("today", DECEMBER, {
        namedDays: [
          { names: ["a day"], after: "b day", offset: 1 },
          { names: ["b day"], after: "a day", offset: 1 }
        ]
      })
    ).toThrow(RangeError));
});

/** Names written as a holiday's name is, not a phrase or a holiday already. */
const NAMED = DEFAULT_NAMED_DAYS.map((day) => day.names[0]).filter(
  (name) => /^\p{Lu}/u.test(name) && !/\bholiday$/i.test(name)
);
const SHARED = DEFAULT_NAMED_DAYS.filter(
  (day) => "byCountry" in day && day.byCountry
);
const ALL_NAMES = new Set(
  DEFAULT_NAMED_DAYS.flatMap((day) => day.names).map((name) =>
    name.toLowerCase()
  )
);

describe("A named day with the word holiday is the day itself", () => {
  const frames: readonly ((name: string, extra: string) => string)[] = [
    (name, extra) => `texts on the ${name}${extra} in 2025`,
    (name, extra) => `Who did Ilse message on the ${name}${extra}?`,
    (name, extra) => `the ${name}${extra} in 2024: any roaming events?`
  ];
  const extras = [
    " holiday",
    " bank holiday",
    " public holiday",
    " federal holiday"
  ];
  it.each(NAMED.map((name) => [name] as const))("%s", (name) => {
    const differ = frames.flatMap((frame, index) => {
      const extra = extras[index % extras.length];
      // "May Day bank holiday" is a day of its own.
      if (ALL_NAMES.has(`${name}${extra}`.toLowerCase())) return [];
      const said = frame(name, extra);
      const plain = frame(name, "");
      const got = shown(readAt(said));
      const want = shown(readAt(plain));
      return got === want ? [] : [`${said}: ${got}, but ${plain}: ${want}`];
    });
    expect(differ).toEqual([]);
  });

  it.each([
    ["Assumption", "Assumption Day"],
    ["Ascension", "Ascension Day"],
    ["Armistice", "Armistice Day"],
    ["Bastille", "Bastille Day"],
    ["MLK", "MLK Day"],
    ["Presidents'", "Presidents' Day"],
    ["Veterans", "Veterans Day"],
    ["St Patrick's", "St Patrick's Day"],
    ["Anzac", "ANZAC Day"]
  ])("the %s holiday is %s", (short, name) => {
    for (const [said, plain] of [
      [`texts on the ${short} holiday`, `texts on ${name}`],
      [`on the ${short} holiday in 2025`, `on ${name} in 2025`],
      [`the ${short} holiday in France in 2024`, `${name} in France in 2024`]
    ])
      expect(shown(readAt(said))).toBe(shown(readAt(plain)));
  });

  it.each([
    "photos from the Canada holiday",
    "the Australia holiday, how much did we spend?",
    "costs of our Victoria holiday in 2025",
    "the Portugal holiday in August"
  ])("%s is a trip, not a national day", (text) => {
    const reading = readAt(text);
    expect(reading.kind === "period" ? (reading.holidays ?? []) : []).toEqual(
      []
    );
  });

  it.each([
    "the Easter holidays",
    "the Christmas holidays in 2025",
    "during the Eid al-Fitr holidays",
    "the Boxing Day substitute bank holiday in 2026"
  ])("%s is asked about", (text) => {
    expect(readAt(text).kind).toBe("question");
  });
});

describe("A country named after a holiday", () => {
  it.each(
    NAMED.filter(
      (name) =>
        !SHARED.some((day) =>
          day.names.some((other) => other.toLowerCase() === name.toLowerCase())
        )
    ).map((name) => [name] as const)
  )("%s keeps its year past the country", (name) => {
    const plain = shown(readAt(`texts on ${name} in 2025`));
    for (const place of ["the US", "France", "the UK"])
      expect(shown(readAt(`texts on ${name} in ${place} in 2025`))).toBe(plain);
  });

  const regions = new Intl.DisplayNames(["en"], { type: "region" });
  it.each(SHARED.map((day) => [day.names[0], day] as const))(
    "%s in a country is that country's day",
    (name, day) => {
      const countries = Object.keys(
        ("byCountry" in day && day.byCountry) || {}
      ).filter((code) => /^[A-Z]{2}$/.test(code));
      const differ = countries.flatMap((code) => {
        const said = `texts on ${name} in ${regions.of(code)}`;
        const got = shown(readAt(said));
        const want = shown(
          readAt(`texts on ${name}`, DECEMBER, { country: code })
        );
        return got === want ? [] : [`${said}: ${got}, with ${code}: ${want}`];
      });
      expect(differ).toEqual([]);
    }
  );
});
