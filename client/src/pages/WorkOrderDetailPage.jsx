import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { canEditWorkOrder, getRoleLabel, getWorkOrderFieldAccess } from "../lib/permissions.js";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { formatDate, formatDateOnly, formatHours, todayInputDate } from "../utils/labels.js";

const statusOptions = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const priorityOptions = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

const conditionOptions = [
  { value: "OPERATIONAL", label: "Operation" },
  { value: "DEGRADED", label: "Degraded" },
  { value: "OFFLINE", label: "Out of service" },
  { value: "DECOMMISSIONED", label: "Decommission" },
];

function conditionLabel(value) {
  return conditionOptions.find((option) => option.value === value)?.label || "";
}

function requiresQaSignOff(priority) {
  return priority === "HIGH" || priority === "CRITICAL";
}

export default function WorkOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, can } = useAuth();
  const [workOrder, setWorkOrder] = useState(null);
  const [sites, setSites] = useState([]);
  const [assets, setAssets] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "OPEN",
    priority: "MEDIUM",
    siteId: "",
    assetId: "",
    assigneeId: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [timeEntries, setTimeEntries] = useState([]);
  const [timeForm, setTimeForm] = useState({
    hours: "",
    workDate: todayInputDate(),
    note: "",
    userId: "",
  });
  const [timeSubmitting, setTimeSubmitting] = useState(false);
  const [operatorComment, setOperatorComment] = useState("");
  const [qaNote, setQaNote] = useState("");

  const fieldAccess = getWorkOrderFieldAccess(user?.role);
  const editable = workOrder && user && canEditWorkOrder(user, workOrder);
  const caseAItems = (workOrder?.greenTagAssignment?.checklistItems || []).filter((item) =>
    /^Step \d+ · /.test(item.label),
  );
  const openChecks = caseAItems.filter((item) => !item.completedAt).length;
  const canOpenClose =
    Boolean(workOrder) &&
    Boolean(user) &&
    (canEditWorkOrder(user, workOrder) ||
      user.role === "OPERATOR" ||
      (workOrder.greenTagAssignment && can("greentagging:write")));
  const canLogTime =
    workOrder &&
    user &&
    can("time-entries:write") &&
    (user.role === "ADMIN" || user.role === "OPS_LEAD" || workOrder.assigneeId === user.id);
  const canLogForOthers = user?.role === "ADMIN" || user?.role === "OPS_LEAD";
  const totalHours = timeEntries.reduce((sum, entry) => sum + Number(entry.hours || 0), 0);

  async function loadWorkOrder() {
    setLoading(true);
    setError("");
    try {
      const requests = [
        api.get(`/api/workorders/${id}`),
        api.get("/api/sites"),
        api.get("/api/assets"),
      ];
      if (can("workorders:assign") || can("time-entries:write")) {
        requests.push(api.get("/api/users/assignees"));
      }

      const [orderResponse, sitesResponse, assetsResponse, assigneesResponse] = await Promise.all(requests);
      setWorkOrder(orderResponse.data);
      setTimeEntries(orderResponse.data.timeEntries || []);
      setSites(sitesResponse.data);
      setAssets(assetsResponse.data);
      if (assigneesResponse) {
        setAssignees(assigneesResponse.data);
      }
      setForm({
        title: orderResponse.data.title,
        description: orderResponse.data.description || "",
        status: orderResponse.data.status,
        priority: orderResponse.data.priority,
        assetCondition:
          orderResponse.data.assetCondition || orderResponse.data.asset?.operationalStatus || "OPERATIONAL",
        siteId: orderResponse.data.siteId,
        assetId: orderResponse.data.assetId || "",
        assigneeId: orderResponse.data.assigneeId || "",
      });
      setOperatorComment(orderResponse.data.operatorComment || "");
      setTimeForm((current) => ({
        ...current,
        workDate: current.workDate || todayInputDate(),
        userId: user?.id || "",
      }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load work order"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWorkOrder();
  }, [id, user?.role]);

  useEffect(() => {
    if (loading || !workOrder) return;
    if (window.location.hash === "#qa") {
      document.getElementById("qa")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading, workOrder?.id]);

  async function submitOperatorComment() {
    setSubmitting(true);
    setError("");
    try {
      const response = await api.post(`/api/workorders/${id}/qa`, {
        operatorComment: operatorComment.trim(),
      });
      setWorkOrder(response.data);
      setOperatorComment(response.data.operatorComment || "");
      setTimeEntries(response.data.timeEntries || []);
      setForm((current) => ({ ...current, status: response.data.status }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save operator comments"));
    } finally {
      setSubmitting(false);
    }
  }

  async function signOffWorkOrder() {
    setSubmitting(true);
    setError("");
    try {
      const response = await api.post(`/api/workorders/${id}/sign-off`, {
        note: qaNote.trim() || undefined,
      });
      setWorkOrder(response.data);
      setQaNote("");
      setTimeEntries(response.data.timeEntries || []);
      setForm((current) => ({ ...current, status: response.data.status }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign off"));
    } finally {
      setSubmitting(false);
    }
  }

  async function setWorkOrderClosed(closed) {
    setSubmitting(true);
    setError("");
    try {
      const response = await api.post(`/api/workorders/${id}/${closed ? "complete" : "reopen"}`);
      setWorkOrder(response.data);
      setTimeEntries(response.data.timeEntries || []);
      setForm((current) => ({ ...current, status: response.data.status }));
    } catch (err) {
      setError(getErrorMessage(err, closed ? "Unable to close work order" : "Unable to open work order"));
    } finally {
      setSubmitting(false);
    }
  }

  const siteAssets = assets.filter((asset) => asset.siteId === form.siteId);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "siteId") {
        next.assetId = "";
      }
      if (name === "assetId") {
        const asset = assets.find((item) => item.id === value);
        if (asset?.operationalStatus) next.assetCondition = asset.operationalStatus;
      }
      return next;
    });
  }

  function buildPayload() {
    const payload = {};
    if (fieldAccess.title) payload.title = form.title;
    if (fieldAccess.description) payload.description = form.description || null;
    if (fieldAccess.status) payload.status = form.status;
    if (fieldAccess.priority) payload.priority = form.priority;
    if (user?.role !== "REQUESTER" && form.assetCondition) payload.assetCondition = form.assetCondition;
    if (fieldAccess.siteId) payload.siteId = form.siteId;
    if (fieldAccess.assetId) payload.assetId = form.assetId || null;
    if (fieldAccess.assigneeId) payload.assigneeId = form.assigneeId || null;
    return payload;
  }

  async function handleSave(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await api.patch(`/api/workorders/${id}`, buildPayload());
      setWorkOrder(response.data);
      setTimeEntries(response.data.timeEntries || []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update work order"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this work order?")) return;
    setSubmitting(true);
    setError("");
    try {
      await api.delete(`/api/workorders/${id}`);
      navigate("/workorders");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete work order"));
      setSubmitting(false);
    }
  }

  function updateTimeField(event) {
    const { name, value } = event.target;
    setTimeForm((current) => ({ ...current, [name]: value }));
  }

  async function handleLogHours(event) {
    event.preventDefault();
    setTimeSubmitting(true);
    setError("");
    try {
      const payload = {
        hours: Number(timeForm.hours),
        workDate: timeForm.workDate,
        note: timeForm.note || null,
      };
      if (canLogForOthers && timeForm.userId) {
        payload.userId = timeForm.userId;
      }
      const response = await api.post(`/api/workorders/${id}/time-entries`, payload);
      setTimeEntries((current) => [response.data, ...current]);
      setTimeForm((current) => ({
        ...current,
        hours: "",
        note: "",
        workDate: todayInputDate(),
      }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to log hours"));
    } finally {
      setTimeSubmitting(false);
    }
  }

  async function handleDeleteTimeEntry(entryId) {
    if (!window.confirm("Delete this time entry?")) return;
    setTimeSubmitting(true);
    setError("");
    try {
      await api.delete(`/api/workorders/${id}/time-entries/${entryId}`);
      setTimeEntries((current) => current.filter((entry) => entry.id !== entryId));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete time entry"));
    } finally {
      setTimeSubmitting(false);
    }
  }

  if (loading) return <LoadingState />;
  if (!workOrder) return <ErrorBanner message={error || "Work order not found"} />;

  const isGreentag = Boolean(workOrder.greenTagAssignment);
  const requiresQa = requiresQaSignOff(workOrder.priority) && !isGreentag;
  const canSignOff = user?.role === "ADMIN" || user?.role === "OPS_LEAD";
  const statusChoices =
    requiresQa && !workOrder.qaSignedOffAt
      ? statusOptions.filter((option) => option.value !== "COMPLETED")
      : statusOptions;

  return (
    <div>
      <PageHeader
        title={workOrder.title}
        description={`${workOrder.code} · ${workOrder.site?.name || "Unknown site"}`}
        action={
          <div className="flex items-center gap-3">
            <StatusBadge value={workOrder.status} />
            <StatusBadge value={workOrder.priority} />
            {canOpenClose && !isGreentag && !requiresQa && workOrder.status !== "COMPLETED" ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setWorkOrderClosed(true)}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Close work order"}
              </button>
            ) : null}
            {canOpenClose && !isGreentag && workOrder.status === "COMPLETED" ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setWorkOrderClosed(false)}
                className="rounded border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-900 disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Open work order"}
              </button>
            ) : null}
            {isGreentag ? (
              <Link
                to={`/greentagging/${workOrder.greenTagAssignment.id}`}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white"
              >
                Open greentag job
              </Link>
            ) : (
              <Link to="/workorders" className="rounded border border-stone-200 px-4 py-2 text-sm font-medium">
                Back to work orders
              </Link>
            )}
          </div>
        }
      />

      <ErrorBanner message={error} />

      {!isGreentag ? (
      <section id="qa" className="mb-6 scroll-mt-6 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <h3 className="text-lg font-semibold">QA</h3>
        <p className="mt-1 text-sm text-stone-600">
          {requiresQa
            ? "High and critical work orders stay open until the operator leaves comments and an ops lead signs off."
            : "Operator comments and an ops lead sign-off. Required before a high or critical work order can close."}
        </p>

        <div className="mt-5">
          <label className="text-sm font-medium text-stone-700" htmlFor="operator-comment">
            Operator comments
          </label>
          {canOpenClose && workOrder.status !== "COMPLETED" ? (
            <>
              <textarea
                id="operator-comment"
                value={operatorComment}
                onChange={(event) => setOperatorComment(event.target.value)}
                rows={4}
                placeholder="What you found, what you did, and anything the ops lead should check."
                className="mt-2 w-full rounded border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900"
              />
              <button
                type="button"
                disabled={submitting || !operatorComment.trim()}
                onClick={submitOperatorComment}
                className="mt-3 rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Submit comments"}
              </button>
            </>
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-sm text-stone-800">
              {workOrder.operatorComment || "No operator comments yet."}
            </p>
          )}
          {workOrder.operatorCommentAt ? (
            <p className="mt-2 text-xs text-stone-500">
              Submitted {formatDate(workOrder.operatorCommentAt)}
              {workOrder.operatorCommentBy
                ? ` by ${workOrder.operatorCommentBy.name || workOrder.operatorCommentBy.email}`
                : ""}
            </p>
          ) : null}
        </div>

        <div className="mt-6 border-t border-stone-200 pt-5">
          <h4 className="text-sm font-semibold text-stone-900">Ops lead sign-off</h4>
          {workOrder.qaSignedOffAt ? (
            <p className="mt-2 text-sm text-stone-700">
              Signed off {formatDate(workOrder.qaSignedOffAt)}
              {workOrder.qaSignedOffBy
                ? ` by ${workOrder.qaSignedOffBy.name || workOrder.qaSignedOffBy.email}`
                : ""}
              . Work order closed {formatDate(workOrder.completedAt)}.
            </p>
          ) : (
            <p className="mt-2 text-sm text-stone-600">
              {workOrder.operatorComment
                ? "Waiting for an ops lead to sign off."
                : "Waiting for operator comments."}
            </p>
          )}
          {workOrder.qaNote ? (
            <p className="mt-2 whitespace-pre-wrap text-sm text-stone-800">{workOrder.qaNote}</p>
          ) : null}
          {canSignOff && workOrder.status !== "COMPLETED" ? (
            <div className="mt-3">
              <label className="text-sm font-medium text-stone-700" htmlFor="qa-note">
                Sign-off note (optional)
              </label>
              <textarea
                id="qa-note"
                value={qaNote}
                onChange={(event) => setQaNote(event.target.value)}
                rows={2}
                className="mt-2 w-full rounded border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900"
              />
              <button
                type="button"
                disabled={submitting || !workOrder.operatorComment}
                onClick={signOffWorkOrder}
                className="mt-3 rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Sign off and complete"}
              </button>
            </div>
          ) : null}
        </div>
      </section>
      ) : null}

      {!isGreentag && !requiresQa && (workOrder.status === "COMPLETED" || canOpenClose) ? (
        <section className="mb-6 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-700">
              {workOrder.status === "COMPLETED"
                ? `Closed ${formatDate(workOrder.completedAt)}${
                    workOrder.completedBy
                      ? ` by ${workOrder.completedBy.name || workOrder.completedBy.email}`
                      : ""
                  }.`
                : `Closing records your name and the time.${
                    openChecks ? ` ${openChecks} Case A checks are still open.` : ""
                  }`}
            </p>
            {canOpenClose ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setWorkOrderClosed(workOrder.status !== "COMPLETED")}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {submitting
                  ? "Saving..."
                  : workOrder.status === "COMPLETED"
                    ? "Open work order"
                    : "Close work order"}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="mb-6 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <h3 className="text-lg font-semibold">Previous work orders</h3>
        <p className="mt-1 text-sm text-stone-600">
          {workOrder.asset
            ? `Earlier jobs for ${workOrder.asset.name}.`
            : "This work order has no asset, so there is no unit history to show."}
        </p>
        {workOrder.previousWorkOrders?.length ? (
          <ul className="mt-4 divide-y divide-stone-200 overflow-hidden rounded border border-stone-200">
            {workOrder.previousWorkOrders.map((order) => (
              <li key={order.id}>
                <Link
                  to={`/workorders/${order.id}`}
                  className="block px-4 py-3 transition-colors hover:bg-stone-50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-stone-900">
                      {order.code} · {order.title}
                    </p>
                    <span className="flex items-center gap-2">
                      <StatusBadge value={order.priority} />
                      <StatusBadge value={order.status} />
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-stone-500">
                    {[
                      `Opened ${formatDate(order.createdAt)}`,
                      conditionLabel(order.assetCondition) || null,
                      order.assignee ? `Assigned ${order.assignee.name || order.assignee.email}` : null,
                      order.completedAt
                        ? `Closed ${formatDate(order.completedAt)}${
                            order.completedBy ? ` by ${order.completedBy.name || order.completedBy.email}` : ""
                          }`
                        : null,
                      order.qaSignedOffAt
                        ? `Signed off ${formatDate(order.qaSignedOffAt)}${
                            order.qaSignedOffBy
                              ? ` by ${order.qaSignedOffBy.name || order.qaSignedOffBy.email}`
                              : ""
                          }`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {order.operatorComment ? (
                    <p className="mt-2 line-clamp-2 text-sm text-stone-700">{order.operatorComment}</p>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : workOrder.asset ? (
          <p className="mt-4 text-sm text-stone-500">No earlier work orders for this asset.</p>
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
          <h3 className="text-lg font-semibold">Timeline</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Requester</dt>
              <dd className="font-medium">{workOrder.requester?.name || workOrder.requester?.email || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Assignee</dt>
              <dd className="font-medium">{workOrder.assignee?.name || workOrder.assignee?.email || "Unassigned"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Condition</dt>
              <dd className="font-medium">
                {conditionLabel(workOrder.assetCondition || workOrder.asset?.operationalStatus) || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Due</dt>
              <dd className="font-medium">{formatDate(workOrder.dueAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Started</dt>
              <dd className="font-medium">{formatDate(workOrder.startedAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Completed</dt>
              <dd className="font-medium">
                {workOrder.completedAt
                  ? `${formatDate(workOrder.completedAt)}${
                      workOrder.completedBy
                        ? ` by ${workOrder.completedBy.name || workOrder.completedBy.email}`
                        : ""
                    }`
                  : "—"}
              </dd>
            </div>
          </dl>
          {workOrder.description ? <p className="mt-4 whitespace-pre-line text-sm text-stone-600">{workOrder.description}</p> : null}
        </section>

        {isAuthenticated && editable ? (
          <form className="space-y-4 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]" onSubmit={handleSave}>
            <h3 className="text-lg font-semibold">Edit work order</h3>
            {fieldAccess.title ? (
              <FormField label="Title" name="title" value={form.title} onChange={updateField} required />
            ) : null}
            {fieldAccess.status ? (
              <FormField
                label="Status"
                name="status"
                as="select"
                value={form.status}
                onChange={updateField}
                options={statusChoices}
              />
            ) : null}
            {fieldAccess.priority ? (
              <FormField
                label="Priority"
                name="priority"
                as="select"
                value={form.priority}
                onChange={updateField}
                options={priorityOptions}
              />
            ) : null}
            {user?.role !== "REQUESTER" ? (
              <FormField
                label="Condition"
                name="assetCondition"
                as="select"
                value={form.assetCondition || "OPERATIONAL"}
                onChange={updateField}
                options={conditionOptions}
              />
            ) : null}
            {fieldAccess.siteId ? (
              <FormField
                label="Site"
                name="siteId"
                as="select"
                value={form.siteId}
                onChange={updateField}
                options={sites.map((site) => ({ value: site.id, label: site.name }))}
              />
            ) : null}
            {fieldAccess.assetId ? (
              <FormField
                label="Asset"
                name="assetId"
                as="select"
                value={form.assetId}
                onChange={updateField}
                options={[
                  { value: "", label: "No asset" },
                  ...siteAssets.map((asset) => ({ value: asset.id, label: asset.name })),
                ]}
              />
            ) : null}
            {fieldAccess.assigneeId ? (
              <FormField
                label="Assignee"
                name="assigneeId"
                as="select"
                value={form.assigneeId}
                onChange={updateField}
                options={[
                  { value: "", label: "Unassigned" },
                  ...assignees.map((assignee) => ({
                    value: assignee.id,
                    label: `${assignee.name || assignee.email} (${getRoleLabel(assignee.role)})`,
                  })),
                ]}
              />
            ) : null}
            {fieldAccess.description ? (
              <FormField
                label="Description"
                name="description"
                as="textarea"
                value={form.description}
                onChange={updateField}
              />
            ) : null}
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Save changes
              </button>
              {can("workorders:delete") ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDelete}
                  className="rounded border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700"
                >
                  Delete work order
                </button>
              ) : null}
            </div>
          </form>
        ) : (
          <section className="rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
            <p className="text-sm text-stone-500">
              {!isAuthenticated
                ? "Sign in to edit this work order."
                : "You do not have permission to edit this work order."}
            </p>
            {!isAuthenticated ? (
              <Link to="/login" className="mt-4 inline-flex rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white">
                Sign in
              </Link>
            ) : null}
          </section>
        )}
      </div>

      <section className="mt-6 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Hours logged</h3>
            <p className="mt-1 text-sm text-stone-500">
              Total {formatHours(totalHours)} hour{totalHours === 1 ? "" : "s"} on this work order
              {workOrder.asset?.name ? ` · ${workOrder.asset.name}` : ""}
            </p>
          </div>
          {can("time-entries:report") ? (
            <Link to="/reports/hours" className="text-sm font-medium text-[#032d60] hover:underline">
              View hours report
            </Link>
          ) : null}
        </div>

        {canLogTime ? (
          <form className="mt-4 grid gap-4 border-t border-stone-200 pt-4 md:grid-cols-4" onSubmit={handleLogHours}>
            <FormField
              label="Hours"
              name="hours"
              type="number"
              value={timeForm.hours}
              onChange={updateTimeField}
              required
              placeholder="e.g. 1.5"
            />
            <FormField
              label="Work date"
              name="workDate"
              type="date"
              value={timeForm.workDate}
              onChange={updateTimeField}
              required
            />
            {canLogForOthers ? (
              <FormField
                label="Person"
                name="userId"
                as="select"
                value={timeForm.userId || user?.id || ""}
                onChange={updateTimeField}
                options={assignees.map((person) => ({
                  value: person.id,
                  label: person.name || person.email,
                }))}
              />
            ) : null}
            <FormField
              label="Note"
              name="note"
              value={timeForm.note}
              onChange={updateTimeField}
              placeholder="Optional"
            />
            <div className={`flex items-end ${canLogForOthers ? "md:col-span-4" : "md:col-span-1"}`}>
              <button
                type="submit"
                disabled={timeSubmitting}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Log hours
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-4 text-sm text-stone-500">
            {can("time-entries:write")
              ? "Assign this work order to yourself to log hours."
              : "Only operators and ops leads can log hours."}
          </p>
        )}

        <div className="mt-4 overflow-hidden rounded border border-stone-200">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-stone-100/70 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Person</th>
                <th className="px-4 py-3 text-right">Hours</th>
                <th className="px-4 py-3">Note</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {timeEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                    No hours logged yet.
                  </td>
                </tr>
              ) : (
                timeEntries.map((entry) => {
                  const canManage =
                    user &&
                    (user.role === "ADMIN" ||
                      user.role === "OPS_LEAD" ||
                      (entry.userId === user.id && canLogTime));
                  return (
                    <tr key={entry.id} className="border-t border-stone-200">
                      <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                        {formatDateOnly(entry.workDate)}
                      </td>
                      <td className="px-4 py-3">{entry.user?.name || entry.user?.email}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatHours(entry.hours)}</td>
                      <td className="px-4 py-3 text-stone-500">{entry.note || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        {canManage ? (
                          <button
                            type="button"
                            disabled={timeSubmitting}
                            onClick={() => handleDeleteTimeEntry(entry.id)}
                            className="text-sm text-rose-700 hover:underline disabled:opacity-60"
                          >
                            Delete
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
