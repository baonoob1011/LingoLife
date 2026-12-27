import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { AuthScreens, useAuthStore } from "./features/auth";

const WorldApp = lazy(() => import("./WorldApp"));

function App() {
  const authenticated = useAuthStore((s) => s.authenticated);
  const view = useAuthStore((s) => s.view);
  const worldEnter = useAuthStore((s) => s.worldEnter);

  if (authenticated && view === "world" && worldEnter) {
    return (
      <Suspense
        fallback={
          <main className="auth-shell">
            <section className="auth-card" aria-busy="true">
              <h1 className="auth-title">Loading Maple City…</h1>
              <p className="auth-subtitle">
                Connecting to the multiplayer world and preparing 3D assets.
              </p>
            </section>
          </main>
        }
      >
        <WorldApp worldEnter={worldEnter} />
      </Suspense>
    );
  }

  return <AuthScreens />;
}

createRoot(document.getElementById("root")!).render(<App />);
