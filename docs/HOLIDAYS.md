# Holidays

The named days [calendo](../README.md) reads as exact dates, with their flags, the names that differ by country and the names that ask instead.

calendo reads holidays as exact dates, in every form it reads a day: with a year (`Good Friday 2025`), with no year (the most recent one not after today), `next`, `last` and `this`, `the week before`, `since`, ranges and the rest. Each period's `rule` says how it was read: `Eid al-Fitr: 1 Shawwal in the Umm al-Qura calendar; local moon sighting can move it by a day`.

Days of other calendars come from the calendars built into `Intl` (Umm al-Qura, Hebrew, Chinese and Korean). Jewish days begin at sunset the evening before; the period is the civil day. A holiday is its own day, not the day off that replaces it on a weekend.

The word holiday after a named day reads as the day itself, also with public, bank, federal, national or official before it: `the Bastille Day holiday`, `the Good Friday bank holiday`, `the Thanksgiving holiday in the US`. After "the", it can take the place of the last word Day: `the Assumption holiday` is Assumption Day, but `the Canada holiday` is a trip there. A country may stand between a holiday and its year: `Veterans Day in the US in 2025`. Holidays in the plural (`the Easter holidays`) are a break around the day, and calendo asks which dates.

Each period read from a holiday lists it in `holidays`, so your app can see where the date comes from:

```ts
read("calls on Eid al-Fitr 2026", options);
// { kind: "period", label: "20 Mar 2026", ...,
//   holidays: [ { name: "Eid al-Fitr", calendar: "islamic-umalqura", basis: "calendar", observance: "calculated" } ] }
```

`observance: "calculated"` means calendo computed the date; where the day is kept by moon sighting, it can be a day apart. Set `religiousHolidays: "ask"` and Islamic and Jewish holidays ask instead, with the reason `observance` and the calculated period as the option.

<details>
<summary>🌍 Worldwide and Christian</summary>

| Holiday                                                                       | Date                                                                |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| New Year's Day · New Year's Eve, NYE                                          | 1 January · 31 December                                             |
| Epiphany, Three Kings' Day                                                    | 6 January                                                           |
| Candlemas                                                                     | 2 February                                                          |
| Valentine's Day                                                               | 14 February                                                         |
| Leap day                                                                      | 29 February                                                         |
| International Women's Day                                                     | 8 March                                                             |
| St Joseph's Day                                                               | 19 March                                                            |
| April Fools' Day                                                              | 1 April                                                             |
| Earth Day                                                                     | 22 April                                                            |
| May Day, International Workers' Day                                           | 1 May                                                               |
| VE Day                                                                        | 8 May                                                               |
| Assumption Day                                                                | 15 August                                                           |
| Halloween                                                                     | 31 October                                                          |
| All Saints' Day · All Souls' Day                                              | 1 November · 2 November                                             |
| Armistice Day                                                                 | 11 November                                                         |
| St Nicholas Day                                                               | 6 December                                                          |
| Immaculate Conception                                                         | 8 December                                                          |
| Christmas Eve · Christmas Day · Boxing Day, St Stephen's Day                  | 24 · 25 · 26 December                                               |
| Shrove Tuesday, Pancake Day, Mardi Gras · Ash Wednesday                       | 47 · 46 days before Western Easter                                  |
| Palm Sunday · Maundy Thursday · Good Friday · Holy Saturday                   | 7 · 3 · 2 · 1 days before Western Easter                            |
| Easter Sunday · Easter Monday                                                 | Western Easter by the Gregorian computus · the day after            |
| Ascension Day · Pentecost, Whit Sunday · Whit Monday                          | 39 · 49 · 50 days after Western Easter                              |
| Trinity Sunday · Corpus Christi Day                                           | 56 · 60 days after Western Easter                                   |
| Lent · Holy Week                                                              | Ash Wednesday to Holy Saturday · Palm Sunday to Holy Saturday       |
| Advent Sunday · Advent                                                        | the fourth Sunday before Christmas Day · from then to Christmas Eve |
| Orthodox Easter, Greek Easter · Orthodox Good Friday · Orthodox Easter Monday | Easter by the Julian computus, as a Gregorian date                  |

</details>

<details>
<summary>🇺🇸 United States · 🇨🇦 Canada</summary>

