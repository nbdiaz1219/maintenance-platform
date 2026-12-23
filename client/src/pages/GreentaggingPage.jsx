import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import GreentagCasesPanel from "../components/GreentagCasesPanel.jsx";
import StandaloneChecklistsSection from "../components/StandaloneChecklistsSection.jsx";
import { getRoleLabel } from "../lib/permissions.js";
import { statusLabel } from "../utils/labels.js";

function greenTagStatusLabel(status) {
  if (status === "OPEN") return "Awaiting";
  if (status === "IN_PROGRESS") return "In progress";
  if (status === "ON_HOLD") return "On hold";
  if (status === "COMPLETED") return "Finished";
  if (status === "CANCELLED") return "Cancelled";
  return statusLabel(status);
}

function jobOptionLabel(item) {
  const unit = item.asset?.name || "No unit assigned";
  const site = item.asset?.site?.name;
  const status = greenTagStatusLabel(item.status);
  const title = item.title && item.title !== unit ? item.title : "";
  const place = site ? `${unit} at ${site}` : unit;
  return [title, place, status].filter(Boolean).join(" · ");
}

const emptyForm = {
  title: "",
  summary: "",
  instructions: "",
  assetId: "",
  assigneeId: "",
};

const BOARD_COLUMNS = [
  {
    id: "awaiting",
    title: "Awaiting from field",
    description: "Arrived and ready to greentag",
    statuses: ["OPEN", "ON_HOLD"],
    accent: "border-sky-200 bg-sky-50",
    header: "text-sky-800",
  },
  {
    id: "in_progress",
    title: "In progress",
    description: "Currently being greentagged",
    statuses: ["IN_PROGRESS"],
    accent: "border-amber-200 bg-amber-50",
    header: "text-amber-800",
  },
  {
    id: "complete",
    title: "Complete",
    description: "Greentagging finished",
    statuses: ["COMPLETED"],
    accent: "border-[#d8e6fe] bg-[#eef4ff]",
    header: "text-[#032d60]",
  },
];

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

