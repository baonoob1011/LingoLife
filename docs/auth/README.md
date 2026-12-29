# Cognito Authentication & Persistent Sessions

The backend uses Amazon Cognito for passwords, access tokens, refresh tokens, token revocation, and global sign-out. PostgreSQL retains the existing `Long` user IDs, roles, permissions, approval status, and learning progress.

## Architecture & Token Storage

- **Access Token**: Stored **strictly in frontend memory** (`inMemoryAccessToken` in `src/fe/src/infrastructure/apiClient.ts`). Never stored in `localStorage`, `sessionStorage`, or Zustand Persist.
- **Refresh Token**: Stored in an **HttpOnly Persistent Cookie** (`lingolife_refresh` by default) issued by the backend with `Max-Age` matching Cognito's refresh token lifetime (default 30 days) so sessions survive page reloads, closed tabs, browser restarts, and system reboots.
- **No Unload Logout**: Closing a tab, reloading, or closing the browser never calls logout or clears the refresh cookie.

## Configuration

Set these environment variables on the backend only (defaults in `src/be/src/main/resources/application.yml`):

| Variable | Default (Dev) | Purpose |
| --- | --- | --- |
| `COGNITO_REGION` | — | AWS Cognito region |
| `COGNITO_USER_POOL_ID` | — | Cognito User Pool ID |
| `COGNITO_CLIENT_ID` | — | Cognito App Client ID (`ADMIN_USER_PASSWORD_AUTH`, `REFRESH_TOKEN_AUTH`) |
| `COGNITO_CLIENT_SECRET` | _(optional)_ | App Client secret (used for `SECRET_HASH` and `RevokeToken`) |
| `COGNITO_ISSUER` | — | Expected JWT `iss` claim |
| `COGNITO_JWK_SET_URI` | — | Cognito JWKS endpoint |
| `AUTH_COOKIE_NAME` | `lingolife_refresh` | Persistent refresh cookie name |
| `AUTH_COOKIE_PATH` | `/api/auth` | Cookie `Path` scope |
| `AUTH_COOKIE_DOMAIN` | _(empty)_ | Optional cookie `Domain` (must match on set & clear) |
| `AUTH_COOKIE_SAME_SITE` | `Lax` | `Lax` / `Strict` / `None` (`None` requires `AUTH_COOKIE_SECURE=true`) |
| `AUTH_COOKIE_SECURE` | `false` | Must be `true` in HTTPS production |
| `AUTH_REFRESH_LIFETIME_DAYS` | `30` | Cookie `Max-Age` in days (aligned with Cognito Refresh Token TTL) |
| `APP_CORS_ALLOWED_ORIGINS` | `http://localhost:5173,...` | Explicit CORS origin allowlist (`allowCredentials=true`) |

When the frontend and backend use different sites, configure the backend with `AUTH_COOKIE_SAME_SITE=None` and `AUTH_COOKIE_SECURE=true`, and include the exact frontend origin in `APP_CORS_ALLOWED_ORIGINS`. Keep `Lax` for the same-site Vite proxy setup. Browsers may block third-party cookies even with `SameSite=None`; hosting both apps under the same site or proxying `/api` through the frontend origin avoids that browser restriction.

IAM permissions required by the backend role: `cognito-idp:AdminCreateUser`, `cognito-idp:AdminSetUserPassword`, `cognito-idp:AdminDeleteUser`, `cognito-idp:AdminInitiateAuth`, `cognito-idp:GetUser`, `cognito-idp:GlobalSignOut`, `cognito-idp:RevokeToken`.

## Session Lifecycle Flows

