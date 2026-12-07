import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { AuthShell } from "./AuthShell";
import { fieldClass, primaryButtonClass } from "../components/ui";

const checks = [
  { id: "length", label: "At least 10 characters", test: (value: string) => value.length >= 10 },
  { id: "letter", label: "One letter", test: (value: string) => /[A-Za-z]/.test(value) },
  { id: "number", label: "One number", test: (value: string) => /\d/.test(value) },
];

export function SignupPage() {
  const { user, signup } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) navigate("/onboarding", { replace: true });
  }, [user, navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await signup({ email, username, displayName, password });
      notify("Account created. Add a few interests next.");
      navigate("/onboarding", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Create an account"
      title="A local account, not a cloud profile."
      lead="Your email and interests stay in the SQLite file on this machine. Nothing is synced, and no model reads your profile."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <div>
          <label htmlFor="signup-email" className="mb-1.5 block text-sm font-medium text-ink">
            Email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={fieldClass()}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="signup-username" className="mb-1.5 block text-sm font-medium text-ink">
              Username
            </label>
            <input
              id="signup-username"
              name="username"
              type="text"
              autoComplete="username"
              required
              minLength={3}
              maxLength={30}
              pattern="[A-Za-z0-9_]+"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className={fieldClass()}
              aria-describedby="username-hint"
            />
            <p id="username-hint" className="mt-1 text-[0.7rem] text-muted">
              Letters, numbers and underscores.
            </p>
          </div>
          <div>
            <label htmlFor="signup-name" className="mb-1.5 block text-sm font-medium text-ink">
              Display name
            </label>
            <input
              id="signup-name"
              name="displayName"
              type="text"
              autoComplete="name"
              required
              maxLength={60}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className={fieldClass()}
            />
          </div>
        </div>
        <div>
          <label htmlFor="signup-password" className="mb-1.5 block text-sm font-medium text-ink">
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={fieldClass()}
            aria-describedby="password-rules"
          />
          <ul id="password-rules" className="mt-2 grid gap-1 text-[0.7rem]">
            {checks.map((check) => {
              const passed = check.test(password);
              return (
                <li key={check.id} className={passed ? "text-verified" : "text-muted"}>
                  {passed ? "Met:" : "Needs:"} {check.label}
                </li>
              );
            })}
          </ul>
        </div>

        {error ? (
          <p role="alert" className="rounded border border-accent/40 bg-accent/5 px-3 py-2 text-sm text-ink">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className={primaryButtonClass()}>
          {pending ? "Creating account" : "Create account"}
        </button>

        <p className="text-xs leading-relaxed text-muted">
          By creating an account you accept that this is a demonstration app. Do not reuse an
          important password.
        </p>
      </form>
    </AuthShell>
  );
}
