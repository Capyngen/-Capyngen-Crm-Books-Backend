# Module API Documentation: Books — Purchases, Vendors & Expenses Cycle

> **Scope:** **84 APIs** | **84 APIs** (`API-0140`–`API-0223`) covering Vendors (`34` across `/books/purchases/vendors` & `/books/vendors`), Expenses & Bulk Batches (`8`), Recurring Expenses (`5`), Purchase Orders (`9`), Bills & Mock OCR (`6`), Recurring Bills (`5`), Payments Made (`7`), Mileage Expenses (`5`), and Vendor Credits (`5`).

---

### API-0140: List Vendors (`GET /api/v1/books/purchases/vendors`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendors` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors`
- **Module, Handler & Source:** `Books - vendor` | `getVendors` (`src/domains/inventory/controllers/vendorController.ts:L27-38`) | `src/domains/books/routes/vendorRoutes.ts:20 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendors`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendors
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L27-38`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0141: Create Vendor (`POST /api/v1/books/purchases/vendors`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `createVendor` operation execute karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/vendors`
- **Module, Handler & Source:** `Books - vendor` | `createVendor` (`src/domains/inventory/controllers/vendorController.ts:L13-26`) | `src/domains/books/routes/vendorRoutes.ts:21 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `createVendor`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `displayName` | `string` | Yes | No | `None` | Schema `required: true` | Vendor display name. |
| `vendorType` | `string` | No | No | `"business"` | Enum `["business", "individual"]` | Supplier type. |
| `companyName / firstName / lastName` | `string` | No | Yes | `None` | String | Vendor names. |
| `email / phone / mobile` | `string` | No | Yes | `None` | String | Contact information. |
| `pan / gstin / taxTreatment / msmeNumber` | `string` | No | Yes | `taxTreatment="Registered Business - Regular"` | Tax compliance identifiers | Tax registration details. |
| `currency / openingBalance / creditLimit` | `string / number` | No | No | `"INR", 0, 0` | Numbers/ISO code | Financial defaults. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers",
  "vendorType": "business",
  "companyName": "Bharat Steel Pvt Ltd",
  "gstin": "27AAACB1234F1Z5",
  "currency": "INR",
  "openingBalance": 0
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers"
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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Draft",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createVendor
    participant DB as MongoDB (vendors)
    C->>Ctrl: POST /api/v1/books/purchases/vendors
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `create` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/vendors" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L13-26`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0142: Get Vendor Transactions (`GET /api/v1/books/purchases/vendors/:id/transactions`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorTransactions` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/transactions`
- **Module, Handler & Source:** `Books - vendor` | `getVendorTransactions` (`src/domains/inventory/controllers/vendorController.ts:L102-140`) | `src/domains/books/routes/vendorRoutes.ts:24 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorTransactions`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "bills": [],
    "purchaseOrders": [],
    "paymentsMade": [],
    "vendorCredits": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L102-140`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorTransactions
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/transactions
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L102-140`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/transactions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L102-140`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0143: Get Vendor Statement (`GET /api/v1/books/purchases/vendors/:id/statement`)

**1. Overview**
- **Purpose & Business Use Case:** Date range (`startDate`..`endDate`) mein Vendor Bills, Payments Made aur Vendor Credits ko merge karke chronological payable statement return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/statement`
- **Module, Handler & Source:** `Books - vendor` | `getVendorStatement` (`src/domains/inventory/controllers/vendorController.ts:L142-254`) | `src/domains/books/routes/vendorRoutes.ts:25 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorStatement`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string (ISO Date)` | No | `new Date(0)` | Parsed via `new Date(startDate)` | `2026-01-01` | Statement start date. |
| `endDate` | `string (ISO Date)` | No | `new Date()` | Parsed via `new Date(endDate)` | `2026-12-31` | Statement end date. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "vendor": {
      "id": "66f1ven...",
      "name": "Bharat Steel Suppliers"
    },
    "openingBalance": 0,
    "totalBills": 0,
    "totalPayments": 0,
    "closingBalance": 0,
    "transactions": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L142-254`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorStatement
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/statement
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L142-254`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/statement" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L142-254`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0144: Get Vendor Activity (activity) (`GET /api/v1/books/purchases/vendors/:id/activity`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorActivity` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/activity`
- **Module, Handler & Source:** `Books - vendor` | `getVendorActivity` (`src/domains/inventory/controllers/vendorController.ts:L255-360`) | `src/domains/books/routes/vendorRoutes.ts:26 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L255-360`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorActivity
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/activity
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L255-360`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/activity" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L255-360`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0145: Get Vendor Activity (timeline) (`GET /api/v1/books/purchases/vendors/:id/timeline`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorActivity` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/timeline`
- **Module, Handler & Source:** `Books - vendor` | `getVendorActivity` (`src/domains/inventory/controllers/vendorController.ts:L255-360`) | `src/domains/books/routes/vendorRoutes.ts:27 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L255-360`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorActivity
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/timeline
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L255-360`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/timeline" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L255-360`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0146: Get Vendor Activity (history) (`GET /api/v1/books/purchases/vendors/:id/history`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorActivity` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/history`
- **Module, Handler & Source:** `Books - vendor` | `getVendorActivity` (`src/domains/inventory/controllers/vendorController.ts:L255-360`) | `src/domains/books/routes/vendorRoutes.ts:28 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L255-360`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorActivity
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/history
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L255-360`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/history" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L255-360`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0147: Get Vendor Bills (`GET /api/v1/books/purchases/vendors/:id/bills`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorBills` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/bills`
- **Module, Handler & Source:** `Books - vendor` | `getVendorBills` (`src/domains/inventory/controllers/vendorController.ts:L361-376`) | `src/domains/books/routes/vendorRoutes.ts:29 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorBills`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L361-376`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorBills
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/bills
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L361-376`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/bills" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L361-376`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0148: Get Vendor Purchase Orders (purchase-orders) (`GET /api/v1/books/purchases/vendors/:id/purchase-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorPurchaseOrders` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/purchase-orders`
- **Module, Handler & Source:** `Books - vendor` | `getVendorPurchaseOrders` (`src/domains/inventory/controllers/vendorController.ts:L377-392`) | `src/domains/books/routes/vendorRoutes.ts:30 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorPurchaseOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L377-392`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorPurchaseOrders
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/purchase-orders
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L377-392`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/purchase-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L377-392`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0149: Get Vendor Purchase Orders (orders) (`GET /api/v1/books/purchases/vendors/:id/orders`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorPurchaseOrders` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/orders`
- **Module, Handler & Source:** `Books - vendor` | `getVendorPurchaseOrders` (`src/domains/inventory/controllers/vendorController.ts:L377-392`) | `src/domains/books/routes/vendorRoutes.ts:31 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorPurchaseOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L377-392`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorPurchaseOrders
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/orders
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L377-392`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L377-392`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0150: Get Vendor Payments Made (`GET /api/v1/books/purchases/vendors/:id/payments`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorPayments` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/payments`
- **Module, Handler & Source:** `Books - vendor` | `getVendorPayments` (`src/domains/inventory/controllers/vendorController.ts:L393-408`) | `src/domains/books/routes/vendorRoutes.ts:32 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorPayments`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L393-408`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorPayments
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/payments
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L393-408`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/payments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L393-408`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0151: Get Vendor Credits (credits) (`GET /api/v1/books/purchases/vendors/:id/credits`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorCredits` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/credits`
- **Module, Handler & Source:** `Books - vendor` | `getVendorCredits` (`src/domains/inventory/controllers/vendorController.ts:L409-424`) | `src/domains/books/routes/vendorRoutes.ts:33 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorCredits`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L409-424`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorCredits
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/credits
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L409-424`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/credits" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L409-424`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0152: Get Vendor Credits (vendor-credits) (`GET /api/v1/books/purchases/vendors/:id/vendor-credits`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorCredits` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id/vendor-credits`
- **Module, Handler & Source:** `Books - vendor` | `getVendorCredits` (`src/domains/inventory/controllers/vendorController.ts:L409-424`) | `src/domains/books/routes/vendorRoutes.ts:34 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorCredits`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L409-424`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorCredits
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id/vendor-credits
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L409-424`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/vendor-credits" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L409-424`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0153: Update Vendor Onboarding Status (`POST /api/v1/books/purchases/vendors/:id/onboarding`)

**1. Overview**
- **Purpose & Business Use Case:** Vendor onboarding KYC stage update karta hai (`VendorOnboardingService.updateOnboardingStatus`) aur `"Approved"` hone par automatically `portalAccess = true` + `portalAccessStatus = "Invited"` set karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/vendors/:id/onboarding`
- **Module, Handler & Source:** `Books - vendor` | `updateVendorOnboarding` (`src/domains/inventory/controllers/vendorController.ts:L78-84`) | `src/domains/books/routes/vendorRoutes.ts:35 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `updateVendorOnboarding`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `status` | `string` | Yes | No | `None` | Enum `["Draft", "KYC Pending", "UnderReview", "Approved", "Rejected"]` | New onboarding stage (`Approved` sets `portalAccess=true, portalAccessStatus="Invited"`). |
| `notes` | `string` | No | Yes | `None` | Appended to `vendor.notes` log | Reviewer remarks. |

- **Complete Valid JSON Example:**
```json
{
  "status": "Approved",
  "notes": "KYC verified against GST portal"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "status": "Approved"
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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Approved",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L78-84`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateVendorOnboarding
    participant DB as MongoDB (vendors)
    C->>Ctrl: POST /api/v1/books/purchases/vendors/:id/onboarding
    Ctrl->>DB: VendorOnboardingService.updateOnboardingStatus
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `findById -> save` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
Auto-enables `portalAccess = true` and `portalAccessStatus = "Invited"` when transitioning to `"Approved"`.

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L78-84`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>/onboarding" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L78-84`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0154: Get Vendor by ID (`GET /api/v1/books/purchases/vendors/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorById` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendors/:id`
- **Module, Handler & Source:** `Books - vendor` | `getVendorById` (`src/domains/inventory/controllers/vendorController.ts:L39-56`) | `src/domains/books/routes/vendorRoutes.ts:37 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Draft",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorById
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/purchases/vendors/:id
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L39-56`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0155: Update Vendor (`PUT /api/v1/books/purchases/vendors/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `updateVendor` operation execute karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/vendors/:id`
- **Module, Handler & Source:** `Books - vendor` | `updateVendor` (`src/domains/inventory/controllers/vendorController.ts:L57-75`) | `src/domains/books/routes/vendorRoutes.ts:38 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `updateVendor`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `displayName` | `string` | No | No | `None` | Schema `required: true` | Vendor display name. |
| `vendorType` | `string` | No | No | `"business"` | Enum `["business", "individual"]` | Supplier type. |
| `companyName / firstName / lastName` | `string` | No | Yes | `None` | String | Vendor names. |
| `email / phone / mobile` | `string` | No | Yes | `None` | String | Contact information. |
| `pan / gstin / taxTreatment / msmeNumber` | `string` | No | Yes | `taxTreatment="Registered Business - Regular"` | Tax compliance identifiers | Tax registration details. |
| `currency / openingBalance / creditLimit` | `string / number` | No | No | `"INR", 0, 0` | Numbers/ISO code | Financial defaults. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers",
  "vendorType": "business",
  "companyName": "Bharat Steel Pvt Ltd",
  "gstin": "27AAACB1234F1Z5",
  "currency": "INR",
  "openingBalance": 0
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers"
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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Draft",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateVendor
    participant DB as MongoDB (vendors)
    C->>Ctrl: PUT /api/v1/books/purchases/vendors/:id
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `findOneAndUpdate` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L57-75`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0156: Delete Vendor (`DELETE /api/v1/books/purchases/vendors/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `deleteVendor` operation execute karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/vendors/:id`
- **Module, Handler & Source:** `Books - vendor` | `deleteVendor` (`src/domains/inventory/controllers/vendorController.ts:L86-100`) | `src/domains/books/routes/vendorRoutes.ts:39 (mount app.ts:660)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `deleteVendor`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteVendor
    participant DB as MongoDB (vendors)
    C->>Ctrl: DELETE /api/v1/books/purchases/vendors/:id
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `findOneAndDelete` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/vendors/<VENDOR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L86-100`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0157: List Vendors (`GET /api/v1/books/vendors`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendors` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors`
- **Module, Handler & Source:** `Books - vendor` | `getVendors` (`src/domains/inventory/controllers/vendorController.ts:L27-38`) | `src/domains/books/routes/vendorRoutes.ts:20 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendors`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendors
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L27-38`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0158: Create Vendor (`POST /api/v1/books/vendors`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `createVendor` operation execute karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/vendors`
- **Module, Handler & Source:** `Books - vendor` | `createVendor` (`src/domains/inventory/controllers/vendorController.ts:L13-26`) | `src/domains/books/routes/vendorRoutes.ts:21 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `createVendor`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `displayName` | `string` | Yes | No | `None` | Schema `required: true` | Vendor display name. |
| `vendorType` | `string` | No | No | `"business"` | Enum `["business", "individual"]` | Supplier type. |
| `companyName / firstName / lastName` | `string` | No | Yes | `None` | String | Vendor names. |
| `email / phone / mobile` | `string` | No | Yes | `None` | String | Contact information. |
| `pan / gstin / taxTreatment / msmeNumber` | `string` | No | Yes | `taxTreatment="Registered Business - Regular"` | Tax compliance identifiers | Tax registration details. |
| `currency / openingBalance / creditLimit` | `string / number` | No | No | `"INR", 0, 0` | Numbers/ISO code | Financial defaults. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers",
  "vendorType": "business",
  "companyName": "Bharat Steel Pvt Ltd",
  "gstin": "27AAACB1234F1Z5",
  "currency": "INR",
  "openingBalance": 0
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers"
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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Draft",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createVendor
    participant DB as MongoDB (vendors)
    C->>Ctrl: POST /api/v1/books/vendors
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `create` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/vendors" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L13-26`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0159: Get Vendor Transactions (`GET /api/v1/books/vendors/:id/transactions`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorTransactions` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/transactions`
- **Module, Handler & Source:** `Books - vendor` | `getVendorTransactions` (`src/domains/inventory/controllers/vendorController.ts:L102-140`) | `src/domains/books/routes/vendorRoutes.ts:24 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorTransactions`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "bills": [],
    "purchaseOrders": [],
    "paymentsMade": [],
    "vendorCredits": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L102-140`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorTransactions
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/transactions
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L102-140`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/transactions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L102-140`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0160: Get Vendor Statement (`GET /api/v1/books/vendors/:id/statement`)

**1. Overview**
- **Purpose & Business Use Case:** Date range (`startDate`..`endDate`) mein Vendor Bills, Payments Made aur Vendor Credits ko merge karke chronological payable statement return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/statement`
- **Module, Handler & Source:** `Books - vendor` | `getVendorStatement` (`src/domains/inventory/controllers/vendorController.ts:L142-254`) | `src/domains/books/routes/vendorRoutes.ts:25 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorStatement`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string (ISO Date)` | No | `new Date(0)` | Parsed via `new Date(startDate)` | `2026-01-01` | Statement start date. |
| `endDate` | `string (ISO Date)` | No | `new Date()` | Parsed via `new Date(endDate)` | `2026-12-31` | Statement end date. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "vendor": {
      "id": "66f1ven...",
      "name": "Bharat Steel Suppliers"
    },
    "openingBalance": 0,
    "totalBills": 0,
    "totalPayments": 0,
    "closingBalance": 0,
    "transactions": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L142-254`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorStatement
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/statement
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L142-254`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/statement" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L142-254`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0161: Get Vendor Activity (activity) (`GET /api/v1/books/vendors/:id/activity`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorActivity` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/activity`
- **Module, Handler & Source:** `Books - vendor` | `getVendorActivity` (`src/domains/inventory/controllers/vendorController.ts:L255-360`) | `src/domains/books/routes/vendorRoutes.ts:26 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L255-360`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorActivity
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/activity
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L255-360`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/activity" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L255-360`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0162: Get Vendor Activity (timeline) (`GET /api/v1/books/vendors/:id/timeline`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorActivity` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/timeline`
- **Module, Handler & Source:** `Books - vendor` | `getVendorActivity` (`src/domains/inventory/controllers/vendorController.ts:L255-360`) | `src/domains/books/routes/vendorRoutes.ts:27 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L255-360`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorActivity
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/timeline
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L255-360`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/timeline" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L255-360`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0163: Get Vendor Activity (history) (`GET /api/v1/books/vendors/:id/history`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorActivity` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/history`
- **Module, Handler & Source:** `Books - vendor` | `getVendorActivity` (`src/domains/inventory/controllers/vendorController.ts:L255-360`) | `src/domains/books/routes/vendorRoutes.ts:28 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorActivity`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L255-360`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorActivity
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/history
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors, bills, purchaseorders, paymentsmade, vendorcredits` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L255-360`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/history" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L255-360`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0164: Get Vendor Bills (`GET /api/v1/books/vendors/:id/bills`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorBills` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/bills`
- **Module, Handler & Source:** `Books - vendor` | `getVendorBills` (`src/domains/inventory/controllers/vendorController.ts:L361-376`) | `src/domains/books/routes/vendorRoutes.ts:29 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorBills`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L361-376`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorBills
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/bills
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L361-376`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/bills" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L361-376`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0165: Get Vendor Purchase Orders (purchase-orders) (`GET /api/v1/books/vendors/:id/purchase-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorPurchaseOrders` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/purchase-orders`
- **Module, Handler & Source:** `Books - vendor` | `getVendorPurchaseOrders` (`src/domains/inventory/controllers/vendorController.ts:L377-392`) | `src/domains/books/routes/vendorRoutes.ts:30 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorPurchaseOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L377-392`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorPurchaseOrders
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/purchase-orders
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L377-392`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/purchase-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L377-392`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0166: Get Vendor Purchase Orders (orders) (`GET /api/v1/books/vendors/:id/orders`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorPurchaseOrders` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/orders`
- **Module, Handler & Source:** `Books - vendor` | `getVendorPurchaseOrders` (`src/domains/inventory/controllers/vendorController.ts:L377-392`) | `src/domains/books/routes/vendorRoutes.ts:31 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorPurchaseOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L377-392`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorPurchaseOrders
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/orders
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L377-392`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L377-392`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0167: Get Vendor Payments Made (`GET /api/v1/books/vendors/:id/payments`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorPayments` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/payments`
- **Module, Handler & Source:** `Books - vendor` | `getVendorPayments` (`src/domains/inventory/controllers/vendorController.ts:L393-408`) | `src/domains/books/routes/vendorRoutes.ts:32 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorPayments`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L393-408`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorPayments
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/payments
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L393-408`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/payments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L393-408`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0168: Get Vendor Credits (credits) (`GET /api/v1/books/vendors/:id/credits`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorCredits` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/credits`
- **Module, Handler & Source:** `Books - vendor` | `getVendorCredits` (`src/domains/inventory/controllers/vendorController.ts:L409-424`) | `src/domains/books/routes/vendorRoutes.ts:33 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorCredits`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L409-424`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorCredits
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/credits
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L409-424`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/credits" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L409-424`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0169: Get Vendor Credits (vendor-credits) (`GET /api/v1/books/vendors/:id/vendor-credits`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorCredits` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id/vendor-credits`
- **Module, Handler & Source:** `Books - vendor` | `getVendorCredits` (`src/domains/inventory/controllers/vendorController.ts:L409-424`) | `src/domains/books/routes/vendorRoutes.ts:34 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorCredits`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | Target document ObjectId. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `array` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L409-424`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorCredits
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id/vendor-credits
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L409-424`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/vendor-credits" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L409-424`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0170: Update Vendor Onboarding Status (`POST /api/v1/books/vendors/:id/onboarding`)

**1. Overview**
- **Purpose & Business Use Case:** Vendor onboarding KYC stage update karta hai (`VendorOnboardingService.updateOnboardingStatus`) aur `"Approved"` hone par automatically `portalAccess = true` + `portalAccessStatus = "Invited"` set karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/vendors/:id/onboarding`
- **Module, Handler & Source:** `Books - vendor` | `updateVendorOnboarding` (`src/domains/inventory/controllers/vendorController.ts:L78-84`) | `src/domains/books/routes/vendorRoutes.ts:35 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `updateVendorOnboarding`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `status` | `string` | Yes | No | `None` | Enum `["Draft", "KYC Pending", "UnderReview", "Approved", "Rejected"]` | New onboarding stage (`Approved` sets `portalAccess=true, portalAccessStatus="Invited"`). |
| `notes` | `string` | No | Yes | `None` | Appended to `vendor.notes` log | Reviewer remarks. |

- **Complete Valid JSON Example:**
```json
{
  "status": "Approved",
  "notes": "KYC verified against GST portal"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "status": "Approved"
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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Approved",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Queries/updates by `req.params.id` (`vendorController.ts:L78-84`) WITHOUT applying `buildTenantFilter(req)`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateVendorOnboarding
    participant DB as MongoDB (vendors)
    C->>Ctrl: POST /api/v1/books/vendors/:id/onboarding
    Ctrl->>DB: VendorOnboardingService.updateOnboardingStatus
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `findById -> save` | Missing `tenantFilter`! | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
Auto-enables `portalAccess = true` and `portalAccessStatus = "Invited"` when transitioning to `"Approved"`.

**12. Security and Performance**
**High Cross-Tenant IDOR (`vendorController.ts:L78-84`):** Missing `buildTenantFilter(req)` leaks or mutates vendor data across orgs!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>/onboarding" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/vendorController.ts:L78-84`):** Unscoped `findById` / `find` lacks `buildTenantFilter(req)`.

---

### API-0171: Get Vendor by ID (`GET /api/v1/books/vendors/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `getVendorById` operation execute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/vendors/:id`
- **Module, Handler & Source:** `Books - vendor` | `getVendorById` (`src/domains/inventory/controllers/vendorController.ts:L39-56`) | `src/domains/books/routes/vendorRoutes.ts:37 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `getVendorById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Draft",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorById
    participant DB as MongoDB (vendors)
    C->>Ctrl: GET /api/v1/books/vendors/:id
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `find / findOne` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L39-56`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0172: Update Vendor (`PUT /api/v1/books/vendors/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `updateVendor` operation execute karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/vendors/:id`
- **Module, Handler & Source:** `Books - vendor` | `updateVendor` (`src/domains/inventory/controllers/vendorController.ts:L57-75`) | `src/domains/books/routes/vendorRoutes.ts:38 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `updateVendor`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `displayName` | `string` | No | No | `None` | Schema `required: true` | Vendor display name. |
| `vendorType` | `string` | No | No | `"business"` | Enum `["business", "individual"]` | Supplier type. |
| `companyName / firstName / lastName` | `string` | No | Yes | `None` | String | Vendor names. |
| `email / phone / mobile` | `string` | No | Yes | `None` | String | Contact information. |
| `pan / gstin / taxTreatment / msmeNumber` | `string` | No | Yes | `taxTreatment="Registered Business - Regular"` | Tax compliance identifiers | Tax registration details. |
| `currency / openingBalance / creditLimit` | `string / number` | No | No | `"INR", 0, 0` | Numbers/ISO code | Financial defaults. |

- **Complete Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers",
  "vendorType": "business",
  "companyName": "Bharat Steel Pvt Ltd",
  "gstin": "27AAACB1234F1Z5",
  "currency": "INR",
  "openingBalance": 0
}
```
- **Minimum Valid JSON Example:**
```json
{
  "displayName": "Bharat Steel Suppliers"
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
    "_id": "66f1ven...",
    "displayName": "Bharat Steel Suppliers",
    "onboardingStatus": "Draft",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateVendor
    participant DB as MongoDB (vendors)
    C->>Ctrl: PUT /api/v1/books/vendors/:id
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `findOneAndUpdate` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L57-75`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0173: Delete Vendor (`DELETE /api/v1/books/vendors/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Purchases module mein `Vendor` (`vendors`) ke liye `deleteVendor` operation execute karta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/vendors/:id`
- **Module, Handler & Source:** `Books - vendor` | `deleteVendor` (`src/domains/inventory/controllers/vendorController.ts:L86-100`) | `src/domains/books/routes/vendorRoutes.ts:39 (mount app.ts:660)`
- **Status & Version:** Active (Alias of `/api/v1/books/purchases/vendors*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-vendors') (`app.ts:660`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-vendors') (`app.ts:660`) -> `deleteVendor`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `object` | No | `Vendor / Purchase collections` | Operation result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor not found` | Missing vendor document. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books entitlement gate, JWT check, subscription check, and `accounts-purchases-vendors` feature check.
2. Applies `buildTenantFilter(req)` (or injects `orgId`/`companyId` on create) against `Vendor`.
3. Returns formatted JSON payload.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteVendor
    participant DB as MongoDB (vendors)
    C->>Ctrl: DELETE /api/v1/books/vendors/:id
    Ctrl->>DB: Query/Mutate Vendor
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendors (`Vendor`)` | `findOneAndDelete` | `buildTenantFilter(req)` | None declared on `Vendor.ts` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`Vendor.ts` declares zero indexes; `createVendor` allows `req.body` spread.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/vendors/<VENDOR_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/vendorController.ts:L86-100`):** `Vendor` schema has no `{ orgId: 1 }` index.

---

### API-0174: List Combined Regular & Mileage Expenses (`GET /api/v1/books/purchases/expenses`)

**1. Overview**
- **Purpose & Business Use Case:** `Expense` aur `MileageExpense` dono collections query karke descending `date` order mein merge karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/expenses`
- **Module, Handler & Source:** `Books - expense` | `getExpenses` (`src/domains/books/controllers/expenseController.ts:L93-114`) | `src/domains/books/routes/expenseRoutes.ts:15 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `getExpenses`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `Expense[]` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Applies `buildTenantFilter(req)` and executes query/update/delete (falling back to `MileageExpense` on `getExpenses`/`getExpenseById`/`deleteExpense`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getExpenses
    participant DB as MongoDB (expenses)
    C->>Ctrl: GET /api/v1/books/purchases/expenses
    Ctrl->>DB: getExpenses
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses, mileageexpenses` | `getExpenses` | `buildTenantFilter(req)` | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Error handler returns HTTP `400` on unexpected DB errors (`next` unused).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/expenses" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/expenseController.ts:L93-114`):** Returns `400` for all caught exceptions instead of `500`.

---

### API-0175: Create Expense (`POST /api/v1/books/purchases/expenses`)

**1. Overview**
- **Purpose & Business Use Case:** Expense record create karta hai, `expenses` ApprovalWorkflow evaluate karta hai, aur approved hone par `EXPENSE_APPROVED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/expenses`
- **Module, Handler & Source:** `Books - expense` | `createExpense` (`src/domains/books/controllers/expenseController.ts:L12-76`) | `src/domains/books/routes/expenseRoutes.ts:16 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `createExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `amount` | `number` | Yes | No | `None` | Schema `required: true` | Base expense amount. |
| `totalAmount` | `number` | Yes | No | `None` | Schema `required: true` | Total including tax. |
| `date` | `string (ISO Date)` | Yes | No | `None` | Date | Expense date. |
| `expenseAccount` | `string` | No | Yes | `None` | GL expense account ID/name | Expense account. |
| `paidThroughAccount / paidThrough` | `string` | No | Yes | `None` | If set, approved expense marks `"Paid"` (`L44`) | Bank/cash funding account. |
| `vendorId / customerId / projectId` | `string (ObjectId)` | No | Yes | `None` | ObjectId | Optional entity links. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-25",
  "expenseAccount": "Office Supplies",
  "amount": 1200,
  "taxAmount": 216,
  "totalAmount": 1416,
  "paidThroughAccount": "<BANK_ACC_ID>",
  "vendorName": "Staples"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-25",
  "amount": 1200,
  "totalAmount": 1200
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
    "_id": "66f1exp...",
    "amount": 1200,
    "totalAmount": 1416
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `Expense | {}` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Evaluates `expenses` approval workflow; creates `Expense`, either submits `ApprovalRequest` or fires `PostingEngine("EXPENSE_APPROVED")`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createExpense
    participant DB as MongoDB (expenses)
    C->>Ctrl: POST /api/v1/books/purchases/expenses
    Ctrl->>DB: createExpense
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses` | `createExpense` | `buildTenantFilter(req)` | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
Submits `ApprovalRequest` or posts `EXPENSE_APPROVED` GL via `PostingEngine`.

**12. Security and Performance**
Error handler returns HTTP `400` on unexpected DB errors (`next` unused).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/expenses" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/expenseController.ts:L12-76`):** Returns `400` for all caught exceptions instead of `500`.

---

### API-0176: Create Bulk Expenses Batch (`POST /api/v1/books/purchases/expenses/bulk`)

**1. Overview**
- **Purpose & Business Use Case:** UUIDv4 `bulkBatchId` ke saath multiple `Expense` rows ek batch mein `insertMany` karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/expenses/bulk`
- **Module, Handler & Source:** `Books - expense` | `createBulkExpenses` (`src/domains/books/controllers/expenseController.ts:L78-91`) | `src/domains/books/routes/expenseRoutes.ts:19 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `createBulkExpenses`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `expenses` | `Array<Expense>` | Yes | No | `None` | Must be an `Array` (`L81,162`) | Batch expense objects. |

- **Complete Valid JSON Example:**
```json
{
  "expenses": [
    {
      "date": "2026-11-25",
      "expenseAccount": "Travel",
      "amount": 500,
      "totalAmount": 500
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "expenses": [
    {
      "date": "2026-11-25",
      "amount": 500,
      "totalAmount": 500
    }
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
| `data` | `Expense[]` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid data format. Expected an array of expenses.` | Missing or non-array `req.body.expenses` (`L82`). |
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Operates on `Expense` by generated/param `bulkBatchId` WITHOUT `tenantFilter` or `orgId` injection (`expenseController.ts:L78-91`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createBulkExpenses
    participant DB as MongoDB (expenses)
    C->>Ctrl: POST /api/v1/books/purchases/expenses/bulk
    Ctrl->>DB: createBulkExpenses
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses` | `insertMany` | Missing `tenantFilter` & `orgId`! | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Critical Cross-Tenant IDOR & Data Loss (`expenseController.ts:L78-91`):** `createBulkExpenses` omits `orgId`, `getBulkExpenses`/`updateBulkExpenses` omit `tenantFilter` (`deleteMany({ bulkBatchId })` can wipe another tenant's batch!).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/expenses/bulk" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/expenseController.ts:L78-91`):** Bulk endpoints completely omit `buildTenantFilter(req)` and `orgId` stamping.

---

### API-0177: Get Bulk Expenses Batch (`GET /api/v1/books/purchases/expenses/bulk/:batchId`)

**1. Overview**
- **Purpose & Business Use Case:** Given `:batchId` ki sabhi grouped expenses fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/expenses/bulk/:batchId`
- **Module, Handler & Source:** `Books - expense` | `getBulkExpenses` (`src/domains/books/controllers/expenseController.ts:L193-200`) | `src/domains/books/routes/expenseRoutes.ts:22 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `getBulkExpenses`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `batchId` | `string (UUID)` | Yes | Matches `Expense.bulkBatchId` | `9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d` | Bulk expense batch UUID. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `Expense[]` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Operates on `Expense` by generated/param `bulkBatchId` WITHOUT `tenantFilter` or `orgId` injection (`expenseController.ts:L193-200`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBulkExpenses
    participant DB as MongoDB (expenses)
    C->>Ctrl: GET /api/v1/books/purchases/expenses/bulk/:batchId
    Ctrl->>DB: getBulkExpenses
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses` | `find` | Missing `tenantFilter` & `orgId`! | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Critical Cross-Tenant IDOR & Data Loss (`expenseController.ts:L193-200`):** `createBulkExpenses` omits `orgId`, `getBulkExpenses`/`updateBulkExpenses` omit `tenantFilter` (`deleteMany({ bulkBatchId })` can wipe another tenant's batch!).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/expenses/bulk/<BATCH_UUID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/expenseController.ts:L193-200`):** Bulk endpoints completely omit `buildTenantFilter(req)` and `orgId` stamping.

---

### API-0178: Replace Bulk Expenses Batch (`PUT /api/v1/books/purchases/expenses/bulk/:batchId`)

**1. Overview**
- **Purpose & Business Use Case:** Given `:batchId` ki saari purani expenses delete karke naye array se replace karta hai (`deleteMany` + `insertMany`).
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/expenses/bulk/:batchId`
- **Module, Handler & Source:** `Books - expense` | `updateBulkExpenses` (`src/domains/books/controllers/expenseController.ts:L157-174`) | `src/domains/books/routes/expenseRoutes.ts:23 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `updateBulkExpenses`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `batchId` | `string (UUID)` | Yes | Matches `Expense.bulkBatchId` | `9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d` | Bulk expense batch UUID. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `expenses` | `Array<Expense>` | Yes | No | `None` | Must be an `Array` (`L81,162`) | Batch expense objects. |

- **Complete Valid JSON Example:**
```json
{
  "expenses": [
    {
      "date": "2026-11-25",
      "expenseAccount": "Travel",
      "amount": 500,
      "totalAmount": 500
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "expenses": [
    {
      "date": "2026-11-25",
      "amount": 500,
      "totalAmount": 500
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
| `data` | `Expense[]` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid data.` | Missing or non-array `req.body.expenses` (`L163`). |
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Operates on `Expense` by generated/param `bulkBatchId` WITHOUT `tenantFilter` or `orgId` injection (`expenseController.ts:L157-174`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateBulkExpenses
    participant DB as MongoDB (expenses)
    C->>Ctrl: PUT /api/v1/books/purchases/expenses/bulk/:batchId
    Ctrl->>DB: updateBulkExpenses
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses` | `deleteMany` + `insertMany` | Missing `tenantFilter` & `orgId`! | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Critical Cross-Tenant IDOR & Data Loss (`expenseController.ts:L157-174`):** `createBulkExpenses` omits `orgId`, `getBulkExpenses`/`updateBulkExpenses` omit `tenantFilter` (`deleteMany({ bulkBatchId })` can wipe another tenant's batch!).

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/expenses/bulk/<BATCH_UUID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/expenseController.ts:L157-174`):** Bulk endpoints completely omit `buildTenantFilter(req)` and `orgId` stamping.

---

### API-0179: Get Expense or Mileage by ID (`GET /api/v1/books/purchases/expenses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** `Expense` (with `MileageExpense` fallback on read/delete) `getExpenseById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/expenses/:id`
- **Module, Handler & Source:** `Books - expense` | `getExpenseById` (`src/domains/books/controllers/expenseController.ts:L116-137`) | `src/domains/books/routes/expenseRoutes.ts:26 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `getExpenseById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1exp...",
    "amount": 1200,
    "totalAmount": 1416
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `Expense | {}` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Expense not found` | Not found in `Expense` or `MileageExpense` (`L133,149,185`). |
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Applies `buildTenantFilter(req)` and executes query/update/delete (falling back to `MileageExpense` on `getExpenses`/`getExpenseById`/`deleteExpense`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getExpenseById
    participant DB as MongoDB (expenses)
    C->>Ctrl: GET /api/v1/books/purchases/expenses/:id
    Ctrl->>DB: getExpenseById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses, mileageexpenses` | `getExpenseById` | `buildTenantFilter(req)` | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Error handler returns HTTP `400` on unexpected DB errors (`next` unused).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/expenses/<EXP_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/expenseController.ts:L116-137`):** Returns `400` for all caught exceptions instead of `500`.

---

### API-0180: Update Expense (`PUT /api/v1/books/purchases/expenses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** `Expense` (with `MileageExpense` fallback on read/delete) `updateExpense` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/expenses/:id`
- **Module, Handler & Source:** `Books - expense` | `updateExpense` (`src/domains/books/controllers/expenseController.ts:L139-155`) | `src/domains/books/routes/expenseRoutes.ts:27 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `updateExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `amount` | `number` | No | No | `None` | Schema `required: true` | Base expense amount. |
| `totalAmount` | `number` | No | No | `None` | Schema `required: true` | Total including tax. |
| `date` | `string (ISO Date)` | No | No | `None` | Date | Expense date. |
| `expenseAccount` | `string` | No | Yes | `None` | GL expense account ID/name | Expense account. |
| `paidThroughAccount / paidThrough` | `string` | No | Yes | `None` | If set, approved expense marks `"Paid"` (`L44`) | Bank/cash funding account. |
| `vendorId / customerId / projectId` | `string (ObjectId)` | No | Yes | `None` | ObjectId | Optional entity links. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-25",
  "expenseAccount": "Office Supplies",
  "amount": 1200,
  "taxAmount": 216,
  "totalAmount": 1416,
  "paidThroughAccount": "<BANK_ACC_ID>",
  "vendorName": "Staples"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-25",
  "amount": 1200,
  "totalAmount": 1200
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
    "_id": "66f1exp...",
    "amount": 1200,
    "totalAmount": 1416
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `Expense | {}` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Expense not found` | Not found in `Expense` or `MileageExpense` (`L133,149,185`). |
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Applies `buildTenantFilter(req)` and executes query/update/delete (falling back to `MileageExpense` on `getExpenses`/`getExpenseById`/`deleteExpense`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateExpense
    participant DB as MongoDB (expenses)
    C->>Ctrl: PUT /api/v1/books/purchases/expenses/:id
    Ctrl->>DB: updateExpense
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses` | `updateExpense` | `buildTenantFilter(req)` | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Error handler returns HTTP `400` on unexpected DB errors (`next` unused).

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/expenses/<EXP_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/expenseController.ts:L139-155`):** Returns `400` for all caught exceptions instead of `500`.

---

### API-0181: Delete Expense or Mileage (`DELETE /api/v1/books/purchases/expenses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** `Expense` (with `MileageExpense` fallback on read/delete) `deleteExpense` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/expenses/:id`
- **Module, Handler & Source:** `Books - expense` | `deleteExpense` (`src/domains/books/controllers/expenseController.ts:L176-191`) | `src/domains/books/routes/expenseRoutes.ts:28 (mount app.ts:661)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-expenses') (`app.ts:661`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-expenses') (`app.ts:661`) -> `deleteExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `Expense | {}` | No | `Expense / MileageExpense` | Expense payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Expense not found` | Not found in `Expense` or `MileageExpense` (`L133,149,185`). |
| `400` | None | `<error.message>` | Catch block explicitly returns `400` instead of `500` in `expenseController.ts`! |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-expenses')` (`app.ts:661`).
2. Applies `buildTenantFilter(req)` and executes query/update/delete (falling back to `MileageExpense` on `getExpenses`/`getExpenseById`/`deleteExpense`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteExpense
    participant DB as MongoDB (expenses)
    C->>Ctrl: DELETE /api/v1/books/purchases/expenses/:id
    Ctrl->>DB: deleteExpense
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `expenses, mileageexpenses` | `deleteExpense` | `buildTenantFilter(req)` | Scan (no indexes declared) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Error handler returns HTTP `400` on unexpected DB errors (`next` unused).

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/expenses/<EXP_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/expenseController.ts:L176-191`):** Returns `400` for all caught exceptions instead of `500`.

---

### API-0182: List Recurring Expenses (Global Leak!) (`GET /api/v1/books/purchases/recurring-expenses`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringExpense` profile list endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/recurring-expenses`
- **Module, Handler & Source:** `Books - recurringExpense` | `getRecurringExpenses` (`src/domains/books/controllers/recurringExpenseController.ts:L13-23`) | `src/domains/books/routes/recurringExpenseRoutes.ts:12 (mount app.ts:662)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`) -> `getRecurringExpenses`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `RecurringExpense[]` | No | `RecurringExpense (`recurringexpenses`)` | Recurring expense record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message>` | Validation/DB error caught as `400`. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Executes `RecurringExpense.find` (`recurringExpenseController.ts:L13-23`) with ZERO `buildTenantFilter(req)` or `orgId` scoping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringExpenses
    participant DB as MongoDB (recurringexpenses)
    C->>Ctrl: GET /api/v1/books/purchases/recurring-expenses
    Ctrl->>DB: RecurringExpense.find (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringexpenses` | `find` | NONE (`find()` / `findById()` unscoped across all tenants!) | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-spawns expenses from `RecurringExpense`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`recurringExpenseController.ts:4-64`):** Neither `create` injects `orgId` nor do `get`/`update`/`delete` apply `buildTenantFilter(req)` — `getRecurringExpenses` leaks EVERY tenant's recurring expenses!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/recurring-expenses" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/recurringExpenseController.ts:L13-23`):** Complete absence of multi-tenant `orgId` isolation across all 5 CRUD endpoints.

---

### API-0183: Create Recurring Expense (`POST /api/v1/books/purchases/recurring-expenses`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringExpense` profile create endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/recurring-expenses`
- **Module, Handler & Source:** `Books - recurringExpense` | `createRecurringExpense` (`src/domains/books/controllers/recurringExpenseController.ts:L4-11`) | `src/domains/books/routes/recurringExpenseRoutes.ts:13 (mount app.ts:662)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`) -> `createRecurringExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `profileName` | `string` | Yes | No | `None` | Schema `required: true` | Profile title. |
| `repeatEvery` | `string` | Yes | No | `None` | Schema `required: true` | Frequency string. |
| `startsOn` | `string (ISO Date)` | Yes | No | `None` | Date | Start date. |
| `expenseAccount / paidThrough` | `string` | Yes | No | `None` | Strings | GL accounts. |
| `amount` | `number` | Yes | No | `None` | Number | Recurring amount. |
| `status` | `string` | No | No | `"Active"` | Enum `["Active", "Paused", "Stopped", "Expired"]` | Profile state. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "AWS Cloud Hosting",
  "repeatEvery": "1 month",
  "startsOn": "2026-11-01",
  "expenseAccount": "IT Infrastructure",
  "paidThrough": "Corporate Card",
  "amount": 15000,
  "status": "Active"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Office Rent",
  "repeatEvery": "1 month",
  "startsOn": "2026-11-01",
  "expenseAccount": "Rent",
  "paidThrough": "Bank",
  "amount": 25000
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
    "_id": "66f1re...",
    "profileName": "AWS Cloud Hosting",
    "amount": 15000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `RecurringExpense | {}` | No | `RecurringExpense (`recurringexpenses`)` | Recurring expense record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message>` | Validation/DB error caught as `400`. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Executes `RecurringExpense.create` (`recurringExpenseController.ts:L4-11`) with ZERO `buildTenantFilter(req)` or `orgId` scoping!
2. Returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createRecurringExpense
    participant DB as MongoDB (recurringexpenses)
    C->>Ctrl: POST /api/v1/books/purchases/recurring-expenses
    Ctrl->>DB: RecurringExpense.create (NO orgId filter!)
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringexpenses` | `create` | NONE (`find()` / `findById()` unscoped across all tenants!) | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-spawns expenses from `RecurringExpense`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`recurringExpenseController.ts:4-64`):** Neither `create` injects `orgId` nor do `get`/`update`/`delete` apply `buildTenantFilter(req)` — `getRecurringExpenses` leaks EVERY tenant's recurring expenses!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/recurring-expenses" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/recurringExpenseController.ts:L4-11`):** Complete absence of multi-tenant `orgId` isolation across all 5 CRUD endpoints.

---

### API-0184: Get Recurring Expense by ID (`GET /api/v1/books/purchases/recurring-expenses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringExpense` profile fetch endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/recurring-expenses/:id`
- **Module, Handler & Source:** `Books - recurringExpense` | `getRecurringExpenseById` (`src/domains/books/controllers/recurringExpenseController.ts:L25-37`) | `src/domains/books/routes/recurringExpenseRoutes.ts:16 (mount app.ts:662)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`) -> `getRecurringExpenseById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1re...",
    "profileName": "AWS Cloud Hosting",
    "amount": 15000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `RecurringExpense | {}` | No | `RecurringExpense (`recurringexpenses`)` | Recurring expense record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Expense not found` | Document ID missing (`L31/46/58`). |
| `400` | None | `<error.message>` | Validation/DB error caught as `400`. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Executes `RecurringExpense.findById` (`recurringExpenseController.ts:L25-37`) with ZERO `buildTenantFilter(req)` or `orgId` scoping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringExpenseById
    participant DB as MongoDB (recurringexpenses)
    C->>Ctrl: GET /api/v1/books/purchases/recurring-expenses/:id
    Ctrl->>DB: RecurringExpense.findById (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringexpenses` | `findById` | NONE (`find()` / `findById()` unscoped across all tenants!) | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-spawns expenses from `RecurringExpense`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`recurringExpenseController.ts:4-64`):** Neither `create` injects `orgId` nor do `get`/`update`/`delete` apply `buildTenantFilter(req)` — `getRecurringExpenses` leaks EVERY tenant's recurring expenses!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/recurring-expenses/<RE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/recurringExpenseController.ts:L25-37`):** Complete absence of multi-tenant `orgId` isolation across all 5 CRUD endpoints.

---

### API-0185: Update Recurring Expense (`PUT /api/v1/books/purchases/recurring-expenses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringExpense` profile update endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/recurring-expenses/:id`
- **Module, Handler & Source:** `Books - recurringExpense` | `updateRecurringExpense` (`src/domains/books/controllers/recurringExpenseController.ts:L39-52`) | `src/domains/books/routes/recurringExpenseRoutes.ts:17 (mount app.ts:662)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`) -> `updateRecurringExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `profileName` | `string` | No | No | `None` | Schema `required: true` | Profile title. |
| `repeatEvery` | `string` | No | No | `None` | Schema `required: true` | Frequency string. |
| `startsOn` | `string (ISO Date)` | No | No | `None` | Date | Start date. |
| `expenseAccount / paidThrough` | `string` | No | No | `None` | Strings | GL accounts. |
| `amount` | `number` | No | No | `None` | Number | Recurring amount. |
| `status` | `string` | No | No | `"Active"` | Enum `["Active", "Paused", "Stopped", "Expired"]` | Profile state. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "AWS Cloud Hosting",
  "repeatEvery": "1 month",
  "startsOn": "2026-11-01",
  "expenseAccount": "IT Infrastructure",
  "paidThrough": "Corporate Card",
  "amount": 15000,
  "status": "Active"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Office Rent",
  "repeatEvery": "1 month",
  "startsOn": "2026-11-01",
  "expenseAccount": "Rent",
  "paidThrough": "Bank",
  "amount": 25000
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
    "_id": "66f1re...",
    "profileName": "AWS Cloud Hosting",
    "amount": 15000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `RecurringExpense | {}` | No | `RecurringExpense (`recurringexpenses`)` | Recurring expense record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Expense not found` | Document ID missing (`L31/46/58`). |
| `400` | None | `<error.message>` | Validation/DB error caught as `400`. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Executes `RecurringExpense.findByIdAndUpdate` (`recurringExpenseController.ts:L39-52`) with ZERO `buildTenantFilter(req)` or `orgId` scoping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateRecurringExpense
    participant DB as MongoDB (recurringexpenses)
    C->>Ctrl: PUT /api/v1/books/purchases/recurring-expenses/:id
    Ctrl->>DB: RecurringExpense.findByIdAndUpdate (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringexpenses` | `findByIdAndUpdate` | NONE (`find()` / `findById()` unscoped across all tenants!) | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-spawns expenses from `RecurringExpense`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`recurringExpenseController.ts:4-64`):** Neither `create` injects `orgId` nor do `get`/`update`/`delete` apply `buildTenantFilter(req)` — `getRecurringExpenses` leaks EVERY tenant's recurring expenses!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/recurring-expenses/<RE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/recurringExpenseController.ts:L39-52`):** Complete absence of multi-tenant `orgId` isolation across all 5 CRUD endpoints.

---

### API-0186: Delete Recurring Expense (`DELETE /api/v1/books/purchases/recurring-expenses/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringExpense` profile delete endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/recurring-expenses/:id`
- **Module, Handler & Source:** `Books - recurringExpense` | `deleteRecurringExpense` (`src/domains/books/controllers/recurringExpenseController.ts:L54-64`) | `src/domains/books/routes/recurringExpenseRoutes.ts:18 (mount app.ts:662)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-expenses') (`app.ts:662`) -> `deleteRecurringExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `RecurringExpense | {}` | No | `RecurringExpense (`recurringexpenses`)` | Recurring expense record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Expense not found` | Document ID missing (`L31/46/58`). |
| `400` | None | `<error.message>` | Validation/DB error caught as `400`. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Executes `RecurringExpense.findByIdAndDelete` (`recurringExpenseController.ts:L54-64`) with ZERO `buildTenantFilter(req)` or `orgId` scoping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteRecurringExpense
    participant DB as MongoDB (recurringexpenses)
    C->>Ctrl: DELETE /api/v1/books/purchases/recurring-expenses/:id
    Ctrl->>DB: RecurringExpense.findByIdAndDelete (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringexpenses` | `findByIdAndDelete` | NONE (`find()` / `findById()` unscoped across all tenants!) | None declared | None |

**11. Side Effects and Dependencies**
None (no active cron job auto-spawns expenses from `RecurringExpense`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`recurringExpenseController.ts:4-64`):** Neither `create` injects `orgId` nor do `get`/`update`/`delete` apply `buildTenantFilter(req)` — `getRecurringExpenses` leaks EVERY tenant's recurring expenses!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/recurring-expenses/<RE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/recurringExpenseController.ts:L54-64`):** Complete absence of multi-tenant `orgId` isolation across all 5 CRUD endpoints.

---

### API-0187: List Purchase Orders (`GET /api/v1/books/purchases/purchase-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PurchaseOrder` getPurchaseOrders endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/purchase-orders`
- **Module, Handler & Source:** `Books - purchaseOrder` | `getPurchaseOrders` (`src/domains/inventory/controllers/purchaseOrderController.ts:L85-109`) | `src/domains/books/routes/purchaseOrderRoutes.ts:16 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `getPurchaseOrders`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `PurchaseOrder[]` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Applies `buildTenantFilter(req)` on `PurchaseOrder`.
3. Returns JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPurchaseOrders
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/purchases/purchase-orders
    Ctrl->>DB: getPurchaseOrders
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders` | `getPurchaseOrders` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`PurchaseOrder.ts` declares zero indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/purchase-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/purchaseOrderController.ts:L85-109`):** Missing schema indexes on `PurchaseOrder`.

---

### API-0188: Create Purchase Order (`POST /api/v1/books/purchases/purchase-orders`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `PurchaseOrder` create karta hai (`purchase_orders` approval workflow check ke saath).
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/purchase-orders`
- **Module, Handler & Source:** `Books - purchaseOrder` | `createPurchaseOrder` (`src/domains/inventory/controllers/purchaseOrderController.ts:L9-84`) | `src/domains/books/routes/purchaseOrderRoutes.ts:17 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `createPurchaseOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `vendorId / vendor` | `string (ObjectId)` | Yes | No | `None` | Ref `Vendor` | Supplier ID. |
| `poNumber` | `string` | No | No | `Auto timestamp/count` | String | PO number. |
| `lineItems / items` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Order lines | Ordered items. |
| `totalAmount / total` | `number` | Yes | No | `0` | Evaluated against `purchase_orders` threshold | Grand total. |
| `poType` | `string` | No | No | `"Standard"` | Enum `["Standard", "Blanket"]` | Standard or Blanket PO. |
| `status` | `string` | No | No | `"Issued"` | Enum `["Draft", "Issued", "Billed", "Cancelled"]` | PO status. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "poType": "Standard",
  "status": "Issued",
  "lineItems": [
    {
      "itemId": "<ITEM_ID>",
      "account": "Inventory Asset",
      "quantity": 10,
      "rate": 100,
      "amount": 1000
    }
  ],
  "subTotal": 1000,
  "totalAmount": 1000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "totalAmount": 1000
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
    "_id": "66f1po...",
    "status": "Issued"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Applies `buildTenantFilter(req)` on `PurchaseOrder`.
3. Returns JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createPurchaseOrder
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/purchases/purchase-orders
    Ctrl->>DB: createPurchaseOrder
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders` | `createPurchaseOrder` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
Creates `ApprovalRequest` if exceeding `purchase_orders` rule.

**12. Security and Performance**
`PurchaseOrder.ts` declares zero indexes.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/purchase-orders" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/purchaseOrderController.ts:L9-84`):** Missing schema indexes on `PurchaseOrder`.

---

### API-0189: Get Purchase Order by ID (`GET /api/v1/books/purchases/purchase-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PurchaseOrder` getPurchaseOrderById endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/purchase-orders/:id`
- **Module, Handler & Source:** `Books - purchaseOrder` | `getPurchaseOrderById` (`src/domains/inventory/controllers/purchaseOrderController.ts:L110-125`) | `src/domains/books/routes/purchaseOrderRoutes.ts:20 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `getPurchaseOrderById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1po...",
    "status": "Issued"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Purchase Order not found` | PO missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Applies `buildTenantFilter(req)` on `PurchaseOrder`.
3. Returns JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPurchaseOrderById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/purchases/purchase-orders/:id
    Ctrl->>DB: getPurchaseOrderById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders` | `getPurchaseOrderById` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`PurchaseOrder.ts` declares zero indexes.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/purchase-orders/<PO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/purchaseOrderController.ts:L110-125`):** Missing schema indexes on `PurchaseOrder`.

---

### API-0190: Update Purchase Order (`PUT /api/v1/books/purchases/purchase-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PurchaseOrder` updatePurchaseOrder endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/purchase-orders/:id`
- **Module, Handler & Source:** `Books - purchaseOrder` | `updatePurchaseOrder` (`src/domains/inventory/controllers/purchaseOrderController.ts:L126-142`) | `src/domains/books/routes/purchaseOrderRoutes.ts:21 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `updatePurchaseOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `vendorId / vendor` | `string (ObjectId)` | No | No | `None` | Ref `Vendor` | Supplier ID. |
| `poNumber` | `string` | No | No | `Auto timestamp/count` | String | PO number. |
| `lineItems / items` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Order lines | Ordered items. |
| `totalAmount / total` | `number` | No | No | `0` | Evaluated against `purchase_orders` threshold | Grand total. |
| `poType` | `string` | No | No | `"Standard"` | Enum `["Standard", "Blanket"]` | Standard or Blanket PO. |
| `status` | `string` | No | No | `"Issued"` | Enum `["Draft", "Issued", "Billed", "Cancelled"]` | PO status. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "poType": "Standard",
  "status": "Issued",
  "lineItems": [
    {
      "itemId": "<ITEM_ID>",
      "account": "Inventory Asset",
      "quantity": 10,
      "rate": 100,
      "amount": 1000
    }
  ],
  "subTotal": 1000,
  "totalAmount": 1000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "totalAmount": 1000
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
    "_id": "66f1po...",
    "status": "Issued"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Purchase Order not found` | PO missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Applies `buildTenantFilter(req)` on `PurchaseOrder`.
3. Returns JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updatePurchaseOrder
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/purchases/purchase-orders/:id
    Ctrl->>DB: updatePurchaseOrder
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders` | `updatePurchaseOrder` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`PurchaseOrder.ts` declares zero indexes.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/purchase-orders/<PO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/purchaseOrderController.ts:L126-142`):** Missing schema indexes on `PurchaseOrder`.

---

### API-0191: Delete Purchase Order (`DELETE /api/v1/books/purchases/purchase-orders/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PurchaseOrder` deletePurchaseOrder endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/purchase-orders/:id`
- **Module, Handler & Source:** `Books - purchaseOrder` | `deletePurchaseOrder` (`src/domains/inventory/controllers/purchaseOrderController.ts:L143-155`) | `src/domains/books/routes/purchaseOrderRoutes.ts:22 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `deletePurchaseOrder`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `object` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Purchase Order not found` | PO missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Applies `buildTenantFilter(req)` on `PurchaseOrder`.
3. Returns JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deletePurchaseOrder
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/purchases/purchase-orders/:id
    Ctrl->>DB: deletePurchaseOrder
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders` | `deletePurchaseOrder` | `buildTenantFilter(req)` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`PurchaseOrder.ts` declares zero indexes.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/purchase-orders/<PO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/purchaseOrderController.ts:L143-155`):** Missing schema indexes on `PurchaseOrder`.

---

### API-0192: Request PO Hierarchical Approval (`POST /api/v1/books/purchases/purchase-orders/:id/request-approval`)

**1. Overview**
- **Purpose & Business Use Case:** PO amount `<= 50000` hone par auto-approve (`ManagerApproved` + `"Issued"`), warna `Pending` hierarchical approval request karta hai (`PurchaseOrderApprovalService.requestApproval`).
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/purchase-orders/:id/request-approval`
- **Module, Handler & Source:** `Books - purchaseOrder` | `requestPOApproval` (`src/domains/inventory/controllers/purchaseOrderController.ts:L159-164`) | `src/domains/books/routes/purchaseOrderRoutes.ts:25 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `requestPOApproval`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
    "_id": "66f1po...",
    "status": "Issued"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Purchase Order not found` | Missing PO (`PurchaseOrderApprovalService.ts:13,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Loads PO via `PurchaseOrder.findById(req.params.id)` WITHOUT `buildTenantFilter(req)` (`purchaseOrderController.ts:L159-164`).
3. Hardcodes reviewer `"system-user"`/`"manager-user"` instead of `req.user` (`L161,168`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as requestPOApproval
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/purchases/purchase-orders/:id/request-approval
    Ctrl->>DB: requestPOApproval
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders` | `requestPOApproval` | Missing `tenantFilter`! | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`purchaseOrderController.ts:L159-164`):** `findById` lacks `tenantFilter`. Hardcodes actor `"system-user"`/`"manager-user"`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/purchase-orders/<PO_ID>/request-approval" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/purchaseOrderController.ts:L159-164`):** Unscoped `findById`; hardcodes actor ID.

---

### API-0193: Manager Approve Purchase Order (`POST /api/v1/books/purchases/purchase-orders/:id/approve`)

**1. Overview**
- **Purpose & Business Use Case:** Manager role se PO ko `"ManagerApproved"` aur `"Issued"` status par promote karta hai (`PurchaseOrderApprovalService.approveByManager`).
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/purchase-orders/:id/approve`
- **Module, Handler & Source:** `Books - purchaseOrder` | `approvePOManager` (`src/domains/inventory/controllers/purchaseOrderController.ts:L166-171`) | `src/domains/books/routes/purchaseOrderRoutes.ts:26 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `approvePOManager`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
    "_id": "66f1po...",
    "status": "Issued"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Purchase Order not found` | Missing PO (`PurchaseOrderApprovalService.ts:13,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Loads PO via `PurchaseOrder.findById(req.params.id)` WITHOUT `buildTenantFilter(req)` (`purchaseOrderController.ts:L166-171`).
3. Hardcodes reviewer `"system-user"`/`"manager-user"` instead of `req.user` (`L161,168`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as approvePOManager
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/purchases/purchase-orders/:id/approve
    Ctrl->>DB: approvePOManager
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders` | `approvePOManager` | Missing `tenantFilter`! | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`purchaseOrderController.ts:L166-171`):** `findById` lacks `tenantFilter`. Hardcodes actor `"system-user"`/`"manager-user"`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/purchase-orders/<PO_ID>/approve" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/purchaseOrderController.ts:L166-171`):** Unscoped `findById`; hardcodes actor ID.

---

### API-0194: Convert Purchase Order to Bill (`POST /api/v1/books/purchases/purchase-orders/:id/convert-to-bill`)

**1. Overview**
- **Purpose & Business Use Case:** Purchase Order ko `Open` `Bill` (`BILL-XXXXX`) mein convert karta hai aur PO status `"Billed"` set karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/purchase-orders/:id/convert-to-bill`
- **Module, Handler & Source:** `Books - purchaseOrder` | `convertToBill` (`src/domains/inventory/controllers/purchaseOrderController.ts:L173-227`) | `src/domains/books/routes/purchaseOrderRoutes.ts:27 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `convertToBill`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
  "message": "Purchase Order successfully converted to Bill",
  "data": {
    "_id": "66f1bill...",
    "billNumber": "BILL-00001",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Bill` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Purchase Order not found` | PO missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Loads PO via `PurchaseOrder.findById(req.params.id)` WITHOUT `buildTenantFilter(req)` (`purchaseOrderController.ts:L173-227`).
3. Creates `Open` `Bill` copy and updates `po.status = "Billed"`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as convertToBill
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/purchases/purchase-orders/:id/convert-to-bill
    Ctrl->>DB: PO -> Bill.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders, bills` | `convertToBill` | Missing `tenantFilter`! | Primary `_id` | None |

**11. Side Effects and Dependencies**
Creates `Bill` without calling `PostingEngine("BILL_APPROVED")`!

**12. Security and Performance**
**High Cross-Tenant IDOR (`purchaseOrderController.ts:L173-227`):** `findById` lacks `tenantFilter`. Creates `Bill` without GL posting.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/purchase-orders/<PO_ID>/convert-to-bill" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/purchaseOrderController.ts:L173-227`):** Unscoped `findById`; misses GL posting on bill conversion.

---

### API-0195: Convert Purchase Order to Purchase Receive (GRN) (`POST /api/v1/books/purchases/purchase-orders/:id/convert-to-receive`)

**1. Overview**
- **Purpose & Business Use Case:** Purchase Order ke sabhi items ka `Item.stockOnHand` increment karta hai, PO `"Received"` mark karta hai aur native `purchasereceives` collection mein GRN (`GRN-...`) insert karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/purchase-orders/:id/convert-to-receive`
- **Module, Handler & Source:** `Books - purchaseOrder` | `convertToReceive` (`src/domains/inventory/controllers/purchaseOrderController.ts:L229-306`) | `src/domains/books/routes/purchaseOrderRoutes.ts:28 (mount app.ts:663)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-purchase-orders') (`app.ts:663`) -> `convertToReceive`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
    "_id": "66f1po...",
    "status": "Received"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PurchaseOrder / GRN` | PO or converted document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Purchase Order not found` | PO missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature('accounts-purchases-purchase-orders')` (`app.ts:663`).
2. Loads PO via `PurchaseOrder.findById(req.params.id)` WITHOUT `buildTenantFilter(req)` (`purchaseOrderController.ts:L229-306`).
3. Increments `Item.stockOnHand` per line, sets `po.status = "Received"`, inserts GRN doc into native `purchasereceives` collection (hardcodes fallback warehouse `"Spinny Central Fulfillment Hub"`, `L269-270`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as convertToReceive
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/purchases/purchase-orders/:id/convert-to-receive
    Ctrl->>DB: PO -> Item.$inc + purchasereceives.insertOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `purchaseorders, products, purchasereceives` | `convertToReceive` | Missing `tenantFilter`! | Primary `_id` | None |

**11. Side Effects and Dependencies**
Increments `Item.stockOnHand` and creates native `purchasereceives` GRN.

**12. Security and Performance**
**High Cross-Tenant IDOR (`purchaseOrderController.ts:L229-306`):** `findById` lacks `tenantFilter`. Hardcodes fallback warehouse `"Spinny Central Fulfillment Hub"`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/purchase-orders/<PO_ID>/convert-to-receive" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/inventory/controllers/purchaseOrderController.ts:L229-306`):** Unscoped `findById`; hardcodes fallback warehouse name.

---

### API-0196: Mock Bill OCR Scanner (`POST /api/v1/books/purchases/bills/ocr`)

**1. Overview**
- **Purpose & Business Use Case:** Mock OCR endpoint jo hardcoded sample vendor `Acme Corp` aur randomized `INV-XXXX` bill line items return karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/bills/ocr`
- **Module, Handler & Source:** `Books - bill` | `processBillOCR` (`src/domains/inventory/controllers/billController.ts:L236-253`) | `src/domains/books/routes/billRoutes.ts:13 (mount app.ts:664)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-bills') (`app.ts:664`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-bills') (`app.ts:664`) -> `processBillOCR`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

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
    "vendorName": "Acme Corp",
    "billNumber": "INV-4210",
    "amount": 1500,
    "lineItems": [
      {
        "name": "Scanned Item 1",
        "quantity": 10,
        "rate": 100,
        "amount": 1000
      }
    ]
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Hardcoded Mock Object` | Bill or mock OCR output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Requires Books auth/feature gate, ignores request body, returns static mock OCR object (`billController.ts:238-249`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as processBillOCR
    participant DB as MongoDB (bills)
    C->>Ctrl: POST /api/v1/books/purchases/bills/ocr
    Ctrl-->>C: 200 hardcoded mock OCR
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Hardcoded mock endpoint (no file upload/OCR parsing).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/bills/ocr" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/billController.ts:236-253`):** Stubbed mock OCR response; no uploaded file processed.

---

### API-0197: List Vendor Bills (`GET /api/v1/books/purchases/bills`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Bill` `getBills` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/bills`
- **Module, Handler & Source:** `Books - bill` | `getBills` (`src/domains/inventory/controllers/billController.ts:L134-160`) | `src/domains/books/routes/billRoutes.ts:15 (mount app.ts:664)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-bills') (`app.ts:664`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-bills') (`app.ts:664`) -> `getBills`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `status` | `string` | No | `None` | Optional `filter.status` (`L137`) | `Open` | Filter bills by status. |
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `Bill[]` | No | `Bill (`bills`)` | Bill or mock OCR output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Bill.getBills`.
2. Returns formatted JSON response (`updateBill` resubmits approval if `status` transitions to `Pending Approval`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBills
    participant DB as MongoDB (bills)
    C->>Ctrl: GET /api/v1/books/purchases/bills
    Ctrl->>DB: Bill.getBills
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bills (`Bill`)` | `getBills` | `buildTenantFilter(req)` | `{ orgId: 1, billNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Unique `{ orgId: 1, billNumber: 1 }` prevents duplicates; `updateBill`/`deleteBill` do not reverse prior GL/stock postings.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/bills" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/billController.ts:L134-160`):** Controller catch block converts DB errors to HTTP `400`.

---

### API-0198: Create Vendor Bill (`POST /api/v1/books/purchases/bills`)

**1. Overview**
- **Purpose & Business Use Case:** Vendor Bill create karta hai, `bills` ApprovalWorkflow check karta hai, aur non-Draft/Approved hone par `BILL_CREATED` event + `PostingEngine("BILL_APPROVED")` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/bills`
- **Module, Handler & Source:** `Books - bill` | `createBill` (`src/domains/inventory/controllers/billController.ts:L12-132`) | `src/domains/books/routes/billRoutes.ts:16 (mount app.ts:664)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-bills') (`app.ts:664`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-bills') (`app.ts:664`) -> `createBill`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `vendorId / vendor` | `string (ObjectId)` | Yes | No | `None` | Ref `Vendor` | Supplier ID. |
| `billNumber` | `string` | No | No | `Auto `BILL-<ts>`` | Unique `{ orgId: 1, billNumber: 1 }` | Bill number. |
| `lineItems / items` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Default account `"Cost of Goods Sold"` | Billed lines. |
| `totalAmount / total` | `number` | Yes | No | `subTotal` | Evaluates `bills` approval rule | Grand total. |
| `status` | `string` | No | No | `"Open"` | Enum `["Draft", "Pending Approval", "Open", "Partially Paid", "Paid", "Void"]` | Bill status. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "billNumber": "BILL-0021",
  "status": "Open",
  "lineItems": [
    {
      "itemId": "<ITEM_ID>",
      "account": "Inventory Asset",
      "quantity": 5,
      "rate": 200,
      "amount": 1000
    }
  ],
  "subTotal": 1000,
  "totalAmount": 1000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "totalAmount": 1000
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
    "_id": "66f1bill...",
    "billNumber": "BILL-0021",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Bill (`bills`)` | Bill or mock OCR output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Resolves org/user/role, evaluates `bills` approval rule, creates `Bill`.
2. When non-Draft approved, emits `BILL_CREATED` EventBus event and posts AP/Expense/Input-Tax GL via `PostingEngine("BILL_APPROVED")`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createBill
    participant DB as MongoDB (bills)
    C->>Ctrl: POST /api/v1/books/purchases/bills
    Ctrl->>DB: Bill.createBill
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bills (`Bill`)` | `createBill` | `buildTenantFilter(req)` | `{ orgId: 1, billNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
Emits `EventBus("BILL_CREATED")` (`stockListeners` increments stock!) & posts `PostingEngine("BILL_APPROVED")`.

**12. Security and Performance**
Unique `{ orgId: 1, billNumber: 1 }` prevents duplicates; `updateBill`/`deleteBill` do not reverse prior GL/stock postings.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/bills" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/billController.ts:L12-132`):** Controller catch block converts DB errors to HTTP `400`.

---

### API-0199: Get Bill by ID (`GET /api/v1/books/purchases/bills/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Bill` `getBillById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/bills/:id`
- **Module, Handler & Source:** `Books - bill` | `getBillById` (`src/domains/inventory/controllers/billController.ts:L162-180`) | `src/domains/books/routes/billRoutes.ts:19 (mount app.ts:664)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-bills') (`app.ts:664`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-bills') (`app.ts:664`) -> `getBillById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1bill...",
    "billNumber": "BILL-0021",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Bill (`bills`)` | Bill or mock OCR output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid bill ID` | Non-ObjectId `:id` (`L165`). |
| `404` | None | `Bill not found` | Bill missing (`L174`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Bill.getBillById`.
2. Returns formatted JSON response (`updateBill` resubmits approval if `status` transitions to `Pending Approval`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBillById
    participant DB as MongoDB (bills)
    C->>Ctrl: GET /api/v1/books/purchases/bills/:id
    Ctrl->>DB: Bill.getBillById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bills (`Bill`)` | `getBillById` | `buildTenantFilter(req)` | `{ orgId: 1, billNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Unique `{ orgId: 1, billNumber: 1 }` prevents duplicates; `updateBill`/`deleteBill` do not reverse prior GL/stock postings.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/bills/<BILL_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/billController.ts:L162-180`):** Controller catch block converts DB errors to HTTP `400`.

---

### API-0200: Update Vendor Bill (`PUT /api/v1/books/purchases/bills/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Bill` `updateBill` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/bills/:id`
- **Module, Handler & Source:** `Books - bill` | `updateBill` (`src/domains/inventory/controllers/billController.ts:L182-220`) | `src/domains/books/routes/billRoutes.ts:20 (mount app.ts:664)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-bills') (`app.ts:664`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-bills') (`app.ts:664`) -> `updateBill`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `vendorId / vendor` | `string (ObjectId)` | No | No | `None` | Ref `Vendor` | Supplier ID. |
| `billNumber` | `string` | No | No | `Auto `BILL-<ts>`` | Unique `{ orgId: 1, billNumber: 1 }` | Bill number. |
| `lineItems / items` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Default account `"Cost of Goods Sold"` | Billed lines. |
| `totalAmount / total` | `number` | No | No | `subTotal` | Evaluates `bills` approval rule | Grand total. |
| `status` | `string` | No | No | `"Open"` | Enum `["Draft", "Pending Approval", "Open", "Partially Paid", "Paid", "Void"]` | Bill status. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "billNumber": "BILL-0021",
  "status": "Open",
  "lineItems": [
    {
      "itemId": "<ITEM_ID>",
      "account": "Inventory Asset",
      "quantity": 5,
      "rate": 200,
      "amount": 1000
    }
  ],
  "subTotal": 1000,
  "totalAmount": 1000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "totalAmount": 1000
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
    "_id": "66f1bill...",
    "billNumber": "BILL-0021",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Bill (`bills`)` | Bill or mock OCR output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Bill not found` | Bill missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Bill.updateBill`.
2. Returns formatted JSON response (`updateBill` resubmits approval if `status` transitions to `Pending Approval`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateBill
    participant DB as MongoDB (bills)
    C->>Ctrl: PUT /api/v1/books/purchases/bills/:id
    Ctrl->>DB: Bill.updateBill
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bills (`Bill`)` | `updateBill` | `buildTenantFilter(req)` | `{ orgId: 1, billNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
May submit `ApprovalRequest`.

**12. Security and Performance**
`Bill.findById(req.params.id)` at `L185` checks pre-update state without `tenantFilter` before scoped `findOneAndUpdate`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/bills/<BILL_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/billController.ts:L182-220`):** Controller catch block converts DB errors to HTTP `400`.

---

### API-0201: Delete Vendor Bill (`DELETE /api/v1/books/purchases/bills/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Bill` `deleteBill` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/bills/:id`
- **Module, Handler & Source:** `Books - bill` | `deleteBill` (`src/domains/inventory/controllers/billController.ts:L221-232`) | `src/domains/books/routes/billRoutes.ts:21 (mount app.ts:664)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-bills') (`app.ts:664`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-bills') (`app.ts:664`) -> `deleteBill`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `object` | No | `Bill (`bills`)` | Bill or mock OCR output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Bill not found` | Bill missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `Bill.deleteBill`.
2. Returns formatted JSON response (`updateBill` resubmits approval if `status` transitions to `Pending Approval`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteBill
    participant DB as MongoDB (bills)
    C->>Ctrl: DELETE /api/v1/books/purchases/bills/:id
    Ctrl->>DB: Bill.deleteBill
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bills (`Bill`)` | `deleteBill` | `buildTenantFilter(req)` | `{ orgId: 1, billNumber: 1 }` (unique) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Unique `{ orgId: 1, billNumber: 1 }` prevents duplicates; `updateBill`/`deleteBill` do not reverse prior GL/stock postings.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/bills/<BILL_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/inventory/controllers/billController.ts:L221-232`):** Deleting a bill does not reverse `PostingEngine` GL entries or stock.

---

### API-0202: List Recurring Bills (`GET /api/v1/books/purchases/recurring-bills`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringBill` vendor billing profile `getRecurringBills` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/recurring-bills`
- **Module, Handler & Source:** `Books - recurringBill` | `getRecurringBills` (`src/domains/inventory/controllers/recurringBillController.ts:L37-62`) | `src/domains/books/routes/recurringBillRoutes.ts:12 (mount app.ts:665)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`) -> `getRecurringBills`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `RecurringBill[]` | No | `RecurringBill (`recurringbills`)` | Recurring bill record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringBillController.ts:6`) and runs `RecurringBill.find`.
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringBills
    participant DB as MongoDB (recurringbills)
    C->>Ctrl: GET /api/v1/books/purchases/recurring-bills
    Ctrl->>DB: RecurringBill.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringbills` | `find` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no backend cron auto-generates Bills from RecurringBill).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server scheduler executes recurring generation.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/recurring-bills" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/recurringBillController.ts:L37-62`):** Lacks a backend scheduled job to materialize recurring bills.

---

### API-0203: Create Recurring Bill (`POST /api/v1/books/purchases/recurring-bills`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringBill` vendor billing profile `createRecurringBill` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/recurring-bills`
- **Module, Handler & Source:** `Books - recurringBill` | `createRecurringBill` (`src/domains/inventory/controllers/recurringBillController.ts:L22-36`) | `src/domains/books/routes/recurringBillRoutes.ts:13 (mount app.ts:665)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`) -> `createRecurringBill`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `profileName` | `string` | Yes | No | `None` | Schema `required: true` | Recurring bill title. |
| `repeatEvery` | `string` | Yes | No | `None` | Schema `required: true` | Billing interval. |
| `vendorId / vendor` | `string (ObjectId)` | No | Yes | `None` | Ref `Vendor` | Vendor ID. |
| `lineItems` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Items | Bill line items. |
| `subTotal / total` | `number` | Yes | No | `0` | Numbers | Subtotal and total. |
| `status` | `string` | No | No | `"Active"` | Enum `["Active", "Stopped", "Expired"]` | Profile state. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "Monthly Fiber Lease",
  "repeatEvery": "1 month",
  "vendorId": "<VENDOR_ID>",
  "subTotal": 3000,
  "total": 3000,
  "status": "Active"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Monthly Lease",
  "repeatEvery": "1 month",
  "subTotal": 3000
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
    "_id": "66f1rb...",
    "profileName": "Monthly Fiber Lease",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringBill (`recurringbills`)` | Recurring bill record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringBillController.ts:6`) and runs `RecurringBill.create`.
2. Returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createRecurringBill
    participant DB as MongoDB (recurringbills)
    C->>Ctrl: POST /api/v1/books/purchases/recurring-bills
    Ctrl->>DB: RecurringBill.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringbills` | `create` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no backend cron auto-generates Bills from RecurringBill).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server scheduler executes recurring generation.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/recurring-bills" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/recurringBillController.ts:L22-36`):** Lacks a backend scheduled job to materialize recurring bills.

---

### API-0204: Get Recurring Bill by ID (`GET /api/v1/books/purchases/recurring-bills/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringBill` vendor billing profile `getRecurringBillById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/recurring-bills/:id`
- **Module, Handler & Source:** `Books - recurringBill` | `getRecurringBillById` (`src/domains/inventory/controllers/recurringBillController.ts:L63-86`) | `src/domains/books/routes/recurringBillRoutes.ts:16 (mount app.ts:665)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`) -> `getRecurringBillById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1rb...",
    "profileName": "Monthly Fiber Lease",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringBill (`recurringbills`)` | Recurring bill record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Bill not found` | Profile missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringBillController.ts:6`) and runs `RecurringBill.findOne`.
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringBillById
    participant DB as MongoDB (recurringbills)
    C->>Ctrl: GET /api/v1/books/purchases/recurring-bills/:id
    Ctrl->>DB: RecurringBill.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringbills` | `findOne` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no backend cron auto-generates Bills from RecurringBill).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server scheduler executes recurring generation.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/recurring-bills/<RB_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/recurringBillController.ts:L63-86`):** Lacks a backend scheduled job to materialize recurring bills.