|       | Holiday                                                                | Date                                               |
| ----- | ---------------------------------------------------------------------- | -------------------------------------------------- |
| 🇺🇸    | Martin Luther King Jr. Day, MLK Day                                    | third Monday of January                            |
| 🇺🇸    | Groundhog Day                                                          | 2 February                                         |
| 🇺🇸    | Presidents' Day                                                        | third Monday of February, since 1971               |
| 🇺🇸    | Cinco de Mayo                                                          | 5 May                                              |
| 🇺🇸    | US Memorial Day                                                        | last Monday of May, since 1971                     |
| 🇺🇸    | US Flag Day                                                            | 14 June                                            |
| 🇺🇸    | Juneteenth                                                             | 19 June                                            |
| 🇺🇸    | US Independence Day, Fourth of July                                    | 4 July                                             |
| 🇺🇸 🇨🇦 | US Labor Day, Canadian Labour Day                                      | first Monday of September                          |
| 🇺🇸    | US Constitution Day                                                    | 17 September                                       |
| 🇺🇸    | Columbus Day · Indigenous Peoples' Day                                 | second Monday of October; Columbus Day since 1971  |
| 🇺🇸    | Veterans Day                                                           | 11 November; asked for 1971 to 1977, when it moved |
| 🇺🇸    | US Thanksgiving                                                        | fourth Thursday of November, since 1942            |
| 🇺🇸    | Black Friday · Small Business Saturday · Cyber Monday · Giving Tuesday | 1 · 2 · 4 · 5 days after US Thanksgiving           |
| 🇨🇦    | National Indigenous Peoples Day                                        | 21 June                                            |
| 🇨🇦    | Canada Day                                                             | 1 July                                             |
| 🇨🇦    | Victoria Day                                                           | the Monday before 25 May, since 1952               |
| 🇨🇦    | Civic Holiday                                                          | first Monday of August                             |
| 🇨🇦    | Canadian Thanksgiving                                                  | second Monday of October, since 1957               |

</details>

<details>
<summary>🇬🇧 United Kingdom · 🇮🇪 Ireland · 🇦🇺 Australia · 🇳🇿 New Zealand</summary>

|       | Holiday                                                          | Date                                                                   |
| ----- | ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 🇬🇧    | Burns Night                                                      | 25 January                                                             |
| 🇬🇧    | St David's Day · St George's Day · St Andrew's Day               | 1 March · 23 April · 30 November                                       |
| 🇮🇪    | St Patrick's Day                                                 | 17 March                                                               |
| 🇬🇧 🇮🇪 | Mothering Sunday                                                 | the fourth Sunday of Lent                                              |
| 🇬🇧    | Early May bank holiday                                           | first Monday of May, since 1978; asked in 1995 and 2020, when it moved |
| 🇬🇧    | Spring bank holiday                                              | last Monday of May, since 1971; asked in 1977, 2002, 2012 and 2022     |
| 🇬🇧    | Summer bank holiday in England and Wales                         | last Monday of August, since 1971                                      |
| 🇬🇧 🇮🇪 | Summer bank holiday in Scotland · August bank holiday in Ireland | first Monday of August                                                 |
| 🇮🇪    | June bank holiday · October bank holiday                         | first Monday of June · last Monday of October, since 1977              |
| 🇬🇧    | Bonfire Night, Guy Fawkes Night                                  | 5 November                                                             |
| 🇬🇧    | Remembrance Sunday                                               | second Sunday of November, since 1956                                  |
| 🇬🇧    | Hogmanay                                                         | 31 December                                                            |
| 🇦🇺    | Australia Day · ANZAC Day                                        | 26 January · 25 April                                                  |
| 🇳🇿    | Waitangi Day · New Zealand's Labour Day                          | 6 February · fourth Monday of October                                  |

</details>

<details>
<summary>🇦🇪 🇸🇦 🇶🇦 🇰🇼 🇧🇭 Gulf, and Islamic holidays</summary>

|     | Holiday                                                  | Date                                                                                |
| --- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 🇦🇪  | UAE National Day, Eid Al Etihad                          | 2 December                                                                          |
| 🇦🇪  | UAE Commemoration Day · UAE Flag Day                     | 30 November · 3 November                                                            |
| 🇸🇦  | Saudi National Day · Saudi Founding Day · Saudi Flag Day | 23 September · 22 February · 11 March                                               |
| 🇶🇦  | Qatar National Day                                       | 18 December                                                                         |
| 🇰🇼  | Kuwait National Day · Kuwait Liberation Day              | 25 February · 26 February                                                           |
| 🇧🇭  | Bahrain National Day                                     | 16 December                                                                         |
| 🇪🇬  | Egypt's National Day                                     | 23 July                                                                             |
| 🌍  | Ramadan                                                  | the month of Ramadan                                                                |
| 🌍  | Eid al-Fitr                                              | 1 Shawwal                                                                           |
| 🌍  | Arafat Day · Eid al-Adha                                 | 9 · 10 Dhu al-Hijjah                                                                |
| 🌍  | Islamic New Year · Ashura                                | 1 · 10 Muharram                                                                     |
| 🌍  | Isra and Mi'raj                                          | 27 Rajab                                                                            |
| 🌍  | Laylat al-Qadr · Night of Power                          | 27 Ramadan                                                                          |
| 🌍  | Mawlid                                                   | 12 Rabi' al-Awwal in most countries, 17 in Iran: read with `country`, asked without |

