import moment from "moment-timezone/moment-timezone";
import timezoneData from "./data/tzdata-2026f.json";
import type { Civil, ClockResult, Constraint, PeriodUnit } from "./civil";
import { weekStartIndex } from "./conventions";

const momentZones = new Set<string>();

/**
 * A moment in a zone. Labels are made with moment.tz, so it uses the same
 * pinned data as the periods, each zone loaded the first time it is used.
 */
export function inZone(input: moment.MomentInput, zone: string): moment.Moment {
  if (!momentZones.has(zone)) {
    momentZones.add(zone);
    const packed = zones.packedZone(zone);
    if (packed) {
      const name = packed.slice(0, packed.indexOf("|"));
      moment.tz.add(packed);
      if (name !== zone) moment.tz.link(`${name}|${zone}`);
    }
  }
  return moment.tz(input, zone);
}

/** The start of a calendar unit; weeks start on the configured weekday. */
export function startOfUnit(
  value: moment.Moment,
  unit: moment.unitOfTime.StartOf
): moment.Moment {
  if (unit !== "week" && unit !== "isoWeek") return value.clone().startOf(unit);
  return value
    .clone()
    .startOf("day")
    .subtract((value.day() - weekStartIndex() + 7) % 7, "days");
}

/** An instant as local ISO time with its offset, for example 2026-05-06T00:00:00+02:00. */
export function localIso(instant: string, zone: string): string {
  const offset = Math.round(zones.offsetAt(instant, zone));
  const wall = new Date(Date.parse(instant) + offset * 60_000)
    .toISOString()
    .slice(0, 19);
  const size = Math.abs(offset);
  return `${wall}${offset < 0 ? "-" : "+"}${String(Math.floor(size / 60)).padStart(2, "0")}:${String(size % 60).padStart(2, "0")}`;
}

interface PackedZones {
  version: string;
  zones: string[];
  links: string[];
}

const library = moment as typeof moment & {
  tz: { Zone: new (packed: string) => moment.MomentZone };
};