---

### API-0205: Update Recurring Bill (`PUT /api/v1/books/purchases/recurring-bills/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringBill` vendor billing profile `updateRecurringBill` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/recurring-bills/:id`
- **Module, Handler & Source:** `Books - recurringBill` | `updateRecurringBill` (`src/domains/inventory/controllers/recurringBillController.ts:L87-102`) | `src/domains/books/routes/recurringBillRoutes.ts:17 (mount app.ts:665)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`) -> `updateRecurringBill`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `profileName` | `string` | No | No | `None` | Schema `required: true` | Recurring bill title. |
| `repeatEvery` | `string` | No | No | `None` | Schema `required: true` | Billing interval. |
| `vendorId / vendor` | `string (ObjectId)` | No | Yes | `None` | Ref `Vendor` | Vendor ID. |
| `lineItems` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Items | Bill line items. |
| `subTotal / total` | `number` | No | No | `0` | Numbers | Subtotal and total. |
| `status` | `string` | No | No | `"Active"` | Enum `["Active", "Stopped", "Expired"]` | Profile state. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "Monthly Fiber Lease",
  "repeatEvery": "1 month",
  "vendorId": "<VENDOR_ID>",
  "subTotal": 3000,
  "total": 3000,
  "status": "Active"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Monthly Lease",
  "repeatEvery": "1 month",
  "subTotal": 3000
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
    "_id": "66f1rb...",
    "profileName": "Monthly Fiber Lease",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringBill (`recurringbills`)` | Recurring bill record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Bill not found` | Profile missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringBillController.ts:6`) and runs `RecurringBill.findOneAndUpdate`.
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateRecurringBill
    participant DB as MongoDB (recurringbills)
    C->>Ctrl: PUT /api/v1/books/purchases/recurring-bills/:id
    Ctrl->>DB: RecurringBill.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringbills` | `findOneAndUpdate` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no backend cron auto-generates Bills from RecurringBill).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server scheduler executes recurring generation.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/recurring-bills/<RB_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/recurringBillController.ts:L87-102`):** Lacks a backend scheduled job to materialize recurring bills.

---

### API-0206: Delete Recurring Bill (`DELETE /api/v1/books/purchases/recurring-bills/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringBill` vendor billing profile `deleteRecurringBill` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/recurring-bills/:id`
- **Module, Handler & Source:** `Books - recurringBill` | `deleteRecurringBill` (`src/domains/inventory/controllers/recurringBillController.ts:L103-118`) | `src/domains/books/routes/recurringBillRoutes.ts:18 (mount app.ts:665)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-recurring-bills') (`app.ts:665`) -> `deleteRecurringBill`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
  "message": "Recurring Bill deleted successfully",
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringBill (`recurringbills`)` | Recurring bill record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Recurring Bill not found` | Profile missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `getTenantFilter(req)` (`recurringBillController.ts:6`) and runs `RecurringBill.findOneAndDelete`.
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteRecurringBill
    participant DB as MongoDB (recurringbills)
    C->>Ctrl: DELETE /api/v1/books/purchases/recurring-bills/:id
    Ctrl->>DB: RecurringBill.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringbills` | `findOneAndDelete` | `getTenantFilter(req)` | None declared | None |

