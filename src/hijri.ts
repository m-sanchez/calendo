const HIJRI_MONTHS: readonly (readonly [RegExp, number])[] = [
  [/muharram/i, 1],
  [/safar/i, 2],
  [/rabi[‘'’]?[\s-]?al[\s-]?awwal/i, 3],
  [/rabi[‘'’]?[\s-]?al[\s-]?(?:thani|akhir)/i, 4],
  [/jumada[\s-]?al[\s-]?(?:ula|awwal)/i, 5],
  [/jumada[\s-]?al[\s-]?(?:akhirah|thani)/i, 6],
  [/rajab/i, 7],
  [/sha[‘'’]?ban/i, 8],
  [/ramadh?an/i, 9],
  [/shawwal/i, 10],
  [/dhu[\s-]?al[\s-]?qi[‘'’]?dah/i, 11],
  [/dhu[\s-]?al[\s-]?hijjah/i, 12]
];

const umalqura = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
  timeZone: "UTC",
  day: "numeric",
  month: "numeric",
  year: "numeric"
});

function hijriOf(stamp: number): { year: number; month: number; day: number } {
  const parts = Object.fromEntries(
    umalqura
      .formatToParts(new Date(stamp))
      .filter((part) => ["year", "month", "day"].includes(part.type))
      .map((part) => [part.type, Number.parseInt(part.value, 10)])
  );
  return { year: parts.year, month: parts.month, day: parts.day };
}

export function umalquraDay(
  year: number,
  month: number,
  day: number
): string | undefined {
  if (year < 1300 || year > 1600 || day < 1 || day > 30) return undefined;
  const estimate =
    Date.UTC(622, 6, 16) +
    ((year - 1) * 354.367 + (month - 1) * 29.53 + day - 1) * 86_400_000;
  for (let offset = -40; offset <= 40; offset++) {
    const stamp =
      Math.round(estimate / 86_400_000 + offset) * 86_400_000 + 43_200_000;
    const found = hijriOf(stamp);
    if (found.year === year && found.month === month && found.day === day)
      return new Date(stamp).toISOString().slice(0, 10);
  }
  return undefined;
}

export interface HijriMention {
  readonly span: string;
  readonly gregorian?: string;
}

/** A Hijri date is always asked about; a complete one is offered as its Umm al-Qura day. */
export function hijriMention(text: string): HijriMention | undefined {
  for (const [pattern, month] of HIJRI_MONTHS) {
    const named = new RegExp(
      `(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?)?(?<!\\p{L})(?:${pattern.source})(?!\\p{L})(?:\\s*,?\\s*(\\d{3,4}))?(?:\\s*AH)?`,
      "iu"
    ).exec(text);
    if (!named) continue;
    if (month === 2 && !named[1] && !named[2] && !/safar/i.test(named[0]))
      continue;
    const day = named[1] ? Number(named[1]) : undefined;
    const year = named[2] ? Number(named[2]) : undefined;
    const hijriYear = year !== undefined && year >= 1300 && year <= 1600;
    // Ramadan with no Hijri day or year is the holiday, read as a named day.
    if (month === 9 && day === undefined && !hijriYear) continue;
    const gregorian =
      day !== undefined && year !== undefined
        ? umalquraDay(year, month, day)
        : undefined;
    return { span: named[0].trim(), ...(gregorian ? { gregorian } : {}) };
  }
  const marked =
    /\b\d{3,4}\s*AH\b|\bAH\s*\d{3,4}\b|\bhijri\b(?!\s+new\s+year)/i.exec(text);
  return marked ? { span: marked[0].trim() } : undefined;
}
