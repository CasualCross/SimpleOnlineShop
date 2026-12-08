import { useState, type FormEvent } from "react";
import {
  loginAccount,
  registerAccount,
  saveAuthSession,
  type AuthResponse,
} from "../api/authApi";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (auth: AuthResponse) => void;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setError(null);
    setPassword("");
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const auth =
        mode === "register"
          ? await registerAccount({
              displayName: displayName.trim(),
              email: email.trim(),
              password,
            })
          : await loginAccount({
              email: email.trim(),
              password,
            });

      saveAuthSession(auth);
      setDisplayName("");
      setEmail("");
      setPassword("");
      onSuccess(auth);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={mode === "login" ? "Sign in" : "Register"}
    >
      <section className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-top-bar">
          <h2 className="modal-title">
            {mode === "login" ? "Sign In" : "Create Account"}
          </h2>
          <button
            type="button"
            className="btn modal-close-btn"
            onClick={handleClose}
            aria-label="Close sign in dialog"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "register" && (
            <div className="form-field">
              <label htmlFor="auth-display-name">Display Name</label>
              <input
                id="auth-display-name"
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your display name"
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              required
              maxLength={255}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="form-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              maxLength={100}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
            />
          </div>

          {error && <p className="auth-error">{error}</p>}

          <div className="modal-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Register"}
            </button>

            <button
              type="button"
              className="btn"
              onClick={() => {
                setError(null);
                setMode((prev) => (prev === "login" ? "register" : "login"));
              }}
            >
              {mode === "login"
                ? "Need an account? Register"
                : "Already have an account? Sign in"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}