"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AuditTrail } from "@/components/audit-trail";
import { ElevationSketch } from "@/components/elevation-sketch";
import { LengthField } from "@/components/length-field";
import { PolarDiagram } from "@/components/polar-diagram";
import { StationTable } from "@/components/station-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  emptyLength,
  formatDecimal,
  formatTape,
  parseLength,
  tapeLength,
  type LengthValue,
} from "@/lib/format";
import { calculateLayout, type SectionKind, type Stance } from "@/lib/layout";
import { conePreset, headerPreset, type SamplePreset } from "@/lib/samples";
import { buildAudit, buildCsv, buildPlainSheet, type SheetNotes } from "@/lib/sheet";

const steps = [
  "Divide the wide circumference by the payload width and round up to a whole run.",
  "Divide 360 by that run count, drop to a whole degree, then keep dropping until the angle divides 360.",
  "The number of layout lines is 360 divided by that angle.",
  "Divide the marking circumference, in inches, by the number of lines.",
  "Mark 0° at plant north, then mark each station from that zero line.",
  "Center the robot on the line so the line bisects the payload.",
];

export function LayoutApp() {
  const [assetName, setAssetName] = useState("");
  const [jobDate, setJobDate] = useState("");
  const [elevation, setElevation] = useState("");
  const [landmark, setLandmark] = useState("");
  const [kind, setKind] = useState<SectionKind>("cone");
  const [stance, setStance] = useState<Stance>("interior");
  const [wide, setWide] = useState<LengthValue>(emptyLength());
  const [mark, setMark] = useState<LengthValue>(emptyLength());
  const [width, setWidth] = useState<LengthValue>(tapeLength("2", "0", 0));
  const [selected, setSelected] = useState(0);
  const [jump, setJump] = useState("");
  const [jumpNote, setJumpNote] = useState("");
  const [copied, setCopied] = useState<"sheet" | "csv" | "failed" | "">("");

  function applyPreset(preset: SamplePreset) {
    setAssetName(preset.assetName);
    setElevation(preset.elevation);
    setLandmark(preset.landmark);
    setKind(preset.kind);
    setStance(preset.stance);
    setWide(preset.wide);
    setMark(preset.mark);
    setWidth(preset.width);
    setSelected(0);
    setJump("");
    setJumpNote("");
  }

  const wideParsed = parseLength(wide);
  const markParsed = parseLength(kind === "circular" ? wide : mark);
  const widthParsed = parseLength(width);
  const wideInches = wideParsed.ok ? wideParsed.inches : null;
  const markInches = markParsed.ok ? markParsed.inches : null;
  const widthInches = widthParsed.ok ? widthParsed.inches : null;

  const outcome = useMemo(() => {
    if (kind === "flat" || wideInches == null || markInches == null || widthInches == null) {
      return null;
    }
    return calculateLayout({
      kind: kind === "circular" ? "circular" : "cone",
      largeDiameterInches: wideInches,
      markingDiameterInches: markInches,
      sensorWidthInches: widthInches,
    });
  }, [kind, wideInches, markInches, widthInches]);

  const result = outcome?.ok ? outcome : null;
  const index = result ? Math.min(selected, result.lineCount - 1) : 0;

  const notes: SheetNotes = {
    assetName,
    elevation,
    landmark,
    stance,
    jobDate,
  };
  const audit = result ? buildAudit(result, notes) : [];

  async function copyText(kindOfCopy: "sheet" | "csv") {
    if (!result) return;
    const text = kindOfCopy === "sheet" ? buildPlainSheet(result, notes) : buildCsv(result);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kindOfCopy);
      window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("failed");
    }
  }

  function jumpToX() {
    if (!result) return;
    const value = Number(jump);
    if (!Number.isFinite(value)) {
      setJumpNote("Enter an angle in degrees.");
      return;
    }
    const norm = ((value % 360) + 360) % 360;
    const theta = result.angle.theta;
    let next = theta >= 360 ? 0 : Math.round(norm / theta);
    if (next >= result.lineCount) next = 0;
    const target = next * theta;
    setSelected(next);
    const delta = Math.min(Math.abs(norm - target), Math.abs(norm - (target === 0 ? 360 : target)));
    if (delta > 0.001) {
      setJumpNote(
        `${formatDecimal(norm, 4)}° is not a multiple of ${theta}°. Showing ${target}°.`,
      );
    } else {
      setJumpNote("");
    }
  }

  const waitingFor =
    kind === "flat"
      ? []
      : [
          !wideParsed.ok && wideParsed.reason === "empty" ? "the widest diameter" : "",
          kind === "cone" && !markParsed.ok && markParsed.reason === "empty"
            ? "the diameter at the marking elevation"
            : "",
          !widthParsed.ok && widthParsed.reason === "empty" ? "the payload width" : "",
        ].filter(Boolean);

  return (
    <div className="min-h-full bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">
                SDA cones, silos, and circular sections
              </p>
              <h1 className="font-display text-4xl leading-tight sm:text-5xl">Polar layout</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Calculate the runs, the whole-degree angle, and the tape spacing for a cone or a circular section. Every rounding step stays on the sheet.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 no-print">
              <Button type="button" variant="outline" className="h-10" onClick={() => applyPreset(conePreset)}>
                Cone example
              </Button>
              <Button type="button" variant="outline" className="h-10" onClick={() => applyPreset(headerPreset)}>
                Header example
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 pb-24 sm:px-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:pb-6">
        <aside className="space-y-5 no-print lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-auto lg:pr-1">
          <section className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <h2 className="text-sm font-medium">Section</h2>
            <div className="grid gap-2" role="radiogroup" aria-label="Section type">
              <Choice
                pressed={kind === "cone"}
                onClick={() => setKind("cone")}
                label="Cone or pitched roof"
              />
              <Choice
                pressed={kind === "circular"}
                onClick={() => setKind("circular")}
                label="Silo or header"
              />
              <Choice
                pressed={kind === "flat"}
                onClick={() => setKind("flat")}
                label="Flat roof"
              />
            </div>
            <div className="grid gap-2" role="radiogroup" aria-label="Where you stand while numbering">
              <Choice
                pressed={stance === "interior"}
                onClick={() => setStance("interior")}
                label="Inside, facing the wall"
              />
              <Choice
                pressed={stance === "exterior"}
                onClick={() => setStance("exterior")}
                label="Outside, facing the surface"
              />
            </div>
          </section>

          <section className="space-y-5 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <LengthField
              id="wide"
              label="Widest diameter"
              hint="The large end. Cw = π × this diameter, and Cw is kept in feet."
              value={wide}
              onChange={setWide}
            />
            {kind === "cone" ? (
              <LengthField
                id="mark"
                label="Diameter at the marking elevation"
                hint="Measure the cone where the tape will run. Cn = π × this diameter, in inches."
                value={mark}
                onChange={setMark}
              />
            ) : (
              <p className="text-sm leading-6 text-muted-foreground">
                {kind === "circular"
                  ? "One diameter is used for the coverage circumference and the marking circumference."
                  : "Flat roofs are outside this layout."}
              </p>
            )}
            <LengthField
              id="width"
              label="Payload width"
              hint="Total width of the sensor payload. The usual width is 2 ft. Use the measured width when it is different."
              value={width}
              onChange={setWidth}
            />
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => setWidth(tapeLength("2", "0", 0))}
            >
              Use 2 ft payload
            </Button>
          </section>

          <section className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <h2 className="text-sm font-medium">Record with the sheet</h2>
            <p className="text-xs leading-5 text-muted-foreground">
              These notes are printed with the layout. They do not change the spacing.
            </p>
            <Field id="asset" label="Asset" value={assetName} onChange={setAssetName} placeholder="SDA 2 cone" />
            <Field id="date" label="Date" value={jobDate} onChange={setJobDate} placeholder="Nov 2, 2026" />
            <Field
              id="elevation"
              label="Marking elevation"
              value={elevation}
              onChange={setElevation}
              placeholder="30 in from the bottom"
            />
            <Field
              id="landmark"
              label="Landmark for 0°"
              value={landmark}
              onChange={setLandmark}
              placeholder="Window"
            />
          </section>
        </aside>

        <section id="results" className="space-y-6">
          {kind === "flat" ? (
            <Message title="Use a different scan for a flat roof">{FLAT_COPY}</Message>
          ) : null}

          {kind !== "flat" && waitingFor.length > 0 ? (
            <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
              <h2 className="font-display text-2xl">Enter {waitingFor.join(" and ")}.</h2>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          ) : null}

          {kind !== "flat" && waitingFor.length === 0 && outcome == null ? (
            <Message title="Check the measurements">
              Enter a number greater than zero for each diameter and for the payload width.
            </Message>
          ) : null}

          {outcome && !outcome.ok && outcome.code === "wider" ? (
            <Message title="The wide diameter has to be the largest">
              <p>{outcome.message}</p>
              <Button type="button" className="mt-4 h-10" onClick={() => {
                setWide(mark);
                setMark(wide);
              }}>
                Swap the two diameters
              </Button>
            </Message>
          ) : null}

          {result ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">
                    {assetName.trim() || "Unnamed asset"}
                    {jobDate.trim() ? ` · ${jobDate.trim()}` : ""}
                  </p>
                  <h2 className="font-display text-3xl">Layout sheet</h2>
                </div>
                <div className="flex flex-col items-start gap-2 no-print">
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" className="h-10" onClick={() => copyText("sheet")}>
                      {copied === "sheet" ? "Copied" : "Copy sheet"}
                    </Button>
                    <Button type="button" variant="outline" className="h-10" onClick={() => copyText("csv")}>
                      {copied === "csv" ? "Copied" : "Copy CSV"}
                    </Button>
                    <Button type="button" className="h-10" onClick={() => window.print()}>
                      Print
                    </Button>
                  </div>
                  {copied === "failed" ? (
                    <p className="text-sm text-warn">The clipboard is unavailable in this browser. Use Print.</p>
                  ) : null}
                </div>
              </div>

              {result.coverageMet ? null : (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm leading-6 text-destructive" role="alert">
                  These lines leave a gap at the wide end. The angle cannot go below 1°.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
                  <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">Tape spacing L</p>
                  <p className="font-display text-5xl leading-none text-mark sm:text-6xl" data-testid="arc-length">
                    {formatDecimal(result.arcInches, 6)} in
                  </p>
                  <p className="mt-2 text-sm">
                    Nearest 1/16 is {formatTape(result.arcTapeInches)}. Mark the station table from zero.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Stat label="Angle θ" value={`${result.angle.theta}°`} testId="angle" />
                  <Stat label="Lines n" value={String(result.lineCount)} testId="line-count" />
                  <Stat label="Runs N" value={String(result.runCount)} testId="run-count" />
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-4">
                <Symbol term="Cw" detail="wide circumference" value={`${formatDecimal(result.cwFeet, 6)} ft`} />
                <Symbol term="W" detail="payload width" value={`${formatDecimal(result.sensorWidthInches / 12, 6)} ft`} />
                <Symbol term="Cn" detail="marking circumference" value={`${formatDecimal(result.cnInches, 6)} in`} />
                <Symbol
                  term="Wide arc"
                  detail="spacing at the wide end"
                  value={`${formatDecimal(result.wideSpacingInches, 3)} in`}
                />
              </dl>

              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">π = 3.141592653589793</Badge>
                <Badge variant="secondary">
                  {stance === "interior" ? "X increases right to left" : "X increases left to right"}
                </Badge>
                {result.angle.rejected.length > 0 ? (
                  <Badge variant="outline">Angle adjusted to close on 360°</Badge>
                ) : (
                  <Badge variant="outline">Angle already closes on 360°</Badge>
                )}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <PolarDiagram result={result} stance={stance} index={index} onSelect={setSelected} />
                <ElevationSketch
                  largeInches={result.largeDiameterInches}
                  markInches={result.markingDiameterInches}
                  elevation={elevation}
                />
              </div>

              <Separator />
              <AuditTrail steps={audit} />
              <Separator />
              <StationTable
                result={result}
                index={index}
                onSelect={setSelected}
                jump={jump}
                jumpNote={jumpNote}
                onJumpChange={(value) => {
                  setJump(value);
                  setJumpNote("");
                }}
                onJump={jumpToX}
              />
            </>
          ) : null}
        </section>
      </main>

      {result ? (
        <button
          type="button"
          className="fixed inset-x-3 bottom-3 z-20 rounded-xl bg-primary px-4 py-2 text-left font-mono text-sm text-primary-foreground shadow-lg no-print lg:hidden"
          onClick={() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" })}
        >
          θ {result.angle.theta}° · L {formatDecimal(result.arcInches, 4)} in · {result.lineCount} lines
        </button>
      ) : null}

      <footer className="border-t border-border">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs leading-5 text-muted-foreground sm:px-6">
          Rules from GR-TOKA-006-WI and the SDA cone notes by Jack Meadows. Cw is in feet. Cn and L are in inches. θ is a whole number of degrees. N rounds up. θ rounds down to a divisor of 360.
        </p>
      </footer>
    </div>
  );
}

const FLAT_COPY =
  "A completely flat roof is scanned differently. This polar layout is for cones, SDA cones, pitched roofs, and circular sections such as silo walls and pressure-vessel headers.";

function Choice({
  pressed,
  onClick,
  label,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <Button
      type="button"
      variant={pressed ? "default" : "outline"}
      aria-pressed={pressed}
      className="h-10 w-full justify-start"
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="h-10"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10" role="alert">
      <h2 className="font-display text-2xl">{title}</h2>
      <div className="mt-2 text-sm leading-6">{children}</div>
    </div>
  );
}

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="rounded-xl bg-card p-3 ring-1 ring-foreground/10">
      <p className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="font-display text-3xl leading-none" data-testid={testId}>
        {value}
      </p>
    </div>
  );
}

function Symbol({ term, detail, value }: { term: string; detail: string; value: string }) {
  return (
    <div className="bg-card px-3 py-3">
      <dt className="font-mono text-sm">{term}</dt>
      <dd className="font-mono text-sm">{value}</dd>
      <dd className="text-xs text-muted-foreground">{detail}</dd>
    </div>
  );
}
