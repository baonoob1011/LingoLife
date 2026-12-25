# Cognito authentication

The backend uses Amazon Cognito for passwords, access tokens, refresh tokens and global sign-out. PostgreSQL retains the existing `Long` user IDs, roles, approval status and learning progress. Local and Keycloak login implementations have been removed. Legacy `auth_sessions` and `refresh_tokens` tables remain in the database for data preservation; Cognito does not use them.

## Configuration

Set these environment variables on the backend only: `COGNITO_REGION`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, `COGNITO_ISSUER`, `COGNITO_JWK_SET_URI`, `AUTH_COOKIE_SECURE`, `AUTH_REFRESH_LIFETIME_DAYS`. `COGNITO_CLIENT_SECRET` is optional. Use the AWS default credential chain for the backend IAM role; do not place AWS keys in source or browser variables. The app client must allow `ADMIN_USER_PASSWORD_AUTH` and `REFRESH_TOKEN_AUTH`. IAM permissions required by the implemented flow are `cognito-idp:AdminCreateUser`, `cognito-idp:AdminSetUserPassword`, `cognito-idp:AdminDeleteUser`, `cognito-idp:AdminInitiateAuth`, `cognito-idp:GetUser`, `cognito-idp:GlobalSignOut` and `cognito-idp:RevokeToken` for the configured pool. Set the issuer and JWKS URI to that same pool. Configure HTTPS and `AUTH_COOKIE_SECURE=true` outside local development.

## API

`GET /api/auth/csrf` obtains the CSRF token. `POST /api/auth/register` creates a Cognito identity and local account. `POST /api/auth/login` accepts email or local username and returns a Cognito access token with a HttpOnly refresh cookie. `POST /api/auth/refresh` renews access; `POST /api/auth/logout` revokes the refresh token and clears the cookie; a valid bearer token is globally signed out when supplied. Omit an expired bearer token so logout can still proceed with the refresh cookie. `GET /api/auth/me` and `PATCH /api/auth/me` use the access token. Unsafe auth and admin requests require the CSRF header and cookie. The JWT decoder validates issuer, expiry, access-token type and app client ID. Backend authorization uses local database roles and approval state, not mutable token role claims.

## Existing users

A legacy user can call `POST /api/auth/register` with the same email, username, role and existing password. The backend checks the stored BCrypt hash, creates the Cognito user, links Cognito `sub` to the existing user row, removes the old password hash and keeps the original `Long` ID. This preserves dependent data. An already linked identity or mismatched credentials are rejected. There is no link based only on matching email. Accounts provisioned directly in Cognito need an explicit migration before they can access local account data.

Cognito's remote user creation and the local database transaction cannot be atomic. On database rollback, the backend attempts to delete the newly created Cognito user; failed cleanup requires operator reconciliation. Do not enable bootstrap admin with an email already provisioned in Cognito. Legacy local tokens and Keycloak tokens are no longer accepted.

## Verification limits

Local unit tests use a mocked Cognito client. A live sign-in test requires the configured pool and disposable test accounts; no production pool or database should be used for automated integration tests.
