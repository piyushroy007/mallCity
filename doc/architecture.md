# MallCity Architecture

## 1. Monorepo Structure

MallCity is structured as a unified monorepo using npm workspaces:

```
mallCity/
├── doc/                             # Guides, decisions, task tracker and standards
├── package.json                     # Monorepo root workspaces and build scripts
├── tsconfig.base.json               # Root TypeScript configuration
│
├── apps/
│   ├── api/                         # Backend (TypeScript + Express + Mongoose)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .env.example
│   │   ├── src/
│   │   │   ├── configs/             # Database connection, env validation, Winston logger
│   │   │   ├── models/              # Mongoose models: User, City, Mall, Shop
│   │   │   ├── controllers/         # Typed request controllers
│   │   │   ├── routers/             # Express routes (/city, /mall, /shop, /auth, /logs, /health)
│   │   │   ├── middlewares/         # verifyToken, requireRole, errorHandler, validate
│   │   │   ├── utils/               # Shared API helpers
│   │   │   ├── validators/          # Validation schemas
│   │   │   ├── scripts/             # Index sync, index restore, admin seeder
│   │   │   ├── app.ts               # Express configuration, CORS, Helmet, Morgan
│   │   │   └── server.ts            # Entrypoint, HTTP server listener
│   │   └── uploads/                 # Stored images for malls and shops
│   │
│   └── web/                         # Frontend (Angular + NgRx + Angular Material)
│       ├── package.json
│       ├── angular.json
│       ├── tsconfig.json
│       └── src/
│           ├── app/
│           │   ├── core/            # Auth services, guards (AuthGuard, RoleGuard), interceptors
│           │   ├── shared/          # Header, Footer, Reusable Card, Directives
│           │   │   └── store/           # NgRx store: Actions, Reducers, Effects, Selectors
│           │   ├── features/
│           │   │   ├── home/        # Landing & city selector
│           │   │   ├── malls/       # Mall catalog
│           │   │   ├── shops/       # Shop directory with Floor & Category filtering
│           │   │   ├── auth/        # Login & Signup dual interface
│           │   │   └── admin/       # Admin console (Create and edit cities, Add Mall, Add Shop)
│           │   ├── app.component.ts
│           │   └── app-routing.module.ts
│           └── assets/              # Icons, city dataset, mock images
│
└── packages/
    └── shared/                      # Common TypeScript interfaces & DTOs
        ├── package.json
        ├── tsconfig.json
        └── src/
            ├── models/              # CityDTO, MallDTO, ShopDTO
            ├── auth/                # UserDTO, JwtPayload, UserRole ('admin' | 'user')
            └── index.ts
```

## 2. High-Level Data Flow

```
[ Angular Frontend (apps/web) ]
              │
              │  HTTP requests with bearer tokens for protected routes
              ▼
[ Express REST API (apps/api) ]
              │
              ├─► Helmet & CORS Middlewares
              ├─► Morgan / Winston HTTP Logger
              ├─► Auth Middleware (JWT validation + Role verification)
              ├─► Request validation where configured
              ├─► Controller Logic
              │
              ▼
[ Mongoose ODM / Models ]
              │
              ▼
[ MongoDB Database ]
```

## 3. Security Architecture (RBAC)

* **Roles**: `'admin'` and `'user'`.
* **Token Payload**: Contains `userId`, `email`, and `role`.
* **Backend Enforcement**:
  * Read endpoints (`GET /api/v1/city`, `GET /api/v1/mall`, `GET /api/v1/shop`) are public.
  * Catalog writes (city creation and updates, mall and shop creation) require `verifyToken` AND `requireRole('admin')`.
* **Frontend Enforcement**:
  * `AuthGuard`: Checks token presence and validity.
  * `RoleGuard`: Validates `user.role === 'admin'`. Unauthorized users are blocked from `/admin`.
  * Navigation items (e.g., Admin panel entry) conditionally render based on user authentication state and role.

## 4. Feature boundaries and scaling

Angular groups screens by feature. Keep HTTP services, guards and interceptors in `core/`. Put reusable components and directives in `shared/`, alongside the current NgRx store.

When a visitor selects a city, the home screen opens `/malls?city=…`. The mall list dispatches `getMallList`. An NgRx effect calls `MallService`, which requests `GET /api/v1/mall?city=…`. The controller queries MongoDB through Mongoose. The success action updates the store and the list renders the result through `selectMalls`.

Express mounts versioned routes under `/api/v1`. The API reads environment settings through `configs/env.config.ts`. Angular uses its environment configuration for the API base URL.

The [task tracker](todos.md) covers these proposed changes.

- **MC-002** — Extract catalog logic from controllers into API services as business rules grow.
- **MC-006** — Select MongoDB indexes based on common city and mall filters. Check query plans before and after each index change.
- **MC-008** — Apply filters before server-side pagination and use a stable sort to keep page boundaries consistent.

## Target architecture

See [product scope](requirements.md), [proposed data model](database.md), [API contract](api.md) and [acceptance tests](e2e.md). The current source map above describes the baseline.

Angular feature routes → separate city, mall and shop NgRx slices → typed services → Express validation and authorization → controllers → catalog services → Mongoose. Keep shared contracts in packages/shared. Add indexed search, server-side filters, bounded pages and stable ordering before considering an external search engine. Keep one API deployment for the pilot.

Plan managed hosting with Angular SSR or prerendered public pages, a managed Node API, MongoDB Atlas or equivalent, object storage such as S3 or Cloudinary for media and local development adapters. Verify backups and restores, environment secrets, health checks, structured logs, request latency, error alerts and cache invalidation. Avoid storing raw personal search data. The provider decision is open.
