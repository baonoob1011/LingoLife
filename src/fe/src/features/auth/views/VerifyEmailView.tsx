import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "../authService";
import { useAuthStore } from "../authStore";
import {
  AUTH_INPUT_CLASS,
  formatAuthError,
} from "../components/AuthFormControls";

export function VerifyEmailView() {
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
      setError(formatAuthError(err));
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
      setError(formatAuthError(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.028em] text-foreground">
          Verify your email
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Enter the confirmation code sent to your inbox to activate your
          account.
        </p>
      </div>

      <form className="flex flex-col gap-5" onSubmit={onSubmit}>
        {error && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {notice && (
          <Alert className="rounded-xl">
            <CheckCircle2 className="text-emerald-500" />
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="verify-email"
            className="text-[13px] font-medium text-foreground/90"
          >
            Email address
          </Label>
          <Input
            id="verify-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="verify-code"
            className="text-[13px] font-medium text-foreground/90"
          >
            Verification code
          </Label>
          <Input
            id="verify-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="000000"
            required
            minLength={4}
            maxLength={12}
            className={cn(
              AUTH_INPUT_CLASS,
              "h-12 text-center font-mono text-lg tracking-[0.28em]",
            )}
          />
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
              Verifying...
            </>
          ) : (
            "Verify email"
          )}
        </Button>
      </form>

      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          disabled={resending}
          onClick={onResend}
          className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"
        >
          {resending ? "Sending..." : "Resend code"}
        </button>
        <button
          type="button"
          onClick={() => setView("login", email)}
          className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to sign in
        </button>
      </div>
    </div>
  );
}
