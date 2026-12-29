import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { build } from "vite";

const VIRTUAL_ID = "\0virtual-auth-test";
const apiClientPath = path.resolve("src/infrastructure/apiClient.ts");
const authServicePath = path.resolve("src/features/auth/authService.ts");
const authStorePath = path.resolve("src/features/auth/authStore.ts");

// Bundle authStore + authService + apiClient together via one entry so they share
// the exact same module-level inMemoryAccessToken and refreshHandler singletons.
const [{ output: sharedBundle }] = await build({
  logLevel: "silent",
  plugins: [
    {
      name: "virtual-auth-test-entry",
      resolveId(id) {
        if (id.endsWith("virtual-auth-test.ts")) return VIRTUAL_ID;
        return null;
      },
      load(id) {
        if (id === VIRTUAL_ID) {
          return `
            export * from ${JSON.stringify(apiClientPath)};
            export * from ${JSON.stringify(authServicePath)};
            export * from ${JSON.stringify(authStorePath)};
          `;
        }
        return null;
      },
    },
  ],
  build: {
    write: false,
    lib: {
      entry: "virtual-auth-test.ts",
      formats: ["es"],
    },
  },
});

const auth = await import(
  `data:text/javascript;base64,${Buffer.from(sharedBundle[0].code).toString("base64")}`
);

const SAMPLE_BOOTSTRAP = {
  userId: 10,
  email: "learner@example.com",
  displayName: "Learner",
  roles: ["PLAYER"],
  permissions: ["WORLD_ENTER"],
  profile: {
    id: 10,
    characterName: "Learner",
    avatar: {
      id: 1,
      code: "EXPLORER_CLASSIC",
      modelUrl: "/assets/3d/resident.glb",
    },
    englishLevel: "B1",
    totalXp: 120,
    preferredLanguage: "en-US",
  },
  settings: {
    masterVolume: 100,
    musicVolume: 70,
    soundVolume: 80,
    voiceVolume: 100,
    mouseSensitivity: 1,
    subtitlesEnabled: true,
    interfaceLanguage: "en-US",
  },
  checkpoint: {
    worldId: 1,
    sceneId: 1,
    sceneCode: "maple-street",
    positionX: 0,
    positionY: 0,
    positionZ: 0,
    rotationY: 0,
  },
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function envelopeOk(data, message = "OK") {
  return jsonResponse({ success: true, code: "OK", message, data }, 200);
}

function envelopeError(
  status,
  code = "UNAUTHORIZED",
  message = "Unauthorized",
) {
  return jsonResponse({ success: false, code, message, data: null }, status);
}

const originalFetch = globalThis.fetch;

function installMockFetch(handler) {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : String(input);
    const headers = new Headers(init.headers);
    calls.push({
      url,
      method: init.method ?? "GET",
      credentials: init.credentials,
      authorization: headers.get("Authorization"),
      requestedWith: headers.get("X-Requested-With"),
      signal: init.signal,
    });
    return handler(url, init, calls);
  };
  return calls;
}

test.afterEach(() => {
  auth.resetAuthStoreForTest();
  globalThis.fetch = originalFetch;
});

test("1. Login stores access token in memory only and populates Zustand auth state", async () => {
  const calls = installMockFetch((url) => {
    if (url.endsWith("/api/auth/me")) return envelopeOk(SAMPLE_BOOTSTRAP);
    if (url.endsWith("/api/avatars")) return envelopeOk([]);
    return envelopeError(404);
  });

  await auth.useAuthStore.getState().completeLogin("access-token-1");

  const state = auth.useAuthStore.getState();
  assert.equal(state.status, "authenticated");
  assert.equal(state.authenticated, true);
  assert.equal(state.bootstrap?.email, "learner@example.com");
  assert.equal(state.view, "character");
  assert.equal(auth.getAccessToken(), "access-token-1");
  assert.equal(calls[0].authorization, "Bearer access-token-1");
  assert.equal(calls[0].credentials, "include");
  assert.equal(calls[0].requestedWith, "XMLHttpRequest");
});

test("2. Session restoration (reload / reopen tab / reopen browser) restores session via cookie without sending old Authorization", async () => {
  const calls = installMockFetch((url) => {
    if (url.endsWith("/api/auth/refresh")) {
      return envelopeOk({
        accessToken: "restored-access",
        tokenType: "Bearer",
        expiresIn: 3600,
      });
    }
    if (url.endsWith("/api/auth/me")) return envelopeOk(SAMPLE_BOOTSTRAP);
    if (url.endsWith("/api/avatars")) return envelopeOk([]);
    return envelopeError(404);
  });

  assert.equal(auth.useAuthStore.getState().status, "initializing");

  await auth.useAuthStore.getState().initialize();

  const state = auth.useAuthStore.getState();
  assert.equal(state.status, "authenticated");
  assert.equal(state.authenticated, true);
  assert.equal(state.view, "character");
  assert.equal(auth.getAccessToken(), "restored-access");

  const refreshCall = calls.find((c) => c.url.endsWith("/api/auth/refresh"));
  assert.ok(refreshCall);
  assert.equal(refreshCall.credentials, "include");
  assert.equal(refreshCall.authorization, null);
  assert.equal(refreshCall.requestedWith, "XMLHttpRequest");
});

