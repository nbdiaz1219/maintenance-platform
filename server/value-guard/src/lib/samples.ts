import { tapeLength, type LengthValue } from "./format";
import type { SectionKind, Stance } from "./layout";

export type SamplePreset = {
  id: "cone" | "header";
  label: string;
  detail: string;
  assetName: string;
  elevation: string;
  landmark: string;
  kind: SectionKind;
  stance: Stance;
  wide: LengthValue;
  mark: LengthValue;
  width: LengthValue;
};

export const conePreset: SamplePreset = {
  id: "cone",
  label: "Cone example",
  detail: "19 ft 6 in wide, marked at 12 ft. The angle walks down from 11° to 10°.",
  assetName: "Sample SDA cone",
  elevation: "Platform",
  landmark: "Window",
  kind: "cone",
  stance: "interior",
  wide: tapeLength("19", "6", 0),
  mark: tapeLength("12", "0", 0),
  width: tapeLength("2", "0", 0),
};

export const headerPreset: SamplePreset = {
  id: "header",
  label: "Header example",
  detail: "8 ft circle, 2 ft payload. The angle walks down from 27° to 24°.",
  assetName: "Sample vessel header",
  elevation: "Spring line",
  landmark: "Nameplate",
  kind: "circular",
  stance: "exterior",
  wide: tapeLength("8", "0", 0),
  mark: tapeLength("8", "0", 0),
  width: tapeLength("2", "0", 0),
};

export const presets = [conePreset, headerPreset];
