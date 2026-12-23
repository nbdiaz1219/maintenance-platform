import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { canEditWorkOrder, getRoleLabel } from "../lib/permissions.js";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader, { EmptyState, RecordLink } from "../components/PageHeader.jsx";

const priorityOptions = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

const emptyForm = {
  title: "",
  description: "",
  siteId: "",
  assetId: "",
  assigneeId: "",
  priority: "MEDIUM",
};

export default function WorkOrdersPage() {
  const { user, isAuthenticated, can } = useAuth();
  const [workOrders, setWorkOrders] = useState([]);
  const [sites, setSites] = useState([]);
  const [assets, setAssets] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const canAssign = can("workorders:assign");
  const maintenanceOrders = workOrders.filter((order) => !order.greenTagAssignment);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const requests = [api.get("/api/workorders"), api.get("/api/sites"), api.get("/api/assets")];
      if (canAssign) {
        requests.push(api.get("/api/users/assignees"));
      }
      const [ordersResponse, sitesResponse, assetsResponse, assigneesResponse] = await Promise.all(requests);
      setWorkOrders(ordersResponse.data);
      setSites(sitesResponse.data);
      setAssets(assetsResponse.data);
      if (assigneesResponse) {
        setAssignees(assigneesResponse.data);
      }
      if (!form.siteId && sitesResponse.data[0]) {
        setForm((current) => ({ ...current, siteId: sitesResponse.data[0].id }));
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load work orders"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [canAssign]);

  const siteAssets = assets.filter((asset) => asset.siteId === form.siteId);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "siteId") {
        next.assetId = "";
      }
      return next;
    });
  }

  async function handleCreate(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        title: form.title,
        description: form.description || undefined,
        siteId: form.siteId,
        priority: form.priority,
        assetId: form.assetId || undefined,
      };
      if (canAssign && form.assigneeId) {
        payload.assigneeId = form.assigneeId;
      }
      await api.post("/api/workorders", payload);
      setForm((current) => ({ ...emptyForm, siteId: current.siteId }));
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create work order"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Work Orders"
        description="Maintenance tasks for the team. Greentagging jobs stay on the greentag board."
        action={
          !isAuthenticated ? (
            <Link to="/login" className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white">
              Sign in to create
            </Link>
          ) : !can("workorders:create") ? (
            <span className="text-sm text-stone-500">Sign in to create work orders</span>
          ) : null
        }
      />

      <ErrorBanner message={error} />

      {isAuthenticated && can("workorders:create") ? (
        <form className="mb-6 grid gap-4 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)] md:grid-cols-2" onSubmit={handleCreate}>
          <FormField label="Title" name="title" value={form.title} onChange={updateField} required />
          <FormField
            label="Priority"
            name="priority"
            as="select"
            value={form.priority}
            onChange={updateField}
            options={priorityOptions}
          />
          {form.priority === "HIGH" || form.priority === "CRITICAL" ? (
            <p className="text-sm text-stone-600 md:col-span-2">
              High and critical work orders stay open until the operator leaves comments and an ops lead signs off.
            </p>
          ) : null}
          <FormField
            label="Site"
            name="siteId"
            as="select"
            value={form.siteId}
            onChange={updateField}
            options={sites.map((site) => ({ value: site.id, label: site.name }))}
            required
          />
          <FormField
            label="Asset (optional)"
            name="assetId"
            as="select"
            value={form.assetId}
            onChange={updateField}
            options={[
              { value: "", label: "No asset" },
              ...siteAssets.map((asset) => ({ value: asset.id, label: asset.name })),
            ]}
          />
          {canAssign ? (
            <FormField
              label="Assign to"
              name="assigneeId"
              as="select"
              value={form.assigneeId}
              onChange={updateField}
              options={[
                { value: "", label: "Unassigned" },
                ...assignees.map((user) => ({
                  value: user.id,
                  label: `${user.name || user.email} (${getRoleLabel(user.role)})`,
                })),
              ]}
            />
          ) : null}
          <div className="md:col-span-2">
            <FormField
              label="Description"
              name="description"
              as="textarea"
              value={form.description}
              onChange={updateField}
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting || sites.length === 0}
              className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? "Creating..." : "Create work order"}
            </button>
          </div>
        </form>
      ) : null}

      {loading ? <LoadingState /> : null}
      {!loading && maintenanceOrders.length === 0 ? <EmptyState message="No work orders yet." /> : null}
      {!loading && maintenanceOrders.length > 0 ? (
        <div className="grid gap-4">
          {maintenanceOrders.map((order) => (
            <RecordLink
              key={order.id}
              to={`/workorders/${order.id}`}
              title={`${order.code} · ${order.title}`}
              subtitle={[
                order.site?.name,
                order.asset?.name,
                order.assignee
                  ? `Assigned: ${order.assignee.name || order.assignee.email}`
                  : "Unassigned",
                order.status === "COMPLETED" && order.completedAt
                  ? `Completed ${new Date(order.completedAt).toLocaleString()}${
                      order.completedBy ? ` by ${order.completedBy.name || order.completedBy.email}` : ""
                    }`
                  : (order.priority === "HIGH" || order.priority === "CRITICAL") &&
                      !order.greenTagAssignment &&
                      order.operatorComment
                    ? "Awaiting ops lead sign-off"
                    : (order.priority === "HIGH" || order.priority === "CRITICAL") && !order.greenTagAssignment
                      ? "Needs operator comments"
                      : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              badge={order.status}
              actions={
                user &&
                (canEditWorkOrder(user, order) || user.role === "OPERATOR") ? (
                  (order.priority === "HIGH" || order.priority === "CRITICAL") &&
                  !order.greenTagAssignment &&
                  order.status !== "COMPLETED" ? (
                    <Link
                      to={`/workorders/${order.id}#qa`}
                      className="rounded bg-[#0176d3] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      QA
                    </Link>
                  ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async (event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      const closed = order.status === "COMPLETED";
                      setSubmitting(true);
                      setError("");
                      try {
                        await api.post(`/api/workorders/${order.id}/${closed ? "reopen" : "complete"}`);
                        await loadData();
                      } catch (err) {
                        setError(getErrorMessage(err, closed ? "Unable to open work order" : "Unable to close work order"));
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="rounded bg-[#0176d3] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {order.status === "COMPLETED" ? "Open" : "Close"}
                  </button>
                  )
                ) : null
              }
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