**11. Side Effects and Dependencies**
None (no backend cron auto-generates Bills from RecurringBill).

**12. Security and Performance**
Tenant-scoped via `getTenantFilter`; no server scheduler executes recurring generation.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/recurring-bills/<RB_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/inventory/controllers/recurringBillController.ts:L103-118`):** Lacks a backend scheduled job to materialize recurring bills.

---

### API-0207: List Payments Made (`GET /api/v1/books/purchases/payments-made`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentMade` `getPaymentsMade` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/payments-made`
- **Module, Handler & Source:** `Books - paymentMade` | `getPaymentsMade` (`src/domains/books/controllers/paymentMadeController.ts:L115-125`) | `src/domains/books/routes/paymentMadeRoutes.ts:14 (mount app.ts:666)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-payments-made') (`app.ts:666`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-payments-made') (`app.ts:666`) -> `getPaymentsMade`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `PaymentMade[]` | No | `PaymentMade (`paymentsmade`)` | Payment voucher record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature("accounts-purchases-payments-made")` (`app.ts:666`).
2. Applies `buildTenantFilter(req)` and executes `getPaymentsMade` on `paymentsmade`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPaymentsMade
    participant DB as MongoDB (paymentsmade)
    C->>Ctrl: GET /api/v1/books/purchases/payments-made
    Ctrl->>DB: getPaymentsMade
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade` | `getPaymentsMade` | `buildTenantFilter(req)` | Scan (`PaymentMade.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None (`sendRemittanceAdvice` toggles DB flag without calling `emailService`).

**12. Security and Performance**
Defaults `paidThrough` to `"Chase Business Checking"` (`L42`); deleting/updating does not revert `Bill.balanceDue` or `LedgerService`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/payments-made" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/paymentMadeController.ts:L115-125`):** Default `"Chase Business Checking"` string and no `PaymentMade` indexes.

