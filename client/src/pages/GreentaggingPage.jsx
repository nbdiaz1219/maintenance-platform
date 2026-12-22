import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import GreentagChecklistPanel from "../components/GreentagChecklistPanel.jsx";
import GreentagCasesPanel from "../components/GreentagCasesPanel.jsx";
import StandaloneChecklistsSection from "../components/StandaloneChecklistsSection.jsx";
import { getRoleLabel } from "../lib/permissions.js";
import { statusLabel } from "../utils/labels.js";

function greenTagStatusLabel(status) {
  if (status === "OPEN") return "awaiting";
  if (status === "COMPLETED") return "complete";
  return statusLabel(status);
}

const emptyForm = {
  title: "",
  summary: "",
  instructions: "",
  assetId: "",
  assigneeId: "",
};

function caseProgress(assignment) {
  const cases = assignment.cases || [];
  if (!cases.length) return { done: 0, total: 0, label: "No cases yet" };
  const done = cases.filter((item) => item.status === "COMPLETED").length;
  return {
    done,
    total: cases.length,
    label: `${done}/${cases.length} cases done`,
  };
}

function checklistProgress(assignment) {
  const items = assignment.checklistItems || [];
  if (!items.length) return null;
  const done = items.filter((item) => item.completedAt).length;
  return `${done}/${items.length} checklist`;
}

function AssignmentCard({ item, selected, onSelect }) {
  const progress = caseProgress(item);
  const checklist = checklistProgress(item);

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      className={[
        "w-full rounded-md px-2 py-2 text-left",
        selected ? "bg-white text-emerald-950 shadow-sm" : "text-emerald-950 hover:bg-emerald-100/80",
      ].join(" ")}
    >
      <p className="truncate text-sm font-medium">{item.title}</p>
      <p className="mt-0.5 truncate text-xs text-emerald-900/70">
        {item.asset?.name || "Unknown asset"}
        {" · "}
        {greenTagStatusLabel(item.status)}
        {progress.total ? ` · ${progress.done}/${progress.total}` : ""}
        {checklist ? ` · ${checklist}` : ""}
      </p>
    </button>
  );
}

