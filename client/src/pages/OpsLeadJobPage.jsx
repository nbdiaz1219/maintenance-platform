import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader, { EmptyState } from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const OPEN_STATUSES = new Set(["OPEN", "IN_PROGRESS", "ON_HOLD"]);

export default function OpsLeadJobPage() {
  const [sites, setSites] = useState([]);
  const [siteId, setSiteId] = useState("");
  const [assets, setAssets] = useState([]);
  const [greentags, setGreentags] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loadingSites, setLoadingSites] = useState(true);
  const [loadingJob, setLoadingJob] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .get("/api/sites")
      .then((response) => {
        if (!cancelled) setSites(response.data);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Unable to load jobs"));
      })
      .finally(() => {
        if (!cancelled) setLoadingSites(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!siteId) {
      setAssets([]);
      setGreentags([]);
      setOrders([]);
      return undefined;
    }

    let cancelled = false;
    setLoadingJob(true);
    setError("");
    Promise.all([
      api.get("/api/assets", { params: { siteId } }),
      api.get("/api/greentagging", { params: { siteId } }),
      api.get("/api/workorders"),
    ])
      .then(([assetRes, tagRes, orderRes]) => {
        if (cancelled) return;
        setAssets(assetRes.data);
        setGreentags(tagRes.data);
        setOrders(
          orderRes.data.filter(
            (order) => order.siteId === siteId && !order.greenTagAssignment && OPEN_STATUSES.has(order.status),
          ),
        );
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Unable to load this job"));
      })
      .finally(() => {
        if (!cancelled) setLoadingJob(false);
      });

    return () => {
      cancelled = true;
    };
  }, [siteId]);

  const site = sites.find((item) => item.id === siteId);
  const openGreentags = greentags.filter((job) => OPEN_STATUSES.has(job.status));

  return (
    <div>
      <PageHeader
        title="Ops Lead Job 1-Stop"
        description="Pick a job and see the robots on it, greentagging, and open maintenance work."
      />
      <ErrorBanner message={error} />

      {loadingSites ? (
        <LoadingState />
      ) : (
        <div className="max-w-xl">
          <FormField
            label="Job"
            name="siteId"
            as="select"
            value={siteId}
            onChange={(event) => setSiteId(event.target.value)}
            options={[
              { value: "", label: sites.length ? "Choose a job" : "No jobs yet" },
              ...sites.map((item) => ({
                value: item.id,
                label: `${item.name} · ${item._count?.assets || 0} units`,
              })),
            ]}
          />
        </div>
      )}

      {site ? (
        <div className="mt-6 grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/greentagging?siteId=${site.id}`}
              className="rounded border border-[#c9c9c9] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#181818] hover:bg-[#f3f3f3]"
            >
              Open greentag board
            </Link>
            <Link
              to={`/sites/${site.id}`}
              className="rounded border border-[#c9c9c9] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#181818] hover:bg-[#f3f3f3]"
            >
              Open job record
            </Link>
          </div>

          {loadingJob ? <LoadingState label="Loading job..." /> : null}

          {!loadingJob ? (
            <>
              <section className="rounded border border-stone-200 bg-white p-5 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
                <h3 className="text-lg font-semibold">Robots on this job</h3>
                <p className="mt-1 text-sm text-stone-600">{assets.length} units</p>
                {assets.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState message="No robots are assigned to this job." />
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-stone-200">
                    {assets.map((asset) => (
                      <li key={asset.id} className="flex items-baseline justify-between gap-3 py-2">
                        <Link to={`/assets/${asset.id}`} className="font-medium text-[#0176d3]">
                          {asset.name}
                        </Link>
                        <span className="text-sm text-stone-500">{asset.serialNumber || asset.assetType}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded border border-stone-200 bg-white p-5 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
                <h3 className="text-lg font-semibold">Greentagging</h3>
                <p className="mt-1 text-sm text-stone-600">
                  {openGreentags.length} open · {greentags.length} total
                </p>
                {greentags.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState message="No greentag jobs for this site yet." />
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-stone-200">
                    {greentags.map((job) => (
                      <li key={job.id} className="flex items-center justify-between gap-3 py-2">
                        <Link to={`/greentagging/${job.id}`} className="font-medium text-[#0176d3]">
                          {job.title}
                        </Link>
                        <StatusBadge value={job.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded border border-stone-200 bg-white p-5 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
                <h3 className="text-lg font-semibold">Open maintenance work</h3>
                <p className="mt-1 text-sm text-stone-600">{orders.length} open</p>
                {orders.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState message="No open maintenance work orders on this job." />
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-stone-200">
                    {orders.map((order) => (
                      <li key={order.id} className="flex items-center justify-between gap-3 py-2">
                        <Link to={`/workorders/${order.id}`} className="font-medium text-[#0176d3]">
                          {order.code ? `${order.code} · ` : ""}
                          {order.title}
                        </Link>
                        <StatusBadge value={order.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
