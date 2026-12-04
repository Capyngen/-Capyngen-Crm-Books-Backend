# Module API Documentation: Books — Public Debug, Dashboards, Projects, Timesheets, Reports, HRMS & Documents

> **Scope:** **145 APIs** | **145 APIs** covering Unauthenticated Public Test Routes (`2`), Books Dashboards (`2`), Projects (`14`), Time Entries (`15`), Financial/Analytical Reports (`67`), Payroll & HRMS Suite (`41`), and Documents (`4`).

---

### API-0081: Public Unauthenticated Test Fiscal Lookup (`GET /api/v1/books/public-test/test-fiscal`)

**1. Overview**
- **Purpose & Business Use Case:** Hardcoded `<ORG_ID>` (`6aa797278d301b4735f1d322`) ke `FiscalYear` documents bina kisi auth ke dump karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/public-test/test-fiscal`
- **Module, Handler & Source:** `Books - test` | `inline handler` (`src/domains/books/routes/testRoutes.ts:7-15`) | `src/domains/books/routes/testRoutes.ts:7 (mount app.ts:654)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** **CONFIRMED UNPROTECTED (Public):** Mounted at `app.ts:654` BEFORE `L655` `requireEntitlement, verifyCapyngenToken, requireBooksSubscription`. Zero auth or tenant checks run!
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache -> `apiLimiter` -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source="books"` -> `testRoutes` (`app.ts:654`, BEFORE `L655` gate!)

**3. Request Headers**
None

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": null,
  "count": 1,
  "years": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `years` | `FiscalYear[]` | No | `FiscalYear.find` | Debug route response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<e.message>` | Database error. |

**9. Complete Flow**
1. Bypasses ALL auth middlewares (`app.ts:654`).
2. Queries `FiscalYear.find({ orgId: "6aa797278d301b4735f1d322" })` and returns JSON.

```mermaid
sequenceDiagram
    participant Attacker as Unauthenticated Caller
    participant R as testRoutes (L7)
    participant DB as MongoDB
    Attacker->>R: GET /api/v1/books/public-test/test-fiscal
    R->>DB: FiscalYear.find(hardcoded orgId)
    R-->>Attacker: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears` | `find` | `{ orgId: "6aa797278d301b4735f1d322" }` | Collection scan | None |

**11. Side Effects and Dependencies**
Exposes fiscal calendar metadata publicly.

**12. Security and Performance**
**CRITICAL SEVERITY (`app.ts:654`, `testRoutes.ts:18-29`):** Public unauthenticated route mutates entire `vendors` collection via HTTP GET!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/public-test/test-fiscal"
```

**14. Observations**
- **Critical (`src/app.ts:654`, `src/domains/books/routes/testRoutes.ts:7-15`):** Exposed unauthenticated debug endpoint leaking hardcoded org fiscal calendar.

---

### API-0082: Public Unauthenticated Vendor Org Overwrite Script (`GET /api/v1/books/public-test/fix-vendors`)

**1. Overview**
- **Purpose & Business Use Case:** Development utility route jo unauthenticated GET request par poori `vendors` collection ke SABHI documents ka `orgId` aur `companyId` hardcoded `<ORG_ID>` (`6aa797278d301b4735f1d322`) par overwrite kar deta hai!
- **Method & Full Endpoint:** `GET /api/v1/books/public-test/fix-vendors`
- **Module, Handler & Source:** `Books - test` | `inline handler` (`src/domains/books/routes/testRoutes.ts:18-29`) | `src/domains/books/routes/testRoutes.ts:18 (mount app.ts:654)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** **CONFIRMED UNPROTECTED (Public):** Mounted at `app.ts:654` BEFORE `L655` `requireEntitlement, verifyCapyngenToken, requireBooksSubscription`. Zero auth or tenant checks run!
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache -> `apiLimiter` -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source="books"` -> `testRoutes` (`app.ts:654`, BEFORE `L655` gate!)

**3. Request Headers**
None

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Updated",
  "modified": 12
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `modified` | `number` | No | `Vendor.updateMany` | Debug route response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<e.message>` | Database error. |

**9. Complete Flow**
1. Bypasses ALL auth middlewares (`app.ts:654`).
2. Runs `Vendor.updateMany({}, { $set: { orgId: "6aa797278d301b4735f1d322", companyId: "6aa797278d301b4735f1d322" } })` mutating ALL tenants!

```mermaid
sequenceDiagram
    participant Attacker as Unauthenticated Caller
    participant R as testRoutes (L18)
    participant DB as MongoDB
    Attacker->>R: GET /api/v1/books/public-test/fix-vendors
    R->>DB: Vendor.updateMany({}, $set orgId!)
    R-->>Attacker: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors` | `updateMany` | `{}` (ALL TENANTS!) | Collection scan | None |

**11. Side Effects and Dependencies**
**CATASTROPHIC:** Reassigns EVERY vendor across ALL tenants in MongoDB to a single hardcoded org on an unauthenticated HTTP GET!

**12. Security and Performance**
**CRITICAL SEVERITY (`app.ts:654`, `testRoutes.ts:18-29`):** Public unauthenticated route mutates entire `vendors` collection via HTTP GET!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/public-test/fix-vendors"
```

**14. Observations**
- **Critical (`src/app.ts:654`, `src/domains/books/routes/testRoutes.ts:18-29`):** Exposed unauthenticated debug endpoint corrupting multi-tenant vendor ownership globally via GET.

---

### API-0270: Books Financial Executive Dashboard (`GET /api/v1/books/dashboard`)

**1. Overview**
- **Purpose & Business Use Case:** AR/AP totals, cash/bank balances, monthly Revenue vs Expense charts, top customers/vendors, recent invoices/bills aur project/quote summaries return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/dashboard`
- **Module, Handler & Source:** `Books - dashboard` | `getDashboardData` (`src/domains/books/controllers/dashboardController.ts:22-456`) | `src/domains/books/routes/dashboardRoutes.ts:6 (mount app.ts:678)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDashboardData` *(mounted at `app.ts:678`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "totalReceivables": 150000,
    "totalPayables": 45000,
    "cashBalance": 300000,
    "monthlyRevenue": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Multi-collection tenant aggregations` | Dashboard KPI & chart metrics. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries 9–11 tenant collections in `dashboardController.getDashboardData` using local `buildTenantFilter` and computes aggregates in Node memory.

```mermaid
sequenceDiagram
    participant C as Dashboard UI
    participant Ctrl as getDashboardData
    participant DB as MongoDB (10+ collections)
    C->>Ctrl: GET /api/v1/books/dashboard
    Ctrl->>DB: Parallel tenant-filtered find() queries
    Ctrl-->>C: 200 dashboard metrics
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, products, customers, vendors, paymentsreceived, chartofaccounts, quotes, salesorders, purchaseorders` | `find / countDocuments` | Tenant `$or` (`orgId`/`companyId`) | Per-collection scans | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Fetches full documents into Node memory instead of MongoDB `$group` aggregation pipelines, impacting large tenants.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/dashboard" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/dashboardController.ts:22`):** Loads full collections into Node memory without server-side aggregation or date window limits.

---

### API-0271: Books Inventory Operations Dashboard (`GET /api/v1/books/dashboard/inventory`)

**1. Overview**
- **Purpose & Business Use Case:** Inventory KPIs, stock valuation, low-stock items, sales orders, shipments, packages, warehouses, transfer orders aur `StockLedger` counts aggregate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/dashboard/inventory`
- **Module, Handler & Source:** `Books - dashboard` | `getInventoryDashboardData` (`src/domains/books/controllers/dashboardController.ts:458-620`) | `src/domains/books/routes/dashboardRoutes.ts:7 (mount app.ts:678)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventoryDashboardData` *(mounted at `app.ts:678`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "totalItems": 42,
    "lowStockCount": 3,
    "stockValue": 250000,
    "warehouses": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Multi-collection tenant aggregations` | Dashboard KPI & chart metrics. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries 9–11 tenant collections in `dashboardController.getInventoryDashboardData` using local `buildTenantFilter` and computes aggregates in Node memory.

```mermaid
sequenceDiagram
    participant C as Dashboard UI
    participant Ctrl as getInventoryDashboardData
    participant DB as MongoDB (10+ collections)
    C->>Ctrl: GET /api/v1/books/dashboard/inventory
    Ctrl->>DB: Parallel tenant-filtered find() queries
    Ctrl-->>C: 200 dashboard metrics
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products, salesorders, shipments, warehouses, transferorders, packages, putaways, stockledgers, clientaccounts, items` | `find / countDocuments` | Tenant `$or` (`orgId`/`companyId`) | Per-collection scans | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Fetches full documents into Node memory instead of MongoDB `$group` aggregation pipelines, impacting large tenants.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/dashboard/inventory" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/dashboardController.ts:458`):** Loads full collections into Node memory without server-side aggregation or date window limits.

---

### API-0490: Get Project Profitability & Cost Breakdown (`GET /api/v1/books/projects/:id/profitability`)

**1. Overview**
- **Purpose & Business Use Case:** Project revenue (`Invoice`), labor cost (`TimeEntry`), direct expenses (`Bill` + `Expense`) aggregate karke gross profit aur margin% calculate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/projects/:id/profitability`
- **Module, Handler & Source:** `Books - project` | `getProjectProfitability` (`src/domains/books/controllers/projectController.ts:83-220`) | `src/domains/books/routes/projectRoutes.ts:14 (mount app.ts:718)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProjectProfitability` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.getProjectProfitability` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProjectProfitability
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/projects/:id/profitability
    Ctrl->>DB: getProjectProfitability
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects, timeentries, bills, expenses, invoices` | `getProjectProfitability` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/projects/<PRJ_ID>/profitability" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0491: Convert Unbilled Project Timesheets to Invoice (`POST /api/v1/books/projects/:id/invoice-timesheets`)

**1. Overview**
- **Purpose & Business Use Case:** Project ki sabhi `"Unbilled"` + `isBillable: true` `TimeEntry` rows ko ek Draft `Invoice` (`INV-PRJ-XXXXX`) mein convert karke time entries `"Invoiced"` mark karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/projects/:id/invoice-timesheets`
- **Module, Handler & Source:** `Books - project` | `invoiceProjectTimesheets` (`src/domains/books/controllers/projectController.ts:222-295`) | `src/domains/books/routes/projectRoutes.ts:15 (mount app.ts:718)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `invoiceProjectTimesheets` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Successfully created invoice INV-PRJ-00001...",
  "invoice": {
    "_id": "66f1inv...",
    "invoiceNumber": "INV-PRJ-00001",
    "status": "Draft"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `invoice` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Missing project. |
| `400` | None | `No unbilled billable timesheets found for this project` | Zero unbilled billable entries (`L242`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.invoiceProjectTimesheets` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Converts unbilled billable `TimeEntry` rows into Draft `Invoice` (`INV-PRJ-XXXXX`) and marks time entries `"Invoiced"` non-atomically.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as invoiceProjectTimesheets
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/projects/:id/invoice-timesheets
    Ctrl->>DB: invoiceProjectTimesheets
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects, timeentries, invoices` | `invoiceProjectTimesheets` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
Creates Draft `Invoice` and marks matching `TimeEntry` records `status: "Invoiced", invoiceId`.

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/projects/<PRJ_ID>/invoice-timesheets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts:260,279-285`):** Global invoice count seed and non-atomic invoice/timesheet status update.

---

### API-0492: Books Project — getProjects (`GET /api/v1/books/projects`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `getProjects` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/projects`
- **Module, Handler & Source:** `Books - project` | `getProjects` (`src/domains/books/controllers/projectController.ts:13-23`) | `src/domains/books/routes/projectRoutes.ts:16 (mount app.ts:718)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProjects` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.getProjects` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProjects
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/projects
    Ctrl->>DB: getProjects
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `getProjects` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/projects" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0493: Books Project — getProjectById (`GET /api/v1/books/projects/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `getProjectById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/projects/:id`
- **Module, Handler & Source:** `Books - project` | `getProjectById` (`src/domains/books/controllers/projectController.ts:24-37`) | `src/domains/books/routes/projectRoutes.ts:17 (mount app.ts:718)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProjectById` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.getProjectById` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProjectById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/projects/:id
    Ctrl->>DB: getProjectById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `getProjectById` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/projects/<PRJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0494: Books Project — createProject (`POST /api/v1/books/projects`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `createProject` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/projects`
