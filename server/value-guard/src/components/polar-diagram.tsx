"use client";

import type { PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  formatDecimal,
  formatFeetInches,
  formatSignedDecimal,
} from "@/lib/format";
import type { LayoutSuccess, Stance } from "@/lib/layout";

type PolarDiagramProps = {
  result: LayoutSuccess;
  stance: Stance;
  index: number;
  onSelect: (index: number) => void;
};

const CX = 200;
const CY = 200;
const RADIUS = 132;

function point(degrees: number, radius: number) {
  const radians = (degrees * Math.PI) / 180;
  return {
    x: CX - radius * Math.sin(radians),
    y: CY - radius * Math.cos(radians),
  };
}

function arcPath(radius: number, start: number, end: number) {
  const from = point(start, radius);
  const to = point(end, radius);
  const delta = ((end - start) % 360 + 360) % 360;
  const large = delta > 180 ? 1 : 0;
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 ${large} 0 ${to.x} ${to.y}`;
}

export function PolarDiagram({ result, stance, index, onSelect }: PolarDiagramProps) {
  const count = result.lineCount;
  const current = ((index % count) + count) % count;
  const station = result.stations[current];
  const theta = result.angle.theta;
  const showEveryLabel = count <= 12;

  function selectNearest(degrees: number) {
    if (theta >= 360) {
      onSelect(0);
      return;
    }
    const norm = ((degrees % 360) + 360) % 360;
    let next = Math.round(norm / theta);
    if (next >= count) next = 0;
    if (next < 0) next = 0;
    onSelect(next);
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 400;
    const y = ((event.clientY - bounds.top) / bounds.height) * 400;
    const distance = Math.hypot(x - CX, y - CY);
    if (distance < 18) return;
    const degrees = (Math.atan2(CX - x, CY - y) * 180) / Math.PI;
    selectNearest(degrees);
  }

  const arrowEnd = point(78, RADIUS * 0.58);
  const forward = {
    x: arrowEnd.x - point(70, RADIUS * 0.58).x,
    y: arrowEnd.y - point(70, RADIUS * 0.58).y,
  };
  const forwardLength = Math.hypot(forward.x, forward.y) || 1;
  const ux = forward.x / forwardLength;
  const uy = forward.y / forwardLength;
  const head = 9;
  const left = { x: arrowEnd.x - ux * head - uy * 4, y: arrowEnd.y - uy * head + ux * 4 };
  const right = { x: arrowEnd.x - ux * head + uy * 4, y: arrowEnd.y - uy * head - ux * 4 };

  const stanceText =
    stance === "interior"
      ? "Inside, facing the wall: X increases from right to left."
      : "Outside, facing the surface: X increases from left to right.";

  return (
    <div className="space-y-3">
      <div
        className="rounded-xl bg-card p-3 ring-1 ring-foreground/10"
        tabIndex={0}
        role="group"
        aria-label="Marking circle. Arrow keys move to the next layout line."
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            onSelect((current + 1) % count);
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            onSelect((current - 1 + count) % count);
          }
        }}
      >
        <svg
          viewBox="0 0 400 400"
          className="mx-auto h-auto w-full max-w-[420px] touch-none"
          onPointerDown={onPointerDown}
          role="img"
          aria-label={`Marking circle with ${count} lines. Selected X is ${station.xDegrees} degrees.`}
        >
          <circle cx={CX} cy={CY} r={RADIUS} fill="var(--secondary)" stroke="var(--foreground)" strokeWidth="1.5" />
          {theta < 360 ? (
            <path
              d={`M ${CX} ${CY} L ${point(0, RADIUS).x} ${point(0, RADIUS).y} A ${RADIUS} ${RADIUS} 0 ${theta > 180 ? 1 : 0} 0 ${point(theta, RADIUS).x} ${point(theta, RADIUS).y} Z`}
              fill="var(--mark)"
              fillOpacity="0.22"
            />
          ) : null}
          <circle cx={CX} cy={CY} r="3" fill="var(--foreground)" />
          {result.stations.map((item) => {
            const outer = point(item.xDegrees, RADIUS);
            const inner = point(item.xDegrees, item.index === current ? 0 : RADIUS - 10);
            const selected = item.index === current;
            const zero = item.index === 0;
            return (
              <line
                key={item.index}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={selected ? "var(--mark)" : zero ? "var(--foreground)" : "var(--muted-foreground)"}
                strokeWidth={selected ? 3 : zero ? 1.75 : 1}
                strokeOpacity={selected || zero ? 1 : 0.55}
              />
            );
          })}
          <path
            d={arcPath(RADIUS * 0.58, 16, 78)}
            fill="none"
            stroke="var(--foreground)"
            strokeWidth="1.25"
          />
          <polygon
            points={`${arrowEnd.x},${arrowEnd.y} ${left.x},${left.y} ${right.x},${right.y}`}
            fill="var(--foreground)"
          />
          <text x={CX} y="28" textAnchor="middle" fontSize="13" fill="var(--foreground)">
            Plant north · 0°
          </text>
          <text x="78" y="118" fontSize="11" fill="var(--muted-foreground)">
            CCW
          </text>
          {[90, 180, 270].map((degrees) => {
            const at = point(degrees, RADIUS + 18);
            return (
              <text
                key={degrees}
                x={at.x}
                y={at.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="11"
                fill="var(--muted-foreground)"
              >
                {degrees}°
              </text>
            );
          })}
          {showEveryLabel
            ? result.stations.map((item) => {
                if (item.index === 0) return null;
                const at = point(item.xDegrees, RADIUS - 28);
                return (
                  <text
                    key={`label-${item.index}`}
                    x={at.x}
                    y={at.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="11"
                    fill={item.index === current ? "var(--mark)" : "var(--foreground)"}
                  >
                    {item.xDegrees}°
                  </text>
                );
              })
            : null}
        </svg>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-wide text-muted-foreground uppercase">Selected line</p>
          <p className="font-display text-4xl leading-none text-mark" data-testid="selected-angle">
            {station.xDegrees}°
          </p>
          <p className="mt-1 font-mono text-sm">
            From zero: {formatFeetInches(station.tapeInches)}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            Exact {formatDecimal(station.exactInches, 6)} in · 1/16 rounding{" "}
            {formatSignedDecimal(station.tapeErrorInches, 4)} in
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-10" onClick={() => onSelect((current - 1 + count) % count)}>
            Previous
          </Button>
          <Button type="button" variant="outline" className="h-10" onClick={() => onSelect((current + 1) % count)}>
            Next
          </Button>
        </div>
      </div>
      <p className="text-sm leading-6 text-muted-foreground">
        {result.sameCircle
          ? "This circle is both the wide end and the marking circumference."
          : "This circle is the marking circumference. Coverage is checked on the wide end, where the same angle is a longer arc."}{" "}
        {stanceText} Plan view is from above, and X increases counterclockwise.
      </p>
    </div>
  );
}