---

### API-0208: Record Vendor Payment Made (`POST /api/v1/books/purchases/payments-made`)

**1. Overview**
- **Purpose & Business Use Case:** Vendor payment (`PMT-XXXXX`) record karta hai, `payments_made` Approval Rule check karta hai, aur `Closed` hone par `PostingEngine("PAYMENT_MADE")` GL + linked `Bill.balanceDue` reduce karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/payments-made`
- **Module, Handler & Source:** `Books - paymentMade` | `createPaymentMade` (`src/domains/books/controllers/paymentMadeController.ts:L9-113`) | `src/domains/books/routes/paymentMadeRoutes.ts:15 (mount app.ts:666)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-payments-made') (`app.ts:666`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-payments-made') (`app.ts:666`) -> `createPaymentMade`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `vendorId / vendor` | `string (ObjectId)` | Yes | No | `None` | Ref `Vendor` | Supplier ID. |
| `amount` | `number` | Yes | No | `None` | Evaluates `payments_made` approval threshold | Disbursed amount. |
| `paymentDate` | `string (ISO Date)` | Yes | No | `None` | Date | Payment date. |
| `paymentMode` | `string` | Yes | No | `None` | String | NEFT/RTGS/UPI/Cheque. |
| `paidThrough / paidThroughAccountId` | `string` | No | No | `"Chase Business Checking"` | String | Source bank account. |
| `bills` | `Array<{ billId | bill, amountApplied | amount }>` | No | No | `[]` | Reduces `Bill.balanceDue` & marks `"Paid"` if `0` | Applied vendor bills. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "amount": 1000,
  "paymentDate": "2026-11-26",
  "paymentMode": "NEFT",
  "paidThrough": "HDFC Current",
  "bills": [
    {
      "billId": "<BILL_ID>",
      "amountApplied": 1000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "amount": 1000,
  "paymentDate": "2026-11-26",
  "paymentMode": "NEFT"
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
    "_id": "66f1pm...",
    "paymentNumber": "PMT-00001",
    "disbursementStatus": "Processed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentMade (`paymentsmade`)` | Payment voucher record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature("accounts-purchases-payments-made")` (`app.ts:666`).
2. Generates `PMT-XXXXX` (`L14-17`), evaluates `payments_made` approval threshold, saves `PaymentMade`. Submits `ApprovalRequest` if Pending, else fires `PostingEngine("PAYMENT_MADE")` and decrements `Bill.balanceDue`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createPaymentMade
    participant DB as MongoDB (paymentsmade)
    C->>Ctrl: POST /api/v1/books/purchases/payments-made
    Ctrl->>DB: createPaymentMade
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade, bills` | `createPaymentMade` | `buildTenantFilter(req)` | Scan (`PaymentMade.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
Submits `ApprovalRequest` or posts `AP` Dr / `Bank` & `TDS` Cr via `PostingEngine("PAYMENT_MADE")` and updates `Bill.balanceDue`.

**12. Security and Performance**
Defaults `paidThrough` to `"Chase Business Checking"` (`L42`); deleting/updating does not revert `Bill.balanceDue` or `LedgerService`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/payments-made" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/paymentMadeController.ts:L9-113`):** Default `"Chase Business Checking"` string and no `PaymentMade` indexes.

---

### API-0209: Mark Payment Disbursement Processed (`POST /api/v1/books/purchases/payments-made/:id/disburse`)

**1. Overview**
- **Purpose & Business Use Case:** `PaymentMade.disbursementStatus` ko `"Processed"` mark karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/payments-made/:id/disburse`
- **Module, Handler & Source:** `Books - paymentMade` | `processDisbursement` (`src/domains/books/controllers/paymentMadeController.ts:L175-185`) | `src/domains/books/routes/paymentMadeRoutes.ts:18 (mount app.ts:666)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-payments-made') (`app.ts:666`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-payments-made') (`app.ts:666`) -> `processDisbursement`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
    "_id": "66f1pm...",
    "paymentNumber": "PMT-00001",
    "disbursementStatus": "Processed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentMade (`paymentsmade`)` | Payment voucher record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Payment missing (`L180/193`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature("accounts-purchases-payments-made")` (`app.ts:666`).
2. Applies `buildTenantFilter(req)` and executes `processDisbursement` on `paymentsmade`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as processDisbursement
    participant DB as MongoDB (paymentsmade)
    C->>Ctrl: POST /api/v1/books/purchases/payments-made/:id/disburse
    Ctrl->>DB: processDisbursement
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade` | `processDisbursement` | `buildTenantFilter(req)` | Scan (`PaymentMade.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None (`sendRemittanceAdvice` toggles DB flag without calling `emailService`).

**12. Security and Performance**
Defaults `paidThrough` to `"Chase Business Checking"` (`L42`); deleting/updating does not revert `Bill.balanceDue` or `LedgerService`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/payments-made/<PM_ID>/disburse" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/paymentMadeController.ts:L175-185`):** Default `"Chase Business Checking"` string and no `PaymentMade` indexes.

---

### API-0210: Mark Remittance Advice Sent (`POST /api/v1/books/purchases/payments-made/:id/remittance`)

**1. Overview**
- **Purpose & Business Use Case:** `PaymentMade.remittanceAdviceSent = true` set karta hai (note: koii real email send nahi hota controller mein!).
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/payments-made/:id/remittance`
- **Module, Handler & Source:** `Books - paymentMade` | `sendRemittanceAdvice` (`src/domains/books/controllers/paymentMadeController.ts:L188-198`) | `src/domains/books/routes/paymentMadeRoutes.ts:19 (mount app.ts:666)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-payments-made') (`app.ts:666`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-payments-made') (`app.ts:666`) -> `sendRemittanceAdvice`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
  "message": "Remittance advice sent to vendor",
  "data": {
    "_id": "66f1pm...",
    "remittanceAdviceSent": true
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentMade (`paymentsmade`)` | Payment voucher record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Payment missing (`L180/193`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature("accounts-purchases-payments-made")` (`app.ts:666`).
2. Applies `buildTenantFilter(req)` and executes `sendRemittanceAdvice` on `paymentsmade`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as sendRemittanceAdvice
    participant DB as MongoDB (paymentsmade)
    C->>Ctrl: POST /api/v1/books/purchases/payments-made/:id/remittance
    Ctrl->>DB: sendRemittanceAdvice
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade` | `sendRemittanceAdvice` | `buildTenantFilter(req)` | Scan (`PaymentMade.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None (`sendRemittanceAdvice` toggles DB flag without calling `emailService`).

**12. Security and Performance**
Defaults `paidThrough` to `"Chase Business Checking"` (`L42`); deleting/updating does not revert `Bill.balanceDue` or `LedgerService`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/payments-made/<PM_ID>/remittance" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/paymentMadeController.ts:188-198`):** Sets `remittanceAdviceSent = true` in DB without sending any actual email.

---

### API-0211: Get Payment Made by ID (`GET /api/v1/books/purchases/payments-made/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentMade` `getPaymentMadeById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/payments-made/:id`
- **Module, Handler & Source:** `Books - paymentMade` | `getPaymentMadeById` (`src/domains/books/controllers/paymentMadeController.ts:L127-141`) | `src/domains/books/routes/paymentMadeRoutes.ts:21 (mount app.ts:666)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-payments-made') (`app.ts:666`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-payments-made') (`app.ts:666`) -> `getPaymentMadeById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1pm...",
    "paymentNumber": "PMT-00001",
    "disbursementStatus": "Processed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentMade (`paymentsmade`)` | Payment voucher record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Payment not found` | Payment missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature("accounts-purchases-payments-made")` (`app.ts:666`).
2. Applies `buildTenantFilter(req)` and executes `getPaymentMadeById` on `paymentsmade`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPaymentMadeById
    participant DB as MongoDB (paymentsmade)
    C->>Ctrl: GET /api/v1/books/purchases/payments-made/:id
    Ctrl->>DB: getPaymentMadeById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade` | `getPaymentMadeById` | `buildTenantFilter(req)` | Scan (`PaymentMade.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None (`sendRemittanceAdvice` toggles DB flag without calling `emailService`).

**12. Security and Performance**
Defaults `paidThrough` to `"Chase Business Checking"` (`L42`); deleting/updating does not revert `Bill.balanceDue` or `LedgerService`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/payments-made/<PM_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/paymentMadeController.ts:L127-141`):** Default `"Chase Business Checking"` string and no `PaymentMade` indexes.

---

### API-0212: Update Payment Made (`PUT /api/v1/books/purchases/payments-made/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentMade` `updatePaymentMade` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/payments-made/:id`
- **Module, Handler & Source:** `Books - paymentMade` | `updatePaymentMade` (`src/domains/books/controllers/paymentMadeController.ts:L143-158`) | `src/domains/books/routes/paymentMadeRoutes.ts:22 (mount app.ts:666)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-payments-made') (`app.ts:666`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-payments-made') (`app.ts:666`) -> `updatePaymentMade`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `vendorId / vendor` | `string (ObjectId)` | No | No | `None` | Ref `Vendor` | Supplier ID. |
| `amount` | `number` | No | No | `None` | Evaluates `payments_made` approval threshold | Disbursed amount. |
| `paymentDate` | `string (ISO Date)` | No | No | `None` | Date | Payment date. |
| `paymentMode` | `string` | No | No | `None` | String | NEFT/RTGS/UPI/Cheque. |
| `paidThrough / paidThroughAccountId` | `string` | No | No | `"Chase Business Checking"` | String | Source bank account. |
| `bills` | `Array<{ billId | bill, amountApplied | amount }>` | No | No | `[]` | Reduces `Bill.balanceDue` & marks `"Paid"` if `0` | Applied vendor bills. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "amount": 1000,
  "paymentDate": "2026-11-26",
  "paymentMode": "NEFT",
  "paidThrough": "HDFC Current",
  "bills": [
    {
      "billId": "<BILL_ID>",
      "amountApplied": 1000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "amount": 1000,
  "paymentDate": "2026-11-26",
  "paymentMode": "NEFT"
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
    "_id": "66f1pm...",
    "paymentNumber": "PMT-00001",
    "disbursementStatus": "Processed"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `PaymentMade (`paymentsmade`)` | Payment voucher record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Payment not found` | Payment missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature("accounts-purchases-payments-made")` (`app.ts:666`).
2. Applies `buildTenantFilter(req)` and executes `updatePaymentMade` on `paymentsmade`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updatePaymentMade
    participant DB as MongoDB (paymentsmade)
    C->>Ctrl: PUT /api/v1/books/purchases/payments-made/:id
    Ctrl->>DB: updatePaymentMade
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade` | `updatePaymentMade` | `buildTenantFilter(req)` | Scan (`PaymentMade.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None (`sendRemittanceAdvice` toggles DB flag without calling `emailService`).

**12. Security and Performance**
Defaults `paidThrough` to `"Chase Business Checking"` (`L42`); deleting/updating does not revert `Bill.balanceDue` or `LedgerService`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/payments-made/<PM_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/paymentMadeController.ts:L143-158`):** Default `"Chase Business Checking"` string and no `PaymentMade` indexes.

---

### API-0213: Delete Payment Made (`DELETE /api/v1/books/purchases/payments-made/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `PaymentMade` `deletePaymentMade` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/payments-made/:id`
- **Module, Handler & Source:** `Books - paymentMade` | `deletePaymentMade` (`src/domains/books/controllers/paymentMadeController.ts:L160-173`) | `src/domains/books/routes/paymentMadeRoutes.ts:23 (mount app.ts:666)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-payments-made') (`app.ts:666`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-payments-made') (`app.ts:666`) -> `deletePaymentMade`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `object` | No | `PaymentMade (`paymentsmade`)` | Payment voucher record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Payment not found` | Payment missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Passes Books gate + `requireFeature("accounts-purchases-payments-made")` (`app.ts:666`).
2. Applies `buildTenantFilter(req)` and executes `deletePaymentMade` on `paymentsmade`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deletePaymentMade
    participant DB as MongoDB (paymentsmade)
    C->>Ctrl: DELETE /api/v1/books/purchases/payments-made/:id
    Ctrl->>DB: deletePaymentMade
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade` | `deletePaymentMade` | `buildTenantFilter(req)` | Scan (`PaymentMade.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None (`sendRemittanceAdvice` toggles DB flag without calling `emailService`).

**12. Security and Performance**
Defaults `paidThrough` to `"Chase Business Checking"` (`L42`); deleting/updating does not revert `Bill.balanceDue` or `LedgerService`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/payments-made/<PM_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/paymentMadeController.ts:L160-173`):** Default `"Chase Business Checking"` string and no `PaymentMade` indexes.

---

### API-0214: List Mileage Expenses (Global Leak!) (`GET /api/v1/books/purchases/mileage`)

**1. Overview**
- **Purpose & Business Use Case:** Employee/Vehicle mileage reimbursement expense (`MileageExpense`) list endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/mileage`
- **Module, Handler & Source:** `Books - mileageExpense` | `getMileageExpenses` (`src/domains/books/controllers/mileageExpenseController.ts:L13-23`) | `src/domains/books/routes/mileageExpenseRoutes.ts:12 (mount app.ts:667)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-mileage') (`app.ts:667`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-mileage') (`app.ts:667`) -> `getMileageExpenses`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `MileageExpense[]` | No | `MileageExpense` | Mileage record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Executes `MileageExpense.find` (`mileageExpenseController.ts:L13-23`) with ZERO `buildTenantFilter(req)` or `orgId` stamping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getMileageExpenses
    participant DB as MongoDB (mileageexpenses)
    C->>Ctrl: GET /api/v1/books/purchases/mileage
    Ctrl->>DB: MileageExpense.find (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `mileageexpenses` | `find` | NONE (unscoped globally!) | None declared | None |

**11. Side Effects and Dependencies**
None (unlike `createExpense`, does NOT trigger `ApprovalWorkflowService` or `PostingEngine`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`mileageExpenseController.ts:4-64`):** Neither injects `orgId` on create nor scopes queries/mutations by tenant.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/mileage" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/mileageExpenseController.ts:L13-23`):** Missing tenant isolation across all 5 endpoints.

