import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import LoadingState from "../components/LoadingState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import RoleSelect from "../components/RoleSelect.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { REGISTRATION_ROLES, getRoleLabel, isSiteScopedRole } from "../lib/permissions.js";

function buildReviewDraft(request) {
  const requestedRole = request.requestedRole;
  let requestedSiteIds = Array.isArray(request.requestedSiteIds) ? [...request.requestedSiteIds] : [];

  return {
    requestedRole,
    requestedSiteIds,
    reviewNote: "",
  };
}

function resolveApprovalSiteIds(draft) {
  if (!draft || !isSiteScopedRole(draft.requestedRole)) return [];
  return draft.requestedSiteIds?.length ? draft.requestedSiteIds : [];
}

export default function AccessRequestsAdminPage() {
  const { can } = useAuth();
  const [requests, setRequests] = useState([]);
  const [sites, setSites] = useState([]);
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState("");
  const [filter, setFilter] = useState("PENDING");

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const query = filter ? `?status=${filter}` : "";
      // Single queue payload: requests + org sites together (avoids scoped /api/sites).
      const queueResponse = await api.get(`/api/access-requests/queue${query}`);
      const payload = queueResponse.data || {};
      const loadedRequests = Array.isArray(payload.requests) ? payload.requests : [];
      const loadedSites = Array.isArray(payload.assignmentSites) ? payload.assignmentSites : [];

      setRequests(loadedRequests);
      setSites(loadedSites);
      setReviewDrafts(
        Object.fromEntries(
          loadedRequests
            .filter((entry) => entry.status === "PENDING")
            .map((entry) => [entry.id, buildReviewDraft(entry)]),
        ),
      );

    } catch (err) {
      setError(getErrorMessage(err, "Unable to load access requests"));
      setRequests([]);
      setSites([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (can("access-requests:read")) {
      loadData();
    }
  }, [can, filter]);

  function siteNames(siteIds = []) {
    if (!siteIds.length) return "—";
    return siteIds
      .map((siteId) => sites.find((site) => site.id === siteId)?.name || siteId)
      .join(", ");
  }

  function updateReviewDraft(requestId, updates) {
    setReviewDrafts((current) => ({
      ...current,
      [requestId]: { ...current[requestId], ...updates },
    }));
  }

  function toggleReviewSite(requestId, siteId) {
    const draft = reviewDrafts[requestId];
    if (!draft) return;

    const requestedSiteIds = draft.requestedSiteIds.includes(siteId)
      ? draft.requestedSiteIds.filter((id) => id !== siteId)
      : [...draft.requestedSiteIds, siteId];

    updateReviewDraft(requestId, { requestedSiteIds });
  }

  async function handleReview(requestId, action) {
    const draft = reviewDrafts[requestId];
    // Do not use window.prompt — Electron returns null immediately, so Approve/Reject look broken.
    const reviewNote = (draft?.reviewNote || "").trim() || undefined;
    const approvalSiteIds =
      action === "approve" ? resolveApprovalSiteIds(draft) : [];

    setActingId(requestId);
    setError("");
    try {
      const payload = { reviewNote };
      if (action === "approve" && draft) {
        payload.requestedRole = draft.requestedRole;
        if (isSiteScopedRole(draft.requestedRole)) {
          payload.requestedSiteIds = approvalSiteIds;
        }
      }

      await api.patch(`/api/access-requests/${requestId}/${action}`, payload);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, `Unable to ${action} request`));
    } finally {
      setActingId("");
    }
  }

  if (!can("access-requests:read")) {
    return <ErrorBanner message="You do not have access to access request review." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Access requests"
        description="Press Approve to activate the account. Site assignment is optional for Ops Lead and Operator."
      />
      <ErrorBanner message={error} />

      <div className="flex gap-2">
        {["PENDING", "APPROVED", "REJECTED", "CANCELLED", ""].map((value) => (
          <button
            key={value || "ALL"}
            type="button"
            onClick={() => setFilter(value)}
            className={[
              "rounded-md px-3 py-1.5 text-sm font-medium",
              filter === value ? "bg-stone-900 text-white" : "btn-secondary",
            ].join(" ")}
          >
            {value ? value.replaceAll("_", " ").toLowerCase() : "All"}
          </button>
        ))}
      </div>

      {loading ? <LoadingState label="Loading access requests..." /> : null}

      {!loading ? (
        <div className="flow-card overflow-hidden">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-stone-50 text-xs font-medium text-stone-500">
              <tr>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Assign role</th>
                <th className="px-4 py-3">Sites</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                    No access requests found.
                  </td>
                </tr>
              ) : (
                requests.map((entry) => {
                  const draft = reviewDrafts[entry.id];
                  const isPending = entry.status === "PENDING";

                  return (
                    <tr key={entry.id} className="border-t border-stone-200 align-top">
                      <td className="px-4 py-3 text-stone-600">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{entry.requester?.name || "—"}</p>
                        <p className="text-xs text-stone-500">{entry.requester?.email}</p>
                        <p className="mt-1 text-xs text-stone-500">
                          Current: {getRoleLabel(entry.requester?.role)}
                          {entry.requester?.status === "PENDING" ? " · account pending" : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {isPending && draft ? (
                          <RoleSelect
                            name={`approve-role-${entry.id}`}
                            value={draft.requestedRole}
                            onChange={(event) => {
                              const nextRole = event.target.value;
                              let nextSites = [];
                              if (isSiteScopedRole(nextRole)) {
                                nextSites =
                                  draft.requestedSiteIds.length > 0
                                    ? draft.requestedSiteIds
                                    : sites.map((site) => site.id);
                              }
                              updateReviewDraft(entry.id, {
                                requestedRole: nextRole,
                                requestedSiteIds: nextSites,
                              });
                            }}
                            roles={REGISTRATION_ROLES}
                            disabled={actingId === entry.id}
                          />
                        ) : (
                          <span className="font-medium">{getRoleLabel(entry.requestedRole)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {isPending && draft && isSiteScopedRole(draft.requestedRole) ? (
                          draft.requestedSiteIds?.length
                            ? siteNames(draft.requestedSiteIds)
                            : <span className="text-stone-500">No site assignment</span>
                        ) : (
                          siteNames(entry.requestedSiteIds)
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600">{entry.reason || "—"}</td>
                      <td className="px-4 py-3">
                        <StatusBadge value={entry.status} />
                        {entry.reviewNote ? (
                          <p className="mt-2 text-xs text-stone-500">{entry.reviewNote}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        {isPending ? (
                          <div className="flex min-w-[12rem] flex-col gap-2">
                            {draft && isSiteScopedRole(draft.requestedRole) ? (
                              <div className="rounded-md border border-stone-200 bg-stone-50 p-2">
                                <div className="mb-1.5 flex items-center justify-between gap-2">
                                  <p className="text-[11px] font-medium text-stone-500">
                                    Sites (optional)
                                  </p>
                                  {sites.length > 1 ? (
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        className="flow-link text-[11px]"
                                        disabled={actingId === entry.id}
                                        onClick={() =>
                                          updateReviewDraft(entry.id, {
                                            requestedSiteIds: sites.map((site) => site.id),
                                          })
                                        }
                                      >
                                        All
                                      </button>
                                      <button
                                        type="button"
                                        className="flow-link text-[11px] text-stone-500"
                                        disabled={actingId === entry.id}
                                        onClick={() =>
                                          updateReviewDraft(entry.id, { requestedSiteIds: [] })
                                        }
                                      >
                                        Clear
                                      </button>
                                    </div>
                                  ) : null}
                                </div>
                                {sites.length === 0 ? (
                                  <p className="text-xs text-stone-500">
                                    No sites yet. You can still approve this request.
                                  </p>
                                ) : (
                                  <div className="flex max-h-36 flex-col gap-1.5 overflow-y-auto">
                                    {sites.map((site) => (
                                      <label
                                        key={site.id}
                                        className="flex items-center gap-2 text-xs text-stone-700"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={draft.requestedSiteIds.includes(site.id)}
                                          disabled={actingId === entry.id}
                                          onChange={() => toggleReviewSite(entry.id, site.id)}
                                        />
                                        {site.name}
                                      </label>
                                    ))}
                                  </div>
                                )}
                                <p className="mt-1.5 text-xs text-stone-500">
                                  Approve only assigns the checked sites.
                                </p>
                              </div>
                            ) : null}
                            <input
                              type="text"
                              value={draft?.reviewNote || ""}
                              disabled={actingId === entry.id || !draft}
                              onChange={(event) =>
                                updateReviewDraft(entry.id, { reviewNote: event.target.value })
                              }
                              placeholder="Note (optional)"
                              className="rounded-md border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900 placeholder:text-stone-400"
                            />
                            <button
                              type="button"
                              onClick={() => handleReview(entry.id, "approve")}
                              disabled={actingId === entry.id || !draft}
                              className="btn-primary text-xs"
                            >
                              {actingId === entry.id ? "Working…" : "Approve"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview(entry.id, "reject")}
                              disabled={actingId === entry.id}
                              className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-500">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
