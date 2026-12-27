import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "../authService";
import { useAuthStore } from "../authStore";
import {
  AUTH_INPUT_CLASS,
  AuthFieldError,
  formatAuthError,
  isValidEmailFormat,
} from "../components/AuthFormControls";

export function ForgotPasswordView() {
  const setView = useAuthStore((s) => s.setView);
  const pendingEmail = useAuthStore((s) => s.pendingEmail);
  const [email, setEmail] = useState(pendingEmail);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const emailError =
    touched && !isValidEmailFormat(email) ? "Enter a valid email address." : "";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setTouched(true);
    if (!isValidEmailFormat(email)) return;

    setError("");
    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setView("reset-password", email.trim());
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.028em] text-foreground">
          Reset your password
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Enter the email linked to your account and we will send you a reset
          code.
        </p>
      </div>

      <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        {error && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="forgot-email"
            className="text-[13px] font-medium text-foreground/90"
          >
            Email address
          </Label>
          <Input
            id="forgot-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched(true)}
            autoComplete="email"
            placeholder="you@example.com"
            required
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "forgot-email-error" : undefined}
            className={AUTH_INPUT_CLASS}
          />
          <AuthFieldError id="forgot-email-error" message={emailError} />
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="auth-primary-cta h-11 w-full cursor-pointer rounded-xl text-sm font-medium"
        >
          {submitting ? (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" />
              Sending code...
            </>
          ) : (
            "Send reset code"
          )}
        </Button>
      </form>

      <button
        type="button"
        onClick={() => setView("login", email)}
        className="inline-flex w-fit cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to sign in
      </button>
    </div>
  );
}
