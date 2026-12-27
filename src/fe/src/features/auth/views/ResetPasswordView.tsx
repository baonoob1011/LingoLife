import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "../authService";
import { useAuthStore } from "../authStore";
import {
  AUTH_INPUT_CLASS,
  AuthPasswordField,
  formatAuthError,
} from "../components/AuthFormControls";

export function ResetPasswordView() {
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
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.028em] text-foreground">
          Choose a new password
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Enter the code from your email along with your new password.
        </p>
      </div>

      <form className="flex flex-col gap-5" onSubmit={onSubmit}>
        {error && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="reset-email"
            className="text-[13px] font-medium text-foreground/90"
          >
            Email address
          </Label>
          <Input
            id="reset-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label
            htmlFor="reset-code"
            className="text-[13px] font-medium text-foreground/90"
          >
            Reset code
          </Label>
          <Input
            id="reset-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="000000"
            required
            className={cn(AUTH_INPUT_CLASS, "font-mono tracking-[0.2em]")}
          />
        </div>

        <AuthPasswordField
          id="reset-password"
          label="New password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          placeholder="At least 8 characters"
        />

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="auth-primary-cta h-11 w-full cursor-pointer rounded-xl text-sm font-medium"
        >
          {submitting ? (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" />
              Updating password...
            </>
          ) : (
            "Update password"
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
