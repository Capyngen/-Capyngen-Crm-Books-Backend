# Module API Documentation: Books — Inventory & Manufacturing Namespace Mounts

> **Scope:** **73 APIs** | **73 APIs** mounted under `/api/v1/books/inventory/*` and `/api/v1/books/sales/returns*` covering Machines (`5`), Routings (`5`), Work Orders (`7`), MRP (`3`), AI Inventory (`5`), Warehouses (`7`), Transfer Orders (`7`), Shipments (`7`), Packages (`5`), Landed Costs (`5`), Cycle Counts (`5`), and Sales Returns (`12`).

---

### API-0272: Books Inventory Alias: getMachines (`GET /api/v1/books/inventory/machines`)

**1. Overview**
- **Purpose & Business Use Case:** Manufacturing shop-floor `Machine` master list fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/machines`
- **Module, Handler & Source:** `Books (Inventory) - machine` | `getMachines` (`src/domains/inventory/controllers/machineController.ts:13`) | `src/domains/books/routes/machineRoutes.ts:6 (mount app.ts:679)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getMachines` *(mounted at `app.ts:679`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/machineController.ts:13` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getMachines` in `src/domains/inventory/controllers/machineController.ts:13` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getMachines
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/machines
    Ctrl->>DB: Machine.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `machine` | `getMachines` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/machines" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/machineController.ts:13`):** Shared inventory controller mounted under Books namespace (`app.ts:679`) without `requireFeature`.

---

### API-0273: Books Inventory Alias: createMachine (`POST /api/v1/books/inventory/machines`)

**1. Overview**
- **Purpose & Business Use Case:** Naya production work-center `Machine` create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/machines`
- **Module, Handler & Source:** `Books (Inventory) - machine` | `createMachine` (`src/domains/inventory/controllers/machineController.ts:33`) | `src/domains/books/routes/machineRoutes.ts:7 (mount app.ts:679)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createMachine` *(mounted at `app.ts:679`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/machineController.ts:33` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createMachine` in `src/domains/inventory/controllers/machineController.ts:33` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createMachine
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/machines
    Ctrl->>DB: Machine.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `machine` | `createMachine` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/machines" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/machineController.ts:33`):** Shared inventory controller mounted under Books namespace (`app.ts:679`) without `requireFeature`.

---

### API-0274: Books Inventory Alias: getMachineById (`GET /api/v1/books/inventory/machines/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `Machine` ki specification aur status fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/machines/:id`
- **Module, Handler & Source:** `Books (Inventory) - machine` | `getMachineById` (`src/domains/inventory/controllers/machineController.ts:22`) | `src/domains/books/routes/machineRoutes.ts:10 (mount app.ts:679)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getMachineById` *(mounted at `app.ts:679`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/machineController.ts:22` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Handler condition in `src/domains/inventory/controllers/machineController.ts:22`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getMachineById` in `src/domains/inventory/controllers/machineController.ts:22` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getMachineById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/machines/:id
    Ctrl->>DB: Machine.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `machine` | `getMachineById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/machines/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/machineController.ts:22`):** Shared inventory controller mounted under Books namespace (`app.ts:679`) without `requireFeature`.

---