### 1. Session Restoration (App Boot / Reload / Reopen Browser)
1. Frontend starts in `status: "initializing"` and renders a loading state (no premature redirect or Login flicker).
2. `useAuthStore.initialize()` calls `POST /api/auth/refresh` with `credentials: "include"`, `skipAuthorization: true`, `skipAuthRefresh: true`, and `X-Requested-With: XMLHttpRequest`.
3. Browser automatically sends the HttpOnly persistent refresh cookie; backend refreshes via Cognito `REFRESH_TOKEN_AUTH` and returns a new Access Token + refreshed persistent `Set-Cookie`.
4. Frontend stores the new Access Token in memory, calls `GET /api/auth/me` and `GET /api/avatars`, restores Zustand auth state (`status: "authenticated"`), and unlocks protected views.
5. If `/api/auth/refresh` returns `401`, state transitions cleanly to `status: "unauthenticated"` (`view: "login"`). If a transient network error occurs, a retryable connection banner is shown without clearing a potentially valid session.

### 2. Automatic Single-Flight Token Refresh
- Protected API calls attach `Authorization: Bearer <inMemoryAccessToken>` and `credentials: "include"`.
- If a protected API returns `401`, `apiFetch` invokes the registered single-flight `refreshHandler` so concurrent `401` responses share **one** `POST /api/auth/refresh` request.
- Refresh requests set `skipAuthorization: true` and `skipAuthRefresh: true` — old Access Tokens are never sent to `/api/auth/refresh`, and failed requests retry **at most once** (preventing refresh/retry loops).
- If refresh fails with `401`/`403` (expired or revoked Refresh Token), Zustand auth state is synchronized to `unauthenticated` and the user is returned to Login.
- If refresh fails with a transient network/5xx error, the user is **not** forcefully logged out.

### 3. Explicit Logout & Race-Condition Protection
1. `useAuthStore.logout()` increments `authGeneration`, sets `logoutStatus: "pending"`, aborts any in-flight refresh, and awaits its settlement before calling `POST /api/auth/logout` — preventing a late refresh response (and its `Set-Cookie`) from resurrecting auth state or overwriting the cleared cookie.
2. `POST /api/auth/logout` is called with `skipAuthorization: true` (and backend's `BearerTokenResolver` ignores Bearer headers on `/auth/refresh` and `/auth/logout`), so logout succeeds even when the Access Token is expired.
3. Backend extracts the Refresh Token from the HttpOnly cookie, calls Cognito `RevokeToken`, attempts `GlobalSignOut` if a valid Bearer token was supplied, and returns `Set-Cookie` with `Max-Age=0` and the exact configured `Path`/`Domain`.
4. If Cognito cannot revoke the Refresh Token due to a transient network/service error, backend returns `503 IDENTITY_PROVIDER_UNAVAILABLE` without clearing the cookie, and frontend sets `logoutStatus: "error"` with a **Retry sign out** action rather than reporting false success.
5. Once logout succeeds, frontend clears the in-memory Access Token, resets Zustand auth state, and navigates to Login. Reopening the site will not auto-login.

## CSRF Protection

- Protected APIs use in-memory `Authorization: Bearer` tokens and are immune to ambient-cookie CSRF.
- Cookie-authenticated endpoints (`POST /api/auth/refresh` and `POST /api/auth/logout`) are guarded by `CookieEndpointCsrfFilter` in `SecurityConfig`:
  - Requires the non-simple custom header `X-Requested-With` (enforcing CORS preflight for cross-origin callers against `APP_CORS_ALLOWED_ORIGINS`).
  - Validates `Origin` (or `Referer` fallback) against `APP_CORS_ALLOWED_ORIGINS` when present.
  - Combined with `HttpOnly` + `SameSite` (`Lax`/`Strict`) + `Cache-Control: no-store`.

## Verification Limits

Automated unit and Spring Security filter-chain integration tests use a mocked `CognitoIdentityProviderClient` and `JwtDecoder` (and mocked `fetch` for FE unit tests). Full end-to-end verification across real browser restarts, OS reboots, and a live AWS Cognito User Pool requires a deployed/local HTTPS environment with disposable Cognito test accounts.
