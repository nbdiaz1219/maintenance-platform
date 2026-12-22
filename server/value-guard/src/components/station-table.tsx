"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatDecimal,
  formatFeetInches,
  formatSignedDecimal,
} from "@/lib/format";
import type { LayoutSuccess } from "@/lib/layout";

type StationTableProps = {
  result: LayoutSuccess;
  index: number;
  onSelect: (index: number) => void;
  jump: string;
  jumpNote: string;
  onJumpChange: (value: string) => void;
  onJump: () => void;
};

export function StationTable({
  result,
  index,
  onSelect,
  jump,
  jumpNote,
  onJumpChange,
  onJump,
}: StationTableProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const current = Math.min(index, result.lineCount - 1);

  useEffect(() => {
    const container = scroller.current;
    const row = document.getElementById(`station-${current}`);
    if (!container || !row) return;
    const containerRect = container.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    if (rowRect.top < containerRect.top) {
      container.scrollTop -= containerRect.top - rowRect.top;
    } else if (rowRect.bottom > containerRect.bottom) {
      container.scrollTop += rowRect.bottom - containerRect.bottom;
    }
  }, [current]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-base font-medium">Stations from plant north</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            Tape distances are measured from the zero line, then rounded to the nearest 1/16 in.
            A positive rounding means the tape mark is past the exact point.
          </p>
        </div>
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onJump();
          }}
        >
          <div>
            <Label htmlFor="jump-x" className="text-xs">
              Go to X
            </Label>
            <Input
              id="jump-x"
              inputMode="decimal"
              className="mt-1 h-10 w-28 font-mono"
              value={jump}
              placeholder="degrees"
              onChange={(event) => onJumpChange(event.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" className="h-10">
            Show
          </Button>
        </form>
      </div>
      {jumpNote ? <p className="text-sm text-warn">{jumpNote}</p> : null}
      <div
        id="station-scroller"
        ref={scroller}
        className="max-h-96 overflow-auto rounded-xl ring-1 ring-foreground/10 print:max-h-none print:overflow-visible"
      >
        <table className="w-full border-collapse text-sm" data-testid="station-table">
          <thead className="sticky top-0 bg-secondary text-left">
            <tr>
              <th className="px-3 py-2 font-medium">X</th>
              <th className="px-3 py-2 font-medium">Tape from zero</th>
              <th className="px-3 py-2 font-medium">Exact inches</th>
              <th className="px-3 py-2 font-medium">1/16 error</th>
            </tr>
          </thead>
          <tbody>
            {result.stations.map((station) => {
              const selected = station.index === current;
              return (
                <tr
                  key={station.index}
                  id={`station-${station.index}`}
                  data-selected={selected ? "true" : "false"}
                  className={selected ? "bg-accent cursor-pointer" : "cursor-pointer odd:bg-card even:bg-secondary/40"}
                  onClick={() => onSelect(station.index)}
                >
                  <th className="px-3 py-2 text-left font-mono font-medium" scope="row">
                    {station.xDegrees}°
                  </th>
                  <td className="px-3 py-2 font-mono">{formatFeetInches(station.tapeInches)}</td>
                  <td className="px-3 py-2 font-mono">{formatDecimal(station.exactInches, 4)}</td>
                  <td className="px-3 py-2 font-mono">{formatSignedDecimal(station.tapeErrorInches, 4)} in</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
