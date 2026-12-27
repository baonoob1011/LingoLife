import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../infrastructure/apiClient";
import { authService } from "./authService";
import { isAdminUser, useAuthStore } from "./authStore";
import "./auth.css";

const AVATAR_SWATCH: Record<string, string> = {
  EXPLORER_CLASSIC: "#ef7141",
  MAPLE_BARISTA: "#8b5a3c",
  CITY_STUDENT: "#4f86c6",
  PARK_RUNNER: "#49a890",
  CINEMA_BUFF: "#91579d",
  GARDEN_ARTIST: "#d4a338",
};

function formatError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.errors.length > 0) {
      return err.errors.map((e) => `${e.field}: ${e.message}`).join(" • ");
    }
    return err.message;
  }
  return err instanceof Error
    ? err.message
    : "Something went wrong. Please try again.";
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={id}>
        {label}
      </label>
      <div className="auth-input-wrap">
        <input
          id={id}
          className="auth-input auth-input--with-toggle"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required
          minLength={8}
        />
        <button
          type="button"
          className="auth-toggle-btn"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

function BrandHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="auth-brand">
      <div className="auth-brand-badge" aria-hidden="true">
        LL
      </div>
      <div>
        <h1 className="auth-title">{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
      </div>
    </div>
  );
}

export function AuthScreens() {
  const view = useAuthStore((s) => s.view);
  const initialized = useAuthStore((s) => s.initialized);
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (!initialized) {
    return (
      <main className="auth-shell">
        <section className="auth-card" aria-busy="true">
          <BrandHeader
            title="LifeLingo City"
            subtitle="Checking your session..."
          />
        </section>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      {view === "login" && <LoginCard />}
      {view === "register" && <RegisterCard />}
      {view === "verify-email" && <VerifyEmailCard />}
      {view === "forgot-password" && <ForgotPasswordCard />}
      {view === "reset-password" && <ResetPasswordCard />}
      {view === "character" && <CharacterSetupCard />}
    </main>
  );
}

function LoginCard() {
  const setView = useAuthStore((s) => s.setView);
  const completeLogin = useAuthStore((s) => s.completeLogin);
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [identifier, setIdentifier] = useState(pendingEmail);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const token = await authService.login({
        identifier: identifier.trim(),
        password,
      });
      await completeLogin(token.accessToken);
    } catch (err) {
      const msg = formatError(err);
      setError(msg);
      if (
        err instanceof ApiError &&
        err.status === 403 &&
        msg.toLowerCase().includes("confirm")
      ) {
        setView("verify-email", identifier.trim());
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <BrandHeader
        title="Welcome back"
        subtitle="Sign in to explore Maple Street with other learners"
      />
      <form className="auth-form" onSubmit={onSubmit}>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            {error}
          </div>
        )}
        <div className="auth-field">
          <label className="auth-label" htmlFor="login-email">
            Email or username
          </label>
          <input
            id="login-email"
            className="auth-input"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            placeholder="you@example.com or username"
            required
          />
        </div>
        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="Enter your password"
        />
        <button
          type="submit"
          className="auth-btn auth-btn--primary"
          disabled={submitting}
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <div className="auth-links">
        <button
          type="button"
          className="auth-link"
          onClick={() => setView("register")}
        >
          Create an account
        </button>
        <button
          type="button"
          className="auth-link"
          onClick={() => setView("forgot-password", identifier)}
        >
          Forgot password?
        </button>
      </div>
    </section>
  );
}

function RegisterCard() {
  const setView = useAuthStore((s) => s.setView);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await authService.register({
        email: email.trim(),
        password,
        displayName: displayName.trim(),
      });
      if (res.verificationRequired) {
        setView("verify-email", res.email);
      } else {
        setView("login", res.email);
      }
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <BrandHeader
        title="Join LifeLingo"
        subtitle="Create your account and claim your Maple Street character"
      />
      <form className="auth-form" onSubmit={onSubmit}>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            {error}
          </div>
        )}
        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-name">
            Display name
          </label>
          <input
            id="reg-name"
            className="auth-input"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="How other players see you"
            required
            minLength={2}
            maxLength={60}
          />
        </div>
        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-email">
            Email address
          </label>
          <input
            id="reg-email"
            className="auth-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>
        <PasswordInput
          id="reg-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          placeholder="At least 8 characters"
        />
        <PasswordInput
          id="reg-confirm"
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          placeholder="Re-enter your password"
        />
        <button
          type="submit"
          className="auth-btn auth-btn--primary"
          disabled={submitting}
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>
      <div className="auth-links">
        <button
          type="button"
          className="auth-link"
          onClick={() => setView("login")}
        >
          Already have an account? Sign in
        </button>
      </div>
    </section>
  );
}

