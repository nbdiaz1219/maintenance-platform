import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import FormField from "./FormField.jsx";
import StatusBadge from "./StatusBadge.jsx";
import CaseAGuide from "./CaseAGuide.jsx";
import { caseACheckLabel, CASE_A_STEPS, isCaseA } from "../lib/caseASteps.js";
import { caseSelectOptions, hasAllStandardCases, isAssignmentPayload } from "../lib/greenTagCases.js";

/**
 * Process Case A–W picker for the greentagging board (selected job).
 */
export default function GreentagCasesPanel({ assignment, writable, onAssignmentChange, onError }) {
  const [busy, setBusy] = useState(false);
  const [activeCaseId, setActiveCaseId] = useState("");

  const cases = assignment?.cases || [];
  const assignmentId = assignment?.id;
  const activeCase = cases.find((item) => item.id === activeCaseId) || cases[0] || null;

  useEffect(() => {
    setActiveCaseId(cases[0]?.id || "");
  }, [assignmentId]);

  useEffect(() => {
    if (!assignmentId) return;
    const hasCaseA = (assignment?.cases || []).some((item) => isCaseA(item.title));
    const labels = new Set((assignment?.checklistItems || []).map((item) => item.label));
    const missing = CASE_A_STEPS.some((step) =>
      step.checks.some((check) => !labels.has(caseACheckLabel(step, check))),
    );
    if (!hasCaseA || !missing) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await api.get(`/api/greentagging/${assignmentId}`);
        if (cancelled || !isAssignmentPayload(response.data)) return;
        onAssignmentChange?.(response.data);
      } catch {
        // The guide still shows the steps. Checks save after the job reloads.
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  useEffect(() => {
    if (!assignmentId || !writable) return;
    if (hasAllStandardCases(cases)) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await api.post(`/api/greentagging/${assignmentId}/cases/ensure-standard`);
        if (cancelled || !isAssignmentPayload(response.data)) return;
        onAssignmentChange?.(response.data);
        if (!activeCaseId && response.data.cases?.[0]) {
          setActiveCaseId(response.data.cases[0].id);
        }
      } catch {
        // Stale API or offline — keep whatever cases already loaded.
      }
    })();
    return () => {
      cancelled = true;
    };
    // Intentionally only when job selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId, writable]);

  async function updateStatus(status) {
    if (!assignmentId || !activeCase) return;
    setBusy(true);
    onError?.("");
    try {
      const response = await api.patch(`/api/greentagging/${assignmentId}/cases/${activeCase.id}`, {
        status,
      });
      onAssignmentChange?.(response.data);
    } catch (err) {
      onError?.(getErrorMessage(err, "Unable to update case status"));
    } finally {
      setBusy(false);
    }
  }

  if (!assignment) {
    return null;
  }

  return (
    <section className="mt-6 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-800/90">Process cases</p>
          <h3 className="mt-1 text-xl font-semibold text-stone-900">Case A, B, C, D, or W</h3>
          <p className="mt-1 text-sm text-stone-500">
            Pick a case from the dropdown to view its directions.
          </p>
        </div>
        <Link
          to={`/greentagging/${assignment.id}`}
          className="text-sm font-semibold text-[#032d60] hover:text-[#0b5cab]"
        >
          Edit cases →
        </Link>
      </div>

      {cases.length === 0 ? (
        <p className="rounded border border-dashed border-stone-200 px-4 py-6 text-center text-sm text-stone-500">
          No process cases yet.
          {writable ? " Standard Case A–W will appear after the job syncs." : null}
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <FormField
              label="Select case"
              name="boardCaseSelect"
              as="select"
              value={activeCase?.id || ""}
              onChange={(event) => setActiveCaseId(event.target.value)}
              options={caseSelectOptions(cases)}
            />
            {writable && activeCase ? (
              <div className="flex flex-wrap gap-2">
                {activeCase.status !== "COMPLETED" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateStatus("COMPLETED")}
                    className="rounded bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    Mark {activeCase.title} complete
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateStatus("IN_PROGRESS")}
                    className="rounded border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 disabled:opacity-60"
                  >
                    Reopen {activeCase.title}
                  </button>
                )}
              </div>
            ) : null}
          </div>

          {activeCase ? (
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h4 className="text-lg font-semibold text-stone-900">{activeCase.title}</h4>
                <StatusBadge value={activeCase.status} />
              </div>
              {isCaseA(activeCase.title) ? (
                <CaseAGuide
                  items={assignment?.checklistItems || []}
                  disabled={!writable || busy}
                  onToggle={async (item, completed) => {
                    if (!assignmentId || !item) return;
                    setBusy(true);
                    onError?.("");
                    try {
                      const response = await api.patch(
                        `/api/greentagging/${assignmentId}/checklist/${item.id}`,
                        { completed },
                      );
                      if (isAssignmentPayload(response.data)) onAssignmentChange?.(response.data);
                    } catch (err) {
                      onError?.(getErrorMessage(err, "Unable to update checklist item"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              ) : activeCase.directions ? (
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded border border-stone-200 bg-white/70 p-4 text-sm leading-relaxed text-stone-900">
                  {activeCase.directions}
                </pre>
              ) : (
                <p className="rounded border border-dashed border-stone-200 p-4 text-sm text-stone-500">
                  No directions for this case yet. Open the job to edit them.
                </p>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
