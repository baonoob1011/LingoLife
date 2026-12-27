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
const AdminDashboard = lazy(() =>
  import("./features/admin").then((mod) => ({ default: mod.AdminDashboard })),
);

function LoadedWorld({ worldEnter }: { worldEnter: WorldEnterDto }) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;
    setState("loading");
    Promise.all([loadWorldBuildings(), import("./engine/buildingCatalog")])
      .then(([buildings, catalog]) => {
        if (!active) return;
        catalog.applyBuildingCatalog(WORLD_CODE, worldEnter.worldId, buildings);
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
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
              <p className="auth-subtitle">
                Building data could not be loaded or does not match the city
                collision map.
              </p>
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
              >
                Retry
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
  const authenticated = useAuthStore((s) => s.authenticated);
  const view = useAuthStore((s) => s.view);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const worldEnter = useAuthStore((s) => s.worldEnter);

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
