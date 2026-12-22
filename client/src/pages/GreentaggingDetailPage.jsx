import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import CaseAGuide from "../components/CaseAGuide.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { isCaseA } from "../lib/caseASteps.js";
import { getRoleLabel } from "../lib/permissions.js";
import { formatDate, statusLabel } from "../utils/labels.js";
import {
  caseSelectOptions,
  GREEN_TAG_CASE_OPTIONS,
  hasAllStandardCases,
  isAssignmentPayload,
} from "../lib/greenTagCases.js";

function greenTagStatusLabel(status) {
  if (status === "OPEN") return "awaiting";
  if (status === "COMPLETED") return "complete";
  return statusLabel(status);
}

const statusOptions = [
  { value: "OPEN", label: "Awaiting from field" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "COMPLETED", label: "Complete" },
  { value: "CANCELLED", label: "Cancelled" },
];

const PIPELINE = [
  { status: "OPEN", label: "Awaiting" },
  { status: "IN_PROGRESS", label: "In progress" },
  { status: "COMPLETED", label: "Complete" },
];

function pipelineStepIndex(status) {
  if (status === "COMPLETED") return 2;
  if (status === "IN_PROGRESS") return 1;
  return 0;
}

export default function GreentaggingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const [assignment, setAssignment] = useState(null);
  const [assignees, setAssignees] = useState([]);
  const [assets, setAssets] = useState([]);
  const [activeCaseId, setActiveCaseId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [assignmentForm, setAssignmentForm] = useState({
    title: "",
    summary: "",
    instructions: "",
    status: "OPEN",
    assetId: "",
    assigneeId: "",
  });
  const [caseForm, setCaseForm] = useState({
    title: "",
    directions: "",
    status: "OPEN",
  });
  const [newCaseForm, setNewCaseForm] = useState({
    title: GREEN_TAG_CASE_OPTIONS[0]?.value || "Case A",
    directions: "",
  });
  const [newChecklistLabel, setNewChecklistLabel] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const requests = [api.get(`/api/greentagging/${id}`), api.get("/api/assets")];
      if (can("greentagging:write")) {
        requests.push(api.get("/api/users/assignees"));
      }
      const [assignmentRes, assetsRes, assigneesRes] = await Promise.all(requests);
      let data = assignmentRes.data;
      setAssignment(data);
      setAssets(assetsRes.data);
      if (assigneesRes) setAssignees(assigneesRes.data);
      setAssignmentForm({
        title: data.title,
        summary: data.summary || "",
        instructions: data.instructions || "",
        status: data.status,
        assetId: data.assetId,
        assigneeId: data.assigneeId || "",
      });

      // Older assignments may have no checklist yet — seed starter steps so photo upload is visible.
      if (can("greentagging:write") && (!data.checklistItems || data.checklistItems.length === 0)) {
        try {
          const seeded = await api.post(`/api/greentagging/${id}/checklist/seed`);
          data = seeded.data;
          setAssignment(data);
        } catch {
          // Leave empty; user can click "Add starter checklist".
        }
      }

      // Ensure standard Case A–W exist so the case dropdown is complete.
      if (can("greentagging:write") && !hasAllStandardCases(data.cases)) {
        try {
          const ensured = await api.post(`/api/greentagging/${id}/cases/ensure-standard`);
          if (isAssignmentPayload(ensured.data)) {
            data = ensured.data;
            setAssignment(data);
          }
        } catch {
          // Stale API without this route — keep existing cases.
        }
      }

      const firstCase = data.cases?.[0];
      const nextActive =
        data.cases?.some((item) => item.id === activeCaseId) ? activeCaseId : firstCase?.id || null;
      setActiveCaseId(nextActive);
      const active = data.cases?.find((item) => item.id === nextActive) || firstCase;
      if (active) {
        setCaseForm({
          title: active.title,
          directions: active.directions || "",
          status: active.status,
        });
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load greentagging assignment"));
      setAssignment(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  useEffect(() => {
    if (loading || !assignment) return;
    if (window.location.hash === "#overall-checklist") {
      document.getElementById("overall-checklist")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading, assignment?.id]);

  function selectCase(caseId) {
    if (!assignment) return;
    const selected = assignment.cases.find((item) => item.id === caseId);
    if (!selected) return;
    setActiveCaseId(caseId);
    setCaseForm({
      title: selected.title,
      directions: selected.directions || "",
      status: selected.status,
    });
  }

  async function handleSaveAssignment(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await api.patch(`/api/greentagging/${id}`, {
        title: assignmentForm.title.trim(),
        summary: assignmentForm.summary.trim() || null,
        instructions: assignmentForm.instructions.trim() || null,
        status: assignmentForm.status,
        assetId: assignmentForm.assetId,
        assigneeId: assignmentForm.assigneeId || null,
      });
      setAssignment(response.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update assignment"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveCase(event) {
    event.preventDefault();
    if (!activeCaseId) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await api.patch(`/api/greentagging/${id}/cases/${activeCaseId}`, {
        title: caseForm.title.trim(),
        directions: caseForm.directions.trim() || null,
        status: caseForm.status,
      });
      setAssignment(response.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update process case"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddCase(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await api.post(`/api/greentagging/${id}/cases`, {
        title: newCaseForm.title.trim(),
        directions: newCaseForm.directions.trim() || null,
      });
      setAssignment(response.data);
      const newest = response.data.cases[response.data.cases.length - 1];
      setNewCaseForm({
        title: GREEN_TAG_CASE_OPTIONS[0]?.value || "Case A",
        directions: "",
      });
      if (newest) {
        setActiveCaseId(newest.id);
        setCaseForm({
          title: newest.title,
          directions: newest.directions || "",
          status: newest.status,
        });
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to add process case"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteCase() {
    if (!activeCaseId || !window.confirm("Delete this process case?")) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await api.delete(`/api/greentagging/${id}/cases/${activeCaseId}`);
      setAssignment(response.data);
      const next = response.data.cases?.[0];
      setActiveCaseId(next?.id || null);
      if (next) {
        setCaseForm({
          title: next.title,
          directions: next.directions || "",
          status: next.status,
        });
      } else {
        setCaseForm({ title: "", directions: "", status: "OPEN" });
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete process case"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteAssignment() {
    if (!window.confirm("Delete this greentagging assignment and all process cases?")) return;
    setSubmitting(true);
    setError("");
    try {
      await api.delete(`/api/greentagging/${id}`);
      navigate("/greentagging");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete assignment"));
      setSubmitting(false);
    }
  }

  async function handleQuickStatus(status) {
    setSubmitting(true);
    setError("");
    try {
      const response = await api.patch(`/api/greentagging/${id}`, { status });
      setAssignment(response.data);
      setAssignmentForm((current) => ({ ...current, status: response.data.status }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update status"));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState label="Loading greentagging..." />;
  if (!assignment) return <ErrorBanner message={error || "Greentagging assignment not found"} />;

  const activeCase = assignment.cases.find((item) => item.id === activeCaseId);
  const writable = can("greentagging:write");
  const stepIndex = pipelineStepIndex(assignment.status);
  const casesDone = assignment.cases.filter((item) => item.status === "COMPLETED").length;
  const checklistItems = assignment.checklistItems || [];
  const overallItems = checklistItems.filter((item) => !/^Step \d+ · /.test(item.label));
  const checklistDone = overallItems.filter((item) => item.completedAt).length;

  async function toggleCaseACheck(item, completed) {
    if (!item) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await api.patch(`/api/greentagging/${id}/checklist/${item.id}`, { completed });
      setAssignment(response.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update checklist item"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={assignment.title}
        description={`Greentagging · ${assignment.asset?.name || "Asset"}${
          assignment.asset?.site?.name ? ` · ${assignment.asset.site.name}` : ""
        }`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge value={assignment.status} label={greenTagStatusLabel(assignment.status)} />
            <a
              href="#overall-checklist"
              className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white"
            >
              Overall checklist
            </a>
            <Link
              to="/greentagging"
              className="rounded border border-stone-200 px-4 py-2 text-sm font-medium"
            >
              Back to board
            </Link>
          </div>
        }
      />

      <ErrorBanner message={error} />

      <section className="mb-6 rounded border border-stone-200 bg-white p-5 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {PIPELINE.map((step, index) => {
              const active = index === stepIndex;
              const done = index < stepIndex;
              return (
                <div key={step.status} className="flex items-center gap-2">
                  <span
                    className={[
                      "rounded-full px-3 py-1 text-xs font-semibold",
                      active
                        ? "bg-[#0176d3] text-white"
                        : done
                          ? "bg-[#0176d3]/20 text-[#0b5cab]"
                          : "bg-stone-100 text-stone-500",
                    ].join(" ")}
                  >
                    {step.label}
                  </span>
                  {index < PIPELINE.length - 1 ? <span className="text-slate-600">→</span> : null}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <a href="#overall-checklist" className="font-semibold text-[#032d60] hover:underline">
              Checklist {checklistDone}/{overallItems.length || 0}
            </a>
            <span className="text-stone-400">·</span>
            <span className="text-stone-500">
              {casesDone}/{assignment.cases.length} process cases
              {assignment.status === "ON_HOLD" ? " · On hold" : ""}
            </span>
          </div>
        </div>

        {writable ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {assignment.status === "OPEN" || assignment.status === "ON_HOLD" ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickStatus("IN_PROGRESS")}
                className="rounded bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900 disabled:opacity-60"
              >
                Start greentagging
              </button>
            ) : null}
            {assignment.status === "IN_PROGRESS" ? (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickStatus("COMPLETED")}
                  className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  Mark complete
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickStatus("ON_HOLD")}
                  className="rounded border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 disabled:opacity-60"
                >
                  Put on hold
                </button>
              </>
            ) : null}
            {assignment.status === "COMPLETED" ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickStatus("OPEN")}
                className="rounded border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 disabled:opacity-60"
              >
                Reopen to awaiting
              </button>
            ) : null}
            <a
              href="#overall-checklist"
              className="rounded border border-[#c9c9c9] px-4 py-2 text-sm font-semibold text-[#032d60]"
            >
              Jump to checklist
            </a>
          </div>
        ) : (
          <div className="mt-4">
            <a
              href="#overall-checklist"
              className="rounded border border-[#c9c9c9] px-4 py-2 text-sm font-semibold text-[#032d60]"
            >
              Jump to checklist
            </a>
          </div>
        )}
      </section>

      <section
        id="overall-checklist"
        className="mb-6 scroll-mt-6 rounded border border-[#d8e6fe] bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]"
      >
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0176d3]">
              Start here
            </p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">Overall checklist</h3>
            <p className="mt-2 max-w-2xl text-sm text-stone-600">
              Check off each step. Case A keeps the reference photo with that step.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {overallItems.length ? (
              <p className="rounded-full bg-[#0176d3]/20 px-3 py-1 text-sm font-semibold text-[#0b5cab]">
                {checklistDone}/{overallItems.length} done
              </p>
            ) : null}
            {assignment.workOrder?.status === "COMPLETED" ? (
              <p className="text-sm font-medium text-stone-800">
                Work order {assignment.workOrder.code} completed {formatDate(assignment.workOrder.completedAt)}
                {assignment.workOrder.completedBy
                  ? ` by ${assignment.workOrder.completedBy.name || assignment.workOrder.completedBy.email}`
                  : ""}
              </p>
            ) : assignment.workOrder && writable ? (
              <button
                type="button"
                disabled={submitting || checklistItems.some((item) => /^Step \d+ · /.test(item.label) && !item.completedAt)}
                onClick={async () => {
                  setSubmitting(true);
                  setError("");
                  try {
                    await api.post(`/api/workorders/${assignment.workOrder.id}/complete`);
                    await load();
                  } catch (err) {
                    setError(getErrorMessage(err, "Unable to complete work order"));
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {checklistItems.some((item) => /^Step \d+ · /.test(item.label) && !item.completedAt)
                  ? "Finish the Case A checks to complete"
                  : `Complete ${assignment.workOrder.code}`}
              </button>
            ) : null}
          </div>
        </div>

        {assignment.cases.some((item) => isCaseA(item.title)) ? (
          <div className="mb-6">
            <CaseAGuide
              items={checklistItems}
              disabled={!writable || submitting}
              onToggle={toggleCaseACheck}
            />
          </div>
        ) : null}

        {writable ? (
          <form
            className="mb-4 space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              setSubmitting(true);
              setError("");
              try {
                const response = await api.patch(`/api/greentagging/${id}`, {
                  instructions: assignmentForm.instructions.trim() || null,
                });
                setAssignment(response.data);
              } catch (err) {
                setError(getErrorMessage(err, "Unable to save notes"));
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <FormField
              label="Notes (optional)"
              name="instructions"
              as="textarea"
              value={assignmentForm.instructions}
              onChange={(e) => setAssignmentForm((c) => ({ ...c, instructions: e.target.value }))}
              placeholder="Extra guidance that doesn’t fit a checkbox…"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 disabled:opacity-60"
            >
              Save notes
            </button>
          </form>
        ) : assignment.instructions ? (
          <pre className="mb-4 whitespace-pre-wrap rounded border border-stone-200 bg-white/70 p-4 text-sm leading-relaxed text-stone-900">
            {assignment.instructions}
          </pre>
        ) : null}

        {overallItems.length === 0 ? (
          <div className="rounded border border-dashed border-[#d8e6fe] bg-stone-50 px-4 py-8 text-center">
            <p className="text-sm text-stone-600">No checklist items yet.</p>
            {writable ? (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setError("");
                  try {
                    const response = await api.post(`/api/greentagging/${id}/checklist/seed`);
                    setAssignment(response.data);
                  } catch (err) {
                    setError(getErrorMessage(err, "Unable to add starter checklist"));
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="mt-3 rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Add starter checklist
              </button>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-3">
            {overallItems.map((item) => {
              const done = Boolean(item.completedAt);
              const photos = item.photos || [];
              return (
                <li
                  key={item.id}
                  className={[
                    "rounded border px-3 py-3",
                    done ? "border-[#d8e6fe] bg-[#eef4ff]" : "border-stone-200 bg-stone-100",
                  ].join(" ")}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 rounded border-stone-300"
                      checked={done}
                      disabled={!writable || submitting}
                      onChange={async (event) => {
                        setSubmitting(true);
                        setError("");
                        try {
                          const response = await api.patch(
                            `/api/greentagging/${id}/checklist/${item.id}`,
                            { completed: event.target.checked },
                          );
                          setAssignment(response.data);
                        } catch (err) {
                          setError(getErrorMessage(err, "Unable to update checklist item"));
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                      aria-label={item.label}
                    />
                    <div className="min-w-0 flex-1">
                      <p className={done ? "text-sm text-stone-500 line-through" : "text-sm font-medium text-stone-900"}>
                        {item.label}
                      </p>
                      {done && item.completedBy ? (
                        <p className="mt-1 text-xs text-stone-400">
                          Checked by {item.completedBy.name || item.completedBy.email}
                        </p>
                      ) : null}

                      <div className="mt-3 rounded border border-dashed border-stone-200 bg-stone-50 p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                            Photos {photos.length ? `(${photos.length})` : ""}
                          </p>
                          {writable ? (
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded bg-[#0176d3] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#014486]">
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.gif,.heic"
                                className="hidden"
                                disabled={submitting}
                                onChange={async (event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = "";
                                  if (!file) return;
                                  setSubmitting(true);
                                  setError("");
                                  try {
                                    const body = new FormData();
                                    body.append("photo", file);
                                    const response = await api.post(
                                      `/api/greentagging/${id}/checklist/${item.id}/photos`,
                                      body,
                                    );
                                    setAssignment(response.data);
                                  } catch (err) {
                                    setError(getErrorMessage(err, "Unable to upload photo"));
                                  } finally {
                                    setSubmitting(false);
                                  }
                                }}
                              />
                              + Add photo
                            </label>
                          ) : null}
                        </div>

                        {photos.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {photos.map((photo) => (
                              <div key={photo.id} className="relative">
                                <a href={photo.url} target="_blank" rel="noopener noreferrer" title="Open full size">
                                  <img
                                    src={photo.url}
                                    alt={photo.originalName || "Checklist photo"}
                                    className="h-24 w-24 rounded border border-stone-200 object-cover"
                                  />
                                </a>
                                {writable ? (
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={async () => {
                                      if (!window.confirm("Remove this photo?")) return;
                                      setSubmitting(true);
                                      setError("");
                                      try {
                                        const response = await api.delete(
                                          `/api/greentagging/${id}/checklist/${item.id}/photos/${photo.id}`,
                                        );
                                        setAssignment(response.data);
                                      } catch (err) {
                                        setError(getErrorMessage(err, "Unable to remove photo"));
                                      } finally {
                                        setSubmitting(false);
                                      }
                                    }}
                                    className="absolute -right-1 -top-1 rounded-full bg-white px-1.5 text-xs text-rose-700 ring-1 ring-rose-200"
                                    aria-label="Remove photo"
                                  >
                                    ×
                                  </button>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-stone-400">
                            {writable
                              ? "No photos yet — tap + Add photo to attach evidence for this step."
                              : "No photos attached to this step."}
                          </p>
                        )}
                      </div>
                    </div>
                    {writable ? (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={async () => {
                          if (!window.confirm("Remove this checklist item?")) return;
                          setSubmitting(true);
                          setError("");
                          try {
                            const response = await api.delete(
                              `/api/greentagging/${id}/checklist/${item.id}`,
                            );
                            setAssignment(response.data);
                          } catch (err) {
                            setError(getErrorMessage(err, "Unable to remove checklist item"));
                          } finally {
                            setSubmitting(false);
                          }
                        }}
                        className="text-xs text-rose-700 hover:underline disabled:opacity-60"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {writable ? (
          <form
            className="mt-4 flex flex-wrap items-end gap-3 border-t border-stone-200 pt-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const label = newChecklistLabel.trim();
              if (!label) return;
              setSubmitting(true);
              setError("");
              try {
                const response = await api.post(`/api/greentagging/${id}/checklist`, { label });
                setAssignment(response.data);
                setNewChecklistLabel("");
              } catch (err) {
                setError(getErrorMessage(err, "Unable to add checklist item"));
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <div className="min-w-[16rem] flex-1">
              <FormField
                label="Add checklist item"
                name="newChecklistLabel"
                value={newChecklistLabel}
                onChange={(e) => setNewChecklistLabel(e.target.value)}
                placeholder="e.g. Verify lockout completed"
                required
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rounded border border-[#d8e6fe] px-4 py-2 text-sm font-semibold text-[#032d60] disabled:opacity-60"
            >
              Add item
            </button>
          </form>
        ) : null}
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
          <h3 className="text-lg font-semibold">Asset</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Name</dt>
              <dd className="font-medium">
                {assignment.asset ? (
                  <Link className="text-[#032d60] hover:underline" to={`/assets/${assignment.asset.id}`}>
                    {assignment.asset.name}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Site</dt>
              <dd className="font-medium">{assignment.asset?.site?.name || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Serial</dt>
              <dd className="font-medium">{assignment.asset?.serialNumber || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Assignee</dt>
              <dd className="font-medium">
                {assignment.assignee?.name || assignment.assignee?.email || "Unassigned"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Completed</dt>
              <dd className="font-medium">{formatDate(assignment.completedAt)}</dd>
            </div>
          </dl>
          {assignment.summary ? <p className="mt-4 text-sm text-stone-600">{assignment.summary}</p> : null}
        </section>

        {writable ? (
          <form
            className="space-y-4 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]"
            onSubmit={handleSaveAssignment}
          >
            <h3 className="text-lg font-semibold">Assignment details</h3>
            <FormField
              label="Title"
              name="title"
              value={assignmentForm.title}
              onChange={(e) => setAssignmentForm((c) => ({ ...c, title: e.target.value }))}
              required
            />
            <FormField
              label="Asset"
              name="assetId"
              as="select"
              value={assignmentForm.assetId}
              onChange={(e) => setAssignmentForm((c) => ({ ...c, assetId: e.target.value }))}
              options={assets.map((asset) => ({
                value: asset.id,
                label: `${asset.name}${asset.site?.name ? ` · ${asset.site.name}` : ""}`,
              }))}
            />
            <FormField
              label="Status"
              name="status"
              as="select"
              value={assignmentForm.status}
              onChange={(e) => setAssignmentForm((c) => ({ ...c, status: e.target.value }))}
              options={statusOptions}
            />
            <FormField
              label="Assignee"
              name="assigneeId"
              as="select"
              value={assignmentForm.assigneeId}
              onChange={(e) => setAssignmentForm((c) => ({ ...c, assigneeId: e.target.value }))}
              options={[
                { value: "", label: "Unassigned" },
                ...assignees.map((person) => ({
                  value: person.id,
                  label: `${person.name || person.email} (${getRoleLabel(person.role)})`,
                })),
              ]}
            />
            <FormField
              label="Notes from field"
              name="summary"
              as="textarea"
              value={assignmentForm.summary}
              onChange={(e) => setAssignmentForm((c) => ({ ...c, summary: e.target.value }))}
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Save assignment
              </button>
              {can("greentagging:delete") ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDeleteAssignment}
                  className="rounded border border-rose-300/40 px-4 py-2 text-sm font-semibold text-rose-700"
                >
                  Delete assignment
                </button>
              ) : null}
            </div>
          </form>
        ) : (
          <section className="rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
            <p className="text-sm text-stone-500">You can view the checklist and process cases for this assignment.</p>
          </section>
        )}
      </div>

      <section className="rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <div className="mb-4">
          <h3 className="text-lg font-semibold">Process cases</h3>
          <p className="mt-1 text-sm text-stone-500">
            Pick Case A, B, C, D, or W from the dropdown to view and edit that case’s directions.
          </p>
        </div>

        {assignment.cases.length === 0 ? (
          <div className="rounded border border-dashed border-stone-200 px-4 py-8 text-center">
            <p className="text-sm text-stone-500">No process cases yet.</p>
            {writable ? (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setError("");
                  try {
                    const response = await api.post(`/api/greentagging/${id}/cases/ensure-standard`);
                    setAssignment(response.data);
                    const first = response.data.cases?.[0];
                    if (first) {
                      setActiveCaseId(first.id);
                      setCaseForm({
                        title: first.title,
                        directions: first.directions || "",
                        status: first.status,
                      });
                    }
                  } catch (err) {
                    setError(getErrorMessage(err, "Unable to add Case A–W"));
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="mt-3 rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Add Case A–W
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="mb-5 max-w-md">
              <FormField
                label="Select case"
                name="activeCaseSelect"
                as="select"
                value={activeCaseId || ""}
                onChange={(event) => selectCase(event.target.value)}
                options={caseSelectOptions(assignment.cases)}
              />
            </div>

            {activeCase ? (
              <div
                className={`mt-2 grid gap-6 ${isCaseA(activeCase.title) ? "" : "lg:grid-cols-2"}`}
                role="tabpanel"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h4 className="text-xl font-semibold text-stone-900">{activeCase.title}</h4>
                    <StatusBadge value={activeCase.status} />
                  </div>
                  {isCaseA(activeCase.title) ? (
                    <p className="text-sm text-stone-600">
                      The Case A photo and checks for each step are in the checklist above
                      {assignment.workOrder ? (
                        <>
                          {" "}
                          and on work order{" "}
                          <Link className="font-semibold text-[#032d60] hover:underline" to={`/workorders/${assignment.workOrder.id}`}>
                            {assignment.workOrder.code}
                          </Link>
                        </>
                      ) : null}
                      .
                    </p>
                  ) : activeCase.directions ? (
                    <pre className="whitespace-pre-wrap rounded border border-stone-200 bg-white/70 p-4 text-sm leading-relaxed text-stone-900">
                      {activeCase.directions}
                    </pre>
                  ) : (
                    <p className="rounded border border-dashed border-stone-200 p-4 text-sm text-stone-500">
                      No directions yet for this case.
                    </p>
                  )}
                  {activeCase.completedAt ? (
                    <p className="mt-3 text-xs text-stone-400">Completed {formatDate(activeCase.completedAt)}</p>
                  ) : null}
                </div>

                {writable ? (
                  <form className="space-y-4" onSubmit={handleSaveCase}>
                    <h4 className="font-semibold text-stone-900">Edit {activeCase.title}</h4>
                    <FormField
                      label="Case"
                      name="caseTitle"
                      as="select"
                      value={caseForm.title}
                      onChange={(e) => setCaseForm((c) => ({ ...c, title: e.target.value }))}
                      options={[
                        ...GREEN_TAG_CASE_OPTIONS,
                        ...(GREEN_TAG_CASE_OPTIONS.some((option) => option.value === caseForm.title)
                          ? []
                          : caseForm.title
                            ? [{ value: caseForm.title, label: caseForm.title }]
                            : []),
                      ]}
                    />
                    <FormField
                      label="Status"
                      name="caseStatus"
                      as="select"
                      value={caseForm.status}
                      onChange={(e) => setCaseForm((c) => ({ ...c, status: e.target.value }))}
                      options={statusOptions}
                    />
                    <FormField
                      label="Directions / how to complete"
                      name="caseDirections"
                      as="textarea"
                      value={caseForm.directions}
                      onChange={(e) => setCaseForm((c) => ({ ...c, directions: e.target.value }))}
                    />
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        Save case
                      </button>
                      {can("greentagging:delete") ? (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleDeleteCase}
                          className="rounded border border-rose-300/40 px-4 py-2 text-sm font-semibold text-rose-700"
                        >
                          Delete case
                        </button>
                      ) : null}
                    </div>
                  </form>
                ) : null}
              </div>
            ) : null}
          </>
        )}

        {writable ? (
          <form
            className="mt-8 space-y-4 border-t border-stone-200 pt-6"
            onSubmit={handleAddCase}
          >
            <h4 className="font-semibold text-stone-900">Add another case</h4>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                label="Case"
                name="newCaseTitle"
                as="select"
                value={newCaseForm.title}
                onChange={(e) => setNewCaseForm((c) => ({ ...c, title: e.target.value }))}
                options={GREEN_TAG_CASE_OPTIONS}
              />
              <FormField
                label="Directions"
                name="newCaseDirections"
                as="textarea"
                value={newCaseForm.directions}
                onChange={(e) => setNewCaseForm((c) => ({ ...c, directions: e.target.value }))}
                placeholder="Optional how-to for this case"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rounded border border-[#d8e6fe] px-4 py-2 text-sm font-semibold text-[#032d60] disabled:opacity-60"
            >
              Add case
            </button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
