# Authentication implementation status

The existing Spring Boot entry point is `taxi.TaxiApplication` in `src/be`. Maple is the frontend application in `src/fe`.

Migration V2 adds account, RBAC, session, refresh token, verification token and audit tables after the existing Taxi migration. It stores digests for opaque credentials and seeds roles and permissions without assigning an administrator.

The refresh rotation service locks the session row before checking and consuming a refresh token. It inserts its successor in the same transaction. Reuse revokes the session and its tokens and writes an audit entry in that transaction. Any future session mutation must follow the same lock order.

The service has no public HTTP endpoint yet. The remaining integration includes account and email flows, access JWT issuance and revocation checks, cookie and CSRF handling, an authenticated gameplay principal, Maple routing and session coordination, and security integration tests. The existing Taxi guest session remains a separate flow.

Run the existing Taxi and Maple baseline in separate terminals. From `src/be`, dot-source `. .\local.ps1` and run `mvn spring-boot:run`. From `src/fe`, run `npm ci` followed by `npm run dev`. These commands launch the current gameplay application and its Taxi API. There is no end-to-end account authentication flow to launch yet.
