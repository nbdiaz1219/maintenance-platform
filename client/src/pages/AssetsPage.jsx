import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader, { EmptyState, RecordLink } from "../components/PageHeader.jsx";
import { assetFamily, groupAssets } from "../lib/assetFamily.js";

const statusOptions = [
  { value: "OPERATIONAL", label: "Operational" },
  { value: "DEGRADED", label: "Degraded" },
  { value: "OFFLINE", label: "Offline" },
  { value: "DECOMMISSIONED", label: "Decommissioned" },
];

const emptyForm = {
  siteId: "",
  name: "",
  description: "",
  serialNumber: "",
  operationalStatus: "OPERATIONAL",
};

export default function AssetsPage() {
  const { isAuthenticated, can } = useAuth();
  const [assets, setAssets] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("ALL");

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [assetsResponse, sitesResponse] = await Promise.all([
        api.get("/api/assets"),
        api.get("/api/sites"),
      ]);
      setAssets(assetsResponse.data);
      setSites(sitesResponse.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load assets"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const families = useMemo(() => groupAssets(assets), [assets]);

  const visibleGroups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = assets.filter((asset) => {
      if (family !== "ALL" && assetFamily(asset.name) !== family) return false;
      if (!needle) return true;
      const haystack = [asset.name, asset.serialNumber, asset.site?.name, assetFamily(asset.name)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
    return groupAssets(matched);
  }, [assets, family, query]);

  const visibleCount = visibleGroups.reduce((sum, group) => sum + group.assets.length, 0);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleCreate(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        ...form,
        description: form.description || undefined,
        serialNumber: form.serialNumber || undefined,
      };
      await api.post("/api/assets", payload);
      setForm(emptyForm);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create asset"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Assets"
        description="Equipment grouped by family. The code on the asset is the category."
        action={
          !isAuthenticated ? (
            <Link to="/login" className="btn-primary">
              Sign in to create
            </Link>
          ) : !can("assets:write") ? (
            <span className="text-sm text-stone-500">Ops Lead or Operator access required to create</span>
          ) : null
        }
      />

      <ErrorBanner message={error} />

      {isAuthenticated && can("assets:write") ? (
        <form className="mb-6 grid gap-4 flow-card p-6 md:grid-cols-2" onSubmit={handleCreate}>
          <FormField
            label="Site"
            name="siteId"
            as="select"
            value={form.siteId}
            onChange={updateField}
            options={[
              { value: "", label: "Select a site…" },
              ...sites.map((site) => ({ value: site.id, label: site.name })),
            ]}
            required
          />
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
              className="btn-primary"
            >
              {submitting ? "Creating..." : "Create asset"}
            </button>
          </div>
        </form>
      ) : null}

      {!loading && assets.length > 0 ? (
        <div className="mb-6 space-y-4">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, serial, site, or family"
            className="flow-input mt-0 max-w-md"
            aria-label="Search assets"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFamily("ALL")}
              className={family === "ALL" ? "rounded-md bg-stone-900 px-3 py-1.5 text-sm font-medium text-white" : "btn-secondary"}
            >
              All · {assets.length}
            </button>
            {families.map((group) => (
              <button
                key={group.family}
                type="button"
                onClick={() => setFamily(group.family)}
                className={
                  family === group.family
                    ? "rounded-md bg-stone-900 px-3 py-1.5 text-sm font-medium text-white"
                    : "btn-secondary"
                }
              >
                {group.family} · {group.assets.length}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {loading ? <LoadingState /> : null}
      {!loading && assets.length === 0 ? <EmptyState message="No assets yet." /> : null}
      {!loading && assets.length > 0 && visibleCount === 0 ? (
        <EmptyState message="No assets in this family match the search." />
      ) : null}
      {!loading && visibleCount > 0 ? (
        <div className="space-y-8">
          {visibleGroups.map((group) => (
            <section key={group.family}>
              <h3 className="mb-3 text-sm font-semibold tracking-wide text-stone-500">
                {group.family}
                <span className="ml-2 font-medium text-stone-400">{group.assets.length}</span>
              </h3>
              <div className="grid gap-4">
                {group.assets.map((asset) => (
                  <RecordLink
                    key={asset.id}
                    to={`/assets/${asset.id}`}
                    title={asset.name}
                    subtitle={[
                      group.family,
                      asset.site?.name,
                      asset.serialNumber,
                      asset.salesforceStatus ? `Salesforce ${asset.salesforceStatus}` : asset.salesforceAccount,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    badge={asset.operationalStatus}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}
