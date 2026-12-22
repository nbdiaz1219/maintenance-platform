import { snapToSixteenth } from "./format";

export type Stance = "interior" | "exterior";
export type SectionKind = "cone" | "circular" | "flat";

export type LayoutInput = {
  kind: SectionKind;
  largeDiameterInches: number;
  markingDiameterInches: number;
  sensorWidthInches: number;
};

export type AngleDecision = {
  raw: number;
  floored: number;
  theta: number;
  rejected: number[];
  resolutionLimit: boolean;
};

export type Station = {
  index: number;
  xDegrees: number;
  exactInches: number;
  tapeInches: number;
  tapeErrorInches: number;
};

export type LayoutSuccess = {
  ok: true;
  kind: "cone" | "circular";
  largeDiameterInches: number;
  markingDiameterInches: number;
  sensorWidthInches: number;
  sameCircle: boolean;
  cwFeet: number;
  cnInches: number;
  quotient: number;
  quotientExact: boolean;
  runCount: number;
  angle: AngleDecision;
  lineCount: number;
  arcInches: number;
  arcTapeInches: number;
  wideSpacingInches: number;
  overlapInches: number;
  coverageMet: boolean;
  repeatedDriftInches: number;
  closingGapInches: number;
  stations: Station[];
};

export type LayoutProblem = {
  ok: false;
  code: "flat" | "invalid" | "wider";
  message: string;
};

export type LayoutOutcome = LayoutSuccess | LayoutProblem;

export const FLAT_MESSAGE =
  "A completely flat roof is scanned differently. This polar layout is for cones, SDA cones, pitched roofs, and circular sections such as silo walls and pressure-vessel headers.";

export const WIDER_MESSAGE =
  "The marking diameter is larger than the wide diameter. Coverage is calculated on the widest circumference. Enter the largest diameter as the wide diameter.";

export const INVALID_MESSAGE =
  "Diameters and payload width have to be greater than zero.";

export function divisorsOf360(): number[] {
  const divisors: number[] = [];
  for (let d = 1; d <= 360; d += 1) {
    if (360 % d === 0) divisors.push(d);
  }
  return divisors;
}

export function decideAngle(runCount: number): AngleDecision {
  if (!Number.isInteger(runCount) || runCount < 1) {
    throw new Error("Run count has to be a whole number of at least 1.");
  }
  const raw = 360 / runCount;
  const floored = Math.floor(raw);
  if (floored < 1) {
    return {
      raw,
      floored,
      theta: 1,
      rejected: [],
      resolutionLimit: true,
    };
  }
  if (360 % floored === 0) {
    return {
      raw,
      floored,
      theta: floored,
      rejected: [],
      resolutionLimit: false,
    };
  }
  const rejected: number[] = [];
  let theta = floored;
  while (theta > 1 && 360 % theta !== 0) {
    rejected.push(theta);
    theta -= 1;
  }
  return {
    raw,
    floored,
    theta,
    rejected,
    resolutionLimit: false,
  };
}

function runCountFor(cwFeet: number, widthFeet: number): {
  quotient: number;
  runCount: number;
  exact: boolean;
} {
  const quotient = cwFeet / widthFeet;
  const nearest = Math.round(quotient);
  const exact = Math.abs(quotient - nearest) <= 1e-6 * Math.max(1, Math.abs(nearest));
  const runCount = exact ? nearest : Math.ceil(quotient);
  return { quotient, runCount, exact };
}

function buildStations(cnInches: number, lineCount: number, theta: number): Station[] {
  const stations: Station[] = [];
  for (let k = 0; k < lineCount; k += 1) {
    const exactInches = (k * cnInches) / lineCount;
    const { snapped, error } = snapToSixteenth(exactInches);
    stations.push({
      index: k,
      xDegrees: k * theta,
      exactInches,
      tapeInches: snapped,
      tapeErrorInches: error,
    });
  }
  return stations;
}

export function calculateLayout(input: LayoutInput): LayoutOutcome {
  if (input.kind === "flat") {
    return { ok: false, code: "flat", message: FLAT_MESSAGE };
  }

  const { largeDiameterInches, markingDiameterInches, sensorWidthInches } = input;
  if (
    !Number.isFinite(largeDiameterInches) ||
    !Number.isFinite(markingDiameterInches) ||
    !Number.isFinite(sensorWidthInches) ||
    largeDiameterInches <= 0 ||
    markingDiameterInches <= 0 ||
    sensorWidthInches <= 0
  ) {
    return { ok: false, code: "invalid", message: INVALID_MESSAGE };
  }

  if (markingDiameterInches > largeDiameterInches + 1e-4) {
    return { ok: false, code: "wider", message: WIDER_MESSAGE };
  }

  const cwFeet = (Math.PI * largeDiameterInches) / 12;
  const cnInches = Math.PI * markingDiameterInches;
  const widthFeet = sensorWidthInches / 12;
  const { quotient, runCount, exact } = runCountFor(cwFeet, widthFeet);
  const angle = decideAngle(runCount);
  const lineCount = 360 / angle.theta;
  const arcInches = cnInches / lineCount;
  const arcTapeInches = snapToSixteenth(arcInches).snapped;
  const wideSpacingInches = (cwFeet * 12) / lineCount;
  const overlapInches = sensorWidthInches - wideSpacingInches;
  const stations = buildStations(cnInches, lineCount, angle.theta);
  const last = stations[stations.length - 1];
  const repeatedDriftInches =
    lineCount === 1 ? 0 : (lineCount - 1) * arcTapeInches - last.exactInches;
  const closingGapInches = cnInches - last.tapeInches;
  const sameCircle = Math.abs(largeDiameterInches - markingDiameterInches) <= 1e-4;

  return {
    ok: true,
    kind: input.kind,
    largeDiameterInches,
    markingDiameterInches,
    sensorWidthInches,
    sameCircle,
    cwFeet,
    cnInches,
    quotient,
    quotientExact: exact,
    runCount,
    angle,
    lineCount,
    arcInches,
    arcTapeInches,
    wideSpacingInches,
    overlapInches,
    coverageMet: overlapInches >= -1e-4,
    repeatedDriftInches,
    closingGapInches,
    stations,
  };
}