test("A forbidden refresh request stays retryable instead of sending the user to Login", async () => {
  installMockFetch((url) => {
    if (url.endsWith("/api/auth/refresh")) {
      return envelopeError(403, "FORBIDDEN", "Request origin is not permitted");
    }
    return envelopeError(404);
  });

  await auth.useAuthStore.getState().initialize();

  const state = auth.useAuthStore.getState();
  assert.equal(state.status, "initializing");
  assert.equal(state.initialized, false);
  assert.equal(state.authenticated, false);
  assert.equal(
    state.sessionError,
    "Could not restore your session. Check your connection or sign-in configuration and retry.",
  );
  assert.equal(auth.getAccessToken(), null);
});

test("3. Access token expired triggers automatic single-flight refresh and retries concurrent 401 requests once", async () => {
  auth.setAccessToken("expired-access");
  auth.useAuthStore.setState({
    status: "authenticated",
    initialized: true,
    authenticated: true,
    bootstrap: SAMPLE_BOOTSTRAP,
    view: "character",
  });

  let refreshCount = 0;
  const calls = installMockFetch(async (url, init) => {
    const headers = new Headers(init.headers);
    if (url.endsWith("/api/auth/refresh")) {
      refreshCount += 1;
      assert.equal(
        headers.get("Authorization"),
        null,
        "refresh must never send the expired Authorization header",
      );
      await new Promise((r) => setTimeout(r, 15));
      return envelopeOk({
        accessToken: "fresh-access-2",
        tokenType: "Bearer",
        expiresIn: 3600,
      });
    }
    if (headers.get("Authorization") === "Bearer expired-access") {
      return envelopeError(401, "UNAUTHORIZED", "Access token expired");
    }
    if (headers.get("Authorization") === "Bearer fresh-access-2") {
      return envelopeOk({ ok: true, path: url });
    }
    return envelopeError(401);
  });

  const [r1, r2, r3] = await Promise.all([
    auth.apiFetch("/api/protected/a"),
    auth.apiFetch("/api/protected/b"),
    auth.apiFetch("/api/protected/c"),
  ]);

  assert.equal(
    refreshCount,
    1,
    "concurrent 401s must share a single refresh call",
  );
  assert.deepEqual(r1, { ok: true, path: "/api/protected/a" });
  assert.deepEqual(r2, { ok: true, path: "/api/protected/b" });
  assert.deepEqual(r3, { ok: true, path: "/api/protected/c" });
  assert.equal(auth.getAccessToken(), "fresh-access-2");
  assert.equal(
    calls.filter((c) => c.url.endsWith("/api/protected/a")).length,
    2,
    "each request retries at most once",
  );
});

test("4. Expired or revoked refresh token (401) clears memory token and syncs Zustand state to unauthenticated", async () => {
  auth.setAccessToken("expired-access");
  auth.useAuthStore.setState({
    status: "authenticated",
    initialized: true,
    authenticated: true,
    bootstrap: SAMPLE_BOOTSTRAP,
    view: "character",
  });

  installMockFetch((url) => {
    if (url.endsWith("/api/auth/refresh")) {
      return envelopeError(401, "UNAUTHORIZED", "Refresh token revoked");
    }
    return envelopeError(401, "UNAUTHORIZED", "Access token expired");
  });

  await assert.rejects(() => auth.apiFetch("/api/protected/profile"));

  const state = auth.useAuthStore.getState();
  assert.equal(auth.getAccessToken(), null);
  assert.equal(state.status, "unauthenticated");
  assert.equal(state.authenticated, false);
  assert.equal(state.bootstrap, null);
  assert.equal(state.view, "login");
});

test("5. Temporary network error during refresh does NOT log out the authenticated user", async () => {
  auth.setAccessToken("current-access");
  auth.useAuthStore.setState({
    status: "authenticated",
    initialized: true,
    authenticated: true,
    bootstrap: SAMPLE_BOOTSTRAP,
    view: "character",
  });

  installMockFetch((url) => {
    if (url.endsWith("/api/auth/refresh")) {
      throw new TypeError("Failed to fetch");
    }
    return envelopeError(401, "UNAUTHORIZED", "Token expired");
  });

  await assert.rejects(() => auth.apiFetch("/api/protected/profile"));

  const state = auth.useAuthStore.getState();
  assert.equal(
    state.authenticated,
    true,
    "network outage must not force logout",
  );
  assert.equal(state.status, "authenticated");
  assert.equal(state.bootstrap?.email, "learner@example.com");
});