---

### API-0215: Create Mileage Expense (`POST /api/v1/books/purchases/mileage`)

**1. Overview**
- **Purpose & Business Use Case:** Employee/Vehicle mileage reimbursement expense (`MileageExpense`) create endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/mileage`
- **Module, Handler & Source:** `Books - mileageExpense` | `createMileageExpense` (`src/domains/books/controllers/mileageExpenseController.ts:L4-11`) | `src/domains/books/routes/mileageExpenseRoutes.ts:13 (mount app.ts:667)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-mileage') (`app.ts:667`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-mileage') (`app.ts:667`) -> `createMileageExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `date` | `string (ISO Date)` | Yes | No | `None` | Date | Trip date. |
| `distance` | `number` | Yes | No | `None` | Number | Distance travelled. |
| `rate` | `number` | Yes | No | `None` | Number | Per-unit reimbursement rate. |
| `unit` | `string` | No | No | `"km"` | Enum `["km", "mile"]` | Distance unit. |
| `amount` | `number` | Yes | No | `None` | Number | Total reimbursement. |
| `expenseAccount / paidThrough` | `string` | Yes | No | `None` | Strings | Accounting accounts. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "distance": 120,
  "rate": 12,
  "unit": "km",
  "amount": 1440,
  "expenseAccount": "Travel Expense",
  "paidThrough": "Petty Cash",
  "employee": "Rohan Sharma"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "distance": 50,
  "rate": 10,
  "amount": 500,
  "expenseAccount": "Travel",
  "paidThrough": "Cash"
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
    "_id": "66f1ml...",
    "distance": 120,
    "amount": 1440
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `MileageExpense | {}` | No | `MileageExpense` | Mileage record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Executes `MileageExpense.create` (`mileageExpenseController.ts:L4-11`) with ZERO `buildTenantFilter(req)` or `orgId` stamping!
2. Returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createMileageExpense
    participant DB as MongoDB (mileageexpenses)
    C->>Ctrl: POST /api/v1/books/purchases/mileage
    Ctrl->>DB: MileageExpense.create (NO orgId filter!)
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `mileageexpenses` | `create` | NONE (unscoped globally!) | None declared | None |

**11. Side Effects and Dependencies**
None (unlike `createExpense`, does NOT trigger `ApprovalWorkflowService` or `PostingEngine`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`mileageExpenseController.ts:4-64`):** Neither injects `orgId` on create nor scopes queries/mutations by tenant.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/mileage" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/mileageExpenseController.ts:L4-11`):** Missing tenant isolation across all 5 endpoints.

