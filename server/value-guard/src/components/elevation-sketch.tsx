import { formatFeetInches } from "@/lib/format";

type ElevationSketchProps = {
  largeInches: number;
  markInches: number;
  elevation: string;
};

export function ElevationSketch({ largeInches, markInches, elevation }: ElevationSketchProps) {
  const maxInches = Math.max(largeInches, markInches);
  const full = 210;
  const topHalf = (full * (largeInches / maxInches)) / 2;
  const markHalf = (full * (markInches / maxInches)) / 2;
  const topY = 42;
  const markY = 112;
  const bottomY = 196;
  const center = 160;
  const slope = (topHalf - markHalf) / (markY - topY);
  let endY = bottomY;
  let endHalf = topHalf - slope * (endY - topY);
  if (Number.isFinite(slope) && slope > 0 && endHalf < 8) {
    endY = topY + (topHalf - 8) / slope;
    endHalf = 8;
  }
  if (!Number.isFinite(endHalf) || endHalf < 0) {
    endHalf = topHalf;
    endY = bottomY;
  }

  const topLeft = `${center - topHalf},${topY}`;
  const topRight = `${center + topHalf},${topY}`;
  const endRight = `${center + endHalf},${endY}`;
  const endLeft = `${center - endHalf},${endY}`;
  const same = Math.abs(largeInches - markInches) <= 1e-4;

  return (
    <figure className="rounded-xl bg-card p-3 ring-1 ring-foreground/10">
      <svg viewBox="0 0 320 230" className="h-auto w-full" role="img" aria-label="Elevation of the wide end and the marking diameter.">
        <polygon
          points={`${topLeft} ${topRight} ${endRight} ${endLeft}`}
          fill="var(--secondary)"
          stroke="var(--foreground)"
          strokeWidth="1.5"
        />
        <line
          x1={center - topHalf}
          y1={topY}
          x2={center + topHalf}
          y2={topY}
          stroke="var(--foreground)"
          strokeWidth="2"
        />
        <line
          x1={center - markHalf}
          y1={same ? 120 : markY}
          x2={center + markHalf}
          y2={same ? 120 : markY}
          stroke="var(--mark)"
          strokeWidth="2.5"
        />
        <text x="160" y="24" textAnchor="middle" fontSize="12" fill="var(--foreground)">
          Wide end · Cw
        </text>
        <text x="160" y={same ? 108 : markY - 8} textAnchor="middle" fontSize="12" fill="var(--mark)">
          Mark · Cn
        </text>
        <text x="160" y="220" textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">
          {same ? "Constant diameter" : "Narrows below the mark"}
        </text>
      </svg>
      <figcaption className="space-y-1 text-xs leading-5 text-muted-foreground">
        <p>
          Wide diameter {formatFeetInches(largeInches)}. Marking diameter {formatFeetInches(markInches)}.
          {elevation.trim() ? ` Recorded elevation: ${elevation.trim()}.` : " Elevation is not recorded yet."}
        </p>
        <p>
          The sketch puts the wide end at the top, where the runs spread apart. It does not scale the height. Spacing uses the two measured diameters.
        </p>
      </figcaption>
    </figure>
  );
}
