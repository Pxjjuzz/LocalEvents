import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { AuthShell } from "./AuthShell";
import { fieldClass, primaryButtonClass } from "../components/ui";

export function LoginPage() {
  const { user, login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) navigate(from, { replace: true });
  }, [user, from, navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await login(identifier, password);
      notify("Signed in.");
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Pick up where your saved list left off."
      lead="Sign in to save events, keep preferences, and see a ranking based on your own interests rather than a shared guest list."
      footer={
        <>
          New here?{" "}
          <Link to="/signup" className="font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <div>
          <label htmlFor="login-identifier" className="mb-1.5 block text-sm font-medium text-ink">
            Email or username
          </label>
          <input
            id="login-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            required
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            className={fieldClass()}
          />
        </div>
        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-ink">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={fieldClass()}
          />
        </div>

        {error ? (
          <p role="alert" className="rounded border border-accent/40 bg-accent/5 px-3 py-2 text-sm text-ink">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className={primaryButtonClass()}>
          {pending ? "Signing in" : "Sign in"}
        </button>

        <p className="text-xs leading-relaxed text-muted">
          Admin accounts are created from the command line, not through this form. There is no
          password reset email because the app sends no mail.
        </p>
      </form>
    </AuthShell>
  );
}
