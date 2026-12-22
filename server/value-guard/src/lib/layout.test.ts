import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDecimal, parseLength } from "./format";
import { calculateLayout, decideAngle, divisorsOf360 } from "./layout";
import { conePreset, headerPreset } from "./samples";
import { buildAudit, buildCsv, buildPlainSheet, type AuditBlock, type SheetNotes } from "./sheet";

const coneNotes: SheetNotes = {
  assetName: conePreset.assetName,
  elevation: conePreset.elevation,
  landmark: conePreset.landmark,
  stance: conePreset.stance,
  jobDate: "Nov 2, 2026",
};

test("angle rule holds for every run count through 720", () => {
  for (let runCount = 1; runCount <= 720; runCount += 1) {
    const angle = decideAngle(runCount);
    assert.equal(360 % angle.theta, 0);
    assert.ok(angle.theta >= 1 && angle.theta <= 360);
    assert.equal(angle.floored, Math.floor(360 / runCount));

    if (runCount > 360) {
      assert.equal(angle.resolutionLimit, true);
      assert.equal(angle.theta, 1);
      continue;
    }

    assert.equal(angle.resolutionLimit, false);
    assert.ok(angle.theta <= angle.floored);
    for (let degree = angle.floored; degree > angle.theta; degree -= 1) {
      assert.notEqual(360 % degree, 0);
    }
    if (360 % angle.floored === 0) {
      assert.equal(angle.theta, angle.floored);
      assert.deepEqual(angle.rejected, []);
    } else {
      const expected: number[] = [];
      for (let degree = angle.floored; degree > angle.theta; degree -= 1) {
        expected.push(degree);
      }
      assert.deepEqual(angle.rejected, expected);
    }
    assert.ok(360 / angle.theta >= runCount);
    if (360 % runCount === 0) {
      assert.equal(angle.theta, 360 / runCount);
    }
  }
});

test("divisors of 360 are the legal whole-degree steps", () => {
  const divisors = divisorsOf360();
  assert.ok(divisors.includes(10));
  assert.ok(divisors.includes(9));
  assert.ok(divisors.includes(8));
  assert.equal(divisors.includes(7), false);
  assert.equal(divisors.includes(11), false);
  for (const divisor of divisors) {
    assert.equal(360 % divisor, 0);
  }
});

