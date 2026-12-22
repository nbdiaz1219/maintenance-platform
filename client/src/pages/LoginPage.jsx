import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import RoleSelect from "../components/RoleSelect.jsx";
import { REGISTRATION_ROLES } from "../lib/permissions.js";

export default function LoginPage() {
  const { login, register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    requestedRole: "REQUESTER",
    reason: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [version, setVersion] = useState("");

  useEffect(() => {
    api
      .get("/api/version")
      .then((response) => setVersion(response.data.version || ""))
      .catch(() => setVersion(""));
  }, []);

  if (isAuthenticated) {
    return <Navigate to={location.state?.from || "/"} replace />;
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      if (mode === "login") {
        await login(form.email, form.password);
        navigate(location.state?.from || "/");
        return;
      }

      const result = await register({
        email: form.email,
        password: form.password,
        name: form.name,
        requestedRole: form.requestedRole,
        reason: form.reason || undefined,
      });
      if (result.pendingApproval) {
        setSuccess(
          result.message ||
            "Your account is pending admin approval. An admin will assign your role and sites, then you can sign in.",
        );
        setMode("login");
        return;
      }

      navigate(location.state?.from || "/");
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        (err?.response?.status === 403
          ? "Your account is pending admin approval."
          : null) ||
        "Unable to sign in";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen justify-center bg-[#f4f4f1] px-4 py-10">
      <div className="flow-card my-auto flex w-full max-w-md max-h-[calc(100dvh-4rem)] flex-col p-8">
        <div className="shrink-0">
          <p className="kicker">EMAT Tracking Database</p>
          {version ? <p className="mt-1 text-xs text-stone-400">v{version}</p> : null}
          <h2 className="mt-4 text-xl font-semibold">{mode === "login" ? "Sign in" : "Request access"}</h2>
          <p className="mt-1 text-sm text-stone-500">
            {mode === "login"
              ? "Use your account after an admin has approved your access request."
              : "Submit a request. An admin approves it and assigns sites — no site selection needed here."}
          </p>

          <div className="mt-6 flex gap-1 rounded-md border border-stone-200 bg-stone-50 p-1">
            {["login", "register"].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setError("");
                  setSuccess("");
                }}
                className={[
                  "flex-1 rounded px-3 py-1.5 text-sm capitalize",
                  mode === value ? "bg-white font-medium text-stone-900" : "text-stone-500",
                ].join(" ")}
              >
                {value === "register" ? "Request access" : value}
              </button>
            ))}
          </div>
        </div>

        <form className="mt-6 flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit}>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
            {mode === "register" ? (
              <>
                <FormField label="Name" name="name" value={form.name} onChange={updateField} required />
                <RoleSelect
                  label="Requested role"
                  name="requestedRole"
                  value={form.requestedRole}
                  onChange={updateField}
                  roles={REGISTRATION_ROLES}
                  required
                />
                <FormField
                  label="Reason"
                  name="reason"
                  as="textarea"
                  value={form.reason}
                  onChange={updateField}
                  placeholder="Why do you need access?"
                />
              </>
            ) : null}
            <FormField
              label="Email"
              name="email"
              type="email"
              value={form.email}
              onChange={updateField}
              required
            />
            <FormField
              label="Password"
              name="password"
              type="password"
              value={form.password}
              onChange={updateField}
              required
            />
            {mode === "login" ? (
              <div className="-mt-2 text-right">
                <Link to="/forgot-password" className="flow-link text-sm">
                  Forgot password?
                </Link>
              </div>
            ) : null}
          </div>

          <div className="mt-4 shrink-0 space-y-3 border-t border-stone-200 pt-4">
            <ErrorBanner message={error} />
            {success ? <div className="notice">{success}</div> : null}

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : "Submit access request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