---

### API-0216: Get Mileage Expense by ID (`GET /api/v1/books/purchases/mileage/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Employee/Vehicle mileage reimbursement expense (`MileageExpense`) fetch endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/mileage/:id`
- **Module, Handler & Source:** `Books - mileageExpense` | `getMileageExpenseById` (`src/domains/books/controllers/mileageExpenseController.ts:L25-37`) | `src/domains/books/routes/mileageExpenseRoutes.ts:16 (mount app.ts:667)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-mileage') (`app.ts:667`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-mileage') (`app.ts:667`) -> `getMileageExpenseById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1ml...",
    "distance": 120,
    "amount": 1440
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `MileageExpense | {}` | No | `MileageExpense` | Mileage record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Mileage Expense not found` | Record missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Executes `MileageExpense.findById` (`mileageExpenseController.ts:L25-37`) with ZERO `buildTenantFilter(req)` or `orgId` stamping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getMileageExpenseById
    participant DB as MongoDB (mileageexpenses)
    C->>Ctrl: GET /api/v1/books/purchases/mileage/:id
    Ctrl->>DB: MileageExpense.findById (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `mileageexpenses` | `findById` | NONE (unscoped globally!) | None declared | None |

**11. Side Effects and Dependencies**
None (unlike `createExpense`, does NOT trigger `ApprovalWorkflowService` or `PostingEngine`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`mileageExpenseController.ts:4-64`):** Neither injects `orgId` on create nor scopes queries/mutations by tenant.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/mileage/<ML_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/mileageExpenseController.ts:L25-37`):** Missing tenant isolation across all 5 endpoints.