function AssignmentCard({ item, writable, busyId, onMove, onFinish, onReopen, selected, onSelect }) {
  const progress = caseProgress(item);
  const checklist = checklistProgress(item);
  const isBusy = busyId === item.id;

  return (
    <article
      className={[
        "rounded border p-4 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)] transition",
        selected
          ? "border-[#0176d3] bg-[#eef4ff] ring-2 ring-[#d8e6fe]"
          : "border-stone-200/80 bg-white/70 hover:border-stone-300",
      ].join(" ")}
    >
      <button type="button" className="w-full text-left" onClick={() => onSelect(item.id)}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-stone-900">{item.title}</p>
            <p className="mt-1 text-sm text-stone-500">
              {item.asset?.name || "Unknown asset"}
              {item.asset?.site?.name ? ` · ${item.asset.site.name}` : ""}
            </p>
          </div>
          <StatusBadge value={item.status} label={greenTagStatusLabel(item.status)} />
        </div>

        <p className="mt-3 text-xs text-stone-500">
          {progress.label}
          {checklist ? ` · ${checklist}` : ""}
          {item.assignee ? ` · ${item.assignee.name || item.assignee.email}` : " · Unassigned"}
        </p>

        {item.summary ? (
          <p className="mt-2 line-clamp-2 text-sm text-stone-600">{item.summary}</p>
        ) : null}

      </button>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to={`/greentagging/${item.id}`}
          className="rounded bg-[#0176d3] px-3 py-1.5 text-xs font-semibold text-white"
        >
          Open job
        </Link>
        {writable && item.status !== "IN_PROGRESS" && item.status !== "COMPLETED" ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onMove(item.id, "IN_PROGRESS")}
            className="rounded bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/40 disabled:opacity-60"
          >
            Start
          </button>
        ) : null}
        {writable && item.status === "IN_PROGRESS" ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onFinish(item.id)}
            className="rounded bg-[#0176d3]/20 px-3 py-1.5 text-xs font-semibold text-[#0b5cab] ring-1 ring-[#d8e6fe] disabled:opacity-60"
          >
            Done
          </button>
        ) : null}
        {writable && item.status === "COMPLETED" ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onReopen(item.id)}
            className="rounded border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 disabled:opacity-60"
          >
            Reopen
          </button>
        ) : null}
        {writable && item.status === "ON_HOLD" ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onMove(item.id, "OPEN")}
            className="rounded border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 disabled:opacity-60"
          >
            Resume queue
          </button>
        ) : null}
      </div>
    </article>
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
  const [busyId, setBusyId] = useState("");
  const [assetFilter, setAssetFilter] = useState(searchParams.get("assetId") || "");
  const [showCancelled, setShowCancelled] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [returnAssetId, setReturnAssetId] = useState("");
  const [returnNotice, setReturnNotice] = useState("");
  const [boardFilter, setBoardFilter] = useState("all");
  const [mode, setMode] = useState("jobs"); // jobs | standalone

  const writable = can("greentagging:write");
  const canDelete = can("greentagging:delete");

  async function load(preferId) {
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
        const preferred = preferId || current;
        if (preferred && list.some((item) => item.id === preferred)) return preferred;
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

  const counts = useMemo(() => {
    const next = { awaiting: 0, in_progress: 0, complete: 0, cancelled: 0 };
    for (const item of assignments) {
      if (item.status === "OPEN" || item.status === "ON_HOLD") next.awaiting += 1;
      else if (item.status === "IN_PROGRESS") next.in_progress += 1;
      else if (item.status === "COMPLETED") next.complete += 1;
      else if (item.status === "CANCELLED") next.cancelled += 1;
    }
    return next;
  }, [assignments]);

  const columns = useMemo(() => {
    const statusSets = {
      all: null,
      active: new Set(["OPEN", "ON_HOLD", "IN_PROGRESS"]),
      complete: new Set(["COMPLETED"]),
    };
    const allowed = statusSets[boardFilter];

    return BOARD_COLUMNS.map((column) => ({
      ...column,
      items: assignments
        .filter((item) => column.statuses.includes(item.status))
        .filter((item) => !allowed || allowed.has(item.status))
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)),
    })).filter((column) => {
      if (boardFilter === "active") return column.id !== "complete";
      if (boardFilter === "complete") return column.id === "complete";
      return true;
    });
  }, [assignments, boardFilter]);

  const sortedAssignments = useMemo(
    () =>
      [...assignments].sort((a, b) => {
        const order = { IN_PROGRESS: 0, OPEN: 1, ON_HOLD: 2, COMPLETED: 3, CANCELLED: 4 };
        const byStatus = (order[a.status] ?? 9) - (order[b.status] ?? 9);
        if (byStatus !== 0) return byStatus;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      }),
    [assignments],
  );

  const cancelledItems = useMemo(
    () => assignments.filter((item) => item.status === "CANCELLED"),
    [assignments],
  );

  const selectedAssignment = useMemo(
    () => assignments.find((item) => item.id === selectedId) || null,
    [assignments, selectedId],
  );

  useEffect(() => {
    setReturnAssetId(selectedAssignment?.assetId || "");
  }, [selectedAssignment?.id, selectedAssignment?.assetId]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleReturnedEquipment() {
    if (!returnAssetId) {
      setError("Choose the unit that came back.");
      return;
    }
    const selected = assignments.find((item) => item.id === selectedId);
    const startNew = !selected || selected.status === "COMPLETED" || selected.status === "CANCELLED";
    setSubmitting(true);
    setError("");
    setReturnNotice("");
    try {
      let job;
      if (startNew) {
        const unit = assets.find((asset) => asset.id === returnAssetId);
        const response = await api.post("/api/greentagging", {
          title: `Returned ${unit?.name || "equipment"}`,
          assetId: returnAssetId,
          status: "OPEN",
        });
        job = response.data;
        await load(job.id);
      } else {
        const response = await api.post(`/api/greentagging/${selected.id}/return`, {
          assetId: returnAssetId,
        });
        job = response.data;
        setAssignments((current) => current.map((item) => (item.id === job.id ? { ...item, ...job } : item)));
        setSelectedId(job.id);
      }
      const unitName = job.asset?.name || "this unit";
      const code = job.workOrder?.code;
      setReturnNotice(
        code
          ? `Greentag work order ${code} is open for ${unitName}.`
          : `Returned ${unitName}.`,
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to mark this equipment returned"));
    } finally {
      setSubmitting(false);
    }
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

  async function handleMove(id, status) {
    setBusyId(id);
    setError("");
    try {
      const response = await api.patch(`/api/greentagging/${id}`, { status });
      setAssignments((current) =>
        current.map((item) => (item.id === id ? { ...item, ...response.data } : item)),
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update status"));
    } finally {
      setBusyId("");
    }
  }

  async function handleFinish(id) {
    setBusyId(id);
    setError("");
    try {
      const response = await api.post(`/api/greentagging/${id}/finish`);
      setAssignments((current) =>
        current.map((item) => (item.id === id ? { ...item, ...response.data } : item)),
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to finish greentagging"));
    } finally {
      setBusyId("");
    }
  }

  async function handleReopen(id) {
    setBusyId(id);
    setError("");
    try {
      const response = await api.post(`/api/greentagging/${id}/reopen`);
      setAssignments((current) =>
        current.map((item) => (item.id === id ? { ...item, ...response.data } : item)),
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reopen greentagging"));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div>
      <PageHeader
        title="Greentagging"
        description="Assign a unit to a job, then mark it returned to open the greentag work order."
        action={
          isAuthenticated && writable && mode === "jobs" ? (
            <button
              type="button"
              onClick={() => setShowCreate((open) => !open)}
              className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white"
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
            "rounded px-4 py-2 text-sm font-semibold transition",
            mode === "jobs"
              ? "bg-[#0176d3] text-white"
              : "border border-stone-200 bg-white/60 text-stone-600 hover:border-stone-300",
          ].join(" ")}
        >
          Jobs & assets
        </button>
        <button
          type="button"
          onClick={() => setMode("standalone")}
          className={[
            "rounded px-4 py-2 text-sm font-semibold transition",
            mode === "standalone"
              ? "bg-[#0176d3] text-white"
              : "border border-stone-200 bg-white/60 text-stone-600 hover:border-stone-300",
          ].join(" ")}
        >
          Green Tagging
        </button>
      </div>

      {mode === "standalone" ? (
        <StandaloneChecklistsSection writable={writable} canDelete={canDelete} />
      ) : (
        <>
      <div className="mb-6 rounded border-2 border-[#d8e6fe] bg-[#eef4ff] p-4 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <h3 className="text-lg font-semibold text-stone-900">Returned equipment</h3>
        <p className="mt-1 text-sm text-stone-600">
          Pick the job, assign the unit that came back, then start its greentag work order.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <FormField
            label="Job"
            name="selectedJob"
            as="select"
            value={selectedId}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setReturnNotice("");
            }}
            options={[
              { value: "", label: "New return" },
              ...sortedAssignments.map((item) => ({
                value: item.id,
                label: jobOptionLabel(item),
              })),
            ]}
          />
          <FormField
            label="Unit"
            name="returnAssetId"
            as="select"
            value={returnAssetId}
            onChange={(event) => {
              setReturnAssetId(event.target.value);
              setReturnNotice("");
            }}
            options={[
              { value: "", label: assets.length ? "Choose a unit" : "No units yet" },
              ...assets.map((asset) => ({
                value: asset.id,
                label: `${asset.name}${asset.site?.name ? ` · ${asset.site.name}` : ""}`,
              })),
            ]}
          />
        </div>
        {writable ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={submitting || !returnAssetId}
              onClick={handleReturnedEquipment}
              className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? "Starting..." : "Returned equipment"}
            </button>
            {returnNotice ? <p className="text-sm text-stone-700">{returnNotice}</p> : null}
            {!returnNotice && selectedAssignment?.workOrder?.code ? (
              <p className="text-sm text-stone-600">
                {selectedAssignment.workOrder.status === "COMPLETED"
                  ? `Work order ${selectedAssignment.workOrder.code} is finished. Returned equipment starts a new one.`
                  : `Work order ${selectedAssignment.workOrder.code} is open for ${selectedAssignment.asset?.name || "this unit"}.`}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { id: "awaiting", label: "Awaiting from field", value: counts.awaiting, tone: "text-sky-800" },
          { id: "in_progress", label: "In progress", value: counts.in_progress, tone: "text-amber-800" },
          { id: "complete", label: "Complete", value: counts.complete, tone: "text-[#032d60]" },
        ].map((card) => (
          <div key={card.id} className="rounded border border-stone-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-stone-500">{card.label}</p>
            <p className={`mt-2 text-3xl font-bold ${card.tone}`}>{loading ? "…" : card.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap items-end gap-4 rounded border border-stone-200 bg-white p-4 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <div className="min-w-[14rem] flex-1">
          <FormField
            label="Filter board by asset"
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
        <div className="min-w-[12rem]">
          <FormField
            label="Board view"
            name="boardFilter"
            as="select"
            value={boardFilter}
            onChange={(event) => setBoardFilter(event.target.value)}
            options={[
              { value: "all", label: "All statuses" },
              { value: "active", label: "Active only (awaiting + in progress)" },
              { value: "complete", label: "Complete only" },
            ]}
          />
        </div>
        {counts.cancelled > 0 ? (
          <label className="mb-1 flex items-center gap-2 text-sm text-stone-600">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(event) => setShowCancelled(event.target.checked)}
              className="rounded border-stone-300"
            />
            Show cancelled ({counts.cancelled})
          </label>
        ) : null}
      </div>

      {isAuthenticated && writable && showCreate ? (
        <form
          className="mb-6 space-y-4 rounded border border-sky-500/30 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]"
          onSubmit={handleCreate}
        >
          <div>
            <h3 className="text-lg font-semibold">Log arrival from field</h3>
            <p className="mt-1 text-sm text-stone-500">
              Creates an assignment in <span className="text-sky-800">Awaiting from field</span> with
              Case A, B, C, D, and W ready to follow.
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
            New arrivals get a starter checklist plus Case A–W automatically.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            Add to awaiting queue
          </button>
        </form>
      ) : null}

      {loading ? <LoadingState label="Loading greentagging board..." /> : null}

      {!loading ? (
        <div className="grid gap-4 xl:grid-cols-3">
          {columns.map((column) => (
            <section
              key={column.id}
              className={`rounded border p-4 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)] ${column.accent}`}
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className={`text-base font-semibold ${column.header}`}>{column.title}</h3>
                  <p className="mt-1 text-xs text-stone-500">{column.description}</p>
                </div>
                <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
                  {column.items.length}
                </span>
              </div>

              {column.items.length === 0 ? (
                <p className="rounded border border-dashed border-stone-200/80 px-3 py-8 text-center text-sm text-stone-500">
                  Nothing here right now.
                </p>
              ) : (
                <div className="space-y-3">
                  {column.items.map((item) => (
                    <AssignmentCard
                      key={item.id}
                      item={item}
                      writable={writable}
                      busyId={busyId}
                      onMove={handleMove}
                      onFinish={handleFinish}
                      onReopen={handleReopen}
                      selected={item.id === selectedId}
                      onSelect={setSelectedId}
                    />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : null}

      {!loading && showCancelled && cancelledItems.length > 0 ? (
        <section className="mt-6 rounded border border-stone-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">Cancelled</h3>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {cancelledItems.map((item) => (
              <AssignmentCard
                key={item.id}
                item={item}
                writable={writable}
                busyId={busyId}
                onMove={handleMove}
                onFinish={handleFinish}
                onReopen={handleReopen}
                selected={item.id === selectedId}
                onSelect={setSelectedId}
              />
            ))}
          </div>
        </section>
      ) : null}

      {!loading ? (
        <div className="mt-6 space-y-0">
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
      ) : null}
        </>
      )}
    </div>
  );
}