export function civilStamp(civil: Civil): number | null {
  if (!Number.isInteger(civil.year) || civil.year < 1900 || civil.year > 2099)
    return null;
  const parts = [
    civil.year,
    civil.month - 1,
    civil.day,
    civil.hour ?? 0,
    civil.minute ?? 0,
    civil.second ?? 0,
    civil.millisecond ?? 0
  ];
  if (!parts.every(Number.isInteger)) return null;
  const value = moment.utc(parts);
  return value.isValid() &&
    value.toArray().every((part, index) => part === parts[index])
    ? value.valueOf()
    : null;
}
export class TimezoneAuthority {
  readonly tzdbVersion: string;
  /** Each name's packed rules; a zone is unpacked the first time it is used. */
  private readonly packed = new Map<string, string>();
  private readonly zones = new Map<string, moment.MomentZone>();
  constructor(data: PackedZones) {
    for (const packed of data.zones)
      this.packed.set(packed.slice(0, packed.indexOf("|")), packed);
    for (let pass = 0; pass < 3; pass++)
      for (const pair of data.links) {
        const [left, right] = pair.split("|");
        if (!left || !right) throw new Error("invalid-timezone-link");
        const packed = this.packed.get(left) ?? this.packed.get(right);
        if (packed) {
          this.packed.set(left, packed);
          this.packed.set(right, packed);
        }
      }
    for (const pair of data.links)
      for (const name of pair.split("|"))
        if (!this.packed.has(name)) throw new Error("unresolved-timezone-link");
    this.tzdbVersion = data.version;
  }
  /** The packed rules of a zone or link name, as moment-timezone loads them. */
  packedZone(name: string): string | undefined {
    return this.packed.get(name);
  }
  private zone(name: string): moment.MomentZone | undefined {
    let zone = this.zones.get(name);
    if (!zone) {
      const packed = this.packed.get(name);
      if (!packed) return undefined;
      zone = new library.tz.Zone(packed);
      this.zones.set(name, zone);
    }
    return zone;
  }
  zoneExists(name: string): boolean {
    return this.packed.has(name);
  }
  offsetAt(instant: string, name: string): number {
    const zone = this.zone(name);
    const stamp = Date.parse(instant);
    if (!zone || !Number.isFinite(stamp))
      throw new Error("invalid-instant-or-zone");
    return -zone.utcOffset(stamp);
  }
  civilAt(instant: string, name: string): Civil {
    const date = new Date(
      Date.parse(instant) + this.offsetAt(instant, name) * 60000
    );
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      millisecond: date.getUTCMilliseconds()
    };
  }
  possibleInstants(
    civil: Civil,
    timeZone: string,
    options: { offsetMinutes?: number; fold?: "earlier" | "later" } = {}
  ): ClockResult {
    const wall = civilStamp(civil);
    const zone = this.zone(timeZone);
    if (wall === null)
      return {
        status: "invalid",
        instants: [],
        reason: "invalid-civil-or-horizon"
      };
    if (!zone)
      return { status: "invalid", instants: [], reason: "unknown-timezone" };
    const stamps = [...new Set(zone.offsets)]
      .map((offset) => wall + Math.round(offset * 60000))
      .filter(
        (stamp) => stamp - Math.round(zone.utcOffset(stamp) * 60000) === wall
      );
    let sorted = [...new Set(stamps)].sort((a, b) => a - b);
    if (options.fold && sorted.length > 1)
      sorted = [
        options.fold === "earlier" ? sorted[0] : sorted[sorted.length - 1]
      ];
    if (options.offsetMinutes !== undefined)
      sorted = sorted.filter(
        (stamp) =>
          Math.abs(-zone.utcOffset(stamp) - options.offsetMinutes!) < 1e-8
      );
    if (!sorted.length)
      return {
        status: "invalid",
        instants: [],
        reason: stamps.length
          ? "offset-zone-disagreement"
          : "nonexistent-local-clock"
      };
    return {
      status: sorted.length === 1 ? "resolved" : "ambiguous",
      instants: sorted.map((stamp) => new Date(stamp).toISOString()),
      reason: sorted.length > 1 ? "ambiguous-local-clock" : null
    };
  }
  dayPieces(civil: Civil, name: string): { start: number; end: number }[] {
    const start = civilStamp({
      year: civil.year,
      month: civil.month,
      day: civil.day
    });
    const zone = this.zone(name);
    if (start === null || !zone) throw new Error("invalid-day-or-zone");
    const pieces: { start: number; end: number }[] = [];
    for (let index = 0; index < zone.offsets.length; index++) {
      const shift = Math.round(zone.offsets[index] * 60000);
      const lower = Math.max(
        start + shift,
        index ? zone.untils[index - 1] : -Infinity
      );
      const upper = Math.min(start + 86400000 + shift, zone.untils[index]);
      if (lower < upper) pieces.push({ start: lower, end: upper });
    }
    pieces.sort((left, right) => left.start - right.start);
    const merged: typeof pieces = [];
    for (const piece of pieces) {
      const last = merged[merged.length - 1];
      if (last && last.end >= piece.start)
        last.end = Math.max(last.end, piece.end);
      else merged.push({ ...piece });
    }
    return merged;
  }
  wholeDays(first: Civil, last: Civil, zone: string): Constraint {
    const lower = this.dayPieces(first, zone);
    const upper = this.dayPieces(last, zone);
    if (!lower.length || !upper.length)
      throw new Error("nonexistent-civil-day");
    if (lower.length !== 1 || upper.length !== 1)
      throw new Error("discontinuous-civil-day-requires-set-host");
    if (
      civilStamp(first)! > civilStamp(last)! ||
      lower[0].start >= upper[0].end
    )
      throw new Error("reversed-calendar-range");
    return {
      type: "range",
      lower: {
        instant: new Date(lower[0].start).toISOString(),
        inclusive: true
      },
      upper: {
        instant: new Date(upper[0].end).toISOString(),
        inclusive: false
      },
      precision: "day",
      zones: [zone]
    };
  }
  calendarPeriod(civil: Civil, unit: PeriodUnit, zone: string): Constraint {
    if (civilStamp(civil) === null || !this.zoneExists(zone))
      throw new Error("invalid-period-anchor");
    const anchor = moment.utc([civil.year, civil.month - 1, civil.day]);
    const first = startOfUnit(anchor, unit);
    const last =
      unit === "week"
        ? first.clone().add(6, "days")
        : anchor.clone().endOf(unit);
    const range = this.wholeDays(
      { year: first.year(), month: first.month() + 1, day: first.date() },
      { year: last.year(), month: last.month() + 1, day: last.date() },
      zone
    );
    if (range.type !== "range")
      throw new Error("calendar-period-range-invariant");
    return { ...range, precision: unit };
  }
  relativePeriod(
    reference: string,
    zone: string,
    unit: PeriodUnit,
    offset: number
  ): Constraint {
    const civil = this.civilAt(reference, zone);
    const anchor = moment
      .utc([civil.year, civil.month - 1, civil.day])
      .add(offset, unit);
    return this.calendarPeriod(
      { year: anchor.year(), month: anchor.month() + 1, day: anchor.date() },
      unit,
      zone
    );
  }
}
export function fixedOffsetInstant(
  civil: Civil,
  offsetMinutes: number
): ClockResult {
  const wall = civilStamp(civil);
  if (
    wall === null ||
    !Number.isFinite(offsetMinutes) ||
    Math.abs(offsetMinutes) > 840
  )
    return {
      status: "invalid",
      instants: [],
      reason: "invalid-civil-or-offset"
    };
  return {
    status: "resolved",
    instants: [new Date(wall - offsetMinutes * 60000).toISOString()],
    reason: null
  };
}

export const zones = new TimezoneAuthority(timezoneData);

export const zoneNames: readonly string[] = [
  ...timezoneData.zones.map((zone) => zone.split("|")[0]),
  ...timezoneData.links.map((link) => link.split("|")[1])
];