Islamic days follow the Umm al-Qura calendar; local moon sighting can move them by a day, and the rule says so.

</details>

<details>
<summary>🌍 Jewish holidays</summary>

| Holiday       | Date in the Hebrew calendar                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------------- |
| Rosh Hashanah | 1 and 2 Tishrei                                                                                          |
| Yom Kippur    | 10 Tishrei                                                                                               |
| Sukkot        | 15 to 21 Tishrei                                                                                         |
| Hanukkah      | eight days from 25 Kislev                                                                                |
| Purim         | 14 Adar, Adar II in a leap year                                                                          |
| Passover      | 15 to 21 Nisan in Israel, to 22 Nisan elsewhere: read with `country` IL, asked between the two otherwise |
| Shavuot       | 6 Sivan in Israel, 6 and 7 Sivan elsewhere: read with `country` IL, asked between the two otherwise      |
| Tisha B'Av    | 9 Av, or 10 Av when 9 Av is a Saturday                                                                   |

Each begins at sunset the evening before; the period is the civil day or days.

</details>

<details>
<summary>🇨🇳 Chinese · 🇰🇷 Korean</summary>

|     | Holiday                                                    | Date                                                       |
| --- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| 🇨🇳  | Chinese New Year, Spring Festival · Chinese New Year's Eve | first day of the first month · the day before              |
| 🇨🇳  | Lantern Festival                                           | 15th day of the first month                                |
| 🇨🇳  | Dragon Boat Festival                                       | 5th day of the fifth month                                 |
| 🇨🇳  | Mid-Autumn Festival                                        | 15th day of the eighth month                               |
| 🇰🇷  | Seollal · Chuseok                                          | the same days in the Korean calendar                       |
| 🌏  | Lunar New Year                                             | Chinese New Year; Seollal with `country` KR; asked with VN |

The day a month starts is checked against the new moon and its solar term. When the new moon falls within minutes of midnight in Beijing or Seoul, calendars disagree, so the day is asked about (Chinese New Year 2027 and 2030).

</details>

<details>
<summary>🗺️ National days</summary>

|     | Holiday                                                                         | Date                                                            |
| --- | ------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 🇫🇷  | Bastille Day                                                                    | 14 July                                                         |
| 🇩🇪  | German Unity Day                                                                | 3 October, since 1990                                           |
| 🇮🇹  | Italy's Republic Day · Italy's Liberation Day                                   | 2 June, since 2001 · 25 April                                   |
| 🇪🇸  | Spain's National Day                                                            | 12 October                                                      |
| 🇵🇹  | Portugal Day · Portugal's Freedom Day                                           | 10 June · 25 April                                              |
| 🇳🇱  | King's Day · Dutch Liberation Day                                               | 27 April, or 26 April when that is a Sunday, since 2014 · 5 May |
| 🇧🇪  | Belgian National Day                                                            | 21 July                                                         |
| 🇨🇭  | Swiss National Day                                                              | 1 August                                                        |
| 🇳🇴  | Norway's Constitution Day                                                       | 17 May                                                          |
| 🇸🇪  | Sweden's National Day                                                           | 6 June                                                          |
| 🇩🇰  | Denmark's Constitution Day                                                      | 5 June                                                          |
| 🇵🇱  | Polish Independence Day · Poland's Constitution Day                             | 11 November · 3 May                                             |
| 🇬🇷  | Greek Independence Day                                                          | 25 March                                                        |
| 🇺🇦  | Ukrainian Independence Day                                                      | 24 August                                                       |
| 🇷🇺  | Russia's Victory Day · Russia's Unity Day                                       | 9 May · 4 November                                              |
| 🇹🇷  | Turkish Republic Day                                                            | 29 October                                                      |
| 🇲🇽  | Mexico's Independence Day                                                       | 16 September                                                    |
| 🇧🇷  | Brazil's Independence Day                                                       | 7 September                                                     |
| 🇦🇷  | Argentina's Independence Day                                                    | 9 July                                                          |
| 🇨🇱  | Chile's Independence Day                                                        | 18 September                                                    |
| 🇨🇴  | Colombia's Independence Day                                                     | 20 July                                                         |
| 🇵🇪  | Peru's Independence Day                                                         | 28 July                                                         |
| 🇮🇳  | India's Republic Day · India's Independence Day · Gandhi Jayanti                | 26 January · 15 August · 2 October                              |
| 🇵🇰  | Pakistan Day · Pakistan's Independence Day                                      | 23 March · 14 August                                            |
| 🇧🇩  | Bangladesh's Independence Day · Bangladesh's Victory Day                        | 26 March · 16 December                                          |
| 🇵🇭  | Philippine Independence Day                                                     | 12 June, since 1962                                             |
| 🇨🇳  | China's National Day                                                            | 1 October                                                       |
| 🇯🇵  | Japan's National Foundation Day · Japan's Constitution Day                      | 11 February · 3 May                                             |
| 🇰🇷  | Korea's National Foundation Day · Korea's Liberation Day · Korea's Memorial Day | 3 October · 15 August · 6 June                                  |
| 🇸🇬  | Singapore's National Day                                                        | 9 August                                                        |
| 🇲🇾  | Merdeka Day · Malaysia Day                                                      | 31 August · 16 September                                        |
| 🇮🇩  | Indonesia's Independence Day                                                    | 17 August                                                       |
| 🇻🇳  | Vietnam's National Day                                                          | 2 September                                                     |
| 🇳🇬  | Nigeria's Independence Day                                                      | 1 October                                                       |
| 🇰🇪  | Jamhuri Day                                                                     | 12 December                                                     |
| 🇿🇦  | South Africa's Freedom Day                                                      | 27 April                                                        |

