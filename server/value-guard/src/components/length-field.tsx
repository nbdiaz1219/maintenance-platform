"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SIXTEENTHS,
  describeMeasure,
  formatDecimal,
  isOnSixteenth,
  parseLength,
  type LengthValue,
} from "@/lib/format";

type LengthFieldProps = {
  id: string;
  label: string;
  hint: string;
  value: LengthValue;
  onChange: (value: LengthValue) => void;
};

export function LengthField({ id, label, hint, value, onChange }: LengthFieldProps) {
  const parsed = parseLength(value);
  const invalid = !parsed.ok && parsed.reason === "invalid";

  function toggleEntry() {
    if (value.entry === "tape") {
      const current = parseLength(value);
      onChange({
        ...value,
        entry: "decimal",
        unit: "ft",
        decimal: current.ok ? formatDecimal(current.inches / 12, 6) : value.decimal,
      });
      return;
    }
    const current = parseLength(value);
    if (!current.ok) {
      onChange({ ...value, entry: "tape" });
      return;
    }
    if (isOnSixteenth(current.inches)) {
      const sixteenthsTotal = Math.round(current.inches * 16);
      const wholeInches = Math.floor(sixteenthsTotal / 16);
      onChange({
        ...value,
        entry: "tape",
        feet: String(Math.floor(wholeInches / 12)),
        inches: String(wholeInches % 12),
        sixteenths: sixteenthsTotal % 16,
      });
      return;
    }
    onChange({
      ...value,
      entry: "tape",
      feet: "0",
      inches: formatDecimal(current.inches, 6),
      sixteenths: 0,
    });
  }

  return (
    <fieldset className="space-y-2">
      <legend className="w-full">
        <span className="flex items-baseline justify-between gap-3">
          <Label htmlFor={`${id}-primary`} className="text-sm">
            {label}
          </Label>
          <button
            type="button"
            className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={toggleEntry}
          >
            {value.entry === "tape" ? "Enter a decimal" : "Enter feet and inches"}
          </button>
        </span>
      </legend>
      <p className="text-xs leading-5 text-muted-foreground">{hint}</p>
      {value.entry === "tape" ? (
        <div className="grid grid-cols-[1fr_1fr_5.5rem] gap-2">
          <div>
            <Label htmlFor={`${id}-primary`} className="sr-only">
              Feet
            </Label>
            <Input
              id={`${id}-primary`}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={invalid}
              className="h-10 font-mono text-base"
              value={value.feet}
              placeholder="ft"
              onChange={(event) => onChange({ ...value, feet: event.target.value })}
            />
            <span className="mt-1 block text-xs text-muted-foreground">ft</span>
          </div>
          <div>
            <Label htmlFor={`${id}-inches`} className="sr-only">
              Inches
            </Label>
            <Input
              id={`${id}-inches`}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={invalid}
              className="h-10 font-mono text-base"
              value={value.inches}
              placeholder="in"
              onChange={(event) => onChange({ ...value, inches: event.target.value })}
            />
            <span className="mt-1 block text-xs text-muted-foreground">in</span>
          </div>
          <div>
            <Label htmlFor={`${id}-fraction`} className="sr-only">
              Fraction of an inch
            </Label>
            <select
              id={`${id}-fraction`}
              className="h-10 w-full rounded-lg border border-input bg-transparent px-2 font-mono text-sm"
              value={value.sixteenths}
              onChange={(event) =>
                onChange({ ...value, sixteenths: Number(event.target.value) })
              }
            >
              {SIXTEENTHS.map((fraction) => (
                <option key={fraction.value} value={fraction.value}>
                  {fraction.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-muted-foreground">+ in</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_5.5rem] gap-2">
          <div>
            <Label htmlFor={`${id}-primary`} className="sr-only">
              Decimal length
            </Label>
            <Input
              id={`${id}-primary`}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={invalid}
              className="h-10 font-mono text-base"
              value={value.decimal}
              onChange={(event) => onChange({ ...value, decimal: event.target.value })}
            />
          </div>
          <div>
            <Label htmlFor={`${id}-unit`} className="sr-only">
              Unit
            </Label>
            <select
              id={`${id}-unit`}
              className="h-10 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
              value={value.unit}
              onChange={(event) =>
                onChange({ ...value, unit: event.target.value === "in" ? "in" : "ft" })
              }
            >
              <option value="ft">ft</option>
              <option value="in">in</option>
            </select>
          </div>
        </div>
      )}
      {invalid ? (
        <p className="text-sm text-destructive" role="alert">
          Enter a number greater than zero. The limit is 1,000,000 inches.
        </p>
      ) : null}
      {parsed.ok ? (
        <p className="font-mono text-xs leading-5 text-foreground">
          Used as {describeMeasure(parsed.inches)}
        </p>
      ) : null}
      {value.entry === "tape" ? (
        <p className="text-xs leading-5 text-muted-foreground">
          The fraction is added to the inch box.
        </p>
      ) : null}
    </fieldset>
  );
}
