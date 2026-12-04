# Module API Documentation: Books — Items, Inventory Adjustments & Sales Cycle

> **Scope:** **103 APIs** | **103 APIs** (`API-0083`–`API-0139`, `API-0224`–`API-0269`) covering Items (`16`), Inventory Adjustments (`5`), Customers (`36` across `/books/sales/customers` & `/books/customers`), Quotes (`7`), Sales Orders (`8`), Invoices (`8`), Recurring Invoices (`5`), Delivery Challans (`6`), Payments Received (`7`), and Credit Notes (`5`).

---

### API-0083: Items item-groups Stub (`GET /api/v1/books/items/item-groups`)

**1. Overview**
- **Purpose & Business Use Case:** Books Items sub-navigation (`item-groups`) ke liye empty array `[]` return karne wala inline placeholder endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/items/item-groups`
- **Module, Handler & Source:** `Books - item` | `inline stub handler` (`src/domains/books/routes/itemRoutes.ts:17`) | `src/domains/books/routes/itemRoutes.ts:17 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `(req,`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Inline literal` | Empty placeholder array. |
| `meta` | `object` | No | `apiContract.ts` | Pagination metadata injected by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books entitlement, JWT verification, subscription check, and `accounts-items-directory` feature check.
2. Executes inline handler on `/api/v1/books/items/item-groups` returning static empty `[]`.
3. `apiContract.ts` strips raw `count: 0` field and normalizes response envelope.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant R as itemRoutes (src/domains/books/routes/itemRoutes.ts:17)
    C->>R: GET /api/v1/books/items/item-groups
    R-->>C: 200 static empty payload
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(1)$ hardcoded placeholder endpoint; performs zero database queries.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/item-groups" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/routes/itemRoutes.ts:17`):** Unimplemented hardcoded stub returning empty `[]`; raw `count: 0` is stripped by `apiContract.ts`.

---

### API-0084: Items composite-items Stub (`GET /api/v1/books/items/composite-items`)

**1. Overview**
- **Purpose & Business Use Case:** Books Items sub-navigation (`composite-items`) ke liye empty array `[]` return karne wala inline placeholder endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/items/composite-items`
- **Module, Handler & Source:** `Books - item` | `inline stub handler` (`src/domains/books/routes/itemRoutes.ts:18`) | `src/domains/books/routes/itemRoutes.ts:18 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `(req,`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Inline literal` | Empty placeholder array. |
| `meta` | `object` | No | `apiContract.ts` | Pagination metadata injected by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books entitlement, JWT verification, subscription check, and `accounts-items-directory` feature check.
2. Executes inline handler on `/api/v1/books/items/composite-items` returning static empty `[]`.
3. `apiContract.ts` strips raw `count: 0` field and normalizes response envelope.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant R as itemRoutes (src/domains/books/routes/itemRoutes.ts:18)
    C->>R: GET /api/v1/books/items/composite-items
    R-->>C: 200 static empty payload
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(1)$ hardcoded placeholder endpoint; performs zero database queries.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/composite-items" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/routes/itemRoutes.ts:18`):** Unimplemented hardcoded stub returning empty `[]`; raw `count: 0` is stripped by `apiContract.ts`.

---

### API-0085: Items price-lists Stub (`GET /api/v1/books/items/price-lists`)

**1. Overview**
- **Purpose & Business Use Case:** Books Items sub-navigation (`price-lists`) ke liye empty array `[]` return karne wala inline placeholder endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/items/price-lists`
- **Module, Handler & Source:** `Books - item` | `inline stub handler` (`src/domains/books/routes/itemRoutes.ts:19`) | `src/domains/books/routes/itemRoutes.ts:19 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `(req,`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Inline literal` | Empty placeholder array. |
| `meta` | `object` | No | `apiContract.ts` | Pagination metadata injected by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books entitlement, JWT verification, subscription check, and `accounts-items-directory` feature check.
2. Executes inline handler on `/api/v1/books/items/price-lists` returning static empty `[]`.
3. `apiContract.ts` strips raw `count: 0` field and normalizes response envelope.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant R as itemRoutes (src/domains/books/routes/itemRoutes.ts:19)
    C->>R: GET /api/v1/books/items/price-lists
    R-->>C: 200 static empty payload
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(1)$ hardcoded placeholder endpoint; performs zero database queries.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/price-lists" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/routes/itemRoutes.ts:19`):** Unimplemented hardcoded stub returning empty `[]`; raw `count: 0` is stripped by `apiContract.ts`.

---

### API-0086: Items preferences Stub (`GET /api/v1/books/items/preferences`)

**1. Overview**
- **Purpose & Business Use Case:** Books Items module ke preferences UI ke liye empty configuration object `{}` return karne wala inline placeholder endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/items/preferences`
- **Module, Handler & Source:** `Books - item` | `inline stub handler` (`src/domains/books/routes/itemRoutes.ts:20`) | `src/domains/books/routes/itemRoutes.ts:20 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `(req,`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Inline literal` | Empty configuration object `{}`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books entitlement, JWT verification, subscription check, and `accounts-items-directory` feature check.
2. Executes inline handler on `/api/v1/books/items/preferences` returning static empty `{}`.
3. `apiContract.ts` strips raw `count: 0` field and normalizes response envelope.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant R as itemRoutes (src/domains/books/routes/itemRoutes.ts:20)
    C->>R: GET /api/v1/books/items/preferences
    R-->>C: 200 static empty payload
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(1)$ hardcoded placeholder endpoint; performs zero database queries.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/preferences" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/routes/itemRoutes.ts:20`):** Unimplemented hardcoded stub returning empty `{}`; raw `count: 0` is stripped by `apiContract.ts`.

---

### API-0087: Items reorder-items Stub (`GET /api/v1/books/items/reorder-items`)

**1. Overview**
- **Purpose & Business Use Case:** Books Items sub-navigation (`reorder-items`) ke liye empty array `[]` return karne wala inline placeholder endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/items/reorder-items`
- **Module, Handler & Source:** `Books - item` | `inline stub handler` (`src/domains/books/routes/itemRoutes.ts:21`) | `src/domains/books/routes/itemRoutes.ts:21 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `(req,`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Inline literal` | Empty placeholder array. |
| `meta` | `object` | No | `apiContract.ts` | Pagination metadata injected by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books entitlement, JWT verification, subscription check, and `accounts-items-directory` feature check.
2. Executes inline handler on `/api/v1/books/items/reorder-items` returning static empty `[]`.
3. `apiContract.ts` strips raw `count: 0` field and normalizes response envelope.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant R as itemRoutes (src/domains/books/routes/itemRoutes.ts:21)
    C->>R: GET /api/v1/books/items/reorder-items
    R-->>C: 200 static empty payload
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(1)$ hardcoded placeholder endpoint; performs zero database queries.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/reorder-items" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/routes/itemRoutes.ts:21`):** Unimplemented hardcoded stub returning empty `[]`; raw `count: 0` is stripped by `apiContract.ts`.

---

### API-0088: List Catalog Items (`GET /api/v1/books/items`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke sabhi inventory items/services (`Item` / `products` collection) ko tenant-scoped list mein fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/items`
- **Module, Handler & Source:** `Books - item` | `getItems` (`src/domains/inventory/controllers/itemController.ts:29-39`) | `src/domains/books/routes/itemRoutes.ts:23 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `getItems`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1it...",
      "name": "Steel Bolt M10",
      "sku": "BLT-M10",
      "type": "goods",
      "salesRate": 25,
      "purchaseRate": 15,
      "stock": 120,
      "isActive": true
    }
  ],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 1,
    "totalPages": 1
  }
}
```
- **Status `200 OK (Empty)`:** *(No items in org)*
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
| `data[]` | `Item[]` | No | `Item (`products`)` | Sorted by `createdAt: -1` with `buildTenantFilter(req)` scoping. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Calls `buildTenantFilter(req)` (`tenantFilter.ts`) using `req.org._id` / `requestContext` / `user.companyId`.
2. Executes `Item.find(tenantFilter).sort({ createdAt: -1 }).lean()` against `products` collection.
3. Returns `200` array paginated by `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getItems (L29)
    participant DB as MongoDB (products)
    C->>Ctrl: GET /api/v1/books/items
    Ctrl->>DB: Item.find(tenantFilter).sort({ createdAt:-1 })
    Ctrl-->>C: 200 paginated items
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products (`Item`)` | `find` | `buildTenantFilter(req)` (`$or` on `orgId`/`companyId`) | None declared on `Item.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-isolated via `buildTenantFilter(req)`; lacks DB-level `.skip()`/`.limit()` pagination before `apiContract` slicing and lacks `{ orgId: 1 }` index on `Item.ts`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items?page=1&limit=25" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/models/Item.ts`):** Missing compound `{ orgId: 1, createdAt: -1 }` index for catalog queries.

---

### API-0089: Create Catalog Item (`POST /api/v1/books/items`)

**1. Overview**
- **Purpose & Business Use Case:** Naya catalog item (`goods` ya `service`, `Standard`/`Variant`/`Kit`/`Assembly`) create karta hai aur optional BOM, pricing, stock, aur GL accounts store karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/items`
- **Module, Handler & Source:** `Books - item` | `createItem` (`src/domains/inventory/controllers/itemController.ts:9-25`) | `src/domains/books/routes/itemRoutes.ts:24 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `createItem`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | Yes | No | `None` | Mongoose `required: true` | Item display name. |
| `sku` | `string` | No | Yes | `""` | String | Stock keeping unit. |
| `type` | `string` | No | No | `"goods"` | Enum `["goods", "service"]` | Physical inventory vs service item. |
| `itemClass` | `string` | No | No | `"Standard"` | Enum `["Standard", "Variant", "Kit", "Assembly"]` | Item classification. |
| `salesRate` | `number` | Yes | No | `0` | Mongoose `required: true` | Selling price. |
| `purchaseRate` | `number` | Yes | No | `0` | Mongoose `required: true` | Purchase cost. |
| `unit` | `string` | No | No | `"pcs"` | String | Unit of measure. |
| `stock` | `number` | No | No | `0` | Number | Initial opening stock count. |
| `trackingType` | `string` | No | No | `"None"` | Enum `["None", "Serial", "Batch"]` | Lot/serial tracking strategy. |
| `valuationMethod` | `string` | No | No | `"FIFO"` | Enum `["FIFO", "FEFO", "WAC"]` | Inventory costing method. |
| `bom` | `Array<{ itemId, itemName, quantity, wastagePercent }>` | No | Yes | `[]` | Used when `itemClass` is `Kit`/`Assembly` | Bill of materials components. |
| `orgId / companyId` | `string` | No | Yes | ``req.org._id`` | Falls back to `req.body.orgId`/`companyId` if `req.org` absent (`L11`) | Organization identifier. |

- **Complete Valid JSON Example:**
```json
{
  "name": "Steel Bolt M10",
  "sku": "BLT-M10",
  "type": "goods",
  "itemClass": "Standard",
  "unit": "pcs",
  "salesRate": 25,
  "purchaseRate": 15,
  "stock": 100,
  "trackingType": "None",
  "valuationMethod": "FIFO",
  "reorderPoint": 20
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "Steel Bolt M10",
  "salesRate": 25,
  "purchaseRate": 15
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
    "_id": "66f1it...",
    "name": "Steel Bolt M10",
    "sku": "BLT-M10",
    "type": "goods",
    "salesRate": 25,
    "purchaseRate": 15,
    "stock": 100,
    "orgId": "<ORG_ID>"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `Item` | No | `Item.create (`products`)` | Newly persisted Item document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `Auth / entitlement / feature error` | Middleware rejection. |
| `500` | None | `<Mongoose ValidationError>` | Missing `name`/`salesRate`/`purchaseRate` or invalid enum sent to `next(error)` -> `500` (`L23`). |

**9. Complete Flow**
1. Resolves `orgId` from `req.org._id`, `req.body.orgId`, or `req.body.companyId` (`itemController.ts:11`).
2. Spreads entire `req.body`, attaches `orgId`, `companyId`, and `createdBy: req.user._id`.
3. Inserts document via `Item.create(payload)` (`products` collection) and returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createItem (L9)
    participant DB as MongoDB (products)
    C->>Ctrl: POST /api/v1/books/items
    Ctrl->>DB: Item.create(payload)
    Ctrl-->>C: 201 Item
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products (`Item`)` | `create` | Inserts new Item document with `orgId` and `companyId` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None (initial `stock` does not write a `StockLedger` entry).

**12. Security and Performance**
**Medium Mass Assignment (`L13-20`):** Spreads raw `req.body` directly into `Item.create`; caller could pass extra internal fields like `costLayers` or `source`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/items" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"name":"Steel Bolt M10","sku":"BLT-M10","salesRate":25,"purchaseRate":15}'
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/itemController.ts:13-20`):** Raw `...req.body` spread without field allowlist; Mongoose validation failures map to `500` via `next(error)`.

---

### API-0090: Get Item Stock Movements (`GET /api/v1/books/items/:id/movements`)

**1. Overview**
- **Purpose & Business Use Case:** Specific item ke latest `50` warehouse/bin stock movements ko `stockledgers` collection se fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/items/:id/movements`
- **Module, Handler & Source:** `Books - item` | `getItemMovements` (`src/domains/inventory/controllers/itemController.ts:127-145`) | `src/domains/books/routes/itemRoutes.ts:27 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `getItemMovements`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Item `_id` (string or ObjectId). |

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
  "data": [
    {
      "_id": "66f1sl...",
      "itemId": "66f1it...",
      "referenceDocType": "ADJUSTMENT",
      "referenceDocNumber": "ADJ-00001",
      "quantity": 10,
      "bucketFrom": "FOUND_EXCESS",
      "bucketTo": "ACTIVE_STORAGE_BINS",
      "timestamp": "2026-11-20T10:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 1,
    "totalPages": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data[]` | `StockLedger[]` | No | `StockLedger (`stockledgers`)` | Up to 50 recent `StockLedger` entries sorted newest first. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Constructs `$or` filter matching string and ObjectId forms of `itemId = req.params.id` (`L130-135`) without `tenantFilter`.
2. Queries `StockLedger.find(filter).sort({ timestamp: -1, createdAt: -1 }).limit(50)` (with raw `stockledgers` collection fallback).
3. Returns `200` paginated array.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getItemMovements (L127)
    participant DB as MongoDB (stockledgers)
    C->>Ctrl: GET /api/v1/books/items/:id/movements
    Ctrl->>DB: StockLedger.find({ $or: [itemId] }).limit(50)
    Ctrl-->>C: 200 movements
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `stockledgers (`StockLedger`)` | `find` | `{ $or: [{ itemId }, { itemId: ObjectId }] }` (missing `orgId` filter!), limit 50 | Partial `{ orgId: 1, itemId: 1, timestamp: -1 }` cannot use prefix cleanly without `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`L130-135`):** `filter` lacks `orgId`/`companyId` tenant scoping; guessing an `itemId` exposes another org's stock ledger entries!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/<ITEM_ID>/movements" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/itemController.ts:130-135`):** Missing `buildTenantFilter(req)` check on `StockLedger` query.

---

### API-0091: Get Item Transactions (`GET /api/v1/books/items/:id/transactions`)

**1. Overview**
- **Purpose & Business Use Case:** Item jis Invoices, Sales Orders, Purchase Orders aur Bills mein referenced hai unke latest `10` documents per module return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/items/:id/transactions`
- **Module, Handler & Source:** `Books - item` | `getItemTransactions` (`src/domains/inventory/controllers/itemController.ts:147-176`) | `src/domains/books/routes/itemRoutes.ts:28 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `getItemTransactions`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Item `_id`. |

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
    "invoices": [],
    "salesOrders": [],
    "purchaseOrders": [],
    "bills": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data.invoices` | `array` | No | `invoices` | Max 10 latest matching invoices. |
| `data.salesOrders` | `array` | No | `salesorders` | Max 10 latest matching sales orders. |
| `data.purchaseOrders` | `array` | No | `purchaseorders` | Max 10 latest matching purchase orders. |
| `data.bills` | `array` | No | `bills` | Max 10 latest matching bills. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Builds `lineFilter` matching `items.item` and `items.itemId` (string and ObjectId) WITHOUT `orgId` (`L150-157`).
2. Runs 4 parallel `Promise.all` native collection `.find(lineFilter).sort({ createdAt: -1 }).limit(10)` queries across `invoices`, `salesorders`, `purchaseorders`, `bills`.
3. Returns `200` grouped object.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getItemTransactions (L147)
    participant DB as MongoDB (4 collections)
    C->>Ctrl: GET /api/v1/books/items/:id/transactions
    Ctrl->>DB: Parallel find on invoices, salesorders, purchaseorders, bills (limit 10 each)
    Ctrl-->>C: 200 grouped transactions
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `find` | `lineFilter` on `items.item` / `items.itemId` (no `orgId`!), limit 10 | Collection scan | None |
| 2 | `salesorders` | `find` | `lineFilter` (no `orgId`!), limit 10 | Collection scan | None |
| 3 | `purchaseorders` | `find` | `lineFilter` (no `orgId`!), limit 10 | Collection scan | None |
| 4 | `bills` | `find` | `lineFilter` (no `orgId`!), limit 10 | Collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`L150-164`):** Queries 4 raw financial collections without `orgId` tenant isolation.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/<ITEM_ID>/transactions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/itemController.ts:150-164`):** Unscoped raw collection queries bypass `buildTenantFilter(req)`.

---

### API-0092: Get Item Activity (activity) (`GET /api/v1/books/items/:id/activity`)

