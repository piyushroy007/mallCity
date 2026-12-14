# MallCity Architectural Decision Records (ADRs)

This document details the architectural decisions taken for the MallCity project, including context, options considered, and rationales.

---

## ADR 001: Monorepo Architecture using npm Workspaces

* **Status**: Accepted
* **Context**: The previous architecture separated backend and frontend in fragmented subfolders, causing code duplication (especially DTOs/interfaces) and independent build management overhead.
* **Decision**: Adopt a unified monorepo structure utilizing native npm workspaces (`workspaces: ["apps/*", "packages/*"]`).
* **Consequences**:
  * Shared types can be maintained in `packages/shared` and imported cleanly.
  * Centralized build, lint, and run scripts at the monorepo root.
  * Lightweight tooling without relying on heavy external monorepo orchestrators.

---

## ADR 002: State Management with NgRx Everywhere

* **Status**: Accepted
* **Context**: The application handles dynamic filtering, multi-step admin workflows, city indexing, and authentication sessions.
* **Decision**: Use NgRx (Actions, Effects, Reducers, and Selectors) universally across all feature modules.
* **Consequences**:
  * Unidirectional data flow and strict immutability.
  * Side effects (HTTP communication, notifications) isolated in Effects.
  * Predictable, replayable state changes with easy debugging using meta-reducers.

---

## ADR 003: Strict TypeScript for 100% of Backend Code

* **Status**: Accepted
* **Context**: The predecessor codebase had TypeScript models and routes but JavaScript controllers, creating typing friction and runtime vulnerability.
* **Decision**: All backend code in `apps/api` is written in 100% strict TypeScript (`strict: true`, `noImplicitAny: true`).
* **Consequences**:
  * End-to-end type safety between controllers, services, models, and shared DTOs.
  * Compile-time guarantees for request bodies and response formats.

---

## ADR 004: Database Engine — MongoDB with Mongoose

* **Status**: Accepted
* **Context**: Flexible schema requirements for shops (varied attributes, floor levels, categories) and mall structures.
* **Decision**: Use MongoDB with Mongoose ODM as the primary data store.
* **Consequences**:
  * Rich document model with pre-save hooks (e.g., Bcrypt password hashing).
  * Automated index synchronization using safe migration scripts (`sync:indexes`).
  * Explicit schema definitions with virtuals and timestamps.

---

## ADR 005: Role-Based Access Control (RBAC) with JWT

* **Status**: Accepted
* **Context**: Only authorized administrative users should have write access (create/update cities, malls, and shops) and access the admin dashboard.
* **Decision**:
  * Users are assigned a `role` (`'admin' | 'user'`).
  * JWT payload includes `{ userId, email, role }`.
  * Backend: Enforce access through `requireRole('admin')` middleware on mutating routes.
  * Frontend: Enforce navigation restriction through `RoleGuard` and conditional UI rendering in headers/actions.
* **Consequences**:
  * Tamper-proof, stateless permission enforcement.
  * Clear security boundary separating public consumer exploration from back-office management.

---

## ADR 006: Component Library & Design System

* **Status**: Accepted
* **Context**: Need a cohesive, accessible UI supporting custom branding, glassmorphism, and responsive grids.
* **Decision**: Use Angular Material as the foundational component library, complemented by custom SCSS tokens (Inter font, 4px scale, 8px radius, mint/indigo color palette).
* **Consequences**:
  * High accessibility (ARIA) and battle-tested components (tables, paginators, menus, tabs, inputs).
  * Consistent brand styling aligned with `style.md`.

---

## ADR 007: Session Lifecycle and JWT Storage Policy (MC-004)

* **Status**: Accepted (transitional baseline; hardened migration tracked in [MC-066](todos.md))
* **Context**: Currently, `AuthService` persists both `authToken` (bearer JWT) and `currentUser` (`UserDTO`) in `localStorage`. Any script running in the page origin can read `authToken` via XSS. Additionally, tracing the full session lifecycle identified two behavioral gaps:
  1. `verifyToken` currently responds with `403 Forbidden` on expired/invalid JWTs while `AuthInterceptor` only logs the user out on `401 Unauthorized`.
  2. When a stored token expires while the browser is closed, `AuthService` initializes `currentUserSubject` from `currentUser` in `localStorage`, so `AuthGuard` blocks protected routes while header state can temporarily show the prior user name until a logout/refresh occurs.

