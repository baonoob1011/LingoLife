import { useEffect } from "react";
import { Loader2, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { usePortalTheme } from "@/hooks/usePortalTheme";
import { useAuthStore } from "./authStore";
import {
  AuthCityShowcase,
  AuthMobileCityBanner,
} from "./components/AuthCityShowcase";
import { CharacterSetupView } from "./views/CharacterSetupView";
import { ForgotPasswordView } from "./views/ForgotPasswordView";
import { LoginView } from "./views/LoginView";
import { RegisterView } from "./views/RegisterView";
import { ResetPasswordView } from "./views/ResetPasswordView";
import { VerifyEmailView } from "./views/VerifyEmailView";
import "./auth.css";

export function AuthScreens() {
  const view = useAuthStore((s) => s.view);
  const status = useAuthStore((s) => s.status);
  const sessionError = useAuthStore((s) => s.sessionError);
  const initialize = useAuthStore((s) => s.initialize);
  const retryInitialize = useAuthStore((s) => s.retryInitialize);
  const setView = useAuthStore((s) => s.setView);
  const { theme, toggleTheme } = usePortalTheme();

  const initialized = status !== "initializing";

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const isWide = view === "character";

  return (
    <main className="auth-portal-root grid min-h-screen w-full grid-cols-1 bg-background text-foreground lg:grid-cols-[55fr_45fr] lg:p-3.5">
      {/* Left 55% — Immersive 3D Diorama & Brand Storytelling */}
      <AuthCityShowcase />

      {/* Right 45% — Clean, High-Hierarchy Authentication Column */}
      <section className="relative flex min-h-screen flex-col justify-between px-6 py-6 sm:px-10 lg:min-h-[calc(100vh-1.75rem)] lg:px-12 lg:py-7 xl:px-16">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:invisible">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-xs font-bold text-white shadow-xs">
              LL
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              LifeLingo
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="size-9 cursor-pointer rounded-xl border-border/80 bg-card/60 transition-transform duration-150 hover:bg-muted active:scale-95"
          >
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </header>

        <div
          key={initialized ? view : "booting"}
          className={cn(
            "auth-form-enter mx-auto my-auto flex w-full flex-col gap-6 py-8",
            isWide ? "max-w-lg" : "max-w-[400px]",
          )}
        >
          <AuthMobileCityBanner />

          {!initialized ? (
            <div
              className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-8 text-center"
              aria-busy={!sessionError}
              role={sessionError ? "alert" : "status"}
            >
              {sessionError ? (
                <>
                  <div className="flex flex-col gap-1">
                    <h1 className="text-base font-semibold text-foreground">
                      Session check unavailable
                    </h1>
                    <p className="text-xs text-muted-foreground">
                      {sessionError}
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void retryInitialize()}
                    >
                      Retry
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        useAuthStore.setState({
                          status: "unauthenticated",
                          initialized: true,
                          authenticated: false,
                          sessionError: null,
                        });
                        setView("login");
                      }}
                    >
                      Sign in manually
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <Loader2
                    className="size-5 animate-spin text-primary"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1">
                    <h1 className="text-base font-semibold text-foreground">
                      Connecting to Maple Street
                    </h1>
                    <p className="text-xs text-muted-foreground">
                      Restoring your active session...
                    </p>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              {view === "login" && <LoginView />}
              {view === "register" && <RegisterView />}
              {view === "verify-email" && <VerifyEmailView />}
              {view === "forgot-password" && <ForgotPasswordView />}
              {view === "reset-password" && <ResetPasswordView />}
              {view === "character" && <CharacterSetupView />}
            </>
          )}
        </div>

        <footer className="flex items-center justify-between text-xs text-muted-foreground/80">
          <span>LifeLingo</span>
          <span>Secured by AWS Cognito</span>
        </footer>
      </section>
    </main>
  );
}
