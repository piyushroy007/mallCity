# MallCity

Browse malls by city and discover shops by floor and category.

[Setup and development](#quick-start-commands) · [Architecture](doc/architecture.md) · [Task tracker](doc/todos.md) · [Requirements](doc/requirements.md) · [All documentation](doc/)

Administrators manage cities, malls and shops through a role-based dashboard. The npm workspace combines an Angular frontend, an Express API and shared TypeScript types.

---

## Key Highlights & Architecture

* **Universal NgRx Store**: Predictable, immutable, and reactive state management across all feature domains (Cities, Malls, Shops, and Auth) with meta-reducer logging.
* **100% Strict TypeScript Backend**: Pure TypeScript across Express controllers, models, routes, and services with zero `any` types.
* **Role-Based Access Control (RBAC)**: Secure separation between public exploration (`role: 'user'`) and administrative management (`role: 'admin'`), enforced via JWT verification, server-side route guards, and Angular route guards.
* **Shared DTO Contracts**: Shared TypeScript interfaces, types, and DTOs in `@mallcity/shared` consumed across both backend and frontend.
* **Angular Material & Responsive UI**: Clean, accessible component design compliant with WCAG standards and custom design tokens (Inter font, 4px scale, 8px radius).

---

## Monorepo Workspace Structure

```
mallCity/
├── apps/
│   ├── api/                 # Express backend in 100% strict TypeScript
│   │   ├── src/
│   │   │   ├── configs/     # Database and environment configurations
│   │   │   ├── controllers/ # City, Mall, Shop, and User controllers
│   │   │   ├── middlewares/ # JWT auth, RBAC (requireRole), upload, errors
│   │   │   ├── models/      # Mongoose schemas (City, Mall, Shop, User)
│   │   │   ├── routes/      # Versioned REST endpoints (/api/v1/*)
│   │   │   └── scripts/     # Admin seeder and index synchronizer
│   │   └── tsconfig.json
│   └── web/                 # Angular 16+ frontend with NgRx & Angular Material
│       ├── src/app/
│       │   ├── components/  # Shell headers, footers, and card components
│       │   ├── guards/      # AuthGuard & RoleGuard (admin enforcement)
│       │   ├── pages/       # Home, MallList, ShopList, Login, Admin
│       │   ├── services/    # REST API client services
│       │   └── store/       # Universal NgRx Actions, Reducers, Effects, Selectors
│       └── tsconfig.json
├── packages/
│   └── shared/              # Shared DTOs, contracts, and interfaces
│       └── src/
│           ├── dtos/        # CityDTO, MallDTO, ShopDTO, UserDTO, AuthDTO
│           └── index.ts
├── doc/                     # Guides, decisions, task tracker and standards
└── package.json             # Root npm workspace orchestration
```

---

## Quick Start Commands

Run commands from the repository root. Use Node.js and npm with workspace support, plus a running MongoDB instance. The clean checkout was tested with Node 24.22.3, npm 11.19.1 and MongoDB 8.0.12 on Linux.

### First checkout

```bash
npm ci
```

The API and its scripts load compiled JavaScript from `packages/shared/dist`. The root commands `dev:api`, `build:api`, `seed:admin` and `sync:indexes` now build this package automatically. Restart the API after editing shared code. Run `npm ci` again when the lockfile changes.

### Local database and optional admin

Start MongoDB before running the API or seeder. The default connection is `mongodb://localhost:27017/mallcity`. To change it, copy [apps/api/.env.example](apps/api/.env.example) to `apps/api/.env` if you do not already have one. The workspace commands read this file from the API directory. You can also set variables in your shell.

- Set `MONGO_URI` to the intended development database. Use `127.0.0.1` if your local MongoDB only listens on IPv4.
- Configure `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_NAME`, `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` as needed. Use private, unique values outside isolated local testing. Keep the file out of Git.
- Defaults are `NODE_ENV=development`, `PORT=5000` and `CLIENT_ORIGIN=http://localhost:4200`. If you change the API port, also update [the web API URL](apps/web/src/environments/environment.ts).

Public browsing needs no admin account. For local admin access, first check the database and credentials, then run once:

```bash
npm run seed:admin
```

The seeder connects directly to MongoDB. It creates the administrator or **resets the password and grants admin privileges** to an existing account matching the configured email or username. The isolated development defaults are `admin@mallcity.com` and `Admin@123456`. Seeding the admin account alone does not add malls or shops.

To load deterministic Gurgaon pilot fixtures (plus Bengaluru and Noida companion cities, the 7-family category tree, sample brands, schedules, and outlets for local testing and E2E):

```bash
npm run seed:gurgaon
```

Re-running `npm run seed:gurgaon` updates existing fixture records idempotently without creating duplicates. Only against an isolated disposable database, pass `-- --reset` to wipe existing catalog collections before seeding.

### Admin sign-in troubleshooting

Use the running Angular app at [local sign-in](http://localhost:4200/login). The static design preview does not authenticate users. Enter the account email, not its username. After changing Atlas clusters, confirm the database name in the URI, for example the `/mallcity` part before the query string. A URI without a database name may select `test`.

```bash
npm run check:admin
```

Run from the root with the same environment as the API. This read-only database check reports the selected database and whether the configured admin email exists with the admin role. It does not validate the password. A missing account may mean the database or email is wrong. Use the optional seed command only after confirming the target and ownership. Changing ADMIN_PASSWORD alone does not update an existing user's password. For a connection error check API health, client origin and API URL.

### Daily development

Start the API in terminal 1 and leave it running.

```bash
npm run dev:api
```

Check [API health](http://localhost:5000/api/v1/health) for `"status":"ok"`. In terminal 2 start Angular and open [MallCity](http://localhost:4200).

```bash
npm run dev:web
```

Stop each server with Ctrl+C.

### API startup troubleshooting

- **Cannot find module @mallcity/shared/dist/index.js** — Run `npm run dev:api` from the repository root on the updated branch. If compilation fails, run `npm run build:shared` to isolate the first TypeScript error. On older checkouts run `npm --workspace=@mallcity/shared run build` before starting the API.
- **querySrv ENOTFOUND** — Atlas DNS lookup failed before authentication. In Atlas check the project and cluster state, resume if paused and copy the current URI from **Connect → Drivers → Node.js**. Set `MONGO_URI` in `apps/api/.env`, preserve the database name and encode special characters in credentials. In Windows Command Prompt, `if defined MONGO_URI echo Shell override active` checks for an overriding variable without printing secrets. Use `set "MONGO_URI="` in the current terminal to use the file instead. Run `nslookup -type=SRV _mongodb._tcp.YOUR_CLUSTER_HOST` with the hostname only, then stop and restart `npm run dev:api`. For local development with MongoDB running locally, use `MONGO_URI=mongodb://127.0.0.1:27017/mallcity` instead. This selects a separate database.
- **ECONNREFUSED on 27017** — Check that MongoDB is running and that `apps/api/.env` points to its actual address and port. The API waits for MongoDB before it listens.
- **EADDRINUSE on 5000** — Check whether an existing API is already listening before starting a second instance.

### Production build

Run the following independently of the development servers. No running database is needed to compile.

```bash
npm run build
```

This runs `npm run build:api` followed by `npm run build:web`. The API build compiles the shared workspace first. Outputs are under `apps/api/dist/` and `apps/web/dist/mallcity-web/`. Check the web API URL before deployment. The current Angular build uses the development URL unless configured otherwise.

### Additional Monorepo Commands

| Command | Purpose |
|---|---|
| `npm run` | List root scripts. |
| `npm run build:shared` | Compile shared JavaScript and declarations independently. |
| `npm run build:api` | Compile shared contracts and the API. |
| `npm run build:web` | Compile only the production web bundle. |
| `npm --workspace=@mallcity/web run watch` | Recompile the development web bundle on changes. |
| `npm run seed:gurgaon` | Idempotently seed deterministic Gurgaon pilot fixtures, categories, brands, malls, and outlets (add `-- --reset` only on disposable DBs). |
| `npm run sync:indexes` | Reconcile database indexes with Mongoose schemas. Check the target first because this can drop indexes. |
| `npm run migrate:relationships` | Dry-run canonical `cityId`/`mallId` relationship audit (requires MongoDB; add `-- --apply`, `-- --rollback <file>`, or `-- --explain`). |
| `npm run test:api` | Compile and run backend relationship and migration rehearsal tests (`apps/api/tests`). |
| `npm run test:web` | Typecheck and run frontend NgRx store isolation unit tests (`apps/web/tests`). |
| `npm run test:e2e` | Run Playwright browser specs in `e2e/` against `http://127.0.0.1:4200` (set `E2E_MODE=live` against running API + MongoDB, or fixture mode against built `apps/web/dist/mallcity-web`). |
| `npm run test:e2e:smoke` | Build `apps/web` and run the Playwright browser smoke suite (`e2e/smoke.spec.ts`) locally. |
| `npm run format` | Rewrite matching source and Markdown files with Prettier. |
| `npm run lint` | Placeholder only. It currently prints a message. |

### Database relationship migration and index check

After building `@mallcity/shared` and starting MongoDB (targeting the database configured in `apps/api/.env`), run commands from the repository root. Dry-run makes no writes and reports ambiguous or unresolved records:

```bash
npm run migrate:relationships -- --dry-run
npm run migrate:relationships -- --apply --backup relationship-rollback.json
npm run migrate:relationships -- --rollback relationship-rollback.json
npm run migrate:relationships -- --dry-run --explain
```

Run `npm run sync:indexes` after verifying a clean dry-run so Mongoose creates canonical compound indexes before checking query plans with `--explain`. Keep rollback manifests out of Git.

To run the compiled API with the expected working directory, use a subshell from the root. The current API workspace start script points at a different output path.

```bash
(cd apps/api && node dist/apps/api/src/server.js)
```

### Homepage browser smoke test

With the web dev server running, use a separate terminal. This Bash example installs Playwright outside the repository. The test supplies its own catalog responses.

```bash
npm install --prefix /tmp/mallcity-test playwright
/tmp/mallcity-test/node_modules/.bin/playwright install chromium
NODE_PATH=/tmp/mallcity-test/node_modules node apps/web/e2e/home.cjs
```

See [E2E notes](doc/e2e.md) for existing Chromium and custom server options.

---

### Admin browser regression

Use a disposable local database only. Start the API and web app with a seeded test admin. With Playwright installed as above and the test ADMIN_EMAIL and ADMIN_PASSWORD set in your shell, run:

```bash
NODE_PATH=/tmp/mallcity-test/node_modules node apps/web/e2e/admin-login.cjs
```

## Project Documentation & Governance

To maintain architectural integrity, all design choices and milestones are recorded in dedicated repository documents:

* [architecture.md](doc/architecture.md) — High-level architecture, module flow diagrams, and directory hierarchy.
* [doc.md](doc/doc.md) — Architectural Decision Records (ADR 001 to ADR 006) detailing technical rationales.
* [memory.md](doc/memory.md) — Chronological activity logs, completed milestones, and persistent context.
* [style.md](doc/style.md) — Design system rules, color tokens, typography, and layout specifications.
* [linting.md](doc/linting.md) — Code formatting, lint rules, and build validation standards.

* [Task tracker](doc/todos.md) — Priorities, solutions and verification history.
* [Design system](doc/design_system.md) — Core visual defaults.
* [Development rules](doc/rules.md) — Angular, Sass and TypeScript conventions.
