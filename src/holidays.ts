import type { NamedDay } from "./conventions";

const MAY_FIRST = [
  "CN",
  "ID",
  "BR",
  "MX",
  "RU",
  "DE",
  "FR",
  "IT",
  "ES",
  "PT",
  "PL",
  "TR",
  "GR",
  "ZA",
  "NG",
  "KE",
  "EG",
  "PH",
  "SG",
  "MY",
  "VN",
  "TH",
  "AR",
  "CL",
  "CO",
  "PE",
  "SE",
  "NO",
  "FI",
  "AT",
  "BE",
  "HK",
  "TW",
  "PK",
  "BD"
];

const by = (
  day: string,
  countries: readonly string[]
): Record<string, string> =>
  Object.fromEntries(countries.map((country) => [country, day]));

export const DEFAULT_NAMED_DAYS: readonly NamedDay[] = [
  { names: ["New Year's Day", "New Year Day"], month: 1, day: 1 },
  { names: ["New Year's Eve", "New Year Eve", "NYE"], month: 12, day: 31 },
  { names: ["Christmas Day", "Xmas Day"], month: 12, day: 25 },
  { names: ["Christmas Eve", "Xmas Eve"], month: 12, day: 24 },
  { names: ["Boxing Day"], month: 12, day: 26 },
  { names: ["St Stephen's Day", "Saint Stephen's Day"], month: 12, day: 26 },
  {
    names: ["Valentine's Day", "Saint Valentine's Day", "St. Valentine's Day"],
    month: 2,
    day: 14
  },
  { names: ["Halloween", "Hallowe'en"], month: 10, day: 31 },
  {
    names: [
      "St Patrick's Day",
      "Saint Patrick's Day",
      "St. Paddy's Day",
      "Paddy's Day"
    ],
    month: 3,
    day: 17
  },
  { names: ["Juneteenth"], month: 6, day: 19 },
  { names: ["Bastille Day"], month: 7, day: 14 },
  { names: ["ANZAC Day"], month: 4, day: 25 },
  { names: ["Australia Day"], month: 1, day: 26 },
  { names: ["Waitangi Day"], month: 2, day: 6 },
  { names: ["Earth Day"], month: 4, day: 22 },
  { names: ["Epiphany", "Three Kings' Day"], month: 1, day: 6 },
  {
    names: ["the first day of Kwanzaa", "first day of Kwanzaa"],
    month: 12,
    day: 26
  },
  { names: ["Kwanzaa"], month: 12, day: 26, length: 7 },
  { names: ["Leap Day"], month: 2, day: 29 },
  {
    names: [
      "India's Independence Day",
      "Indian Independence Day",
      "Independence Day of India"
    ],
    month: 8,
    day: 15
  },
  {
    names: [
      "India's Republic Day",
      "Indian Republic Day",
      "Republic Day of India"
    ],
    month: 1,
    day: 26
  },
  { names: ["Gandhi Jayanti"], month: 10, day: 2 },
  {
    names: ["April Fools' Day", "April Fool's Day", "All Fools' Day"],
    month: 4,
    day: 1
  },
  { names: ["International Women's Day"], month: 3, day: 8 },
  { names: ["May Day"], month: 5, day: 1 },
  {
    names: [
      "International Workers' Day",
      "Workers' Day",
      "International Labour Day",
      "International Labor Day"
    ],
    month: 5,
    day: 1
  },
  {
    names: ["All Saints' Day", "All Hallows' Day", "Hallowmas"],
    month: 11,
    day: 1
  },
  { names: ["All Souls' Day"], month: 11, day: 2 },
  { names: ["Armistice Day"], month: 11, day: 11 },
  {
    names: ["St Nicholas Day", "Saint Nicholas Day", "St Nicholas' Day"],
    month: 12,
    day: 6
  },
  { names: ["Candlemas"], month: 2, day: 2 },
  {
    names: ["Assumption Day", "Feast of the Assumption", "Assumption of Mary"],
    month: 8,
    day: 15
  },
  {
    names: [
      "Immaculate Conception",
      "Feast of the Immaculate Conception",
      "Immaculate Conception Day"
    ],
    month: 12,
    day: 8
  },
  {
    names: ["VE Day", "V-E Day", "Victory in Europe Day"],
    month: 5,
    day: 8
  },
  {
    names: ["Shrove Tuesday", "Pancake Day", "Pancake Tuesday"],
    easter: "western",
    offset: -47
  },
  { names: ["Mardi Gras", "Fat Tuesday"], easter: "western", offset: -47 },
  { names: ["Ash Wednesday"], easter: "western", offset: -46 },
  {
    names: ["Mothering Sunday"],
    easter: "western",
    offset: -21,
    description: "the fourth Sunday of Lent, three weeks before Western Easter"
  },
  { names: ["Palm Sunday"], easter: "western", offset: -7 },
  { names: ["Maundy Thursday"], easter: "western", offset: -3 },
  { names: ["Good Friday"], easter: "western", offset: -2 },
  { names: ["Holy Saturday", "Easter Eve"], easter: "western", offset: -1 },
  { names: ["Easter Sunday", "Easter Day"], easter: "western" },
  { names: ["Easter Monday"], easter: "western", offset: 1 },
  {
    names: ["Ascension Day", "Ascension Thursday", "Feast of the Ascension"],
    easter: "western",
    offset: 39
  },
  {
    names: ["Pentecost", "Pentecost Sunday", "Whit Sunday", "Whitsunday"],
    easter: "western",
    offset: 49
  },
  {
    names: ["Whit Monday", "Pentecost Monday", "Whitmonday"],
    easter: "western",
    offset: 50
  },
  { names: ["Trinity Sunday"], easter: "western", offset: 56 },
  {
    names: [
      "Corpus Christi Day",
      "Feast of Corpus Christi",
      "Corpus Christi Thursday"
    ],
    easter: "western",
    offset: 60
  },
  {
    names: ["Lent"],
    easter: "western",
    offset: -46,
    through: "Holy Saturday",
    description: "from Ash Wednesday to Holy Saturday, before Western Easter"
  },
  {
    names: ["Holy Week"],
    easter: "western",
    offset: -7,
    length: 7,
    description: "from Palm Sunday to Holy Saturday, before Western Easter"
  },
  {
    names: [
      "Orthodox Easter",
      "Orthodox Easter Sunday",
      "Greek Easter",
      "Greek Orthodox Easter",
      "Russian Orthodox Easter",
      "Eastern Orthodox Easter"
    ],
    easter: "orthodox"
  },
  { names: ["Orthodox Good Friday"], easter: "orthodox", offset: -2 },
  { names: ["Orthodox Easter Monday"], easter: "orthodox", offset: 1 },
  {
    names: [
      "Advent Sunday",
      "the First Sunday of Advent",
      "First Sunday of Advent"
    ],
    month: 12,
    day: 25,
    weekday: "sunday",
    nth: -4
  },
  {
    names: ["Advent"],
    month: 12,
    day: 25,
    weekday: "sunday",
    nth: -4,
    through: "Christmas Eve",
    description:
      "from Advent Sunday, the fourth Sunday before Christmas Day, to Christmas Eve"
  },
  {
    names: [
      "Martin Luther King Jr. Day",
      "Martin Luther King Day",
      "MLK Day",
      "MLK Jr. Day"
    ],
    month: 1,
    weekday: "monday",
    nth: 3
  },
  {
    names: [
      "Presidents' Day",
      "President's Day",
      "Presidents Day",
      "Washington's Birthday"
    ],
    month: 2,
    weekday: "monday",
    nth: 3,
    since: 1971
  },
  {
    names: [
      "US Memorial Day",
      "American Memorial Day",
      "Memorial Day in the US"
    ],
    month: 5,
    weekday: "monday",
    nth: -1,
    since: 1971
  },
  {
    names: ["Korea's Memorial Day", "Korean Memorial Day", "Hyeonchungil"],
    month: 6,
    day: 6
  },
  {
    names: [
      "US Independence Day",
      "American Independence Day",
      "Independence Day in the US",
      "Fourth of July"
    ],
    month: 7,
    day: 4
  },
  {
    names: [
      "Labor Day in the US and Canada",
      "US Labor Day",
      "American Labor Day",
      "Labor Day in the US",
      "Canadian Labour Day",
      "Labour Day in Canada"
    ],
    month: 9,
    weekday: "monday",
    nth: 1,
    since: 1894
  },
  {
    names: [
      "New Zealand's Labour Day",
      "New Zealand Labour Day",
      "Labour Day in New Zealand"
    ],
    month: 10,
    weekday: "monday",
    nth: 4,
    since: 1910
  },
  {
    names: ["Columbus Day"],
    month: 10,
    weekday: "monday",
    nth: 2,
    since: 1971
  },
  {
    names: ["Indigenous Peoples' Day"],
    month: 10,
    weekday: "monday",
    nth: 2
  },
  {
    names: ["Veterans Day", "Veterans' Day"],
    month: 11,
    day: 11,
    except: [1971, 1972, 1973, 1974, 1975, 1976, 1977]
  },
  {
    names: [
      "US Thanksgiving",
      "American Thanksgiving",
      "Thanksgiving in the US",
      "Thanksgiving Day in the US"
    ],
    month: 11,
    weekday: "thursday",
    nth: 4,
    since: 1942
  },
  { names: ["Black Friday"], after: "US Thanksgiving", offset: 1 },
  { names: ["Small Business Saturday"], after: "US Thanksgiving", offset: 2 },
  { names: ["Cyber Monday"], after: "US Thanksgiving", offset: 4 },
  {
    names: ["Giving Tuesday", "GivingTuesday"],
    after: "US Thanksgiving",
    offset: 5
  },
  { names: ["Groundhog Day"], month: 2, day: 2 },
  { names: ["Cinco de Mayo"], month: 5, day: 5 },
  { names: ["US Flag Day", "American Flag Day"], month: 6, day: 14 },
  {
    names: ["US Constitution Day", "American Constitution Day"],
    month: 9,
    day: 17
  },
  {
    names: ["Canadian Thanksgiving", "Thanksgiving in Canada"],
    month: 10,
    weekday: "monday",
    nth: 2,
    since: 1957
  },
  {
    names: ["Victoria Day"],
    month: 5,
    day: 25,
    weekday: "monday",
    nth: -1,
    since: 1952
  },
  { names: ["Canada Day", "Dominion Day"], month: 7, day: 1 },
  { names: ["Civic Holiday"], month: 8, weekday: "monday", nth: 1 },
  { names: ["National Indigenous Peoples Day"], month: 6, day: 21 },
  { names: ["Burns Night"], month: 1, day: 25 },
  { names: ["St David's Day", "Saint David's Day"], month: 3, day: 1 },
  { names: ["St George's Day", "Saint George's Day"], month: 4, day: 23 },
  { names: ["St Andrew's Day", "Saint Andrew's Day"], month: 11, day: 30 },
  {
    names: ["Bonfire Night", "Guy Fawkes Night", "Guy Fawkes Day"],
    month: 11,
    day: 5
  },
  { names: ["Hogmanay"], month: 12, day: 31 },
  {
    names: ["Remembrance Sunday"],
    month: 11,
    weekday: "sunday",
    nth: 2,
    since: 1956
  },
  {
    names: [
      "Early May Bank Holiday",
      "May Day Bank Holiday",
      "May Bank Holiday"
    ],
    month: 5,
    weekday: "monday",
    nth: 1,
    since: 1978,
    except: [1995, 2020]
  },
  {
    names: ["Spring Bank Holiday", "Late May Bank Holiday"],
    month: 5,
    weekday: "monday",
    nth: -1,
    since: 1971,
    except: [1977, 2002, 2012, 2022]
  },
  {
    names: [
      "the Summer Bank Holiday in England and Wales",
      "Summer Bank Holiday in England and Wales",
      "Summer Bank Holiday in England",
      "Summer Bank Holiday in Wales",
      "English Summer Bank Holiday"
    ],
    month: 8,
    weekday: "monday",
    nth: -1,
    since: 1971
  },
  {
    names: [
      "the Summer Bank Holiday in Scotland",
      "Summer Bank Holiday in Scotland",
      "Scottish Summer Bank Holiday"
    ],
    month: 8,
    weekday: "monday",
    nth: 1
  },
  {
    names: [
      "the August Bank Holiday in Ireland",
      "August Bank Holiday in Ireland",
      "Irish August Bank Holiday"
    ],
    month: 8,
    weekday: "monday",
    nth: 1
  },
  { names: ["June Bank Holiday"], month: 6, weekday: "monday", nth: 1 },
  {
    names: ["October Bank Holiday"],
    month: 10,
    weekday: "monday",
    nth: -1,
    since: 1977
  },
  {
    names: [
      "UAE National Day",
      "Emirati National Day",
      "National Day of the UAE",
      "UAE Union Day",
      "Eid Al Etihad"
    ],
    month: 12,
    day: 2
  },
  {
    names: [
      "UAE Commemoration Day",
      "Commemoration Day in the UAE",
      "UAE Martyrs' Day",
      "Emirati Martyrs' Day"
    ],
    month: 11,
    day: 30
  },
  { names: ["UAE Flag Day", "Emirati Flag Day"], month: 11, day: 3 },
  {
    names: [
      "Saudi National Day",
      "Saudi Arabia's National Day",
      "Saudi Arabia National Day",
      "National Day of Saudi Arabia",
      "KSA National Day"
    ],
    month: 9,
    day: 23
  },
  {
    names: [
      "Saudi Founding Day",
      "Founding Day of Saudi Arabia",
      "KSA Founding Day"
    ],
    month: 2,
    day: 22
  },
  { names: ["Saudi Flag Day", "KSA Flag Day"], month: 3, day: 11 },
  {
    names: [
      "Qatar National Day",
      "Qatar's National Day",
      "Qatari National Day"
    ],
    month: 12,
    day: 18
  },
  {
    names: [
      "Kuwait National Day",
      "Kuwait's National Day",
      "Kuwaiti National Day"
    ],
    month: 2,
    day: 25
  },
  {
    names: [
      "Kuwait Liberation Day",
      "Kuwait's Liberation Day",
      "Kuwaiti Liberation Day"
    ],
    month: 2,
    day: 26
  },
  {
    names: [
      "Bahrain National Day",
      "Bahrain's National Day",
      "Bahraini National Day"
    ],
    month: 12,
    day: 16
  },
  {
    names: [
      "Ramadan",
      "Ramadhan",
      "Ramzan",
      "the month of Ramadan",
      "month of Ramadan"
    ],
    calendar: "islamic-umalqura",
    month: 9,
    day: 1,
    length: "month",
    description: "the month of Ramadan in the Umm al-Qura calendar"
  },
  {
    names: ["Eid al-Fitr", "Eid ul-Fitr", "Eid el-Fitr", "Id al-Fitr"],
    calendar: "islamic-umalqura",
    month: 10,
    day: 1
  },
  {
    names: ["Eid al-Adha", "Eid ul-Adha", "Eid el-Adha", "Bakrid", "Bakra Eid"],
    calendar: "islamic-umalqura",
    month: 12,
    day: 10
  },
  {
    names: ["Arafat Day", "Day of Arafah", "Arafah Day", "Day of Arafat"],
    calendar: "islamic-umalqura",
    month: 12,
    day: 9
  },
  {
    names: ["Islamic New Year", "Islamic New Year's Day", "Hijri New Year"],
    calendar: "islamic-umalqura",
    month: 1,
    day: 1
  },
  {
    names: ["Ashura", "Day of Ashura", "Ashoura"],
    calendar: "islamic-umalqura",
    month: 1,
    day: 10
  },
  {
    names: ["Mawlid on 12 Rabi' al-Awwal"],
    calendar: "islamic-umalqura",
    month: 3,
    day: 12
  },
  {
    names: ["Mawlid on 17 Rabi' al-Awwal"],
    calendar: "islamic-umalqura",
    month: 3,
    day: 17
  },
  {
    names: [
      "Isra and Mi'raj",
      "Isra' and Mi'raj",
      "Isra Mi'raj",
      "Al Isra' wal Mi'raj",
      "Isra wal Mi'raj",
      "Lailat al-Mi'raj",
      "Laylat al-Mi'raj",
      "Shab-e-Mi'raj"
    ],
    calendar: "islamic-umalqura",
    month: 7,
    day: 27
  },
  {
    names: [
      "Laylat al-Qadr",
      "Lailat al-Qadr",
      "Laylat ul-Qadr",
      "Night of Power",
      "Night of Decree",
      "Shab-e-Qadr"
    ],
    calendar: "islamic-umalqura",
    month: 9,
    day: 27
  },
  {
    names: [
      "Rosh Hashanah",
      "Rosh Hashana",
      "Rosh HaShanah",
      "Jewish New Year"
    ],
    calendar: "hebrew",
    month: "tishrei",
    day: 1,
    length: 2
  },
  {
    names: ["Yom Kippur", "Day of Atonement"],
    calendar: "hebrew",
    month: "tishrei",
    day: 10
  },
  {
    names: ["Sukkot", "Succot", "Sukkos", "Feast of Tabernacles"],
    calendar: "hebrew",
    month: "tishrei",
    day: 15,
    length: 7
  },
  {
    names: ["Hanukkah", "Chanukah", "Hanukah", "Hannukah", "Chanuka"],
    calendar: "hebrew",
    month: "kislev",
    day: 25,
    length: 8
  },
  { names: ["Purim"], calendar: "hebrew", month: "adar", day: 14 },
  {
    names: ["seven-day Passover", "Passover in Israel"],
    calendar: "hebrew",
    month: "nisan",
    day: 15,
    length: 7
  },
  {
    names: ["eight-day Passover"],
    calendar: "hebrew",
    month: "nisan",
    day: 15,
    length: 8
  },
  {
    names: ["one-day Shavuot", "Shavuot in Israel"],
    calendar: "hebrew",
    month: "sivan",
    day: 6
  },
  {
    names: ["two-day Shavuot"],
    calendar: "hebrew",
    month: "sivan",
    day: 6,
    length: 2
  },
  {
    names: [
      "Tisha B'Av",
      "Tisha BeAv",
      "Tishah B'Av",
      "Tisha B'Ab",
      "Ninth of Av"
    ],
    calendar: "hebrew",
    month: "av",
    day: 9,
    shift: { on: "saturday", days: 1 }
  },
  {
    names: ["Chinese New Year", "Chinese New Year's Day", "Spring Festival"],
    calendar: "chinese",
    month: 1,
    day: 1
  },
  {
    names: ["Chinese New Year's Eve"],
    after: "Chinese New Year",
    offset: -1
  },
  {
    names: ["Lantern Festival", "Yuanxiao Festival"],
    calendar: "chinese",
    month: 1,
    day: 15
  },
  {
    names: ["Dragon Boat Festival", "Duanwu Festival", "Tuen Ng Festival"],
    calendar: "chinese",
    month: 5,
    day: 5
  },
  {
    names: ["Chinese Mid-Autumn Festival"],
    calendar: "chinese",
    month: 8,
    day: 15
  },
  {
    names: ["Seollal", "Korean New Year", "Korean Lunar New Year"],
    calendar: "dangi",
    month: 1,
    day: 1
  },
  {
    names: ["Chuseok", "Korean Thanksgiving", "Hangawi"],
    calendar: "dangi",
    month: 8,
    day: 15
  },
  {
    names: ["German Unity Day", "Day of German Unity"],
    month: 10,
    day: 3,
    since: 1990
  },
  {
    names: [
      "Italy's Republic Day",
      "Italian Republic Day",
      "Festa della Repubblica"
    ],
    month: 6,
    day: 2,
    since: 2001
  },
  { names: ["Portugal Day"], month: 6, day: 10 },
  {
    names: [
      "Spain's National Day",
      "Spanish National Day",
      "National Day of Spain",
      "Hispanic Day"
    ],
    month: 10,
    day: 12
  },
  {
    names: ["King's Day", "Dutch King's Day", "Koningsdag"],
    month: 4,
    day: 27,
    shift: { on: "sunday", days: -1 },
    since: 2014,
    description: "27 April, or 26 April when 27 April is a Sunday"
  },
  {
    names: [
      "Norway's Constitution Day",
      "Norwegian Constitution Day",
      "Norway's National Day",
      "Syttende Mai"
    ],
    month: 5,
    day: 17
  },
  {
    names: [
      "Sweden's National Day",
      "Swedish National Day",
      "National Day of Sweden"
    ],
    month: 6,
    day: 6
  },
  { names: ["Swiss National Day"], month: 8, day: 1 },
  {
    names: ["Belgian National Day", "Belgium's National Day"],
    month: 7,
    day: 21
  },
  {
    names: ["Greek Independence Day", "Greece's Independence Day"],
    month: 3,
    day: 25
  },
  {
    names: ["Polish Independence Day", "Poland's Independence Day"],
    month: 11,
    day: 11
  },
  {
    names: [
      "Ukrainian Independence Day",
      "Ukraine's Independence Day",
      "Independence Day of Ukraine"
    ],
    month: 8,
    day: 24
  },
  {
    names: [
      "Turkish Republic Day",
      "Turkey's Republic Day",
      "Republic Day of Turkey"
    ],
    month: 10,
    day: 29
  },
  {
    names: ["Mexico's Independence Day", "Mexican Independence Day"],
    month: 9,
    day: 16
  },
  {
    names: ["Brazil's Independence Day", "Brazilian Independence Day"],
    month: 9,
    day: 7
  },
  {
    names: [
      "Argentina's Independence Day",
      "Argentine Independence Day",
      "Argentinian Independence Day"
    ],
    month: 7,
    day: 9
  },
  {
    names: ["Chile's Independence Day", "Chilean Independence Day"],
    month: 9,
    day: 18
  },
  {
    names: ["Colombia's Independence Day", "Colombian Independence Day"],
    month: 7,
    day: 20
  },
  {
    names: ["Peru's Independence Day", "Peruvian Independence Day"],
    month: 7,
    day: 28
  },
  { names: ["Pakistan Day", "Pakistan Resolution Day"], month: 3, day: 23 },
  {
    names: [
      "Pakistan's Independence Day",
      "Pakistani Independence Day",
      "Independence Day of Pakistan"
    ],
    month: 8,
    day: 14
  },
  {
    names: [
      "Bangladesh's Independence Day",
      "Bangladeshi Independence Day",
      "Independence Day of Bangladesh"
    ],
    month: 3,
    day: 26
  },
  {
    names: [
      "Bangladesh's Victory Day",
      "Bangladeshi Victory Day",
      "Victory Day of Bangladesh"
    ],
    month: 12,
    day: 16
  },
  {
    names: [
      "Philippine Independence Day",
      "Philippines Independence Day",
      "Independence Day of the Philippines"
    ],
    month: 6,
    day: 12,
    since: 1962
  },
  {
    names: [
      "China's National Day",
      "Chinese National Day",
      "National Day of China"
    ],
    month: 10,
    day: 1
  },
  {
    names: [
      "Japan's National Foundation Day",
      "Japanese National Foundation Day",
      "Kenkoku Kinen no Hi"
    ],
    month: 2,
    day: 11
  },
  {
    names: [
      "Korea's National Foundation Day",
      "Korean National Foundation Day",
      "Gaecheonjeol"
    ],
    month: 10,
    day: 3
  },
  {
    names: ["Korea's Liberation Day", "Korean Liberation Day", "Gwangbokjeol"],
    month: 8,
    day: 15
  },
  {
    names: [
      "Singapore's National Day",
      "Singapore National Day",
      "National Day of Singapore"
    ],
    month: 8,
    day: 9
  },
  { names: ["Malaysia Day"], month: 9, day: 16 },
  {
    names: [
      "Merdeka Day",
      "Malaysia's Independence Day",
      "Malaysian Independence Day",
      "Malaysia's National Day"
    ],
    month: 8,
    day: 31
  },
  {
    names: [
      "Indonesia's Independence Day",
      "Indonesian Independence Day",
      "Independence Day of Indonesia"
    ],
    month: 8,
    day: 17
  },
  {
    names: [
      "Vietnam's National Day",
      "Vietnamese National Day",
      "National Day of Vietnam"
    ],
    month: 9,
    day: 2
  },
  {
    names: [
      "Nigeria's Independence Day",
      "Nigerian Independence Day",
      "Independence Day of Nigeria"
    ],
    month: 10,
    day: 1
  },
  {
    names: [
      "South Africa's Freedom Day",
      "South African Freedom Day",
      "Freedom Day in South Africa"
    ],
    month: 4,
    day: 27
  },
  {
    names: [
      "Jamhuri Day",
      "Kenya's Independence Day",
      "Kenyan Independence Day"
    ],
    month: 12,
    day: 12
  },
  {
    names: [
      "Egypt's National Day",
      "Egyptian National Day",
      "National Day of Egypt"
    ],
    month: 7,
    day: 23
  },
  {
    names: ["Portugal's Freedom Day", "Portuguese Freedom Day"],
    month: 4,
    day: 25
  },
  {
    names: ["Italy's Liberation Day", "Italian Liberation Day"],
    month: 4,
    day: 25
  },
  {
    names: ["Dutch Liberation Day", "Liberation Day in the Netherlands"],
    month: 5,
    day: 5
  },
  { names: ["Russia's Victory Day", "Russian Victory Day"], month: 5, day: 9 },
  {
    names: ["Japan's Constitution Day", "Japanese Constitution Day"],
    month: 5,
    day: 3
  },
  {
    names: ["Poland's Constitution Day", "Polish Constitution Day"],
    month: 5,
    day: 3
  },
  {
    names: ["Denmark's Constitution Day", "Danish Constitution Day"],
    month: 6,
    day: 5
  },
  {
    names: [
      "US Mother's Day",
      "American Mother's Day",
      "Mother's Day in the US"
    ],
    month: 5,
    weekday: "sunday",
    nth: 2
  },
  {
    names: ["Arab Mother's Day", "Mother's Day in the Arab world"],
    month: 3,
    day: 21
  },
  {
    names: ["Mexican Mother's Day", "Mother's Day in Mexico"],
    month: 5,
    day: 10
  },
  {
    names: ["Indonesian Mother's Day", "Mother's Day in Indonesia"],
    month: 12,
    day: 22
  },
  {
    names: ["Russian Mother's Day", "Mother's Day in Russia"],
    month: 11,
    weekday: "sunday",
    nth: -1,
    since: 1998
  },
  {
    names: [
      "Mother's Day in Spain and Portugal",
      "Spanish Mother's Day",
      "Portuguese Mother's Day"
    ],
    month: 5,
    weekday: "sunday",
    nth: 1
  },
  {
    names: ["Argentine Mother's Day", "Mother's Day in Argentina"],
    month: 10,
    weekday: "sunday",
    nth: 3
  },
  {
    names: ["Polish Mother's Day", "Mother's Day in Poland"],
    month: 5,
    day: 26
  },
  {
    names: ["Thai Mother's Day", "Mother's Day in Thailand"],
    month: 8,
    day: 12
  },
  {
    names: [
      "US Father's Day",
      "American Father's Day",
      "Father's Day in the US"
    ],
    month: 6,
    weekday: "sunday",
    nth: 3
  },
  {
    names: [
      "Father's Day in Australia and New Zealand",
      "Australian Father's Day",
      "Father's Day in Australia"
    ],
    month: 9,
    weekday: "sunday",
    nth: 1
  },
  {
    names: ["St Joseph's Day", "Saint Joseph's Day", "Feast of St Joseph"],
    month: 3,
    day: 19
  },
  {
    names: ["German Father's Day", "Father's Day in Germany"],
    easter: "western",
    offset: 39
  },
  {
    names: ["Brazilian Father's Day", "Father's Day in Brazil"],
    month: 8,
    weekday: "sunday",
    nth: 2
  },
  {
    names: ["Taiwanese Father's Day", "Father's Day in Taiwan"],
    month: 8,
    day: 8
  },
  {
    names: ["Russia's Unity Day", "Russian Unity Day"],
    month: 11,
    day: 4
  },
  {
    names: ["Thanksgiving", "Thanksgiving Day"],
    byCountry: { US: "US Thanksgiving", CA: "Canadian Thanksgiving" }
  },
  {
    names: ["Independence Day"],
    byCountry: {
      US: "US Independence Day",
      IN: "India's Independence Day",
      PK: "Pakistan's Independence Day",
      NG: "Nigeria's Independence Day",
      PH: "Philippine Independence Day",
      ID: "Indonesia's Independence Day",
      MX: "Mexico's Independence Day",
      BR: "Brazil's Independence Day",
      BD: "Bangladesh's Independence Day",
      KE: "Jamhuri Day",
      MY: "Merdeka Day",
      AR: "Argentina's Independence Day",
      CL: "Chile's Independence Day",
      CO: "Colombia's Independence Day",
      PE: "Peru's Independence Day",
      UA: "Ukrainian Independence Day",
      GR: "Greek Independence Day",
      PL: "Polish Independence Day"
    }
  },
  {
    names: ["National Day"],
    byCountry: {
      CN: "China's National Day",
      SG: "Singapore's National Day",
      AE: "UAE National Day",
      SA: "Saudi National Day",
      QA: "Qatar National Day",
      VN: "Vietnam's National Day",
      KW: "Kuwait National Day",
      BH: "Bahrain National Day",
      MY: "Merdeka Day",
      EG: "Egypt's National Day",
      ES: "Spain's National Day",
      CH: "Swiss National Day",
      SE: "Sweden's National Day",
      BE: "Belgian National Day",
      FR: "Bastille Day",
      NO: "Norway's Constitution Day"
    }
  },
  {
    names: ["Republic Day"],
    byCountry: {
      IN: "India's Republic Day",
      TR: "Turkish Republic Day",
      IT: "Italy's Republic Day"
    }
  },
  {
    names: ["Labour Day", "Labor Day"],
    byCountry: {
      CN: "International Workers' Day",
      US: "Labor Day in the US and Canada",
      CA: "Labor Day in the US and Canada",
      NZ: "New Zealand's Labour Day",
      ...by("International Workers' Day", MAY_FIRST)
    }
  },
  {
    names: ["Memorial Day"],
    byCountry: { US: "US Memorial Day", KR: "Korea's Memorial Day" }
  },
  {
    names: ["Mother's Day"],
    byCountry: {
      ...by("US Mother's Day", [
        "US",
        "CA",
        "AU",
        "NZ",
        "IN",
        "ZA",
        "SG",
        "MY",
        "PH",
        "JP",
        "CN",
        "HK",
        "TW",
        "IT",
        "NL",
        "CH",
        "AT",
        "BR",
        "TR",
        "GR"
      ]),
      ...by("Mothering Sunday", ["GB", "IE"]),
      ...by("Arab Mother's Day", [
        "EG",
        "AE",
        "JO",
        "LB",
        "SY",
        "IQ",
        "PS",
        "KW",
        "QA",
        "BH",
        "OM"
      ]),
      ...by("Mexican Mother's Day", ["MX", "GT", "SV"]),
      ID: "Indonesian Mother's Day",
      RU: "Russian Mother's Day",
      ...by("Mother's Day in Spain and Portugal", ["ES", "PT"]),
      AR: "Argentine Mother's Day",
      PL: "Polish Mother's Day",
      TH: "Thai Mother's Day"
    }
  },
  {
    names: ["Father's Day"],
    byCountry: {
      ...by("US Father's Day", [
        "US",
        "CA",
        "GB",
        "IE",
        "IN",
        "ZA",
        "SG",
        "MY",
        "PH",
        "JP",
        "CN",
        "HK",
        "FR",
        "NL",
        "MX",
        "AR",
        "TR",
        "GR"
      ]),
      ...by("Father's Day in Australia and New Zealand", ["AU", "NZ"]),
      ...by("St Joseph's Day", ["ES", "IT", "PT"]),
      DE: "German Father's Day",
      BR: "Brazilian Father's Day",
      TW: "Taiwanese Father's Day"
    }
  },
  {
    names: ["Flag Day"],
    byCountry: {
      US: "US Flag Day",
      AE: "UAE Flag Day",
      SA: "Saudi Flag Day"
    }
  },
  {
    names: ["Constitution Day"],
    byCountry: {
      NO: "Norway's Constitution Day",
      US: "US Constitution Day",
      JP: "Japan's Constitution Day",
      PL: "Poland's Constitution Day",
      DK: "Denmark's Constitution Day"
    }
  },
  {
    names: ["Liberation Day"],
    byCountry: {
      KR: "Korea's Liberation Day",
      IT: "Italy's Liberation Day",
      NL: "Dutch Liberation Day",
      KW: "Kuwait Liberation Day"
    }
  },
  {
    names: ["Victory Day"],
    byCountry: {
      RU: "Russia's Victory Day",
      BD: "Bangladesh's Victory Day"
    }
  },
  {
    names: ["Freedom Day"],
    byCountry: {
      ZA: "South Africa's Freedom Day",
      PT: "Portugal's Freedom Day"
    }
  },
  {
    names: ["Unity Day"],
    byCountry: { DE: "German Unity Day", RU: "Russia's Unity Day" }
  },
  {
    names: ["National Foundation Day"],
    byCountry: {
      JP: "Japan's National Foundation Day",
      KR: "Korea's National Foundation Day"
    }
  },
  { names: ["Founding Day"], byCountry: { SA: "Saudi Founding Day" } },
  {
    names: ["Commemoration Day", "Martyrs' Day"],
    byCountry: { AE: "UAE Commemoration Day" }
  },
  {
    names: [
      "Mawlid",
      "Mawlid an-Nabi",
      "Mawlid al-Nabi",
      "Milad un Nabi",
      "the Prophet's Birthday",
      "Prophet's Birthday",
      "Prophet Muhammad's Birthday"
    ],
    byCountry: {
      ...by("Mawlid on 12 Rabi' al-Awwal", [
        "EG",
        "AE",
        "BH",
        "KW",
        "OM",
        "QA",
        "JO",
        "IQ",
        "SY",
        "LB",
        "PS",
        "YE",
        "SD",
        "LY",
        "TN",
        "DZ",
        "MA",
        "PK",
        "IN",
        "BD",
        "ID",
        "MY",
        "BN",
        "NG"
      ]),
      IR: "Mawlid on 17 Rabi' al-Awwal"
    }
  },
  { names: ["Eid"], oneOf: ["Eid al-Fitr", "Eid al-Adha"] },
  {
    names: ["Passover", "Pesach", "Pesah"],
    byCountry: { IL: "seven-day Passover" },
    oneOf: ["seven-day Passover", "eight-day Passover"]
  },
  {
    names: ["Shavuot", "Shavuos", "Feast of Weeks"],
    byCountry: { IL: "one-day Shavuot" },
    oneOf: ["one-day Shavuot", "two-day Shavuot"]
  },
  {
    names: ["Summer Bank Holiday"],
    oneOf: [
      "Summer Bank Holiday in England and Wales",
      "Summer Bank Holiday in Scotland"
    ]
  },
  {
    names: ["August Bank Holiday"],
    byCountry: { IE: "August Bank Holiday in Ireland" },
    oneOf: [
      "Summer Bank Holiday in England and Wales",
      "Summer Bank Holiday in Scotland",
      "August Bank Holiday in Ireland"
    ]
  },
  {
    names: ["Lunar New Year"],
    byCountry: { "*": "Chinese New Year", KR: "Seollal", VN: null }
  },
  {
    names: ["Mid-Autumn Festival", "Moon Festival", "Mooncake Festival"],
    byCountry: { "*": "Chinese Mid-Autumn Festival", KR: "Chuseok", VN: null }
  }
];
