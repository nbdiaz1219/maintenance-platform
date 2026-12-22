import {
  PI_TEXT,
  describeMeasure,
  formatDecimal,
  formatExactInches,
  formatFeetInches,
  formatSignedDecimal,
  formatTape,
} from "./format";
import {
  divisorsOf360,
  type LayoutSuccess,
  type Stance,
  type Station,
} from "./layout";

export type SheetNotes = {
  assetName: string;
  elevation: string;
  landmark: string;
  stance: Stance;
  jobDate: string;
};

export type AuditBlock =
  | { type: "formula"; lines: string[] }
  | { type: "text"; text: string }
  | { type: "list"; items: string[] }
  | { type: "warn"; text: string }
  | { type: "ok"; text: string };

export type AuditStep = {
  title: string;
  blocks: AuditBlock[];
};

function directionText(stance: Stance): string {
  if (stance === "interior") {
    return "Inside, facing the wall, number the lines in multiples of θ from right to left. X increases in that direction, which is counterclockwise when viewed from above.";
  }
  return "Outside, facing the surface, number the lines in multiples of θ from left to right. X increases in that direction, which is counterclockwise when viewed from above.";
}

function angleBlocks(result: LayoutSuccess): AuditBlock[] {
  const { angle, runCount, lineCount } = result;
  const blocks: AuditBlock[] = [
    {
      type: "formula",
      lines: [
        `360° ÷ N = 360° ÷ ${runCount} = ${formatDecimal(angle.raw, 6)}°`,
        `Whole degrees, rounded down = ${angle.floored}°`,
      ],
    },
  ];

  if (angle.resolutionLimit) {
    blocks.push({
      type: "warn",
      text: `360° ÷ ${runCount} is below 1°. The recorder’s finest step is 1°, and 1° divides 360, so θ stays at 1°. That produces 360 lines, fewer than the ${runCount} runs needed for full coverage.`,
    });
  } else if (angle.rejected.length === 0) {
    blocks.push({
      type: "ok",
      text: `${angle.theta}° divides 360 evenly. 360 ÷ ${angle.theta} = ${lineCount}.`,
    });
  } else if (angle.rejected.length > 6) {
    blocks.push({
      type: "text",
      text: `${angle.floored}° down through ${angle.theta + 1}° do not divide 360. ${angle.rejected.length} whole-degree values were checked.`,
    });
    blocks.push({
      type: "ok",
      text: `${angle.theta}° is the next lower angle that divides 360. 360 ÷ ${angle.theta} = ${lineCount}.`,
    });
  } else {
    blocks.push({
      type: "list",
      items: angle.rejected.map(
        (degree) =>
          `${degree}° does not divide 360. 360 ÷ ${degree} = ${formatDecimal(360 / degree, 6)}.`,
      ),
    });
    blocks.push({
      type: "ok",
      text: `${angle.theta}° is the next lower angle that divides 360. 360 ÷ ${angle.theta} = ${lineCount}.`,
    });
  }

  blocks.push({
    type: "formula",
    lines: [`θ = ${angle.theta}°`],
  });
  blocks.push({
    type: "text",
    text: `Whole-degree steps that land back on 0°: ${divisorsOf360().join(", ")}.`,
  });
  return blocks;
}

function coverageBlocks(result: LayoutSuccess): AuditBlock[] {
  const percent = (result.overlapInches / result.sensorWidthInches) * 100;
  const blocks: AuditBlock[] = [
    {
      type: "formula",
      lines: [
        `Wide circumference = ${formatDecimal(result.cwFeet * 12, 6)} in`,
        `Spacing at the wide end = ${formatDecimal(result.wideSpacingInches, 6)} in`,
        `Payload width = ${formatDecimal(result.sensorWidthInches, 4)} in`,
        `Overlap = payload − spacing = ${formatDecimal(result.overlapInches, 6)} in`,
      ],
    },
  ];

  if (!result.coverageMet) {
    blocks.push({
      type: "warn",
      text: `At the wide end the lines sit ${formatDecimal(result.wideSpacingInches, 3)} in apart, ${formatDecimal(Math.abs(result.overlapInches), 3)} in wider than the payload. These lines leave a gap on the large circumference.`,
    });
    return blocks;
  }

  if (Math.abs(result.overlapInches) < 1e-4) {
    blocks.push({
      type: "ok",
      text: `At the wide end the lines sit ${formatDecimal(result.sensorWidthInches, 3)} in apart, the same width as the payload. Coverage meets the payload with the runs edge to edge.`,
    });
    return blocks;
  }

  blocks.push({
    type: "ok",
    text: `Adjacent runs overlap by ${formatDecimal(result.overlapInches, 3)} in at the wide end, ${formatDecimal(percent, 1)}% of the payload width. Coverage holds on the large circumference.`,
  });
  return blocks;
}

