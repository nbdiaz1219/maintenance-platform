import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { api, getErrorMessage } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FormField from "../components/FormField.jsx";

export default function ForgotPasswordPage() {
  const { isAuthenticated } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const response = await api.post("/api/auth/password-reset", { email });
      setSuccess(
        response.data.message ||
          "If an account exists for that email, a password reset link has been sent.",
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to request password reset"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f4f1] px-4 py-10">
      <div className="flow-card w-full max-w-md p-8">
        <p className="kicker">EMAT</p>
        <h1 className="mt-2 text-xl font-semibold">Forgot password</h1>
        <p className="mt-2 text-sm text-stone-500">
          Enter your email and we&apos;ll send a reset link if an active account exists. If mail isn&apos;t
          working on the server, you&apos;ll see an error instead of a fake success — ask an admin to run{" "}
          <code className="text-stone-700">npm run user:reset-link -- --railway you@company.com</code>.
        </p>
        <ErrorBanner message={error} />
        {success ? <div className="notice mt-4">{success}</div> : null}
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <FormField
            label="Email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            {submitting ? "Sending..." : "Send reset link"}
          </button>
        </form>
        <p className="mt-6 text-sm">
          <Link to="/login" className="flow-link">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