test("6. Logout succeeds with valid or expired access token, omits expired Bearer header, and clears all auth state", async () => {
  auth.setAccessToken("expired-access-token");
  auth.useAuthStore.setState({
    status: "authenticated",
    initialized: true,
    authenticated: true,
    bootstrap: SAMPLE_BOOTSTRAP,
    view: "character",
  });

  const calls = installMockFetch((url) => {
    if (url.endsWith("/api/auth/logout")) {
      return envelopeOk(null, "Logged out");
    }
    return envelopeError(404);
  });

  const ok = await auth.useAuthStore.getState().logout();

  assert.equal(ok, true);
  assert.equal(auth.getAccessToken(), null);
  const state = auth.useAuthStore.getState();
  assert.equal(state.status, "unauthenticated");
  assert.equal(state.authenticated, false);
  assert.equal(state.bootstrap, null);
  assert.equal(state.view, "login");
  assert.equal(state.logoutStatus, "idle");

  const logoutCall = calls.find((c) => c.url.endsWith("/api/auth/logout"));
  assert.ok(logoutCall);
  assert.equal(logoutCall.authorization, null);
  assert.equal(logoutCall.credentials, "include");
  assert.equal(logoutCall.requestedWith, "XMLHttpRequest");
});

test("7. Logout while refresh is in-flight aborts/waits for refresh so late refresh cannot restore session or overwrite cookie", async () => {
  auth.setAccessToken("expired-access");
  auth.useAuthStore.setState({
    status: "authenticated",
    initialized: true,
    authenticated: true,
    bootstrap: SAMPLE_BOOTSTRAP,
    view: "character",
  });

  const events = [];
  let resolveSlowRefresh;
  installMockFetch((url, init) => {
    if (url.endsWith("/api/auth/refresh")) {
      events.push("refresh-start");
      return new Promise((resolve) => {
        resolveSlowRefresh = () => {
          events.push("refresh-resolved-late");
          resolve(
            envelopeOk({
              accessToken: "stale-late-token",
              tokenType: "Bearer",
              expiresIn: 3600,
            }),
          );
        };
        init.signal?.addEventListener("abort", () => {
          events.push("refresh-aborted");
          // Simulate a late response already on the wire resolving anyway
          resolveSlowRefresh();
        });
      });
    }
    if (url.endsWith("/api/auth/logout")) {
      events.push("logout-sent");
      return envelopeOk(null, "Logged out");
    }
    return envelopeError(401);
  });

  // Trigger a 401 that starts an in-flight refresh
  const protectedReq = auth.apiFetch("/api/protected/data").catch(() => null);
  await new Promise((r) => setTimeout(r, 10));

  // User clicks Logout while refresh is still in-flight
  const logoutOk = await auth.useAuthStore.getState().logout();
  await protectedReq;

  assert.equal(logoutOk, true);
  assert.equal(
    auth.getAccessToken(),
    null,
    "late refresh token must be discarded",
  );
  assert.equal(auth.useAuthStore.getState().authenticated, false);
  assert.equal(auth.useAuthStore.getState().view, "login");
  assert.ok(
    events.indexOf("refresh-resolved-late") < events.indexOf("logout-sent"),
    "logout must execute after in-flight refresh settles so Set-Cookie Max-Age=0 wins last",
  );
});

test("8. Logout network/backend failure reports error state and allows retry without false success", async () => {
  auth.setAccessToken("active-access");
  auth.useAuthStore.setState({
    status: "authenticated",
    initialized: true,
    authenticated: true,
    bootstrap: SAMPLE_BOOTSTRAP,
    view: "character",
  });

  let attempts = 0;
  installMockFetch((url) => {
    if (url.endsWith("/api/auth/logout")) {
      attempts += 1;
      if (attempts === 1) {
        return envelopeError(
          503,
          "IDENTITY_PROVIDER_UNAVAILABLE",
          "Cognito down",
        );
      }
      return envelopeOk(null, "Logged out");
    }
    return envelopeError(404);
  });

  const firstTry = await auth.useAuthStore.getState().logout();
  assert.equal(firstTry, false);
  assert.equal(auth.useAuthStore.getState().logoutStatus, "error");
  assert.ok(auth.useAuthStore.getState().logoutError);
  assert.equal(
    auth.useAuthStore.getState().authenticated,
    true,
    "must not claim full logout when backend could not revoke refresh token",
  );

  const retry = await auth.useAuthStore.getState().logout();
  assert.equal(retry, true);
  assert.equal(auth.useAuthStore.getState().authenticated, false);
  assert.equal(auth.useAuthStore.getState().logoutStatus, "idle");
  assert.equal(auth.getAccessToken(), null);
});

test("9. Reopening website after logout does not auto-login when cookie is cleared", async () => {
  installMockFetch((url) => {
    if (url.endsWith("/api/auth/refresh")) {
      return envelopeError(401, "UNAUTHORIZED", "Missing refresh cookie");
    }
    return envelopeError(404);
  });

  await auth.useAuthStore.getState().initialize();

  const state = auth.useAuthStore.getState();
  assert.equal(state.status, "unauthenticated");
  assert.equal(state.initialized, true);
  assert.equal(state.authenticated, false);
  assert.equal(state.view, "login");
  assert.equal(auth.getAccessToken(), null);
});