</details>

<details>
<summary>💐 Mother's Day and Father's Day</summary>

| Mother's Day                                      | Where                                        |
| ------------------------------------------------- | -------------------------------------------- |
| second Sunday of May                              | 🇺🇸 🇨🇦 🇦🇺 🇳🇿 🇮🇳 🇯🇵 🇨🇳 🇧🇷 🇮🇹 🇳🇱 🇹🇷 🇬🇷 and more |
| Mothering Sunday, the fourth Sunday of Lent       | 🇬🇧 🇮🇪                                        |
| 21 March                                          | Arab countries                               |
| 10 May                                            | 🇲🇽 🇬🇹 🇸🇻                                     |
| first Sunday of May                               | 🇪🇸 🇵🇹                                        |
| 26 May · 12 August · 22 December                  | 🇵🇱 · 🇹🇭 · 🇮🇩                                 |
| third Sunday of October · last Sunday of November | 🇦🇷 · 🇷🇺                                      |

| Father's Day                                       | Where                               |
| -------------------------------------------------- | ----------------------------------- |
| third Sunday of June                               | 🇺🇸 🇨🇦 🇬🇧 🇮🇪 🇮🇳 🇫🇷 🇲🇽 🇦🇷 🇯🇵 and more |
| first Sunday of September                          | 🇦🇺 🇳🇿                               |
| 19 March, St Joseph's Day                          | 🇪🇸 🇮🇹 🇵🇹                            |
| Ascension Day · second Sunday of August · 8 August | 🇩🇪 · 🇧🇷 · 🇹🇼                        |

</details>

## Names that differ by country

Some names mean a different day in different countries. Set `country` (ISO 3166-1 alpha-2) and they read as that country's day; without it, or in a country without that day, calendo asks with the common countries' days as exact options, the most used first, at most six. A name that names its country reads either way: `US Thanksgiving`, `Canadian Thanksgiving`, `UAE National Day`, `India's Independence Day`, and so does one with the country after it: `Independence Day in India`, `Mother's Day in the UK`.

```ts
read("sales since Thanksgiving", {
  now,
  timeZone,
  conventions: { country: "CA" }
});
// the second Monday of October

read("sales since Thanksgiving", { now, timeZone });
// { kind: "question", reason: "country", options: [
//   { label: "since US Thanksgiving, 26 Nov 2026 to 7 Dec 2026", ... },
//   { label: "since Canadian Thanksgiving, 12 Oct 2026 to 7 Dec 2026", ... } ] }
```

The names: Thanksgiving, Independence Day, National Day, Republic Day, Labour Day and Labor Day, Memorial Day, Mother's Day, Father's Day, Flag Day, Constitution Day, Liberation Day, Victory Day, Freedom Day, Unity Day, National Foundation Day, Founding Day, Commemoration Day, Mawlid, Passover, Shavuot, the August bank holiday, Lunar New Year and the Mid-Autumn Festival.

## Names that ask instead

- **Christmas, Easter, New Year**: the day, the season or the weekend. "Christmas Day", "Easter Sunday" and "New Year's Day" read.
- **Eid, the summer bank holiday**: two days (Eid al-Fitr or Eid al-Adha; England and Wales or Scotland), both offered.
- **Diwali, Holi, Navratri, Dussehra, Vesak, Qingming, Tet, Nowruz**: their calendars are not built into `Intl`, so the day cannot be computed.
- **Carnival, Twelfth Night, Whitsun**: more than one meaning.
- **A day that cannot be told for certain**: a runtime without the calendar (a small-ICU build), a new moon at midnight, a year before a rule held ("Memorial Day 1965"), a year a bank holiday moved.

Your own days go in `namedDays`, with the same rules: a fixed date, a weekday of a month, days from Easter or from another named day, a day of another calendar, a length. See [API.md](../API.md#named-days).
