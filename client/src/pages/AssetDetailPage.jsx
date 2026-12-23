import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { displayCategory } from "../lib/caseCategory.js";
import { formatDate } from "../utils/labels.js";

function SalesforcePanel({ asset }) {
  const snapshot = asset.salesforceSnapshot && typeof asset.salesforceSnapshot === "object"
    ? asset.salesforceSnapshot
    : {};
  const rows = [
    ["Account", asset.salesforceAccount],
    ["Status", asset.salesforceStatus],
    ["Owner", snapshot.owner],
    ["Intent", snapshot.intent],
    ["Version", snapshot.version],
    ["Current inspection", snapshot.inspection],
    ["Current work order", snapshot.workOrder],
    ["Updated in Salesforce", asset.salesforceModifiedAt ? formatDate(asset.salesforceModifiedAt) : ""],
  ].filter(([, value]) => value);

  return (
    <section className="mt-6 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
      <h3 className="text-lg font-semibold">Salesforce</h3>
      {asset.salesforceId ? (
        <>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt className="text-stone-500">{label}</dt>
                <dd className="mt-1 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {snapshot.description ? (
            <p className="mt-4 whitespace-pre-wrap text-sm text-stone-600">{snapshot.description}</p>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-stone-500">
          This unit is not linked yet. The link uses the serial number, and field notes stay on this record.
        </p>
      )}
    </section>
  );
}

const statusOptions = [
  { value: "OPERATIONAL", label: "Operational" },
  { value: "DEGRADED", label: "Degraded" },
  { value: "OFFLINE", label: "Offline" },
  { value: "DECOMMISSIONED", label: "Decommissioned" },
];