**1. Overview**
- **Purpose & Business Use Case:** Item ki registration event aur latest `25` `StockLedger` entries se unified activity timeline list synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/items/:id/activity`
- **Module, Handler & Source:** `Books - item` | `getItemActivity` (`src/domains/inventory/controllers/itemController.ts:178-235`) | `src/domains/books/routes/itemRoutes.ts:29 (mount app.ts:657)`
- **Status & Version:** Active (Canonical for `getItemActivity`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `getItemActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Item `_id`. |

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
  "data": [
    {
      "id": "act-it-create-66f1it...",
      "action": "Item Registered",
      "type": "create",
      "title": "Item Created in Catalog",
      "description": "Item \"Steel Bolt M10\" (SKU: BLT-M10) was registered.",
      "actorName": "Product Manager",
      "timestamp": "2026-11-01T09:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 1,
    "totalPages": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data[]` | `ActivityEntry[]` | No | `Item + StockLedger` | Registration entry plus up to 25 stock ledger events. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Item not found` | `findItemById(itemId)` returns `null` (`L182`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Looks up `item` via `findItemById(itemId)` WITHOUT `tenantFilter` (`L181`); returns `404` if missing.
2. Fetches latest `25` `StockLedger` entries (`L186-196`) without `orgId` filter.
3. Constructs `activityList` combining registration and movement entries sorted descending by timestamp and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getItemActivity (L178)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/items/:id/activity
    Ctrl->>DB: findItemById + StockLedger.find().limit(25)
    Ctrl-->>C: 200 activity timeline
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products / items` | `findOne` | `{ _id: id }` without `tenantFilter` (`L181`) | Primary `_id` | None |
| 2 | `stockledgers` | `find` | `{ $or: [{ itemId }, { itemId: ObjectId }] }`, limit 25 | Scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`L181,186`):** Neither `findItemById` nor `StockLedger.find` enforces `tenantFilter`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/<ITEM_ID>/activity" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/itemController.ts:181-196`):** Cross-tenant IDOR due to omitted `buildTenantFilter(req)`.

---

### API-0093: Get Item Activity (timeline) (`GET /api/v1/books/items/:id/timeline`)

**1. Overview**
- **Purpose & Business Use Case:** Item ki registration event aur latest `25` `StockLedger` entries se unified activity timeline list synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/items/:id/timeline`
- **Module, Handler & Source:** `Books - item` | `getItemActivity` (`src/domains/inventory/controllers/itemController.ts:178-235`) | `src/domains/books/routes/itemRoutes.ts:30 (mount app.ts:657)`
- **Status & Version:** Active (Router alias of `GET /api/v1/books/items/:id/activity`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `getItemActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Item `_id`. |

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
  "data": [
    {
      "id": "act-it-create-66f1it...",
      "action": "Item Registered",
      "type": "create",
      "title": "Item Created in Catalog",
      "description": "Item \"Steel Bolt M10\" (SKU: BLT-M10) was registered.",
      "actorName": "Product Manager",
      "timestamp": "2026-11-01T09:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 1,
    "totalPages": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data[]` | `ActivityEntry[]` | No | `Item + StockLedger` | Registration entry plus up to 25 stock ledger events. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Item not found` | `findItemById(itemId)` returns `null` (`L182`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Looks up `item` via `findItemById(itemId)` WITHOUT `tenantFilter` (`L181`); returns `404` if missing.
2. Fetches latest `25` `StockLedger` entries (`L186-196`) without `orgId` filter.
3. Constructs `activityList` combining registration and movement entries sorted descending by timestamp and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getItemActivity (L178)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/items/:id/timeline
    Ctrl->>DB: findItemById + StockLedger.find().limit(25)
    Ctrl-->>C: 200 activity timeline
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products / items` | `findOne` | `{ _id: id }` without `tenantFilter` (`L181`) | Primary `_id` | None |
| 2 | `stockledgers` | `find` | `{ $or: [{ itemId }, { itemId: ObjectId }] }`, limit 25 | Scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`L181,186`):** Neither `findItemById` nor `StockLedger.find` enforces `tenantFilter`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/<ITEM_ID>/timeline" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/itemController.ts:181-196`):** Cross-tenant IDOR due to omitted `buildTenantFilter(req)`.

---

### API-0094: Get Item Activity (history) (`GET /api/v1/books/items/:id/history`)

**1. Overview**
- **Purpose & Business Use Case:** Item ki registration event aur latest `25` `StockLedger` entries se unified activity timeline list synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/items/:id/history`
- **Module, Handler & Source:** `Books - item` | `getItemActivity` (`src/domains/inventory/controllers/itemController.ts:178-235`) | `src/domains/books/routes/itemRoutes.ts:31 (mount app.ts:657)`
- **Status & Version:** Active (Router alias of `GET /api/v1/books/items/:id/activity`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `getItemActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Item `_id`. |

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
  "data": [
    {
      "id": "act-it-create-66f1it...",
      "action": "Item Registered",
      "type": "create",
      "title": "Item Created in Catalog",
      "description": "Item \"Steel Bolt M10\" (SKU: BLT-M10) was registered.",
      "actorName": "Product Manager",
      "timestamp": "2026-11-01T09:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 25,
    "totalCount": 1,
    "totalPages": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data[]` | `ActivityEntry[]` | No | `Item + StockLedger` | Registration entry plus up to 25 stock ledger events. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Item not found` | `findItemById(itemId)` returns `null` (`L182`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Looks up `item` via `findItemById(itemId)` WITHOUT `tenantFilter` (`L181`); returns `404` if missing.
2. Fetches latest `25` `StockLedger` entries (`L186-196`) without `orgId` filter.
3. Constructs `activityList` combining registration and movement entries sorted descending by timestamp and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getItemActivity (L178)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/items/:id/history
    Ctrl->>DB: findItemById + StockLedger.find().limit(25)
    Ctrl-->>C: 200 activity timeline
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products / items` | `findOne` | `{ _id: id }` without `tenantFilter` (`L181`) | Primary `_id` | None |
| 2 | `stockledgers` | `find` | `{ $or: [{ itemId }, { itemId: ObjectId }] }`, limit 25 | Scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`L181,186`):** Neither `findItemById` nor `StockLedger.find` enforces `tenantFilter`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/<ITEM_ID>/history" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/itemController.ts:181-196`):** Cross-tenant IDOR due to omitted `buildTenantFilter(req)`.

---

### API-0095: Assemble Kit / BOM Item (`POST /api/v1/books/items/:id/assemble`)

**1. Overview**
- **Purpose & Business Use Case:** Configured BOM wale Kit/Assembly item ko assemble karta hai — raw component items ka stock deduce karke finished Kit ka stock badhata hai (`InventoryBOMService.assembleKit`).
- **Method & Full Endpoint:** `POST /api/v1/books/items/:id/assemble`
- **Module, Handler & Source:** `Books - item` | `assembleKit` (`src/domains/inventory/controllers/itemController.ts:119-125`) | `src/domains/books/routes/itemRoutes.ts:32 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `assembleKit`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Kit/Assembly `Item._id`. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `quantity` | `number` | No | No | `1` | Defaults to `1` (`L121-122`); fails if any BOM component has insufficient stock | Number of finished kits to assemble. |

- **Complete Valid JSON Example:**
```json
{
  "quantity": 5
}
```
- **Minimum Valid JSON Example:**
```json
{}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1kit...",
    "name": "PC Workstation Bundle",
    "itemClass": "Kit",
    "stock": 15,
    "stockOnHand": 15
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `Item` | No | `InventoryBOMService.assembleKit` | Updated Kit Item document with incremented stock. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Item does not have a Bill of Materials (BOM) configured` | Target item missing or `bom` empty (`InventoryBOMService.ts:22`). |
| `400` | None | `Insufficient stock for component "<name>". Required: X, Available: Y` | Component stock below required `quantity * component.quantity * (1 + wastagePercent/100)` (`InventoryBOMService.ts:39`). |
| `401 / 403 / 404 / 503` | None | `Auth / entitlement / feature error` | Middleware rejection. |

**9. Complete Flow**
1. Extracts `quantity` from `req.body` (defaults to `1`) and calls `InventoryBOMService.assembleKit(req.params.id, quantity || 1)`.
2. Loads Kit via `Item.findById` (throws if missing BOM). Validates stock on all `kit.bom` components considering `wastagePercent`.
3. Decrements `stockOnHand`/`stock`/`stockQuantity` (and `warehouseStock[0]`) on each raw component and saves sequentially WITHOUT a MongoDB transaction.
4. Increments finished Kit `stockOnHand`/`stock`/`stockQuantity`, saves, and returns `200` (note `StockLedger.create` inside service only executes when `meta.referenceDocNumber` is passed, which `itemController.ts:122` omits!).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as assembleKit (L119)
    participant Svc as InventoryBOMService (L11)
    participant DB as MongoDB (products)
    C->>Ctrl: POST /api/v1/books/items/:id/assemble
    Ctrl->>Svc: assembleKit(id, quantity)
    Svc->>DB: Validate kit BOM + all component stocks
    Svc->>DB: Deduct components + Increment kit stock
    Ctrl-->>C: 200 updated kit
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products (`Item`)` | `findById` + `save` | Kit ID + each `component.itemId` (`InventoryBOMService.ts:20,32,60,93`) | Primary `_id` | None (**non-atomic multi-item updates!**) |

**11. Side Effects and Dependencies**
Mutates raw component `Item` stock and finished Kit `Item` stock; does NOT write `StockLedger` rows because `itemController.ts:122` omits `meta.referenceDocNumber`.

**12. Security and Performance**
**High IDOR + Concurrency Risk (`itemController.ts:122`, `InventoryBOMService.ts:51-93`):** No `orgId` check on Kit `findById`, no MongoDB transaction across component deductions, and skips `StockLedger` audit logs.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/items/<KIT_ID>/assemble" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"quantity":2}'
```

**14. Observations**
- **High (`src/domains/inventory/controllers/itemController.ts:122`, `InventoryBOMService.ts:62,95`):** Skips `StockLedger` audit creation (omits `meta`) and performs non-transactional multi-doc stock mutations without `orgId` filter.

---

### API-0096: Get Item by ID (`GET /api/v1/books/items/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single catalog item ki details `products` aur legacy `items` collection fallback ke saath fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/items/:id`
- **Module, Handler & Source:** `Books - item` | `getItemById` (`src/domains/inventory/controllers/itemController.ts:64-76`) | `src/domains/books/routes/itemRoutes.ts:34 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `getItemById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1it...",
    "name": "Steel Bolt M10",
    "salesRate": 30
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `Item` | No | `Item (`products`)` | Item document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Item not found` | No matching Item within tenant filter (`L69`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Calls `buildTenantFilter(req)` and `findItemById(id, tenantFilter)` (`Item.findOne` then native `items`/`products` fallback).
2. Returns `404 Item not found` if absent, else `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getItemById
    participant DB as MongoDB (products)
    C->>Ctrl: GET /api/v1/books/items/:id
    Ctrl->>DB: findItemById(id + tenantFilter)
    Ctrl-->>C: 200 or 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products / items` | `findOne` | `{ _id: id, ...buildTenantFilter(req) }` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`. Deleting an item does not check references in open Invoices, Sales Orders, or BOMs.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/items/<ITEM_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/itemController.ts:42-60`):** Legacy multi-collection fallback queries native `items` and `products`.

---

### API-0097: Update Catalog Item (`PUT /api/v1/books/items/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing catalog item ke fields tenant-scoped filter ke saath update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/items/:id`
- **Module, Handler & Source:** `Books - item` | `updateItem` (`src/domains/inventory/controllers/itemController.ts:80-96`) | `src/domains/books/routes/itemRoutes.ts:35 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `updateItem`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | No | No | `None` | Schema validators enabled | Updated item name. |
| `salesRate` | `number` | No | No | `None` | Number | Updated selling rate. |
| `purchaseRate` | `number` | No | No | `None` | Number | Updated purchase rate. |
| `isActive` | `boolean` | No | No | `None` | Boolean | Active status flag. |

- **Complete Valid JSON Example:**
```json
{
  "name": "Steel Bolt M10 Pro",
  "salesRate": 30,
  "purchaseRate": 18,
  "isActive": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "salesRate": 30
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
    "_id": "66f1it...",
    "name": "Steel Bolt M10",
    "salesRate": 30
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `Item` | No | `Item (`products`)` | Item document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Item not found` | No matching Item within tenant filter (`L89`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Builds `{ _id: req.params.id, ...buildTenantFilter(req) }` filter.
2. Runs `Item.findOneAndUpdate(filter, req.body, { new: true, runValidators: true })`; returns `404` or `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateItem
    participant DB as MongoDB (products)
    C->>Ctrl: PUT /api/v1/books/items/:id
    Ctrl->>DB: Item.findOneAndUpdate(id + tenantFilter)
    Ctrl-->>C: 200 or 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products (`Item`)` | `findOneAndUpdate` | `{ _id: id, ...buildTenantFilter(req) }` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`. Deleting an item does not check references in open Invoices, Sales Orders, or BOMs.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/items/<ITEM_ID>" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"salesRate":30}'
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/itemController.ts:87`):** Direct `req.body` update permits changing stock/BOM directly.

---

### API-0098: Delete Catalog Item (`DELETE /api/v1/books/items/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Catalog item ko tenant-scoped filter ke saath delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/items/:id`
- **Module, Handler & Source:** `Books - item` | `deleteItem` (`src/domains/inventory/controllers/itemController.ts:100-115`) | `src/domains/books/routes/itemRoutes.ts:36 (mount app.ts:657)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-directory') (`app.ts:657`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-directory') (`app.ts:657`) -> `deleteItem`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object (`{}`)` | No | `Item (`products`)` | Empty object confirming deletion. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Item not found` | No matching Item within tenant filter (`L108`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Builds `{ _id: req.params.id, ...buildTenantFilter(req) }` filter.
2. Runs `Item.findOneAndDelete(filter)`; returns `404` or `200 {}`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteItem
    participant DB as MongoDB (products)
    C->>Ctrl: DELETE /api/v1/books/items/:id
    Ctrl->>DB: Item.findOneAndDelete(id + tenantFilter)
    Ctrl-->>C: 200 or 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `products (`Item`)` | `findOneAndDelete` | `{ _id: id, ...buildTenantFilter(req) }` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`. Deleting an item does not check references in open Invoices, Sales Orders, or BOMs.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/items/<ITEM_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/itemController.ts:105`):** Hard delete without checking active references in transactions or BOMs.

---

### API-0099: List Inventory Adjustments (`GET /api/v1/books/inventory-adjustments`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped List of inventory adjustments operation on `BooksInventoryAdjustment` collection.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory-adjustments`
- **Module, Handler & Source:** `Books - inventoryAdjustment` | `getAdjustments` (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:L155-168`) | `src/domains/books/routes/inventoryAdjustmentRoutes.ts:12 (mount app.ts:658)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) -> `getAdjustments`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `BooksInventoryAdjustment[]` | No | `BooksInventoryAdjustment` | List of inventory adjustments |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` for tenant scoping.
2. Executes `InventoryAdjustment.find` on `booksinventoryadjustments`.
3. Returns `200` array paginated by `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAdjustments
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/inventory-adjustments
    Ctrl->>DB: InventoryAdjustment.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksinventoryadjustments` | `find` | `buildTenantFilter(req)` | `{ orgId: 1, referenceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `updateAdjustment`/`deleteAdjustment` do not reverse prior stock or GL postings.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory-adjustments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:155-188`):** Clean tenant-scoped read.

---

### API-0100: Create Inventory Adjustment (`POST /api/v1/books/inventory-adjustments`)

**1. Overview**
- **Purpose & Business Use Case:** Stock quantity ya value discrepancy adjust karta hai, Approval Workflow evaluate karta hai, aur approved hone par `Item.stock` / `warehouseStock`, `StockLedger` aur `PostingEngine` GL update karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inventory-adjustments`
- **Module, Handler & Source:** `Books - inventoryAdjustment` | `createAdjustment` (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:11-150`) | `src/domains/books/routes/inventoryAdjustmentRoutes.ts:13 (mount app.ts:658)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) -> `createAdjustment`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `mode` | `string` | No | No | `"quantity"` | Enum `["quantity", "value"]` | Adjustment mode. |
| `referenceNumber` | `string` | No | Yes | `Auto `ADJ-00001`` | Generated via `countDocuments` if omitted (`L15-19`) | Adjustment reference number. |
| `date` | `string (ISO Date)` | No | No | `Date.now` | Date | Adjustment date. |
| `reason` | `string` | Yes | No | `None` | Schema `required: true` | Reason (e.g. Damaged, Stocktake). |
| `account` | `string` | Yes | No | `None` | Schema `required: true` | Inventory shrinkage/gain expense account. |
| `warehouseId` | `string (ObjectId)` | No | Yes | `None` | ObjectId | Default warehouse ID. |
| `status` | `string` | No | No | `"Adjusted"` | Enum `["Draft", "Adjusted", "Cancelled"]` | Requested status. |
| `items` | `Array<{ item, warehouse, quantityAdjusted, costPrice, valueAdjusted }>` | No | Yes | `[]` | Line items to adjust | Per-item stock/value deltas. |

- **Complete Valid JSON Example:**
```json
{
  "mode": "quantity",
  "reason": "Damaged Goods",
  "account": "Inventory Shrinkage & Loss",
  "warehouseId": "66f1wh...",
  "status": "Adjusted",
  "items": [
    {
      "item": "66f1it...",
      "quantityAdjusted": -5,
      "costPrice": 100
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "reason": "Cycle Count Write-off",
  "account": "Inventory Shrinkage & Loss"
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
    "_id": "66f1adj...",
    "referenceNumber": "ADJ-00001",
    "status": "Adjusted",
    "approvalStatus": "Approved",
    "items": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `BooksInventoryAdjustment` | No | `InventoryAdjustment.create` | Created and populated adjustment document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Resolves `{ orgId, user, userId, userRole, roleId }` via `ApprovalWorkflowService.resolveUserContext(req)`.
2. Auto-generates `ADJ-XXXXX` using `InventoryAdjustment.countDocuments` if `referenceNumber` missing; sums `totalValue` across `items`.
3. Calls `ApprovalWorkflowService.evaluateApprovalNeed(orgId, "inventory_adjustments", totalValue, user, userRole)`.
4. If approval needed: saves `status: "Draft", approvalStatus: "Pending"` and calls `submitForApproval`; otherwise if `status === "Adjusted"`, loops `items` updating `Item.stock`/`stockQuantity`/`warehouseStock`, writes `StockLedger.create`, and fires `PostingEngine.handleEvent("INVENTORY_ADJUSTMENT", ...)`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createAdjustment (L11)
    participant AppSvc as ApprovalWorkflowService
    participant DB as MongoDB
    participant GL as PostingEngine
    C->>Ctrl: POST /api/v1/books/inventory-adjustments
    Ctrl->>AppSvc: evaluateApprovalNeed('inventory_adjustments', totalValue)
    Ctrl->>DB: InventoryAdjustment.create
    alt Requires approval
        Ctrl->>AppSvc: submitForApproval
    else Adjusted directly
        Ctrl->>DB: Update Item stock & warehouseStock + StockLedger.create
        Ctrl->>GL: PostingEngine('INVENTORY_ADJUSTMENT')
    end
    Ctrl-->>C: 201 adjustment
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksinventoryadjustments` | `countDocuments` -> `create` | `{ $or: [{ orgId }, { companyId: orgId }] }` | `{ orgId: 1, referenceNumber: 1 }` | None |
| 2 | `products (`Item`), stockledgers (`StockLedger`)` | `findById` -> `save`, `create` | When `status === "Adjusted"` (`L76-140`) | Primary `_id` / `{ orgId: 1, itemId: 1 }` | None (non-atomic) |

**11. Side Effects and Dependencies**
May create `ApprovalRequest`, mutate `Item.stock` & `warehouseStock`, insert `StockLedger` rows, and post GL via `PostingEngine.handleEvent("INVENTORY_ADJUSTMENT")`.

**12. Security and Performance**
Sequential per-line loops without MongoDB session/transaction; concurrent `countDocuments` referenceNumber generation can collide.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inventory-adjustments" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"reason":"Damaged Goods","account":"Inventory Shrinkage & Loss","items":[{"item":"<ITEM_ID>","quantityAdjusted":-2,"costPrice":50}]}'
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:78-144`):** Multi-collection mutations (`InventoryAdjustment`, `Item`, `StockLedger`, `LedgerService`) execute without a MongoDB transaction.

---

### API-0101: Get Inventory Adjustment by ID (`GET /api/v1/books/inventory-adjustments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped Adjustment details operation on `BooksInventoryAdjustment` collection.
- **Method & Full Endpoint:** `GET /api/v1/books/inventory-adjustments/:id`
- **Module, Handler & Source:** `Books - inventoryAdjustment` | `getAdjustmentById` (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:L170-188`) | `src/domains/books/routes/inventoryAdjustmentRoutes.ts:16 (mount app.ts:658)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) -> `getAdjustmentById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1adj...",
    "referenceNumber": "ADJ-00001",
    "status": "Adjusted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `BooksInventoryAdjustment | {}` | No | `BooksInventoryAdjustment` | Adjustment details |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Adjustment not found` | No adjustment matching `{ _id: id, ...tenantFilter }`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` for tenant scoping.
2. Executes `InventoryAdjustment.findOne` on `booksinventoryadjustments`.
3. Returns `404` if missing, otherwise `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAdjustmentById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/inventory-adjustments/:id
    Ctrl->>DB: InventoryAdjustment.findOne
    Ctrl-->>C: 200 or 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksinventoryadjustments` | `findOne` | `{ _id: id, ...buildTenantFilter(req) }` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `updateAdjustment`/`deleteAdjustment` do not reverse prior stock or GL postings.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inventory-adjustments/<ADJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:155-188`):** Clean tenant-scoped read.

---

### API-0102: Update Inventory Adjustment (`PUT /api/v1/books/inventory-adjustments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped Updated adjustment operation on `BooksInventoryAdjustment` collection.
- **Method & Full Endpoint:** `PUT /api/v1/books/inventory-adjustments/:id`
- **Module, Handler & Source:** `Books - inventoryAdjustment` | `updateAdjustment` (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:L190-205`) | `src/domains/books/routes/inventoryAdjustmentRoutes.ts:17 (mount app.ts:658)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) -> `updateAdjustment`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `reason` | `string` | No | No | `None` | String | Updated reason. |
| `status` | `string` | No | No | `None` | Enum `["Draft", "Adjusted", "Cancelled"]` | Updated status. |

- **Complete Valid JSON Example:**
```json
{
  "reason": "Audit Recount",
  "description": "Adjusted after physical recount"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "description": "Updated notes"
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
    "_id": "66f1adj...",
    "referenceNumber": "ADJ-00001",
    "status": "Adjusted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `BooksInventoryAdjustment | {}` | No | `BooksInventoryAdjustment` | Updated adjustment |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Adjustment not found` | No adjustment matching `{ _id: id, ...tenantFilter }`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` for tenant scoping.
2. Executes `InventoryAdjustment.findOneAndUpdate` on `booksinventoryadjustments`.
3. Returns `404` if missing, otherwise `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateAdjustment
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/inventory-adjustments/:id
    Ctrl->>DB: InventoryAdjustment.findOneAndUpdate
    Ctrl-->>C: 200 or 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksinventoryadjustments` | `findOneAndUpdate` | `{ _id: id, ...buildTenantFilter(req) }` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None (updating/deleting an already Adjusted record does NOT reverse `Item.stock`, `StockLedger`, or GL entries).

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `updateAdjustment`/`deleteAdjustment` do not reverse prior stock or GL postings.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/inventory-adjustments/<ADJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"description":"Updated"}'
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:L190-205`):** updateAdjustment mutates/deletes the document without reversing posted stock or GL entries.

---

### API-0103: Delete Inventory Adjustment (`DELETE /api/v1/books/inventory-adjustments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped Empty `{}` after deletion operation on `BooksInventoryAdjustment` collection.
- **Method & Full Endpoint:** `DELETE /api/v1/books/inventory-adjustments/:id`
- **Module, Handler & Source:** `Books - inventoryAdjustment` | `deleteAdjustment` (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:L207-220`) | `src/domains/books/routes/inventoryAdjustmentRoutes.ts:18 (mount app.ts:658)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-items-inventory-adjustments') (`app.ts:658`) -> `deleteAdjustment`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `BooksInventoryAdjustment | {}` | No | `BooksInventoryAdjustment` | Empty `{}` after deletion |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Adjustment not found` | No adjustment matching `{ _id: id, ...tenantFilter }`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` for tenant scoping.
2. Executes `InventoryAdjustment.findOneAndDelete` on `booksinventoryadjustments`.
3. Returns `404` if missing, otherwise `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteAdjustment
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/inventory-adjustments/:id
    Ctrl->>DB: InventoryAdjustment.findOneAndDelete
    Ctrl-->>C: 200 or 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `booksinventoryadjustments` | `findOneAndDelete` | `{ _id: id, ...buildTenantFilter(req) }` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None (updating/deleting an already Adjusted record does NOT reverse `Item.stock`, `StockLedger`, or GL entries).

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `updateAdjustment`/`deleteAdjustment` do not reverse prior stock or GL postings.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/inventory-adjustments/<ADJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/inventoryAdjustmentController.ts:L207-220`):** deleteAdjustment mutates/deletes the document without reversing posted stock or GL entries.

---

### API-0104: List Customers (`GET /api/v1/books/sales/customers`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant ke sabhi active/inactive `Customer` (`customers` collection) records list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers`
- **Module, Handler & Source:** `Books - customer` | `getCustomers` (`src/domains/billing/controllers/customerController.ts:L39-49`) | `src/domains/books/routes/customerRoutes.ts:22 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomers`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Tenant ke sabhi active/inactive `Customer` (`customers` collection) records list karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomers
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0105: Create Customer (`POST /api/v1/books/sales/customers`)

**1. Overview**
- **Purpose & Business Use Case:** Naya Customer record create karta hai aur `openingBalance > 0` hone par `PostingEngine.handleEvent("CUSTOMER_OPENING_BALANCE")` ke through AR/Opening Equity GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/customers`
- **Module, Handler & Source:** `Books - customer` | `createCustomer` (`src/domains/billing/controllers/customerController.ts:L14-35`) | `src/domains/books/routes/customerRoutes.ts:23 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `createCustomer`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | Yes (auto-defaults from `displayName`/`companyName`/"Unnamed Customer") | No | `Fallback chain (`L18`)` | Schema `required: true` | Customer primary name. |
| `displayName` | `string` | No | Yes | `None` | String | Display name shown on vouchers. |
| `companyName` | `string` | No | Yes | `None` | String | Registered company name. |
| `customerType` | `string` | No | No | `None` | Enum `["business", "individual"]` | Entity type. |
| `email / phone` | `string` | No | Yes | `None` | String | Primary contact email & phone. |
| `currency` | `string` | No | No | `None` | ISO currency code | Default transaction currency. |
| `openingBalance` | `number` | No | No | `0` | > 0 triggers `CUSTOMER_OPENING_BALANCE` GL on create | Initial receivable balance. |
| `creditLimit` | `number` | No | No | `0` | Number | SalesOrder credit check threshold. |
| `billingAddress / shippingAddress` | `AddressSchema` | No | Yes | `None` | Nested address object | Customer addresses. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Apex Retail Pvt Ltd",
  "customerType": "business",
  "email": "<USER_EMAIL>",
  "phone": "+91-9876543210",
  "currency": "INR",
  "openingBalance": 15000,
  "creditLimit": 200000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Apex Retail"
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
    "_id": "66f1cust...",
    "name": "Apex Retail",
    "orgId": "<ORG_ID>",
    "status": "ACTIVE"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Naya Customer record create karta hai aur `openingBalance > 0` hone par `PostingEngine.handleEvent("CUSTOMER_OPENING_BALANCE")` ke through AR/Opening Equity GL post karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Inserts `Customer` with `orgId`/`companyId`; if `openingBalance > 0`, posts `CUSTOMER_OPENING_BALANCE` GL transaction via `PostingEngine`.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createCustomer
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/customers
    Ctrl->>DB: Customer.create + PostingEngine
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `create` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
If `openingBalance > 0`, posts `Accounts Receivable` Dr / `Opening Balance Equity` Cr entry via `PostingEngine.handleEvent("CUSTOMER_OPENING_BALANCE")`.

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/customers" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"displayName":"Apex Retail"}'
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0106: Get Customer Transactions (`GET /api/v1/books/sales/customers/:id/transactions`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke saare Invoices, Quotes, Sales Orders, Payments Received, Credit Notes aur Recurring Invoices parallel mein fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/transactions`
- **Module, Handler & Source:** `Books - customer` | `getCustomerTransactions` (`src/domains/billing/controllers/customerController.ts:L114-153`) | `src/domains/books/routes/customerRoutes.ts:26 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerTransactions`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "invoices": [],
    "quotes": [],
    "salesOrders": [],
    "paymentsReceived": [],
    "creditNotes": [],
    "subscriptions": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Customer ke saare Invoices, Quotes, Sales Orders, Payments Received, Credit Notes aur Recurring Invoices parallel mein fetch karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L114-153`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerTransactions
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/transactions
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L114-153`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/transactions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L114-153`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0107: Get Customer Statement (`GET /api/v1/books/sales/customers/:id/statement`)

**1. Overview**
- **Purpose & Business Use Case:** Date range (`startDate`..`endDate`) ke hisaab se openingBalance, chronological debit/credit statement lines aur running closingBalance compute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/statement`
- **Module, Handler & Source:** `Books - customer` | `getCustomerStatement` (`src/domains/billing/controllers/customerController.ts:L155-266`) | `src/domains/books/routes/customerRoutes.ts:27 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerStatement`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string (ISO Date)` | No | `new Date(0)` | Parsed via `new Date(startDate)` | `2026-01-01` | Statement period start. |
| `endDate` | `string (ISO Date)` | No | `new Date()` | Parsed via `new Date(endDate)` | `2026-12-31` | Statement period end. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "customer": {
      "id": "66f1cust...",
      "name": "Apex Retail",
      "currency": "USD"
    },
    "period": {
      "startDate": "2026-01-01",
      "endDate": "2026-12-31"
    },
    "openingBalance": 0,
    "totalDebit": 5000,
    "totalCredit": 2000,
    "closingBalance": 3000,
    "transactions": [
      {
        "date": "2026-05-01",
        "type": "Invoice",
        "reference": "INV-00001",
        "debit": 5000,
        "credit": 0,
        "balance": 5000
      }
    ]
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Date range (`startDate`..`endDate`) ke hisaab se openingBalance, chronological debit/credit statement lines aur running closingBalance compute karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L155-266`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerStatement
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/statement
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L155-266`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/statement" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L155-266`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0108: Get Customer Activity (activity) (`GET /api/v1/books/sales/customers/:id/activity`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki profile creation aur recent transactions se activity feed synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/activity`
- **Module, Handler & Source:** `Books - customer` | `getCustomerActivity` (`src/domains/billing/controllers/customerController.ts:L268-408`) | `src/domains/books/routes/customerRoutes.ts:28 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki profile creation aur recent transactions se activity feed synthesize karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L268-408`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerActivity
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/activity
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L268-408`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/activity" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L268-408`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0109: Get Customer Activity (timeline) (`GET /api/v1/books/sales/customers/:id/timeline`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki profile creation aur recent transactions se activity feed synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/timeline`
- **Module, Handler & Source:** `Books - customer` | `getCustomerActivity` (`src/domains/billing/controllers/customerController.ts:L268-408`) | `src/domains/books/routes/customerRoutes.ts:29 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki profile creation aur recent transactions se activity feed synthesize karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L268-408`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerActivity
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/timeline
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L268-408`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/timeline" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L268-408`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0110: Get Customer Activity (history) (`GET /api/v1/books/sales/customers/:id/history`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki profile creation aur recent transactions se activity feed synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/history`
- **Module, Handler & Source:** `Books - customer` | `getCustomerActivity` (`src/domains/billing/controllers/customerController.ts:L268-408`) | `src/domains/books/routes/customerRoutes.ts:30 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki profile creation aur recent transactions se activity feed synthesize karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L268-408`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerActivity
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/history
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L268-408`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/history" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L268-408`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0111: Get Customer Subscriptions (`GET /api/v1/books/sales/customers/:id/subscriptions`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke `RecurringInvoice` subscription profiles list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/subscriptions`
- **Module, Handler & Source:** `Books - customer` | `getCustomerSubscriptions` (`src/domains/billing/controllers/customerController.ts:L410-427`) | `src/domains/books/routes/customerRoutes.ts:31 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerSubscriptions`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke `RecurringInvoice` subscription profiles list karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L410-427`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerSubscriptions
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/subscriptions
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L410-427`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/subscriptions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L410-427`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0112: Get Customer Invoices (`GET /api/v1/books/sales/customers/:id/invoices`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki sabhi `Invoice` records newest first return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/invoices`
- **Module, Handler & Source:** `Books - customer` | `getCustomerInvoices` (`src/domains/billing/controllers/customerController.ts:L429-445`) | `src/domains/books/routes/customerRoutes.ts:32 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerInvoices`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki sabhi `Invoice` records newest first return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L429-445`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerInvoices
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/invoices
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L429-445`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/invoices" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L429-445`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0113: Get Customer Quotes (`GET /api/v1/books/sales/customers/:id/quotes`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `Quote` estimates return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/quotes`
- **Module, Handler & Source:** `Books - customer` | `getCustomerQuotes` (`src/domains/billing/controllers/customerController.ts:L447-463`) | `src/domains/books/routes/customerRoutes.ts:33 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerQuotes`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `Quote` estimates return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L447-463`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerQuotes
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/quotes
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L447-463`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/quotes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L447-463`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0114: Get Customer Sales Orders (sales-orders) (`GET /api/v1/books/sales/customers/:id/sales-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `SalesOrder` documents return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/sales-orders`
- **Module, Handler & Source:** `Books - customer` | `getCustomerSalesOrders` (`src/domains/billing/controllers/customerController.ts:L465-481`) | `src/domains/books/routes/customerRoutes.ts:34 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerSalesOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `SalesOrder` documents return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L465-481`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerSalesOrders
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/sales-orders
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L465-481`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/sales-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L465-481`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0115: Get Customer Sales Orders (orders) (`GET /api/v1/books/sales/customers/:id/orders`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `SalesOrder` documents return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/orders`
- **Module, Handler & Source:** `Books - customer` | `getCustomerSalesOrders` (`src/domains/billing/controllers/customerController.ts:L465-481`) | `src/domains/books/routes/customerRoutes.ts:35 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerSalesOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `SalesOrder` documents return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L465-481`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerSalesOrders
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/orders
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L465-481`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L465-481`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0116: Get Customer Payments Received (`GET /api/v1/books/sales/customers/:id/payments`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `PaymentReceived` vouchers return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/payments`
- **Module, Handler & Source:** `Books - customer` | `getCustomerPayments` (`src/domains/billing/controllers/customerController.ts:L483-499`) | `src/domains/books/routes/customerRoutes.ts:36 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerPayments`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `PaymentReceived` vouchers return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L483-499`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerPayments
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/payments
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L483-499`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/payments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L483-499`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0117: Get Customer Credit Notes (`GET /api/v1/books/sales/customers/:id/credit-notes`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `CreditNote` documents return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/credit-notes`
- **Module, Handler & Source:** `Books - customer` | `getCustomerCreditNotes` (`src/domains/billing/controllers/customerController.ts:L501-517`) | `src/domains/books/routes/customerRoutes.ts:37 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerCreditNotes`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `CreditNote` documents return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L501-517`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerCreditNotes
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/credit-notes
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L501-517`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/credit-notes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L501-517`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0118: Get Customer Portal Link (`GET /api/v1/books/sales/customers/:id/portal-link`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke liye direct portal login link `?token=cust_<customerId>` generate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id/portal-link`
- **Module, Handler & Source:** `Books - customer` | `getCustomerPortalLink` (`src/domains/billing/controllers/customerController.ts:L519-527`) | `src/domains/books/routes/customerRoutes.ts:38 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerPortalLink`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
  "link": "http://localhost:5173/portal/auth?token=cust_66f1cust...",
  "url": "http://localhost:5173/portal/auth?token=cust_66f1cust..."
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `link / url` | `object` | Yes (`apiContract` wrapper) | `Customer / Sub-collections` | Customer ke liye direct portal login link `?token=cust_<customerId>` generate karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L519-527`).
3. Builds deterministic portal URL `http://${host}/portal/auth?token=cust_${customer._id}` using plain HTTP and returns `link` + `url`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerPortalLink
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id/portal-link
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Critical Authentication Bypass & IDOR (`customerController.ts:521-525`):** Predictable unencrypted token `cust_<customer._id>` grants customer portal access without signature or expiry, AND lookup lacks `tenantFilter`!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>/portal-link" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/billing/controllers/customerController.ts:524`):** Forges predictable `cust_<id>` portal token over `http://` without `tenantFilter`.

---

### API-0119: Get Customer by ID (`GET /api/v1/books/sales/customers/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single Customer profile ko `customers` aur legacy `clientaccounts` collection fallback se tenant filter ke saath fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/customers/:id`
- **Module, Handler & Source:** `Books - customer` | `getCustomerById` (`src/domains/billing/controllers/customerController.ts:L64-76`) | `src/domains/books/routes/customerRoutes.ts:40 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1cust...",
    "name": "Apex Retail",
    "status": "ACTIVE"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Single Customer profile ko `customers` aur legacy `clientaccounts` collection fallback se tenant filter ke saath fetch karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/customers/:id
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0120: Update Customer (`PUT /api/v1/books/sales/customers/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Customer fields update karta hai (`name` missing aur `displayName` present hone par auto-sync karta hai).
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/customers/:id`
- **Module, Handler & Source:** `Books - customer` | `updateCustomer` (`src/domains/billing/controllers/customerController.ts:L78-94`) | `src/domains/books/routes/customerRoutes.ts:41 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `updateCustomer`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | No | No | `Fallback chain (`L18`)` | Schema `required: true` | Customer primary name. |
| `displayName` | `string` | No | Yes | `None` | String | Display name shown on vouchers. |
| `companyName` | `string` | No | Yes | `None` | String | Registered company name. |
| `customerType` | `string` | No | No | `None` | Enum `["business", "individual"]` | Entity type. |
| `email / phone` | `string` | No | Yes | `None` | String | Primary contact email & phone. |
| `currency` | `string` | No | No | `None` | ISO currency code | Default transaction currency. |
| `openingBalance` | `number` | No | No | `0` | > 0 triggers `CUSTOMER_OPENING_BALANCE` GL on create | Initial receivable balance. |
| `creditLimit` | `number` | No | No | `0` | Number | SalesOrder credit check threshold. |
| `billingAddress / shippingAddress` | `AddressSchema` | No | Yes | `None` | Nested address object | Customer addresses. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Apex Retail Pvt Ltd",
  "customerType": "business",
  "email": "<USER_EMAIL>",
  "phone": "+91-9876543210",
  "currency": "INR",
  "openingBalance": 15000,
  "creditLimit": 200000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Apex Retail"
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
    "_id": "66f1cust...",
    "name": "Apex Retail",
    "status": "ACTIVE"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Customer fields update karta hai (`name` missing aur `displayName` present hone par auto-sync karta hai). |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateCustomer
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/sales/customers/:id
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `findOneAndUpdate` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"displayName":"Apex Retail"}'
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0121: Delete Customer (`DELETE /api/v1/books/sales/customers/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped Customer document delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/customers/:id`
- **Module, Handler & Source:** `Books - customer` | `deleteCustomer` (`src/domains/billing/controllers/customerController.ts:L96-112`) | `src/domains/books/routes/customerRoutes.ts:42 (mount app.ts:659)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `deleteCustomer`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `Customer / Sub-collections` | Tenant-scoped Customer document delete karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteCustomer
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/sales/customers/:id
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `findOneAndDelete` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/customers/<CUSTOMER_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0122: List Customers (`GET /api/v1/books/customers`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant ke sabhi active/inactive `Customer` (`customers` collection) records list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers`
- **Module, Handler & Source:** `Books - customer` | `getCustomers` (`src/domains/billing/controllers/customerController.ts:L39-49`) | `src/domains/books/routes/customerRoutes.ts:22 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomers`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Tenant ke sabhi active/inactive `Customer` (`customers` collection) records list karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomers
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0123: Create Customer (`POST /api/v1/books/customers`)

**1. Overview**
- **Purpose & Business Use Case:** Naya Customer record create karta hai aur `openingBalance > 0` hone par `PostingEngine.handleEvent("CUSTOMER_OPENING_BALANCE")` ke through AR/Opening Equity GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/customers`
- **Module, Handler & Source:** `Books - customer` | `createCustomer` (`src/domains/billing/controllers/customerController.ts:L14-35`) | `src/domains/books/routes/customerRoutes.ts:23 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `createCustomer`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | Yes (auto-defaults from `displayName`/`companyName`/"Unnamed Customer") | No | `Fallback chain (`L18`)` | Schema `required: true` | Customer primary name. |
| `displayName` | `string` | No | Yes | `None` | String | Display name shown on vouchers. |
| `companyName` | `string` | No | Yes | `None` | String | Registered company name. |
| `customerType` | `string` | No | No | `None` | Enum `["business", "individual"]` | Entity type. |
| `email / phone` | `string` | No | Yes | `None` | String | Primary contact email & phone. |
| `currency` | `string` | No | No | `None` | ISO currency code | Default transaction currency. |
| `openingBalance` | `number` | No | No | `0` | > 0 triggers `CUSTOMER_OPENING_BALANCE` GL on create | Initial receivable balance. |
| `creditLimit` | `number` | No | No | `0` | Number | SalesOrder credit check threshold. |
| `billingAddress / shippingAddress` | `AddressSchema` | No | Yes | `None` | Nested address object | Customer addresses. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Apex Retail Pvt Ltd",
  "customerType": "business",
  "email": "<USER_EMAIL>",
  "phone": "+91-9876543210",
  "currency": "INR",
  "openingBalance": 15000,
  "creditLimit": 200000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Apex Retail"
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
    "_id": "66f1cust...",
    "name": "Apex Retail",
    "orgId": "<ORG_ID>",
    "status": "ACTIVE"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Naya Customer record create karta hai aur `openingBalance > 0` hone par `PostingEngine.handleEvent("CUSTOMER_OPENING_BALANCE")` ke through AR/Opening Equity GL post karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Inserts `Customer` with `orgId`/`companyId`; if `openingBalance > 0`, posts `CUSTOMER_OPENING_BALANCE` GL transaction via `PostingEngine`.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createCustomer
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/customers
    Ctrl->>DB: Customer.create + PostingEngine
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `create` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
If `openingBalance > 0`, posts `Accounts Receivable` Dr / `Opening Balance Equity` Cr entry via `PostingEngine.handleEvent("CUSTOMER_OPENING_BALANCE")`.

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/customers" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"displayName":"Apex Retail"}'
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0124: Get Customer Transactions (`GET /api/v1/books/customers/:id/transactions`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke saare Invoices, Quotes, Sales Orders, Payments Received, Credit Notes aur Recurring Invoices parallel mein fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/transactions`
- **Module, Handler & Source:** `Books - customer` | `getCustomerTransactions` (`src/domains/billing/controllers/customerController.ts:L114-153`) | `src/domains/books/routes/customerRoutes.ts:26 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerTransactions`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "invoices": [],
    "quotes": [],
    "salesOrders": [],
    "paymentsReceived": [],
    "creditNotes": [],
    "subscriptions": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Customer ke saare Invoices, Quotes, Sales Orders, Payments Received, Credit Notes aur Recurring Invoices parallel mein fetch karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L114-153`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerTransactions
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/transactions
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L114-153`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/transactions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L114-153`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0125: Get Customer Statement (`GET /api/v1/books/customers/:id/statement`)

**1. Overview**
- **Purpose & Business Use Case:** Date range (`startDate`..`endDate`) ke hisaab se openingBalance, chronological debit/credit statement lines aur running closingBalance compute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/statement`
- **Module, Handler & Source:** `Books - customer` | `getCustomerStatement` (`src/domains/billing/controllers/customerController.ts:L155-266`) | `src/domains/books/routes/customerRoutes.ts:27 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerStatement`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string (ISO Date)` | No | `new Date(0)` | Parsed via `new Date(startDate)` | `2026-01-01` | Statement period start. |
| `endDate` | `string (ISO Date)` | No | `new Date()` | Parsed via `new Date(endDate)` | `2026-12-31` | Statement period end. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "customer": {
      "id": "66f1cust...",
      "name": "Apex Retail",
      "currency": "USD"
    },
    "period": {
      "startDate": "2026-01-01",
      "endDate": "2026-12-31"
    },
    "openingBalance": 0,
    "totalDebit": 5000,
    "totalCredit": 2000,
    "closingBalance": 3000,
    "transactions": [
      {
        "date": "2026-05-01",
        "type": "Invoice",
        "reference": "INV-00001",
        "debit": 5000,
        "credit": 0,
        "balance": 5000
      }
    ]
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Date range (`startDate`..`endDate`) ke hisaab se openingBalance, chronological debit/credit statement lines aur running closingBalance compute karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L155-266`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerStatement
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/statement
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L155-266`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/statement" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L155-266`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0126: Get Customer Activity (activity) (`GET /api/v1/books/customers/:id/activity`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki profile creation aur recent transactions se activity feed synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/activity`
- **Module, Handler & Source:** `Books - customer` | `getCustomerActivity` (`src/domains/billing/controllers/customerController.ts:L268-408`) | `src/domains/books/routes/customerRoutes.ts:28 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki profile creation aur recent transactions se activity feed synthesize karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L268-408`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerActivity
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/activity
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L268-408`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/activity" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L268-408`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0127: Get Customer Activity (timeline) (`GET /api/v1/books/customers/:id/timeline`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki profile creation aur recent transactions se activity feed synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/timeline`
- **Module, Handler & Source:** `Books - customer` | `getCustomerActivity` (`src/domains/billing/controllers/customerController.ts:L268-408`) | `src/domains/books/routes/customerRoutes.ts:29 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki profile creation aur recent transactions se activity feed synthesize karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L268-408`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerActivity
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/timeline
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L268-408`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/timeline" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L268-408`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0128: Get Customer Activity (history) (`GET /api/v1/books/customers/:id/history`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki profile creation aur recent transactions se activity feed synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/history`
- **Module, Handler & Source:** `Books - customer` | `getCustomerActivity` (`src/domains/billing/controllers/customerController.ts:L268-408`) | `src/domains/books/routes/customerRoutes.ts:30 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki profile creation aur recent transactions se activity feed synthesize karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L268-408`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerActivity
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/history
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers, invoices, quotes, salesorders, paymentsreceived, creditnotes, recurringinvoices` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L268-408`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/history" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L268-408`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0129: Get Customer Subscriptions (`GET /api/v1/books/customers/:id/subscriptions`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke `RecurringInvoice` subscription profiles list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/subscriptions`
- **Module, Handler & Source:** `Books - customer` | `getCustomerSubscriptions` (`src/domains/billing/controllers/customerController.ts:L410-427`) | `src/domains/books/routes/customerRoutes.ts:31 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerSubscriptions`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke `RecurringInvoice` subscription profiles list karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L410-427`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerSubscriptions
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/subscriptions
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L410-427`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/subscriptions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L410-427`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0130: Get Customer Invoices (`GET /api/v1/books/customers/:id/invoices`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ki sabhi `Invoice` records newest first return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/invoices`
- **Module, Handler & Source:** `Books - customer` | `getCustomerInvoices` (`src/domains/billing/controllers/customerController.ts:L429-445`) | `src/domains/books/routes/customerRoutes.ts:32 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerInvoices`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ki sabhi `Invoice` records newest first return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L429-445`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerInvoices
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/invoices
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L429-445`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/invoices" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L429-445`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0131: Get Customer Quotes (`GET /api/v1/books/customers/:id/quotes`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `Quote` estimates return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/quotes`
- **Module, Handler & Source:** `Books - customer` | `getCustomerQuotes` (`src/domains/billing/controllers/customerController.ts:L447-463`) | `src/domains/books/routes/customerRoutes.ts:33 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerQuotes`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `Quote` estimates return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L447-463`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerQuotes
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/quotes
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L447-463`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/quotes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L447-463`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0132: Get Customer Sales Orders (sales-orders) (`GET /api/v1/books/customers/:id/sales-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `SalesOrder` documents return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/sales-orders`
- **Module, Handler & Source:** `Books - customer` | `getCustomerSalesOrders` (`src/domains/billing/controllers/customerController.ts:L465-481`) | `src/domains/books/routes/customerRoutes.ts:34 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerSalesOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `SalesOrder` documents return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L465-481`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerSalesOrders
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/sales-orders
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L465-481`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/sales-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L465-481`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0133: Get Customer Sales Orders (orders) (`GET /api/v1/books/customers/:id/orders`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `SalesOrder` documents return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/orders`
- **Module, Handler & Source:** `Books - customer` | `getCustomerSalesOrders` (`src/domains/billing/controllers/customerController.ts:L465-481`) | `src/domains/books/routes/customerRoutes.ts:35 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerSalesOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `SalesOrder` documents return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L465-481`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerSalesOrders
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/orders
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L465-481`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L465-481`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0134: Get Customer Payments Received (`GET /api/v1/books/customers/:id/payments`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `PaymentReceived` vouchers return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/payments`
- **Module, Handler & Source:** `Books - customer` | `getCustomerPayments` (`src/domains/billing/controllers/customerController.ts:L483-499`) | `src/domains/books/routes/customerRoutes.ts:36 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerPayments`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `PaymentReceived` vouchers return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L483-499`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerPayments
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/payments
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L483-499`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/payments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L483-499`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0135: Get Customer Credit Notes (`GET /api/v1/books/customers/:id/credit-notes`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke sabhi `CreditNote` documents return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/credit-notes`
- **Module, Handler & Source:** `Books - customer` | `getCustomerCreditNotes` (`src/domains/billing/controllers/customerController.ts:L501-517`) | `src/domains/books/routes/customerRoutes.ts:37 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerCreditNotes`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `array` | No | `Customer / Sub-collections` | Customer ke sabhi `CreditNote` documents return karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L501-517`).
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerCreditNotes
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/credit-notes
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`customerController.ts:L501-517`):** Sub-queries filter solely by `customerId` without checking `orgId`/`companyId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/credit-notes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/customerController.ts:L501-517`):** Missing `buildTenantFilter(req)` allows reading another org's customer data via ID.

---

### API-0136: Get Customer Portal Link (`GET /api/v1/books/customers/:id/portal-link`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ke liye direct portal login link `?token=cust_<customerId>` generate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id/portal-link`
- **Module, Handler & Source:** `Books - customer` | `getCustomerPortalLink` (`src/domains/billing/controllers/customerController.ts:L519-527`) | `src/domains/books/routes/customerRoutes.ts:38 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerPortalLink`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
  "link": "http://localhost:5173/portal/auth?token=cust_66f1cust...",
  "url": "http://localhost:5173/portal/auth?token=cust_66f1cust..."
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `link / url` | `object` | Yes (`apiContract` wrapper) | `Customer / Sub-collections` | Customer ke liye direct portal login link `?token=cust_<customerId>` generate karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Queries customer sub-documents matching `customerId = req.params.id` (`$or` on `customer`, `customer._id`, `customerId`) WITHOUT applying `buildTenantFilter(req)` (`customerController.ts:L519-527`).
3. Builds deterministic portal URL `http://${host}/portal/auth?token=cust_${customer._id}` using plain HTTP and returns `link` + `url`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerPortalLink
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id/portal-link
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `customerFilter` without `orgId` tenant check! | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Critical Authentication Bypass & IDOR (`customerController.ts:521-525`):** Predictable unencrypted token `cust_<customer._id>` grants customer portal access without signature or expiry, AND lookup lacks `tenantFilter`!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>/portal-link" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/billing/controllers/customerController.ts:524`):** Forges predictable `cust_<id>` portal token over `http://` without `tenantFilter`.

---

### API-0137: Get Customer by ID (`GET /api/v1/books/customers/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Single Customer profile ko `customers` aur legacy `clientaccounts` collection fallback se tenant filter ke saath fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/customers/:id`
- **Module, Handler & Source:** `Books - customer` | `getCustomerById` (`src/domains/billing/controllers/customerController.ts:L64-76`) | `src/domains/books/routes/customerRoutes.ts:40 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `getCustomerById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1cust...",
    "name": "Apex Retail",
    "status": "ACTIVE"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Single Customer profile ko `customers` aur legacy `clientaccounts` collection fallback se tenant filter ke saath fetch karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCustomerById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/customers/:id
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `find / findOne` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0138: Update Customer (`PUT /api/v1/books/customers/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Customer fields update karta hai (`name` missing aur `displayName` present hone par auto-sync karta hai).
- **Method & Full Endpoint:** `PUT /api/v1/books/customers/:id`
- **Module, Handler & Source:** `Books - customer` | `updateCustomer` (`src/domains/billing/controllers/customerController.ts:L78-94`) | `src/domains/books/routes/customerRoutes.ts:41 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `updateCustomer`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | No | No | `Fallback chain (`L18`)` | Schema `required: true` | Customer primary name. |
| `displayName` | `string` | No | Yes | `None` | String | Display name shown on vouchers. |
| `companyName` | `string` | No | Yes | `None` | String | Registered company name. |
| `customerType` | `string` | No | No | `None` | Enum `["business", "individual"]` | Entity type. |
| `email / phone` | `string` | No | Yes | `None` | String | Primary contact email & phone. |
| `currency` | `string` | No | No | `None` | ISO currency code | Default transaction currency. |
| `openingBalance` | `number` | No | No | `0` | > 0 triggers `CUSTOMER_OPENING_BALANCE` GL on create | Initial receivable balance. |
| `creditLimit` | `number` | No | No | `0` | Number | SalesOrder credit check threshold. |
| `billingAddress / shippingAddress` | `AddressSchema` | No | Yes | `None` | Nested address object | Customer addresses. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Apex Retail Pvt Ltd",
  "customerType": "business",
  "email": "<USER_EMAIL>",
  "phone": "+91-9876543210",
  "currency": "INR",
  "openingBalance": 15000,
  "creditLimit": 200000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Apex Retail"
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
    "_id": "66f1cust...",
    "name": "Apex Retail",
    "status": "ACTIVE"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Customer / Sub-collections` | Customer fields update karta hai (`name` missing aur `displayName` present hone par auto-sync karta hai). |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateCustomer
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/customers/:id
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `findOneAndUpdate` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"displayName":"Apex Retail"}'
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0139: Delete Customer (`DELETE /api/v1/books/customers/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped Customer document delete karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/customers/:id`
- **Module, Handler & Source:** `Books - customer` | `deleteCustomer` (`src/domains/billing/controllers/customerController.ts:L96-112`) | `src/domains/books/routes/customerRoutes.ts:42 (mount app.ts:659)`
- **Status & Version:** Active (Alias of `/api/v1/books/sales/customers*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-customers') (`app.ts:659`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-customers') (`app.ts:659`) -> `deleteCustomer`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `Customer / Sub-collections` | Tenant-scoped Customer document delete karta hai. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Customer not found` | No customer matching `id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-sales-customers')` (`app.ts:659`).
2. Applies `buildTenantFilter(req)` and executes `Customer` query/mutation.
3. Returns formatted JSON response through `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteCustomer
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/customers/:id
    Ctrl->>DB: Query Customer / transaction collections
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers (`Customer`)` | `findOneAndDelete` | `{ ...buildTenantFilter(req) }` | Collection scans (no indexes defined on `Customer.ts`) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped via `buildTenantFilter(req)`; `Customer.ts` has zero Mongoose indexes.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/customers/<CUSTOMER_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/models/Customer.ts`):** No `{ orgId: 1 }` index on `customers` collection.

---

### API-0224: List Quotes (`GET /api/v1/books/sales/quotes`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Quote` getQuotes operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/quotes`
- **Module, Handler & Source:** `Books - quote` | `getQuotes` (`src/domains/billing/controllers/quoteController.ts:L87-99`) | `src/domains/books/routes/quoteRoutes.ts:14 (mount app.ts:669)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-quotes') (`app.ts:669`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-quotes') (`app.ts:669`) -> `getQuotes`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `Quote[]` | No | `Quote / SalesOrder / Invoice` | Operation result document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Quote.find`.
2. Returns `200` (or `404 Quote not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getQuotes
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/quotes
    Ctrl->>DB: find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `quotes` | `find` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped CRUD; `Quote.ts` lacks indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/quotes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/quoteController.ts:L87-99`):** Quote schema declares zero indexes.

---

### API-0225: Create Quote (`POST /api/v1/books/sales/quotes`)

**1. Overview**
- **Purpose & Business Use Case:** Naya Customer Quote create karta hai with auto `QUO-XXXXX` numbering aur `ApprovalWorkflowService` rule check.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/quotes`
- **Module, Handler & Source:** `Books - quote` | `createQuote` (`src/domains/billing/controllers/quoteController.ts:L10-83`) | `src/domains/books/routes/quoteRoutes.ts:15 (mount app.ts:669)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-quotes') (`app.ts:669`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-quotes') (`app.ts:669`) -> `createQuote`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | Yes | No | `None` | Ref `Customer` | Target customer ID. |
| `quoteNumber` | `string` | No | Yes | `Auto `QUO-00001`` | Unique loop per org (`L15-27`) | Quotation number. |
| `items` | `Array<{ item, description, quantity, rate, amount }>` | No | No | `[]` | Schema subdocs | Quoted line items. |
| `total` | `number` | Yes | No | `0` | Evaluated against `quotes` approval threshold | Grand total. |
| `status` | `string` | No | No | `"Draft"` | Enum `["Draft", "Sent", "Accepted", "Declined", "Expired", "Invoiced"]` | Non-Draft submits to approval check (`L37-52`). |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "quoteNumber": "QUO-00010",
  "status": "Sent",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 2,
      "rate": 500,
      "amount": 1000
    }
  ],
  "subTotal": 1000,
  "taxTotal": 180,
  "total": 1180
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "total": 1180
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
    "_id": "66f1doc...",
    "status": "Sent"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Quote / SalesOrder / Invoice` | Operation result document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Resolves context, auto-generates `QUO-XXXXX` if missing, evaluates `quotes` approval rule.
2. Creates `Quote`; submits `ApprovalRequest` if approval required.
3. Returns `201` populated Quote.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createQuote
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/quotes
    Ctrl->>DB: create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `quotes` | `create` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
Submits `ApprovalRequest` when exceeding `quotes` threshold.

**12. Security and Performance**
Tenant-scoped CRUD; `Quote.ts` lacks indexes.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/quotes" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"customer":"<CUSTOMER_ID>","total":1180}'
```

**14. Observations**
- **Low (`src/domains/billing/controllers/quoteController.ts:L10-83`):** Quote schema declares zero indexes.

---

### API-0226: Get Quote by ID (`GET /api/v1/books/sales/quotes/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Quote` getQuoteById operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/quotes/:id`
- **Module, Handler & Source:** `Books - quote` | `getQuoteById` (`src/domains/billing/controllers/quoteController.ts:L100-116`) | `src/domains/books/routes/quoteRoutes.ts:18 (mount app.ts:669)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-quotes') (`app.ts:669`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-quotes') (`app.ts:669`) -> `getQuoteById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1doc...",
    "status": "Sent"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Quote / SalesOrder / Invoice` | Operation result document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Quote not found` | Quote missing for given `:id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Quote.findOne`.
2. Returns `200` (or `404 Quote not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getQuoteById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/quotes/:id
    Ctrl->>DB: findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `quotes` | `findOne` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped CRUD; `Quote.ts` lacks indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/quotes/<QUOTE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/quoteController.ts:L100-116`):** Quote schema declares zero indexes.

---

### API-0227: Update Quote (`PUT /api/v1/books/sales/quotes/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Quote` updateQuote operation.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/quotes/:id`
- **Module, Handler & Source:** `Books - quote` | `updateQuote` (`src/domains/billing/controllers/quoteController.ts:L117-133`) | `src/domains/books/routes/quoteRoutes.ts:19 (mount app.ts:669)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-quotes') (`app.ts:669`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-quotes') (`app.ts:669`) -> `updateQuote`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | No | No | `None` | Ref `Customer` | Target customer ID. |
| `quoteNumber` | `string` | No | Yes | `Auto `QUO-00001`` | Unique loop per org (`L15-27`) | Quotation number. |
| `items` | `Array<{ item, description, quantity, rate, amount }>` | No | No | `[]` | Schema subdocs | Quoted line items. |
| `total` | `number` | No | No | `0` | Evaluated against `quotes` approval threshold | Grand total. |
| `status` | `string` | No | No | `"Draft"` | Enum `["Draft", "Sent", "Accepted", "Declined", "Expired", "Invoiced"]` | Non-Draft submits to approval check (`L37-52`). |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "quoteNumber": "QUO-00010",
  "status": "Sent",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 2,
      "rate": 500,
      "amount": 1000
    }
  ],
  "subTotal": 1000,
  "taxTotal": 180,
  "total": 1180
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "total": 1180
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
    "_id": "66f1doc...",
    "status": "Sent"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Quote / SalesOrder / Invoice` | Operation result document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Quote not found` | Quote missing for given `:id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Quote.findOneAndUpdate`.
2. Returns `200` (or `404 Quote not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateQuote
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/sales/quotes/:id
    Ctrl->>DB: findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `quotes` | `findOneAndUpdate` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped CRUD; `Quote.ts` lacks indexes.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/quotes/<QUOTE_ID>" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"customer":"<CUSTOMER_ID>","total":1180}'
```

**14. Observations**
- **Low (`src/domains/billing/controllers/quoteController.ts:L117-133`):** Quote schema declares zero indexes.

---

### API-0228: Delete Quote (`DELETE /api/v1/books/sales/quotes/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Quote` deleteQuote operation.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/quotes/:id`
- **Module, Handler & Source:** `Books - quote` | `deleteQuote` (`src/domains/billing/controllers/quoteController.ts:L134-147`) | `src/domains/books/routes/quoteRoutes.ts:20 (mount app.ts:669)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-quotes') (`app.ts:669`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-quotes') (`app.ts:669`) -> `deleteQuote`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `Quote / SalesOrder / Invoice` | Operation result document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Quote not found` | Quote missing for given `:id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Quote.findOneAndDelete`.
2. Returns `200` (or `404 Quote not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteQuote
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/sales/quotes/:id
    Ctrl->>DB: findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `quotes` | `findOneAndDelete` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Tenant-scoped CRUD; `Quote.ts` lacks indexes.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/quotes/<QUOTE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/quoteController.ts:L134-147`):** Quote schema declares zero indexes.

---

### API-0229: Convert Quote to Sales Order (`POST /api/v1/books/sales/quotes/:id/convert-to-sales-order`)

**1. Overview**
- **Purpose & Business Use Case:** Quote ko `Confirmed` `SalesOrder` (`SO-XXXXX`) mein convert karta hai, Quote status `"Accepted"` mark karta hai aur `Item.committedStock` increment karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/quotes/:id/convert-to-sales-order`
- **Module, Handler & Source:** `Books - quote` | `convertToSalesOrder` (`src/domains/billing/controllers/quoteController.ts:L149-209`) | `src/domains/books/routes/quoteRoutes.ts:23 (mount app.ts:669)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-quotes') (`app.ts:669`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-quotes') (`app.ts:669`) -> `convertToSalesOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1doc...",
    "status": "Confirmed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Quote / SalesOrder / Invoice` | Operation result document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Quote not found` | Quote missing for given `:id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Finds `Quote` via `Quote.findById(req.params.id)` (no tenant filter!).
2. Generates unique `SO-XXXXX` number and creates `Confirmed` `SalesOrder`.
3. Marks `quote.status = "Accepted"` + links `quote.salesOrderId` and increments `Item.committedStock` per item.
4. Returns `201` populated `SalesOrder`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as convertToSalesOrder
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/quotes/:id/convert-to-sales-order
    Ctrl->>DB: findById -> SalesOrder.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `quotes, salesorders, products` | `findById -> SalesOrder.create` | `_id: id` (**no tenantFilter!**) | Primary `_id` | None |

**11. Side Effects and Dependencies**
Mutates `Quote.status`, increments `Item.committedStock`.

**12. Security and Performance**
**High Cross-Tenant IDOR (`quoteController.ts:L149-209`):** Uses `Quote.findById(req.params.id)` without `orgId` tenant check!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/quotes/<QUOTE_ID>/convert-to-sales-order" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/quoteController.ts:152`):** Missing `tenantFilter` on `Quote.findById`; non-transactional conversion.

---

### API-0230: Convert Quote to Invoice (`POST /api/v1/books/sales/quotes/:id/convert-to-invoice`)

**1. Overview**
- **Purpose & Business Use Case:** Quote ko directly `Open` `Invoice` (`INV-XXXXX`) mein convert karta hai, Quote status `"Invoiced"` karta hai aur `INVOICE_APPROVED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/quotes/:id/convert-to-invoice`
- **Module, Handler & Source:** `Books - quote` | `convertToInvoice` (`src/domains/billing/controllers/quoteController.ts:L211-276`) | `src/domains/books/routes/quoteRoutes.ts:24 (mount app.ts:669)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-quotes') (`app.ts:669`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-quotes') (`app.ts:669`) -> `convertToInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1doc...",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Quote / SalesOrder / Invoice` | Operation result document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Quote not found` | Quote missing for given `:id`. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Finds `Quote` via `Quote.findById(req.params.id)` (no tenant filter!).
2. Generates unique `INV-XXXXX`, creates `Open`/`Posted` `Invoice`, marks `quote.status = "Invoiced"`.
3. Fires `PostingEngine.handleEvent("INVOICE_APPROVED", ...)` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as convertToInvoice
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/quotes/:id/convert-to-invoice
    Ctrl->>DB: findById -> Invoice.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `quotes, invoices` | `findById -> Invoice.create` | `_id: id` (**no tenantFilter!**) | Primary `_id` | None |

**11. Side Effects and Dependencies**
Mutates `Quote.status` & fires `PostingEngine("INVOICE_APPROVED")`.

**12. Security and Performance**
**High Cross-Tenant IDOR (`quoteController.ts:L211-276`):** Uses `Quote.findById(req.params.id)` without `orgId` tenant check!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/quotes/<QUOTE_ID>/convert-to-invoice" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/quoteController.ts:214`):** Missing `tenantFilter` on `Quote.findById`; non-transactional conversion.

---

### API-0231: Create Sales Order (`POST /api/v1/books/sales/sales-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Customer credit limit (`CustomerBalanceService.validateCreditLimit`) check karke Sales Order (`SO-XXXXX`) create karta hai aur Confirmed hone par `Item.committedStock` reserve karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/sales-orders`
- **Module, Handler & Source:** `Books - salesOrder` | `createSalesOrder` (`src/domains/billing/controllers/salesOrderController.ts:L12-110`) | `src/domains/books/routes/salesOrderRoutes.ts:15 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `createSalesOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | Yes | No | `None` | Credit limit validated on create (`L33-42`) | Customer ID. |
| `salesOrderNumber` | `string` | No | Yes | `Auto `SO-00001`` | Unique per org loop | Order number. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Schema subdocs | Ordered items. |
| `total` | `number` | Yes | No | `0` | Credit limit + approval threshold check | Grand total. |
| `status` | `string` | No | No | `"Confirmed"` | Enum `["Draft", "Open", "Confirmed", "Closed", "Cancelled", "Invoiced"]` | Order status. |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "status": "Confirmed",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 3,
      "rate": 200,
      "amount": 600
    }
  ],
  "subTotal": 600,
  "total": 600
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "total": 600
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
    "_id": "66f1doc...",
    "status": "Confirmed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Credit Limit Exceeded! Transaction <total>, Limit <limit>, Available <remaining>.` | Customer credit limit exceeded (`L36-40`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `salesOrderController.createSalesOrder` (`salesOrderController.ts:L12-110`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createSalesOrder
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/sales-orders
    Ctrl->>DB: create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders` | `create` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
Reserves `Item.committedStock` if `Confirmed`, or submits `ApprovalRequest`.

**12. Security and Performance**
`SalesOrder.ts` lacks indexes; `createSalesOrder` `countDocuments()` lacks org filter (`L19`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/sales-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/salesOrderController.ts:19`):** Unfiltered `SalesOrder.countDocuments()` in auto-numbering loop.

---

### API-0232: List Sales Orders (`GET /api/v1/books/sales/sales-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `SalesOrder` getSalesOrders operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/sales-orders`
- **Module, Handler & Source:** `Books - salesOrder` | `getSalesOrders` (`src/domains/billing/controllers/salesOrderController.ts:L114-126`) | `src/domains/books/routes/salesOrderRoutes.ts:16 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `getSalesOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `SalesOrder[]` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `salesOrderController.getSalesOrders` (`salesOrderController.ts:L114-126`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesOrders
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/sales-orders
    Ctrl->>DB: find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders` | `find` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`SalesOrder.ts` lacks indexes; `createSalesOrder` `countDocuments()` lacks org filter (`L19`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/sales-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/salesOrderController.ts:19`):** Unfiltered `SalesOrder.countDocuments()` in auto-numbering loop.

---

### API-0233: Get Sales Order by ID (`GET /api/v1/books/sales/sales-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `SalesOrder` getSalesOrderById operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/sales-orders/:id`
- **Module, Handler & Source:** `Books - salesOrder` | `getSalesOrderById` (`src/domains/billing/controllers/salesOrderController.ts:L127-146`) | `src/domains/books/routes/salesOrderRoutes.ts:19 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `getSalesOrderById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1doc...",
    "status": "Confirmed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales Order not found` | Order missing (`L137/158/177/203/270`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `salesOrderController.getSalesOrderById` (`salesOrderController.ts:L127-146`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getSalesOrderById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/sales-orders/:id
    Ctrl->>DB: findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders` | `findOne` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`SalesOrder.ts` lacks indexes; `createSalesOrder` `countDocuments()` lacks org filter (`L19`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/sales-orders/<SO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/salesOrderController.ts:19`):** Unfiltered `SalesOrder.countDocuments()` in auto-numbering loop.

---

### API-0234: Update Sales Order (`PUT /api/v1/books/sales/sales-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `SalesOrder` updateSalesOrder operation.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/sales-orders/:id`
- **Module, Handler & Source:** `Books - salesOrder` | `updateSalesOrder` (`src/domains/billing/controllers/salesOrderController.ts:L147-168`) | `src/domains/books/routes/salesOrderRoutes.ts:20 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `updateSalesOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | No | No | `None` | Credit limit validated on create (`L33-42`) | Customer ID. |
| `salesOrderNumber` | `string` | No | Yes | `Auto `SO-00001`` | Unique per org loop | Order number. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Schema subdocs | Ordered items. |
| `total` | `number` | No | No | `0` | Credit limit + approval threshold check | Grand total. |
| `status` | `string` | No | No | `"Confirmed"` | Enum `["Draft", "Open", "Confirmed", "Closed", "Cancelled", "Invoiced"]` | Order status. |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "status": "Confirmed",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 3,
      "rate": 200,
      "amount": 600
    }
  ],
  "subTotal": 600,
  "total": 600
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "total": 600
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
    "_id": "66f1doc...",
    "status": "Confirmed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales Order not found` | Order missing (`L137/158/177/203/270`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `salesOrderController.updateSalesOrder` (`salesOrderController.ts:L147-168`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateSalesOrder
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/sales/sales-orders/:id
    Ctrl->>DB: findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders` | `findOneAndUpdate` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`SalesOrder.ts` lacks indexes; `createSalesOrder` `countDocuments()` lacks org filter (`L19`).

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/sales-orders/<SO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/salesOrderController.ts:19`):** Unfiltered `SalesOrder.countDocuments()` in auto-numbering loop.

---

### API-0235: Delete Sales Order (`DELETE /api/v1/books/sales/sales-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `SalesOrder` deleteSalesOrder operation.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/sales-orders/:id`
- **Module, Handler & Source:** `Books - salesOrder` | `deleteSalesOrder` (`src/domains/billing/controllers/salesOrderController.ts:L169-184`) | `src/domains/books/routes/salesOrderRoutes.ts:21 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `deleteSalesOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales Order not found` | Order missing (`L137/158/177/203/270`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `salesOrderController.deleteSalesOrder` (`salesOrderController.ts:L169-184`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteSalesOrder
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/sales/sales-orders/:id
    Ctrl->>DB: findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders` | `findOneAndDelete` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`SalesOrder.ts` lacks indexes; `createSalesOrder` `countDocuments()` lacks org filter (`L19`).

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/sales-orders/<SO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/salesOrderController.ts:19`):** Unfiltered `SalesOrder.countDocuments()` in auto-numbering loop.

---

### API-0236: Fulfill Sales Order (Partial/Full Backorder) (`POST /api/v1/books/sales/sales-orders/:id/fulfill`)

**1. Overview**
- **Purpose & Business Use Case:** Sales Order items ko partial ya full fulfill karta hai inside ACID transaction (`startSession`), bache hue items ke liye automatic `-BO` backorder create karta hai (`SalesOrderFulfillmentService`).
- **Method & Full Endpoint:** `POST /api/v1/books/sales/sales-orders/:id/fulfill`
- **Module, Handler & Source:** `Books - salesOrder` | `fulfillSalesOrder` (`src/domains/billing/controllers/salesOrderController.ts:L186-197`) | `src/domains/books/routes/salesOrderRoutes.ts:24 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `fulfillSalesOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `items` | `Array<{ itemId, quantityToFulfill }>` | Yes | No | `None` | Each `quantityToFulfill <= remaining` and >= 1 valid positive fulfillment line | Line fulfillment quantities. |

- **Complete Valid JSON Example:**
```json
{
  "items": [
    {
      "itemId": "<ITEM_ID>",
      "quantityToFulfill": 2
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "items": [
    {
      "itemId": "<ITEM_ID>",
      "quantityToFulfill": 1
    }
  ]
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
    "_id": "66f1doc...",
    "status": "Confirmed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Sales Order not found / Cannot fulfill a Sales Order in <status> status / Cannot fulfill more than remaining quantity / No valid quantities provided for fulfillment` | Thrown inside `SalesOrderFulfillmentService.fulfill` and mapped to `400` (`L195`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Calls `SalesOrderFulfillmentService.fulfill(id, items, userId)`.
2. Starts MongoDB ACID transaction (`mongoose.startSession()`), verifies SO not `Fulfilled`/`Void`/`Invoiced`.
3. Updates per-line `quantityFulfilled`; if partial, creates new Draft backorder `SO-XXXXX-BO` linked via `backorderOf`.
4. Commits transaction and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as fulfillSalesOrder
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/sales-orders/:id/fulfill
    Ctrl->>DB: SalesOrderFulfillmentService.fulfill
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders` | `SalesOrderFulfillmentService.fulfill` | `_id: id` (no `tenantFilter`!) | Primary `_id` | MongoDB ClientSession transaction (`SalesOrderFulfillmentService.ts:15-98`) |

**11. Side Effects and Dependencies**
Creates backorder `SalesOrder` (`-BO`) + updates customer balance asynchronously.

**12. Security and Performance**
**High Cross-Tenant IDOR (`salesOrderController.ts:L186-197`):** `findById(id)` lacks `tenantFilter` scoping.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/sales-orders/<SO_ID>/fulfill" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"items":[{"itemId":"<ITEM_ID>","quantityToFulfill":1}]}'
```

**14. Observations**
- **High (`src/domains/billing/controllers/salesOrderController.ts:L186-197`):** Missing `buildTenantFilter(req)` on ID lookup.

---

### API-0237: Convert Sales Order to Delivery Challan (`POST /api/v1/books/sales/sales-orders/:id/convert-to-delivery-challan`)

**1. Overview**
- **Purpose & Business Use Case:** Sales Order ko `Delivered` `DeliveryChallan` (`DC-XXXXX`) mein convert karke physical stock deduce, `committedStock` release aur `DELIVERY_CHALLAN_ISSUED` COGS GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/sales-orders/:id/convert-to-delivery-challan`
- **Module, Handler & Source:** `Books - salesOrder` | `convertToDeliveryChallan` (`src/domains/billing/controllers/salesOrderController.ts:L199-264`) | `src/domains/books/routes/salesOrderRoutes.ts:25 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `convertToDeliveryChallan`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1doc...",
    "status": "Delivered"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales Order not found` | Order missing (`L137/158/177/203/270`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `salesOrderController.convertToDeliveryChallan` (`salesOrderController.ts:L199-264`).
2. Converts SO to DeliveryChallan + deducts physical/committed stock + COGS GL.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as convertToDeliveryChallan
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/sales-orders/:id/convert-to-delivery-challan
    Ctrl->>DB: findById -> DeliveryChallan.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders, deliverychallans, products` | `findById -> DeliveryChallan.create` | `_id: id` (no `tenantFilter`!) | Primary `_id` | None |

**11. Side Effects and Dependencies**
Deducts `Item.stock` & `committedStock`, posts `DELIVERY_CHALLAN_ISSUED` GL.

**12. Security and Performance**
**High Cross-Tenant IDOR (`salesOrderController.ts:L199-264`):** `findById(id)` lacks `tenantFilter` scoping.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/sales-orders/<SO_ID>/convert-to-delivery-challan" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/salesOrderController.ts:L199-264`):** Missing `buildTenantFilter(req)` on ID lookup.

---

### API-0238: Convert Sales Order to Invoice (`POST /api/v1/books/sales/sales-orders/:id/convert-to-invoice`)

**1. Overview**
- **Purpose & Business Use Case:** Sales Order ko `Open` `Invoice` (`INV-XXXXX`) mein convert karta hai, SO status `"Invoiced"` karta hai aur `INVOICE_APPROVED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/sales-orders/:id/convert-to-invoice`
- **Module, Handler & Source:** `Books - salesOrder` | `convertToInvoice` (`src/domains/billing/controllers/salesOrderController.ts:L266-331`) | `src/domains/books/routes/salesOrderRoutes.ts:26 (mount app.ts:670)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-sales-orders') (`app.ts:670`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-sales-orders') (`app.ts:670`) -> `convertToInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1doc...",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `SalesOrder / DeliveryChallan / Invoice` | Sales order operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Sales Order not found` | Order missing (`L137/158/177/203/270`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `salesOrderController.convertToInvoice` (`salesOrderController.ts:L266-331`).
2. Converts SO to Open Invoice + INVOICE_APPROVED GL.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as convertToInvoice
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/sales-orders/:id/convert-to-invoice
    Ctrl->>DB: findById -> Invoice.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `salesorders, invoices` | `findById -> Invoice.create` | `_id: id` (no `tenantFilter`!) | Primary `_id` | None |

**11. Side Effects and Dependencies**
Marks SO `"Invoiced"`, posts `INVOICE_APPROVED` GL.

**12. Security and Performance**
**High Cross-Tenant IDOR (`salesOrderController.ts:L266-331`):** `findById(id)` lacks `tenantFilter` scoping.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/sales-orders/<SO_ID>/convert-to-invoice" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/salesOrderController.ts:L266-331`):** Missing `buildTenantFilter(req)` on ID lookup.

---

### API-0239: Create Invoice (`POST /api/v1/books/sales/invoices`)

**1. Overview**
- **Purpose & Business Use Case:** Customer Invoice create karta hai, duplicate `invoiceNumber` check aur `invoices` Approval Rule evaluate karta hai, aur non-Draft approved hone par `PostingEngine("INVOICE_APPROVED")` + `EventBus("INVOICE_CREATED")` fire karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/invoices`
- **Module, Handler & Source:** `Books - invoice` | `createInvoice` (`src/domains/billing/controllers/invoiceController.ts:L11-129`) | `src/domains/books/routes/invoiceRoutes.ts:16 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `createInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | Yes | No | `None` | Ref `Customer` | Customer ID. |
| `invoiceNumber` | `string` | Yes | No | `None` | Unique `{ orgId: 1, invoiceNumber: 1 }` | Invoice number. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Schema subdocs | Billed line items. |
| `subTotal` | `number` | Yes | No | `0` | Number | Pre-tax total. |
| `taxTotal` | `number` | No | No | `0` | Number | Tax amount. |
| `total` | `number` | Yes | No | `0` | Evaluates approval rule; updates `balanceDue` on unpaid invoice edits (`L180-185`) | Grand total. |
| `status` | `string` | No | No | `"Draft" (create)` | Enum `["Draft", "Pending Approval", "Open", "Sent", "Viewed", "Paid", "PartiallyPaid", "Void", "Overdue"]` | Cannot Void if `balanceDue < total` (`L174-177`). |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "invoiceNumber": "INV-00101",
  "status": "Open",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 2,
      "rate": 1000,
      "amount": 2000
    }
  ],
  "subTotal": 2000,
  "taxTotal": 360,
  "total": 2360,
  "balanceDue": 2360
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "invoiceNumber": "INV-00101",
  "total": 2360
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
    "_id": "66f1inv...",
    "invoiceNumber": "INV-00101",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invoice number <N> already exists / Invoice number already exists. Please choose a different number.` | Duplicate `invoiceNumber` (`L21,125`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `invoiceController.createInvoice` (`invoiceController.ts:L11-129`).
2. Evaluates approval workflow; posts `INVOICE_APPROVED` GL and emits `INVOICE_CREATED` EventBus event when not Draft/Pending.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createInvoice
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/invoices
    Ctrl->>DB: Invoice.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `Invoice.create` | `buildTenantFilter(req)` | `{ orgId: 1, invoiceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
May create `ApprovalRequest`, post GL via `PostingEngine`, emit `EventBus("INVOICE_CREATED")` (`stockListeners`/`journalListeners`).

**12. Security and Performance**
**Bug (`invoiceController.ts:123,143,160`):** Hardcoded `fs.appendFileSync("d:/backend/error.log", ...)` crashes on Linux hosts! Indexed unique `{ orgId: 1, invoiceNumber: 1 }` prevents duplicate invoice numbers per org.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/invoices" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/invoiceController.ts:L11-129`):** Hardcoded Windows path `d:/backend/error.log` in catch block.

---

### API-0240: List Invoices (`GET /api/v1/books/sales/invoices`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Invoice` getInvoices operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/invoices`
- **Module, Handler & Source:** `Books - invoice` | `getInvoices` (`src/domains/billing/controllers/invoiceController.ts:L133-146`) | `src/domains/books/routes/invoiceRoutes.ts:17 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `getInvoices`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `status` | `string` | No | `None` | Exact equality filter `filter.status = req.query.status` (`L137-139`) | `Open` | Filter invoices by status. |
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `Invoice[]` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Invoice not found` | Missing invoice. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `invoiceController.getInvoices` (`invoiceController.ts:L133-146`).
2. Returns normalized JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInvoices
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/invoices
    Ctrl->>DB: Invoice.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `Invoice.find` | `buildTenantFilter(req)` | `{ orgId: 1, invoiceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Bug (`invoiceController.ts:123,143,160`):** Hardcoded `fs.appendFileSync("d:/backend/error.log", ...)` crashes on Linux hosts! Indexed unique `{ orgId: 1, invoiceNumber: 1 }` prevents duplicate invoice numbers per org.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/invoices" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/invoiceController.ts:L133-146`):** Hardcoded Windows path `d:/backend/error.log` in catch block.

---

### API-0241: Send Invoice Email (`POST /api/v1/books/sales/invoices/:id/send-email`)

**1. Overview**
- **Purpose & Business Use Case:** Customer ko Invoice HTML/PDF notification email SMTP se bhejta hai (`emailService.sendInvoiceEmail`) aur `dispatchStatus` / `status` update karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/invoices/:id/send-email`
- **Module, Handler & Source:** `Books - invoice` | `sendInvoiceEmail` (`src/domains/billing/controllers/invoiceController.ts:L280-331`) | `src/domains/books/routes/invoiceRoutes.ts:20 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `sendInvoiceEmail`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `to` | `string (email)` | No | Yes | ``invoice.customer.email`` | At least one of `req.body.to` or `customer.email` required (`L289-292`) | Recipient email address. |

- **Complete Valid JSON Example:**
```json
{
  "to": "<USER_EMAIL>"
}
```
- **Minimum Valid JSON Example:**
```json
{}
```
- **File Uploads:** None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1inv...",
    "invoiceNumber": "INV-00101",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Invoice not found` | Missing invoice (`L285`). |
| `400` | None | `No recipient email specified and customer has no email on file` | Missing email (`L291`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `invoiceController.sendInvoiceEmail` (`invoiceController.ts:L280-331`).
2. Renders and emails invoice via Nodemailer `emailService`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as sendInvoiceEmail
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/invoices/:id/send-email
    Ctrl->>DB: emailService.sendInvoiceEmail
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `emailService.sendInvoiceEmail` | `buildTenantFilter(req)` | `{ orgId: 1, invoiceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
Sends SMTP email (`emailService.ts`).

**12. Security and Performance**
Indexed unique `{ orgId: 1, invoiceNumber: 1 }` prevents duplicate invoice numbers per org.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/invoices/<INVOICE_ID>/send-email" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/invoiceController.ts:L280-331`):** Check `LedgerService` line defaults in `updateInvoice`.

---

### API-0242: Get Invoice by ID (`GET /api/v1/books/sales/invoices/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Invoice` getInvoiceById operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/invoices/:id`
- **Module, Handler & Source:** `Books - invoice` | `getInvoiceById` (`src/domains/billing/controllers/invoiceController.ts:L148-163`) | `src/domains/books/routes/invoiceRoutes.ts:22 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `getInvoiceById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1inv...",
    "invoiceNumber": "INV-00101",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Invoice not found` | Missing invoice. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `invoiceController.getInvoiceById` (`invoiceController.ts:L148-163`).
2. Returns normalized JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getInvoiceById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/invoices/:id
    Ctrl->>DB: Invoice.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `Invoice.findOne` | `buildTenantFilter(req)` | `{ orgId: 1, invoiceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Bug (`invoiceController.ts:123,143,160`):** Hardcoded `fs.appendFileSync("d:/backend/error.log", ...)` crashes on Linux hosts! Indexed unique `{ orgId: 1, invoiceNumber: 1 }` prevents duplicate invoice numbers per org.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/invoices/<INVOICE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/invoiceController.ts:L148-163`):** Hardcoded Windows path `d:/backend/error.log` in catch block.

---

### API-0243: Update Invoice (`PUT /api/v1/books/sales/invoices/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Invoice` updateInvoice operation.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/invoices/:id`
- **Module, Handler & Source:** `Books - invoice` | `updateInvoice` (`src/domains/billing/controllers/invoiceController.ts:L165-232`) | `src/domains/books/routes/invoiceRoutes.ts:23 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `updateInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | No | No | `None` | Ref `Customer` | Customer ID. |
| `invoiceNumber` | `string` | No | No | `None` | Unique `{ orgId: 1, invoiceNumber: 1 }` | Invoice number. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Schema subdocs | Billed line items. |
| `subTotal` | `number` | No | No | `0` | Number | Pre-tax total. |
| `taxTotal` | `number` | No | No | `0` | Number | Tax amount. |
| `total` | `number` | No | No | `0` | Evaluates approval rule; updates `balanceDue` on unpaid invoice edits (`L180-185`) | Grand total. |
| `status` | `string` | No | No | `"Draft" (create)` | Enum `["Draft", "Pending Approval", "Open", "Sent", "Viewed", "Paid", "PartiallyPaid", "Void", "Overdue"]` | Cannot Void if `balanceDue < total` (`L174-177`). |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "invoiceNumber": "INV-00101",
  "status": "Open",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 2,
      "rate": 1000,
      "amount": 2000
    }
  ],
  "subTotal": 2000,
  "taxTotal": 360,
  "total": 2360,
  "balanceDue": 2360
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "invoiceNumber": "INV-00101",
  "total": 2360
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
    "_id": "66f1inv...",
    "invoiceNumber": "INV-00101",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Invoice not found` | Invoice missing (`L170`). |
| `400` | None | `Cannot void an invoice that has payments applied. Delete payments first.` | Attempt to set `status: "Void"` when `balanceDue < total` (`L174-177`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `invoiceController.updateInvoice` (`invoiceController.ts:L165-232`).
2. Guards against voiding partially paid invoices; posts/voids `LedgerService` entries.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateInvoice
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/sales/invoices/:id
    Ctrl->>DB: Invoice.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `Invoice.findOneAndUpdate` | `buildTenantFilter(req)` | `{ orgId: 1, invoiceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
Calls `LedgerService.voidTransaction` or `LedgerService.postTransaction`.

**12. Security and Performance**
Indexed unique `{ orgId: 1, invoiceNumber: 1 }` prevents duplicate invoice numbers per org.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/invoices/<INVOICE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/invoiceController.ts:L165-232`):** Check `LedgerService` line defaults in `updateInvoice`.

---

### API-0244: Delete Invoice (`DELETE /api/v1/books/sales/invoices/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Invoice` deleteInvoice operation.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/invoices/:id`
- **Module, Handler & Source:** `Books - invoice` | `deleteInvoice` (`src/domains/billing/controllers/invoiceController.ts:L234-256`) | `src/domains/books/routes/invoiceRoutes.ts:24 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `deleteInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Invoice not found` | Invoice missing (`L239`). |
| `400` | None | `Cannot delete an invoice that has payments applied. Delete payments first.` | `balanceDue < total` (`L243-245`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `invoiceController.deleteInvoice` (`invoiceController.ts:L234-256`).
2. Returns normalized JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteInvoice
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/sales/invoices/:id
    Ctrl->>DB: Invoice.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `Invoice.findOneAndDelete` | `buildTenantFilter(req)` | `{ orgId: 1, invoiceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
Calls `LedgerService.deleteTransaction`.

**12. Security and Performance**
Indexed unique `{ orgId: 1, invoiceNumber: 1 }` prevents duplicate invoice numbers per org.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/invoices/<INVOICE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/invoiceController.ts:L234-256`):** Check `LedgerService` line defaults in `updateInvoice`.

---

### API-0245: Consolidate Draft Invoices (`POST /api/v1/books/sales/invoices/consolidate`)

**1. Overview**
- **Purpose & Business Use Case:** Same customer ke kam se kam `2` `Draft` invoices ko ACID MongoDB transaction mein ek `Consolidated` invoice (`CONSOL-<ts>`) mein merge karta hai aur source invoices `"Void"` karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/invoices/consolidate`
- **Module, Handler & Source:** `Books - invoice` | `consolidateInvoices` (`src/domains/billing/controllers/invoiceController.ts:L261-269`) | `src/domains/books/routes/invoiceRoutes.ts:29 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `consolidateInvoices`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customerId` | `string (ObjectId)` | Yes | No | `None` | Matched against `sourceInvoices.customer` | Customer owning draft invoices. |
| `invoiceIds` | `string[]` | Yes | No | `None` | Min 2 `Draft`, non-`Consolidated` invoices | Invoice IDs to consolidate. |

- **Complete Valid JSON Example:**
```json
{
  "customerId": "<CUSTOMER_ID>",
  "invoiceIds": [
    "<INV_ID_1>",
    "<INV_ID_2>"
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customerId": "<CUSTOMER_ID>",
  "invoiceIds": [
    "<INV_ID_1>",
    "<INV_ID_2>"
  ]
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
    "_id": "66f1inv...",
    "invoiceNumber": "INV-00101",
    "status": "Draft"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Some invoices could not be found, belong to a different customer, or are not in Draft state. / At least 2 invoices are required for consolidation.` | Validation error inside `InvoiceConsolidationService` (`L267`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Calls `InvoiceConsolidationService.consolidateInvoices(customerId, invoiceIds, "system")` using `mongoose.startSession()`.
2. Validates all source invoices belong to `customerId`, have `status: "Draft"`, and `>= 2` count.
3. Creates `CONSOL-<ts>` `Consolidated` invoice, marks sources `"Void"`, commits transaction, returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as consolidateInvoices
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/invoices/consolidate
    Ctrl->>DB: InvoiceConsolidationService.consolidateInvoices
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` | `InvoiceConsolidationService.consolidateInvoices` | Missing `orgId` tenant check! | `{ orgId: 1, invoiceNumber: 1 }` | MongoDB ClientSession (`InvoiceConsolidationService.ts:14-88`) |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`L261-269`):** Missing `tenantFilter` on `consolidateInvoices` / `analyzeRisk`; consolidated invoice omits `orgId`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/invoices/consolidate" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/invoiceController.ts:L261-269`):** Cross-tenant IDOR (`consolidateInvoices` omits `orgId` on created consolidated doc!).

---

### API-0246: AI Payment Default Risk Analysis (`GET /api/v1/books/sales/invoices/:id/risk-analysis`)

**1. Overview**
- **Purpose & Business Use Case:** Credit utilization, payment history aur anomaly size se invoice ka payment default `riskScore` (10..100) aur `riskFlags` compute aur save karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/invoices/:id/risk-analysis`
- **Module, Handler & Source:** `Books - invoice` | `analyzeRisk` (`src/domains/billing/controllers/invoiceController.ts:L271-278`) | `src/domains/books/routes/invoiceRoutes.ts:30 (mount app.ts:671)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-invoices') (`app.ts:671`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-invoices') (`app.ts:671`) -> `analyzeRisk`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "riskScore": 30,
    "riskFlags": [
      "New Customer (No Payment History)"
    ]
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Invoice / Prediction / Mail result` | Endpoint output payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invoice not found / Customer not found` | Missing entity (`PaymentPredictionService.ts:14,17`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Calls `PaymentPredictionService.analyzeInvoiceRisk(req.params.id)`.
2. Scores credit utilization, past payments, and 3x anomaly against baseline `10`, capped at `100`.
3. Persists `riskScore`/`riskFlags` on `Invoice` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as analyzeRisk
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/invoices/:id/risk-analysis
    Ctrl->>DB: PaymentPredictionService.analyzeInvoiceRisk
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, customers, paymentsreceived` | `PaymentPredictionService.analyzeInvoiceRisk` | Missing `orgId` tenant check! | `{ orgId: 1, invoiceNumber: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`L271-278`):** Missing `tenantFilter` on `consolidateInvoices` / `analyzeRisk`; consolidated invoice omits `orgId`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/invoices/<INVOICE_ID>/risk-analysis" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/invoiceController.ts:L271-278`):** Cross-tenant IDOR (`consolidateInvoices` omits `orgId` on created consolidated doc!).

---

### API-0247: Create Recurring Invoice (`POST /api/v1/books/sales/recurring-invoices`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringInvoice` subscription/billing schedule create endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/recurring-invoices`
- **Module, Handler & Source:** `Books - recurringInvoice` | `createRecurringInvoice` (`src/domains/billing/controllers/recurringInvoiceController.ts:L22-37`) | `src/domains/books/routes/recurringInvoiceRoutes.ts:12 (mount app.ts:672)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) -> `createRecurringInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `profileName` | `string` | Yes | No | `None` | Schema `required: true` | Schedule profile name. |
| `customer` | `string (ObjectId)` | Yes | No | `None` | Ref `Customer` | Customer ID. |
| `repeatEvery` | `string` | No | No | `"1 month"` | Schema string | Recurrence cadence. |
| `startsOn / endsOn` | `string (ISO Date)` | No | Yes | `Date.now` | Date | Active schedule window. |
| `status` | `string` | No | No | `"Draft"` | Enum `["Active", "Stopped", "Draft"]` | Profile status. |
| `items / subTotal / total` | `array / number` | Yes | No | `0` | Numbers | Line items & totals. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "Monthly Cloud Retainer",
  "customer": "<CUSTOMER_ID>",
  "repeatEvery": "1 month",
  "status": "Active",
  "subTotal": 5000,
  "total": 5000,
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 1,
      "rate": 5000,
      "amount": 5000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Monthly Retainer",
  "customer": "<CUSTOMER_ID>",
  "total": 5000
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
    "_id": "66f1ri...",
    "profileName": "Monthly Cloud Retainer",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringInvoice (`recurringinvoices`)` | Recurring schedule record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringInvoiceController.ts:6`) and runs `RecurringInvoice.create`.
2. Returns `201` (or `404`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createRecurringInvoice
    participant DB as MongoDB (recurringinvoices)
    C->>Ctrl: POST /api/v1/books/sales/recurring-invoices
    Ctrl->>DB: RecurringInvoice.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringinvoices` | `create` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-generates invoices from `RecurringInvoice` in backend!).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server-side cron scheduler found executing recurring profiles automatically.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/recurring-invoices" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/recurringInvoiceController.ts:L22-37`):** Stores schedule definitions without a backend recurring-billing cron worker.

---

### API-0248: List Recurring Invoices (`GET /api/v1/books/sales/recurring-invoices`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringInvoice` subscription/billing schedule list endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/recurring-invoices`
- **Module, Handler & Source:** `Books - recurringInvoice` | `getRecurringInvoices` (`src/domains/billing/controllers/recurringInvoiceController.ts:L38-63`) | `src/domains/books/routes/recurringInvoiceRoutes.ts:13 (mount app.ts:672)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) -> `getRecurringInvoices`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `RecurringInvoice[]` | No | `RecurringInvoice (`recurringinvoices`)` | Recurring schedule record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringInvoiceController.ts:6`) and runs `RecurringInvoice.find`.
2. Returns `200` (or `404`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringInvoices
    participant DB as MongoDB (recurringinvoices)
    C->>Ctrl: GET /api/v1/books/sales/recurring-invoices
    Ctrl->>DB: RecurringInvoice.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringinvoices` | `find` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-generates invoices from `RecurringInvoice` in backend!).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server-side cron scheduler found executing recurring profiles automatically.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/recurring-invoices" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/recurringInvoiceController.ts:L38-63`):** Stores schedule definitions without a backend recurring-billing cron worker.

---

### API-0249: Get Recurring Invoice by ID (`GET /api/v1/books/sales/recurring-invoices/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringInvoice` subscription/billing schedule fetch endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/recurring-invoices/:id`
- **Module, Handler & Source:** `Books - recurringInvoice` | `getRecurringInvoiceById` (`src/domains/billing/controllers/recurringInvoiceController.ts:L64-86`) | `src/domains/books/routes/recurringInvoiceRoutes.ts:16 (mount app.ts:672)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) -> `getRecurringInvoiceById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1ri...",
    "profileName": "Monthly Cloud Retainer",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringInvoice (`recurringinvoices`)` | Recurring schedule record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Invoice not found` | Profile missing within tenant filter. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringInvoiceController.ts:6`) and runs `RecurringInvoice.findOne`.
2. Returns `200` (or `404`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringInvoiceById
    participant DB as MongoDB (recurringinvoices)
    C->>Ctrl: GET /api/v1/books/sales/recurring-invoices/:id
    Ctrl->>DB: RecurringInvoice.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringinvoices` | `findOne` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-generates invoices from `RecurringInvoice` in backend!).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server-side cron scheduler found executing recurring profiles automatically.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/recurring-invoices/<RI_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/recurringInvoiceController.ts:L64-86`):** Stores schedule definitions without a backend recurring-billing cron worker.

---

### API-0250: Update Recurring Invoice (`PUT /api/v1/books/sales/recurring-invoices/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringInvoice` subscription/billing schedule update endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/recurring-invoices/:id`
- **Module, Handler & Source:** `Books - recurringInvoice` | `updateRecurringInvoice` (`src/domains/billing/controllers/recurringInvoiceController.ts:L87-104`) | `src/domains/books/routes/recurringInvoiceRoutes.ts:17 (mount app.ts:672)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) -> `updateRecurringInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `profileName` | `string` | No | No | `None` | Schema `required: true` | Schedule profile name. |
| `customer` | `string (ObjectId)` | No | No | `None` | Ref `Customer` | Customer ID. |
| `repeatEvery` | `string` | No | No | `"1 month"` | Schema string | Recurrence cadence. |
| `startsOn / endsOn` | `string (ISO Date)` | No | Yes | `Date.now` | Date | Active schedule window. |
| `status` | `string` | No | No | `"Draft"` | Enum `["Active", "Stopped", "Draft"]` | Profile status. |
| `items / subTotal / total` | `array / number` | No | No | `0` | Numbers | Line items & totals. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "Monthly Cloud Retainer",
  "customer": "<CUSTOMER_ID>",
  "repeatEvery": "1 month",
  "status": "Active",
  "subTotal": 5000,
  "total": 5000,
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 1,
      "rate": 5000,
      "amount": 5000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Monthly Retainer",
  "customer": "<CUSTOMER_ID>",
  "total": 5000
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
    "_id": "66f1ri...",
    "profileName": "Monthly Cloud Retainer",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringInvoice (`recurringinvoices`)` | Recurring schedule record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Invoice not found` | Profile missing within tenant filter. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringInvoiceController.ts:6`) and runs `RecurringInvoice.findOneAndUpdate`.
2. Returns `200` (or `404`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateRecurringInvoice
    participant DB as MongoDB (recurringinvoices)
    C->>Ctrl: PUT /api/v1/books/sales/recurring-invoices/:id
    Ctrl->>DB: RecurringInvoice.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringinvoices` | `findOneAndUpdate` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-generates invoices from `RecurringInvoice` in backend!).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server-side cron scheduler found executing recurring profiles automatically.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/recurring-invoices/<RI_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/recurringInvoiceController.ts:L87-104`):** Stores schedule definitions without a backend recurring-billing cron worker.

---

### API-0251: Delete Recurring Invoice (`DELETE /api/v1/books/sales/recurring-invoices/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringInvoice` subscription/billing schedule delete endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/recurring-invoices/:id`
- **Module, Handler & Source:** `Books - recurringInvoice` | `deleteRecurringInvoice` (`src/domains/billing/controllers/recurringInvoiceController.ts:L105-120`) | `src/domains/books/routes/recurringInvoiceRoutes.ts:18 (mount app.ts:672)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-recurring-invoices') (`app.ts:672`) -> `deleteRecurringInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Recurring Invoice deleted successfully",
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringInvoice (`recurringinvoices`)` | Recurring schedule record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Invoice not found` | Profile missing within tenant filter. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringInvoiceController.ts:6`) and runs `RecurringInvoice.findOneAndDelete`.
2. Returns `200` (or `404`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteRecurringInvoice
    participant DB as MongoDB (recurringinvoices)
    C->>Ctrl: DELETE /api/v1/books/sales/recurring-invoices/:id
    Ctrl->>DB: RecurringInvoice.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringinvoices` | `findOneAndDelete` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-generates invoices from `RecurringInvoice` in backend!).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server-side cron scheduler found executing recurring profiles automatically.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/recurring-invoices/<RI_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/recurringInvoiceController.ts:L105-120`):** Stores schedule definitions without a backend recurring-billing cron worker.

---

### API-0252: Create Delivery Challan (`POST /api/v1/books/sales/delivery-challans`)

**1. Overview**
- **Purpose & Business Use Case:** Outward Delivery Challan (`DC-XXXXX`) create karta hai, approval rule check karta hai, aur Delivered hone par `Item.stock` deduce aur `DELIVERY_CHALLAN_ISSUED` COGS GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/delivery-challans`
- **Module, Handler & Source:** `Books - deliveryChallan` | `createDeliveryChallan` (`src/domains/inventory/controllers/deliveryChallanController.ts:L9-103`) | `src/domains/books/routes/deliveryChallanRoutes.ts:13 (mount app.ts:673)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) -> `createDeliveryChallan`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | Yes | No | `None` | Ref `Customer` | Customer ID. |
| `challanNumber` | `string` | No | Yes | `Auto `DC-00001`` | Unique loop per org | Challan number. |
| `challanType` | `string` | No | Yes | `None` | Enum `["Supply of Liquid Gas", "Job Work", "Supply on Approval", "Others"]` | Challan type. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Non-service items deduct stock when `Delivered` | Dispatched items. |
| `total` | `number` | Yes | No | `0` | Evaluates `delivery_challans` approval rule | Challan value. |
| `status` | `string` | No | No | `"Delivered"` | Enum `["Draft", "Open", "Delivered", "Returned", "Closed"]` | Challan status. |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "challanType": "Supply on Approval",
  "status": "Delivered",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 2,
      "rate": 400,
      "amount": 800
    }
  ],
  "subTotal": 800,
  "total": 800
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "total": 800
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
    "_id": "66f1dc...",
    "status": "Delivered"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `DeliveryChallan` | Challan or Invoice output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `deliveryChallanController.createDeliveryChallan` (`deliveryChallanController.ts:L9-103`).
2. Evaluates approval; deducts `Item.stock` & posts `DELIVERY_CHALLAN_ISSUED` GL when `Delivered`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createDeliveryChallan
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/delivery-challans
    Ctrl->>DB: DeliveryChallan.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `deliverychallans, products` | `DeliveryChallan.create` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
Deducts `Item.stock`/`currentStock`/`stockQuantity` and posts COGS GL via `PostingEngine("DELIVERY_CHALLAN_ISSUED")`, or creates `ApprovalRequest`.

**12. Security and Performance**
Deletes/updates do not revert prior stock deductions or COGS GL entries.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/delivery-challans" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/deliveryChallanController.ts:L9-103`):** DeliveryChallan schema defines no indexes.

---

### API-0253: List Delivery Challans (`GET /api/v1/books/sales/delivery-challans`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `DeliveryChallan` getDeliveryChallans operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/delivery-challans`
- **Module, Handler & Source:** `Books - deliveryChallan` | `getDeliveryChallans` (`src/domains/inventory/controllers/deliveryChallanController.ts:L105-117`) | `src/domains/books/routes/deliveryChallanRoutes.ts:14 (mount app.ts:673)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) -> `getDeliveryChallans`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `DeliveryChallan[]` | No | `DeliveryChallan` | Challan or Invoice output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `deliveryChallanController.getDeliveryChallans` (`deliveryChallanController.ts:L105-117`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDeliveryChallans
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/delivery-challans
    Ctrl->>DB: DeliveryChallan.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `deliverychallans` | `DeliveryChallan.find` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Deletes/updates do not revert prior stock deductions or COGS GL entries.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/delivery-challans" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/deliveryChallanController.ts:L105-117`):** DeliveryChallan schema defines no indexes.

---

### API-0254: Get Delivery Challan by ID (`GET /api/v1/books/sales/delivery-challans/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `DeliveryChallan` getDeliveryChallanById operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/delivery-challans/:id`
- **Module, Handler & Source:** `Books - deliveryChallan` | `getDeliveryChallanById` (`src/domains/inventory/controllers/deliveryChallanController.ts:L119-137`) | `src/domains/books/routes/deliveryChallanRoutes.ts:17 (mount app.ts:673)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) -> `getDeliveryChallanById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1dc...",
    "status": "Delivered"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `DeliveryChallan` | Challan or Invoice output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Delivery Challan not found` | Challan missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `deliveryChallanController.getDeliveryChallanById` (`deliveryChallanController.ts:L119-137`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDeliveryChallanById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/delivery-challans/:id
    Ctrl->>DB: DeliveryChallan.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `deliverychallans` | `DeliveryChallan.findOne` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Deletes/updates do not revert prior stock deductions or COGS GL entries.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/delivery-challans/<CHALLAN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/deliveryChallanController.ts:L119-137`):** DeliveryChallan schema defines no indexes.