---

### API-0217: Update Mileage Expense (`PUT /api/v1/books/purchases/mileage/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Employee/Vehicle mileage reimbursement expense (`MileageExpense`) update endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/mileage/:id`
- **Module, Handler & Source:** `Books - mileageExpense` | `updateMileageExpense` (`src/domains/books/controllers/mileageExpenseController.ts:L39-52`) | `src/domains/books/routes/mileageExpenseRoutes.ts:17 (mount app.ts:667)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-mileage') (`app.ts:667`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-mileage') (`app.ts:667`) -> `updateMileageExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `date` | `string (ISO Date)` | No | No | `None` | Date | Trip date. |
| `distance` | `number` | No | No | `None` | Number | Distance travelled. |
| `rate` | `number` | No | No | `None` | Number | Per-unit reimbursement rate. |
| `unit` | `string` | No | No | `"km"` | Enum `["km", "mile"]` | Distance unit. |
| `amount` | `number` | No | No | `None` | Number | Total reimbursement. |
| `expenseAccount / paidThrough` | `string` | No | No | `None` | Strings | Accounting accounts. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "distance": 120,
  "rate": 12,
  "unit": "km",
  "amount": 1440,
  "expenseAccount": "Travel Expense",
  "paidThrough": "Petty Cash",
  "employee": "Rohan Sharma"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "distance": 50,
  "rate": 10,
  "amount": 500,
  "expenseAccount": "Travel",
  "paidThrough": "Cash"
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
    "_id": "66f1ml...",
    "distance": 120,
    "amount": 1440
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `MileageExpense | {}` | No | `MileageExpense` | Mileage record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Mileage Expense not found` | Record missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Executes `MileageExpense.findByIdAndUpdate` (`mileageExpenseController.ts:L39-52`) with ZERO `buildTenantFilter(req)` or `orgId` stamping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateMileageExpense
    participant DB as MongoDB (mileageexpenses)
    C->>Ctrl: PUT /api/v1/books/purchases/mileage/:id
    Ctrl->>DB: MileageExpense.findByIdAndUpdate (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `mileageexpenses` | `findByIdAndUpdate` | NONE (unscoped globally!) | None declared | None |

**11. Side Effects and Dependencies**
None (unlike `createExpense`, does NOT trigger `ApprovalWorkflowService` or `PostingEngine`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`mileageExpenseController.ts:4-64`):** Neither injects `orgId` on create nor scopes queries/mutations by tenant.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/mileage/<ML_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/mileageExpenseController.ts:L39-52`):** Missing tenant isolation across all 5 endpoints.