test("cone example rounds N up and walks θ from 11° to 10°", () => {
  const wide = parseLength(conePreset.wide);
  const mark = parseLength(conePreset.mark);
  const width = parseLength(conePreset.width);
  assert.equal(wide.ok && mark.ok && width.ok, true);
  if (!wide.ok || !mark.ok || !width.ok) return;

  const result = calculateLayout({
    kind: "cone",
    largeDiameterInches: wide.inches,
    markingDiameterInches: mark.inches,
    sensorWidthInches: width.inches,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(wide.inches, 234);
  assert.equal(mark.inches, 144);
  assert.equal(width.inches, 24);
  assert.equal(formatDecimal(result.cwFeet, 6), "61.261057");
  assert.equal(formatDecimal(result.quotient, 6), "30.630528");
  assert.equal(result.quotientExact, false);
  assert.equal(result.runCount, 31);
  assert.equal(result.angle.floored, 11);
  assert.deepEqual(result.angle.rejected, [11]);
  assert.equal(result.angle.theta, 10);
  assert.equal(result.lineCount, 36);
  assert.equal(formatDecimal(result.cnInches, 6), "452.389342");
  assert.equal(formatDecimal(result.arcInches, 6), "12.566371");
  assert.equal(result.arcTapeInches, 12.5625);
  assert.equal(formatDecimal(result.wideSpacingInches, 6), "20.420352");
  assert.equal(formatDecimal(result.overlapInches, 6), "3.579648");
  assert.equal(result.coverageMet, true);
  assert.equal(result.sameCircle, false);
  assert.equal(result.stations.length, 36);
  assert.equal(result.stations[0].xDegrees, 0);
  assert.equal(result.stations[1].xDegrees, 10);
  assert.equal(result.stations[35].xDegrees, 350);
  assert.ok(Math.abs(result.stations[1].exactInches - result.arcInches) < 1e-9);
  assert.ok(
    Math.abs(result.stations[35].exactInches - (35 * result.cnInches) / 36) < 1e-9,
  );
  assert.ok(Math.abs(result.stations[1].tapeErrorInches) <= 1 / 32 + 1e-9);

  const cross =
    result.wideSpacingInches *
    (result.markingDiameterInches / result.largeDiameterInches);
  assert.ok(Math.abs(cross - result.arcInches) < 1e-9);

  const drift = 35 * (result.arcTapeInches - result.arcInches);
  assert.ok(Math.abs(result.repeatedDriftInches - drift) < 1e-9);
  assert.ok(result.repeatedDriftInches < -0.1);

  const audit = buildAudit(result, coneNotes);
  const flat = audit.flatMap((step) => step.blocks).map(blockText).join("\n");
  assert.match(flat, /N = 31/);
  assert.match(flat, /θ = 10°/);
  assert.match(flat, /11° does not divide 360/);
  assert.match(flat, /L = 12\.566371 in/);
  assert.match(flat, /right to left/);
  assert.match(flat, /Window/);
  assert.match(flat, /Platform/);

  const sheet = buildPlainSheet(result, coneNotes);
  assert.match(sheet, /Sample SDA cone/);
  assert.match(sheet, /350\t/);
  const csv = buildCsv(result);
  assert.match(csv, /^mark,x_degrees/m);
  assert.match(csv, /^2,10,/m);
  assert.equal(csv.trim().split("\n").length, 37);
});

test("header example walks θ from 27° to 24° on one circle", () => {
  const wide = parseLength(headerPreset.wide);
  const width = parseLength(headerPreset.width);
  assert.equal(wide.ok && width.ok, true);
  if (!wide.ok || !width.ok) return;

  const result = calculateLayout({
    kind: "circular",
    largeDiameterInches: wide.inches,
    markingDiameterInches: wide.inches,
    sensorWidthInches: width.inches,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.runCount, 13);
  assert.equal(result.angle.floored, 27);
  assert.deepEqual(result.angle.rejected, [27, 26, 25]);
  assert.equal(result.angle.theta, 24);
  assert.equal(result.lineCount, 15);
  assert.equal(result.sameCircle, true);
  assert.ok(Math.abs(result.arcInches - result.wideSpacingInches) < 1e-9);
  assert.equal(result.coverageMet, true);
  assert.equal(formatDecimal(result.arcInches, 6), "20.106193");
});

test("an exact quotient does not add another run", () => {
  const largeDiameterInches = 120;
  const cwFeet = (Math.PI * largeDiameterInches) / 12;
  const sensorWidthInches = (cwFeet / 10) * 12;
  const result = calculateLayout({
    kind: "circular",
    largeDiameterInches,
    markingDiameterInches: largeDiameterInches,
    sensorWidthInches,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.quotientExact, true);
  assert.equal(result.runCount, 10);
  assert.equal(result.angle.theta, 36);
  assert.equal(result.lineCount, 10);
  assert.ok(Math.abs(result.overlapInches) < 1e-4);
});

test("one run when the payload covers the wide end", () => {
  const result = calculateLayout({
    kind: "cone",
    largeDiameterInches: 24,
    markingDiameterInches: 12,
    sensorWidthInches: Math.PI * 24 + 1,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.runCount, 1);
  assert.equal(result.angle.theta, 360);
  assert.equal(result.lineCount, 1);
  assert.equal(result.stations.length, 1);
  assert.equal(result.stations[0].xDegrees, 0);
  assert.equal(result.repeatedDriftInches, 0);
  assert.ok(Math.abs(result.arcInches - Math.PI * 12) < 1e-9);
});

test("N above 360 keeps θ at 1° and reports the coverage gap", () => {
  const result = calculateLayout({
    kind: "circular",
    largeDiameterInches: 300 * 12,
    markingDiameterInches: 300 * 12,
    sensorWidthInches: 24,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.ok(result.runCount > 360);
  assert.equal(result.angle.resolutionLimit, true);
  assert.equal(result.angle.theta, 1);
  assert.equal(result.lineCount, 360);
  assert.equal(result.coverageMet, false);
  assert.ok(result.overlapInches < 0);
});

test("a wider marking diameter is rejected and a flat roof has no layout", () => {
  const wider = calculateLayout({
    kind: "cone",
    largeDiameterInches: 100,
    markingDiameterInches: 100.2,
    sensorWidthInches: 24,
  });
  assert.equal(wider.ok, false);
  if (!wider.ok) assert.equal(wider.code, "wider");

  const noise = calculateLayout({
    kind: "cone",
    largeDiameterInches: 100,
    markingDiameterInches: 100.00005,
    sensorWidthInches: 24,
  });
  assert.equal(noise.ok, true);

  const flat = calculateLayout({
    kind: "flat",
    largeDiameterInches: 100,
    markingDiameterInches: 100,
    sensorWidthInches: 24,
  });
  assert.equal(flat.ok, false);
  if (!flat.ok) assert.equal(flat.code, "flat");

  const invalid = calculateLayout({
    kind: "cone",
    largeDiameterInches: 0,
    markingDiameterInches: 10,
    sensorWidthInches: 24,
  });
  assert.equal(invalid.ok, false);
});

function blockText(block: AuditBlock): string {
  if (block.type === "formula") return block.lines.join(" ");
  if (block.type === "list") return block.items.join(" ");
  return block.text;
}

test("feet-inch parsing keeps sixteenths exact", () => {
  const parsed = parseLength({
    entry: "tape",
    feet: "10",
    inches: "3",
    sixteenths: 3,
    decimal: "",
    unit: "ft",
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.inches, 10 * 12 + 3 + 3 / 16);

  const decimal = parseLength({
    entry: "decimal",
    feet: "",
    inches: "",
    sixteenths: 0,
    decimal: "19.5",
    unit: "ft",
  });
  assert.equal(decimal.ok, true);
  if (!decimal.ok) return;
  assert.equal(decimal.inches, 234);
});
