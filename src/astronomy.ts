/** New moons and solar longitudes after Meeus, Astronomical Algorithms, chapters 49 and 25. */

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const sine = (degrees: number): number => Math.sin(degrees * RAD);

const julianDay = (ms: number): number => ms / DAY_MS + 2440587.5;
const instantOf = (julian: number): number => (julian - 2440587.5) * DAY_MS;

/** Delta T in seconds, by the Espenak and Meeus polynomials. */
function deltaT(year: number): number {
  if (year < 1961) {
    const t = year - 1950;
    return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547;
  }
  if (year < 1986) {
    const t = year - 1975;
    return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718;
  }
  if (year < 2005) {
    const t = year - 2000;
    return (
      63.86 +
      0.3345 * t -
      0.060374 * t ** 2 +
      0.0017275 * t ** 3 +
      0.000651814 * t ** 4 +
      0.00002373599 * t ** 5
    );
  }
  if (year < 2050) {
    const t = year - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t ** 2;
  }
  return -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
}

const yearOf = (ms: number): number => {
  const date = new Date(ms);
  return date.getUTCFullYear() + date.getUTCMonth() / 12;
};

const PLANETARY: readonly (readonly [number, number, number, number])[] = [
  [299.77, 0.107408, -0.009173, 0.000325],
  [251.88, 0.016321, 0, 0.000165],
  [251.83, 26.651886, 0, 0.000164],
  [349.42, 36.412478, 0, 0.000126],
  [84.66, 18.206239, 0, 0.00011],
  [141.74, 53.303771, 0, 0.000062],
  [207.14, 2.453732, 0, 0.00006],
  [154.84, 7.30686, 0, 0.000056],
  [34.52, 27.261239, 0, 0.000047],
  [207.19, 0.121824, 0, 0.000042],
  [291.34, 1.844379, 0, 0.00004],
  [161.72, 24.198154, 0, 0.000037],
  [239.56, 25.513099, 0, 0.000035],
  [331.55, 3.592518, 0, 0.000023]
];

/** The new moon with index k, counted from the one of 6 January 2000, in Julian Ephemeris Days. */
function newMoonEphemeris(k: number): number {
  const t = k / 1236.85;
  const e = 1 - 0.002516 * t - 0.0000074 * t ** 2;
  const sun =
    2.5534 + 29.1053567 * k - 0.0000014 * t ** 2 - 0.00000011 * t ** 3;
  const moon =
    201.5643 +
    385.81693528 * k +
    0.0107582 * t ** 2 +
    0.00001238 * t ** 3 -
    0.000000058 * t ** 4;
  const f =
    160.7108 +
    390.67050284 * k -
    0.0016118 * t ** 2 -
    0.00000227 * t ** 3 +
    0.000000011 * t ** 4;
  const node =
    124.7746 - 1.56375588 * k + 0.0020672 * t ** 2 + 0.00000215 * t ** 3;
  const mean =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * t ** 2 -
    0.00000015 * t ** 3 +
    0.00000000073 * t ** 4;
  const periodic =
    -0.4072 * sine(moon) +
    0.17241 * e * sine(sun) +
    0.01608 * sine(2 * moon) +
    0.01039 * sine(2 * f) +
    0.00739 * e * sine(moon - sun) -
    0.00514 * e * sine(moon + sun) +
    0.00208 * e ** 2 * sine(2 * sun) -
    0.00111 * sine(moon - 2 * f) -
    0.00057 * sine(moon + 2 * f) +
    0.00056 * e * sine(2 * moon + sun) -
    0.00042 * sine(3 * moon) +
    0.00042 * e * sine(sun + 2 * f) +
    0.00038 * e * sine(sun - 2 * f) -
    0.00024 * e * sine(2 * moon - sun) -
    0.00017 * sine(node) -
    0.00007 * sine(moon + 2 * sun) +
    0.00004 * sine(2 * moon - 2 * f) +
    0.00004 * sine(3 * sun) +
    0.00003 * sine(moon + sun - 2 * f) +
    0.00003 * sine(2 * moon + 2 * f) -
    0.00003 * sine(moon + sun + 2 * f) +
    0.00003 * sine(moon - sun + 2 * f) -
    0.00002 * sine(moon - sun - 2 * f) -
    0.00002 * sine(3 * moon + sun) +
    0.00002 * sine(4 * moon);
  const planetary = PLANETARY.reduce(
    (sum, [base, rate, square, size]) =>
      sum + size * sine(base + rate * k + square * t ** 2),
    0
  );
  return mean + periodic + planetary;
}

/** The instant of the new moon nearest to `near`, in milliseconds since 1970 (UTC). */
export function newMoonNear(near: number): number {
  const k = Math.round((julianDay(near) - 2451550.09766) / 29.530588861);
  const ephemeris = instantOf(newMoonEphemeris(k));
  return ephemeris - deltaT(yearOf(ephemeris)) * 1000;
}

/** The apparent longitude of the Sun in degrees, to about 0.01 degree. */
function solarLongitude(ms: number): number {
  const t = (julianDay(ms) + deltaT(yearOf(ms)) / 86_400 - 2451545) / 36525;
  const mean = 280.46646 + 36000.76983 * t + 0.0003032 * t ** 2;
  const anomaly = 357.52911 + 35999.05029 * t - 0.0001537 * t ** 2;
  const centre =
    (1.914602 - 0.004817 * t - 0.000014 * t ** 2) * sine(anomaly) +
    (0.019993 - 0.000101 * t) * sine(2 * anomaly) +
    0.000289 * sine(3 * anomaly);
  const node = 125.04 - 1934.136 * t;
  const longitude = mean + centre - 0.00569 - 0.00478 * sine(node);
  return ((longitude % 360) + 360) % 360;
}

/** The instant nearest to `near` when the Sun reaches `longitude` degrees. */
export function solarTermNear(longitude: number, near: number): number {
  let at = near;
  for (let step = 0; step < 30; step++) {
    const gap = ((longitude - solarLongitude(at) + 540) % 360) - 180;
    at += (gap / 360) * 365.2422 * DAY_MS;
    if (Math.abs(gap) < 1e-7) break;
  }
  return at;
}