---

### API-0255: Update Delivery Challan (`PUT /api/v1/books/sales/delivery-challans/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `DeliveryChallan` updateDeliveryChallan operation.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/delivery-challans/:id`
- **Module, Handler & Source:** `Books - deliveryChallan` | `updateDeliveryChallan` (`src/domains/inventory/controllers/deliveryChallanController.ts:L139-159`) | `src/domains/books/routes/deliveryChallanRoutes.ts:18 (mount app.ts:673)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) -> `updateDeliveryChallan`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | No | No | `None` | Ref `Customer` | Customer ID. |
| `challanNumber` | `string` | No | Yes | `Auto `DC-00001`` | Unique loop per org | Challan number. |
| `challanType` | `string` | No | Yes | `None` | Enum `["Supply of Liquid Gas", "Job Work", "Supply on Approval", "Others"]` | Challan type. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Non-service items deduct stock when `Delivered` | Dispatched items. |
| `total` | `number` | No | No | `0` | Evaluates `delivery_challans` approval rule | Challan value. |
| `status` | `string` | No | No | `"Delivered"` | Enum `["Draft", "Open", "Delivered", "Returned", "Closed"]` | Challan status. |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "challanType": "Supply on Approval",
  "status": "Delivered",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 2,
      "rate": 400,
      "amount": 800
    }
  ],
  "subTotal": 800,
  "total": 800
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "total": 800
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
    "_id": "66f1dc...",
    "status": "Delivered"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `DeliveryChallan` | Challan or Invoice output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Delivery Challan not found` | Challan missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `deliveryChallanController.updateDeliveryChallan` (`deliveryChallanController.ts:L139-159`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateDeliveryChallan
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/sales/delivery-challans/:id
    Ctrl->>DB: DeliveryChallan.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `deliverychallans` | `DeliveryChallan.findOneAndUpdate` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Deletes/updates do not revert prior stock deductions or COGS GL entries.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/delivery-challans/<CHALLAN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/deliveryChallanController.ts:L139-159`):** DeliveryChallan schema defines no indexes.

---

### API-0256: Delete Delivery Challan (`DELETE /api/v1/books/sales/delivery-challans/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `DeliveryChallan` deleteDeliveryChallan operation.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/delivery-challans/:id`
- **Module, Handler & Source:** `Books - deliveryChallan` | `deleteDeliveryChallan` (`src/domains/inventory/controllers/deliveryChallanController.ts:L161-176`) | `src/domains/books/routes/deliveryChallanRoutes.ts:19 (mount app.ts:673)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) -> `deleteDeliveryChallan`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `DeliveryChallan` | Challan or Invoice output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Delivery Challan not found` | Challan missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Executes `deliveryChallanController.deleteDeliveryChallan` (`deliveryChallanController.ts:L161-176`).
2. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteDeliveryChallan
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/sales/delivery-challans/:id
    Ctrl->>DB: DeliveryChallan.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `deliverychallans` | `DeliveryChallan.findOneAndDelete` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Deletes/updates do not revert prior stock deductions or COGS GL entries.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/delivery-challans/<CHALLAN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/deliveryChallanController.ts:L161-176`):** DeliveryChallan schema defines no indexes.