function VerifyEmailCard() {
  const setView = useAuthStore((s) => s.setView);
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [email, setEmail] = useState(pendingEmail);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      await authService.verifyEmail({ email: email.trim(), code: code.trim() });
      setView("login", email.trim());
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function onResend() {
    if (resending || !email.trim()) return;
    setError("");
    setNotice("");
    setResending(true);
    try {
      await authService.resendVerification(email.trim());
      setNotice("A new verification code has been sent to your email.");
    } catch (err) {
      setError(formatError(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <section className="auth-card">
      <BrandHeader
        title="Verify your email"
        subtitle="Enter the verification code sent to your inbox"
      />
      <form className="auth-form" onSubmit={onSubmit}>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="auth-alert auth-alert--success" role="status">
            {notice}
          </div>
        )}
        <div className="auth-field">
          <label className="auth-label" htmlFor="verify-email">
            Email address
          </label>
          <input
            id="verify-email"
            className="auth-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="auth-field">
          <label className="auth-label" htmlFor="verify-code">
            Verification code
          </label>
          <input
            id="verify-code"
            className="auth-input"
            type="text"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="6-digit code"
            required
            minLength={4}
            maxLength={12}
          />
        </div>
        <button
          type="submit"
          className="auth-btn auth-btn--primary"
          disabled={submitting}
        >
          {submitting ? "Verifying..." : "Verify email"}
        </button>
      </form>
      <div className="auth-links">
        <button
          type="button"
          className="auth-link"
          disabled={resending}
          onClick={onResend}
        >
          {resending ? "Sending..." : "Resend verification code"}
        </button>
        <button
          type="button"
          className="auth-link"
          onClick={() => setView("login", email)}
        >
          Back to sign in
        </button>
      </div>
    </section>
  );
}

function ForgotPasswordCard() {
  const setView = useAuthStore((s) => s.setView);
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [email, setEmail] = useState(pendingEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setView("reset-password", email.trim());
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <BrandHeader
        title="Forgot password"
        subtitle="We will send a password reset code to your email"
      />
      <form className="auth-form" onSubmit={onSubmit}>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            {error}
          </div>
        )}
        <div className="auth-field">
          <label className="auth-label" htmlFor="forgot-email">
            Email address
          </label>
          <input
            id="forgot-email"
            className="auth-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <button
          type="submit"
          className="auth-btn auth-btn--primary"
          disabled={submitting}
        >
          {submitting ? "Sending code..." : "Send reset code"}
        </button>
      </form>
      <div className="auth-links">
        <button
          type="button"
          className="auth-link"
          onClick={() => setView("login", email)}
        >
          Back to sign in
        </button>
      </div>
    </section>
  );
}

function ResetPasswordCard() {
  const setView = useAuthStore((s) => s.setView);
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [email, setEmail] = useState(pendingEmail);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      await authService.resetPassword({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });
      setView("login", email.trim());
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <BrandHeader
        title="Reset password"
        subtitle="Enter the code from your email and choose a new password"
      />
      <form className="auth-form" onSubmit={onSubmit}>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            {error}
          </div>
        )}
        <div className="auth-field">
          <label className="auth-label" htmlFor="reset-email">
            Email address
          </label>
          <input
            id="reset-email"
            className="auth-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="auth-field">
          <label className="auth-label" htmlFor="reset-code">
            Reset code
          </label>
          <input
            id="reset-code"
            className="auth-input"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </div>
        <PasswordInput
          id="reset-password"
          label="New password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          placeholder="At least 8 characters"
        />
        <button
          type="submit"
          className="auth-btn auth-btn--primary"
          disabled={submitting}
        >
          {submitting ? "Updating password..." : "Reset password"}
        </button>
      </form>
      <div className="auth-links">
        <button
          type="button"
          className="auth-link"
          onClick={() => setView("login", email)}
        >
          Back to sign in
        </button>
      </div>
    </section>
  );
}

