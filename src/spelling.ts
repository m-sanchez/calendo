/*
 * English words from SCOWL, as packaged in @cspell/dict-en_us.
 *
 * Copyright 2000-2018 by Kevin Atkinson
 *
 * Permission to use, copy, modify, distribute and sell these word lists, the
 * associated scripts, the output created from the scripts, and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appears in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation. Kevin Atkinson makes no representations about the
 * suitability of this array for any purpose. It is provided "as is" without
 * express or implied warranty.
 *
 * Copyright (c) 2017-2025 Street Side Software <support@streetsidesoftware.nl>
 * Released under the MIT License.
 */
export const KNOWN_WORDS: ReadonlySet<string> = new Set(
  `
age ago air an app apr april aprils aril au aug august augusta augusts
aux ban bast bays bears between betweens can car cast cays dabs dad dads
dags dahs dais daks dams dan dans daws day days de dec decades december
decembers decide decides decodes del des doc drays drys dune feb
february fee few friday fridays go han hast hear hears jain jan jane
january joan jube jude judy juke jul july jun june junes jung junk juno
jupe jure jury jute keek lait las lase lash lass last lasts lats lear
least leek leeks lest list lost lsat lune lust mach macy man many map
mar mara marc march marche marci marco marcs marcy mare marg mari mark
marl mars marsh mart marx mary mast match may mays mazy meek monday
mondays mont monte montes month months monty moth moths mouth mouths my
near nears no not nov nova november novembers now oct october octobers
odt ont ott out pabst pact pant par part pase pash paso pass past pasta
paste pasto pasts pasty pats pay pays payt pear peek pest post psst
quarte quarter quartern quarterns quarters quartes quartet quartets rear
run rune saturday saturdays say says se see seek seep sep sept september
septembers set since sine singe step sunda sundae sundas sunday sundays
sundry tears thursday thursdays toady today todays toddy tody tokay
tomorrow tomorrows tuesday tuesdays un une untie until van wast weak web
wednesday wednesdays weed weeds week weekend weekends weeks ween weens
weep weeps weer wees yeah yeahs yean yeans year yearn yearns years yeas
yeats yesterday yesterdays
`
    .trim()
    .split(/\s+/)
);

/** Damerau-Levenshtein distance, stopping once it exceeds `bound`. */
export function editDistance(a: string, b: string, bound: number): number {
  if (Math.abs(a.length - b.length) > bound) return bound + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    rows.push(new Array<number>(b.length + 1).fill(0));
    rows[i][0] = i;
  }
  for (let j = 0; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = Number.POSITIVE_INFINITY;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        value = Math.min(value, rows[i - 2][j - 2] + 1);
      rows[i][j] = value;
      best = Math.min(best, value);
    }
    if (best > bound) return bound + 1;
  }
  return rows[a.length][b.length];
}