---

### API-0257: Convert Delivery Challan to Invoice (`POST /api/v1/books/sales/delivery-challans/:id/convert-to-invoice`)

**1. Overview**
- **Purpose & Business Use Case:** Delivery Challan ko `Open` `Invoice` (`INV-XXXXX`) mein convert karke DC `"Closed"` karta hai aur `INVOICE_APPROVED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/delivery-challans/:id/convert-to-invoice`
- **Module, Handler & Source:** `Books - deliveryChallan` | `convertToInvoice` (`src/domains/inventory/controllers/deliveryChallanController.ts:L178-243`) | `src/domains/books/routes/deliveryChallanRoutes.ts:22 (mount app.ts:673)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-delivery-challans') (`app.ts:673`) -> `convertToInvoice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1dc...",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Invoice` | Challan or Invoice output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Delivery Challan not found` | Challan missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Finds `DeliveryChallan` via `DeliveryChallan.findById(req.params.id)` (no tenant filter!).
2. Generates `INV-XXXXX`, creates `Open`/`Posted` Invoice, updates `dc.status = "Closed"` and `dc.invoiceId`.
3. Fires `PostingEngine.handleEvent("INVOICE_APPROVED")` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as convertToInvoice
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/delivery-challans/:id/convert-to-invoice
    Ctrl->>DB: findById -> Invoice.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `deliverychallans, invoices` | `findById -> Invoice.create` | `_id: id` (no tenantFilter!) | Primary `_id` | None |

