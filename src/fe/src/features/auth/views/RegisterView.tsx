import { useMemo, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { authService } from "../authService";
import { useAuthStore } from "../authStore";
import {
  AUTH_INPUT_CLASS,
  AuthFieldError,
  AuthPasswordField,
  computePasswordScore,
  formatAuthError,
  isValidEmailFormat,
} from "../components/AuthFormControls";

export function RegisterView() {
  const setView = useAuthStore((s) => s.setView);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({
    displayName: false,
    email: false,
    password: false,
    confirm: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const strength = useMemo(() => computePasswordScore(password), [password]);
  const displayNameError =
    touched.displayName && displayName.trim().length < 2
      ? "Display name must be at least 2 characters."
      : "";
  const emailError =
    touched.email && !isValidEmailFormat(email)
      ? "Enter a valid email address."
      : "";
  const passwordError =
    touched.password && password.length < 8 ? "Use at least 8 characters." : "";
  const mismatch = confirm.length > 0 && password !== confirm;
  const confirmError = mismatch
    ? "Passwords do not match."
    : touched.confirm && !confirm
      ? "Confirm your password."
      : "";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setTouched({
      displayName: true,
      email: true,
      password: true,
      confirm: true,
    });
    if (
      displayName.trim().length < 2 ||
      !isValidEmailFormat(email) ||
      password.length < 8 ||
      password !== confirm
    ) {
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
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.028em] text-foreground">
          Create your account
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Claim your character and start exploring Maple Street.
        </p>
      </div>

      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {error && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="reg-name"
            className="text-[13px] font-medium text-foreground/90"
          >
            Display name
          </Label>
          <Input
            id="reg-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, displayName: true }))}
            placeholder="How other learners see you"
            required
            minLength={2}
            maxLength={60}
            aria-invalid={Boolean(displayNameError)}
            aria-describedby={displayNameError ? "reg-name-error" : undefined}
            className={AUTH_INPUT_CLASS}
          />
          <AuthFieldError id="reg-name-error" message={displayNameError} />
        </div>

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="reg-email"
            className="text-[13px] font-medium text-foreground/90"
          >
            Email address
          </Label>
          <Input
            id="reg-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            autoComplete="email"
            placeholder="you@example.com"
            required
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "reg-email-error" : undefined}
            className={AUTH_INPUT_CLASS}
          />
          <AuthFieldError id="reg-email-error" message={emailError} />
        </div>

        <div className="flex flex-col gap-2">
          <AuthPasswordField
            id="reg-password"
            label="Password"
            value={password}
            onChange={setPassword}
            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            error={passwordError}
          />
          {password.length > 0 && (
            <div className="flex items-center gap-2.5" aria-live="polite">
              <div className="grid flex-1 grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={cn(
                      "h-1.5 rounded-full transition-colors duration-200",
                      step <= strength.score
                        ? strength.score <= 1
                          ? "bg-destructive"
                          : strength.score === 2
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        : "bg-muted",
                    )}
                  />
                ))}
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {strength.label}
              </span>
            </div>
          )}
        </div>

        <AuthPasswordField
          id="reg-confirm"
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          error={confirmError}
        />

        <Button
          type="submit"
          size="lg"
          disabled={submitting || mismatch}
          className="auth-primary-cta group mt-1 h-11 w-full cursor-pointer rounded-xl text-sm font-medium"
        >
          {submitting ? (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              Create account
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
          Already have an account?{" "}
          <button
            type="button"
            onClick={() => setView("login")}
            className="cursor-pointer font-medium text-primary underline-offset-4 transition-colors hover:underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