export default function GreentaggingPage() {
  const { isAuthenticated, can } = useAuth();
  const [searchParams] = useSearchParams();
  const [assignments, setAssignments] = useState([]);
  const [assets, setAssets] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ ...emptyForm, assetId: searchParams.get("assetId") || "" });
  const [submitting, setSubmitting] = useState(false);
  const [assetFilter, setAssetFilter] = useState(searchParams.get("assetId") || "");
  const [showCancelled, setShowCancelled] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [mode, setMode] = useState("jobs"); // jobs | standalone

  const writable = can("greentagging:write");
  const canDelete = can("greentagging:delete");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const query = assetFilter ? `?assetId=${encodeURIComponent(assetFilter)}` : "";
      const requests = [api.get(`/api/greentagging${query}`), api.get("/api/assets")];
      if (writable) {
        requests.push(api.get("/api/users/assignees"));
      }
      const [assignmentRes, assetsRes, assigneesRes] = await Promise.all(requests);
      const list = assignmentRes.data;
      setAssignments(list);
      setAssets(assetsRes.data);
      if (assigneesRes) setAssignees(assigneesRes.data);

      setSelectedId((current) => {
        if (current && list.some((item) => item.id === current)) return current;
        return list[0]?.id || "";
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load greentagging"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [assetFilter, writable]);

  const cancelledCount = useMemo(
    () => assignments.filter((item) => item.status === "CANCELLED").length,
    [assignments],
  );

  const visibleArrivals = useMemo(
    () =>
      [...assignments]
        .filter((item) => showCancelled || item.status !== "CANCELLED")
        .sort((a, b) => {
          const order = { IN_PROGRESS: 0, OPEN: 1, ON_HOLD: 2, COMPLETED: 3, CANCELLED: 4 };
          const byStatus = (order[a.status] ?? 9) - (order[b.status] ?? 9);
          if (byStatus !== 0) return byStatus;
          return new Date(b.updatedAt) - new Date(a.updatedAt);
        }),
    [assignments, showCancelled],
  );

  const selectedAssignment = useMemo(
    () => assignments.find((item) => item.id === selectedId) || null,
    [assignments, selectedId],
  );

  useEffect(() => {
    if (!selectedAssignment || !writable) return;
    if (selectedAssignment.checklistItems?.length) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await api.post(`/api/greentagging/${selectedAssignment.id}/checklist/seed`);
        if (cancelled) return;
        setAssignments((current) =>
          current.map((item) => (item.id === selectedAssignment.id ? response.data : item)),
        );
      } catch {
        // User can still click Add starter checklist.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedAssignment?.id, selectedAssignment?.checklistItems?.length, writable]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleCreate(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await api.post("/api/greentagging", {
        title: form.title.trim(),
        summary: form.summary.trim() || null,
        instructions: form.instructions.trim() || null,
        assetId: form.assetId,
        assigneeId: form.assigneeId || null,
        status: "OPEN",
      });
      setForm({ ...emptyForm, assetId: assetFilter || "" });
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to log field arrival"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Greentagging"
        description="Field arrivals, process cases, and the photo checklist. The linked work order is only the trace back to the job."
        action={
          isAuthenticated && writable && mode === "jobs" ? (
            <button
              type="button"
              onClick={() => setShowCreate((open) => !open)}
              className="btn-primary"
            >
              {showCreate ? "Close form" : "Log arrival from field"}
            </button>
          ) : null
        }
      />

      <ErrorBanner message={error} />

      <div className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("jobs")}
          className={[
            "rounded-md px-3 py-1.5 text-sm font-medium",
            mode === "jobs"
              ? "bg-stone-900 text-white"
              : "btn-secondary",
          ].join(" ")}
        >
          Arrivals
        </button>
        <button
          type="button"
          onClick={() => setMode("standalone")}
          className={[
            "rounded-md px-3 py-1.5 text-sm font-medium",
            mode === "standalone"
              ? "bg-stone-900 text-white"
              : "btn-secondary",
          ].join(" ")}
        >
          Procedures
        </button>
      </div>

      {mode === "standalone" ? (
        <StandaloneChecklistsSection writable={writable} canDelete={canDelete} />
      ) : (
        <>
      <div className="mb-4 max-w-sm">
        <FormField
          label="Asset"
          name="assetFilter"
          as="select"
          value={assetFilter}
          onChange={(event) => setAssetFilter(event.target.value)}
          options={[
            { value: "", label: "All assets" },
            ...assets.map((asset) => ({
              value: asset.id,
              label: `${asset.name}${asset.site?.name ? ` · ${asset.site.name}` : ""}`,
            })),
          ]}
        />
      </div>

      {isAuthenticated && writable && showCreate ? (
        <form
          className="mb-6 space-y-4 flow-card p-6"
          onSubmit={handleCreate}
        >
          <div>
            <h3 className="text-lg font-semibold">Log arrival from field</h3>
            <p className="mt-1 text-sm text-stone-500">
              Adds the arrival here, with Case A–W and a checklist. A work order is saved only as the trace record.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              label="What arrived?"
              name="title"
              value={form.title}
              onChange={updateField}
              required
              placeholder="e.g. Pump skid returned from vessel"
            />
            <FormField
              label="Asset"
              name="assetId"
              as="select"
              value={form.assetId}
              onChange={updateField}
              required
              options={[
                { value: "", label: "Select asset" },
                ...assets.map((asset) => ({
                  value: asset.id,
                  label: `${asset.name}${asset.site?.name ? ` · ${asset.site.name}` : ""}`,
                })),
              ]}
            />
            <FormField
              label="Assign to"
              name="assigneeId"
              as="select"
              value={form.assigneeId}
              onChange={updateField}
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
              value={form.summary}
              onChange={updateField}
              placeholder="Optional context for the greentagging team"
            />
            <FormField
              label="Extra notes (optional)"
              name="instructions"
              as="textarea"
              value={form.instructions}
              onChange={updateField}
              placeholder="Optional notes in addition to the checklist"
            />
          </div>
          <p className="text-xs text-stone-500">
            It will not show up in the work order list.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary"
          >
            Add to awaiting queue
          </button>
        </form>
      ) : null}

      {loading ? <LoadingState label="Loading arrivals..." /> : null}

      {!loading ? (
        <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <aside className="rounded-md border border-emerald-900/15 bg-emerald-50/60 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-emerald-950">Arrivals</h3>
              <span className="text-xs text-emerald-800">{visibleArrivals.length}</span>
            </div>
            {visibleArrivals.length === 0 ? (
              <p className="px-1 py-6 text-center text-sm text-emerald-900/70">No arrivals yet.</p>
            ) : (
              <div className="space-y-1">
                {visibleArrivals.map((item) => (
                  <AssignmentCard
                    key={item.id}
                    item={item}
                    selected={item.id === selectedId}
                    onSelect={setSelectedId}
                  />
                ))}
              </div>
            )}
            {cancelledCount > 0 ? (
              <label className="mt-3 flex items-center gap-2 px-1 text-xs text-emerald-900">
                <input
                  type="checkbox"
                  checked={showCancelled}
                  onChange={(event) => setShowCancelled(event.target.checked)}
                  className="rounded border-emerald-300"
                />
                Cancelled ({cancelledCount})
              </label>
            ) : null}
          </aside>

          <div className="min-w-0">
            {selectedAssignment ? (
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-emerald-900/15 pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-emerald-800">Tag sheet</p>
                  <h3 className="mt-1 text-lg font-semibold">{selectedAssignment.title}</h3>
                  <p className="mt-1 text-sm text-stone-600">
                    {selectedAssignment.asset?.name || "Unknown asset"}
                    {selectedAssignment.asset?.site?.name ? ` · ${selectedAssignment.asset.site.name}` : ""}
                    {selectedAssignment.assignee
                      ? ` · ${selectedAssignment.assignee.name || selectedAssignment.assignee.email}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    value={selectedAssignment.status}
                    label={greenTagStatusLabel(selectedAssignment.status)}
                  />
                  {selectedAssignment.workOrder ? (
                    <Link to={`/workorders/${selectedAssignment.workOrder.id}`} className="text-sm text-stone-500 hover:text-stone-900">
                      Trace {selectedAssignment.workOrder.code}
                    </Link>
                  ) : null}
                  <Link to={`/greentagging/${selectedAssignment.id}`} className="btn-secondary text-xs">
                    Full sheet
                  </Link>
                </div>
              </div>
            ) : null}
            <GreentagChecklistPanel
              assignment={selectedAssignment}
              writable={writable}
              onError={setError}
              onAssignmentChange={(next) => {
                setAssignments((current) =>
                  current.map((item) => (item.id === next.id ? next : item)),
                );
              }}
            />
            <GreentagCasesPanel
              assignment={selectedAssignment}
              writable={writable}
              onError={setError}
              onAssignmentChange={(next) => {
                setAssignments((current) =>
                  current.map((item) => (item.id === next.id ? next : item)),
                );
              }}
            />
          </div>
        </div>
      ) : null}
        </>
      )}
    </div>
  );
}