- **Module, Handler & Source:** `Books - project` | `createProject` (`src/domains/books/controllers/projectController.ts:38-51`) | `src/domains/books/routes/projectRoutes.ts:18 (mount app.ts:718)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createProject` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectName / projectCode` | `string` | Yes (projectName) | No | `None` | Strings | Project identity. |
| `customer` | `string (ObjectId)` | No | Yes | `None` | Ref `Customer` | Client linked to project. |
| `billingMethod / ratePerHour / budgetAmount` | `string / number` | No | No | `0` | Used when invoicing timesheets | Billing & budget parameters. |

- **Complete Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration",
  "projectCode": "PRJ-001",
  "customer": "<CUSTOMER_ID>",
  "ratePerHour": 2500,
  "budgetAmount": 500000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.createProject` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createProject
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/projects
    Ctrl->>DB: createProject
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `createProject` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/projects" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0495: Books Project — updateProject (`PUT /api/v1/books/projects/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `updateProject` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/projects/:id`
- **Module, Handler & Source:** `Books - project` | `updateProject` (`src/domains/books/controllers/projectController.ts:52-66`) | `src/domains/books/routes/projectRoutes.ts:19 (mount app.ts:718)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateProject` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectName / projectCode` | `string` | No | No | `None` | Strings | Project identity. |
| `customer` | `string (ObjectId)` | No | Yes | `None` | Ref `Customer` | Client linked to project. |
| `billingMethod / ratePerHour / budgetAmount` | `string / number` | No | No | `0` | Used when invoicing timesheets | Billing & budget parameters. |

- **Complete Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration",
  "projectCode": "PRJ-001",
  "customer": "<CUSTOMER_ID>",
  "ratePerHour": 2500,
  "budgetAmount": 500000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.updateProject` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateProject
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/projects/:id
    Ctrl->>DB: updateProject
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `updateProject` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/projects/<PRJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0496: Books Project — deleteProject (`DELETE /api/v1/books/projects/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `deleteProject` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/projects/:id`
- **Module, Handler & Source:** `Books - project` | `deleteProject` (`src/domains/books/controllers/projectController.ts:67-82`) | `src/domains/books/routes/projectRoutes.ts:20 (mount app.ts:718)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteProject` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "message": "Project deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.deleteProject` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteProject
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/projects/:id
    Ctrl->>DB: deleteProject
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `deleteProject` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/projects/<PRJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0497: Get Project Profitability & Cost Breakdown (`GET /api/v1/books/time-tracking/projects/:id/profitability`)

**1. Overview**
- **Purpose & Business Use Case:** Project revenue (`Invoice`), labor cost (`TimeEntry`), direct expenses (`Bill` + `Expense`) aggregate karke gross profit aur margin% calculate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/time-tracking/projects/:id/profitability`
- **Module, Handler & Source:** `Books - project` | `getProjectProfitability` (`src/domains/books/controllers/projectController.ts:83-220`) | `src/domains/books/routes/projectRoutes.ts:14 (mount app.ts:718)`
- **Status & Version:** Active (Alias of `/api/v1/books/projects*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProjectProfitability` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.getProjectProfitability` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProjectProfitability
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/time-tracking/projects/:id/profitability
    Ctrl->>DB: getProjectProfitability
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects, timeentries, bills, expenses, invoices` | `getProjectProfitability` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-tracking/projects/<PRJ_ID>/profitability" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0498: Convert Unbilled Project Timesheets to Invoice (`POST /api/v1/books/time-tracking/projects/:id/invoice-timesheets`)

**1. Overview**
- **Purpose & Business Use Case:** Project ki sabhi `"Unbilled"` + `isBillable: true` `TimeEntry` rows ko ek Draft `Invoice` (`INV-PRJ-XXXXX`) mein convert karke time entries `"Invoiced"` mark karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/time-tracking/projects/:id/invoice-timesheets`
- **Module, Handler & Source:** `Books - project` | `invoiceProjectTimesheets` (`src/domains/books/controllers/projectController.ts:222-295`) | `src/domains/books/routes/projectRoutes.ts:15 (mount app.ts:718)`
- **Status & Version:** Active (Alias of `/api/v1/books/projects*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `invoiceProjectTimesheets` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Successfully created invoice INV-PRJ-00001...",
  "invoice": {
    "_id": "66f1inv...",
    "invoiceNumber": "INV-PRJ-00001",
    "status": "Draft"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `invoice` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Missing project. |
| `400` | None | `No unbilled billable timesheets found for this project` | Zero unbilled billable entries (`L242`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.invoiceProjectTimesheets` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Converts unbilled billable `TimeEntry` rows into Draft `Invoice` (`INV-PRJ-XXXXX`) and marks time entries `"Invoiced"` non-atomically.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as invoiceProjectTimesheets
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/time-tracking/projects/:id/invoice-timesheets
    Ctrl->>DB: invoiceProjectTimesheets
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects, timeentries, invoices` | `invoiceProjectTimesheets` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
Creates Draft `Invoice` and marks matching `TimeEntry` records `status: "Invoiced", invoiceId`.

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/time-tracking/projects/<PRJ_ID>/invoice-timesheets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts:260,279-285`):** Global invoice count seed and non-atomic invoice/timesheet status update.

---

### API-0499: Books Project — getProjects (`GET /api/v1/books/time-tracking/projects`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `getProjects` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-tracking/projects`
- **Module, Handler & Source:** `Books - project` | `getProjects` (`src/domains/books/controllers/projectController.ts:13-23`) | `src/domains/books/routes/projectRoutes.ts:16 (mount app.ts:718)`
- **Status & Version:** Active (Alias of `/api/v1/books/projects*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProjects` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.getProjects` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProjects
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/time-tracking/projects
    Ctrl->>DB: getProjects
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `getProjects` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-tracking/projects" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0500: Books Project — getProjectById (`GET /api/v1/books/time-tracking/projects/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `getProjectById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-tracking/projects/:id`
- **Module, Handler & Source:** `Books - project` | `getProjectById` (`src/domains/books/controllers/projectController.ts:24-37`) | `src/domains/books/routes/projectRoutes.ts:17 (mount app.ts:718)`
- **Status & Version:** Active (Alias of `/api/v1/books/projects*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProjectById` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.getProjectById` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProjectById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/time-tracking/projects/:id
    Ctrl->>DB: getProjectById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `getProjectById` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-tracking/projects/<PRJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0501: Books Project — createProject (`POST /api/v1/books/time-tracking/projects`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `createProject` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/time-tracking/projects`
- **Module, Handler & Source:** `Books - project` | `createProject` (`src/domains/books/controllers/projectController.ts:38-51`) | `src/domains/books/routes/projectRoutes.ts:18 (mount app.ts:718)`
- **Status & Version:** Active (Alias of `/api/v1/books/projects*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createProject` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectName / projectCode` | `string` | Yes (projectName) | No | `None` | Strings | Project identity. |
| `customer` | `string (ObjectId)` | No | Yes | `None` | Ref `Customer` | Client linked to project. |
| `billingMethod / ratePerHour / budgetAmount` | `string / number` | No | No | `0` | Used when invoicing timesheets | Billing & budget parameters. |

- **Complete Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration",
  "projectCode": "PRJ-001",
  "customer": "<CUSTOMER_ID>",
  "ratePerHour": 2500,
  "budgetAmount": 500000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.createProject` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createProject
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/time-tracking/projects
    Ctrl->>DB: createProject
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `createProject` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/time-tracking/projects" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0502: Books Project — updateProject (`PUT /api/v1/books/time-tracking/projects/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `updateProject` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/time-tracking/projects/:id`
- **Module, Handler & Source:** `Books - project` | `updateProject` (`src/domains/books/controllers/projectController.ts:52-66`) | `src/domains/books/routes/projectRoutes.ts:19 (mount app.ts:718)`
- **Status & Version:** Active (Alias of `/api/v1/books/projects*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateProject` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectName / projectCode` | `string` | No | No | `None` | Strings | Project identity. |
| `customer` | `string (ObjectId)` | No | Yes | `None` | Ref `Customer` | Client linked to project. |
| `billingMethod / ratePerHour / budgetAmount` | `string / number` | No | No | `0` | Used when invoicing timesheets | Billing & budget parameters. |

- **Complete Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration",
  "projectCode": "PRJ-001",
  "customer": "<CUSTOMER_ID>",
  "ratePerHour": 2500,
  "budgetAmount": 500000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "projectName": "ERP Cloud Migration"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1prj...",
    "projectName": "ERP Cloud Migration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.updateProject` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateProject
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/time-tracking/projects/:id
    Ctrl->>DB: updateProject
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `updateProject` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/time-tracking/projects/<PRJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0503: Books Project — deleteProject (`DELETE /api/v1/books/time-tracking/projects/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `BooksProject` `deleteProject` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/time-tracking/projects/:id`
- **Module, Handler & Source:** `Books - project` | `deleteProject` (`src/domains/books/controllers/projectController.ts:67-82`) | `src/domains/books/routes/projectRoutes.ts:20 (mount app.ts:718)`
- **Status & Version:** Active (Alias of `/api/v1/books/projects*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteProject` *(mounted at `app.ts:718`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "message": "Project deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `BooksProject / Invoice / TimeEntry` | Project operation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Project not found` | Project missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `projectController.deleteProject` scoped by `{ $or: [{ orgId }, { companyId: orgId }] }`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteProject
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/time-tracking/projects/:id
    Ctrl->>DB: deleteProject
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksprojects` | `deleteProject` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly tenant-scoped (`$or: [{ orgId }, { companyId }]`); `invoiceProjectTimesheets` uses global `Invoice.countDocuments()` (`L260`) and runs non-transactionally.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/time-tracking/projects/<PRJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/projectController.ts`):** Tenant-scoped CRUD and profitability calculations.

---

### API-0504: Time Tracking Entry — List (`GET /api/v1/books/time-entries`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimeEntries` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-entries`
- **Module, Handler & Source:** `Books - timeEntry` | `getTimeEntries` (`src/domains/books/controllers/timeEntryController.ts:5-39`) | `src/domains/books/routes/timeEntryRoutes.ts:6 (mount app.ts:719)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimeEntries` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TimeEntry[]` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Falls back to hardcoded orgId `"6aa797278d301b4735f1d322"` (`L11,61`) if missing; queries/creates `TimeEntry`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimeEntries
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/time-entries
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimeEntries` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-entries" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0505: Time Tracking Entry — Get by ID (`GET /api/v1/books/time-entries/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimeEntryById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-entries/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `getTimeEntryById` (`src/domains/books/controllers/timeEntryController.ts:41-57`) | `src/domains/books/routes/timeEntryRoutes.ts:7 (mount app.ts:719)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimeEntryById` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findById(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimeEntryById
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/time-entries/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimeEntryById` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-entries/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0506: Time Tracking Entry — Create (`POST /api/v1/books/time-entries`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `createTimeEntry` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/time-entries`
- **Module, Handler & Source:** `Books - timeEntry` | `createTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:59-72`) | `src/domains/books/routes/timeEntryRoutes.ts:8 (mount app.ts:719)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectId / project` | `string (ObjectId)` | No | Yes | `None` | Ref `BooksProject` | Project ID. |
| `employeeId` | `string (ObjectId)` | No | Yes | `None` | Ref `Employee` | Logged employee. |
| `hours / date / task / isBillable / billingRate` | `number / Date / string / boolean` | No | Yes | `task="General Development & Diagnostics" on read` | Schema validators | Time log details. |

- **Complete Valid JSON Example:**
```json
{
  "projectId": "<PRJ_ID>",
  "employeeId": "<EMP_ID>",
  "hours": 6.5,
  "date": "2026-11-26",
  "task": "API Integration",
  "isBillable": true,
  "billingRate": 2000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "hours": 4,
  "task": "Backend work"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Falls back to hardcoded orgId `"6aa797278d301b4735f1d322"` (`L11,61`) if missing; queries/creates `TimeEntry`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: POST /api/v1/books/time-entries
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `createTimeEntry` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/time-entries" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0507: Time Tracking Entry — Update (`PUT /api/v1/books/time-entries/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `updateTimeEntry` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/time-entries/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `updateTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:74-82`) | `src/domains/books/routes/timeEntryRoutes.ts:9 (mount app.ts:719)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectId / project` | `string (ObjectId)` | No | Yes | `None` | Ref `BooksProject` | Project ID. |
| `employeeId` | `string (ObjectId)` | No | Yes | `None` | Ref `Employee` | Logged employee. |
| `hours / date / task / isBillable / billingRate` | `number / Date / string / boolean` | No | Yes | `task="General Development & Diagnostics" on read` | Schema validators | Time log details. |

- **Complete Valid JSON Example:**
```json
{
  "projectId": "<PRJ_ID>",
  "employeeId": "<EMP_ID>",
  "hours": 6.5,
  "date": "2026-11-26",
  "task": "API Integration",
  "isBillable": true,
  "billingRate": 2000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "hours": 4,
  "task": "Backend work"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndUpdate(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: PUT /api/v1/books/time-entries/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `updateTimeEntry` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/time-entries/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0508: Time Tracking Entry — Delete (`DELETE /api/v1/books/time-entries/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `deleteTimeEntry` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/time-entries/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `deleteTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:84-92`) | `src/domains/books/routes/timeEntryRoutes.ts:10 (mount app.ts:719)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "message": "Time Entry deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: DELETE /api/v1/books/time-entries/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `deleteTimeEntry` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/time-entries/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0509: Time Tracking Entry — List (`GET /api/v1/books/time-tracking/timesheet`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimeEntries` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-tracking/timesheet`
- **Module, Handler & Source:** `Books - timeEntry` | `getTimeEntries` (`src/domains/books/controllers/timeEntryController.ts:5-39`) | `src/domains/books/routes/timeEntryRoutes.ts:6 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimeEntries` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TimeEntry[]` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Falls back to hardcoded orgId `"6aa797278d301b4735f1d322"` (`L11,61`) if missing; queries/creates `TimeEntry`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimeEntries
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/time-tracking/timesheet
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimeEntries` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-tracking/timesheet" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0510: Time Tracking Entry — Get by ID (`GET /api/v1/books/time-tracking/timesheet/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimeEntryById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-tracking/timesheet/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `getTimeEntryById` (`src/domains/books/controllers/timeEntryController.ts:41-57`) | `src/domains/books/routes/timeEntryRoutes.ts:7 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimeEntryById` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findById(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimeEntryById
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/time-tracking/timesheet/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimeEntryById` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-tracking/timesheet/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0511: Time Tracking Entry — Create (`POST /api/v1/books/time-tracking/timesheet`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `createTimeEntry` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/time-tracking/timesheet`
- **Module, Handler & Source:** `Books - timeEntry` | `createTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:59-72`) | `src/domains/books/routes/timeEntryRoutes.ts:8 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectId / project` | `string (ObjectId)` | No | Yes | `None` | Ref `BooksProject` | Project ID. |
| `employeeId` | `string (ObjectId)` | No | Yes | `None` | Ref `Employee` | Logged employee. |
| `hours / date / task / isBillable / billingRate` | `number / Date / string / boolean` | No | Yes | `task="General Development & Diagnostics" on read` | Schema validators | Time log details. |

- **Complete Valid JSON Example:**
```json
{
  "projectId": "<PRJ_ID>",
  "employeeId": "<EMP_ID>",
  "hours": 6.5,
  "date": "2026-11-26",
  "task": "API Integration",
  "isBillable": true,
  "billingRate": 2000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "hours": 4,
  "task": "Backend work"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Falls back to hardcoded orgId `"6aa797278d301b4735f1d322"` (`L11,61`) if missing; queries/creates `TimeEntry`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: POST /api/v1/books/time-tracking/timesheet
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `createTimeEntry` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/time-tracking/timesheet" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0512: Time Tracking Entry — Update (`PUT /api/v1/books/time-tracking/timesheet/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `updateTimeEntry` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/time-tracking/timesheet/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `updateTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:74-82`) | `src/domains/books/routes/timeEntryRoutes.ts:9 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectId / project` | `string (ObjectId)` | No | Yes | `None` | Ref `BooksProject` | Project ID. |
| `employeeId` | `string (ObjectId)` | No | Yes | `None` | Ref `Employee` | Logged employee. |
| `hours / date / task / isBillable / billingRate` | `number / Date / string / boolean` | No | Yes | `task="General Development & Diagnostics" on read` | Schema validators | Time log details. |

- **Complete Valid JSON Example:**
```json
{
  "projectId": "<PRJ_ID>",
  "employeeId": "<EMP_ID>",
  "hours": 6.5,
  "date": "2026-11-26",
  "task": "API Integration",
  "isBillable": true,
  "billingRate": 2000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "hours": 4,
  "task": "Backend work"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndUpdate(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: PUT /api/v1/books/time-tracking/timesheet/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `updateTimeEntry` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/time-tracking/timesheet/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0513: Time Tracking Entry — Delete (`DELETE /api/v1/books/time-tracking/timesheet/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `deleteTimeEntry` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/time-tracking/timesheet/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `deleteTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:84-92`) | `src/domains/books/routes/timeEntryRoutes.ts:10 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "message": "Time Entry deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: DELETE /api/v1/books/time-tracking/timesheet/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `deleteTimeEntry` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/time-tracking/timesheet/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0514: Time Tracking Entry — List (`GET /api/v1/books/time-tracking/time-entries`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimeEntries` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-tracking/time-entries`
- **Module, Handler & Source:** `Books - timeEntry` | `getTimeEntries` (`src/domains/books/controllers/timeEntryController.ts:5-39`) | `src/domains/books/routes/timeEntryRoutes.ts:6 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimeEntries` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TimeEntry[]` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Falls back to hardcoded orgId `"6aa797278d301b4735f1d322"` (`L11,61`) if missing; queries/creates `TimeEntry`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimeEntries
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/time-tracking/time-entries
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimeEntries` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-tracking/time-entries" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0515: Time Tracking Entry — Get by ID (`GET /api/v1/books/time-tracking/time-entries/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimeEntryById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/time-tracking/time-entries/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `getTimeEntryById` (`src/domains/books/controllers/timeEntryController.ts:41-57`) | `src/domains/books/routes/timeEntryRoutes.ts:7 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimeEntryById` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findById(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimeEntryById
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/time-tracking/time-entries/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimeEntryById` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/time-tracking/time-entries/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0516: Time Tracking Entry — Create (`POST /api/v1/books/time-tracking/time-entries`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `createTimeEntry` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/time-tracking/time-entries`
- **Module, Handler & Source:** `Books - timeEntry` | `createTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:59-72`) | `src/domains/books/routes/timeEntryRoutes.ts:8 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectId / project` | `string (ObjectId)` | No | Yes | `None` | Ref `BooksProject` | Project ID. |
| `employeeId` | `string (ObjectId)` | No | Yes | `None` | Ref `Employee` | Logged employee. |
| `hours / date / task / isBillable / billingRate` | `number / Date / string / boolean` | No | Yes | `task="General Development & Diagnostics" on read` | Schema validators | Time log details. |

- **Complete Valid JSON Example:**
```json
{
  "projectId": "<PRJ_ID>",
  "employeeId": "<EMP_ID>",
  "hours": 6.5,
  "date": "2026-11-26",
  "task": "API Integration",
  "isBillable": true,
  "billingRate": 2000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "hours": 4,
  "task": "Backend work"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Falls back to hardcoded orgId `"6aa797278d301b4735f1d322"` (`L11,61`) if missing; queries/creates `TimeEntry`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: POST /api/v1/books/time-tracking/time-entries
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `createTimeEntry` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/time-tracking/time-entries" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0517: Time Tracking Entry — Update (`PUT /api/v1/books/time-tracking/time-entries/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `updateTimeEntry` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/time-tracking/time-entries/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `updateTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:74-82`) | `src/domains/books/routes/timeEntryRoutes.ts:9 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `projectId / project` | `string (ObjectId)` | No | Yes | `None` | Ref `BooksProject` | Project ID. |
| `employeeId` | `string (ObjectId)` | No | Yes | `None` | Ref `Employee` | Logged employee. |
| `hours / date / task / isBillable / billingRate` | `number / Date / string / boolean` | No | Yes | `task="General Development & Diagnostics" on read` | Schema validators | Time log details. |

- **Complete Valid JSON Example:**
```json
{
  "projectId": "<PRJ_ID>",
  "employeeId": "<EMP_ID>",
  "hours": 6.5,
  "date": "2026-11-26",
  "task": "API Integration",
  "isBillable": true,
  "billingRate": 2000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "hours": 4,
  "task": "Backend work"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndUpdate(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: PUT /api/v1/books/time-tracking/time-entries/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `updateTimeEntry` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/time-tracking/time-entries/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0518: Time Tracking Entry — Delete (`DELETE /api/v1/books/time-tracking/time-entries/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `deleteTimeEntry` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/time-tracking/time-entries/:id`
- **Module, Handler & Source:** `Books - timeEntry` | `deleteTimeEntry` (`src/domains/books/controllers/timeEntryController.ts:84-92`) | `src/domains/books/routes/timeEntryRoutes.ts:10 (mount app.ts:719)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteTimeEntry` *(mounted at `app.ts:719`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "message": "Time Entry deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Time Entry not found` | Entry ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteTimeEntry
    participant DB as MongoDB (timeentries)
    C->>Ctrl: DELETE /api/v1/books/time-tracking/time-entries/:id
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `deleteTimeEntry` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/time-tracking/time-entries/<TE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0529: Books Report: Drilldown (`GET /api/v1/books/reports/drilldown`)

**1. Overview**
- **Purpose & Business Use Case:** Multi-parameter transaction drilldown helper (`accountId`, `customerId`, `vendorId`, `itemId`, `projectId`, `expenseId`, `budgetId`) matching line-level source vouchers.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/drilldown`
- **Module, Handler & Source:** `Books - reports` | `getDrilldown` (`src/domains/books/controllers/drilldownController.ts:22`) | `src/domains/books/routes/reportsRoutes.ts:28 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDrilldown` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `accountId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `accountId`. |
| `customerId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `customerId`. |
| `vendorId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `vendorId`. |
| `itemId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `itemId`. |
| `itemName` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `itemName`. |
| `projectId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `projectId`. |
| `type` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `type`. |
| `date` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `date`. |
| `salesperson` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `salesperson`. |
| `title` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `title`. |
| `quoteNumber` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `quoteNumber`. |
| `expenseId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `expenseId`. |
| `budgetId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `budgetId`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/drilldownController.ts:22` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getDrilldown` report computation (`src/domains/books/controllers/drilldownController.ts:22`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDrilldown
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/drilldown
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/drilldown?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/drilldownController.ts:22`):** Computes financial analytics dynamically from source collections.

---

### API-0530: Books Report: ProfitAndLoss (`GET /api/v1/books/reports/profit-and-loss`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getProfitAndLoss` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/profit-and-loss`
- **Module, Handler & Source:** `Books - reports` | `getProfitAndLoss` (`src/domains/books/controllers/reportsController.ts:296`) | `src/domains/books/routes/reportsRoutes.ts:31 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProfitAndLoss` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `month` | `string` | No | `None` | Query filter | `OCT` | Report parameter `month`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:296` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getProfitAndLoss` report computation (`src/domains/books/controllers/reportsController.ts:296`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProfitAndLoss
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/profit-and-loss
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payrollrecords` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/profit-and-loss?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:296`):** Computes financial analytics dynamically from source collections.

---

### API-0531: Books Report: PayrollDrilldownReport (`GET /api/v1/books/reports/payroll-drilldown`)

**1. Overview**
- **Purpose & Business Use Case:** Strict Admin/HR/Finance RBAC check (`checkPayrollAccess`) ke saath company `payrollrecords`, `employees` aur `designations` se monthly department/designation payroll breakdown return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/payroll-drilldown`
- **Module, Handler & Source:** `Books - reports` | `getPayrollDrilldownReport` (`src/domains/books/controllers/reportsController.ts:429`) | `src/domains/books/routes/reportsRoutes.ts:32 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayrollDrilldownReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `month` | `string` | No | `None` | Query filter | `OCT` | Report parameter `month`. |
| `year` | `string` | No | `None` | Query filter | `2026` | Report parameter `year`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Payroll drilldown data retrieved successfully",
  "data": {
    "availablePeriods": [],
    "summary": {},
    "employees": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:429` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `403` | PERMISSION_DENIED | `Access Denied: You do not have permission to view confidential company payroll reports. Only Admin, HR, and Finance personnel are authorized to view compensation data.` | Caller lacks allowed HR/Admin/Finance role (`reportsController.ts:433-443`). |
| `500` | None | `Database connection unavailable` | `!mongoose.connection.db` (`L447`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `checkPayrollAccess(req)` returning `403 PERMISSION_DENIED` unless Admin/HR/Finance role; resolves `companyId` and queries `payrollrecords`, `employees`, `designations`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPayrollDrilldownReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/payroll-drilldown
    Ctrl->>Ctrl: checkPayrollAccess(req)
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payrollrecords, employees, designations` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Strong RBAC protection via `checkPayrollAccess` + `companyId` isolation; queries native `payrollrecords`/`employees`/`designations` collections.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/payroll-drilldown?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:432`):** Good role-gated payroll check (`403 PERMISSION_DENIED`).

---

### API-0532: Books Report: SalesByCustomer (`GET /api/v1/books/reports/sales-by-customer`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getSalesByCustomer` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/sales-by-customer`
- **Module, Handler & Source:** `Books - reports` | `getSalesByCustomer` (`src/domains/books/controllers/salesReportsController.ts:5`) | `src/domains/books/routes/reportsRoutes.ts:33 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesByCustomer` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/salesReportsController.ts:5` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getSalesByCustomer` report computation (`src/domains/books/controllers/salesReportsController.ts:5`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesByCustomer
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/sales-by-customer
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/sales-by-customer?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/salesReportsController.ts:5`):** Computes financial analytics dynamically from source collections.

---

### API-0533: Books Report: SalesByItem (`GET /api/v1/books/reports/sales-by-item`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getSalesByItem` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/sales-by-item`
- **Module, Handler & Source:** `Books - reports` | `getSalesByItem` (`src/domains/books/controllers/salesReportsController.ts:13`) | `src/domains/books/routes/reportsRoutes.ts:34 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesByItem` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/salesReportsController.ts:13` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getSalesByItem` report computation (`src/domains/books/controllers/salesReportsController.ts:13`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesByItem
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/sales-by-item
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/sales-by-item?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/salesReportsController.ts:13`):** Computes financial analytics dynamically from source collections.

---

### API-0534: Books Report: SalesBySalesPerson (`GET /api/v1/books/reports/sales-by-salesperson`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getSalesBySalesPerson` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/sales-by-salesperson`
- **Module, Handler & Source:** `Books - reports` | `getSalesBySalesPerson` (`src/domains/books/controllers/reportsController.ts:756`) | `src/domains/books/routes/reportsRoutes.ts:35 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesBySalesPerson` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-01-01` | Report parameter `startDate`. |
| `endDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-12-31` | Report parameter `endDate`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:756` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getSalesBySalesPerson` report computation (`src/domains/books/controllers/reportsController.ts:756`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesBySalesPerson
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/sales-by-salesperson
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/sales-by-salesperson?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:756`):** Computes financial analytics dynamically from source collections.

---

### API-0535: Books Report: SalesSummary (`GET /api/v1/books/reports/sales-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getSalesSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/sales-summary`
- **Module, Handler & Source:** `Books - reports` | `getSalesSummary` (`src/domains/books/controllers/salesReportsController.ts:33`) | `src/domains/books/routes/reportsRoutes.ts:36 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-01-01` | Report parameter `startDate`. |
| `endDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-12-31` | Report parameter `endDate`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/salesReportsController.ts:33` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getSalesSummary` report computation (`src/domains/books/controllers/salesReportsController.ts:33`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/sales-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/sales-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/salesReportsController.ts:33`):** Computes financial analytics dynamically from source collections.

---

### API-0536: Books Report: InventorySummary (`GET /api/v1/books/reports/inventory-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInventorySummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/inventory-summary`
- **Module, Handler & Source:** `Books - reports` | `getInventorySummary` (`src/domains/books/controllers/inventoryReportsController.ts:12`) | `src/domains/books/routes/reportsRoutes.ts:38 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventorySummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:12` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInventorySummary` report computation (`src/domains/books/controllers/inventoryReportsController.ts:12`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInventorySummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/inventory-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/inventory-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:12`):** Computes financial analytics dynamically from source collections.

---

### API-0537: Books Report: InventoryValuationSummary (`GET /api/v1/books/reports/inventory-valuation`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInventoryValuationSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/inventory-valuation`
- **Module, Handler & Source:** `Books - reports` | `getInventoryValuationSummary` (`src/domains/books/controllers/inventoryReportsController.ts:20`) | `src/domains/books/routes/reportsRoutes.ts:39 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventoryValuationSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:20` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInventoryValuationSummary` report computation (`src/domains/books/controllers/inventoryReportsController.ts:20`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInventoryValuationSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/inventory-valuation
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/inventory-valuation?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:20`):** Computes financial analytics dynamically from source collections.

---

### API-0538: Books Report: FifoCostLotTracking (`GET /api/v1/books/reports/fifo-tracking`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getFifoCostLotTracking` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/fifo-tracking`
- **Module, Handler & Source:** `Books - reports` | `getFifoCostLotTracking` (`src/domains/books/controllers/inventoryReportsController.ts:28`) | `src/domains/books/routes/reportsRoutes.ts:40 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getFifoCostLotTracking` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:28` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getFifoCostLotTracking` report computation (`src/domains/books/controllers/inventoryReportsController.ts:28`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getFifoCostLotTracking
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/fifo-tracking
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/fifo-tracking?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:28`):** Computes financial analytics dynamically from source collections.

---

### API-0539: Books Report: ProfitByItem (`GET /api/v1/books/reports/profit-by-item`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getProfitByItem` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/profit-by-item`
- **Module, Handler & Source:** `Books - reports` | `getProfitByItem` (`src/domains/books/controllers/reportsController.ts:776`) | `src/domains/books/routes/reportsRoutes.ts:42 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProfitByItem` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-01-01` | Report parameter `startDate`. |
| `endDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-12-31` | Report parameter `endDate`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:776` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getProfitByItem` report computation (`src/domains/books/controllers/reportsController.ts:776`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProfitByItem
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/profit-by-item
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/profit-by-item?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:776`):** Computes financial analytics dynamically from source collections.

---

### API-0540: Books Report: SalesChannelSync (`GET /api/v1/books/reports/sales-channel-sync`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getSalesChannelSync` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/sales-channel-sync`
- **Module, Handler & Source:** `Books - reports` | `getSalesChannelSync` (`src/domains/books/controllers/salesReportsController.ts:55`) | `src/domains/books/routes/reportsRoutes.ts:43 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesChannelSync` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/salesReportsController.ts:55` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getSalesChannelSync` report computation (`src/domains/books/controllers/salesReportsController.ts:55`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesChannelSync
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/sales-channel-sync
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/sales-channel-sync?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/salesReportsController.ts:55`):** Computes financial analytics dynamically from source collections.

---

### API-0541: Books Report: CommittedStockDetails (`GET /api/v1/books/reports/committed-stock`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getCommittedStockDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/committed-stock`
- **Module, Handler & Source:** `Books - reports` | `getCommittedStockDetails` (`src/domains/books/controllers/inventoryReportsController.ts:35`) | `src/domains/books/routes/reportsRoutes.ts:44 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCommittedStockDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:35` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getCommittedStockDetails` report computation (`src/domains/books/controllers/inventoryReportsController.ts:35`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCommittedStockDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/committed-stock
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/committed-stock?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:35`):** Computes financial analytics dynamically from source collections.

---

### API-0542: Books Report: InventoryAgingSummary (`GET /api/v1/books/reports/inventory-aging`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInventoryAgingSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/inventory-aging`
- **Module, Handler & Source:** `Books - reports` | `getInventoryAgingSummary` (`src/domains/books/controllers/inventoryReportsController.ts:42`) | `src/domains/books/routes/reportsRoutes.ts:45 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventoryAgingSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:42` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInventoryAgingSummary` report computation (`src/domains/books/controllers/inventoryReportsController.ts:42`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInventoryAgingSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/inventory-aging
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/inventory-aging?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:42`):** Computes financial analytics dynamically from source collections.

---

### API-0543: Books Report: StockSummary (`GET /api/v1/books/reports/stock-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getStockSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/stock-summary`
- **Module, Handler & Source:** `Books - reports` | `getStockSummary` (`src/domains/books/controllers/inventoryReportsController.ts:49`) | `src/domains/books/routes/reportsRoutes.ts:46 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getStockSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:49` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getStockSummary` report computation (`src/domains/books/controllers/inventoryReportsController.ts:49`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getStockSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/stock-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/stock-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:49`):** Computes financial analytics dynamically from source collections.

---

### API-0544: Books Report: InventoryAdjustmentSummary (`GET /api/v1/books/reports/inventory-adj-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInventoryAdjustmentSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/inventory-adj-summary`
- **Module, Handler & Source:** `Books - reports` | `getInventoryAdjustmentSummary` (`src/domains/books/controllers/inventoryReportsController.ts:56`) | `src/domains/books/routes/reportsRoutes.ts:47 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventoryAdjustmentSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:56` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInventoryAdjustmentSummary` report computation (`src/domains/books/controllers/inventoryReportsController.ts:56`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInventoryAdjustmentSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/inventory-adj-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/inventory-adj-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:56`):** Computes financial analytics dynamically from source collections.

---

### API-0545: Books Report: InventoryAdjustmentDetails (`GET /api/v1/books/reports/inventory-adj-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInventoryAdjustmentDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/inventory-adj-details`
- **Module, Handler & Source:** `Books - reports` | `getInventoryAdjustmentDetails` (`src/domains/books/controllers/inventoryReportsController.ts:63`) | `src/domains/books/routes/reportsRoutes.ts:48 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventoryAdjustmentDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:63` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInventoryAdjustmentDetails` report computation (`src/domains/books/controllers/inventoryReportsController.ts:63`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInventoryAdjustmentDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/inventory-adj-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/inventory-adj-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:63`):** Computes financial analytics dynamically from source collections.

---

### API-0546: Books Report: InventoryTurnoverByQuantity (`GET /api/v1/books/reports/turnover-qty`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInventoryTurnoverByQuantity` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/turnover-qty`
- **Module, Handler & Source:** `Books - reports` | `getInventoryTurnoverByQuantity` (`src/domains/books/controllers/inventoryReportsController.ts:70`) | `src/domains/books/routes/reportsRoutes.ts:49 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventoryTurnoverByQuantity` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:70` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInventoryTurnoverByQuantity` report computation (`src/domains/books/controllers/inventoryReportsController.ts:70`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInventoryTurnoverByQuantity
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/turnover-qty
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/turnover-qty?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:70`):** Computes financial analytics dynamically from source collections.

---

### API-0547: Books Report: ABCClassification (`GET /api/v1/books/reports/abc-classification`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getABCClassification` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/abc-classification`
- **Module, Handler & Source:** `Books - reports` | `getABCClassification` (`src/domains/books/controllers/inventoryReportsController.ts:77`) | `src/domains/books/routes/reportsRoutes.ts:50 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getABCClassification` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:77` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getABCClassification` report computation (`src/domains/books/controllers/inventoryReportsController.ts:77`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getABCClassification
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/abc-classification
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/abc-classification?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:77`):** Computes financial analytics dynamically from source collections.

---

### API-0548: Books Report: InventoryTurnoverByAmount (`GET /api/v1/books/reports/turnover-amount`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInventoryTurnoverByAmount` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/turnover-amount`
- **Module, Handler & Source:** `Books - reports` | `getInventoryTurnoverByAmount` (`src/domains/books/controllers/inventoryReportsController.ts:84`) | `src/domains/books/routes/reportsRoutes.ts:51 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInventoryTurnoverByAmount` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:84` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInventoryTurnoverByAmount` report computation (`src/domains/books/controllers/inventoryReportsController.ts:84`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInventoryTurnoverByAmount
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/turnover-amount
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/turnover-amount?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:84`):** Computes financial analytics dynamically from source collections.

---

### API-0549: Books Report: WeightedAverageCostSummary (`GET /api/v1/books/reports/weighted-average-cost`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getWeightedAverageCostSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/weighted-average-cost`
- **Module, Handler & Source:** `Books - reports` | `getWeightedAverageCostSummary` (`src/domains/books/controllers/inventoryReportsController.ts:91`) | `src/domains/books/routes/reportsRoutes.ts:52 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getWeightedAverageCostSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/inventoryReportsController.ts:91` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getWeightedAverageCostSummary` report computation (`src/domains/books/controllers/inventoryReportsController.ts:91`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getWeightedAverageCostSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/weighted-average-cost
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/weighted-average-cost?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/inventoryReportsController.ts:91`):** Computes financial analytics dynamically from source collections.

---

### API-0550: Books Report: CustomerBalances (`GET /api/v1/books/reports/customer-balances`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getCustomerBalances` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/customer-balances`
- **Module, Handler & Source:** `Books - reports` | `getCustomerBalances` (`src/domains/books/controllers/balanceReportsController.ts:9`) | `src/domains/books/routes/reportsRoutes.ts:55 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCustomerBalances` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/balanceReportsController.ts:9` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getCustomerBalances` report computation (`src/domains/books/controllers/balanceReportsController.ts:9`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerBalances
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/customer-balances
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/customer-balances?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/balanceReportsController.ts:9`):** Computes financial analytics dynamically from source collections.

---

### API-0551: Books Report: VendorBalances (`GET /api/v1/books/reports/vendor-balances`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getVendorBalances` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/vendor-balances`
- **Module, Handler & Source:** `Books - reports` | `getVendorBalances` (`src/domains/books/controllers/balanceReportsController.ts:19`) | `src/domains/books/routes/reportsRoutes.ts:56 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getVendorBalances` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/balanceReportsController.ts:19` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getVendorBalances` report computation (`src/domains/books/controllers/balanceReportsController.ts:19`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorBalances
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/vendor-balances
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/vendor-balances?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/balanceReportsController.ts:19`):** Computes financial analytics dynamically from source collections.

---

### API-0552: Books Report: BalanceSheet (`GET /api/v1/books/reports/balance-sheet`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getBalanceSheet` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/balance-sheet`
- **Module, Handler & Source:** `Books - reports` | `getBalanceSheet` (`src/domains/books/controllers/reportsController.ts:703`) | `src/domains/books/routes/reportsRoutes.ts:57 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBalanceSheet` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-01-01` | Report parameter `startDate`. |
| `endDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-12-31` | Report parameter `endDate`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:703` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getBalanceSheet` report computation (`src/domains/books/controllers/reportsController.ts:703`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBalanceSheet
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/balance-sheet
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/balance-sheet?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:703`):** Computes financial analytics dynamically from source collections.

---

### API-0553: Books Report: CashFlow (`GET /api/v1/books/reports/cash-flow`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getCashFlow` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/cash-flow`
- **Module, Handler & Source:** `Books - reports` | `getCashFlow` (`src/domains/books/controllers/reportsController.ts:713`) | `src/domains/books/routes/reportsRoutes.ts:58 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCashFlow` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:713` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getCashFlow` report computation (`src/domains/books/controllers/reportsController.ts:713`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCashFlow
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/cash-flow
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/cash-flow?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:713`):** Computes financial analytics dynamically from source collections.

---

### API-0554: Books Report: HorizontalPL (`GET /api/v1/books/reports/horizontal-pl`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getHorizontalPL` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/horizontal-pl`
- **Module, Handler & Source:** `Books - reports` | `getHorizontalPL` (`src/domains/books/controllers/reportsController.ts:722`) | `src/domains/books/routes/reportsRoutes.ts:60 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getHorizontalPL` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:722` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getHorizontalPL` report computation (`src/domains/books/controllers/reportsController.ts:722`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getHorizontalPL
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/horizontal-pl
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/horizontal-pl?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:722`):** Computes financial analytics dynamically from source collections.

---

### API-0555: Books Report: HorizontalBS (`GET /api/v1/books/reports/horizontal-bs`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getHorizontalBS` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/horizontal-bs`
- **Module, Handler & Source:** `Books - reports` | `getHorizontalBS` (`src/domains/books/controllers/reportsController.ts:731`) | `src/domains/books/routes/reportsRoutes.ts:61 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getHorizontalBS` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:731` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getHorizontalBS` report computation (`src/domains/books/controllers/reportsController.ts:731`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getHorizontalBS
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/horizontal-bs
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/horizontal-bs?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:731`):** Computes financial analytics dynamically from source collections.

---

### API-0556: Books Report: MovementOfEquity (`GET /api/v1/books/reports/movement-of-equity`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getMovementOfEquity` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/movement-of-equity`
- **Module, Handler & Source:** `Books - reports` | `getMovementOfEquity` (`src/domains/books/controllers/reportsController.ts:747`) | `src/domains/books/routes/reportsRoutes.ts:62 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getMovementOfEquity` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:747` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getMovementOfEquity` report computation (`src/domains/books/controllers/reportsController.ts:747`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getMovementOfEquity
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/movement-of-equity
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/movement-of-equity?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:747`):** Computes financial analytics dynamically from source collections.

---

### API-0557: Books Report: BusinessPerformanceRatios (`GET /api/v1/books/reports/business-performance-ratios`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getBusinessPerformanceRatios` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/business-performance-ratios`
- **Module, Handler & Source:** `Books - reports` | `getBusinessPerformanceRatios` (`src/domains/books/controllers/reportsController.ts:739`) | `src/domains/books/routes/reportsRoutes.ts:63 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBusinessPerformanceRatios` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:739` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getBusinessPerformanceRatios` report computation (`src/domains/books/controllers/reportsController.ts:739`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBusinessPerformanceRatios
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/business-performance-ratios
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/business-performance-ratios?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:739`):** Computes financial analytics dynamically from source collections.

---

### API-0558: Books Report: BusinessPerformanceRatios (`GET /api/v1/books/reports/business-ratios`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getBusinessPerformanceRatios` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/business-ratios`
- **Module, Handler & Source:** `Books - reports` | `getBusinessPerformanceRatios` (`src/domains/books/controllers/reportsController.ts:739`) | `src/domains/books/routes/reportsRoutes.ts:63 (mount app.ts:722)`
- **Status & Version:** Active (Alias of `/api/v1/books/reports/business-performance-ratios`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBusinessPerformanceRatios` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:739` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getBusinessPerformanceRatios` report computation (`src/domains/books/controllers/reportsController.ts:739`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBusinessPerformanceRatios
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/business-ratios
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/business-ratios?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:739`):** Computes financial analytics dynamically from source collections.

---

### API-0559: Books Report: TrialBalance (`GET /api/v1/books/reports/trial-balance`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getTrialBalance` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/trial-balance`
- **Module, Handler & Source:** `Books - reports` | `getTrialBalance` (`src/domains/books/controllers/reportsController.ts:227`) | `src/domains/books/routes/reportsRoutes.ts:64 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTrialBalance` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-01-01` | Report parameter `startDate`. |
| `endDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-12-31` | Report parameter `endDate`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:227` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getTrialBalance` report computation (`src/domains/books/controllers/reportsController.ts:227`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTrialBalance
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/trial-balance
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/trial-balance?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:227`):** Computes financial analytics dynamically from source collections.

---

### API-0560: Books Report: GeneralLedger (`GET /api/v1/books/reports/general-ledger`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getGeneralLedger` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/general-ledger`
- **Module, Handler & Source:** `Books - reports` | `getGeneralLedger` (`src/domains/books/controllers/reportsController.ts:238`) | `src/domains/books/routes/reportsRoutes.ts:65 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getGeneralLedger` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:238` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getGeneralLedger` report computation (`src/domains/books/controllers/reportsController.ts:238`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getGeneralLedger
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/general-ledger
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/general-ledger?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:238`):** Computes financial analytics dynamically from source collections.

---

### API-0561: Books Report: JournalReport (`GET /api/v1/books/reports/journal-report`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getJournalReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/journal-report`
- **Module, Handler & Source:** `Books - reports` | `getJournalReport` (`src/domains/books/controllers/reportsController.ts:247`) | `src/domains/books/routes/reportsRoutes.ts:66 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getJournalReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:247` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getJournalReport` report computation (`src/domains/books/controllers/reportsController.ts:247`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getJournalReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/journal-report
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/journal-report?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:247`):** Computes financial analytics dynamically from source collections.

---

### API-0562: Books Report: ReceivablesAging (`GET /api/v1/books/reports/receivables-aging`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getReceivablesAging` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/receivables-aging`
- **Module, Handler & Source:** `Books - reports` | `getReceivablesAging` (`src/domains/books/controllers/receivablesReportsController.ts:5`) | `src/domains/books/routes/reportsRoutes.ts:71 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReceivablesAging` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:5` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getReceivablesAging` report computation (`src/domains/books/controllers/receivablesReportsController.ts:5`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getReceivablesAging
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/receivables-aging
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/receivables-aging?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:5`):** Computes financial analytics dynamically from source collections.

---

### API-0563: Books Report: InvoiceDetails (`GET /api/v1/books/reports/invoice-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getInvoiceDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/invoice-details`
- **Module, Handler & Source:** `Books - reports` | `getInvoiceDetails` (`src/domains/books/controllers/receivablesReportsController.ts:13`) | `src/domains/books/routes/reportsRoutes.ts:72 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getInvoiceDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:13` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getInvoiceDetails` report computation (`src/domains/books/controllers/receivablesReportsController.ts:13`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInvoiceDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/invoice-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/invoice-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:13`):** Computes financial analytics dynamically from source collections.

---

### API-0564: Books Report: ARAgingDetails (`GET /api/v1/books/reports/ar-aging-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getARAgingDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/ar-aging-details`
- **Module, Handler & Source:** `Books - reports` | `getARAgingDetails` (`src/domains/books/controllers/receivablesReportsController.ts:22`) | `src/domains/books/routes/reportsRoutes.ts:74 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getARAgingDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:22` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getARAgingDetails` report computation (`src/domains/books/controllers/receivablesReportsController.ts:22`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getARAgingDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/ar-aging-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/ar-aging-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:22`):** Computes financial analytics dynamically from source collections.

---

### API-0565: Books Report: SalesOrderDetailsReport (`GET /api/v1/books/reports/so-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getSalesOrderDetailsReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/so-details`
- **Module, Handler & Source:** `Books - reports` | `getSalesOrderDetailsReport` (`src/domains/books/controllers/receivablesReportsController.ts:30`) | `src/domains/books/routes/reportsRoutes.ts:75 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesOrderDetailsReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:30` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getSalesOrderDetailsReport` report computation (`src/domains/books/controllers/receivablesReportsController.ts:30`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesOrderDetailsReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/so-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/so-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:30`):** Computes financial analytics dynamically from source collections.

---

### API-0566: Books Report: DeliveryChallanDetailsReport (`GET /api/v1/books/reports/delivery-challan-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getDeliveryChallanDetailsReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/delivery-challan-details`
- **Module, Handler & Source:** `Books - reports` | `getDeliveryChallanDetailsReport` (`src/domains/books/controllers/receivablesReportsController.ts:38`) | `src/domains/books/routes/reportsRoutes.ts:76 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDeliveryChallanDetailsReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:38` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getDeliveryChallanDetailsReport` report computation (`src/domains/books/controllers/receivablesReportsController.ts:38`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDeliveryChallanDetailsReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/delivery-challan-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/delivery-challan-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:38`):** Computes financial analytics dynamically from source collections.

---

### API-0567: Books Report: QuoteDetailsReport (`GET /api/v1/books/reports/quote-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getQuoteDetailsReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/quote-details`
- **Module, Handler & Source:** `Books - reports` | `getQuoteDetailsReport` (`src/domains/books/controllers/receivablesReportsController.ts:46`) | `src/domains/books/routes/reportsRoutes.ts:77 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getQuoteDetailsReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:46` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getQuoteDetailsReport` report computation (`src/domains/books/controllers/receivablesReportsController.ts:46`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getQuoteDetailsReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/quote-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/quote-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:46`):** Computes financial analytics dynamically from source collections.

---

### API-0568: Books Report: QuoteItemDetailsReport (`GET /api/v1/books/reports/quote-item-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getQuoteItemDetailsReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/quote-item-details`
- **Module, Handler & Source:** `Books - reports` | `getQuoteItemDetailsReport` (`src/domains/books/controllers/receivablesReportsController.ts:54`) | `src/domains/books/routes/reportsRoutes.ts:78 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getQuoteItemDetailsReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:54` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getQuoteItemDetailsReport` report computation (`src/domains/books/controllers/receivablesReportsController.ts:54`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getQuoteItemDetailsReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/quote-item-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/quote-item-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:54`):** Computes financial analytics dynamically from source collections.

---

### API-0569: Books Report: ReceivableSummary (`GET /api/v1/books/reports/receivable-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getReceivableSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/receivable-summary`
- **Module, Handler & Source:** `Books - reports` | `getReceivableSummary` (`src/domains/books/controllers/receivablesReportsController.ts:61`) | `src/domains/books/routes/reportsRoutes.ts:79 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReceivableSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:61` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getReceivableSummary` report computation (`src/domains/books/controllers/receivablesReportsController.ts:61`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getReceivableSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/receivable-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/receivable-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:61`):** Computes financial analytics dynamically from source collections.

---

### API-0570: Books Report: ReceivableDetails (`GET /api/v1/books/reports/receivable-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getReceivableDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/receivable-details`
- **Module, Handler & Source:** `Books - reports` | `getReceivableDetails` (`src/domains/books/controllers/receivablesReportsController.ts:69`) | `src/domains/books/routes/reportsRoutes.ts:80 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReceivableDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/receivablesReportsController.ts:69` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getReceivableDetails` report computation (`src/domains/books/controllers/receivablesReportsController.ts:69`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getReceivableDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/receivable-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/receivable-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/receivablesReportsController.ts:69`):** Computes financial analytics dynamically from source collections.

---

### API-0571: Books Report: PayablesAging (`GET /api/v1/books/reports/payables-aging`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPayablesAging` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/payables-aging`
- **Module, Handler & Source:** `Books - reports` | `getPayablesAging` (`src/domains/books/controllers/payablesReportsController.ts:5`) | `src/domains/books/routes/reportsRoutes.ts:82 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayablesAging` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:5` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPayablesAging` report computation (`src/domains/books/controllers/payablesReportsController.ts:5`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPayablesAging
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/payables-aging
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/payables-aging?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:5`):** Computes financial analytics dynamically from source collections.

---

### API-0572: Books Report: PurchaseOrderDetails (`GET /api/v1/books/reports/po-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPurchaseOrderDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/po-details`
- **Module, Handler & Source:** `Books - reports` | `getPurchaseOrderDetails` (`src/domains/books/controllers/payablesReportsController.ts:13`) | `src/domains/books/routes/reportsRoutes.ts:83 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPurchaseOrderDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:13` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPurchaseOrderDetails` report computation (`src/domains/books/controllers/payablesReportsController.ts:13`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPurchaseOrderDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/po-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/po-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:13`):** Computes financial analytics dynamically from source collections.

---

### API-0573: Books Report: APAgingDetails (`GET /api/v1/books/reports/ap-aging-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getAPAgingDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/ap-aging-details`
- **Module, Handler & Source:** `Books - reports` | `getAPAgingDetails` (`src/domains/books/controllers/payablesReportsController.ts:21`) | `src/domains/books/routes/reportsRoutes.ts:85 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAPAgingDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:21` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getAPAgingDetails` report computation (`src/domains/books/controllers/payablesReportsController.ts:21`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAPAgingDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/ap-aging-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/ap-aging-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:21`):** Computes financial analytics dynamically from source collections.

---

### API-0574: Books Report: VendorCreditDetailsReport (`GET /api/v1/books/reports/vendor-credit-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getVendorCreditDetailsReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/vendor-credit-details`
- **Module, Handler & Source:** `Books - reports` | `getVendorCreditDetailsReport` (`src/domains/books/controllers/payablesReportsController.ts:29`) | `src/domains/books/routes/reportsRoutes.ts:86 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getVendorCreditDetailsReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:29` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getVendorCreditDetailsReport` report computation (`src/domains/books/controllers/payablesReportsController.ts:29`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorCreditDetailsReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/vendor-credit-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/vendor-credit-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:29`):** Computes financial analytics dynamically from source collections.

---

### API-0575: Books Report: PayablesRefundHistory (`GET /api/v1/books/reports/payables-refund-history`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPayablesRefundHistory` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/payables-refund-history`
- **Module, Handler & Source:** `Books - reports` | `getPayablesRefundHistory` (`src/domains/books/controllers/payablesReportsController.ts:37`) | `src/domains/books/routes/reportsRoutes.ts:87 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayablesRefundHistory` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:37` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPayablesRefundHistory` report computation (`src/domains/books/controllers/payablesReportsController.ts:37`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPayablesRefundHistory
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/payables-refund-history
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/payables-refund-history?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:37`):** Computes financial analytics dynamically from source collections.

---

### API-0576: Books Report: PurchaseOrdersByVendor (`GET /api/v1/books/reports/po-by-vendor`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPurchaseOrdersByVendor` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/po-by-vendor`
- **Module, Handler & Source:** `Books - reports` | `getPurchaseOrdersByVendor` (`src/domains/books/controllers/payablesReportsController.ts:45`) | `src/domains/books/routes/reportsRoutes.ts:88 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPurchaseOrdersByVendor` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:45` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPurchaseOrdersByVendor` report computation (`src/domains/books/controllers/payablesReportsController.ts:45`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPurchaseOrdersByVendor
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/po-by-vendor
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/po-by-vendor?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:45`):** Computes financial analytics dynamically from source collections.

---

### API-0577: Books Report: PurchaseOrderByItem (`GET /api/v1/books/reports/po-by-item`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPurchaseOrderByItem` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/po-by-item`
- **Module, Handler & Source:** `Books - reports` | `getPurchaseOrderByItem` (`src/domains/books/controllers/payablesReportsController.ts:53`) | `src/domains/books/routes/reportsRoutes.ts:89 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPurchaseOrderByItem` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:53` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPurchaseOrderByItem` report computation (`src/domains/books/controllers/payablesReportsController.ts:53`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPurchaseOrderByItem
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/po-by-item
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/po-by-item?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:53`):** Computes financial analytics dynamically from source collections.

---

### API-0578: Books Report: PayableSummary (`GET /api/v1/books/reports/payable-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPayableSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/payable-summary`
- **Module, Handler & Source:** `Books - reports` | `getPayableSummary` (`src/domains/books/controllers/payablesReportsController.ts:61`) | `src/domains/books/routes/reportsRoutes.ts:90 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayableSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:61` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPayableSummary` report computation (`src/domains/books/controllers/payablesReportsController.ts:61`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPayableSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/payable-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/payable-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:61`):** Computes financial analytics dynamically from source collections.

---

### API-0579: Books Report: PayableDetails (`GET /api/v1/books/reports/payable-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPayableDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/payable-details`
- **Module, Handler & Source:** `Books - reports` | `getPayableDetails` (`src/domains/books/controllers/payablesReportsController.ts:69`) | `src/domains/books/routes/reportsRoutes.ts:91 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayableDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payablesReportsController.ts:69` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPayableDetails` report computation (`src/domains/books/controllers/payablesReportsController.ts:69`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPayableDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/payable-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/payable-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/payablesReportsController.ts:69`):** Computes financial analytics dynamically from source collections.

---

### API-0580: Books Report: ExpensesByCategory (`GET /api/v1/books/reports/expenses-by-category`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getExpensesByCategory` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/expenses-by-category`
- **Module, Handler & Source:** `Books - reports` | `getExpensesByCategory` (`src/domains/books/controllers/purchasesReportsController.ts:5`) | `src/domains/books/routes/reportsRoutes.ts:97 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getExpensesByCategory` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/purchasesReportsController.ts:5` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getExpensesByCategory` report computation (`src/domains/books/controllers/purchasesReportsController.ts:5`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getExpensesByCategory
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/expenses-by-category
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/expenses-by-category?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/purchasesReportsController.ts:5`):** Computes financial analytics dynamically from source collections.

---

### API-0581: Books Report: ExpenseDetails (`GET /api/v1/books/reports/expense-details`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getExpenseDetails` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/expense-details`
- **Module, Handler & Source:** `Books - reports` | `getExpenseDetails` (`src/domains/books/controllers/purchasesReportsController.ts:13`) | `src/domains/books/routes/reportsRoutes.ts:98 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getExpenseDetails` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/purchasesReportsController.ts:13` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getExpenseDetails` report computation (`src/domains/books/controllers/purchasesReportsController.ts:13`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getExpenseDetails
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/expense-details
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/expense-details?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/purchasesReportsController.ts:13`):** Computes financial analytics dynamically from source collections.

---

### API-0582: Books Report: PurchasesByVendor (`GET /api/v1/books/reports/purchases-by-vendor`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPurchasesByVendor` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/purchases-by-vendor`
- **Module, Handler & Source:** `Books - reports` | `getPurchasesByVendor` (`src/domains/books/controllers/purchasesReportsController.ts:23`) | `src/domains/books/routes/reportsRoutes.ts:99 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPurchasesByVendor` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/purchasesReportsController.ts:23` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPurchasesByVendor` report computation (`src/domains/books/controllers/purchasesReportsController.ts:23`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPurchasesByVendor
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/purchases-by-vendor
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/purchases-by-vendor?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/purchasesReportsController.ts:23`):** Computes financial analytics dynamically from source collections.

---

### API-0583: Books Report: PurchasesByItem (`GET /api/v1/books/reports/purchases-by-item`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPurchasesByItem` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/purchases-by-item`
- **Module, Handler & Source:** `Books - reports` | `getPurchasesByItem` (`src/domains/books/controllers/purchasesReportsController.ts:31`) | `src/domains/books/routes/reportsRoutes.ts:100 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPurchasesByItem` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/purchasesReportsController.ts:31` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPurchasesByItem` report computation (`src/domains/books/controllers/purchasesReportsController.ts:31`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPurchasesByItem
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/purchases-by-item
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/purchases-by-item?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/purchasesReportsController.ts:31`):** Computes financial analytics dynamically from source collections.

---

### API-0584: Books Report: ProjectSummary (`GET /api/v1/books/reports/project-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getProjectSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/project-summary`
- **Module, Handler & Source:** `Books - reports` | `getProjectSummary` (`src/domains/books/controllers/otherReportsController.ts:5`) | `src/domains/books/routes/reportsRoutes.ts:101 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getProjectSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/otherReportsController.ts:5` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getProjectSummary` report computation (`src/domains/books/controllers/otherReportsController.ts:5`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getProjectSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/project-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/project-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/otherReportsController.ts:5`):** Computes financial analytics dynamically from source collections.

---

### API-0585: Time Tracking Entry — Delete (`GET /api/v1/books/reports/timesheet-profitability`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimesheetProfitability` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/timesheet-profitability`
- **Module, Handler & Source:** `Books - reports` | `getTimesheetProfitability` (`src/domains/books/controllers/timeEntryController.ts:84-92`) | `src/domains/books/routes/reportsRoutes.ts:102 (mount app.ts:722)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimesheetProfitability` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimesheetProfitability
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/reports/timesheet-profitability
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimesheetProfitability` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/timesheet-profitability" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0586: Books Report: PaymentsReceivedReport (`GET /api/v1/books/reports/payments-received-report`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPaymentsReceivedReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/payments-received-report`
- **Module, Handler & Source:** `Books - reports` | `getPaymentsReceivedReport` (`src/domains/books/controllers/otherReportsController.ts:21`) | `src/domains/books/routes/reportsRoutes.ts:103 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPaymentsReceivedReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/otherReportsController.ts:21` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPaymentsReceivedReport` report computation (`src/domains/books/controllers/otherReportsController.ts:21`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPaymentsReceivedReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/payments-received-report
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/payments-received-report?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/otherReportsController.ts:21`):** Computes financial analytics dynamically from source collections.

---

### API-0587: Books Report: PaymentsMadeReport (`GET /api/v1/books/reports/payments-made-report`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getPaymentsMadeReport` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/payments-made-report`
- **Module, Handler & Source:** `Books - reports` | `getPaymentsMadeReport` (`src/domains/books/controllers/otherReportsController.ts:29`) | `src/domains/books/routes/reportsRoutes.ts:104 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPaymentsMadeReport` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/otherReportsController.ts:29` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getPaymentsMadeReport` report computation (`src/domains/books/controllers/otherReportsController.ts:29`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPaymentsMadeReport
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/payments-made-report
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/payments-made-report?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/otherReportsController.ts:29`):** Computes financial analytics dynamically from source collections.

---

### API-0588: Books Report: TaxSummary (`GET /api/v1/books/reports/tax-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getTaxSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/tax-summary`
- **Module, Handler & Source:** `Books - reports` | `getTaxSummary` (`src/domains/books/controllers/otherReportsController.ts:37`) | `src/domains/books/routes/reportsRoutes.ts:105 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTaxSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/otherReportsController.ts:37` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getTaxSummary` report computation (`src/domains/books/controllers/otherReportsController.ts:37`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTaxSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/tax-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/tax-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/otherReportsController.ts:37`):** Computes financial analytics dynamically from source collections.

---

### API-0589: Books Report: BudgetVsActual (`GET /api/v1/books/reports/budget-vs-actual`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getBudgetVsActual` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/budget-vs-actual`
- **Module, Handler & Source:** `Books - reports` | `getBudgetVsActual` (`src/domains/books/controllers/otherReportsController.ts:45`) | `src/domains/books/routes/reportsRoutes.ts:106 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBudgetVsActual` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/otherReportsController.ts:45` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getBudgetVsActual` report computation (`src/domains/books/controllers/otherReportsController.ts:45`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBudgetVsActual
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/budget-vs-actual
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/budget-vs-actual?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/otherReportsController.ts:45`):** Computes financial analytics dynamically from source collections.

---

### API-0590: Books Report: ActivityLog (`GET /api/v1/books/reports/activity-log`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getActivityLog` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/activity-log`
- **Module, Handler & Source:** `Books - reports` | `getActivityLog` (`src/domains/books/controllers/otherReportsController.ts:53`) | `src/domains/books/routes/reportsRoutes.ts:107 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getActivityLog` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/otherReportsController.ts:53` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getActivityLog` report computation (`src/domains/books/controllers/otherReportsController.ts:53`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getActivityLog
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/activity-log
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/activity-log?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/otherReportsController.ts:53`):** Computes financial analytics dynamically from source collections.

---

### API-0591: Books Report: DayBook (`GET /api/v1/books/reports/day-book`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getDayBook` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/day-book`
- **Module, Handler & Source:** `Books - reports` | `getDayBook` (`src/domains/books/controllers/reportsController.ts:261`) | `src/domains/books/routes/reportsRoutes.ts:109 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDayBook` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:261` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getDayBook` report computation (`src/domains/books/controllers/reportsController.ts:261`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDayBook
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/day-book
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/day-book?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:261`):** Computes financial analytics dynamically from source collections.

---

### API-0592: Books Report: AccountTransactions (`GET /api/v1/books/reports/account-transactions`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getAccountTransactions` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/account-transactions`
- **Module, Handler & Source:** `Books - reports` | `getAccountTransactions` (`src/domains/books/controllers/reportsController.ts:269`) | `src/domains/books/routes/reportsRoutes.ts:110 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccountTransactions` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `accountId` | `string` | No | `None` | Query filter | `<VAL>` | Report parameter `accountId`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:269` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getAccountTransactions` report computation (`src/domains/books/controllers/reportsController.ts:269`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccountTransactions
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/account-transactions
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/account-transactions?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:269`):** Computes financial analytics dynamically from source collections.

---

### API-0593: Books Report: AccountTypeSummary (`GET /api/v1/books/reports/account-type-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getAccountTypeSummary` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/account-type-summary`
- **Module, Handler & Source:** `Books - reports` | `getAccountTypeSummary` (`src/domains/books/controllers/reportsController.ts:277`) | `src/domains/books/routes/reportsRoutes.ts:111 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccountTypeSummary` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:277` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getAccountTypeSummary` report computation (`src/domains/books/controllers/reportsController.ts:277`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccountTypeSummary
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/account-type-summary
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/account-type-summary?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:277`):** Computes financial analytics dynamically from source collections.

---

### API-0594: Books Report: DetailedGeneralLedger (`GET /api/v1/books/reports/detailed-general-ledger`)

**1. Overview**
- **Purpose & Business Use Case:** Financial/operational Books report handler `getDetailedGeneralLedger` supporting date-range filtering via `ReportsService` / `LedgerService` / Mongoose aggregations.
- **Method & Full Endpoint:** `GET /api/v1/books/reports/detailed-general-ledger`
- **Module, Handler & Source:** `Books - reports` | `getDetailedGeneralLedger` (`src/domains/books/controllers/reportsController.ts:285`) | `src/domains/books/routes/reportsRoutes.ts:112 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDetailedGeneralLedger` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-01-01` | Report parameter `startDate`. |
| `endDate` | `string` | No | `None` | ISO Date (`YYYY-MM-DD`) | `2026-12-31` | Report parameter `endDate`. |
| `companyId / orgId` | `string` | No | ``req.org._id`` | Fallback company resolver | `<ORG_ID>` | Optional tenant context. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/reportsController.ts:285` | Computed report rows/summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves target tenant company/orgId and runs `getDetailedGeneralLedger` report computation (`src/domains/books/controllers/reportsController.ts:285`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDetailedGeneralLedger
    participant DB as MongoDB / ReportsService
    C->>Ctrl: GET /api/v1/books/reports/detailed-general-ledger
    Ctrl->>DB: Aggregate report data for org
    Ctrl-->>C: 200 report data
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, bills, expenses, ledgerentries, products, paymentsreceived, paymentsmade` | `find / aggregate / distinct` | Tenant company filter + optional query dates/IDs | Tenant / date indexes where defined | None |

**11. Side Effects and Dependencies**
None (Read-only analytical report).

**12. Security and Performance**
Read-only aggregation; returns large arrays before `apiContract` slicing on array reports.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports/detailed-general-ledger?startDate=2026-01-01&endDate=2026-12-31" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/reportsController.ts:285`):** Computes financial analytics dynamically from source collections.

---

### API-0595: Books Reports Root Index Stub (`GET /api/v1/books/reports`)

**1. Overview**
- **Purpose & Business Use Case:** Books Reports router root status check endpoint returning static `data: []`.
- **Method & Full Endpoint:** `GET /api/v1/books/reports`
- **Module, Handler & Source:** `Books - reports` | `inline handler` (`src/domains/books/routes/reportsRoutes.ts:114`) | `src/domains/books/routes/reportsRoutes.ts:114 (mount app.ts:722)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `inline handler` *(mounted at `app.ts:722`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Reports API active",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array` | No | `Static `[]`` | Empty array. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate and returns `{ success: true, message: "Reports API active", data: [] }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as reportsRoutes (L114)
    C->>R: GET /api/v1/books/reports
    R-->>C: 200 Reports API active
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(1)$ health/index stub.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reports" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/routes/reportsRoutes.ts:114`):** Empty index stub.

---

### API-0596: HRMS: getEmployees (`GET /api/v1/books/hrms/employees`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getEmployees` (hrms/employees) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/employees`
- **Module, Handler & Source:** `Books HRMS - employee` | `getEmployees` (`src/domains/books/controllers/employeeController.ts:4`) | `src/domains/books/routes/employeeRoutes.ts:13 (mount app.ts:723)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getEmployees` *(mounted at `app.ts:723`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `status` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `status`. |
| `department` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `department`. |
| `search` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `search`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeController.ts:4` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeController.ts:4` (`getEmployees`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getEmployees
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/employees
    Ctrl->>DB: getEmployees
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee` | `getEmployees` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/employees" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/employeeController.ts:4`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0597: HRMS: getOrgHierarchy (`GET /api/v1/books/hrms/employees/hierarchy`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getOrgHierarchy` (hrms/employees/hierarchy) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/employees/hierarchy`
- **Module, Handler & Source:** `Books HRMS - employee` | `getOrgHierarchy` (`src/domains/books/controllers/employeeController.ts:111`) | `src/domains/books/routes/employeeRoutes.ts:14 (mount app.ts:723)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getOrgHierarchy` *(mounted at `app.ts:723`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeController.ts:111` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeController.ts:111` (`getOrgHierarchy`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getOrgHierarchy
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/employees/hierarchy
    Ctrl->>DB: getOrgHierarchy
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee` | `getOrgHierarchy` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/employees/hierarchy" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/employeeController.ts:111`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0598: HRMS: getEmployeeById (`GET /api/v1/books/hrms/employees/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getEmployeeById` (hrms/employees/:id) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/employees/:id`
- **Module, Handler & Source:** `Books HRMS - employee` | `getEmployeeById` (`src/domains/books/controllers/employeeController.ts:35`) | `src/domains/books/routes/employeeRoutes.ts:15 (mount app.ts:723)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getEmployeeById` *(mounted at `app.ts:723`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeController.ts:35` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Employee not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeController.ts:35` (`getEmployeeById`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getEmployeeById
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/employees/:id
    Ctrl->>DB: getEmployeeById
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee` | `getEmployeeById` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeController.ts:35`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/employees/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeController.ts:35`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0599: HRMS: createEmployee (`POST /api/v1/books/hrms/employees`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `createEmployee` (hrms/employees) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/employees`
- **Module, Handler & Source:** `Books HRMS - employee` | `createEmployee` (`src/domains/books/controllers/employeeController.ts:47`) | `src/domains/books/routes/employeeRoutes.ts:16 (mount app.ts:723)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createEmployee` *(mounted at `app.ts:723`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `orgId`. |
| `companyId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `companyId`. |
| `employeeCode` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `employeeCode`. |
| `firstName` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `firstName`. |
| `employeeName` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `employeeName`. |
| `lastName` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `lastName`. |

- **Complete Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>",
  "employeeCode": "<VALUE>",
  "firstName": "<VALUE>",
  "employeeName": "<VALUE>",
  "lastName": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeController.ts:47` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeController.ts:47` (`createEmployee`) scoped by `orgId`/`companyId`.
3. Returns `201` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as createEmployee
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/employees
    Ctrl->>DB: createEmployee
    Ctrl-->>C: 201 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee, employee` | `createEmployee` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/employees" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/employeeController.ts:47`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0600: HRMS: updateEmployee (`PUT /api/v1/books/hrms/employees/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `updateEmployee` (hrms/employees/:id) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/employees/:id`
- **Module, Handler & Source:** `Books HRMS - employee` | `updateEmployee` (`src/domains/books/controllers/employeeController.ts:79`) | `src/domains/books/routes/employeeRoutes.ts:17 (mount app.ts:723)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateEmployee` *(mounted at `app.ts:723`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `firstName` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `firstName`. |
| `lastName` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `lastName`. |
| `employeeName` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `employeeName`. |

- **Complete Valid JSON Example:**
```json
{
  "firstName": "<VALUE>",
  "lastName": "<VALUE>",
  "employeeName": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "firstName": "<VALUE>",
  "lastName": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeController.ts:79` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Employee not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeController.ts:79` (`updateEmployee`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as updateEmployee
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/employees/:id
    Ctrl->>DB: updateEmployee
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee` | `updateEmployee` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeController.ts:79`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/employees/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeController.ts:79`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0601: HRMS: deleteEmployee (`DELETE /api/v1/books/hrms/employees/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `deleteEmployee` (hrms/employees/:id) endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/hrms/employees/:id`
- **Module, Handler & Source:** `Books HRMS - employee` | `deleteEmployee` (`src/domains/books/controllers/employeeController.ts:99`) | `src/domains/books/routes/employeeRoutes.ts:18 (mount app.ts:723)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteEmployee` *(mounted at `app.ts:723`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeController.ts:99` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Employee not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeController.ts:99` (`deleteEmployee`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as deleteEmployee
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: DELETE /api/v1/books/hrms/employees/:id
    Ctrl->>DB: deleteEmployee
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee` | `deleteEmployee` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeController.ts:99`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/hrms/employees/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeController.ts:99`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0602: HRMS: getAttendanceRecords (`GET /api/v1/books/hrms/attendance`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getAttendanceRecords` (hrms/attendance) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/attendance`
- **Module, Handler & Source:** `Books HRMS - attendance` | `getAttendanceRecords` (`src/domains/books/controllers/attendanceController.ts:141`) | `src/domains/books/routes/attendanceRoutes.ts:11 (mount app.ts:724)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAttendanceRecords` *(mounted at `app.ts:724`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `employeeId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `employeeId`. |
| `status` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `status`. |
| `startDate` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `startDate`. |
| `endDate` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `endDate`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/attendanceController.ts:141` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/attendanceController.ts:141` (`getAttendanceRecords`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getAttendanceRecords
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/attendance
    Ctrl->>DB: getAttendanceRecords
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `attendance` | `getAttendanceRecords` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/attendance" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/attendanceController.ts:141`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0603: HRMS: getMonthlyAttendanceSummary (`GET /api/v1/books/hrms/attendance/monthly-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getMonthlyAttendanceSummary` (hrms/attendance/monthly-summary) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/attendance/monthly-summary`
- **Module, Handler & Source:** `Books HRMS - attendance` | `getMonthlyAttendanceSummary` (`src/domains/books/controllers/attendanceController.ts:169`) | `src/domains/books/routes/attendanceRoutes.ts:12 (mount app.ts:724)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getMonthlyAttendanceSummary` *(mounted at `app.ts:724`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `month` | `string` | No | `None` | Filter param | `11` | Query parameter `month`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/attendanceController.ts:169` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/attendanceController.ts:169` (`getMonthlyAttendanceSummary`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getMonthlyAttendanceSummary
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/attendance/monthly-summary
    Ctrl->>DB: getMonthlyAttendanceSummary
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `attendance` | `getMonthlyAttendanceSummary` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/attendance/monthly-summary" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/attendanceController.ts:169`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0604: HRMS: recordPunch (`POST /api/v1/books/hrms/attendance/punch`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `recordPunch` (hrms/attendance/punch) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/attendance/punch`
- **Module, Handler & Source:** `Books HRMS - attendance` | `recordPunch` (`src/domains/books/controllers/attendanceController.ts:5`) | `src/domains/books/routes/attendanceRoutes.ts:13 (mount app.ts:724)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `recordPunch` *(mounted at `app.ts:724`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `orgId`. |
| `companyId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `companyId`. |
| `employeeId` | `string` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `employeeId`. |
| `punchType` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `punchType`. |
| `timestamp` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `timestamp`. |
| `notes` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `notes`. |
| `biometricDeviceId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `biometricDeviceId`. |
| `shift` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `shift`. |
| `punchSource` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `punchSource`. |

- **Complete Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>",
  "employeeId": "<VALUE>",
  "punchType": "<VALUE>",
  "timestamp": "<VALUE>",
  "notes": "<VALUE>",
  "biometricDeviceId": "<VALUE>",
  "shift": "<VALUE>",
  "punchSource": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/attendanceController.ts:5` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `employeeId is required` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/attendanceController.ts:5` (`recordPunch`) scoped by `orgId`/`companyId`.
3. Returns `201` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as recordPunch
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/attendance/punch
    Ctrl->>DB: recordPunch
    Ctrl-->>C: 201 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `attendance, employee, attendance` | `recordPunch` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/attendance/punch" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/attendanceController.ts:5`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0605: HRMS: bulkSyncBiometricLogs (`POST /api/v1/books/hrms/attendance/biometric-sync`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `bulkSyncBiometricLogs` (hrms/attendance/biometric-sync) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/attendance/biometric-sync`
- **Module, Handler & Source:** `Books HRMS - attendance` | `bulkSyncBiometricLogs` (`src/domains/books/controllers/attendanceController.ts:74`) | `src/domains/books/routes/attendanceRoutes.ts:14 (mount app.ts:724)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `bulkSyncBiometricLogs` *(mounted at `app.ts:724`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `orgId`. |
| `companyId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `companyId`. |
| `logs` | `array` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `logs`. |

- **Complete Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>",
  "logs": []
}
```
- **Minimum Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/attendanceController.ts:74` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Logs array is required` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/attendanceController.ts:74` (`bulkSyncBiometricLogs`) scoped by `orgId`/`companyId`.
3. Returns `201` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as bulkSyncBiometricLogs
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/attendance/biometric-sync
    Ctrl->>DB: bulkSyncBiometricLogs
    Ctrl-->>C: 201 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee, attendance, att` | `bulkSyncBiometricLogs` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/attendance/biometric-sync" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/attendanceController.ts:74`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0606: HRMS: getLeaveApplications (`GET /api/v1/books/hrms/leaves`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getLeaveApplications` (hrms/leaves) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/leaves`
- **Module, Handler & Source:** `Books HRMS - leave` | `getLeaveApplications` (`src/domains/books/controllers/leaveController.ts:37`) | `src/domains/books/routes/leaveRoutes.ts:12 (mount app.ts:725)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getLeaveApplications` *(mounted at `app.ts:725`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `employeeId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `employeeId`. |
| `status` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `status`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/leaveController.ts:37` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/leaveController.ts:37` (`getLeaveApplications`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getLeaveApplications
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/leaves
    Ctrl->>DB: getLeaveApplications
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `leaveapplication` | `getLeaveApplications` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/leaves" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/leaveController.ts:37`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0607: HRMS: applyLeave (`POST /api/v1/books/hrms/leaves/apply`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `applyLeave` (hrms/leaves/apply) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/leaves/apply`
- **Module, Handler & Source:** `Books HRMS - leave` | `applyLeave` (`src/domains/books/controllers/leaveController.ts:6`) | `src/domains/books/routes/leaveRoutes.ts:13 (mount app.ts:725)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `applyLeave` *(mounted at `app.ts:725`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `orgId`. |
| `companyId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `companyId`. |
| `employeeId` | `string` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `employeeId`. |
| `leaveType` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `leaveType`. |
| `startDate` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `startDate`. |
| `endDate` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `endDate`. |
| `totalDays` | `number` | No | Yes | `None` | Controller/Mongoose check | Payload field `totalDays`. |
| `reason` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `reason`. |

- **Complete Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>",
  "employeeId": "<VALUE>",
  "leaveType": "<VALUE>",
  "startDate": "<VALUE>",
  "endDate": "<VALUE>",
  "totalDays": 10,
  "reason": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/leaveController.ts:6` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Employee not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/leaveController.ts:6` (`applyLeave`) scoped by `orgId`/`companyId`.
3. Returns `201` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as applyLeave
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/leaves/apply
    Ctrl->>DB: applyLeave
    Ctrl-->>C: 201 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee, application` | `applyLeave` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/leaves/apply" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/leaveController.ts:6`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0608: HRMS: approveLeave (`PUT /api/v1/books/hrms/leaves/:id/approve`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `approveLeave` (hrms/leaves/:id/approve) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/leaves/:id/approve`
- **Module, Handler & Source:** `Books HRMS - leave` | `approveLeave` (`src/domains/books/controllers/leaveController.ts:59`) | `src/domains/books/routes/leaveRoutes.ts:14 (mount app.ts:725)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `approveLeave` *(mounted at `app.ts:725`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `approvedBy` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `approvedBy`. |

- **Complete Valid JSON Example:**
```json
{
  "approvedBy": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "approvedBy": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/leaveController.ts:59` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Leave application not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/leaveController.ts:59` (`approveLeave`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as approveLeave
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/leaves/:id/approve
    Ctrl->>DB: approveLeave
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `leaveapplication, app, leavebalance, balance, attendance` | `approveLeave` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
Updates `LeaveBalance` and `Attendance` rows.

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/leaveController.ts:59`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/leaves/<ID>/approve" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/leaveController.ts:59`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0609: HRMS: rejectLeave (`PUT /api/v1/books/hrms/leaves/:id/reject`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `rejectLeave` (hrms/leaves/:id/reject) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/leaves/:id/reject`
- **Module, Handler & Source:** `Books HRMS - leave` | `rejectLeave` (`src/domains/books/controllers/leaveController.ts:128`) | `src/domains/books/routes/leaveRoutes.ts:15 (mount app.ts:725)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `rejectLeave` *(mounted at `app.ts:725`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `rejectionReason` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `rejectionReason`. |
| `approvedBy` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `approvedBy`. |

- **Complete Valid JSON Example:**
```json
{
  "rejectionReason": "<VALUE>",
  "approvedBy": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "rejectionReason": "<VALUE>",
  "approvedBy": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/leaveController.ts:128` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Leave application not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/leaveController.ts:128` (`rejectLeave`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as rejectLeave
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/leaves/:id/reject
    Ctrl->>DB: rejectLeave
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `leaveapplication, app` | `rejectLeave` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/leaveController.ts:128`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/leaves/<ID>/reject" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/leaveController.ts:128`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0610: HRMS: getLeaveBalances (`GET /api/v1/books/hrms/leaves/balances/:employeeId`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getLeaveBalances` (hrms/leaves/balances/:employeeId) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/leaves/balances/:employeeId`
- **Module, Handler & Source:** `Books HRMS - leave` | `getLeaveBalances` (`src/domains/books/controllers/leaveController.ts:150`) | `src/domains/books/routes/leaveRoutes.ts:16 (mount app.ts:725)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getLeaveBalances` *(mounted at `app.ts:725`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `employeeId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Employee `_id`. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `employeeId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `employeeId`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/leaveController.ts:150` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/leaveController.ts:150` (`getLeaveBalances`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getLeaveBalances
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/leaves/balances/:employeeId
    Ctrl->>DB: getLeaveBalances
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `leavebalance, employee, balance` | `getLeaveBalances` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/leaves/balances/<EMP_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/leaveController.ts:150`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0611: HRMS: getAllSalaryStructures (`GET /api/v1/books/hrms/salary-structures`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getAllSalaryStructures` (hrms/salary-structures) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/salary-structures`
- **Module, Handler & Source:** `Books HRMS - salaryStructure` | `getAllSalaryStructures` (`src/domains/books/controllers/salaryStructureController.ts:130`) | `src/domains/books/routes/salaryStructureRoutes.ts:10 (mount app.ts:726)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAllSalaryStructures` *(mounted at `app.ts:726`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/salaryStructureController.ts:130` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/salaryStructureController.ts:130` (`getAllSalaryStructures`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getAllSalaryStructures
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/salary-structures
    Ctrl->>DB: getAllSalaryStructures
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salarystructure` | `getAllSalaryStructures` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/salary-structures" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/salaryStructureController.ts:130`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0612: HRMS: getSalaryStructureByEmployee (`GET /api/v1/books/hrms/salary-structures/employee/:employeeId`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getSalaryStructureByEmployee` (hrms/salary-structures/employee/:employeeId) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/salary-structures/employee/:employeeId`
- **Module, Handler & Source:** `Books HRMS - salaryStructure` | `getSalaryStructureByEmployee` (`src/domains/books/controllers/salaryStructureController.ts:117`) | `src/domains/books/routes/salaryStructureRoutes.ts:11 (mount app.ts:726)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalaryStructureByEmployee` *(mounted at `app.ts:726`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `employeeId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Employee `_id`. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/salaryStructureController.ts:117` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Active salary structure not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/salaryStructureController.ts:117` (`getSalaryStructureByEmployee`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getSalaryStructureByEmployee
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/salary-structures/employee/:employeeId
    Ctrl->>DB: getSalaryStructureByEmployee
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salarystructure` | `getSalaryStructureByEmployee` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/salaryStructureController.ts:117`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/salary-structures/employee/<EMP_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/salaryStructureController.ts:117`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0613: HRMS: createOrUpdateSalaryStructure (`POST /api/v1/books/hrms/salary-structures`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `createOrUpdateSalaryStructure` (hrms/salary-structures) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/salary-structures`
- **Module, Handler & Source:** `Books HRMS - salaryStructure` | `createOrUpdateSalaryStructure` (`src/domains/books/controllers/salaryStructureController.ts:6`) | `src/domains/books/routes/salaryStructureRoutes.ts:12 (mount app.ts:726)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createOrUpdateSalaryStructure` *(mounted at `app.ts:726`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `orgId`. |
| `companyId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `companyId`. |
| `employeeId` | `string` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `employeeId`. |
| `annualCTC` | `number` | No | Yes | `None` | Controller/Mongoose check | Payload field `annualCTC`. |
| `monthlyCTC` | `number` | No | Yes | `None` | Controller/Mongoose check | Payload field `monthlyCTC`. |
| `basic` | `number` | No | Yes | `None` | Controller/Mongoose check | Payload field `basic`. |
| `hra` | `number` | No | Yes | `None` | Controller/Mongoose check | Payload field `hra`. |
| `conveyanceAllowance` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `conveyanceAllowance`. |
| `medicalAllowance` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `medicalAllowance`. |
| `otherAllowances` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `otherAllowances`. |
| `specialAllowance` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `specialAllowance`. |
| `epfApplicable` | `boolean` | No | Yes | `None` | Controller/Mongoose check | Payload field `epfApplicable`. |
| `epfStatutoryCeiling` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `epfStatutoryCeiling`. |
| `esiApplicable` | `boolean` | No | Yes | `None` | Controller/Mongoose check | Payload field `esiApplicable`. |
| `professionalTaxState` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `professionalTaxState`. |
| `tdsMonthly` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `tdsMonthly`. |
| `professionalTax` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `professionalTax`. |
| `effectiveFrom` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `effectiveFrom`. |

- **Complete Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>",
  "employeeId": "<VALUE>",
  "annualCTC": 10,
  "monthlyCTC": 10,
  "basic": 10,
  "hra": 10,
  "conveyanceAllowance": "<VALUE>",
  "medicalAllowance": "<VALUE>",
  "otherAllowances": "<VALUE>",
  "specialAllowance": "<VALUE>",
  "epfApplicable": true,
  "epfStatutoryCeiling": "<VALUE>",
  "esiApplicable": true,
  "professionalTaxState": "<VALUE>",
  "tdsMonthly": "<VALUE>",
  "professionalTax": "<VALUE>",
  "effectiveFrom": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/salaryStructureController.ts:6` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Employee not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/salaryStructureController.ts:6` (`createOrUpdateSalaryStructure`) scoped by `orgId`/`companyId`.
3. Returns `201` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as createOrUpdateSalaryStructure
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/salary-structures
    Ctrl->>DB: createOrUpdateSalaryStructure
    Ctrl-->>C: 201 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee, salarystructure, newstruct, emp` | `createOrUpdateSalaryStructure` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/salary-structures" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/salaryStructureController.ts:6`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0614: HRMS: getPayrollBatches (`GET /api/v1/books/hrms/payroll`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getPayrollBatches` (hrms/payroll) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/payroll`
- **Module, Handler & Source:** `Books HRMS - payroll` | `getPayrollBatches` (`src/domains/books/controllers/payrollController.ts:31`) | `src/domains/books/routes/payrollRoutes.ts:16 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayrollBatches` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |
| `status` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `status`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payrollController.ts:31` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:31` (`getPayrollBatches`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getPayrollBatches
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/payroll
    Ctrl->>DB: getPayrollBatches
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payrollbatch` | `getPayrollBatches` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/payroll" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/payrollController.ts:31`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0615: HRMS: getPayrollBatches (`GET /api/v1/books/hrms/payroll/batches`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getPayrollBatches` (hrms/payroll/batches) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/payroll/batches`
- **Module, Handler & Source:** `Books HRMS - payroll` | `getPayrollBatches` (`src/domains/books/controllers/payrollController.ts:31`) | `src/domains/books/routes/payrollRoutes.ts:17 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayrollBatches` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |
| `status` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `status`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payrollController.ts:31` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:31` (`getPayrollBatches`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getPayrollBatches
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/payroll/batches
    Ctrl->>DB: getPayrollBatches
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payrollbatch` | `getPayrollBatches` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/payroll/batches" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/payrollController.ts:31`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0616: HRMS: processPayrollBatch (`POST /api/v1/books/hrms/payroll/batches/process`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `processPayrollBatch` (hrms/payroll/batches/process) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/payroll/batches/process`
- **Module, Handler & Source:** `Books HRMS - payroll` | `processPayrollBatch` (`src/domains/books/controllers/payrollController.ts:8`) | `src/domains/books/routes/payrollRoutes.ts:18 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `processPayrollBatch` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `orgId`. |
| `companyId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `companyId`. |
| `month` | `number` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `month`. |
| `year` | `number` | No | Yes | `None` | Controller/Mongoose check | Payload field `year`. |

- **Complete Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>",
  "month": 10,
  "year": 10
}
```
- **Minimum Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payrollController.ts:8` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Valid month (1-12) is required` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:8` (`processPayrollBatch`) scoped by `orgId`/`companyId`.
3. Returns `201` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as processPayrollBatch
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/payroll/batches/process
    Ctrl->>DB: processPayrollBatch
    Ctrl-->>C: 201 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees / payrollbatches / payslips` | `processPayrollBatch` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/payroll/batches/process" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/payrollController.ts:8`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0617: HRMS: getPayrollBatchById (`GET /api/v1/books/hrms/payroll/batches/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getPayrollBatchById` (hrms/payroll/batches/:id) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/payroll/batches/:id`
- **Module, Handler & Source:** `Books HRMS - payroll` | `getPayrollBatchById` (`src/domains/books/controllers/payrollController.ts:52`) | `src/domains/books/routes/payrollRoutes.ts:19 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayrollBatchById` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payrollController.ts:52` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Invalid batch ID` | Controller validation or lookup failure. |
| `404` | None | `Payroll batch not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:52` (`getPayrollBatchById`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getPayrollBatchById
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/payroll/batches/:id
    Ctrl->>DB: getPayrollBatchById
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payrollbatch, payslip` | `getPayrollBatchById` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/payrollController.ts:52`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/payroll/batches/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/payrollController.ts:52`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0618: HRMS: approvePayrollBatch (`PUT /api/v1/books/hrms/payroll/batches/:id/approve`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `approvePayrollBatch` (hrms/payroll/batches/:id/approve) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/payroll/batches/:id/approve`
- **Module, Handler & Source:** `Books HRMS - payroll` | `approvePayrollBatch` (`src/domains/books/controllers/payrollController.ts:75`) | `src/domains/books/routes/payrollRoutes.ts:20 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `approvePayrollBatch` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payrollController.ts:75` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:75` (`approvePayrollBatch`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as approvePayrollBatch
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/payroll/batches/:id/approve
    Ctrl->>DB: approvePayrollBatch
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees / payrollbatches / payslips` | `approvePayrollBatch` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
Posts Payroll GL journal via `PostingEngine("PAYROLL_FINALIZED")`.

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/payrollController.ts:75`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/payroll/batches/<ID>/approve" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/payrollController.ts:75`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0619: HRMS: disbursePayrollBatch (`POST /api/v1/books/hrms/payroll/batches/:id/disburse`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `disbursePayrollBatch` (hrms/payroll/batches/:id/disburse) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/payroll/batches/:id/disburse`
- **Module, Handler & Source:** `Books HRMS - payroll` | `disbursePayrollBatch` (`src/domains/books/controllers/payrollController.ts:89`) | `src/domains/books/routes/payrollRoutes.ts:21 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `disbursePayrollBatch` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `bankName` | `string` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `bankName`. |
| `referenceNumber` | `string` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `referenceNumber`. |
| `disbursementDate` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `disbursementDate`. |

- **Complete Valid JSON Example:**
```json
{
  "bankName": "<VALUE>",
  "referenceNumber": "<VALUE>",
  "disbursementDate": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "bankName": "<VALUE>",
  "referenceNumber": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payrollController.ts:89` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Bank name and reference number are required` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:89` (`disbursePayrollBatch`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as disbursePayrollBatch
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/payroll/batches/:id/disburse
    Ctrl->>DB: disbursePayrollBatch
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees / payrollbatches / payslips` | `disbursePayrollBatch` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
Posts Disbursement GL via `PostingEngine("PAYROLL_DISBURSED")`.

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/payrollController.ts:89`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/payroll/batches/<ID>/disburse" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/payrollController.ts:89`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0620: HRMS: downloadBankDisbursementFile (`GET /api/v1/books/hrms/payroll/batches/:id/bank-file`)

**1. Overview**
- **Purpose & Business Use Case:** Payroll batch `downloadBankDisbursementFile` export stream (CSV) download karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/payroll/batches/:id/bank-file`
- **Module, Handler & Source:** `Books HRMS - payroll` | `downloadBankDisbursementFile` (`src/domains/books/controllers/payrollController.ts:112`) | `src/domains/books/routes/payrollRoutes.ts:22 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `downloadBankDisbursementFile` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `format` | `string` | No | `HDFC` | HDFC / ICICI / CSV | `<VAL>` | Query parameter `format`. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
<RAW_CSV_OR_TEXT_FILE_DOWNLOAD>
```
- **Response Headers & Cookies:** Sets `Content-Type: text/csv` and `Content-Disposition: attachment; filename="..."` streaming raw CSV.

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `raw body` | `text/csv | text/plain` | No | `src/domains/books/controllers/payrollController.ts:112` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:112` (`downloadBankDisbursementFile`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Sets `Content-Type` + `Content-Disposition` attachment headers and calls `res.status(200).send(...)`.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as downloadBankDisbursementFile
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/payroll/batches/:id/bank-file
    Ctrl->>DB: downloadBankDisbursementFile
    Ctrl-->>C: 200 file attachment
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees / payrollbatches / payslips` | `downloadBankDisbursementFile` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/payrollController.ts:112`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/payroll/batches/<ID>/bank-file" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/payrollController.ts:112`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0621: HRMS: downloadEPF_ECRFile (`GET /api/v1/books/hrms/payroll/batches/:id/compliance/epf-ecr`)

**1. Overview**
- **Purpose & Business Use Case:** Payroll batch `downloadEPF_ECRFile` export stream (EPF ECR plain text) download karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/payroll/batches/:id/compliance/epf-ecr`
- **Module, Handler & Source:** `Books HRMS - payroll` | `downloadEPF_ECRFile` (`src/domains/books/controllers/payrollController.ts:125`) | `src/domains/books/routes/payrollRoutes.ts:23 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `downloadEPF_ECRFile` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
<RAW_CSV_OR_TEXT_FILE_DOWNLOAD>
```
- **Response Headers & Cookies:** Sets `Content-Type: text/plain` and `Content-Disposition: attachment; filename="..."` streaming raw EPF ECR text.

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `raw body` | `text/csv | text/plain` | No | `src/domains/books/controllers/payrollController.ts:125` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `No payslips found for this batch` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:125` (`downloadEPF_ECRFile`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Sets `Content-Type` + `Content-Disposition` attachment headers and calls `res.status(200).send(...)`.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as downloadEPF_ECRFile
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/payroll/batches/:id/compliance/epf-ecr
    Ctrl->>DB: downloadEPF_ECRFile
    Ctrl-->>C: 200 file attachment
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payslip` | `downloadEPF_ECRFile` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/payrollController.ts:125`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/payroll/batches/<ID>/compliance/epf-ecr" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/payrollController.ts:125`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0622: HRMS: downloadESICReturn (`GET /api/v1/books/hrms/payroll/batches/:id/compliance/esic-return`)

**1. Overview**
- **Purpose & Business Use Case:** Payroll batch `downloadESICReturn` export stream (CSV) download karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/payroll/batches/:id/compliance/esic-return`
- **Module, Handler & Source:** `Books HRMS - payroll` | `downloadESICReturn` (`src/domains/books/controllers/payrollController.ts:141`) | `src/domains/books/routes/payrollRoutes.ts:24 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `downloadESICReturn` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
<RAW_CSV_OR_TEXT_FILE_DOWNLOAD>
```
- **Response Headers & Cookies:** Sets `Content-Type: text/csv` and `Content-Disposition: attachment; filename="..."` streaming raw CSV.

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `raw body` | `text/csv | text/plain` | No | `src/domains/books/controllers/payrollController.ts:141` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `No payslips found for this batch` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:141` (`downloadESICReturn`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Sets `Content-Type` + `Content-Disposition` attachment headers and calls `res.status(200).send(...)`.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as downloadESICReturn
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/payroll/batches/:id/compliance/esic-return
    Ctrl->>DB: downloadESICReturn
    Ctrl-->>C: 200 file attachment
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payslip` | `downloadESICReturn` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/payrollController.ts:141`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/payroll/batches/<ID>/compliance/esic-return" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/payrollController.ts:141`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0623: HRMS: getPayslipById (`GET /api/v1/books/hrms/payroll/payslips/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getPayslipById` (hrms/payroll/payslips/:id) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/payroll/payslips/:id`
- **Module, Handler & Source:** `Books HRMS - payroll` | `getPayslipById` (`src/domains/books/controllers/payrollController.ts:157`) | `src/domains/books/routes/payrollRoutes.ts:25 (mount app.ts:727)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayslipById` *(mounted at `app.ts:727`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/payrollController.ts:157` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Payslip not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/payrollController.ts:157` (`getPayslipById`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getPayslipById
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/payroll/payslips/:id
    Ctrl->>DB: getPayslipById
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payslip` | `getPayslipById` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/payrollController.ts:157`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/payroll/payslips/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/payrollController.ts:157`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0624: HRMS: getClaims (`GET /api/v1/books/hrms/expense-claims`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getClaims` (hrms/expense-claims) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/expense-claims`
- **Module, Handler & Source:** `Books HRMS - employeeExpenseClaim` | `getClaims` (`src/domains/books/controllers/employeeExpenseClaimController.ts:63`) | `src/domains/books/routes/employeeExpenseClaimRoutes.ts:14 (mount app.ts:728)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getClaims` *(mounted at `app.ts:728`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `employeeId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `employeeId`. |
| `status` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `status`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeExpenseClaimController.ts:63` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeExpenseClaimController.ts:63` (`getClaims`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getClaims
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/expense-claims
    Ctrl->>DB: getClaims
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employeeexpenseclaim` | `getClaims` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/expense-claims" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/employeeExpenseClaimController.ts:63`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0625: HRMS: createClaim (`POST /api/v1/books/hrms/expense-claims`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `createClaim` (hrms/expense-claims) endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/hrms/expense-claims`
- **Module, Handler & Source:** `Books HRMS - employeeExpenseClaim` | `createClaim` (`src/domains/books/controllers/employeeExpenseClaimController.ts:6`) | `src/domains/books/routes/employeeExpenseClaimRoutes.ts:15 (mount app.ts:728)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createClaim` *(mounted at `app.ts:728`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `orgId`. |
| `companyId` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `companyId`. |
| `employeeId` | `string` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `employeeId`. |
| `title` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `title`. |
| `items` | `array` | No | Yes | `None` | Controller/Mongoose check | Payload field `items`. |
| `advanceAdjusted` | `number` | No | Yes | `None` | Controller/Mongoose check | Payload field `advanceAdjusted`. |
| `reimbursementMethod` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `reimbursementMethod`. |
| `notes` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `notes`. |
| `expenseDate` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `expenseDate`. |
| `submitDirectly` | `boolean` | No | Yes | `None` | Controller/Mongoose check | Payload field `submitDirectly`. |

- **Complete Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>",
  "employeeId": "<VALUE>",
  "title": "<VALUE>",
  "items": [],
  "advanceAdjusted": 10,
  "reimbursementMethod": "<VALUE>",
  "notes": "<VALUE>",
  "expenseDate": "<VALUE>",
  "submitDirectly": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "orgId": "<VALUE>",
  "companyId": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeExpenseClaimController.ts:6` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Employee not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeExpenseClaimController.ts:6` (`createClaim`) scoped by `orgId`/`companyId`.
3. Returns `201` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as createClaim
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: POST /api/v1/books/hrms/expense-claims
    Ctrl->>DB: createClaim
    Ctrl-->>C: 201 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employee, employeeexpenseclaim, claim` | `createClaim` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/hrms/expense-claims" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/employeeExpenseClaimController.ts:6`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0626: HRMS: getClaimById (`GET /api/v1/books/hrms/expense-claims/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getClaimById` (hrms/expense-claims/:id) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/expense-claims/:id`
- **Module, Handler & Source:** `Books HRMS - employeeExpenseClaim` | `getClaimById` (`src/domains/books/controllers/employeeExpenseClaimController.ts:84`) | `src/domains/books/routes/employeeExpenseClaimRoutes.ts:16 (mount app.ts:728)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getClaimById` *(mounted at `app.ts:728`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeExpenseClaimController.ts:84` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Expense claim not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeExpenseClaimController.ts:84` (`getClaimById`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getClaimById
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/expense-claims/:id
    Ctrl->>DB: getClaimById
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employeeexpenseclaim` | `getClaimById` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeExpenseClaimController.ts:84`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/expense-claims/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeExpenseClaimController.ts:84`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0627: HRMS: submitClaim (`PUT /api/v1/books/hrms/expense-claims/:id/submit`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `submitClaim` (hrms/expense-claims/:id/submit) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/expense-claims/:id/submit`
- **Module, Handler & Source:** `Books HRMS - employeeExpenseClaim` | `submitClaim` (`src/domains/books/controllers/employeeExpenseClaimController.ts:96`) | `src/domains/books/routes/employeeExpenseClaimRoutes.ts:17 (mount app.ts:728)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `submitClaim` *(mounted at `app.ts:728`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `comments` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `comments`. |

- **Complete Valid JSON Example:**
```json
{
  "comments": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "comments": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeExpenseClaimController.ts:96` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Claim not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeExpenseClaimController.ts:96` (`submitClaim`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as submitClaim
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/expense-claims/:id/submit
    Ctrl->>DB: submitClaim
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employeeexpenseclaim, claim` | `submitClaim` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeExpenseClaimController.ts:96`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/expense-claims/<ID>/submit" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeExpenseClaimController.ts:96`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0628: HRMS: managerApproveClaim (`PUT /api/v1/books/hrms/expense-claims/:id/manager-approve`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `managerApproveClaim` (hrms/expense-claims/:id/manager-approve) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/expense-claims/:id/manager-approve`
- **Module, Handler & Source:** `Books HRMS - employeeExpenseClaim` | `managerApproveClaim` (`src/domains/books/controllers/employeeExpenseClaimController.ts:118`) | `src/domains/books/routes/employeeExpenseClaimRoutes.ts:18 (mount app.ts:728)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `managerApproveClaim` *(mounted at `app.ts:728`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `comments` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `comments`. |

- **Complete Valid JSON Example:**
```json
{
  "comments": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "comments": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeExpenseClaimController.ts:118` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Claim not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeExpenseClaimController.ts:118` (`managerApproveClaim`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as managerApproveClaim
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/expense-claims/:id/manager-approve
    Ctrl->>DB: managerApproveClaim
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employeeexpenseclaim, claim` | `managerApproveClaim` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeExpenseClaimController.ts:118`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/expense-claims/<ID>/manager-approve" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeExpenseClaimController.ts:118`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0629: HRMS: financeApproveClaim (`PUT /api/v1/books/hrms/expense-claims/:id/finance-approve`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `financeApproveClaim` (hrms/expense-claims/:id/finance-approve) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/expense-claims/:id/finance-approve`
- **Module, Handler & Source:** `Books HRMS - employeeExpenseClaim` | `financeApproveClaim` (`src/domains/books/controllers/employeeExpenseClaimController.ts:140`) | `src/domains/books/routes/employeeExpenseClaimRoutes.ts:19 (mount app.ts:728)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `financeApproveClaim` *(mounted at `app.ts:728`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `comments` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `comments`. |

- **Complete Valid JSON Example:**
```json
{
  "comments": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "comments": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeExpenseClaimController.ts:140` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Claim not found` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeExpenseClaimController.ts:140` (`financeApproveClaim`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as financeApproveClaim
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/expense-claims/:id/finance-approve
    Ctrl->>DB: financeApproveClaim
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employeeexpenseclaim, claim` | `financeApproveClaim` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
Fires `PostingEngine.handleEvent("EMPLOYEE_EXPENSE_APPROVED")`.

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeExpenseClaimController.ts:140`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/expense-claims/<ID>/finance-approve" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeExpenseClaimController.ts:140`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0630: HRMS: reimburseClaim (`PUT /api/v1/books/hrms/expense-claims/:id/reimburse`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `reimburseClaim` (hrms/expense-claims/:id/reimburse) endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/hrms/expense-claims/:id/reimburse`
- **Module, Handler & Source:** `Books HRMS - employeeExpenseClaim` | `reimburseClaim` (`src/domains/books/controllers/employeeExpenseClaimController.ts:176`) | `src/domains/books/routes/employeeExpenseClaimRoutes.ts:20 (mount app.ts:728)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `reimburseClaim` *(mounted at `app.ts:728`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `reimbursedDate` | `string` | No | Yes | `None` | Controller/Mongoose check | Payload field `reimbursedDate`. |
| `referenceNumber` | `string` | Yes | Yes | `None` | Controller/Mongoose check | Payload field `referenceNumber`. |

- **Complete Valid JSON Example:**
```json
{
  "reimbursedDate": "<VALUE>",
  "referenceNumber": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "reimbursedDate": "<VALUE>",
  "referenceNumber": "<VALUE>"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1hrms..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/employeeExpenseClaimController.ts:176` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Claim not found` | Controller validation or lookup failure. |
| `400` | None | `Claim must be approved by finance before reimbursement` | Controller validation or lookup failure. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/employeeExpenseClaimController.ts:176` (`reimburseClaim`) — looks up target document by `_id` / `employeeId` / `batchId` WITHOUT checking `orgId`!.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as reimburseClaim
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: PUT /api/v1/books/hrms/expense-claims/:id/reimburse
    Ctrl->>DB: reimburseClaim
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employeeexpenseclaim, claim` | `reimburseClaim` | NONE (`_id`/`employeeId`/`batchId` without `orgId` check!) | `_id` | None |

**11. Side Effects and Dependencies**
Fires `PostingEngine.handleEvent("EMPLOYEE_EXPENSE_REIMBURSED")`.

**12. Security and Performance**
**High Cross-Tenant PII & Financial IDOR (`src/domains/books/controllers/employeeExpenseClaimController.ts:176`):** Queries sensitive HR/Payroll/Payslip/Salary/Claim documents by ID without verifying `orgId` ownership!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/hrms/expense-claims/<ID>/reimburse" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/employeeExpenseClaimController.ts:176`):** Cross-tenant IDOR exposing/mutating another organization's employee salary, payslips, EPF/ESIC files, or expense claims.

---

### API-0631: HRMS: getDepartmentPayrollSummary (`GET /api/v1/books/hrms/reports`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getDepartmentPayrollSummary` (hrms/reports) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/reports`
- **Module, Handler & Source:** `Books HRMS - hrmsReports` | `getDepartmentPayrollSummary` (`src/domains/books/controllers/hrmsReportsController.ts:7`) | `src/domains/books/routes/hrmsReportsRoutes.ts:11 (mount app.ts:729)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDepartmentPayrollSummary` *(mounted at `app.ts:729`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `month` | `string` | No | `None` | Filter param | `11` | Query parameter `month`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/hrmsReportsController.ts:7` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/hrmsReportsController.ts:7` (`getDepartmentPayrollSummary`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getDepartmentPayrollSummary
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/reports
    Ctrl->>DB: getDepartmentPayrollSummary
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payslip` | `getDepartmentPayrollSummary` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/reports" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/hrmsReportsController.ts:7`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0632: HRMS: getDepartmentPayrollSummary (`GET /api/v1/books/hrms/reports/summary`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getDepartmentPayrollSummary` (hrms/reports/summary) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/reports/summary`
- **Module, Handler & Source:** `Books HRMS - hrmsReports` | `getDepartmentPayrollSummary` (`src/domains/books/controllers/hrmsReportsController.ts:7`) | `src/domains/books/routes/hrmsReportsRoutes.ts:12 (mount app.ts:729)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDepartmentPayrollSummary` *(mounted at `app.ts:729`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `month` | `string` | No | `None` | Filter param | `11` | Query parameter `month`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/hrmsReportsController.ts:7` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/hrmsReportsController.ts:7` (`getDepartmentPayrollSummary`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getDepartmentPayrollSummary
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/reports/summary
    Ctrl->>DB: getDepartmentPayrollSummary
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payslip` | `getDepartmentPayrollSummary` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/reports/summary" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/hrmsReportsController.ts:7`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0633: HRMS: getDepartmentPayrollSummary (`GET /api/v1/books/hrms/reports/department-summary`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getDepartmentPayrollSummary` (hrms/reports/department-summary) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/reports/department-summary`
- **Module, Handler & Source:** `Books HRMS - hrmsReports` | `getDepartmentPayrollSummary` (`src/domains/books/controllers/hrmsReportsController.ts:7`) | `src/domains/books/routes/hrmsReportsRoutes.ts:13 (mount app.ts:729)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDepartmentPayrollSummary` *(mounted at `app.ts:729`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `month` | `string` | No | `None` | Filter param | `11` | Query parameter `month`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/hrmsReportsController.ts:7` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/hrmsReportsController.ts:7` (`getDepartmentPayrollSummary`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getDepartmentPayrollSummary
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/reports/department-summary
    Ctrl->>DB: getDepartmentPayrollSummary
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payslip` | `getDepartmentPayrollSummary` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/reports/department-summary" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/hrmsReportsController.ts:7`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0634: Time Tracking Entry — Delete (`GET /api/v1/books/hrms/reports/timesheet-profitability`)

**1. Overview**
- **Purpose & Business Use Case:** Project employee billable/non-billable `TimeEntry` `getTimesheetProfitabilityReport` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/reports/timesheet-profitability`
- **Module, Handler & Source:** `Books HRMS - hrmsReports` | `getTimesheetProfitabilityReport` (`src/domains/books/controllers/timeEntryController.ts:84-92`) | `src/domains/books/routes/hrmsReportsRoutes.ts:14 (mount app.ts:729)`
- **Status & Version:** Active (Alias of `/api/v1/books/time-entries*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTimesheetProfitabilityReport` *(mounted at `app.ts:729`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1te...",
    "hours": 6.5,
    "task": "API Integration"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TimeEntry` | Time entry payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Runs `TimeEntry.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTimesheetProfitabilityReport
    participant DB as MongoDB (timeentries)
    C->>Ctrl: GET /api/v1/books/hrms/reports/timesheet-profitability
    Ctrl->>DB: TimeEntry operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `timeentries` | `getTimesheetProfitabilityReport` | `{ $or: [{ orgId }, { companyId }] }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High (`timeEntryController.ts:11,43,61,76,86`):** Hardcoded default `orgId` (`"6aa797278d301b4735f1d322"`) + unscoped `findById`/`findByIdAndUpdate`/`findByIdAndDelete` on ID endpoints.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/reports/timesheet-profitability" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/timeEntryController.ts:11,43,61,76,86`):** Hardcoded tenant fallback ID and unscoped ID mutations.

---

### API-0635: HRMS: getStatutoryComplianceReport (`GET /api/v1/books/hrms/reports/statutory-compliance`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getStatutoryComplianceReport` (hrms/reports/statutory-compliance) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/reports/statutory-compliance`
- **Module, Handler & Source:** `Books HRMS - hrmsReports` | `getStatutoryComplianceReport` (`src/domains/books/controllers/hrmsReportsController.ts:125`) | `src/domains/books/routes/hrmsReportsRoutes.ts:15 (mount app.ts:729)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getStatutoryComplianceReport` *(mounted at `app.ts:729`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `month` | `string` | No | `None` | Filter param | `11` | Query parameter `month`. |
| `year` | `string` | No | `None` | Filter param | `2026` | Query parameter `year`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/hrmsReportsController.ts:125` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/hrmsReportsController.ts:125` (`getStatutoryComplianceReport`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getStatutoryComplianceReport
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/reports/statutory-compliance
    Ctrl->>DB: getStatutoryComplianceReport
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payslip` | `getStatutoryComplianceReport` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/reports/statutory-compliance" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/hrmsReportsController.ts:125`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0636: HRMS: getPayrollVarianceReport (`GET /api/v1/books/hrms/reports/variance`)

**1. Overview**
- **Purpose & Business Use Case:** Books HRMS module `getPayrollVarianceReport` (hrms/reports/variance) endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/hrms/reports/variance`
- **Module, Handler & Source:** `Books HRMS - hrmsReports` | `getPayrollVarianceReport` (`src/domains/books/controllers/hrmsReportsController.ts:187`) | `src/domains/books/routes/hrmsReportsRoutes.ts:16 (mount app.ts:729)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPayrollVarianceReport` *(mounted at `app.ts:729`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `orgId`. |
| `companyId` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `companyId`. |
| `currentMonth` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `currentMonth`. |
| `currentYear` | `string` | No | `None` | Filter param | `<VAL>` | Query parameter `currentYear`. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | array` | No | `src/domains/books/controllers/hrmsReportsController.ts:187` | HRMS response payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `src/domains/books/controllers/hrmsReportsController.ts:187` (`getPayrollVarianceReport`) scoped by `orgId`/`companyId`.
3. Returns `200` JSON response.

```mermaid
sequenceDiagram
    participant C as HR / Finance
    participant Ctrl as getPayrollVarianceReport
    participant DB as MongoDB / HRMS Service
    C->>Ctrl: GET /api/v1/books/hrms/reports/variance
    Ctrl->>DB: getPayrollVarianceReport
    Ctrl-->>C: 200 JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `payrollbatch` | `getPayrollVarianceReport` | `{ orgId / companyId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Admin/HR role permission middleware absent on HRMS router mounts (`app.ts:723-729`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/hrms/reports/variance" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/hrmsReportsController.ts:187`):** Missing HR/Payroll RBAC permission middleware on route.

---

### API-0637: List Books Documents & Auto-Linked Vouchers (`GET /api/v1/books/documents`)

**1. Overview**
- **Purpose & Business Use Case:** Custom `BooksDocument` entries ke saath org ki recent Invoices, Bills aur Expenses ke linked document items return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/documents`
- **Module, Handler & Source:** `Books - document` | `getDocuments` (`src/domains/books/controllers/documentController.ts:7-159`) | `src/domains/books/routes/documentRoutes.ts:11 (mount app.ts:730)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDocuments` *(mounted at `app.ts:730`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | No | `books` | books / billing / inventory | `books` | Product bucket. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page limit. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 0,
    "totalPages": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array` | Yes | `BooksDocument / Vouchers` | Document metadata. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `documentController.getDocuments` scoped by `req.org._id`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDocuments
    participant DB as MongoDB (booksdocuments)
    C->>Ctrl: GET /api/v1/books/documents
    Ctrl->>DB: getDocuments
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksdocuments, invoices, bills, expenses` | `getDocuments` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `req.org._id`; `deleteDocument` returns `200` even if document ID did not exist (`L243-244`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/documents" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/documentController.ts:243`):** `deleteDocument` does not return `404` when target document is missing.

---

### API-0638: Register Books Document Metadata (`POST /api/v1/books/documents`)

**1. Overview**
- **Purpose & Business Use Case:** Books Document Inbox record (createDocument) manage karta hai (Note: multipart upload uses `/api/v1/upload`; yeh JSON metadata create/update/delete karta hai).
- **Method & Full Endpoint:** `POST /api/v1/books/documents`
- **Module, Handler & Source:** `Books - document` | `createDocument` (`src/domains/books/controllers/documentController.ts:161-212`) | `src/domains/books/routes/documentRoutes.ts:12 (mount app.ts:730)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createDocument` *(mounted at `app.ts:730`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | No | No | `Doc_<ts>` | Auto-detects `PDF`/`Image`/`Spreadsheet` from extension | Document filename. |
| `type / folder / size / fileSizeInBytes / fileUrl / amount / status` | `mixed` | No | Yes | `folder="Inbox", status="Unprocessed"` | Metadata fields | File metadata & amount. |

- **Complete Valid JSON Example:**
```json
{
  "name": "Vendor_Agreement_2026.pdf",
  "folder": "Inbox",
  "size": "420 KB",
  "fileSizeInBytes": 430080,
  "fileUrl": "/uploads/vendor.pdf",
  "status": "Processed"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "Receipt.pdf",
  "fileUrl": "/uploads/receipt.pdf"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "id": "66f1doc...",
    "name": "Receipt.pdf",
    "status": "Unprocessed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BooksDocument / Vouchers` | Document metadata. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` | None | `Missing organization context` | `!req.org._id` (`L164`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `documentController.createDocument` scoped by `req.org._id`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createDocument
    participant DB as MongoDB (booksdocuments)
    C->>Ctrl: POST /api/v1/books/documents
    Ctrl->>DB: createDocument
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksdocuments` | `createDocument` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `req.org._id`; `deleteDocument` returns `200` even if document ID did not exist (`L243-244`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/documents" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/documentController.ts:243`):** `deleteDocument` does not return `404` when target document is missing.

---

### API-0639: Update Document Metadata (`PUT /api/v1/books/documents/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Document Inbox record (updateDocument) manage karta hai (Note: multipart upload uses `/api/v1/upload`; yeh JSON metadata create/update/delete karta hai).
- **Method & Full Endpoint:** `PUT /api/v1/books/documents/:id`
- **Module, Handler & Source:** `Books - document` | `updateDocument` (`src/domains/books/controllers/documentController.ts:214-235`) | `src/domains/books/routes/documentRoutes.ts:15 (mount app.ts:730)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateDocument` *(mounted at `app.ts:730`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | No | No | `Doc_<ts>` | Auto-detects `PDF`/`Image`/`Spreadsheet` from extension | Document filename. |
| `type / folder / size / fileSizeInBytes / fileUrl / amount / status` | `mixed` | No | Yes | `folder="Inbox", status="Unprocessed"` | Metadata fields | File metadata & amount. |

- **Complete Valid JSON Example:**
```json
{
  "name": "Vendor_Agreement_2026.pdf",
  "folder": "Inbox",
  "size": "420 KB",
  "fileSizeInBytes": 430080,
  "fileUrl": "/uploads/vendor.pdf",
  "status": "Processed"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "Receipt.pdf",
  "fileUrl": "/uploads/receipt.pdf"
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "id": "66f1doc...",
    "name": "Receipt.pdf",
    "status": "Unprocessed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BooksDocument / Vouchers` | Document metadata. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Document not found` | Missing doc (`L227`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `documentController.updateDocument` scoped by `req.org._id`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateDocument
    participant DB as MongoDB (booksdocuments)
    C->>Ctrl: PUT /api/v1/books/documents/:id
    Ctrl->>DB: updateDocument
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksdocuments` | `updateDocument` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `req.org._id`; `deleteDocument` returns `200` even if document ID did not exist (`L243-244`).

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/documents/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/documentController.ts:243`):** `deleteDocument` does not return `404` when target document is missing.

---

### API-0640: Delete Document Record (`DELETE /api/v1/books/documents/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Document Inbox record (deleteDocument) manage karta hai (Note: multipart upload uses `/api/v1/upload`; yeh JSON metadata create/update/delete karta hai).
- **Method & Full Endpoint:** `DELETE /api/v1/books/documents/:id`
- **Module, Handler & Source:** `Books - document` | `deleteDocument` (`src/domains/books/controllers/documentController.ts:237-249`) | `src/domains/books/routes/documentRoutes.ts:16 (mount app.ts:730)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteDocument` *(mounted at `app.ts:730`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Document deleted",
  "data": null
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BooksDocument / Vouchers` | Document metadata. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Books middleware rejection. |
| `500` | None | `Server Error / <error.message>` | Unhandled DB/server failure. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `documentController.deleteDocument` scoped by `req.org._id`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteDocument
    participant DB as MongoDB (booksdocuments)
    C->>Ctrl: DELETE /api/v1/books/documents/:id
    Ctrl->>DB: deleteDocument
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksdocuments` | `deleteDocument` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `req.org._id`; `deleteDocument` returns `200` even if document ID did not exist (`L243-244`).

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/documents/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/documentController.ts:243`):** `deleteDocument` does not return `404` when target document is missing.
