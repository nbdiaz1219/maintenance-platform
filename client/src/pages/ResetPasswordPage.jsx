import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";
import LoadingState from "../components/LoadingState.jsx";

export default function ResetPasswordPage() {
  const { token } = useParams();
  const { completePasswordReset, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ password: "", confirmPassword: "" });

  useEffect(() => {
    let cancelled = false;
    async function loadPreview() {
      setLoading(true);
      setError("");
      try {
        const response = await api.get(`/api/auth/password-reset/${token}`);
        if (!cancelled) setPreview(response.data);
      } catch (err) {
        if (!cancelled) {
          setPreview(null);
          setError(getErrorMessage(err, "This reset link is invalid or expired"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPreview();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await completePasswordReset(token, form.password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reset password"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f4f1] px-4 py-10">
      <div className="flow-card w-full max-w-md p-8">
        <p className="kicker">EMAT</p>
        <h1 className="mt-2 text-xl font-semibold">Choose a new password</h1>
        {loading ? <LoadingState label="Checking reset link..." /> : null}
        <ErrorBanner message={error} />
        {!loading && preview ? (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <p className="text-sm text-stone-600">
              Resetting password for <span className="font-medium">{preview.email}</span>
            </p>
            <FormField
              label="New password"
              name="password"
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <FormField
              label="Confirm password"
              name="confirmPassword"
              type="password"
              required
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            />
            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? "Saving..." : "Update password"}
            </button>
          </form>
        ) : null}
        {!loading && !preview ? (
          <p className="mt-4 text-sm text-stone-600">
            <Link to="/forgot-password" className="flow-link">
              Request a new reset link
            </Link>
            {" · "}
            <Link to="/login" className="flow-link">
              Sign in
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