---

### API-0218: Delete Mileage Expense (`DELETE /api/v1/books/purchases/mileage/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Employee/Vehicle mileage reimbursement expense (`MileageExpense`) delete endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/mileage/:id`
- **Module, Handler & Source:** `Books - mileageExpense` | `deleteMileageExpense` (`src/domains/books/controllers/mileageExpenseController.ts:L54-64`) | `src/domains/books/routes/mileageExpenseRoutes.ts:18 (mount app.ts:667)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`), and requireFeature('accounts-purchases-mileage') (`app.ts:667`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> requireFeature('accounts-purchases-mileage') (`app.ts:667`) -> `deleteMileageExpense`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `MileageExpense | {}` | No | `MileageExpense` | Mileage record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Mileage Expense not found` | Record missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Executes `MileageExpense.findByIdAndDelete` (`mileageExpenseController.ts:L54-64`) with ZERO `buildTenantFilter(req)` or `orgId` stamping!
2. Returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteMileageExpense
    participant DB as MongoDB (mileageexpenses)
    C->>Ctrl: DELETE /api/v1/books/purchases/mileage/:id
    Ctrl->>DB: MileageExpense.findByIdAndDelete (NO orgId filter!)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `mileageexpenses` | `findByIdAndDelete` | NONE (unscoped globally!) | None declared | None |

**11. Side Effects and Dependencies**
None (unlike `createExpense`, does NOT trigger `ApprovalWorkflowService` or `PostingEngine`).

**12. Security and Performance**
**Critical Multi-Tenant Data Leak & IDOR (`mileageExpenseController.ts:4-64`):** Neither injects `orgId` on create nor scopes queries/mutations by tenant.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/mileage/<ML_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Critical (`src/domains/books/controllers/mileageExpenseController.ts:L54-64`):** Missing tenant isolation across all 5 endpoints.

---

### API-0219: List Vendor Credits (`GET /api/v1/books/purchases/vendor-credits`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `VendorCredit` `getVendorCredits` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendor-credits`
- **Module, Handler & Source:** `Books - vendorCredit` | `getVendorCredits` (`src/domains/inventory/controllers/vendorCreditController.ts:L84-95`) | `src/domains/books/routes/vendorCreditRoutes.ts:12 (mount app.ts:668)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`) *(no `requireFeature` guard on vendor-credits mount `app.ts:668`)*.
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getVendorCredits`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | >= 1 (`apiContract.ts:23-27`) | `1` | Array pagination page number. |
| `limit` | `number` | No | `25` | >= 1 (`apiContract.ts:23-27`) | `25` | Items per page. |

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
| `data` | `VendorCredit[]` | No | `VendorCredit (`vendorcredits`)` | Vendor credit record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `VendorCredit.find`.
2. Returns `200` (or `404 Vendor Credit not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorCredits
    participant DB as MongoDB (vendorcredits)
    C->>Ctrl: GET /api/v1/books/purchases/vendor-credits
    Ctrl->>DB: VendorCredit.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendorcredits (`VendorCredit`)` | `find` | `buildTenantFilter(req)` | Scan (`VendorCredit.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Notice `app.ts:668` omits `requireFeature(...)` wrapper on `/api/v1/books/purchases/vendor-credits` unlike sibling purchase mounts!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendor-credits" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:668`):** Mounted without `requireFeature('accounts-purchases-...')` wrapper unlike every other Purchases route.

---

### API-0220: Create Vendor Credit (`POST /api/v1/books/purchases/vendor-credits`)

**1. Overview**
- **Purpose & Business Use Case:** Supplier Debit Note / Vendor Credit (`DN-XXXXX`) create karta hai, `vendor_credits` Approval Rule evaluate karta hai aur approved hone par `VENDOR_CREDIT_APPROVED` GL post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/purchases/vendor-credits`
- **Module, Handler & Source:** `Books - vendorCredit` | `createVendorCredit` (`src/domains/inventory/controllers/vendorCreditController.ts:L7-82`) | `src/domains/books/routes/vendorCreditRoutes.ts:13 (mount app.ts:668)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`) *(no `requireFeature` guard on vendor-credits mount `app.ts:668`)*.
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createVendorCredit`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
| `Content-Type` | Yes | `application/json` | JSON request body. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `vendorId` | `string (ObjectId)` | Yes | No | `None` | Ref `Vendor` | Supplier ID. |
| `vendorCreditNumber` | `string` | No | No | `Auto `DN-00001`` | Count-based generation (`L12-15`) | Debit note number. |
| `creditDate` | `string (ISO Date)` | Yes | No | `None` | Date | Credit date. |
| `lineItems` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Line items | Returned/credited items. |
| `subTotal / totalAmount / total` | `number` | Yes | No | `0` | Evaluated against `vendor_credits` threshold | Total credit amount. |
| `status` | `string` | No | No | `"Open"` | Enum `["Draft", "Open", "Closed", "Void"]` | Credit status. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "creditDate": "2026-11-26",
  "status": "Open",
  "subTotal": 500,
  "totalAmount": 500
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "creditDate": "2026-11-26",
  "subTotal": 500,
  "totalAmount": 500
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
    "_id": "66f1vc...",
    "vendorCreditNumber": "DN-00001",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `VendorCredit | {}` | No | `VendorCredit (`vendorcredits`)` | Vendor credit record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Resolves `{ orgId, user, userId, userRole, roleId }` and generates `DN-XXXXX`.
2. Evaluates `vendor_credits` approval rule; creates `VendorCredit`.
3. Submits `ApprovalRequest` if Pending, else fires `PostingEngine("VENDOR_CREDIT_APPROVED")` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createVendorCredit
    participant DB as MongoDB (vendorcredits)
    C->>Ctrl: POST /api/v1/books/purchases/vendor-credits
    Ctrl->>DB: VendorCredit.create
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendorcredits (`VendorCredit`)` | `create` | `buildTenantFilter(req)` | Scan (`VendorCredit.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
Submits `ApprovalRequest` or posts `AP` Dr / `Purchase Returns` Cr via `PostingEngine("VENDOR_CREDIT_APPROVED")`.

**12. Security and Performance**
Notice `app.ts:668` omits `requireFeature(...)` wrapper on `/api/v1/books/purchases/vendor-credits` unlike sibling purchase mounts!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/purchases/vendor-credits" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:668`):** Mounted without `requireFeature('accounts-purchases-...')` wrapper unlike every other Purchases route.

---

### API-0221: Get Vendor Credit by ID (`GET /api/v1/books/purchases/vendor-credits/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `VendorCredit` `getVendorCreditById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/purchases/vendor-credits/:id`
- **Module, Handler & Source:** `Books - vendorCredit` | `getVendorCreditById` (`src/domains/inventory/controllers/vendorCreditController.ts:L97-113`) | `src/domains/books/routes/vendorCreditRoutes.ts:16 (mount app.ts:668)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`) *(no `requireFeature` guard on vendor-credits mount `app.ts:668`)*.
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getVendorCreditById`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
    "_id": "66f1vc...",
    "vendorCreditNumber": "DN-00001",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `VendorCredit | {}` | No | `VendorCredit (`vendorcredits`)` | Vendor credit record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor Credit not found` | Record missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `VendorCredit.findOne`.
2. Returns `200` (or `404 Vendor Credit not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getVendorCreditById
    participant DB as MongoDB (vendorcredits)
    C->>Ctrl: GET /api/v1/books/purchases/vendor-credits/:id
    Ctrl->>DB: VendorCredit.findOne
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendorcredits (`VendorCredit`)` | `findOne` | `buildTenantFilter(req)` | Scan (`VendorCredit.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Notice `app.ts:668` omits `requireFeature(...)` wrapper on `/api/v1/books/purchases/vendor-credits` unlike sibling purchase mounts!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/purchases/vendor-credits/<VC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:668`):** Mounted without `requireFeature('accounts-purchases-...')` wrapper unlike every other Purchases route.

---

### API-0222: Update Vendor Credit (`PUT /api/v1/books/purchases/vendor-credits/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `VendorCredit` `updateVendorCredit` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/purchases/vendor-credits/:id`
- **Module, Handler & Source:** `Books - vendorCredit` | `updateVendorCredit` (`src/domains/inventory/controllers/vendorCreditController.ts:L115-130`) | `src/domains/books/routes/vendorCreditRoutes.ts:17 (mount app.ts:668)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`) *(no `requireFeature` guard on vendor-credits mount `app.ts:668`)*.
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateVendorCredit`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |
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
| `vendorId` | `string (ObjectId)` | No | No | `None` | Ref `Vendor` | Supplier ID. |
| `vendorCreditNumber` | `string` | No | No | `Auto `DN-00001`` | Count-based generation (`L12-15`) | Debit note number. |
| `creditDate` | `string (ISO Date)` | No | No | `None` | Date | Credit date. |
| `lineItems` | `Array<{ itemId, account, quantity, rate, amount }>` | No | No | `[]` | Line items | Returned/credited items. |
| `subTotal / totalAmount / total` | `number` | No | No | `0` | Evaluated against `vendor_credits` threshold | Total credit amount. |
| `status` | `string` | No | No | `"Open"` | Enum `["Draft", "Open", "Closed", "Void"]` | Credit status. |

- **Complete Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "creditDate": "2026-11-26",
  "status": "Open",
  "subTotal": 500,
  "totalAmount": 500
}
```
- **Minimum Valid JSON Example:**
```json
{
  "vendorId": "<VENDOR_ID>",
  "creditDate": "2026-11-26",
  "subTotal": 500,
  "totalAmount": 500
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
    "_id": "66f1vc...",
    "vendorCreditNumber": "DN-00001",
    "status": "Open"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `VendorCredit | {}` | No | `VendorCredit (`vendorcredits`)` | Vendor credit record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor Credit not found` | Record missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `VendorCredit.findOneAndUpdate`.
2. Returns `200` (or `404 Vendor Credit not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateVendorCredit
    participant DB as MongoDB (vendorcredits)
    C->>Ctrl: PUT /api/v1/books/purchases/vendor-credits/:id
    Ctrl->>DB: VendorCredit.findOneAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendorcredits (`VendorCredit`)` | `findOneAndUpdate` | `buildTenantFilter(req)` | Scan (`VendorCredit.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Notice `app.ts:668` omits `requireFeature(...)` wrapper on `/api/v1/books/purchases/vendor-credits` unlike sibling purchase mounts!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/purchases/vendor-credits/<VC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:668`):** Mounted without `requireFeature('accounts-purchases-...')` wrapper unlike every other Purchases route.

---

### API-0223: Delete Vendor Credit (`DELETE /api/v1/books/purchases/vendor-credits/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `VendorCredit` `deleteVendorCredit` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/purchases/vendor-credits/:id`
- **Module, Handler & Source:** `Books - vendorCredit` | `deleteVendorCredit` (`src/domains/inventory/controllers/vendorCreditController.ts:L132-147`) | `src/domains/books/routes/vendorCreditRoutes.ts:18 (mount app.ts:668)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription` (`app.ts:655`) *(no `requireFeature` guard on vendor-credits mount `app.ts:668`)*.
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteVendorCredit`

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback read by `requestContextMiddleware` / `ApprovalWorkflowService`. |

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
| `data` | `VendorCredit | {}` | No | `VendorCredit (`vendorcredits`)` | Vendor credit record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Vendor Credit not found` | Record missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Feature error` | Auth or subscription middleware rejection. |
| `400 / 500` | None | `<err.message>` | Validation error or DB failure. |

**9. Complete Flow**
1. Applies `buildTenantFilter(req)` and executes `VendorCredit.findOneAndDelete`.
2. Returns `200` (or `404 Vendor Credit not found`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteVendorCredit
    participant DB as MongoDB (vendorcredits)
    C->>Ctrl: DELETE /api/v1/books/purchases/vendor-credits/:id
    Ctrl->>DB: VendorCredit.findOneAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `vendorcredits (`VendorCredit`)` | `findOneAndDelete` | `buildTenantFilter(req)` | Scan (`VendorCredit.ts` declares zero indexes) | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Notice `app.ts:668` omits `requireFeature(...)` wrapper on `/api/v1/books/purchases/vendor-credits` unlike sibling purchase mounts!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/purchases/vendor-credits/<VC_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:668`):** Mounted without `requireFeature('accounts-purchases-...')` wrapper unlike every other Purchases route.