function CharacterSetupCard() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const avatars = useAuthStore((s) => s.avatars);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const enterWorld = useAuthStore((s) => s.enterWorld);
  const openAdminDashboard = useAuthStore((s) => s.openAdminDashboard);
  const logout = useAuthStore((s) => s.logout);

  const [characterName, setCharacterName] = useState(
    bootstrap?.profile.characterName ?? "",
  );
  const [selectedAvatarId, setSelectedAvatarId] = useState<number | undefined>(
    bootstrap?.profile.avatar?.id ?? avatars[0]?.id,
  );
  const [saving, setSaving] = useState(false);
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!bootstrap) return null;

  async function onSave() {
    if (saving) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await updateProfile({
        characterName: characterName.trim() || undefined,
        avatarId: selectedAvatarId,
      });
      setNotice("Character appearance saved.");
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSaving(false);
    }
  }

  async function onEnterWorld() {
    if (entering) return;
    setError("");
    setEntering(true);
    try {
      const trimmed = characterName.trim();
      const changed =
        (trimmed && trimmed !== bootstrap?.profile.characterName) ||
        (selectedAvatarId &&
          selectedAvatarId !== bootstrap?.profile.avatar?.id);
      if (changed) {
        await updateProfile({
          characterName: trimmed || undefined,
          avatarId: selectedAvatarId,
        });
      }
      await enterWorld();
    } catch (err) {
      setError(formatError(err));
      setEntering(false);
    }
  }

  return (
    <section className="auth-card auth-card--wide">
      <BrandHeader
        title="Ready for Maple Street"
        subtitle={`Signed in as ${bootstrap.email}`}
      />
      <div className="character-meta">
        <span className="character-pill">
          Level {bootstrap.profile.englishLevel}
        </span>
        <span className="character-pill">{bootstrap.profile.totalXp} XP</span>
        <span className="character-pill">
          Last scene: {bootstrap.checkpoint.sceneCode}
        </span>
      </div>

      <div className="auth-form">
        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="auth-alert auth-alert--success" role="status">
            {notice}
          </div>
        )}
        <div className="auth-field">
          <label className="auth-label" htmlFor="character-name">
            Character name
          </label>
          <input
            id="character-name"
            className="auth-input"
            type="text"
            value={characterName}
            onChange={(e) => setCharacterName(e.target.value)}
            minLength={2}
            maxLength={40}
          />
        </div>

        <div className="auth-field">
          <span className="auth-label">Choose your 3D avatar</span>
          <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
            {avatars.map((avatar) => {
              const selected = avatar.id === selectedAvatarId;
              return (
                <button
                  key={avatar.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`avatar-card ${selected ? "avatar-card--selected" : ""}`}
                  onClick={() => setSelectedAvatarId(avatar.id)}
                >
                  <span
                    className="avatar-swatch"
                    style={{
                      backgroundColor: AVATAR_SWATCH[avatar.code] ?? "#ef7141",
                    }}
                    aria-hidden="true"
                  />
                  <span className="avatar-name">{avatar.name}</span>
                  {avatar.description && (
                    <span className="avatar-desc">{avatar.description}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="character-actions">
          <button
            type="button"
            className="auth-btn auth-btn--primary"
            disabled={entering || saving}
            onClick={onEnterWorld}
          >
            {entering ? "Entering World..." : "Enter World"}
          </button>
          <button
            type="button"
            className="auth-btn auth-btn--secondary"
            disabled={saving || entering}
            onClick={onSave}
          >
            {saving ? "Saving..." : "Save Character"}
          </button>
          {isAdminUser(bootstrap) && (
            <button
              type="button"
              className="auth-btn auth-btn--secondary"
              disabled={entering}
              onClick={openAdminDashboard}
            >
              Admin Console
            </button>
          )}
          <button
            type="button"
            className="auth-btn auth-btn--secondary"
            disabled={entering}
            onClick={() => void logout()}
          >
            Sign out
          </button>
        </div>
      </div>
    </section>
  );
}
