export const PI_TEXT = "3.141592653589793";

export const SIXTEENTHS: { value: number; label: string }[] = [
  { value: 0, label: "0" },
  { value: 1, label: "1/16" },
  { value: 2, label: "1/8" },
  { value: 3, label: "3/16" },
  { value: 4, label: "1/4" },
  { value: 5, label: "5/16" },
  { value: 6, label: "3/8" },
  { value: 7, label: "7/16" },
  { value: 8, label: "1/2" },
  { value: 9, label: "9/16" },
  { value: 10, label: "5/8" },
  { value: 11, label: "11/16" },
  { value: 12, label: "3/4" },
  { value: 13, label: "13/16" },
  { value: 14, label: "7/8" },
  { value: 15, label: "15/16" },
];

export type LengthUnit = "ft" | "in";

export type LengthValue = {
  entry: "tape" | "decimal";
  feet: string;
  inches: string;
  sixteenths: number;
  decimal: string;
  unit: LengthUnit;
};

const MAX_INCHES = 1_000_000;

export function emptyLength(): LengthValue {
  return {
    entry: "tape",
    feet: "",
    inches: "",
    sixteenths: 0,
    decimal: "",
    unit: "ft",
  };
}

export function tapeLength(
  feet: string,
  inches = "0",
  sixteenths = 0,
): LengthValue {
  return {
    entry: "tape",
    feet,
    inches,
    sixteenths,
    decimal: "",
    unit: "ft",
  };
}

export type ParseResult =
  | { ok: true; inches: number }
  | { ok: false; reason: "empty" | "invalid" };

export function parseLength(value: LengthValue): ParseResult {
  if (value.entry === "decimal") {
    const raw = value.decimal.trim();
    if (raw === "") return { ok: false, reason: "empty" };
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return { ok: false, reason: "invalid" };
    const inches = value.unit === "ft" ? n * 12 : n;
    if (inches > MAX_INCHES) return { ok: false, reason: "invalid" };
    return { ok: true, inches };
  }

  const feetRaw = value.feet.trim();
  const inchesRaw = value.inches.trim();
  if (
    !Number.isInteger(value.sixteenths) ||
    value.sixteenths < 0 ||
    value.sixteenths > 15
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (feetRaw === "" && inchesRaw === "" && value.sixteenths === 0) {
    return { ok: false, reason: "empty" };
  }
  const feet = feetRaw === "" ? 0 : Number(feetRaw);
  const inches = inchesRaw === "" ? 0 : Number(inchesRaw);
  if (!Number.isFinite(feet) || !Number.isFinite(inches) || feet < 0 || inches < 0) {
    return { ok: false, reason: "invalid" };
  }
  const total = feet * 12 + inches + value.sixteenths / 16;
  if (total <= 0) return { ok: false, reason: "empty" };
  if (total > MAX_INCHES) return { ok: false, reason: "invalid" };
  return { ok: true, inches: total };
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function formatDecimal(value: number, places = 6): string {
  if (!Number.isFinite(value)) return "—";
  const negative = value < 0;
  let text = Math.abs(value).toFixed(places);
  if (text.includes(".")) {
    text = text.replace(/0+$/, "").replace(/\.$/, "");
  }
  if (text === "") text = "0";
  return negative && text !== "0" ? `-${text}` : text;
}

export function formatSignedDecimal(value: number, places = 4): string {
  if (!Number.isFinite(value) || Math.abs(value) < 10 ** -(places + 1)) return "0";
  const body = formatDecimal(Math.abs(value), places);
  return value > 0 ? `+${body}` : `−${body}`;
}

export function formatFraction(sixteenths: number): string {
  if (sixteenths === 0) return "";
  const g = gcd(sixteenths, 16);
  return `${sixteenths / g}/${16 / g}`;
}

export function isOnSixteenth(inches: number): boolean {
  return Math.abs(inches * 16 - Math.round(inches * 16)) < 1e-6;
}

export function formatFeetInches(totalInches: number): string {
  if (!Number.isFinite(totalInches)) return "—";
  const sign = totalInches < 0 ? "-" : "";
  const abs = Math.abs(totalInches);
  if (!isOnSixteenth(abs)) {
    const feet = Math.floor(abs / 12);
    const inches = abs - feet * 12;
    if (feet === 0) return `${sign}${formatDecimal(inches, 4)} in`;
    return `${sign}${feet} ft ${formatDecimal(inches, 4)} in`;
  }
  const sixteenths = Math.round(abs * 16);
  const wholeInches = Math.floor(sixteenths / 16);
  const frac = sixteenths % 16;
  const feet = Math.floor(wholeInches / 12);
  const inches = wholeInches % 12;
  const fracLabel = formatFraction(frac);
  const inchPart = fracLabel
    ? inches
      ? `${inches} ${fracLabel}`
      : fracLabel
    : `${inches}`;
  if (feet === 0) return `${sign}${inchPart} in`;
  return `${sign}${feet} ft ${inchPart} in`;
}

export function formatTape(inches: number): string {
  if (!Number.isFinite(inches)) return "—";
  const snapped = Math.round(Math.abs(inches) * 16) / 16;
  const sign = inches < 0 ? "-" : "";
  const whole = Math.floor(snapped + 1e-9);
  let sixteenths = Math.round((snapped - whole) * 16);
  let w = whole;
  if (sixteenths === 16) {
    w += 1;
    sixteenths = 0;
  }
  const frac = formatFraction(sixteenths);
  if (frac) return `${sign}${w} ${frac} in`;
  return `${sign}${w} in`;
}

export function formatExactInches(inches: number): string {
  if (!isOnSixteenth(inches)) return formatDecimal(inches, 8);
  const sixteenths = Math.round(inches * 16);
  if (sixteenths % 16 === 0) return String(sixteenths / 16);
  const g = gcd(sixteenths, 16);
  return `${sixteenths / g}/${16 / g}`;
}

export function describeMeasure(inches: number): string {
  return `${formatFeetInches(inches)} (${formatExactInches(inches)} in, ${formatDecimal(inches / 12, 6)} ft)`;
}

export function snapToSixteenth(inches: number): { snapped: number; error: number } {
  const snapped = Math.round(inches * 16) / 16;
  return { snapped, error: snapped - inches };
}
