/** Why calendo stopped reading a text. */
export type CalendoErrorCode = "input-too-long" | "complexity-limit";

/** A text calendo did not read; it throws rather than return part of a reading. */
export class CalendoError extends RangeError {
  readonly code: CalendoErrorCode;

  constructor(code: CalendoErrorCode, message: string) {
    super(message);
    this.name = "CalendoError";
    this.code = code;
  }
}