**11. Side Effects and Dependencies**
Closes challan and posts `INVOICE_APPROVED` GL.

**12. Security and Performance**
**High Cross-Tenant IDOR (`deliveryChallanController.ts:181`):** `DeliveryChallan.findById` lacks `tenantFilter`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/delivery-challans/<CHALLAN_ID>/convert-to-invoice" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/deliveryChallanController.ts:181`):** Missing `buildTenantFilter(req)` on conversion lookup.

---

### API-0258: Record Customer Payment Received (`POST /api/v1/books/sales/payments-received`)

**1. Overview**
- **Purpose & Business Use Case:** Customer payment receipt (`PR-XXXXX`) record karta hai, applied `Invoice` balances/status (`Paid`/`PartiallyPaid`) update karta hai, aur `PAYMENT_RECEIVED` GL + `PAYMENT_RECEIVED_CREATED` event trigger karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/payments-received`
- **Module, Handler & Source:** `Books - paymentReceived` | `createPaymentReceived` (`src/domains/billing/controllers/paymentReceivedController.ts:L9-81`) | `src/domains/books/routes/paymentReceivedRoutes.ts:15 (mount app.ts:674)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-payments-received') (`app.ts:674`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-payments-received') (`app.ts:674`) -> `createPaymentReceived`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer / customerId` | `string (ObjectId)` | Yes | No | `None` | Schema `required: true` (`L19`) | Customer ID. |
| `amount` | `number` | Yes | No | `None` | Schema `required: true` | Total received payment amount. |
| `paymentMode` | `string` | Yes | No | `None` | Schema `required: true` | Payment mode (Bank Transfer, UPI, Cash, Stripe). |
| `paymentNumber` | `string` | No | Yes | `Auto `PR-00001`` | Count-based generation (`L13-17`) | Receipt number. |
| `depositTo` | `string` | No | Yes | `None` | Bank `ChartOfAccount._id` | Destination bank/cash account. |
| `invoices` | `Array<{ invoice | invoiceId, amountApplied | amount }>` | No | No | `[]` | Updates matching `Invoice.balanceDue` & `status` (`L50-69`) | Invoice allocations. |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "amount": 2360,
  "paymentMode": "Bank Transfer",
  "depositTo": "<BANK_ACC_ID>",
  "referenceNumber": "UTR9988",
  "invoices": [
    {
      "invoice": "<INVOICE_ID>",
      "amountApplied": 2360
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "amount": 2360,
  "paymentMode": "Cash"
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
    "_id": "66f1doc...",
    "amount": 2360
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentReceived` | Payment receipt or updated CreditNote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Resolves `{ orgId, userId }` and generates `PR-XXXXX` if missing.
2. Creates `PaymentReceived`, fires `PostingEngine.handleEvent("PAYMENT_RECEIVED")`.
3. Loops applied `invoices`, reduces `Invoice.balanceDue` (`Paid` if `0`, else `PartiallyPaid`), emits `PAYMENT_RECEIVED_CREATED`, returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createPaymentReceived
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/payments-received
    Ctrl->>DB: PaymentReceived.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsreceived, invoices` | `PaymentReceived.create` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
Updates `Invoice.balanceDue` & `status`, posts `Bank` Dr / `AR` Cr GL via `PostingEngine`, and emits `EventBus("PAYMENT_RECEIVED_CREATED")`.

**12. Security and Performance**
Returns `201` even if `PostingEngine` fails silently (`L45-47`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/payments-received" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/paymentReceivedController.ts:L9-81`):** Ensure atomic session around payment + invoice updates.