### API-0275: Books Inventory Alias: updateMachine (`PUT /api/v1/books/inventory/machines/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `Machine` metadata/capacity update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/machines/:id`
- **Module, Handler & Source:** `Books (Inventory) - machine` | `updateMachine` (`src/domains/inventory/controllers/machineController.ts:42`) | `src/domains/books/routes/machineRoutes.ts:11 (mount app.ts:679)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateMachine` *(mounted at `app.ts:679`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/machineController.ts:42` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Handler condition in `src/domains/inventory/controllers/machineController.ts:42`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateMachine` in `src/domains/inventory/controllers/machineController.ts:42` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateMachine
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/machines/:id
    Ctrl->>DB: Machine.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `machine` | `updateMachine` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/machines/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/machineController.ts:42`):** Shared inventory controller mounted under Books namespace (`app.ts:679`) without `requireFeature`.

---

### API-0276: Books Inventory Alias: deleteMachine (`DELETE /api/v1/books/inventory/machines/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Machine` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/machines/:id`
- **Module, Handler & Source:** `Books (Inventory) - machine` | `deleteMachine` (`src/domains/inventory/controllers/machineController.ts:53`) | `src/domains/books/routes/machineRoutes.ts:12 (mount app.ts:679)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteMachine` *(mounted at `app.ts:679`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/machineController.ts:53` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Handler condition in `src/domains/inventory/controllers/machineController.ts:53`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteMachine` in `src/domains/inventory/controllers/machineController.ts:53` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteMachine
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/machines/:id
    Ctrl->>DB: Machine.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `machine` | `deleteMachine` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/machines/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/machineController.ts:53`):** Shared inventory controller mounted under Books namespace (`app.ts:679`) without `requireFeature`.

---

### API-0277: Books Inventory Alias: getRoutings (`GET /api/v1/books/inventory/routings`)

**1. Overview**
- **Purpose & Business Use Case:** Manufacturing `Routing` sequences list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/routings`
- **Module, Handler & Source:** `Books (Inventory) - routing` | `getRoutings` (`src/domains/inventory/controllers/routingController.ts:13`) | `src/domains/books/routes/routingRoutes.ts:6 (mount app.ts:680)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getRoutings` *(mounted at `app.ts:680`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/routingController.ts:13` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getRoutings` in `src/domains/inventory/controllers/routingController.ts:13` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getRoutings
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/routings
    Ctrl->>DB: Routing.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `routing` | `getRoutings` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/routings" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/routingController.ts:13`):** Shared inventory controller mounted under Books namespace (`app.ts:680`) without `requireFeature`.

---

### API-0278: Books Inventory Alias: createRouting (`POST /api/v1/books/inventory/routings`)

**1. Overview**
- **Purpose & Business Use Case:** Naya operation stage sequence `Routing` create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/routings`
- **Module, Handler & Source:** `Books (Inventory) - routing` | `createRouting` (`src/domains/inventory/controllers/routingController.ts:33`) | `src/domains/books/routes/routingRoutes.ts:7 (mount app.ts:680)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createRouting` *(mounted at `app.ts:680`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/routingController.ts:33` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createRouting` in `src/domains/inventory/controllers/routingController.ts:33` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createRouting
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/routings
    Ctrl->>DB: Routing.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `routing` | `createRouting` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/routings" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/routingController.ts:33`):** Shared inventory controller mounted under Books namespace (`app.ts:680`) without `requireFeature`.

---

### API-0279: Books Inventory Alias: getRoutingById (`GET /api/v1/books/inventory/routings/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `Routing` document fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/routings/:id`
- **Module, Handler & Source:** `Books (Inventory) - routing` | `getRoutingById` (`src/domains/inventory/controllers/routingController.ts:22`) | `src/domains/books/routes/routingRoutes.ts:10 (mount app.ts:680)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getRoutingById` *(mounted at `app.ts:680`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/routingController.ts:22` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Handler condition in `src/domains/inventory/controllers/routingController.ts:22`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getRoutingById` in `src/domains/inventory/controllers/routingController.ts:22` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getRoutingById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/routings/:id
    Ctrl->>DB: Routing.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `routing` | `getRoutingById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/routings/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/routingController.ts:22`):** Shared inventory controller mounted under Books namespace (`app.ts:680`) without `requireFeature`.

---

### API-0280: Books Inventory Alias: updateRouting (`PUT /api/v1/books/inventory/routings/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `Routing` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/routings/:id`
- **Module, Handler & Source:** `Books (Inventory) - routing` | `updateRouting` (`src/domains/inventory/controllers/routingController.ts:42`) | `src/domains/books/routes/routingRoutes.ts:11 (mount app.ts:680)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateRouting` *(mounted at `app.ts:680`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/routingController.ts:42` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Handler condition in `src/domains/inventory/controllers/routingController.ts:42`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateRouting` in `src/domains/inventory/controllers/routingController.ts:42` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateRouting
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/routings/:id
    Ctrl->>DB: Routing.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `routing` | `updateRouting` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/routings/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/routingController.ts:42`):** Shared inventory controller mounted under Books namespace (`app.ts:680`) without `requireFeature`.

---

### API-0281: Books Inventory Alias: deleteRouting (`DELETE /api/v1/books/inventory/routings/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Routing` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/routings/:id`
- **Module, Handler & Source:** `Books (Inventory) - routing` | `deleteRouting` (`src/domains/inventory/controllers/routingController.ts:53`) | `src/domains/books/routes/routingRoutes.ts:12 (mount app.ts:680)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteRouting` *(mounted at `app.ts:680`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/routingController.ts:53` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Handler condition in `src/domains/inventory/controllers/routingController.ts:53`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteRouting` in `src/domains/inventory/controllers/routingController.ts:53` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteRouting
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/routings/:id
    Ctrl->>DB: Routing.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `routing` | `deleteRouting` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/routings/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/routingController.ts:53`):** Shared inventory controller mounted under Books namespace (`app.ts:680`) without `requireFeature`.

---

### API-0282: Books Inventory Alias: getBOMExplosion (`GET /api/v1/books/inventory/work-orders/bom-explosion/:itemId`)

**1. Overview**
- **Purpose & Business Use Case:** Target `Item` ke Bill of Materials (`bom`) components aur component availability recursively/flatly expand karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/work-orders/bom-explosion/:itemId`
- **Module, Handler & Source:** `Books (Inventory) - workOrder` | `getBOMExplosion` (`src/domains/inventory/controllers/workOrderController.ts:231`) | `src/domains/books/routes/workOrderRoutes.ts:14 (mount app.ts:681)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBOMExplosion` *(mounted at `app.ts:681`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `itemId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target `Item._id`. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/workOrderController.ts:231` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getBOMExplosion` in `src/domains/inventory/controllers/workOrderController.ts:231` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getBOMExplosion
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/work-orders/bom-explosion/:itemId
    Ctrl->>DB: Item.findById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `item` | `getBOMExplosion` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/workOrderController.ts:231`: services=[], models=["Item.findById"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/work-orders/bom-explosion/<ITEM_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/workOrderController.ts:231`):** Shared inventory controller mounted under Books namespace (`app.ts:681`) without `requireFeature`.

---

### API-0283: Books Inventory Alias: getWorkOrders (`GET /api/v1/books/inventory/work-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Manufacturing `WorkOrder` documents list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/work-orders`
- **Module, Handler & Source:** `Books (Inventory) - workOrder` | `getWorkOrders` (`src/domains/inventory/controllers/workOrderController.ts:9`) | `src/domains/books/routes/workOrderRoutes.ts:16 (mount app.ts:681)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getWorkOrders` *(mounted at `app.ts:681`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/workOrderController.ts:9` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getWorkOrders` in `src/domains/inventory/controllers/workOrderController.ts:9` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getWorkOrders
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/work-orders
    Ctrl->>DB: WorkOrder.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `workorder` | `getWorkOrders` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/work-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/workOrderController.ts:9`):** Shared inventory controller mounted under Books namespace (`app.ts:681`) without `requireFeature`.

---

### API-0284: Books Inventory Alias: createWorkOrder (`POST /api/v1/books/inventory/work-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `WorkOrder` (`WO-XXXXX`) create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/work-orders`
- **Module, Handler & Source:** `Books (Inventory) - workOrder` | `createWorkOrder` (`src/domains/inventory/controllers/workOrderController.ts:38`) | `src/domains/books/routes/workOrderRoutes.ts:17 (mount app.ts:681)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createWorkOrder` *(mounted at `app.ts:681`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `workOrderNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `workOrderNumber`. |

- **Complete Valid JSON Example:**
```json
{
  "workOrderNumber": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "workOrderNumber": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/workOrderController.ts:38` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createWorkOrder` in `src/domains/inventory/controllers/workOrderController.ts:38` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createWorkOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/work-orders
    Ctrl->>DB: WorkOrder.countDocuments
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `workorder` | `createWorkOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/work-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/workOrderController.ts:38`):** Shared inventory controller mounted under Books namespace (`app.ts:681`) without `requireFeature`.

---

### API-0285: Books Inventory Alias: completeWorkOrder (`POST /api/v1/books/inventory/work-orders/:id/complete`)

**1. Overview**
- **Purpose & Business Use Case:** WorkOrder complete karta hai: `InventoryBOMService.assembleKit` ke through raw materials deduce karta hai, finished good + `warehouseStock` badhata hai, 12% labor overhead + scrap cost compute karke double-entry Manufacturing GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/work-orders/:id/complete`
- **Module, Handler & Source:** `Books (Inventory) - workOrder` | `completeWorkOrder` (`src/domains/inventory/controllers/workOrderController.ts:84`) | `src/domains/books/routes/workOrderRoutes.ts:20 (mount app.ts:681)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `completeWorkOrder` *(mounted at `app.ts:681`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/workOrderController.ts:84` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Work Order not found` | Handler condition in `src/domains/inventory/controllers/workOrderController.ts:84`. |
| `400` | None | `Work Order is already completed` | Handler condition in `src/domains/inventory/controllers/workOrderController.ts:84`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `completeWorkOrder` in `src/domains/inventory/controllers/workOrderController.ts:84` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as completeWorkOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/work-orders/:id/complete
    Ctrl->>DB: WorkOrder.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `workorder, item, finishedgood, chartofaccount, order` | `completeWorkOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/workOrderController.ts:84`: services=["LedgerService.postTransaction"], models=["WorkOrder.findOne","Item.findById","finishedGood.warehouseStock.find","finishedGood.save","ChartOfAccount.findOne","order.save"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/work-orders/<DOC_ID>/complete" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/workOrderController.ts:84`):** Shared inventory controller mounted under Books namespace (`app.ts:681`) without `requireFeature`.

---

### API-0286: Books Inventory Alias: getWorkOrderById (`GET /api/v1/books/inventory/work-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `WorkOrder` detail fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/work-orders/:id`
- **Module, Handler & Source:** `Books (Inventory) - workOrder` | `getWorkOrderById` (`src/domains/inventory/controllers/workOrderController.ts:23`) | `src/domains/books/routes/workOrderRoutes.ts:22 (mount app.ts:681)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getWorkOrderById` *(mounted at `app.ts:681`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/workOrderController.ts:23` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Work Order not found` | Handler condition in `src/domains/inventory/controllers/workOrderController.ts:23`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getWorkOrderById` in `src/domains/inventory/controllers/workOrderController.ts:23` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getWorkOrderById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/work-orders/:id
    Ctrl->>DB: WorkOrder.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `workorder` | `getWorkOrderById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/work-orders/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/workOrderController.ts:23`):** Shared inventory controller mounted under Books namespace (`app.ts:681`) without `requireFeature`.

---

### API-0287: Books Inventory Alias: updateWorkOrder (`PUT /api/v1/books/inventory/work-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `WorkOrder` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/work-orders/:id`
- **Module, Handler & Source:** `Books (Inventory) - workOrder` | `updateWorkOrder` (`src/domains/inventory/controllers/workOrderController.ts:60`) | `src/domains/books/routes/workOrderRoutes.ts:23 (mount app.ts:681)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateWorkOrder` *(mounted at `app.ts:681`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/workOrderController.ts:60` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Work Order not found` | Handler condition in `src/domains/inventory/controllers/workOrderController.ts:60`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateWorkOrder` in `src/domains/inventory/controllers/workOrderController.ts:60` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateWorkOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/work-orders/:id
    Ctrl->>DB: WorkOrder.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `workorder` | `updateWorkOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/work-orders/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/workOrderController.ts:60`):** Shared inventory controller mounted under Books namespace (`app.ts:681`) without `requireFeature`.

---

### API-0288: Books Inventory Alias: deleteWorkOrder (`DELETE /api/v1/books/inventory/work-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `WorkOrder` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/work-orders/:id`
- **Module, Handler & Source:** `Books (Inventory) - workOrder` | `deleteWorkOrder` (`src/domains/inventory/controllers/workOrderController.ts:71`) | `src/domains/books/routes/workOrderRoutes.ts:24 (mount app.ts:681)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteWorkOrder` *(mounted at `app.ts:681`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/workOrderController.ts:71` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Work Order not found` | Handler condition in `src/domains/inventory/controllers/workOrderController.ts:71`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteWorkOrder` in `src/domains/inventory/controllers/workOrderController.ts:71` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteWorkOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/work-orders/:id
    Ctrl->>DB: WorkOrder.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `workorder` | `deleteWorkOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/work-orders/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/workOrderController.ts:71`):** Shared inventory controller mounted under Books namespace (`app.ts:681`) without `requireFeature`.

---

### API-0289: Books Inventory Alias: getMRPPlan (`GET /api/v1/books/inventory/mrp`)

**1. Overview**
- **Purpose & Business Use Case:** `MrpPlanningService.calculateMRP` ke through open SalesOrders, safetyStock aur BOM shortages ke against suggested PO/WorkOrders calculate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/mrp`
- **Module, Handler & Source:** `Books (Inventory) - mrpPlanning` | `getMRPPlan` (`src/domains/inventory/controllers/mrpPlanningController.ts:9`) | `src/domains/inventory/routes/mrpPlanningRoutes.ts:6 (mount app.ts:682)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getMRPPlan` *(mounted at `app.ts:682`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/mrpPlanningController.ts:9` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getMRPPlan` in `src/domains/inventory/controllers/mrpPlanningController.ts:9` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getMRPPlan
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/mrp
    Ctrl->>DB: getMRPPlan
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/mrp" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/mrpPlanningController.ts:9`):** Shared inventory controller mounted under Books namespace (`app.ts:682`) without `requireFeature`.

---

### API-0290: Books Inventory Alias: getMRPPlan (`GET /api/v1/books/inventory/mrp/plan`)

**1. Overview**
- **Purpose & Business Use Case:** `MrpPlanningService.calculateMRP` ke through open SalesOrders, safetyStock aur BOM shortages ke against suggested PO/WorkOrders calculate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/mrp/plan`
- **Module, Handler & Source:** `Books (Inventory) - mrpPlanning` | `getMRPPlan` (`src/domains/inventory/controllers/mrpPlanningController.ts:9`) | `src/domains/inventory/routes/mrpPlanningRoutes.ts:7 (mount app.ts:682)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/mrp`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getMRPPlan` *(mounted at `app.ts:682`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/mrpPlanningController.ts:9` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getMRPPlan` in `src/domains/inventory/controllers/mrpPlanningController.ts:9` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getMRPPlan
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/mrp/plan
    Ctrl->>DB: getMRPPlan
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/mrp/plan" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/mrpPlanningController.ts:9`):** Shared inventory controller mounted under Books namespace (`app.ts:682`) without `requireFeature`.

---

### API-0291: Books Inventory Alias: executeMRPOrders (`POST /api/v1/books/inventory/mrp/generate-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Selected `workOrderIds` aur `purchaseOrderIds` ke liye real Draft `WorkOrder` aur `PurchaseOrder` documents materialize karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/mrp/generate-orders`
- **Module, Handler & Source:** `Books (Inventory) - mrpPlanning` | `executeMRPOrders` (`src/domains/inventory/controllers/mrpPlanningController.ts:19`) | `src/domains/inventory/routes/mrpPlanningRoutes.ts:8 (mount app.ts:682)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `executeMRPOrders` *(mounted at `app.ts:682`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `workOrderIds` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `workOrderIds`. |
| `purchaseOrderIds` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `purchaseOrderIds`. |

- **Complete Valid JSON Example:**
```json
{
  "workOrderIds": [],
  "purchaseOrderIds": []
}
```
- **Minimum Valid JSON Example:**
```json
{
  "workOrderIds": []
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/mrpPlanningController.ts:19` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `executeMRPOrders` in `src/domains/inventory/controllers/mrpPlanningController.ts:19` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as executeMRPOrders
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/mrp/generate-orders
    Ctrl->>DB: executeMRPOrders
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/mrp/generate-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/mrpPlanningController.ts:19`):** Shared inventory controller mounted under Books namespace (`app.ts:682`) without `requireFeature`.

---

### API-0292: Books Inventory Alias: generateDemandForecast (`GET /api/v1/books/inventory/ai`)

**1. Overview**
- **Purpose & Business Use Case:** Static hardcoded 12-month Jan–Dec mock demand forecast array return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/ai`
- **Module, Handler & Source:** `Books (Inventory) - aiInventory` | `generateDemandForecast` (`src/domains/inventory/controllers/aiInventoryController.ts:3`) | `src/domains/books/routes/aiInventoryRoutes.ts:11 (mount app.ts:683)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `generateDemandForecast` *(mounted at `app.ts:683`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/aiInventoryController.ts:3` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `generateDemandForecast` in `src/domains/inventory/controllers/aiInventoryController.ts:3` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as generateDemandForecast
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/ai
    Ctrl->>DB: generateDemandForecast
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Mock Data (`aiInventoryController.ts:3-22,69-83`):** Returns hardcoded static mock payload without DB access.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/ai" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/aiInventoryController.ts:3`):** Static placeholder AI payload.

---

### API-0293: Books Inventory Alias: generateDemandForecast (`GET /api/v1/books/inventory/ai/demand-forecast`)

**1. Overview**
- **Purpose & Business Use Case:** Static hardcoded 12-month Jan–Dec mock demand forecast array return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/ai/demand-forecast`
- **Module, Handler & Source:** `Books (Inventory) - aiInventory` | `generateDemandForecast` (`src/domains/inventory/controllers/aiInventoryController.ts:3`) | `src/domains/books/routes/aiInventoryRoutes.ts:12 (mount app.ts:683)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/ai`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `generateDemandForecast` *(mounted at `app.ts:683`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/aiInventoryController.ts:3` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `generateDemandForecast` in `src/domains/inventory/controllers/aiInventoryController.ts:3` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as generateDemandForecast
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/ai/demand-forecast
    Ctrl->>DB: generateDemandForecast
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Mock Data (`aiInventoryController.ts:3-22,69-83`):** Returns hardcoded static mock payload without DB access.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/ai/demand-forecast" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/aiInventoryController.ts:3`):** Static placeholder AI payload.

---

### API-0294: Books Inventory Alias: getReorderSuggestions (`GET /api/v1/books/inventory/ai/reorder-suggestions`)

**1. Overview**
- **Purpose & Business Use Case:** Live low-stock `ReplenishmentService.getReplenishmentAlerts` suggestions return karta hai (catalog empty hone par 3 hardcoded demo items fallback karta hai).
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/ai/reorder-suggestions`
- **Module, Handler & Source:** `Books (Inventory) - aiInventory` | `getReorderSuggestions` (`src/domains/inventory/controllers/aiInventoryController.ts:27`) | `src/domains/books/routes/aiInventoryRoutes.ts:13 (mount app.ts:683)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReorderSuggestions` *(mounted at `app.ts:683`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/aiInventoryController.ts:27` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getReorderSuggestions` in `src/domains/inventory/controllers/aiInventoryController.ts:27` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getReorderSuggestions
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/ai/reorder-suggestions
    Ctrl->>DB: getReorderSuggestions
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Demo Fallback (`aiInventoryController.ts:46-50`):** Returns hardcoded MacBook/AirPods/Dell demo rows if live catalog alerts are empty.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/ai/reorder-suggestions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/aiInventoryController.ts:27`):** Shared inventory controller mounted under Books namespace (`app.ts:683`) without `requireFeature`.

---

### API-0295: Books Inventory Alias: smartVendorRouting (`POST /api/v1/books/inventory/ai/smart-vendor-routing`)

**1. Overview**
- **Purpose & Business Use Case:** Hardcoded mock smart supplier routing comparison JSON (`GlobalTech Distributors` vs `Acme Supplies`) return karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/ai/smart-vendor-routing`
- **Module, Handler & Source:** `Books (Inventory) - aiInventory` | `smartVendorRouting` (`src/domains/inventory/controllers/aiInventoryController.ts:69`) | `src/domains/books/routes/aiInventoryRoutes.ts:14 (mount app.ts:683)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `smartVendorRouting` *(mounted at `app.ts:683`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/aiInventoryController.ts:69` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `smartVendorRouting` in `src/domains/inventory/controllers/aiInventoryController.ts:69` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as smartVendorRouting
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/ai/smart-vendor-routing
    Ctrl->>DB: smartVendorRouting
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Mock Data (`aiInventoryController.ts:3-22,69-83`):** Returns hardcoded static mock payload without DB access.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/ai/smart-vendor-routing" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/aiInventoryController.ts:69`):** Static placeholder AI payload.

---

### API-0296: Books Inventory Alias: triggerReplenishmentPO (`POST /api/v1/books/inventory/ai/replenish`)

**1. Overview**
- **Purpose & Business Use Case:** Given `itemIds` ke liye preferred vendors par automatic draft Purchase Orders (`ReplenishmentService.autoGeneratePurchaseOrders`) create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/ai/replenish`
- **Module, Handler & Source:** `Books (Inventory) - aiInventory` | `triggerReplenishmentPO` (`src/domains/inventory/controllers/aiInventoryController.ts:55`) | `src/domains/books/routes/aiInventoryRoutes.ts:15 (mount app.ts:683)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `triggerReplenishmentPO` *(mounted at `app.ts:683`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `itemIds` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `itemIds`. |

- **Complete Valid JSON Example:**
```json
{
  "itemIds": []
}
```
- **Minimum Valid JSON Example:**
```json
{
  "itemIds": []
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/aiInventoryController.ts:55` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `triggerReplenishmentPO` in `src/domains/inventory/controllers/aiInventoryController.ts:55` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as triggerReplenishmentPO
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/ai/replenish
    Ctrl->>DB: triggerReplenishmentPO
    Ctrl-->>C: 200
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/ai/replenish" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/aiInventoryController.ts:55`):** Shared inventory controller mounted under Books namespace (`app.ts:683`) without `requireFeature`.

---

### API-0297: Books Inventory Alias: getWarehouses (`GET /api/v1/books/inventory/warehouses`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke sabhi `Warehouse` locations aur storage bins list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/warehouses`
- **Module, Handler & Source:** `Books (Inventory) - warehouse` | `getWarehouses` (`src/domains/inventory/controllers/warehouseController.ts:7`) | `src/domains/books/routes/warehouseRoutes.ts:14 (mount app.ts:684)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getWarehouses` *(mounted at `app.ts:684`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/warehouseController.ts:7` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getWarehouses` in `src/domains/inventory/controllers/warehouseController.ts:7` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getWarehouses
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/warehouses
    Ctrl->>DB: Warehouse.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `warehouse` | `getWarehouses` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/warehouses" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/warehouseController.ts:7`):** Shared inventory controller mounted under Books namespace (`app.ts:684`) without `requireFeature`.

---

### API-0298: Books Inventory Alias: createWarehouse (`POST /api/v1/books/inventory/warehouses`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `Warehouse` create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/warehouses`
- **Module, Handler & Source:** `Books (Inventory) - warehouse` | `createWarehouse` (`src/domains/inventory/controllers/warehouseController.ts:27`) | `src/domains/books/routes/warehouseRoutes.ts:15 (mount app.ts:684)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createWarehouse` *(mounted at `app.ts:684`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/warehouseController.ts:27` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createWarehouse` in `src/domains/inventory/controllers/warehouseController.ts:27` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createWarehouse
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/warehouses
    Ctrl->>DB: Warehouse.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `warehouse` | `createWarehouse` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/warehouses" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/warehouseController.ts:27`):** Shared inventory controller mounted under Books namespace (`app.ts:684`) without `requireFeature`.

---

### API-0299: Books Inventory Alias: getWarehouseById (`GET /api/v1/books/inventory/warehouses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `Warehouse` details fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/warehouses/:id`
- **Module, Handler & Source:** `Books (Inventory) - warehouse` | `getWarehouseById` (`src/domains/inventory/controllers/warehouseController.ts:15`) | `src/domains/books/routes/warehouseRoutes.ts:18 (mount app.ts:684)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getWarehouseById` *(mounted at `app.ts:684`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/warehouseController.ts:15` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Warehouse not found` | Handler condition in `src/domains/inventory/controllers/warehouseController.ts:15`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getWarehouseById` in `src/domains/inventory/controllers/warehouseController.ts:15` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getWarehouseById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/warehouses/:id
    Ctrl->>DB: Warehouse.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `warehouse` | `getWarehouseById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/warehouses/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/warehouseController.ts:15`):** Shared inventory controller mounted under Books namespace (`app.ts:684`) without `requireFeature`.

---

### API-0300: Books Inventory Alias: updateWarehouse (`PUT /api/v1/books/inventory/warehouses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `Warehouse` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/warehouses/:id`
- **Module, Handler & Source:** `Books (Inventory) - warehouse` | `updateWarehouse` (`src/domains/inventory/controllers/warehouseController.ts:40`) | `src/domains/books/routes/warehouseRoutes.ts:19 (mount app.ts:684)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateWarehouse` *(mounted at `app.ts:684`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/warehouseController.ts:40` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Warehouse not found` | Handler condition in `src/domains/inventory/controllers/warehouseController.ts:40`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateWarehouse` in `src/domains/inventory/controllers/warehouseController.ts:40` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateWarehouse
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/warehouses/:id
    Ctrl->>DB: Warehouse.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `warehouse` | `updateWarehouse` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/warehouses/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/warehouseController.ts:40`):** Shared inventory controller mounted under Books namespace (`app.ts:684`) without `requireFeature`.

---

### API-0301: Books Inventory Alias: deleteWarehouse (`DELETE /api/v1/books/inventory/warehouses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Warehouse` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/warehouses/:id`
- **Module, Handler & Source:** `Books (Inventory) - warehouse` | `deleteWarehouse` (`src/domains/inventory/controllers/warehouseController.ts:52`) | `src/domains/books/routes/warehouseRoutes.ts:20 (mount app.ts:684)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteWarehouse` *(mounted at `app.ts:684`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/warehouseController.ts:52` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Warehouse not found` | Handler condition in `src/domains/inventory/controllers/warehouseController.ts:52`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteWarehouse` in `src/domains/inventory/controllers/warehouseController.ts:52` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteWarehouse
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/warehouses/:id
    Ctrl->>DB: Warehouse.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `warehouse` | `deleteWarehouse` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/warehouses/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/warehouseController.ts:52`):** Shared inventory controller mounted under Books namespace (`app.ts:684`) without `requireFeature`.

---

### API-0302: Books Inventory Alias: getWarehouseStock (`GET /api/v1/books/inventory/warehouses/:id/stock`)

**1. Overview**
- **Purpose & Business Use Case:** Single warehouse mein available sabhi `Item.warehouseStock` holdings aggregate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/warehouses/:id/stock`
- **Module, Handler & Source:** `Books (Inventory) - warehouse` | `getWarehouseStock` (`src/domains/inventory/controllers/warehouseController.ts:66`) | `src/domains/books/routes/warehouseRoutes.ts:23 (mount app.ts:684)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getWarehouseStock` *(mounted at `app.ts:684`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/warehouseController.ts:66` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getWarehouseStock` in `src/domains/inventory/controllers/warehouseController.ts:66` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getWarehouseStock
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/warehouses/:id/stock
    Ctrl->>DB: Item.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `item` | `getWarehouseStock` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/warehouseController.ts:66`: services=[], models=["Item.find","item.warehouseStock?.find"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/warehouses/<DOC_ID>/stock" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/warehouseController.ts:66`):** Shared inventory controller mounted under Books namespace (`app.ts:684`) without `requireFeature`.

---

### API-0303: Books Inventory Alias: addWarehouseBin (`POST /api/v1/books/inventory/warehouses/:id/bins`)

**1. Overview**
- **Purpose & Business Use Case:** Warehouse document ke embedded `bins` array mein naya storage bin (`binCode`, `zone`, `aisle`, `rack`, `shelf`) add karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/warehouses/:id/bins`
- **Module, Handler & Source:** `Books (Inventory) - warehouse` | `addWarehouseBin` (`src/domains/inventory/controllers/warehouseController.ts:111`) | `src/domains/books/routes/warehouseRoutes.ts:24 (mount app.ts:684)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `addWarehouseBin` *(mounted at `app.ts:684`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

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
| `binCode` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `binCode`. |
| `name` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `name`. |
| `zone` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `zone`. |
| `aisle` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `aisle`. |
| `rack` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `rack`. |
| `shelf` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `shelf`. |
| `capacityVolume` | `number` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `capacityVolume`. |
| `capacityWeight` | `number` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `capacityWeight`. |
| `isQuarantine` | `boolean` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `isQuarantine`. |
| `isDamaged` | `boolean` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `isDamaged`. |
| `status` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `status`. |

- **Complete Valid JSON Example:**
```json
{
  "binCode": "<VALUE>",
  "name": "<VALUE>",
  "zone": "<VALUE>",
  "aisle": "<VALUE>",
  "rack": "<VALUE>",
  "shelf": "<VALUE>",
  "capacityVolume": 10,
  "capacityWeight": 10,
  "isQuarantine": false,
  "isDamaged": false,
  "status": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "binCode": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/warehouseController.ts:111` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Warehouse not found` | Handler condition in `src/domains/inventory/controllers/warehouseController.ts:111`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `addWarehouseBin` in `src/domains/inventory/controllers/warehouseController.ts:111` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as addWarehouseBin
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/warehouses/:id/bins
    Ctrl->>DB: Warehouse.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `warehouse` | `addWarehouseBin` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/warehouses/<DOC_ID>/bins" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/warehouseController.ts:111`):** Shared inventory controller mounted under Books namespace (`app.ts:684`) without `requireFeature`.

---

### API-0304: Books Inventory Alias: getTransferOrders (`GET /api/v1/books/inventory/transfer-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Inter-warehouse `TransferOrder` documents list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/transfer-orders`
- **Module, Handler & Source:** `Books (Inventory) - transferOrder` | `getTransferOrders` (`src/domains/inventory/controllers/transferOrderController.ts:11`) | `src/domains/books/routes/transferOrderRoutes.ts:14 (mount app.ts:685)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTransferOrders` *(mounted at `app.ts:685`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/transferOrderController.ts:11` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getTransferOrders` in `src/domains/inventory/controllers/transferOrderController.ts:11` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getTransferOrders
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/transfer-orders
    Ctrl->>DB: TransferOrder.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transferorder` | `getTransferOrders` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/transfer-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/transferOrderController.ts:11`):** Shared inventory controller mounted under Books namespace (`app.ts:685`) without `requireFeature`.

---

### API-0305: Books Inventory Alias: createTransferOrder (`POST /api/v1/books/inventory/transfer-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `TransferOrder` create karta hai (`transfer_orders` Approval Rule evaluation ke saath).
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/transfer-orders`
- **Module, Handler & Source:** `Books (Inventory) - transferOrder` | `createTransferOrder` (`src/domains/inventory/controllers/transferOrderController.ts:36`) | `src/domains/books/routes/transferOrderRoutes.ts:15 (mount app.ts:685)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createTransferOrder` *(mounted at `app.ts:685`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `transferNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `transferNumber`. |
| `status` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `status`. |

- **Complete Valid JSON Example:**
```json
{
  "transferNumber": "<VALUE>",
  "status": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "transferNumber": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/transferOrderController.ts:36` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createTransferOrder` in `src/domains/inventory/controllers/transferOrderController.ts:36` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createTransferOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/transfer-orders
    Ctrl->>DB: TransferOrder.countDocuments
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transferorder` | `createTransferOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/transferOrderController.ts:36`: services=["ApprovalWorkflowService.resolveUserContext","ApprovalWorkflowService.evaluateApprovalNeed","ApprovalWorkflowService.submitForApproval"], models=["TransferOrder.countDocuments","TransferOrder.create"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/transfer-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/transferOrderController.ts:36`):** Shared inventory controller mounted under Books namespace (`app.ts:685`) without `requireFeature`.

---

### API-0306: Books Inventory Alias: getTransferOrderById (`GET /api/v1/books/inventory/transfer-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `TransferOrder` detail fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/transfer-orders/:id`
- **Module, Handler & Source:** `Books (Inventory) - transferOrder` | `getTransferOrderById` (`src/domains/inventory/controllers/transferOrderController.ts:22`) | `src/domains/books/routes/transferOrderRoutes.ts:18 (mount app.ts:685)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTransferOrderById` *(mounted at `app.ts:685`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/transferOrderController.ts:22` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Transfer Order not found` | Handler condition in `src/domains/inventory/controllers/transferOrderController.ts:22`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getTransferOrderById` in `src/domains/inventory/controllers/transferOrderController.ts:22` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getTransferOrderById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/transfer-orders/:id
    Ctrl->>DB: TransferOrder.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transferorder` | `getTransferOrderById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/transfer-orders/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/transferOrderController.ts:22`):** Shared inventory controller mounted under Books namespace (`app.ts:685`) without `requireFeature`.

---

### API-0307: Books Inventory Alias: updateTransferOrder (`PUT /api/v1/books/inventory/transfer-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `TransferOrder` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/transfer-orders/:id`
- **Module, Handler & Source:** `Books (Inventory) - transferOrder` | `updateTransferOrder` (`src/domains/inventory/controllers/transferOrderController.ts:99`) | `src/domains/books/routes/transferOrderRoutes.ts:19 (mount app.ts:685)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateTransferOrder` *(mounted at `app.ts:685`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/transferOrderController.ts:99` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Transfer Order not found` | Handler condition in `src/domains/inventory/controllers/transferOrderController.ts:99`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateTransferOrder` in `src/domains/inventory/controllers/transferOrderController.ts:99` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateTransferOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/transfer-orders/:id
    Ctrl->>DB: TransferOrder.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transferorder` | `updateTransferOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/transfer-orders/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/transferOrderController.ts:99`):** Shared inventory controller mounted under Books namespace (`app.ts:685`) without `requireFeature`.

---

### API-0308: Books Inventory Alias: deleteTransferOrder (`DELETE /api/v1/books/inventory/transfer-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `TransferOrder` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/transfer-orders/:id`
- **Module, Handler & Source:** `Books (Inventory) - transferOrder` | `deleteTransferOrder` (`src/domains/inventory/controllers/transferOrderController.ts:110`) | `src/domains/books/routes/transferOrderRoutes.ts:20 (mount app.ts:685)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteTransferOrder` *(mounted at `app.ts:685`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/transferOrderController.ts:110` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Transfer Order not found` | Handler condition in `src/domains/inventory/controllers/transferOrderController.ts:110`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteTransferOrder` in `src/domains/inventory/controllers/transferOrderController.ts:110` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteTransferOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/transfer-orders/:id
    Ctrl->>DB: TransferOrder.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transferorder` | `deleteTransferOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/transfer-orders/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/transferOrderController.ts:110`):** Shared inventory controller mounted under Books namespace (`app.ts:685`) without `requireFeature`.

---

### API-0309: Books Inventory Alias: dispatchTransferOrder (`POST /api/v1/books/inventory/transfer-orders/:id/dispatch`)

**1. Overview**
- **Purpose & Business Use Case:** Source warehouse se stock/serials/batches deduct karke in-transit mark karta hai, `StockLedger` aur `STOCK_TRANSFER_DISPATCHED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/transfer-orders/:id/dispatch`
- **Module, Handler & Source:** `Books (Inventory) - transferOrder` | `dispatchTransferOrder` (`src/domains/inventory/controllers/transferOrderController.ts:121`) | `src/domains/books/routes/transferOrderRoutes.ts:23 (mount app.ts:685)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `dispatchTransferOrder` *(mounted at `app.ts:685`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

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
| `carrier` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `carrier`. |
| `trackingNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `trackingNumber`. |

- **Complete Valid JSON Example:**
```json
{
  "carrier": "<VALUE>",
  "trackingNumber": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "carrier": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/transferOrderController.ts:121` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Transfer Order not found` | Handler condition in `src/domains/inventory/controllers/transferOrderController.ts:121`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `dispatchTransferOrder` in `src/domains/inventory/controllers/transferOrderController.ts:121` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as dispatchTransferOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/transfer-orders/:id/dispatch
    Ctrl->>DB: TransferOrder.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transferorder, item, order, stockledger` | `dispatchTransferOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/transferOrderController.ts:121`: services=["PostingEngine.handleEvent"], models=["TransferOrder.findOne","Item.findById","item.warehouseStock.find","item.serialNumbers.find","item.batches.find","item.save"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/transfer-orders/<DOC_ID>/dispatch" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/transferOrderController.ts:121`):** Shared inventory controller mounted under Books namespace (`app.ts:685`) without `requireFeature`.

---

### API-0310: Books Inventory Alias: receiveTransferOrder (`POST /api/v1/books/inventory/transfer-orders/:id/receive`)

**1. Overview**
- **Purpose & Business Use Case:** `In-Transit` TransferOrder ko destination warehouse/bin par receive karta hai, destination stock badhata hai, `StockLedger` aur `STOCK_TRANSFER_RECEIVED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/transfer-orders/:id/receive`
- **Module, Handler & Source:** `Books (Inventory) - transferOrder` | `receiveTransferOrder` (`src/domains/inventory/controllers/transferOrderController.ts:226`) | `src/domains/books/routes/transferOrderRoutes.ts:24 (mount app.ts:685)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `receiveTransferOrder` *(mounted at `app.ts:685`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/transferOrderController.ts:226` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Transfer Order not found` | Handler condition in `src/domains/inventory/controllers/transferOrderController.ts:226`. |
| `400` | None | `Only In-Transit transfer orders can be received` | Handler condition in `src/domains/inventory/controllers/transferOrderController.ts:226`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `receiveTransferOrder` in `src/domains/inventory/controllers/transferOrderController.ts:226` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as receiveTransferOrder
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/transfer-orders/:id/receive
    Ctrl->>DB: TransferOrder.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transferorder, item, order, stockledger` | `receiveTransferOrder` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/transferOrderController.ts:226`: services=["PostingEngine.handleEvent"], models=["TransferOrder.findOne","Item.findById","item.warehouseStock.find","item.serialNumbers.find","item.batches.find","item.save"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/transfer-orders/<DOC_ID>/receive" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/transferOrderController.ts:226`):** Shared inventory controller mounted under Books namespace (`app.ts:685`) without `requireFeature`.

---

### API-0311: Books Inventory Alias: getShipments (`GET /api/v1/books/inventory/shipments`)

**1. Overview**
- **Purpose & Business Use Case:** Outward carrier `Shipment` records list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/shipments`
- **Module, Handler & Source:** `Books (Inventory) - shipment` | `getShipments` (`src/domains/inventory/controllers/shipmentController.ts:11`) | `src/domains/books/routes/shipmentRoutes.ts:14 (mount app.ts:686)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getShipments` *(mounted at `app.ts:686`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/shipmentController.ts:11` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getShipments` in `src/domains/inventory/controllers/shipmentController.ts:11` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getShipments
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/shipments
    Ctrl->>DB: Shipment.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `shipment` | `getShipments` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/shipments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/shipmentController.ts:11`):** Shared inventory controller mounted under Books namespace (`app.ts:686`) without `requireFeature`.

---

### API-0312: Books Inventory Alias: createShipment (`POST /api/v1/books/inventory/shipments`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `Shipment` create karta hai, linked `Package`/`SalesOrder` status update karta hai aur `Item` stock + `StockLedger` deduct karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/shipments`
- **Module, Handler & Source:** `Books (Inventory) - shipment` | `createShipment` (`src/domains/inventory/controllers/shipmentController.ts:31`) | `src/domains/books/routes/shipmentRoutes.ts:15 (mount app.ts:686)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createShipment` *(mounted at `app.ts:686`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `shipmentNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `shipmentNumber`. |
| `packageNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `packageNumber`. |
| `packageId` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `packageId`. |
| `trackingNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `trackingNumber`. |
| `carrier` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `carrier`. |
| `salesOrderId` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `salesOrderId`. |
| `salesOrderNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `salesOrderNumber`. |
| `items` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `items`. |
| `warehouse` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `warehouse`. |
| `customerName` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `customerName`. |

- **Complete Valid JSON Example:**
```json
{
  "shipmentNumber": "<VALUE>",
  "packageNumber": "<VALUE>",
  "packageId": "<VALUE>",
  "trackingNumber": "<VALUE>",
  "carrier": "<VALUE>",
  "salesOrderId": "<VALUE>",
  "salesOrderNumber": "<VALUE>",
  "items": [],
  "warehouse": "<VALUE>",
  "customerName": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "shipmentNumber": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/shipmentController.ts:31` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createShipment` in `src/domains/inventory/controllers/shipmentController.ts:31` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createShipment
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/shipments
    Ctrl->>DB: Shipment.countDocuments
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `shipment, package, salesorder, item, stockledger` | `createShipment` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/shipmentController.ts:31`: services=[], models=["Shipment.countDocuments","Shipment.create","Package.updateOne","SalesOrder.updateOne","Item.findOne","Item.updateOne"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/shipments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/shipmentController.ts:31`):** Shared inventory controller mounted under Books namespace (`app.ts:686`) without `requireFeature`.

---

### API-0313: Books Inventory Alias: integrateCarrier (`POST /api/v1/books/inventory/shipments/:id/carrier`)

**1. Overview**
- **Purpose & Business Use Case:** Mock/dynamic carrier tracking number & URL (BlueDart/FedEx/Delhivery) attach karke shipment ko `"Shipped"` mark karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/shipments/:id/carrier`
- **Module, Handler & Source:** `Books (Inventory) - shipment` | `integrateCarrier` (`src/domains/inventory/controllers/shipmentController.ts:190`) | `src/domains/books/routes/shipmentRoutes.ts:18 (mount app.ts:686)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `integrateCarrier` *(mounted at `app.ts:686`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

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
| `carrier` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `carrier`. |
| `trackingNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `trackingNumber`. |
| `shippingCost` | `number` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `shippingCost`. |
| `shippingMethod` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `shippingMethod`. |

- **Complete Valid JSON Example:**
```json
{
  "carrier": "<VALUE>",
  "trackingNumber": "<VALUE>",
  "shippingCost": 10,
  "shippingMethod": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "carrier": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/shipmentController.ts:190` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Shipment not found` | Handler condition in `src/domains/inventory/controllers/shipmentController.ts:190`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `integrateCarrier` in `src/domains/inventory/controllers/shipmentController.ts:190` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as integrateCarrier
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/shipments/:id/carrier
    Ctrl->>DB: Shipment.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `shipment, doc` | `integrateCarrier` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/shipments/<DOC_ID>/carrier" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/shipmentController.ts:190`):** Shared inventory controller mounted under Books namespace (`app.ts:686`) without `requireFeature`.

---

### API-0314: Books Inventory Alias: getPackingSlip (`GET /api/v1/books/inventory/shipments/:id/packing-slip`)

**1. Overview**
- **Purpose & Business Use Case:** Shipment line items, serial/batch info aur delivery address se printable packing slip JSON assemble karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/shipments/:id/packing-slip`
- **Module, Handler & Source:** `Books (Inventory) - shipment` | `getPackingSlip` (`src/domains/inventory/controllers/shipmentController.ts:223`) | `src/domains/books/routes/shipmentRoutes.ts:19 (mount app.ts:686)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPackingSlip` *(mounted at `app.ts:686`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/shipmentController.ts:223` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Shipment not found` | Handler condition in `src/domains/inventory/controllers/shipmentController.ts:223`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getPackingSlip` in `src/domains/inventory/controllers/shipmentController.ts:223` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getPackingSlip
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/shipments/:id/packing-slip
    Ctrl->>DB: Shipment.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `shipment` | `getPackingSlip` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/shipments/<DOC_ID>/packing-slip" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/shipmentController.ts:223`):** Shared inventory controller mounted under Books namespace (`app.ts:686`) without `requireFeature`.

---

### API-0315: Books Inventory Alias: getShipmentById (`GET /api/v1/books/inventory/shipments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `Shipment` detail fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/shipments/:id`
- **Module, Handler & Source:** `Books (Inventory) - shipment` | `getShipmentById` (`src/domains/inventory/controllers/shipmentController.ts:21`) | `src/domains/books/routes/shipmentRoutes.ts:21 (mount app.ts:686)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getShipmentById` *(mounted at `app.ts:686`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/shipmentController.ts:21` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Shipment not found` | Handler condition in `src/domains/inventory/controllers/shipmentController.ts:21`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getShipmentById` in `src/domains/inventory/controllers/shipmentController.ts:21` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getShipmentById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/shipments/:id
    Ctrl->>DB: Shipment.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `shipment` | `getShipmentById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/shipments/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/shipmentController.ts:21`):** Shared inventory controller mounted under Books namespace (`app.ts:686`) without `requireFeature`.

---

### API-0316: Books Inventory Alias: updateShipment (`PUT /api/v1/books/inventory/shipments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `Shipment` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/shipments/:id`
- **Module, Handler & Source:** `Books (Inventory) - shipment` | `updateShipment` (`src/domains/inventory/controllers/shipmentController.ts:170`) | `src/domains/books/routes/shipmentRoutes.ts:22 (mount app.ts:686)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateShipment` *(mounted at `app.ts:686`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/shipmentController.ts:170` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Shipment not found` | Handler condition in `src/domains/inventory/controllers/shipmentController.ts:170`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateShipment` in `src/domains/inventory/controllers/shipmentController.ts:170` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateShipment
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/shipments/:id
    Ctrl->>DB: Shipment.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `shipment` | `updateShipment` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/shipments/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/shipmentController.ts:170`):** Shared inventory controller mounted under Books namespace (`app.ts:686`) without `requireFeature`.

---

### API-0317: Books Inventory Alias: deleteShipment (`DELETE /api/v1/books/inventory/shipments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Shipment` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/shipments/:id`
- **Module, Handler & Source:** `Books (Inventory) - shipment` | `deleteShipment` (`src/domains/inventory/controllers/shipmentController.ts:180`) | `src/domains/books/routes/shipmentRoutes.ts:23 (mount app.ts:686)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteShipment` *(mounted at `app.ts:686`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/shipmentController.ts:180` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Shipment not found` | Handler condition in `src/domains/inventory/controllers/shipmentController.ts:180`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteShipment` in `src/domains/inventory/controllers/shipmentController.ts:180` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteShipment
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/shipments/:id
    Ctrl->>DB: Shipment.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `shipment` | `deleteShipment` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/shipments/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/shipmentController.ts:180`):** Shared inventory controller mounted under Books namespace (`app.ts:686`) without `requireFeature`.

---

### API-0318: Books Inventory Alias: getPackages (`GET /api/v1/books/inventory/packages`)

**1. Overview**
- **Purpose & Business Use Case:** Fulfillment `Package` documents list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/packages`
- **Module, Handler & Source:** `Books (Inventory) - package` | `getPackages` (`src/domains/inventory/controllers/packageController.ts:7`) | `src/domains/books/routes/packageRoutes.ts:12 (mount app.ts:687)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPackages` *(mounted at `app.ts:687`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/packageController.ts:7` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getPackages` in `src/domains/inventory/controllers/packageController.ts:7` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getPackages
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/packages
    Ctrl->>DB: Package.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `package` | `getPackages` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/packages" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/packageController.ts:7`):** Shared inventory controller mounted under Books namespace (`app.ts:687`) without `requireFeature`.

---

### API-0319: Books Inventory Alias: createPackage (`POST /api/v1/books/inventory/packages`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `Package` create karta hai aur linked `SalesOrder` update karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/packages`
- **Module, Handler & Source:** `Books (Inventory) - package` | `createPackage` (`src/domains/inventory/controllers/packageController.ts:32`) | `src/domains/books/routes/packageRoutes.ts:13 (mount app.ts:687)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createPackage` *(mounted at `app.ts:687`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/packageController.ts:32` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createPackage` in `src/domains/inventory/controllers/packageController.ts:32` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createPackage
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/packages
    Ctrl->>DB: newPackage.save
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `newpackage, salesorder` | `createPackage` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/packages" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/packageController.ts:32`):** Shared inventory controller mounted under Books namespace (`app.ts:687`) without `requireFeature`.

---

### API-0320: Books Inventory Alias: getPackageById (`GET /api/v1/books/inventory/packages/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `Package` detail fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/packages/:id`
- **Module, Handler & Source:** `Books (Inventory) - package` | `getPackageById` (`src/domains/inventory/controllers/packageController.ts:18`) | `src/domains/books/routes/packageRoutes.ts:16 (mount app.ts:687)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getPackageById` *(mounted at `app.ts:687`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/packageController.ts:18` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Package not found` | Handler condition in `src/domains/inventory/controllers/packageController.ts:18`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getPackageById` in `src/domains/inventory/controllers/packageController.ts:18` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getPackageById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/packages/:id
    Ctrl->>DB: Package.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `package` | `getPackageById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/packages/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/packageController.ts:18`):** Shared inventory controller mounted under Books namespace (`app.ts:687`) without `requireFeature`.

---

### API-0321: Books Inventory Alias: updatePackage (`PUT /api/v1/books/inventory/packages/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `Package` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/packages/:id`
- **Module, Handler & Source:** `Books (Inventory) - package` | `updatePackage` (`src/domains/inventory/controllers/packageController.ts:69`) | `src/domains/books/routes/packageRoutes.ts:17 (mount app.ts:687)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updatePackage` *(mounted at `app.ts:687`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/packageController.ts:69` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Package not found` | Handler condition in `src/domains/inventory/controllers/packageController.ts:69`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updatePackage` in `src/domains/inventory/controllers/packageController.ts:69` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updatePackage
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/packages/:id
    Ctrl->>DB: Package.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `package` | `updatePackage` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/packages/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/packageController.ts:69`):** Shared inventory controller mounted under Books namespace (`app.ts:687`) without `requireFeature`.

---

### API-0322: Books Inventory Alias: deletePackage (`DELETE /api/v1/books/inventory/packages/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Package` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/packages/:id`
- **Module, Handler & Source:** `Books (Inventory) - package` | `deletePackage` (`src/domains/inventory/controllers/packageController.ts:83`) | `src/domains/books/routes/packageRoutes.ts:18 (mount app.ts:687)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deletePackage` *(mounted at `app.ts:687`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/packageController.ts:83` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Package not found` | Handler condition in `src/domains/inventory/controllers/packageController.ts:83`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deletePackage` in `src/domains/inventory/controllers/packageController.ts:83` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deletePackage
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/packages/:id
    Ctrl->>DB: Package.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `package` | `deletePackage` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/packages/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/packageController.ts:83`):** Shared inventory controller mounted under Books namespace (`app.ts:687`) without `requireFeature`.

---

### API-0344: Books Inventory Alias: getLandedCosts (`GET /api/v1/books/inventory/landed-costs`)

**1. Overview**
- **Purpose & Business Use Case:** Freight/Customs `LandedCost` allocation vouchers list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/landed-costs`
- **Module, Handler & Source:** `Books (Inventory) - landedCost` | `getLandedCosts` (`src/domains/inventory/controllers/landedCostController.ts:9`) | `src/domains/books/routes/landedCostRoutes.ts:12 (mount app.ts:690)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getLandedCosts` *(mounted at `app.ts:690`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/landedCostController.ts:9` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getLandedCosts` in `src/domains/inventory/controllers/landedCostController.ts:9` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getLandedCosts
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/landed-costs
    Ctrl->>DB: LandedCost.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `landedcost` | `getLandedCosts` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/landed-costs" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/landedCostController.ts:9`):** Shared inventory controller mounted under Books namespace (`app.ts:690`) without `requireFeature`.

---

### API-0345: Books Inventory Alias: createLandedCost (`POST /api/v1/books/inventory/landed-costs`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `LandedCost` record (`charges`, `items`, `allocationBasis`) create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/landed-costs`
- **Module, Handler & Source:** `Books (Inventory) - landedCost` | `createLandedCost` (`src/domains/inventory/controllers/landedCostController.ts:35`) | `src/domains/books/routes/landedCostRoutes.ts:13 (mount app.ts:690)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createLandedCost` *(mounted at `app.ts:690`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `landedCostNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `landedCostNumber`. |
| `charges` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `charges`. |
| `items` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `items`. |
| `allocationBasis` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `allocationBasis`. |
| `status` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `status`. |

- **Complete Valid JSON Example:**
```json
{
  "landedCostNumber": "<VALUE>",
  "charges": [],
  "items": [],
  "allocationBasis": "<VALUE>",
  "status": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "landedCostNumber": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/landedCostController.ts:35` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createLandedCost` in `src/domains/inventory/controllers/landedCostController.ts:35` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createLandedCost
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/landed-costs
    Ctrl->>DB: LandedCost.countDocuments
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `landedcost` | `createLandedCost` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/landed-costs" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/landedCostController.ts:35`):** Shared inventory controller mounted under Books namespace (`app.ts:690`) without `requireFeature`.

---

### API-0346: Books Inventory Alias: getLandedCostById (`GET /api/v1/books/inventory/landed-costs/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `LandedCost` voucher fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/landed-costs/:id`
- **Module, Handler & Source:** `Books (Inventory) - landedCost` | `getLandedCostById` (`src/domains/inventory/controllers/landedCostController.ts:22`) | `src/domains/books/routes/landedCostRoutes.ts:16 (mount app.ts:690)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getLandedCostById` *(mounted at `app.ts:690`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/landedCostController.ts:22` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Landed cost record not found` | Handler condition in `src/domains/inventory/controllers/landedCostController.ts:22`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getLandedCostById` in `src/domains/inventory/controllers/landedCostController.ts:22` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getLandedCostById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/landed-costs/:id
    Ctrl->>DB: LandedCost.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `landedcost` | `getLandedCostById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/landed-costs/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/landedCostController.ts:22`):** Shared inventory controller mounted under Books namespace (`app.ts:690`) without `requireFeature`.

---

### API-0347: Books Inventory Alias: deleteLandedCost (`DELETE /api/v1/books/inventory/landed-costs/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Draft/unapplied `LandedCost` delete karta hai (`"Applied"` records deletion block karta hai).
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/landed-costs/:id`
- **Module, Handler & Source:** `Books (Inventory) - landedCost` | `deleteLandedCost` (`src/domains/inventory/controllers/landedCostController.ts:164`) | `src/domains/books/routes/landedCostRoutes.ts:17 (mount app.ts:690)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteLandedCost` *(mounted at `app.ts:690`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/landedCostController.ts:164` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Landed cost not found` | Handler condition in `src/domains/inventory/controllers/landedCostController.ts:164`. |
| `400` | None | `Cannot delete an already applied landed cost record` | Handler condition in `src/domains/inventory/controllers/landedCostController.ts:164`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteLandedCost` in `src/domains/inventory/controllers/landedCostController.ts:164` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteLandedCost
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/landed-costs/:id
    Ctrl->>DB: LandedCost.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `landedcost` | `deleteLandedCost` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/landed-costs/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/landedCostController.ts:164`):** Shared inventory controller mounted under Books namespace (`app.ts:690`) without `requireFeature`.

---

### API-0348: Books Inventory Alias: applyLandedCost (`POST /api/v1/books/inventory/landed-costs/:id/apply`)

**1. Overview**
- **Purpose & Business Use Case:** Calculated `newUnitCost` aur FIFO `costLayers` har `Item` par apply karta hai aur `PostingEngine("LANDED_COST_APPLIED")` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/landed-costs/:id/apply`
- **Module, Handler & Source:** `Books (Inventory) - landedCost` | `applyLandedCost` (`src/domains/inventory/controllers/landedCostController.ts:106`) | `src/domains/books/routes/landedCostRoutes.ts:20 (mount app.ts:690)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `applyLandedCost` *(mounted at `app.ts:690`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/landedCostController.ts:106` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Landed cost record not found` | Handler condition in `src/domains/inventory/controllers/landedCostController.ts:106`. |
| `400` | None | `Landed cost is already applied` | Handler condition in `src/domains/inventory/controllers/landedCostController.ts:106`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `applyLandedCost` in `src/domains/inventory/controllers/landedCostController.ts:106` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as applyLandedCost
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/landed-costs/:id/apply
    Ctrl->>DB: LandedCost.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `landedcost, item, doc` | `applyLandedCost` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/landedCostController.ts:106`: services=["PostingEngine.handleEvent"], models=["LandedCost.findOne","Item.findById","item.save","doc.save"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/landed-costs/<DOC_ID>/apply" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/landedCostController.ts:106`):** Shared inventory controller mounted under Books namespace (`app.ts:690`) without `requireFeature`.

---

### API-0349: Books Inventory Alias: getCycleCounts (`GET /api/v1/books/inventory/cycle-counts`)

**1. Overview**
- **Purpose & Business Use Case:** Physical inventory `CycleCount` audit sheets list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/cycle-counts`
- **Module, Handler & Source:** `Books (Inventory) - cycleCount` | `getCycleCounts` (`src/domains/inventory/controllers/cycleCountController.ts:10`) | `src/domains/books/routes/cycleCountRoutes.ts:12 (mount app.ts:691)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCycleCounts` *(mounted at `app.ts:691`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Page size. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/cycleCountController.ts:10` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getCycleCounts` in `src/domains/inventory/controllers/cycleCountController.ts:10` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getCycleCounts
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/cycle-counts
    Ctrl->>DB: CycleCount.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `cyclecount` | `getCycleCounts` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/cycle-counts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/cycleCountController.ts:10`):** Shared inventory controller mounted under Books namespace (`app.ts:691`) without `requireFeature`.

---

### API-0350: Books Inventory Alias: createCycleCount (`POST /api/v1/books/inventory/cycle-counts`)

**1. Overview**
- **Purpose & Business Use Case:** Target `warehouseId` ke liye current system stock snapshots leke naya `CycleCount` generate karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/cycle-counts`
- **Module, Handler & Source:** `Books (Inventory) - cycleCount` | `createCycleCount` (`src/domains/inventory/controllers/cycleCountController.ts:38`) | `src/domains/books/routes/cycleCountRoutes.ts:13 (mount app.ts:691)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createCycleCount` *(mounted at `app.ts:691`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `warehouseId` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `warehouseId`. |
| `countNumber` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `countNumber`. |
| `lines` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `lines`. |
| `status` | `string` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `status`. |

- **Complete Valid JSON Example:**
```json
{
  "warehouseId": "<VALUE>",
  "countNumber": "<VALUE>",
  "lines": [],
  "status": "<VALUE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "warehouseId": "<VALUE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/cycleCountController.ts:38` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createCycleCount` in `src/domains/inventory/controllers/cycleCountController.ts:38` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createCycleCount
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/cycle-counts
    Ctrl->>DB: CycleCount.countDocuments
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `cyclecount, item, it` | `createCycleCount` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/cycleCountController.ts:38`: services=[], models=["CycleCount.countDocuments","Item.find","it.warehouseStock?.find","CycleCount.create"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/cycle-counts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/cycleCountController.ts:38`):** Shared inventory controller mounted under Books namespace (`app.ts:691`) without `requireFeature`.

---

### API-0351: Books Inventory Alias: getCycleCountById (`GET /api/v1/books/inventory/cycle-counts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `CycleCount` audit sheet fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/cycle-counts/:id`
- **Module, Handler & Source:** `Books (Inventory) - cycleCount` | `getCycleCountById` (`src/domains/inventory/controllers/cycleCountController.ts:23`) | `src/domains/books/routes/cycleCountRoutes.ts:16 (mount app.ts:691)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCycleCountById` *(mounted at `app.ts:691`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/cycleCountController.ts:23` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Cycle count not found` | Handler condition in `src/domains/inventory/controllers/cycleCountController.ts:23`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getCycleCountById` in `src/domains/inventory/controllers/cycleCountController.ts:23` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getCycleCountById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/cycle-counts/:id
    Ctrl->>DB: CycleCount.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `cyclecount` | `getCycleCountById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/cycle-counts/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/cycleCountController.ts:23`):** Shared inventory controller mounted under Books namespace (`app.ts:691`) without `requireFeature`.

---

### API-0352: Books Inventory Alias: submitCountResults (`POST /api/v1/books/inventory/cycle-counts/:id/submit`)

**1. Overview**
- **Purpose & Business Use Case:** Physically counted quantities record karke per-line `varianceQuantity` aur `varianceValue` compute karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/cycle-counts/:id/submit`
- **Module, Handler & Source:** `Books (Inventory) - cycleCount` | `submitCountResults` (`src/domains/inventory/controllers/cycleCountController.ts:92`) | `src/domains/books/routes/cycleCountRoutes.ts:19 (mount app.ts:691)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `submitCountResults` *(mounted at `app.ts:691`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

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
| `counts` | `array` | Conditional / Optional | Yes | `None` | Controller/Schema validation | Request body field `counts`. |

- **Complete Valid JSON Example:**
```json
{
  "counts": []
}
```
- **Minimum Valid JSON Example:**
```json
{
  "counts": []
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/cycleCountController.ts:92` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Cycle count not found` | Handler condition in `src/domains/inventory/controllers/cycleCountController.ts:92`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `submitCountResults` in `src/domains/inventory/controllers/cycleCountController.ts:92` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as submitCountResults
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/cycle-counts/:id/submit
    Ctrl->>DB: CycleCount.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `cyclecount, doc` | `submitCountResults` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/cycle-counts/<DOC_ID>/submit" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/cycleCountController.ts:92`):** Shared inventory controller mounted under Books namespace (`app.ts:691`) without `requireFeature`.

---

### API-0353: Books Inventory Alias: reconcileCycleCount (`POST /api/v1/books/inventory/cycle-counts/:id/reconcile`)

**1. Overview**
- **Purpose & Business Use Case:** Counted variance par automatic `ADJ-CC-XXXXX` `InventoryAdjustment` create karke `Item.stock`/`warehouseStock` update aur `INVENTORY_ADJUSTMENT` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/cycle-counts/:id/reconcile`
- **Module, Handler & Source:** `Books (Inventory) - cycleCount` | `reconcileCycleCount` (`src/domains/inventory/controllers/cycleCountController.ts:128`) | `src/domains/books/routes/cycleCountRoutes.ts:20 (mount app.ts:691)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `reconcileCycleCount` *(mounted at `app.ts:691`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/cycleCountController.ts:128` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Cycle count not found` | Handler condition in `src/domains/inventory/controllers/cycleCountController.ts:128`. |
| `400` | None | `Cycle count is already reconciled` | Handler condition in `src/domains/inventory/controllers/cycleCountController.ts:128`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `reconcileCycleCount` in `src/domains/inventory/controllers/cycleCountController.ts:128` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as reconcileCycleCount
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/cycle-counts/:id/reconcile
    Ctrl->>DB: CycleCount.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `cyclecount, doc, inventoryadjustment, item` | `reconcileCycleCount` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/cycleCountController.ts:128`: services=["PostingEngine.handleEvent"], models=["CycleCount.findOne","doc.save","InventoryAdjustment.countDocuments","InventoryAdjustment.create","Item.findById","item.warehouseStock.find"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/cycle-counts/<DOC_ID>/reconcile" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/cycleCountController.ts:128`):** Shared inventory controller mounted under Books namespace (`app.ts:691`) without `requireFeature`.

---

### API-0980: Books Inventory Alias: getSalesReturns (`GET /api/v1/books/inventory/sales/returns`)

**1. Overview**
- **Purpose & Business Use Case:** Filterable (`status`, `search`) + DB-paginated `SalesReturn` (RMA) list return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/sales/returns`
- **Module, Handler & Source:** `Books (Inventory) - salesReturn` | `getSalesReturns` (`src/domains/inventory/controllers/salesReturnController.ts:8`) | `src/domains/inventory/routes/salesReturnRoutes.ts:13 (mount app.ts:763)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesReturns` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `status` | `string` | No | `None` | Controller query param | `1` | Filter/pagination parameter `status`. |
| `search` | `string` | No | `None` | Controller query param | `RMA-001` | Filter/pagination parameter `search`. |
| `page` | `number` | No | `1` | Controller query param | `1` | Filter/pagination parameter `page`. |
| `limit` | `number` | No | `25` | Controller query param | `1` | Filter/pagination parameter `limit`. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/salesReturnController.ts:8` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getSalesReturns` in `src/domains/inventory/controllers/salesReturnController.ts:8` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getSalesReturns
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/sales/returns
    Ctrl->>DB: SalesReturn.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `getSalesReturns` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/sales/returns" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:8`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0981: Books Inventory Alias: createSalesReturn (`POST /api/v1/books/inventory/sales/returns`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `SalesReturn` (`RMA-...`) create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/sales/returns`
- **Module, Handler & Source:** `Books (Inventory) - salesReturn` | `createSalesReturn` (`src/domains/inventory/controllers/salesReturnController.ts:57`) | `src/domains/inventory/routes/salesReturnRoutes.ts:14 (mount app.ts:763)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createSalesReturn` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:57` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createSalesReturn` in `src/domains/inventory/controllers/salesReturnController.ts:57` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createSalesReturn
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/sales/returns
    Ctrl->>DB: SalesReturn.countDocuments
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn, newreturn` | `createSalesReturn` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/sales/returns" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:57`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0982: Books Inventory Alias: getSalesReturnById (`GET /api/v1/books/inventory/sales/returns/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `SalesReturn` detail fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory/sales/returns/:id`
- **Module, Handler & Source:** `Books (Inventory) - salesReturn` | `getSalesReturnById` (`src/domains/inventory/controllers/salesReturnController.ts:43`) | `src/domains/inventory/routes/salesReturnRoutes.ts:17 (mount app.ts:763)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesReturnById` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:43` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:43`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getSalesReturnById` in `src/domains/inventory/controllers/salesReturnController.ts:43` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getSalesReturnById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/inventory/sales/returns/:id
    Ctrl->>DB: SalesReturn.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `getSalesReturnById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory/sales/returns/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:43`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0983: Books Inventory Alias: updateSalesReturn (`PUT /api/v1/books/inventory/sales/returns/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `SalesReturn` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory/sales/returns/:id`
- **Module, Handler & Source:** `Books (Inventory) - salesReturn` | `updateSalesReturn` (`src/domains/inventory/controllers/salesReturnController.ts:91`) | `src/domains/inventory/routes/salesReturnRoutes.ts:18 (mount app.ts:763)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateSalesReturn` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:91` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:91`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateSalesReturn` in `src/domains/inventory/controllers/salesReturnController.ts:91` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateSalesReturn
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/inventory/sales/returns/:id
    Ctrl->>DB: SalesReturn.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `updateSalesReturn` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory/sales/returns/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:91`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0984: Books Inventory Alias: deleteSalesReturn (`DELETE /api/v1/books/inventory/sales/returns/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `SalesReturn` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory/sales/returns/:id`
- **Module, Handler & Source:** `Books (Inventory) - salesReturn` | `deleteSalesReturn` (`src/domains/inventory/controllers/salesReturnController.ts:109`) | `src/domains/inventory/routes/salesReturnRoutes.ts:19 (mount app.ts:763)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteSalesReturn` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:109` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:109`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteSalesReturn` in `src/domains/inventory/controllers/salesReturnController.ts:109` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteSalesReturn
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/inventory/sales/returns/:id
    Ctrl->>DB: SalesReturn.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `deleteSalesReturn` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory/sales/returns/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:109`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0985: Books Inventory Alias: receiveAndRestock (`POST /api/v1/books/inventory/sales/returns/:id/receive`)

**1. Overview**
- **Purpose & Business Use Case:** Returned items warehouse/sellable stock mein restock karta hai aur `SALES_RETURN` `StockLedger` entry create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory/sales/returns/:id/receive`
- **Module, Handler & Source:** `Books (Inventory) - salesReturn` | `receiveAndRestock` (`src/domains/inventory/controllers/salesReturnController.ts:123`) | `src/domains/inventory/routes/salesReturnRoutes.ts:22 (mount app.ts:763)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `receiveAndRestock` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:123` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:123`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `receiveAndRestock` in `src/domains/inventory/controllers/salesReturnController.ts:123` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as receiveAndRestock
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/inventory/sales/returns/:id/receive
    Ctrl->>DB: SalesReturn.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn, sreturn, item, stockledger` | `receiveAndRestock` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/salesReturnController.ts:123`: services=[], models=["SalesReturn.findOne","sReturn.save","Item.findOne","Item.updateOne","StockLedger.create"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory/sales/returns/<DOC_ID>/receive" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:123`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0986: Books Inventory Alias: getSalesReturns (`GET /api/v1/books/sales/returns`)

**1. Overview**
- **Purpose & Business Use Case:** Filterable (`status`, `search`) + DB-paginated `SalesReturn` (RMA) list return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/returns`
- **Module, Handler & Source:** `Books - salesReturn` | `getSalesReturns` (`src/domains/inventory/controllers/salesReturnController.ts:8`) | `src/domains/inventory/routes/salesReturnRoutes.ts:13 (mount app.ts:763)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/sales/returns*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesReturns` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `status` | `string` | No | `None` | Controller query param | `1` | Filter/pagination parameter `status`. |
| `search` | `string` | No | `None` | Controller query param | `RMA-001` | Filter/pagination parameter `search`. |
| `page` | `number` | No | `1` | Controller query param | `1` | Filter/pagination parameter `page`. |
| `limit` | `number` | No | `25` | Controller query param | `1` | Filter/pagination parameter `limit`. |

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
| `data` | `array` | No | `src/domains/inventory/controllers/salesReturnController.ts:8` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getSalesReturns` in `src/domains/inventory/controllers/salesReturnController.ts:8` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getSalesReturns
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/sales/returns
    Ctrl->>DB: SalesReturn.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `getSalesReturns` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/returns" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:8`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0987: Books Inventory Alias: createSalesReturn (`POST /api/v1/books/sales/returns`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `SalesReturn` (`RMA-...`) create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/returns`
- **Module, Handler & Source:** `Books - salesReturn` | `createSalesReturn` (`src/domains/inventory/controllers/salesReturnController.ts:57`) | `src/domains/inventory/routes/salesReturnRoutes.ts:14 (mount app.ts:763)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/sales/returns*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createSalesReturn` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:57` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `createSalesReturn` in `src/domains/inventory/controllers/salesReturnController.ts:57` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as createSalesReturn
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/sales/returns
    Ctrl->>DB: SalesReturn.countDocuments
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn, newreturn` | `createSalesReturn` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/returns" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:57`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0988: Books Inventory Alias: getSalesReturnById (`GET /api/v1/books/sales/returns/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single `SalesReturn` detail fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/returns/:id`
- **Module, Handler & Source:** `Books - salesReturn` | `getSalesReturnById` (`src/domains/inventory/controllers/salesReturnController.ts:43`) | `src/domains/inventory/routes/salesReturnRoutes.ts:17 (mount app.ts:763)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/sales/returns*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getSalesReturnById` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:43` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:43`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `getSalesReturnById` in `src/domains/inventory/controllers/salesReturnController.ts:43` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getSalesReturnById
    participant DB as MongoDB / Inventory
    C->>Ctrl: GET /api/v1/books/sales/returns/:id
    Ctrl->>DB: SalesReturn.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `getSalesReturnById` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/returns/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:43`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0989: Books Inventory Alias: updateSalesReturn (`PUT /api/v1/books/sales/returns/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing `SalesReturn` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/returns/:id`
- **Module, Handler & Source:** `Books - salesReturn` | `updateSalesReturn` (`src/domains/inventory/controllers/salesReturnController.ts:91`) | `src/domains/inventory/routes/salesReturnRoutes.ts:18 (mount app.ts:763)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/sales/returns*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateSalesReturn` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:91` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:91`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `updateSalesReturn` in `src/domains/inventory/controllers/salesReturnController.ts:91` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as updateSalesReturn
    participant DB as MongoDB / Inventory
    C->>Ctrl: PUT /api/v1/books/sales/returns/:id
    Ctrl->>DB: SalesReturn.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `updateSalesReturn` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/returns/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:91`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0990: Books Inventory Alias: deleteSalesReturn (`DELETE /api/v1/books/sales/returns/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `SalesReturn` delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/returns/:id`
- **Module, Handler & Source:** `Books - salesReturn` | `deleteSalesReturn` (`src/domains/inventory/controllers/salesReturnController.ts:109`) | `src/domains/inventory/routes/salesReturnRoutes.ts:19 (mount app.ts:763)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/sales/returns*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteSalesReturn` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:109` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:109`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `deleteSalesReturn` in `src/domains/inventory/controllers/salesReturnController.ts:109` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as deleteSalesReturn
    participant DB as MongoDB / Inventory
    C->>Ctrl: DELETE /api/v1/books/sales/returns/:id
    Ctrl->>DB: SalesReturn.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn` | `deleteSalesReturn` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/returns/<DOC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:109`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.

---

### API-0991: Books Inventory Alias: receiveAndRestock (`POST /api/v1/books/sales/returns/:id/receive`)

**1. Overview**
- **Purpose & Business Use Case:** Returned items warehouse/sellable stock mein restock karta hai aur `SALES_RETURN` `StockLedger` entry create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/returns/:id/receive`
- **Module, Handler & Source:** `Books - salesReturn` | `receiveAndRestock` (`src/domains/inventory/controllers/salesReturnController.ts:123`) | `src/domains/inventory/routes/salesReturnRoutes.ts:22 (mount app.ts:763)`
- **Status & Version:** Active (Alias of `/api/v1/books/inventory/sales/returns*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `receiveAndRestock` *(mounted at `app.ts:763`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional org ID header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`
No explicit fixed field whitelist in handler; accepts schema fields via `req.body` spread.

- **Complete Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "<SAMPLE>"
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
    "_id": "66f1inv..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `src/domains/inventory/controllers/salesReturnController.ts:123` | Inventory operation payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales return not found` | Handler condition in `src/domains/inventory/controllers/salesReturnController.ts:123`. |
| `401 / 403 / 404 / 503` | None | `Books auth / entitlement / subscription error` | Middleware gate (`app.ts:655`). |
| `500` | None | `<err.message>` | Unexpected DB/server error. |

**9. Complete Flow**
1. Passes `app.ts:655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`); note NO `requireFeature` wrapper sits on these mounts.
2. Executes `receiveAndRestock` in `src/domains/inventory/controllers/salesReturnController.ts:123` against MongoDB/inventory services and returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as receiveAndRestock
    participant DB as MongoDB / Inventory
    C->>Ctrl: POST /api/v1/books/sales/returns/:id/receive
    Ctrl->>DB: SalesReturn.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesreturn, sreturn, item, stockledger` | `receiveAndRestock` | `buildTenantFilter` / `orgId` filter | `_id` / collection index | None |

**11. Side Effects and Dependencies**
Executes side effects verified in `src/domains/inventory/controllers/salesReturnController.ts:123`: services=[], models=["SalesReturn.findOne","sReturn.save","Item.findOne","Item.updateOne","StockLedger.create"].

**12. Security and Performance**
Tenant-scoped via `orgId`/`companyId`; shares exact controller with `/api/v1/inventory/*`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/returns/<DOC_ID>/receive" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/salesReturnController.ts:123`):** Shared inventory controller mounted under Books namespace (`app.ts:763`) without `requireFeature`.