### Lifecycle Trace (Current Baseline)

1. **Login / Registration**: `POST /api/v1/auth/login` or `POST /api/v1/auth` issues a stateless HS256 JWT (`{ userId, email, role }`, `JWT_EXPIRES_IN`). Angular writes `authToken` and `currentUser` to `localStorage` and updates `currentUser$`.
2. **Page Reload**: `AuthService` rehydrates `currentUserSubject` synchronously from `localStorage`. `AuthGuard` checks `!jwtHelper.isTokenExpired(token)`. `AdminHome` and protected API routes verify the bearer token on each HTTP request.
3. **Token Expiry**: `AuthGuard` returns a `UrlTree` redirect to `/login?returnUrl=...` once `exp` passes. Server-side requests with an expired token fail `verifyToken` (`403` currently; tracked in `MC-066` to normalize to `401` so `AuthInterceptor` clears stale local session state automatically).
4. **Logout**: Client-only cleanup removes `authToken` and `currentUser` from `localStorage` and emits `null` on `currentUser$`. Public browsing continues without interruption.
5. **Admin Access**: Client routes apply `AuthGuard` + `RoleGuard`; API mutations apply `verifyToken` + `requireRole('admin')`.

### Storage Options Compared

| Approach | XSS Exposure | CSRF Exposure | Revocation | Deployment Complexity |
|---|---|---|---|---|
| **Current: `localStorage` bearer JWT** | High (readable by injected scripts) | Immune (header not auto-sent) | Wait until `exp` without token version | Low (works cross-origin cleanly) |
| **HttpOnly cookie session / JWT** | Protected from `document.cookie` JS reads | Requires CSRF mitigations | Immediate if backed by session/version store | Medium (`SameSite`, `credentials: true`, HTTPS proxy headers) |
| **Recommended Target (`MC-066`+): HttpOnly refresh cookie + in-memory short-lived access token** | Access token never touches persistent web storage; refresh cookie is `HttpOnly` | Mitigated via `SameSite=Lax/Strict` + custom header / CSRF token on refresh & mutations | Immediate via server-side refresh revocation / `tokenVersion` | Medium-High (requires explicit CORS `credentials: true` allowlist & `trust proxy`) |

### Deployment Constraints, CSRF, Revocation, and Tradeoffs

* **Cross-Origin Deployment**: Moving refresh/session tokens to `HttpOnly; Secure; SameSite` cookies requires exact `CLIENT_ORIGIN` allowlists (`Access-Control-Allow-Credentials: true`; wildcards are invalid) and Express `app.set('trust proxy', 1)` behind TLS-terminating proxies so `Secure` cookies and IP rate limits function correctly. Single-origin deployment under a reverse proxy avoids `SameSite=None` third-party cookie restrictions.
* **CSRF Protection**: Cookie-carried authentication must combine `SameSite=Lax` (or `Strict` for admin) with explicit anti-CSRF checks (e.g., double-submit token or custom non-simple header verification) on state-changing routes.
* **Token Revocation & Password Changes**: Stateless JWTs remain valid until `exp`. Introducing a per-user `tokenVersion` column or hashed refresh token family in MongoDB enables instant session invalidation on logout, role downgrade, or password change.
* **Migration Tradeoff**: Keeping bearer headers during Phase 3–4 feature development preserves zero-friction offline & Playwright E2E iteration while enforcing strict XSS hygiene (no raw HTML injection, strict Joi validation from `MC-003`), followed by coordinated hardening in **`MC-066`**.

### Follow-Up Action Items Tracked in `MC-066`

1. Standardize expired/invalid JWT rejections in `apps/api/src/middlewares/auth.middleware.ts` to HTTP `401 Unauthorized` so `AuthInterceptor` reliably clears expired sessions.
2. Clear stale `currentUser` in `AuthService` initialization if the stored token is missing or already expired, and wire silent refresh / `HttpOnly` cookie session strategy once CORS credentials are configured.
3. Harden public registration policy and rate limits, and verify all admin write mutations require valid non-expired `ADMIN` credentials.

---

## Operational runbook

Use the [root README](../README.md) for setup, workspace commands, database preparation, local development, testing and builds. Keep command changes there so onboarding instructions stay consistent.