export default function AssetDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, can } = useAuth();
  const [asset, setAsset] = useState(null);
  const [sites, setSites] = useState([]);
  const [form, setForm] = useState({
    siteId: "",
    name: "",
    description: "",
    serialNumber: "",
    operationalStatus: "OPERATIONAL",
    assetType: "Uncategorized",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [inventoryParts, setInventoryParts] = useState([]);
  const [typeNames, setTypeNames] = useState(["Robots", "Raster arms"]);

  async function loadAsset() {
    setLoading(true);
    setError("");
    try {
      const [assetResponse, sitesResponse, inventoryResponse] = await Promise.all([
        api.get(`/api/assets/${id}`),
        api.get("/api/sites"),
        api.get(`/api/inventory?assetId=${id}`),
      ]);
      setAsset(assetResponse.data);
      setSites(sitesResponse.data);
      setInventoryParts(inventoryResponse.data);
      setForm({
        siteId: assetResponse.data.siteId,
        name: assetResponse.data.name,
        description: assetResponse.data.description || "",
        serialNumber: assetResponse.data.serialNumber || "",
        operationalStatus: assetResponse.data.operationalStatus,
        assetType: displayCategory(assetResponse.data),
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load asset"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAsset();
  }, [id]);

  useEffect(() => {
    if (!form.siteId) return undefined;
    let cancelled = false;
    api
      .get("/api/asset-types", { params: { siteId: form.siteId } })
      .then((response) => {
        if (cancelled) return;
        setTypeNames([...new Set(["Robots", "Raster arms", ...response.data.map((type) => type.name)])]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [form.siteId]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSave(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await api.patch(`/api/assets/${id}`, {
        ...form,
        description: form.description || null,
        serialNumber: form.serialNumber || null,
      });
      setAsset(response.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update asset"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this asset?")) return;
    setSubmitting(true);
    setError("");
    try {
      await api.delete(`/api/assets/${id}`);
      navigate("/assets");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete asset"));
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState />;
  if (!asset) return <ErrorBanner message={error || "Asset not found"} />;

  return (
    <div>
      <PageHeader
        title={asset.name}
        description={asset.site?.name || "Unknown site"}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge value={asset.operationalStatus} />
            <Link
              to={`/greentagging?assetId=${asset.id}`}
              className="rounded border border-stone-200 px-4 py-2 text-sm font-medium"
            >
              Greentagging
            </Link>
            <Link to="/assets" className="rounded border border-stone-200 px-4 py-2 text-sm font-medium">
              Back to assets
            </Link>
          </div>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
          <h3 className="text-lg font-semibold">Details</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Type</dt>
              <dd className="font-medium">{displayCategory(asset)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Serial number</dt>
              <dd className="font-medium">{asset.serialNumber || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Case</dt>
              <dd className="font-medium">
                {asset.travelCase ? `${asset.travelCase.serialNumber} · ${asset.travelCase.name}` : "Loose"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Installed</dt>
              <dd className="font-medium">{formatDate(asset.installedAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Work orders</dt>
              <dd className="font-medium">{asset.workOrders?.length || 0}</dd>
            </div>
          </dl>
          {asset.description ? (
            <p className="mt-4 whitespace-pre-wrap text-sm text-stone-600">{asset.description}</p>
          ) : null}
        </section>

        {isAuthenticated && can("assets:write") ? (
          <form className="space-y-4 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]" onSubmit={handleSave}>
            <h3 className="text-lg font-semibold">Edit asset</h3>
            <FormField
              label="Site"
              name="siteId"
              as="select"
              value={form.siteId}
              onChange={updateField}
              options={sites.map((site) => ({ value: site.id, label: site.name }))}
            />
            <FormField
              label="Type"
              name="assetType"
              value={form.assetType}
              onChange={updateField}
              list="asset-type-options"
              placeholder="Robots, Raster arms…"
              required
            />
            <datalist id="asset-type-options">
              {typeNames.map((type) => (
                <option key={type} value={type} />
              ))}
            </datalist>
            <FormField label="Asset name" name="name" value={form.name} onChange={updateField} required />
            <FormField label="Serial number" name="serialNumber" value={form.serialNumber} onChange={updateField} />
            <FormField
              label="Operational status"
              name="operationalStatus"
              as="select"
              value={form.operationalStatus}
              onChange={updateField}
              options={statusOptions}
            />
            <FormField
              label="Description"
              name="description"
              as="textarea"
              value={form.description}
              onChange={updateField}
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Save changes
              </button>
              {can("assets:delete") ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDelete}
                  className="rounded border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700"
                >
                  Delete asset
                </button>
              ) : null}
            </div>
          </form>
        ) : (
          <section className="rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
            <p className="text-sm text-stone-500">
              {!isAuthenticated
                ? "Sign in to edit or delete this asset."
                : "Ops Lead or Operator access is required to edit assets."}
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
        <h3 className="text-lg font-semibold">Where this robot has been</h3>
        <p className="mt-1 text-sm text-stone-600">Each row is a job. The open row is where it is now.</p>
        {(asset.locations || []).length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">No job history yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-200">
            {asset.locations.map((stop) => (
              <li key={stop.id} className="flex flex-wrap items-baseline justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">
                    {stop.site?.name || "Unknown job"}
                    {stop.leftAt ? "" : " · Current"}
                    {stop.idiqExecution ? " · IDIQ execution" : ""}
                  </p>
                  <p className="mt-1 text-sm text-stone-500">
                    {formatDate(stop.arrivedAt)}
                    {stop.leftAt ? ` – ${formatDate(stop.leftAt)}` : ""}
                    {stop.assignedBy
                      ? ` · ${stop.assignedBy.name || stop.assignedBy.email}`
                      : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SalesforcePanel asset={asset} />

      <section className="mt-6 rounded border border-stone-200 bg-white p-6 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Inventory parts</h3>
          <Link
            to={`/inventory?assetId=${id}`}
            className="rounded border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700"
          >
            Manage inventory
          </Link>
        </div>
        {inventoryParts.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">No parts recorded for this unit yet.</p>
        ) : (
          <div className="mt-4 overflow-hidden rounded border border-stone-200">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-stone-100/70 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3">Part number</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Qty</th>
                </tr>
              </thead>
              <tbody>
                {inventoryParts.map((part) => (
                  <tr key={part.id} className="border-t border-stone-200">
                    <td className="px-4 py-3">
                      <Link to={`/inventory/${part.id}`} className="font-medium text-[#0176d3] hover:underline">
                        {part.partNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{part.location}</td>
                    <td className="px-4 py-3 text-stone-600">{part.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
