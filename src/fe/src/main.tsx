import "./styles/shadcn.css";
import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  AuthScreens,
  isAdminUser,
  useAuthStore,
  type WorldEnterDto,
} from "./features/auth";
import { loadWorldBuildings, WORLD_CODE } from "./features/world";
import { ApiError } from "./infrastructure/apiClient";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const WorldApp = lazy(() => import("./WorldApp"));
const CharacterStudio = lazy(() =>
  import("./features/character").then((mod) => ({
    default: mod.CharacterStudio,
  })),
);
const AdminDashboard = lazy(() =>
  import("./features/admin").then((mod) => ({ default: mod.AdminDashboard })),
);

function LoadedWorld({ worldEnter }: { worldEnter: WorldEnterDto }) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [errorDetail, setErrorDetail] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [reloadRequired, setReloadRequired] = useState(false);

  useEffect(() => {
    let active = true;
    setState("loading");
    setSessionExpired(false);
    setReloadRequired(false);
    Promise.allSettled([
      loadWorldBuildings(),
      import("./engine/buildingCatalog"),
    ]).then(([buildingsResult, catalogResult]) => {
      if (!active) return;
      if (buildingsResult.status === "rejected") {
        const error: unknown = buildingsResult.reason;
        const expired = error instanceof ApiError && error.status === 401;
        setSessionExpired(expired);
        setErrorDetail(
          expired
            ? "Your session expired. Please sign in again."
            : error instanceof ApiError
              ? `Building request failed (${error.status}). Please retry.`
              : "Could not connect to the building server. Please retry.",
        );
        setState("error");
        return;
      }
      if (catalogResult.status === "rejected") {
        setReloadRequired(true);
        setErrorDetail("Game files failed to load. Please reload the page.");
        setState("error");
        return;
      }
      try {
        catalogResult.value.applyBuildingCatalog(
          WORLD_CODE,
          worldEnter.worldId,
          buildingsResult.value,
        );
        setState("ready");
      } catch (error) {
        setErrorDetail(
          error instanceof Error
            ? error.message
            : "Building data does not match the city collision map.",
        );
        setState("error");
      }
    });
    return () => {
      active = false;
    };
  }, [worldEnter.worldId, retry]);

  if (state !== "ready") {
    return (
      <main className="auth-shell">
        <section className="auth-card" aria-busy={state === "loading"}>
          <h1 className="auth-title">Loading Maple City…</h1>
          {state === "error" ? (
            <>
              <p className="auth-subtitle">{errorDetail}</p>
              <button
                type="button"
                onClick={() => {
                  if (sessionExpired) {
                    void useAuthStore.getState().logout();
                  } else if (reloadRequired) {
                    window.location.reload();
                  } else {
                    setRetry((value) => value + 1);
                  }
                }}
              >
                {sessionExpired
                  ? "Sign in again"
                  : reloadRequired
                    ? "Reload page"
                    : "Retry"}
              </button>
            </>
          ) : (
            <p className="auth-subtitle">Loading buildings and entrances…</p>
          )}
        </section>
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <main className="auth-shell">
          <section className="auth-card" aria-busy="true">
            <h1 className="auth-title">Loading Maple City…</h1>
          </section>
        </main>
      }
    >
      <WorldApp worldEnter={worldEnter} />
    </Suspense>
  );
}

function App() {
  const status = useAuthStore((s) => s.status);
  const authenticated = useAuthStore((s) => s.authenticated);
  const view = useAuthStore((s) => s.view);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const worldEnter = useAuthStore((s) => s.worldEnter);
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (status === "initializing") {
    return <AuthScreens />;
  }

  if (authenticated && view === "admin" && isAdminUser(bootstrap)) {
    return (
      <Suspense
        fallback={
          <main className="auth-shell">
            <section className="auth-card" aria-busy="true">
              <h1 className="auth-title">Loading Admin Console…</h1>
            </section>
          </main>
        }
      >
        <AdminDashboard />
      </Suspense>
    );
  }

  if (authenticated && view === "character") {
    return (
      <Suspense
        fallback={
          <main className="dark flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
            <section
              className="rounded-2xl border border-border bg-card px-6 py-4 shadow-sm"
              aria-busy="true"
            >
              <span className="text-sm font-medium">
                Đang tải phòng thiết kế nhân vật 3D…
              </span>
            </section>
          </main>
        }
      >
        <CharacterStudio />
      </Suspense>
    );
  }

  if (authenticated && view === "world" && worldEnter) {
    return <LoadedWorld key={worldEnter.worldId} worldEnter={worldEnter} />;
  }

  return <AuthScreens />;
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <App />
    </TooltipProvider>
  </QueryClientProvider>,
);
