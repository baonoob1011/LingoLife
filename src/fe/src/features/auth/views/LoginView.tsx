import { useRef, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ApiError } from "@/infrastructure/apiClient";
import { authService } from "../authService";
import { useAuthStore } from "../authStore";
import {
  AUTH_INPUT_CLASS,
  AuthFieldError,
  AuthPasswordField,
  formatAuthError,
} from "../components/AuthFormControls";

export function LoginView() {
  const setView = useAuthStore((s) => s.setView);
  const completeLogin = useAuthStore((s) => s.completeLogin);
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [identifier, setIdentifier] = useState(pendingEmail);
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({
    identifier: false,
    password: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const alertRef = useRef<HTMLDivElement>(null);

  const identifierError =
    touched.identifier && !identifier.trim()
      ? "Enter your email or username."
      : "";
  const passwordError =
    touched.password && password.length < 8
      ? "Password must be at least 8 characters."
      : "";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setTouched({ identifier: true, password: true });
    if (!identifier.trim() || password.length < 8) return;

    setError("");
    setSubmitting(true);
    try {
      const token = await authService.login({
        identifier: identifier.trim(),
        password,
      });
      await completeLogin(token.accessToken);
    } catch (err) {
      const msg = formatAuthError(err);
      setError(msg);
      requestAnimationFrame(() => alertRef.current?.focus());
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
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.028em] text-foreground">
          Welcome back
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Sign in to continue your English journey across Maple Street.
        </p>
      </div>

      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        {error && (
          <Alert
            ref={alertRef}
            tabIndex={-1}
            variant="destructive"
            className="rounded-xl"
          >
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="login-email"
            className="text-[13px] font-medium text-foreground/90"
          >
            Email or username
          </Label>
          <Input
            id="login-email"
            type="text"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (error) setError("");
            }}
            onBlur={() => setTouched((t) => ({ ...t, identifier: true }))}
            autoComplete="username"
            placeholder="you@example.com"
            required
            aria-invalid={Boolean(identifierError)}
            aria-describedby={identifierError ? "login-email-error" : undefined}
            className={AUTH_INPUT_CLASS}
          />
          <AuthFieldError id="login-email-error" message={identifierError} />
        </div>

        <AuthPasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={(val) => {
            setPassword(val);
            if (error) setError("");
          }}
          onBlur={() => setTouched((t) => ({ ...t, password: true }))}
          autoComplete="current-password"
          placeholder="Enter your password"
          error={passwordError}
          labelAction={
            <button
              type="button"
              onClick={() => setView("forgot-password", identifier)}
              className="cursor-pointer text-xs font-medium text-muted-foreground transition-colors duration-150 hover:text-primary focus-visible:underline focus-visible:outline-none"
            >
              Forgot password?
            </button>
          }
        />

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="auth-primary-cta group mt-1 h-11 w-full cursor-pointer rounded-xl text-sm font-medium"
        >
          {submitting ? (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight
                data-icon="inline-end"
                className="transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </>
          )}
        </Button>
      </form>

      <div className="flex flex-col gap-5">
        <Separator />
        <p className="text-center text-sm text-muted-foreground">
          New to LifeLingo?{" "}
          <button
            type="button"
            onClick={() => setView("register")}
            className="cursor-pointer font-medium text-primary underline-offset-4 transition-colors hover:underline"
          >
            Create an account
          </button>
        </p>
      </div>
    </div>
  );
}
