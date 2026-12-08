export interface Civil {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  second?: number;
  millisecond?: number;
}

export interface ClockResult {
  status: "resolved" | "ambiguous" | "invalid";
  instants: string[];
  reason: string | null;
}

export type PeriodUnit = "day" | "week" | "month" | "year";

export interface Bound {
  instant: string;
  inclusive: boolean;
}

export interface Constraint {
  type: "range";
  lower: Bound | null;
  upper: Bound | null;
  precision: string;
  zones: string[];
}
