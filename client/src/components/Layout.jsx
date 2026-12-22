import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const navItems = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/sites", label: "Sites" },
  { to: "/assets", label: "Assets" },
  { to: "/workorders", label: "Work Orders" },
  { to: "/greentagging", label: "Greentagging" },
  { to: "/inventory", label: "Inventory" },
  { to: "/sops", label: "Department SOPs" },
  { to: "/reports/hours", label: "Hours Report", permission: "time-entries:report" },
  { to: "/access/request", label: "Request Access" },
  { to: "/admin/users", label: "User Access", permission: "users:read" },
  { to: "/admin/access-requests", label: "Access Requests", permission: "access-requests:read" },
  { to: "/admin/audit", label: "Audit Log", permission: "audit:read" },
];

function navClassName({ isActive }) {
  return [
    "rounded-md px-2.5 py-1.5 text-sm",
    isActive ? "bg-stone-100 font-medium text-stone-900" : "text-stone-600 hover:bg-stone-50 hover:text-stone-900",
  ].join(" ");
}

export default function Layout() {
  const { user, logout, can, roleLabel } = useAuth();
  const [version, setVersion] = useState("");

  useEffect(() => {
    api
      .get("/api/version")
      .then((response) => setVersion(response.data.version || ""))
      .catch(() => setVersion(""));
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f4f1] text-stone-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="flex shrink-0 flex-col border-b border-stone-200 bg-white px-5 py-6 lg:w-56 lg:border-b-0 lg:border-r">
          <div className="mb-8">
            <p className="kicker">EMAT</p>
            <h1 className="mt-1 text-base font-semibold">Navy Sustainment</h1>
            {version ? <p className="mt-1 text-xs text-stone-400">v{version}</p> : null}
          </div>

          <nav className="flex flex-col gap-0.5">
            {navItems
              .filter((item) => !item.permission || can(item.permission))
              .map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={navClassName}>
                  {item.label}
                </NavLink>
              ))}
          </nav>

          <div className="mt-8 border-t border-stone-200 pt-4 lg:mt-auto">
            <p className="text-sm font-medium">{user?.name || user?.email}</p>
            <p className="mt-0.5 text-xs text-stone-500">{roleLabel}</p>
            <button type="button" onClick={logout} className="btn-secondary mt-4 w-full">
              Sign out
            </button>
          </div>
        </aside>

        <main className="flex-1 px-5 py-8 lg:px-10">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