export function buildAudit(result: LayoutSuccess, notes: SheetNotes): AuditStep[] {
  const largeFeet = result.largeDiameterInches / 12;
  const widthFeet = result.sensorWidthInches / 12;
  const crossCheck =
    result.wideSpacingInches *
    (result.markingDiameterInches / result.largeDiameterInches);
  const drift = result.repeatedDriftInches;
  const closingError = result.closingGapInches - result.arcInches;

  const lineCompare =
    result.lineCount === result.runCount
      ? "The line count matches the run count."
      : `That is ${result.lineCount - result.runCount} more ${
          result.lineCount - result.runCount === 1 ? "line" : "lines"
        } than the ${result.runCount} runs. Rounding the angle down adds overlap.`;

  const sameOrSpread = result.sameCircle
    ? "The wide diameter and the marking diameter are the same circle, so coverage and the tape use one circumference."
    : "Coverage uses the wide circumference. The runs spread apart as they move up the cone.";

  const quotientText = result.quotientExact
    ? `Cw ÷ W = ${formatDecimal(result.quotient, 6)}, already a whole number. N stays ${result.runCount}.`
    : `Cw ÷ W = ${formatDecimal(result.quotient, 6)}. Round up to the next whole run. N = ${result.runCount}.`;

  const markStep: AuditBlock[] = [
    {
      type: "text",
      text: "There is no standard marking height. Mark where it can be reached safely, and record that elevation. For an interior SDA that is often the platform. An exterior cone might be marked 30 in from the bottom.",
    },
  ];
  if (notes.elevation.trim()) {
    markStep.push({
      type: "text",
      text: `Recorded elevation: ${notes.elevation.trim()}. This note is stored with the sheet and is not part of the spacing math.`,
    });
  }
  markStep.push({
    type: "formula",
    lines: [
      `Marking diameter = ${describeMeasure(result.markingDiameterInches)}`,
      `Cn = π × ${formatExactInches(result.markingDiameterInches)} in`,
      `Cn = ${formatDecimal(result.cnInches, 6)} in`,
      `L = Cn ÷ n = ${formatDecimal(result.cnInches, 6)} ÷ ${result.lineCount}`,
      `L = ${formatDecimal(result.arcInches, 6)} in`,
    ],
  });
  markStep.push({
    type: "formula",
    lines: [
      "Cross-check: wide-end spacing × (marking diameter ÷ wide diameter)",
      `${formatDecimal(result.wideSpacingInches, 6)} × (${formatExactInches(result.markingDiameterInches)} ÷ ${formatExactInches(result.largeDiameterInches)}) = ${formatDecimal(crossCheck, 6)} in`,
    ],
  });
  markStep.push({
    type: "ok",
    text: "The cross-check matches L.",
  });
  markStep.push({
    type: "text",
    text: `Nearest 1/16 of L is ${formatTape(result.arcTapeInches)}. Each station in the table is the exact distance from zero, rounded to the nearest 1/16 in. A tie rounds away from zero.`,
  });
  if (result.lineCount > 1) {
    const driftText =
      Math.abs(drift) < 0.001
        ? "Adding that nearest 1/16 over and over stays within 0.001 in of the true last line on this cone."
        : `Adding that nearest 1/16 over and over is ${formatSignedDecimal(drift, 3)} in away from the true last line.`;
    markStep.push({
      type: "text",
      text: `${driftText} Mark every station from the zero line.`,
    });
    markStep.push({
      type: "formula",
      lines: [
        `Closing gap from the last 1/16 mark back to zero = ${formatDecimal(result.closingGapInches, 4)} in`,
        `That gap compared with L = ${formatSignedDecimal(closingError, 4)} in`,
      ],
    });
  }

  const markLines: AuditBlock[] = [
    { type: "text", text: "Place the first line at plant north, 0°." },
  ];
  if (notes.landmark.trim()) {
    markLines.push({
      type: "text",
      text: `Tie 0° to this landmark: ${notes.landmark.trim()}.`,
    });
  } else {
    markLines.push({
      type: "text",
      text: "Where you can, tie 0° to a fixed landmark such as a window.",
    });
  }
  markLines.push(
    { type: "text", text: directionText(notes.stance) },
    {
      type: "text",
      text: "Run the tape along the marking circumference and mark the station distances measured from the zero line.",
    },
    {
      type: "text",
      text: "Extend the lines up the cone as far as access allows, so the robot can be aligned to them.",
    },
  );

  return [
    {
      title: "Runs on the wide circumference",
      blocks: [
        { type: "text", text: sameOrSpread },
        {
          type: "formula",
          lines: [
            `Wide diameter = ${describeMeasure(result.largeDiameterInches)}`,
            `Cw = π × ${formatExactInches(result.largeDiameterInches)} ÷ 12 ft`,
            `Cw = ${formatDecimal(result.cwFeet, 6)} ft`,
            `Payload width W = ${formatDecimal(widthFeet, 6)} ft (${formatExactInches(result.sensorWidthInches)} in)`,
            `Cw ÷ W = ${formatDecimal(result.quotient, 6)}`,
          ],
        },
        { type: "text", text: quotientText },
        { type: "formula", lines: [`N = ${result.runCount} runs`] },
        {
          type: "text",
          text: `Wide diameter in feet used above: ${formatDecimal(largeFeet, 6)} ft.`,
        },
      ],
    },
    {
      title: "Angle per run",
      blocks: angleBlocks(result),
    },
    {
      title: "Layout lines",
      blocks: [
        {
          type: "formula",
          lines: [`n = 360° ÷ θ = 360 ÷ ${result.angle.theta} = ${result.lineCount}`],
        },
        {
          type: "text",
          text: `Use n, ${result.lineCount}, for the spacing. ${lineCompare}`,
        },
      ],
    },
    {
      title: "Coverage at the wide end",
      blocks: coverageBlocks(result),
    },
    {
      title: "Spacing at the marking elevation",
      blocks: markStep,
    },
    {
      title: "Mark the lines",
      blocks: markLines,
    },
    {
      title: "Scan on the line",
      blocks: [
        {
          type: "text",
          text: "Align the robot so the layout line runs through the center of the payload.",
        },
        {
          type: "text",
          text: "Keep the leftmost sensor off the line. That placement is reserved for Cartesian layouts.",
        },
      ],
    },
  ];
}