---

### API-0259: List Payments Received (`GET /api/v1/books/sales/payments-received`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentReceived` getPaymentsReceived operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/payments-received`
- **Module, Handler & Source:** `Books - paymentReceived` | `getPaymentsReceived` (`src/domains/billing/controllers/paymentReceivedController.ts:L83-94`) | `src/domains/books/routes/paymentReceivedRoutes.ts:16 (mount app.ts:674)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-payments-received') (`app.ts:674`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-payments-received') (`app.ts:674`) -> `getPaymentsReceived`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `PaymentReceived[]` | No | `PaymentReceived` | Payment receipt or updated CreditNote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `PaymentReceived.PaymentReceived.find`.
2. Returns `200` (or `404 Payment Receipt not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPaymentsReceived
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/payments-received
    Ctrl->>DB: PaymentReceived.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsreceived` | `PaymentReceived.find` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Returns `201` even if `PostingEngine` fails silently (`L45-47`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/payments-received" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/paymentReceivedController.ts:L83-94`):** Ensure atomic session around payment + invoice updates.

---

### API-0260: Get Payment Received by ID (`GET /api/v1/books/sales/payments-received/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentReceived` getPaymentReceivedById operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/payments-received/:id`
- **Module, Handler & Source:** `Books - paymentReceived` | `getPaymentReceivedById` (`src/domains/billing/controllers/paymentReceivedController.ts:L96-111`) | `src/domains/books/routes/paymentReceivedRoutes.ts:19 (mount app.ts:674)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-payments-received') (`app.ts:674`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-payments-received') (`app.ts:674`) -> `getPaymentReceivedById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1doc...",
    "amount": 2360
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentReceived` | Payment receipt or updated CreditNote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Payment Receipt not found` | Receipt missing (`L105/123/138`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `PaymentReceived.PaymentReceived.findOne`.
2. Returns `200` (or `404 Payment Receipt not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPaymentReceivedById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/sales/payments-received/:id
    Ctrl->>DB: PaymentReceived.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsreceived` | `PaymentReceived.findOne` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Returns `201` even if `PostingEngine` fails silently (`L45-47`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/payments-received/<PR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/paymentReceivedController.ts:L96-111`):** Ensure atomic session around payment + invoice updates.

---

### API-0261: Update Payment Received (`PUT /api/v1/books/sales/payments-received/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentReceived` updatePaymentReceived operation.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/payments-received/:id`
- **Module, Handler & Source:** `Books - paymentReceived` | `updatePaymentReceived` (`src/domains/billing/controllers/paymentReceivedController.ts:L113-130`) | `src/domains/books/routes/paymentReceivedRoutes.ts:20 (mount app.ts:674)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-payments-received') (`app.ts:674`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-payments-received') (`app.ts:674`) -> `updatePaymentReceived`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `notes / referenceNumber` | `string` | No | Yes | `None` | Run validators | Updated payment fields. |

- **Complete Valid JSON Example:**
```json
{
  "notes": "Cleared via NEFT",
  "referenceNumber": "NEFT123"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "notes": "Cleared"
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
    "_id": "66f1doc...",
    "amount": 2360
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentReceived` | Payment receipt or updated CreditNote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Payment Receipt not found` | Receipt missing (`L105/123/138`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `PaymentReceived.PaymentReceived.findOneAndUpdate`.
2. Returns `200` (or `404 Payment Receipt not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updatePaymentReceived
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/sales/payments-received/:id
    Ctrl->>DB: PaymentReceived.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsreceived` | `PaymentReceived.findOneAndUpdate` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Returns `201` even if `PostingEngine` fails silently (`L45-47`).

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/payments-received/<PR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/paymentReceivedController.ts:L113-130`):** Ensure atomic session around payment + invoice updates.

---

### API-0262: Delete Payment Received (`DELETE /api/v1/books/sales/payments-received/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentReceived` deletePaymentReceived operation.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/payments-received/:id`
- **Module, Handler & Source:** `Books - paymentReceived` | `deletePaymentReceived` (`src/domains/billing/controllers/paymentReceivedController.ts:L132-144`) | `src/domains/books/routes/paymentReceivedRoutes.ts:21 (mount app.ts:674)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-payments-received') (`app.ts:674`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-payments-received') (`app.ts:674`) -> `deletePaymentReceived`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `PaymentReceived` | Payment receipt or updated CreditNote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Payment Receipt not found` | Receipt missing (`L105/123/138`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `PaymentReceived.PaymentReceived.findOneAndDelete`.
2. Returns `200` (or `404 Payment Receipt not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deletePaymentReceived
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/sales/payments-received/:id
    Ctrl->>DB: PaymentReceived.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsreceived` | `PaymentReceived.findOneAndDelete` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Medium Financial Consistency Gap (`L136`):** Deleting a payment does NOT restore `Invoice.balanceDue` or reverse `LedgerService` GL!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/payments-received/<PR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/billing/controllers/paymentReceivedController.ts:132-144`):** Deleting payment leaves Invoice `Paid` and GL posted.

---

### API-0263: Process Gateway Payment Split (`POST /api/v1/books/sales/payments-received/gateway-payment`)

**1. Overview**
- **Purpose & Business Use Case:** Gateway payment amount ko customer ke oldest open invoices par ACID transaction (`startSession`) mein FIFO split allocate karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/payments-received/gateway-payment`
- **Module, Handler & Source:** `Books - paymentReceived` | `processGatewayPayment` (`src/domains/billing/controllers/paymentReceivedController.ts:L157-165`) | `src/domains/books/routes/paymentReceivedRoutes.ts:26 (mount app.ts:674)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-payments-received') (`app.ts:674`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-payments-received') (`app.ts:674`) -> `processGatewayPayment`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customerId` | `string (ObjectId)` | Yes | No | `None` | ObjectId | Target customer. |
| `amount` | `number` | Yes | No | `None` | Positive number | Payment amount to distribute. |
| `paymentMode` | `string` | Yes | No | `None` | String | Gateway payment method. |
| `referenceNumber` | `string` | No | Yes | `None` | String | Gateway reference ID. |

- **Complete Valid JSON Example:**
```json
{
  "customerId": "<CUSTOMER_ID>",
  "amount": 5000,
  "paymentMode": "Stripe",
  "referenceNumber": "pi_3Qxx"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customerId": "<CUSTOMER_ID>",
  "amount": 5000,
  "paymentMode": "Stripe"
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
    "_id": "66f1doc...",
    "amount": 2360
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentReceived` | Payment receipt or updated CreditNote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Runs inside `mongoose.startSession()` transaction inside `PaymentAllocationService.processGatewayPayment`.
2. Finds customer open invoices (`Sent`/`Viewed`/`PartiallyPaid`/`Overdue`) oldest first and allocates funds.
3. Commits transaction and returns result.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as processGatewayPayment
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/payments-received/gateway-payment
    Ctrl->>DB: PaymentAllocationService.processGatewayPayment
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `creditnotes / paymentsreceived, invoices` | `PaymentAllocationService.processGatewayPayment` | By `creditNoteId` / `customerId` (missing `tenantFilter`!) | Primary `_id` | MongoDB ClientSession (`PaymentAllocationService.ts:11,81`) |

**11. Side Effects and Dependencies**
Mutates open `Invoice` balances inside ACID transaction.

**12. Security and Performance**
**High Cross-Tenant IDOR (`paymentReceivedController.ts:L157-165`):** No `tenantFilter` on gateway/credit-note allocation!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/payments-received/gateway-payment" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/paymentReceivedController.ts:L157-165`):** Missing `orgId` tenant check on allocation endpoints.

---

### API-0264: Auto-Allocate Credit Note to Open Invoices (`POST /api/v1/books/sales/payments-received/allocate-credit-note/:creditNoteId`)

**1. Overview**
- **Purpose & Business Use Case:** Open Credit Note ka remaining credit balance customer ke oldest open invoices par ACID transaction (`startSession`) mein auto-allocate karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/payments-received/allocate-credit-note/:creditNoteId`
- **Module, Handler & Source:** `Books - paymentReceived` | `autoAllocateCreditNote` (`src/domains/billing/controllers/paymentReceivedController.ts:L148-155`) | `src/domains/books/routes/paymentReceivedRoutes.ts:27 (mount app.ts:674)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-payments-received') (`app.ts:674`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-payments-received') (`app.ts:674`) -> `autoAllocateCreditNote`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `creditNoteId` | `string (ObjectId)` | Yes | Mongoose `findById` inside `startSession` transaction | `66f1cn...` | CreditNote document ID to allocate. |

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
    "_id": "66f1doc...",
    "amount": 2360
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `CreditNote` | Payment receipt or updated CreditNote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Credit Note not available for allocation` | Missing, `Closed`, or `Void` CreditNote (`PaymentAllocationService.ts:16`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Runs inside `mongoose.startSession()` transaction inside `PaymentAllocationService.autoAllocateCreditNote`.
2. Finds customer open invoices (`Sent`/`Viewed`/`PartiallyPaid`/`Overdue`) oldest first and allocates funds.
3. Commits transaction and returns result.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as autoAllocateCreditNote
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/sales/payments-received/allocate-credit-note/:creditNoteId
    Ctrl->>DB: PaymentAllocationService.autoAllocateCreditNote
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `creditnotes / paymentsreceived, invoices` | `PaymentAllocationService.autoAllocateCreditNote` | By `creditNoteId` / `customerId` (missing `tenantFilter`!) | Primary `_id` | MongoDB ClientSession (`PaymentAllocationService.ts:11,81`) |

**11. Side Effects and Dependencies**
Mutates open `Invoice` balances inside ACID transaction.

**12. Security and Performance**
**High Cross-Tenant IDOR (`paymentReceivedController.ts:L148-155`):** No `tenantFilter` on gateway/credit-note allocation!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/payments-received/allocate-credit-note/<CN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/billing/controllers/paymentReceivedController.ts:L148-155`):** Missing `orgId` tenant check on allocation endpoints.

---

### API-0265: Create Credit Note (`POST /api/v1/books/sales/credit-notes`)

**1. Overview**
- **Purpose & Business Use Case:** Customer Credit Note (`CN-XXXXX`) create karta hai, linked `invoiceId` se `salesperson` inherit karta hai, `credit_notes` approval rule evaluate karta hai aur approved/Open hone par `CREDIT_NOTE_APPROVED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/sales/credit-notes`
- **Module, Handler & Source:** `Books - creditNote` | `createCreditNote` (`src/domains/billing/controllers/creditNoteController.ts:L9-102`) | `src/domains/books/routes/creditNoteRoutes.ts:12 (mount app.ts:675)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-credit-notes') (`app.ts:675`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-credit-notes') (`app.ts:675`) -> `createCreditNote`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | Yes | No | `None` | Ref `Customer` | Customer ID. |
| `creditNoteNumber` | `string` | No | Yes | `Auto `CN-00001`` | Unique `{ orgId: 1, creditNoteNumber: 1 }` | Credit note number. |
| `invoiceId` | `string (ObjectId)` | No | Yes | `None` | Inherits `salesperson` if present (`L30-35`) | Source Invoice reference. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Schema items | Credited items. |
| `subTotal / total` | `number` | Yes | No | `None` | Required on `CreditNote.ts` | Subtotal and grand total. |
| `status` | `string` | No | No | `"Open" (create controller) / "Draft" (schema)` | Enum `["Draft", "Open", "Closed", "Void"]` | Credit note state. |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "invoiceId": "<INVOICE_ID>",
  "status": "Open",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 1,
      "rate": 500,
      "amount": 500
    }
  ],
  "subTotal": 500,
  "total": 500
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "subTotal": 500,
  "total": 500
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
    "_id": "66f1cn...",
    "creditNoteNumber": "CN-00001",
    "status": "Open",
    "total": 500
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `CreditNote (`creditnotes`)` | Credit note record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Resolves `{ orgId, user, userId, userRole, roleId }`; auto-generates `CN-XXXXX` if missing (`L15-27`).
2. If `invoiceId` provided without `salesperson`, reads `Invoice.findById` to copy `salesperson`.
3. Evaluates `credit_notes` approval rule; creates `CreditNote`, then either submits for approval or fires `PostingEngine("CREDIT_NOTE_APPROVED")` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createCreditNote
    participant DB as MongoDB (creditnotes)
    C->>Ctrl: POST /api/v1/books/sales/credit-notes
    Ctrl->>DB: CreditNote.CreditNote.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `creditnotes, invoices` | `CreditNote.create` | Creates with `orgId`/`companyId` | `{ orgId: 1, creditNoteNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
Creates `ApprovalRequest` or posts `Sales Returns & Discounts` Dr / `AR` Cr via `PostingEngine("CREDIT_NOTE_APPROVED")`.

**12. Security and Performance**
Unique compound index prevents duplicate `creditNoteNumber` per `orgId`; `CreditNote.countDocuments()` on `L16` omits `{ orgId }` filter.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/sales/credit-notes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/creditNoteController.ts:16`):** Global `CreditNote.countDocuments()` used as auto-number seed instead of per-org count.

---

### API-0266: List Credit Notes (`GET /api/v1/books/sales/credit-notes`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CreditNote` getCreditNotes operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/credit-notes`
- **Module, Handler & Source:** `Books - creditNote` | `getCreditNotes` (`src/domains/billing/controllers/creditNoteController.ts:L104-116`) | `src/domains/books/routes/creditNoteRoutes.ts:13 (mount app.ts:675)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-credit-notes') (`app.ts:675`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-credit-notes') (`app.ts:675`) -> `getCreditNotes`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (handled post-response by `apiContract.ts:23-27`) | `1` | Array pagination page index. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27` slices array `data`) | `25` | Items per page. |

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
| `data` | `CreditNote[]` | No | `CreditNote (`creditnotes`)` | Credit note record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `CreditNote.CreditNote.find`.
2. Returns `200` (or `404 Credit Note not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCreditNotes
    participant DB as MongoDB (creditnotes)
    C->>Ctrl: GET /api/v1/books/sales/credit-notes
    Ctrl->>DB: CreditNote.CreditNote.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `creditnotes` | `CreditNote.find` | `buildTenantFilter(req)` | `{ orgId: 1, creditNoteNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Unique compound index prevents duplicate `creditNoteNumber` per `orgId`; `CreditNote.countDocuments()` on `L16` omits `{ orgId }` filter.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/credit-notes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/creditNoteController.ts:L104-116`):** Tenant-scoped query/mutation does not adjust stock on update/delete.

---

### API-0267: Get Credit Note by ID (`GET /api/v1/books/sales/credit-notes/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CreditNote` getCreditNoteById operation.
- **Method & Full Endpoint:** `GET /api/v1/books/sales/credit-notes/:id`
- **Module, Handler & Source:** `Books - creditNote` | `getCreditNoteById` (`src/domains/billing/controllers/creditNoteController.ts:L118-136`) | `src/domains/books/routes/creditNoteRoutes.ts:16 (mount app.ts:675)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-credit-notes') (`app.ts:675`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-credit-notes') (`app.ts:675`) -> `getCreditNoteById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
    "_id": "66f1cn...",
    "creditNoteNumber": "CN-00001",
    "status": "Open",
    "total": 500
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `CreditNote (`creditnotes`)` | Credit note record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Credit Note not found` | CreditNote missing (`L128/146/160`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `CreditNote.CreditNote.findOne`.
2. Returns `200` (or `404 Credit Note not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCreditNoteById
    participant DB as MongoDB (creditnotes)
    C->>Ctrl: GET /api/v1/books/sales/credit-notes/:id
    Ctrl->>DB: CreditNote.CreditNote.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `creditnotes` | `CreditNote.findOne` | `buildTenantFilter(req)` | `{ orgId: 1, creditNoteNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Unique compound index prevents duplicate `creditNoteNumber` per `orgId`; `CreditNote.countDocuments()` on `L16` omits `{ orgId }` filter.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/sales/credit-notes/<CN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/creditNoteController.ts:L118-136`):** Tenant-scoped query/mutation does not adjust stock on update/delete.

---

### API-0268: Update Credit Note (`PUT /api/v1/books/sales/credit-notes/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CreditNote` updateCreditNote operation.
- **Method & Full Endpoint:** `PUT /api/v1/books/sales/credit-notes/:id`
- **Module, Handler & Source:** `Books - creditNote` | `updateCreditNote` (`src/domains/billing/controllers/creditNoteController.ts:L138-153`) | `src/domains/books/routes/creditNoteRoutes.ts:17 (mount app.ts:675)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-credit-notes') (`app.ts:675`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-credit-notes') (`app.ts:675`) -> `updateCreditNote`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customer` | `string (ObjectId)` | No | No | `None` | Ref `Customer` | Customer ID. |
| `creditNoteNumber` | `string` | No | Yes | `Auto `CN-00001`` | Unique `{ orgId: 1, creditNoteNumber: 1 }` | Credit note number. |
| `invoiceId` | `string (ObjectId)` | No | Yes | `None` | Inherits `salesperson` if present (`L30-35`) | Source Invoice reference. |
| `items` | `Array<{ item, quantity, rate, amount }>` | No | No | `[]` | Schema items | Credited items. |
| `subTotal / total` | `number` | No | No | `None` | Required on `CreditNote.ts` | Subtotal and grand total. |
| `status` | `string` | No | No | `"Open" (create controller) / "Draft" (schema)` | Enum `["Draft", "Open", "Closed", "Void"]` | Credit note state. |

- **Complete Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "invoiceId": "<INVOICE_ID>",
  "status": "Open",
  "items": [
    {
      "item": "<ITEM_ID>",
      "quantity": 1,
      "rate": 500,
      "amount": 500
    }
  ],
  "subTotal": 500,
  "total": 500
}
```
- **Minimum Valid JSON Example:**
```json
{
  "customer": "<CUSTOMER_ID>",
  "subTotal": 500,
  "total": 500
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
    "_id": "66f1cn...",
    "creditNoteNumber": "CN-00001",
    "status": "Open",
    "total": 500
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `CreditNote (`creditnotes`)` | Credit note record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Credit Note not found` | CreditNote missing (`L128/146/160`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `CreditNote.CreditNote.findOneAndUpdate`.
2. Returns `200` (or `404 Credit Note not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateCreditNote
    participant DB as MongoDB (creditnotes)
    C->>Ctrl: PUT /api/v1/books/sales/credit-notes/:id
    Ctrl->>DB: CreditNote.CreditNote.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `creditnotes` | `CreditNote.findOneAndUpdate` | `buildTenantFilter(req)` | `{ orgId: 1, creditNoteNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Unique compound index prevents duplicate `creditNoteNumber` per `orgId`; `CreditNote.countDocuments()` on `L16` omits `{ orgId }` filter.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/sales/credit-notes/<CN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/creditNoteController.ts:L138-153`):** Tenant-scoped query/mutation does not adjust stock on update/delete.

---

### API-0269: Delete Credit Note (`DELETE /api/v1/books/sales/credit-notes/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CreditNote` deleteCreditNote operation.
- **Method & Full Endpoint:** `DELETE /api/v1/books/sales/credit-notes/:id`
- **Module, Handler & Source:** `Books - creditNote` | `deleteCreditNote` (`src/domains/billing/controllers/creditNoteController.ts:L155-165`) | `src/domains/books/routes/creditNoteRoutes.ts:18 (mount app.ts:675)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-sales-credit-notes') (`app.ts:675`) (`hrmsAuth.ts:154-261`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-sales-credit-notes') (`app.ts:675`) -> `deleteCreditNote`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant/org header override read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId cast unless raw lookup checks `isValidObjectId` | `66f1doc...` | Target resource document ObjectId. |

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
| `data` | `object` | No | `CreditNote (`creditnotes`)` | Credit note record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Credit Note not found` | CreditNote missing (`L128/146/160`). |
| `401 / 403 / 404 / 503` | None | `JWT / Plan Entitlement / Feature gate error` | `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`, or `requireFeature` failure. |
| `500` | None | `<err.message>` | CastError or unexpected DB failure passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `CreditNote.CreditNote.findOneAndDelete`.
2. Returns `200` (or `404 Credit Note not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteCreditNote
    participant DB as MongoDB (creditnotes)
    C->>Ctrl: DELETE /api/v1/books/sales/credit-notes/:id
    Ctrl->>DB: CreditNote.CreditNote.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `creditnotes` | `CreditNote.findOneAndDelete` | `buildTenantFilter(req)` | `{ orgId: 1, creditNoteNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Unique compound index prevents duplicate `creditNoteNumber` per `orgId`; `CreditNote.countDocuments()` on `L16` omits `{ orgId }` filter.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/sales/credit-notes/<CN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/billing/controllers/creditNoteController.ts:L155-165`):** Tenant-scoped query/mutation does not adjust stock on update/delete.
