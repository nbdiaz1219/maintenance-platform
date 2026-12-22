import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader, { RecordLink } from "../components/PageHeader.jsx";

export default function SiteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, can } = useAuth();
  const [site, setSite] = useState(null);
  const [form, setForm] = useState({ name: "", address: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadSite() {
    setLoading(true);
    setError("");
    setSite(null);
    try {
      const response = await api.get(`/api/sites/${id}`);
      setSite(response.data);
      setForm({ name: response.data.name, address: response.data.address || "" });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load site"));
      setSite(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSite();
  }, [id]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSave(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await api.patch(`/api/sites/${id}`, form);
      setSite(response.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update site"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this site?")) return;
    setSubmitting(true);
    setError("");
    try {
      await api.delete(`/api/sites/${id}`);
      navigate("/sites");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete site"));
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState />;
  if (!site) return <ErrorBanner message={error || "Site not found"} />;

  return (
    <div>
      <PageHeader
        title={site.name}
        description={site.address || "No address provided"}
        action={
          <div className="flex flex-wrap items-center gap-3">
            {isAuthenticated && can("workorders:create") ? (
              <Link
                to={`/workorders?siteId=${site.id}`}
                className="btn-primary"
              >
                Create work order
              </Link>
            ) : null}
            <Link to="/sites" className="btn-secondary">
              Back to sites
            </Link>
          </div>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flow-card p-6">
          <h3 className="text-lg font-semibold">Linked records</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Assets</dt>
              <dd className="font-medium">{site.assets?.length || 0}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-500">Work orders</dt>
              <dd className="font-medium">{site.workOrders?.length || 0}</dd>
            </div>
          </dl>
        </section>

        {isAuthenticated && can("sites:write") ? (
          <form className="space-y-4 flow-card p-6" onSubmit={handleSave}>
            <h3 className="text-lg font-semibold">Edit site</h3>
            <FormField label="Site name" name="name" value={form.name} onChange={updateField} required />
            <FormField label="Address" name="address" value={form.address} onChange={updateField} />
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary"
              >
                Save changes
              </button>
              {can("sites:delete") ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDelete}
                  className="rounded-md border border-red-200 px-4 py-2 text-sm font-medium text-red-700"
                >
                  Delete site
                </button>
              ) : null}
            </div>
          </form>
        ) : (
          <section className="flow-card p-6">
            <p className="text-sm text-stone-500">
              {!isAuthenticated
                ? "Sign in to edit or delete this site."
                : "Ops Lead or Operator access is required to edit sites."}
            </p>
            {!isAuthenticated ? (
              <Link to="/login" className="mt-4 inline-flex btn-primary">
                Sign in
              </Link>
            ) : null}
          </section>
        )}
      </div>

      <section className="mt-6 flow-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Work orders</h3>
          {isAuthenticated && can("workorders:create") ? (
            <Link
              to={`/workorders?siteId=${site.id}`}
              className="btn-secondary"
            >
              New work order
            </Link>
          ) : null}
        </div>
        {!site.workOrders?.length ? (
          <p className="mt-4 text-sm text-stone-500">No work orders for this site yet.</p>
        ) : (
          <div className="mt-4 grid gap-3">
            {[...(site.workOrders || [])]
              .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
              .map((order) => (
                <RecordLink
                  key={order.id}
                  to={`/workorders/${order.id}`}
                  title={`${order.code} · ${order.title}`}
                  badge={order.status}
                />
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