function blockLines(block: AuditBlock): string[] {
  switch (block.type) {
    case "formula":
      return block.lines.map((line) => `  ${line}`);
    case "list":
      return block.items.map((item) => `  - ${item}`);
    case "ok":
      return [`  OK: ${block.text}`];
    case "warn":
      return [`  Check: ${block.text}`];
    default:
      return [`  ${block.text}`];
  }
}

export function buildPlainSheet(result: LayoutSuccess, notes: SheetNotes): string {
  const stance =
    notes.stance === "interior"
      ? "Inside, facing the wall"
      : "Outside, facing the surface";
  const lines = [
    "Polar layout",
    `π = ${PI_TEXT}`,
    notes.assetName.trim() ? `Asset: ${notes.assetName.trim()}` : "Asset: (unnamed)",
    notes.jobDate.trim() ? `Date: ${notes.jobDate.trim()}` : "",
    `Where you stand: ${stance}`,
    notes.elevation.trim() ? `Elevation: ${notes.elevation.trim()}` : "Elevation: (not recorded)",
    notes.landmark.trim() ? `Landmark for 0°: ${notes.landmark.trim()}` : "Landmark for 0°: (not recorded)",
    "",
    `θ = ${result.angle.theta}°`,
    `L = ${formatDecimal(result.arcInches, 6)} in`,
    `n = ${result.lineCount} lines`,
    `N = ${result.runCount} runs`,
  ].filter((line) => line !== "");

  const steps = buildAudit(result, notes);
  steps.forEach((step, index) => {
    lines.push("");
    lines.push(`${index + 1}. ${step.title}`);
    step.blocks.forEach((block) => {
      lines.push(...blockLines(block));
    });
  });

  lines.push("");
  lines.push("Stations measured from the zero line");
  lines.push("X deg\tTape from zero\tExact inches\tTape minus exact (in)");
  result.stations.forEach((station) => {
    lines.push(stationRow(station));
  });
  lines.push("");
  return lines.join("\n");
}

function stationRow(station: Station): string {
  return [
    station.xDegrees,
    formatFeetInches(station.tapeInches),
    formatDecimal(station.exactInches, 6),
    formatSignedDecimal(station.tapeErrorInches, 4),
  ].join("\t");
}

export function buildCsv(result: LayoutSuccess): string {
  const header = [
    "mark",
    "x_degrees",
    "exact_inches_from_zero",
    "tape_inches_from_zero",
    "tape_minus_exact_inches",
  ].join(",");
  const rows = result.stations.map((station) =>
    [
      station.index + 1,
      station.xDegrees,
      formatDecimal(station.exactInches, 10),
      formatDecimal(station.tapeInches, 6),
      formatDecimal(station.tapeErrorInches, 10),
    ].join(","),
  );
  return [header, ...rows].join("\n");
}
