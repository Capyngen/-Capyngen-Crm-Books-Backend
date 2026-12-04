# Module API Documentation: Books — Accountant, General Ledger, Banking & Compliance

> **Scope:** **130 APIs** | **130 APIs** (`API-0360`–`0374`, `API-0380`–`0439`, `API-0445`–`0499`, wait exact range `API-0360`..`API-0528` excluding shadowed/other buckets) covering Chart of Accounts (`15`), Dimensions & Branches (`10`), Fiscal Calendars (`4`), Inter-Company (`4`), Books AI (`3`), Manual Journals (`12`), Recurring Journals (`10`), Reconciliation (`10`), Bank Accounts (`7`), Treasury Forecast (`1`), GST/TDS (`4`), Year-End Closing (`5`), Taxes & Withholding (`6`), Fixed Assets (`7`), Budgets (`16`), Currency Adjustments (`6`), Transaction Locks (`6`), and Audit Trail (`4`).

---

### API-0360: List Chart of Accounts (`GET /api/v1/books/chart-of-accounts`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) list endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/chart-of-accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccounts` (`src/domains/books/controllers/chartOfAccountController.ts:7-15`) | `src/domains/books/routes/chartOfAccountRoutes.ts:5 (mount app.ts:693)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccounts` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `ChartOfAccount[]` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/creates `ChartOfAccount` with `orgId` resolved from `req.org._id || req.headers['x-org-id']`.
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccounts
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: GET /api/v1/books/chart-of-accounts
    Ctrl->>DB: ChartOfAccount.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `find` | `{ orgId }` (or `{}` if `orgId` missing on list!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`getAccounts` uses `orgId ? { orgId } : {}` which leaks all orgs if `orgId` is unset!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/chart-of-accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/chartOfAccountController.ts:7-15`):** Empty filter fallback `{}` when `orgId` is absent.

---

### API-0361: Get Account by ID (`GET /api/v1/books/chart-of-accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) detail fetch endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/chart-of-accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccountById` (`src/domains/books/controllers/chartOfAccountController.ts:16-25`) | `src/domains/books/routes/chartOfAccountRoutes.ts:6 (mount app.ts:693)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccountById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findById(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccountById
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: GET /api/v1/books/chart-of-accounts/:id
    Ctrl->>DB: ChartOfAccount.findById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `getAccountById` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/chart-of-accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0362: Create GL Account (`POST /api/v1/books/chart-of-accounts`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) creation endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/chart-of-accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `createAccount` (`src/domains/books/controllers/chartOfAccountController.ts:26-35`) | `src/domains/books/routes/chartOfAccountRoutes.ts:7 (mount app.ts:693)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountName` | `string` | Yes | No | `None` | Schema string | GL Account name. |
| `accountCode` | `string` | No | Yes | `None` | String code | Numeric/alphanumeric GL code. |
| `accountType` | `string` | Yes | No | `None` | Sub-type (e.g. `Bank`, `Income`, `Expense`, `Accounts Receivable`) | Account sub-type. |
| `accountCategory` | `string` | No | No | `None` | Asset / Liability / Equity / Income / Expense | Top-level category. |
| `isActive` | `boolean` | No | No | `true` | Boolean | Account status. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountCode": "EXP-410",
  "accountType": "Expense",
  "accountCategory": "Expense",
  "isActive": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountType": "Expense"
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/creates `ChartOfAccount` with `orgId` resolved from `req.org._id || req.headers['x-org-id']`.
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: POST /api/v1/books/chart-of-accounts
    Ctrl->>DB: ChartOfAccount.save
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `save` | `{ orgId }` (or `{}` if `orgId` missing on list!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`getAccounts` uses `orgId ? { orgId } : {}` which leaks all orgs if `orgId` is unset!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/chart-of-accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/chartOfAccountController.ts:7-15`):** Empty filter fallback `{}` when `orgId` is absent.

---

### API-0363: Update GL Account (`PUT /api/v1/books/chart-of-accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) update endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/chart-of-accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `updateAccount` (`src/domains/books/controllers/chartOfAccountController.ts:36-45`) | `src/domains/books/routes/chartOfAccountRoutes.ts:8 (mount app.ts:693)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `accountName` | `string` | No | No | `None` | Schema string | GL Account name. |
| `accountCode` | `string` | No | Yes | `None` | String code | Numeric/alphanumeric GL code. |
| `accountType` | `string` | No | No | `None` | Sub-type (e.g. `Bank`, `Income`, `Expense`, `Accounts Receivable`) | Account sub-type. |
| `accountCategory` | `string` | No | No | `None` | Asset / Liability / Equity / Income / Expense | Top-level category. |
| `isActive` | `boolean` | No | No | `true` | Boolean | Account status. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountCode": "EXP-410",
  "accountType": "Expense",
  "accountCategory": "Expense",
  "isActive": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountType": "Expense"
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findByIdAndUpdate(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: PUT /api/v1/books/chart-of-accounts/:id
    Ctrl->>DB: ChartOfAccount.findByIdAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `updateAccount` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/chart-of-accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0364: Delete GL Account (`DELETE /api/v1/books/chart-of-accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) deletion endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/chart-of-accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `deleteAccount` (`src/domains/books/controllers/chartOfAccountController.ts:46-54`) | `src/domains/books/routes/chartOfAccountRoutes.ts:9 (mount app.ts:693)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: DELETE /api/v1/books/chart-of-accounts/:id
    Ctrl->>DB: ChartOfAccount.findByIdAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `deleteAccount` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/chart-of-accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0365: List Chart of Accounts (`GET /api/v1/books/accountant/chart-of-accounts`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) list endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/chart-of-accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccounts` (`src/domains/books/controllers/chartOfAccountController.ts:7-15`) | `src/domains/books/routes/chartOfAccountRoutes.ts:5 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccounts` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `ChartOfAccount[]` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/creates `ChartOfAccount` with `orgId` resolved from `req.org._id || req.headers['x-org-id']`.
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccounts
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: GET /api/v1/books/accountant/chart-of-accounts
    Ctrl->>DB: ChartOfAccount.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `find` | `{ orgId }` (or `{}` if `orgId` missing on list!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`getAccounts` uses `orgId ? { orgId } : {}` which leaks all orgs if `orgId` is unset!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/chart-of-accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/chartOfAccountController.ts:7-15`):** Empty filter fallback `{}` when `orgId` is absent.

---

### API-0366: Get Account by ID (`GET /api/v1/books/accountant/chart-of-accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) detail fetch endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/chart-of-accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccountById` (`src/domains/books/controllers/chartOfAccountController.ts:16-25`) | `src/domains/books/routes/chartOfAccountRoutes.ts:6 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccountById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findById(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccountById
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: GET /api/v1/books/accountant/chart-of-accounts/:id
    Ctrl->>DB: ChartOfAccount.findById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `getAccountById` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/chart-of-accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0367: Create GL Account (`POST /api/v1/books/accountant/chart-of-accounts`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) creation endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/chart-of-accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `createAccount` (`src/domains/books/controllers/chartOfAccountController.ts:26-35`) | `src/domains/books/routes/chartOfAccountRoutes.ts:7 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountName` | `string` | Yes | No | `None` | Schema string | GL Account name. |
| `accountCode` | `string` | No | Yes | `None` | String code | Numeric/alphanumeric GL code. |
| `accountType` | `string` | Yes | No | `None` | Sub-type (e.g. `Bank`, `Income`, `Expense`, `Accounts Receivable`) | Account sub-type. |
| `accountCategory` | `string` | No | No | `None` | Asset / Liability / Equity / Income / Expense | Top-level category. |
| `isActive` | `boolean` | No | No | `true` | Boolean | Account status. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountCode": "EXP-410",
  "accountType": "Expense",
  "accountCategory": "Expense",
  "isActive": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountType": "Expense"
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/creates `ChartOfAccount` with `orgId` resolved from `req.org._id || req.headers['x-org-id']`.
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: POST /api/v1/books/accountant/chart-of-accounts
    Ctrl->>DB: ChartOfAccount.save
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `save` | `{ orgId }` (or `{}` if `orgId` missing on list!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`getAccounts` uses `orgId ? { orgId } : {}` which leaks all orgs if `orgId` is unset!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/chart-of-accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/chartOfAccountController.ts:7-15`):** Empty filter fallback `{}` when `orgId` is absent.

---

### API-0368: Update GL Account (`PUT /api/v1/books/accountant/chart-of-accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) update endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/accountant/chart-of-accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `updateAccount` (`src/domains/books/controllers/chartOfAccountController.ts:36-45`) | `src/domains/books/routes/chartOfAccountRoutes.ts:8 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `accountName` | `string` | No | No | `None` | Schema string | GL Account name. |
| `accountCode` | `string` | No | Yes | `None` | String code | Numeric/alphanumeric GL code. |
| `accountType` | `string` | No | No | `None` | Sub-type (e.g. `Bank`, `Income`, `Expense`, `Accounts Receivable`) | Account sub-type. |
| `accountCategory` | `string` | No | No | `None` | Asset / Liability / Equity / Income / Expense | Top-level category. |
| `isActive` | `boolean` | No | No | `true` | Boolean | Account status. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountCode": "EXP-410",
  "accountType": "Expense",
  "accountCategory": "Expense",
  "isActive": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountType": "Expense"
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findByIdAndUpdate(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: PUT /api/v1/books/accountant/chart-of-accounts/:id
    Ctrl->>DB: ChartOfAccount.findByIdAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `updateAccount` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/accountant/chart-of-accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0369: Delete GL Account (`DELETE /api/v1/books/accountant/chart-of-accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) deletion endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/accountant/chart-of-accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `deleteAccount` (`src/domains/books/controllers/chartOfAccountController.ts:46-54`) | `src/domains/books/routes/chartOfAccountRoutes.ts:9 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: DELETE /api/v1/books/accountant/chart-of-accounts/:id
    Ctrl->>DB: ChartOfAccount.findByIdAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `deleteAccount` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/accountant/chart-of-accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0370: List Chart of Accounts (`GET /api/v1/books/accounts`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) list endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccounts` (`src/domains/books/controllers/chartOfAccountController.ts:7-15`) | `src/domains/books/routes/chartOfAccountRoutes.ts:5 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccounts` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `ChartOfAccount[]` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/creates `ChartOfAccount` with `orgId` resolved from `req.org._id || req.headers['x-org-id']`.
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccounts
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: GET /api/v1/books/accounts
    Ctrl->>DB: ChartOfAccount.find
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `find` | `{ orgId }` (or `{}` if `orgId` missing on list!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`getAccounts` uses `orgId ? { orgId } : {}` which leaks all orgs if `orgId` is unset!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/chartOfAccountController.ts:7-15`):** Empty filter fallback `{}` when `orgId` is absent.

---

### API-0371: Get Account by ID (`GET /api/v1/books/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) detail fetch endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccountById` (`src/domains/books/controllers/chartOfAccountController.ts:16-25`) | `src/domains/books/routes/chartOfAccountRoutes.ts:6 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAccountById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findById(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getAccountById
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: GET /api/v1/books/accounts/:id
    Ctrl->>DB: ChartOfAccount.findById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `getAccountById` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0372: Create GL Account (`POST /api/v1/books/accounts`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) creation endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `createAccount` (`src/domains/books/controllers/chartOfAccountController.ts:26-35`) | `src/domains/books/routes/chartOfAccountRoutes.ts:7 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountName` | `string` | Yes | No | `None` | Schema string | GL Account name. |
| `accountCode` | `string` | No | Yes | `None` | String code | Numeric/alphanumeric GL code. |
| `accountType` | `string` | Yes | No | `None` | Sub-type (e.g. `Bank`, `Income`, `Expense`, `Accounts Receivable`) | Account sub-type. |
| `accountCategory` | `string` | No | No | `None` | Asset / Liability / Equity / Income / Expense | Top-level category. |
| `isActive` | `boolean` | No | No | `true` | Boolean | Account status. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountCode": "EXP-410",
  "accountType": "Expense",
  "accountCategory": "Expense",
  "isActive": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountType": "Expense"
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/creates `ChartOfAccount` with `orgId` resolved from `req.org._id || req.headers['x-org-id']`.
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: POST /api/v1/books/accounts
    Ctrl->>DB: ChartOfAccount.save
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `save` | `{ orgId }` (or `{}` if `orgId` missing on list!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`getAccounts` uses `orgId ? { orgId } : {}` which leaks all orgs if `orgId` is unset!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/chartOfAccountController.ts:7-15`):** Empty filter fallback `{}` when `orgId` is absent.

---

### API-0373: Update GL Account (`PUT /api/v1/books/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) update endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `updateAccount` (`src/domains/books/controllers/chartOfAccountController.ts:36-45`) | `src/domains/books/routes/chartOfAccountRoutes.ts:8 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `accountName` | `string` | No | No | `None` | Schema string | GL Account name. |
| `accountCode` | `string` | No | Yes | `None` | String code | Numeric/alphanumeric GL code. |
| `accountType` | `string` | No | No | `None` | Sub-type (e.g. `Bank`, `Income`, `Expense`, `Accounts Receivable`) | Account sub-type. |
| `accountCategory` | `string` | No | No | `None` | Asset / Liability / Equity / Income / Expense | Top-level category. |
| `isActive` | `boolean` | No | No | `true` | Boolean | Account status. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountCode": "EXP-410",
  "accountType": "Expense",
  "accountCategory": "Expense",
  "isActive": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "Software Subscriptions",
  "accountType": "Expense"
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
    "_id": "66f1coa...",
    "accountName": "Software Subscriptions",
    "accountType": "Expense"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findByIdAndUpdate(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: PUT /api/v1/books/accounts/:id
    Ctrl->>DB: ChartOfAccount.findByIdAndUpdate
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `updateAccount` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0374: Delete GL Account (`DELETE /api/v1/books/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** General Ledger `ChartOfAccount` (`chartofaccounts`) deletion endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `deleteAccount` (`src/domains/books/controllers/chartOfAccountController.ts:46-54`) | `src/domains/books/routes/chartOfAccountRoutes.ts:9 (mount app.ts:693)`
- **Status & Version:** Active (Alias of `/api/v1/books/chart-of-accounts*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `ChartOfAccount` | COA account payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Account ID not found. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `ChartOfAccount.findByIdAndDelete(req.params.id)` WITHOUT `orgId` filter!
3. Returns normalized response via `apiContract.ts`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteAccount
    participant DB as MongoDB (chartofaccounts)
    C->>Ctrl: DELETE /api/v1/books/accounts/:id
    Ctrl->>DB: ChartOfAccount.findByIdAndDelete
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `deleteAccount` | NONE (`_id` only, missing `orgId`!) | `_id` / collection scan | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`chartOfAccountController.ts:16-54`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` do not check `orgId`!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/accounts/<COA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/chartOfAccountController.ts:16-54`):** Missing `orgId` tenant check on ID operations.

---

### API-0380: Financial Dimension — List (`GET /api/v1/books/dimensions`)

**1. Overview**
- **Purpose & Business Use Case:** Reporting / Cost Center Dimension (`FinancialDimension`) getDimensions endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/dimensions`
- **Module, Handler & Source:** `Books - dimension` | `getDimensions` (`src/domains/books/controllers/dimensionController.ts:9-68`) | `src/domains/books/routes/dimensionRoutes.ts:8 (mount app.ts:695)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDimensions` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array` | No | `FinancialDimension` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDimensions
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/dimensions
    Ctrl->>DB: getDimensions
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `financialdimensions` | `getDimensions` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Returns `{}` filter fallback if `orgId` missing on list.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/dimensions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/dimensionController.ts`):** Uses `.lean()` + `.toJSON()` cleanly.

---

### API-0381: Financial Dimension — Get by ID (`GET /api/v1/books/dimensions/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Reporting / Cost Center Dimension (`FinancialDimension`) getDimensionById endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/dimensions/:id`
- **Module, Handler & Source:** `Books - dimension` | `getDimensionById` (`src/domains/books/controllers/dimensionController.ts:9-68`) | `src/domains/books/routes/dimensionRoutes.ts:9 (mount app.ts:695)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getDimensionById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1doc..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `FinancialDimension` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Record ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDimensionById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/dimensions/:id
    Ctrl->>DB: getDimensionById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `financialdimensions` | `getDimensionById` | `_id` only (missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`dimensionController.ts:22-68`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` omit `orgId` filter.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/dimensions/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/dimensionController.ts`):** Unscoped ID operations allow cross-tenant access/modification.

---

### API-0382: Financial Dimension — Create (`POST /api/v1/books/dimensions`)

**1. Overview**
- **Purpose & Business Use Case:** Reporting / Cost Center Dimension (`FinancialDimension`) createDimension endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/dimensions`
- **Module, Handler & Source:** `Books - dimension` | `createDimension` (`src/domains/books/controllers/dimensionController.ts:9-68`) | `src/domains/books/routes/dimensionRoutes.ts:10 (mount app.ts:695)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createDimension` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | Yes | No | `None` | String | Dimension label. |
| `dimensionType` | `string` | No | No | `"Cost Center"` | Cost Center / Department / Project | Dimension classification. |
| `parentDimensionId` | `string (ObjectId)` | No | Yes | `None` | Cannot equal `:id` (`L48-49`) | Parent dimension ID. |

- **Complete Valid JSON Example:**
```json
{
  "name": "Engineering R&D",
  "dimensionType": "Department",
  "parentDimensionId": null
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "Engineering"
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
    "_id": "66f1doc..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `FinancialDimension` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createDimension
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/dimensions
    Ctrl->>DB: createDimension
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `financialdimensions` | `createDimension` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Returns `{}` filter fallback if `orgId` missing on list.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/dimensions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/dimensionController.ts`):** Uses `.lean()` + `.toJSON()` cleanly.

---

### API-0383: Financial Dimension — Update (`PUT /api/v1/books/dimensions/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Reporting / Cost Center Dimension (`FinancialDimension`) updateDimension endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/dimensions/:id`
- **Module, Handler & Source:** `Books - dimension` | `updateDimension` (`src/domains/books/controllers/dimensionController.ts:9-68`) | `src/domains/books/routes/dimensionRoutes.ts:11 (mount app.ts:695)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateDimension` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `name` | `string` | No | No | `None` | String | Dimension label. |
| `dimensionType` | `string` | No | No | `"Cost Center"` | Cost Center / Department / Project | Dimension classification. |
| `parentDimensionId` | `string (ObjectId)` | No | Yes | `None` | Cannot equal `:id` (`L48-49`) | Parent dimension ID. |

- **Complete Valid JSON Example:**
```json
{
  "name": "Engineering R&D",
  "dimensionType": "Department",
  "parentDimensionId": null
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "Engineering"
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
    "_id": "66f1doc..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `FinancialDimension` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Cannot be its own parent.` | `parentDimensionId === req.params.id` (`L48`). |
| `404` | None | `Not found` | Record ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateDimension
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/dimensions/:id
    Ctrl->>DB: updateDimension
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `financialdimensions` | `updateDimension` | `_id` only (missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`dimensionController.ts:22-68`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` omit `orgId` filter.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/dimensions/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/dimensionController.ts`):** Unscoped ID operations allow cross-tenant access/modification.

---

### API-0384: Financial Dimension — Delete (`DELETE /api/v1/books/dimensions/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Reporting / Cost Center Dimension (`FinancialDimension`) deleteDimension endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/dimensions/:id`
- **Module, Handler & Source:** `Books - dimension` | `deleteDimension` (`src/domains/books/controllers/dimensionController.ts:9-68`) | `src/domains/books/routes/dimensionRoutes.ts:12 (mount app.ts:695)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteDimension` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `FinancialDimension` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Record ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteDimension
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/dimensions/:id
    Ctrl->>DB: deleteDimension
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `financialdimensions` | `deleteDimension` | `_id` only (missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`dimensionController.ts:22-68`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` omit `orgId` filter.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/dimensions/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/dimensionController.ts`):** Unscoped ID operations allow cross-tenant access/modification.

---

### API-0385: Branch — List (`GET /api/v1/books/branches`)

**1. Overview**
- **Purpose & Business Use Case:** Organization `Branch` (`isPrimary` toggle clears sibling primaries) getBranches endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/branches`
- **Module, Handler & Source:** `Books - dimension` | `getBranches` (`src/domains/books/controllers/dimensionController.ts:74-138`) | `src/domains/books/routes/dimensionRoutes.ts:15 (mount app.ts:696)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBranches` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array` | No | `Branch` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBranches
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/branches
    Ctrl->>DB: getBranches
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `branches` | `getBranches` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Returns `{}` filter fallback if `orgId` missing on list.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/branches" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/dimensionController.ts`):** Uses `.lean()` + `.toJSON()` cleanly.

---

### API-0386: Branch — Get by ID (`GET /api/v1/books/branches/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Organization `Branch` (`isPrimary` toggle clears sibling primaries) getBranchById endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/branches/:id`
- **Module, Handler & Source:** `Books - dimension` | `getBranchById` (`src/domains/books/controllers/dimensionController.ts:74-138`) | `src/domains/books/routes/dimensionRoutes.ts:16 (mount app.ts:696)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBranchById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1doc..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Branch` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Record ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBranchById
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/branches/:id
    Ctrl->>DB: getBranchById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `branches` | `getBranchById` | `_id` only (missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`dimensionController.ts:86-138`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` omit `orgId` filter.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/branches/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/dimensionController.ts`):** Unscoped ID operations allow cross-tenant access/modification.

---

### API-0387: Branch — Create (`POST /api/v1/books/branches`)

**1. Overview**
- **Purpose & Business Use Case:** Organization `Branch` (`isPrimary` toggle clears sibling primaries) createBranch endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/branches`
- **Module, Handler & Source:** `Books - dimension` | `createBranch` (`src/domains/books/controllers/dimensionController.ts:74-138`) | `src/domains/books/routes/dimensionRoutes.ts:17 (mount app.ts:696)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createBranch` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `branchName` | `string` | Yes | No | `None` | String | Branch office name. |
| `isPrimary` | `boolean` | No | No | `false` | When `true`, sets `isPrimary: false` on all sibling org branches first (`L96-118`) | Headquarters flag. |

- **Complete Valid JSON Example:**
```json
{
  "branchName": "Mumbai HQ",
  "code": "MUM-01",
  "isPrimary": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "branchName": "Mumbai HQ"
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
    "_id": "66f1doc..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Branch` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. If `req.body.isPrimary` is truthy, updates sibling branches `{ orgId }` to `isPrimary: false` before saving.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createBranch
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/branches
    Ctrl->>DB: createBranch
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `branches` | `createBranch` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
Bulk clears `isPrimary` flag across all other branches of `orgId`.

**12. Security and Performance**
Returns `{}` filter fallback if `orgId` missing on list.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/branches" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/dimensionController.ts`):** Uses `.lean()` + `.toJSON()` cleanly.

---

### API-0388: Branch — Update (`PUT /api/v1/books/branches/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Organization `Branch` (`isPrimary` toggle clears sibling primaries) updateBranch endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/branches/:id`
- **Module, Handler & Source:** `Books - dimension` | `updateBranch` (`src/domains/books/controllers/dimensionController.ts:74-138`) | `src/domains/books/routes/dimensionRoutes.ts:18 (mount app.ts:696)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateBranch` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `branchName` | `string` | No | No | `None` | String | Branch office name. |
| `isPrimary` | `boolean` | No | No | `false` | When `true`, sets `isPrimary: false` on all sibling org branches first (`L96-118`) | Headquarters flag. |

- **Complete Valid JSON Example:**
```json
{
  "branchName": "Mumbai HQ",
  "code": "MUM-01",
  "isPrimary": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "branchName": "Mumbai HQ"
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
    "_id": "66f1doc..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Branch` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Record ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. If `req.body.isPrimary` is truthy, updates sibling branches `{ orgId }` to `isPrimary: false` before saving.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateBranch
    participant DB as MongoDB
    C->>Ctrl: PUT /api/v1/books/branches/:id
    Ctrl->>DB: updateBranch
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `branches` | `updateBranch` | `_id` only (missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
Bulk clears `isPrimary` flag across all other branches of `orgId`.

**12. Security and Performance**
**High Cross-Tenant IDOR (`dimensionController.ts:86-138`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` omit `orgId` filter.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/branches/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/dimensionController.ts`):** Unscoped ID operations allow cross-tenant access/modification.

---

### API-0389: Branch — Delete (`DELETE /api/v1/books/branches/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Organization `Branch` (`isPrimary` toggle clears sibling primaries) deleteBranch endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/branches/:id`
- **Module, Handler & Source:** `Books - dimension` | `deleteBranch` (`src/domains/books/controllers/dimensionController.ts:74-138`) | `src/domains/books/routes/dimensionRoutes.ts:19 (mount app.ts:696)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteBranch` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Branch` | Entity result. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Record ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies `orgId` only on list/create; ID endpoints omit `orgId`.
3. Returns formatted JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteBranch
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/branches/:id
    Ctrl->>DB: deleteBranch
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `branches` | `deleteBranch` | `_id` only (missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`dimensionController.ts:86-138`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` omit `orgId` filter.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/branches/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/dimensionController.ts`):** Unscoped ID operations allow cross-tenant access/modification.

---

### API-0390: List Fiscal Years (`GET /api/v1/books/fiscal-calendars`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke Fiscal Years list karta hai (`orgId` missing par first `companyprofiles` doc se resolve fallback karta hai!).
- **Method & Full Endpoint:** `GET /api/v1/books/fiscal-calendars`
- **Module, Handler & Source:** `Books - fiscalCalendar` | `getFiscalYears` (`src/domains/books/controllers/fiscalCalendarController.ts:L23-39`) | `src/domains/books/routes/fiscalCalendarRoutes.ts:6 (mount app.ts:697)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getFiscalYears` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `FiscalYear[]` | No | `FiscalYear` | Fiscal year payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves `orgId`; falls back to `companyprofiles.findOne()` (`L29`) if missing, then returns `FiscalYear` list.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getFiscalYears
    participant DB as MongoDB (fiscalyears)
    C->>Ctrl: GET /api/v1/books/fiscal-calendars
    Ctrl->>DB: FiscalYear operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears (`companyprofiles` on list)` | `getFiscalYears` | `{ orgId }` | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**Medium Cross-Tenant Fallback (`L27-31`):** Queries `companyprofiles.findOne()` when `orgId` is absent!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/fiscal-calendars" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/fiscalCalendarController.ts:29`):** Arbitrary first-company fallback in `getFiscalYears`.

---

### API-0391: Create Fiscal Year & Auto-Generate 12 Monthly Periods (`POST /api/v1/books/fiscal-calendars`)

**1. Overview**
- **Purpose & Business Use Case:** Naya `FiscalYear` create karke automatically `12` monthly `periods` (`isClosed: false`) generate karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/fiscal-calendars`
- **Module, Handler & Source:** `Books - fiscalCalendar` | `createFiscalYear` (`src/domains/books/controllers/fiscalCalendarController.ts:L41-62`) | `src/domains/books/routes/fiscalCalendarRoutes.ts:7 (mount app.ts:697)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createFiscalYear` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `yearName` | `string` | Yes | No | `None` | String | Display label (e.g. FY 2026-27). |
| `startDate` | `string (ISO Date)` | Yes | No | `None` | Generates 12 sequential monthly periods | Fiscal start date. |
| `endDate` | `string (ISO Date)` | Yes | No | `None` | Date | Fiscal end date. |

- **Complete Valid JSON Example:**
```json
{
  "yearName": "FY 2026-27",
  "startDate": "2026-04-01",
  "endDate": "2027-03-31"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "yearName": "FY 2026-27",
  "startDate": "2026-04-01",
  "endDate": "2027-03-31"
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
    "_id": "66f1fy...",
    "yearName": "FY 2026-27",
    "isClosed": false,
    "periods": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `FiscalYear` | No | `FiscalYear` | Fiscal year payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Calls `generatePeriods(startDate)` to build 12 monthly buckets and saves `FiscalYear`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createFiscalYear
    participant DB as MongoDB (fiscalyears)
    C->>Ctrl: POST /api/v1/books/fiscal-calendars
    Ctrl->>DB: FiscalYear operation
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears (`companyprofiles` on list)` | `createFiscalYear` | Unscoped `_id` on PATCH endpoints! | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Generates 12 embedded periods synchronously.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/fiscal-calendars" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/fiscalCalendarController.ts:29`):** Arbitrary first-company fallback in `getFiscalYears`.

---

### API-0392: Lock / Unlock Fiscal Period (`PATCH /api/v1/books/fiscal-calendars/:id/periods/:periodId/lock`)

**1. Overview**
- **Purpose & Business Use Case:** Fiscal month sub-period ka `isClosed` lock flag toggle karta hai.
- **Method & Full Endpoint:** `PATCH /api/v1/books/fiscal-calendars/:id/periods/:periodId/lock`
- **Module, Handler & Source:** `Books - fiscalCalendar` | `togglePeriodLock` (`src/domains/books/controllers/fiscalCalendarController.ts:L64-82`) | `src/domains/books/routes/fiscalCalendarRoutes.ts:8 (mount app.ts:697)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `togglePeriodLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | ObjectId | `66f1fy...` | FiscalYear `_id`. |
| `periodId` | `string (ObjectId)` | Yes | Subdocument `_id` | `66f1per...` | Fiscal period subdocument `_id`. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `isClosed` | `boolean` | Yes | No | `None` | Boolean | Target lock state. |

- **Complete Valid JSON Example:**
```json
{
  "isClosed": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "isClosed": true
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
    "_id": "66f1fy...",
    "yearName": "FY 2026-27",
    "isClosed": false,
    "periods": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `FiscalYear` | No | `FiscalYear` | Fiscal year payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Fiscal Year not found / Period not found` | Missing FiscalYear or embedded period. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Finds/updates `FiscalYear` by `req.params.id` WITHOUT `orgId` filter (`L69,89`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as togglePeriodLock
    participant DB as MongoDB (fiscalyears)
    C->>Ctrl: PATCH /api/v1/books/fiscal-calendars/:id/periods/:periodId/lock
    Ctrl->>DB: FiscalYear operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears (`companyprofiles` on list)` | `togglePeriodLock` | Unscoped `_id` on PATCH endpoints! | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High IDOR (`L69,89`):** Unscoped `FiscalYear.findById` lets any authenticated org lock another tenant's fiscal periods!

**13. cURL Example**
```bash
curl -X PATCH "https://api.example.com/api/v1/books/fiscal-calendars/<FY_ID>/periods/<PER_ID>/lock" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/fiscalCalendarController.ts:L64-82`):** Missing `orgId` check when locking fiscal periods/years.

---

### API-0393: Lock / Unlock Entire Fiscal Year (`PATCH /api/v1/books/fiscal-calendars/:id/lock`)

**1. Overview**
- **Purpose & Business Use Case:** Fiscal year ka `isClosed` lock flag toggle karta hai.
- **Method & Full Endpoint:** `PATCH /api/v1/books/fiscal-calendars/:id/lock`
- **Module, Handler & Source:** `Books - fiscalCalendar` | `toggleYearLock` (`src/domains/books/controllers/fiscalCalendarController.ts:L84-96`) | `src/domains/books/routes/fiscalCalendarRoutes.ts:9 (mount app.ts:697)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `toggleYearLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `isClosed` | `boolean` | Yes | No | `None` | Boolean | Target lock state. |

- **Complete Valid JSON Example:**
```json
{
  "isClosed": true
}
```
- **Minimum Valid JSON Example:**
```json
{
  "isClosed": true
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
    "_id": "66f1fy...",
    "yearName": "FY 2026-27",
    "isClosed": false,
    "periods": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `FiscalYear` | No | `FiscalYear` | Fiscal year payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Missing FiscalYear or embedded period. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Finds/updates `FiscalYear` by `req.params.id` WITHOUT `orgId` filter (`L69,89`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as toggleYearLock
    participant DB as MongoDB (fiscalyears)
    C->>Ctrl: PATCH /api/v1/books/fiscal-calendars/:id/lock
    Ctrl->>DB: FiscalYear operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears (`companyprofiles` on list)` | `toggleYearLock` | Unscoped `_id` on PATCH endpoints! | Primary `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High IDOR (`L69,89`):** Unscoped `FiscalYear.findById` lets any authenticated org lock another tenant's fiscal periods!

**13. cURL Example**
```bash
curl -X PATCH "https://api.example.com/api/v1/books/fiscal-calendars/<FY_ID>/lock" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/fiscalCalendarController.ts:L84-96`):** Missing `orgId` check when locking fiscal periods/years.

---

### API-0394: Consolidated Inter-Company Eliminations Report (`GET /api/v1/books/inter-company/eliminations`)

**1. Overview**
- **Purpose & Business Use Case:** Originating aur Counterparty org ke beech approved intercompany balances aur elimination entries summarize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inter-company/eliminations`
- **Module, Handler & Source:** `Books - interCompany` | `getConsolidatedEliminations` (`src/domains/books/controllers/interCompanyController.ts:200-259`) | `src/domains/books/routes/interCompanyRoutes.ts:11 (mount app.ts:698)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getConsolidatedEliminations` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `counterpartyOrgId` | `string` | No | `None` | Optional counterparty org filter | `<ORG_ID_2>` | Filter eliminations by affiliate org. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1ict...",
    "status": "Pending",
    "amount": 100000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `InterCompanyTransaction / Elimination Report` | Transaction or consolidation data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate, resolves `orgId`, queries/saves `InterCompanyTransaction` scoped by `{ $or: [{ fromOrgId: orgId }, { toOrgId: orgId }] }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getConsolidatedEliminations
    participant DB as MongoDB (ACID tx on approve)
    C->>Ctrl: GET /api/v1/books/inter-company/eliminations
    Ctrl->>DB: getConsolidatedEliminations
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `intercompanytransactions` | `getConsolidatedEliminations` | `fromOrgId` / `toOrgId` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Scoped to `$or: [fromOrgId, toOrgId]`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inter-company/eliminations" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/interCompanyController.ts`):** Well-structured multi-entity clearing logic.

---

### API-0395: List Inter-Company Transactions (`GET /api/v1/books/inter-company`)

**1. Overview**
- **Purpose & Business Use Case:** Multi-entity affiliate organizations ke beech Inter-Company transfer vouchers create/list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/inter-company`
- **Module, Handler & Source:** `Books - interCompany` | `getTransactions` (`src/domains/books/controllers/interCompanyController.ts:13-25`) | `src/domains/books/routes/interCompanyRoutes.ts:12 (mount app.ts:698)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTransactions` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `InterCompanyTransaction[]` | No | `InterCompanyTransaction / Elimination Report` | Transaction or consolidation data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate, resolves `orgId`, queries/saves `InterCompanyTransaction` scoped by `{ $or: [{ fromOrgId: orgId }, { toOrgId: orgId }] }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTransactions
    participant DB as MongoDB (ACID tx on approve)
    C->>Ctrl: GET /api/v1/books/inter-company
    Ctrl->>DB: getTransactions
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `intercompanytransactions` | `getTransactions` | `fromOrgId` / `toOrgId` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Scoped to `$or: [fromOrgId, toOrgId]`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/inter-company" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/interCompanyController.ts`):** Well-structured multi-entity clearing logic.

---

### API-0396: Create Inter-Company Transaction (`POST /api/v1/books/inter-company`)

**1. Overview**
- **Purpose & Business Use Case:** Multi-entity affiliate organizations ke beech Inter-Company transfer vouchers create/list karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inter-company`
- **Module, Handler & Source:** `Books - interCompany` | `createTransaction` (`src/domains/books/controllers/interCompanyController.ts:26-47`) | `src/domains/books/routes/interCompanyRoutes.ts:13 (mount app.ts:698)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createTransaction` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `toOrgId` | `string` | Yes | No | `None` | Target affiliate org ID | Receiving org. |
| `amount` | `number` | Yes | No | `None` | Positive number | Transfer amount. |
| `fromAccountId / toAccountId` | `string` | No | Yes | `None` | GL Account IDs | Source and target GL accounts. |
| `currency` | `string` | No | No | `"INR"` | Currency code | Transfer currency. |

- **Complete Valid JSON Example:**
```json
{
  "toOrgId": "<SUBSIDIARY_ORG_ID>",
  "amount": 100000,
  "currency": "INR",
  "description": "Shared cloud infrastructure cost allocation"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "toOrgId": "<SUBSIDIARY_ORG_ID>",
  "amount": 100000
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
    "_id": "66f1ict...",
    "status": "Pending",
    "amount": 100000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `InterCompanyTransaction / Elimination Report` | Transaction or consolidation data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate, resolves `orgId`, queries/saves `InterCompanyTransaction` scoped by `{ $or: [{ fromOrgId: orgId }, { toOrgId: orgId }] }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createTransaction
    participant DB as MongoDB (ACID tx on approve)
    C->>Ctrl: POST /api/v1/books/inter-company
    Ctrl->>DB: createTransaction
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `intercompanytransactions` | `createTransaction` | `fromOrgId` / `toOrgId` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Scoped to `$or: [fromOrgId, toOrgId]`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inter-company" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/interCompanyController.ts`):** Well-structured multi-entity clearing logic.

---

### API-0397: Approve & Post Inter-Company Mirror Journals (`POST /api/v1/books/inter-company/:id/approve`)

**1. Overview**
- **Purpose & Business Use Case:** ACID MongoDB transaction (`startSession`) mein Pending Inter-Company transaction approve karke dono entities (`fromOrgId` Due-From Receivable & `toOrgId` Due-To Payable) mein balanced Journals aur `LedgerService` entries post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/inter-company/:id/approve`
- **Module, Handler & Source:** `Books - interCompany` | `approveTransaction` (`src/domains/books/controllers/interCompanyController.ts:48-199`) | `src/domains/books/routes/interCompanyRoutes.ts:14 (mount app.ts:698)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `approveTransaction` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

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
    "_id": "66f1ict...",
    "status": "Approved",
    "amount": 100000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `InterCompanyTransaction / Elimination Report` | Transaction or consolidation data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Transaction not found / Only Pending transactions can be approved` | Invalid ID or non-Pending status (`L55-56`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Starts `mongoose.startSession()` + transaction (`L49-50`).
2. Auto-resolves or creates `Due From Affiliate` (`IC-REC-001`) in `fromOrgId` and `Due To Parent / Affiliate` (`IC-PAY-001`) in `toOrgId`.
3. Creates balanced `ICT-OUT-...` and `ICT-IN-...` Journals + posts both via `LedgerService.postTransaction`, marks transaction `Approved`, commits transaction.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as approveTransaction
    participant DB as MongoDB (ACID tx on approve)
    C->>Ctrl: POST /api/v1/books/inter-company/:id/approve
    Ctrl->>DB: Create mirror Journals & COA + LedgerService
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `intercompanytransactions, chartofaccounts, journals, ledgerentries` | `approveTransaction` | `_id` inside ACID session | `_id` | MongoDB ClientSession (`L49-190`) |

**11. Side Effects and Dependencies**
Auto-creates missing `ChartOfAccount` intercompany accounts and posts double-entry Journals in BOTH organizations!

**12. Security and Performance**
ACID transactional posting; does not enforce that caller belongs to both `fromOrgId` and `toOrgId` on `:id/approve`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/inter-company/<ICT_ID>/approve" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/interCompanyController.ts:48-56`):** Any org user with the transaction ID can approve and trigger cross-org COA/Journal creation without verifying counterparty org authorization.

---

### API-0398: AI Suggest Chart of Account Classification (`POST /api/v1/books/ai/classify-account`)

**1. Overview**
- **Purpose & Business Use Case:** Rule-based heuristic helper (`aiController.classifyAccount`) jo GL classification, dimensions ya journal anomaly flags suggest karta hai (no external LLM call).
- **Method & Full Endpoint:** `POST /api/v1/books/ai/classify-account`
- **Module, Handler & Source:** `Books - ai` | `classifyAccount` (`src/domains/books/controllers/aiController.ts:L7-46`) | `src/domains/books/routes/aiRoutes.ts:6 (mount app.ts:700)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `classifyAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | Yes | No | `None` | Keyword matched | Account or item name. |
| `description` | `string` | No | Yes | `""` | Optional context | Extra description. |

- **Complete Valid JSON Example:**
```json
{
  "name": "AWS Cloud Bill",
  "description": "Monthly EC2 hosting"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "AWS Cloud Bill",
  "description": "Monthly EC2 hosting"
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
    "suggestedType": "Expense",
    "suggestedCategory": "Expense",
    "confidence": 0.92
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `In-memory regex/numeric heuristics` | AI heuristic output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies deterministic regex/numeric rules inside `aiController.classifyAccount` in-memory and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as classifyAccount
    C->>Ctrl: POST /api/v1/books/ai/classify-account
    Ctrl-->>C: 200 heuristic result
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(n)$ pure in-memory rules without DB queries or external AI API latency.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/ai/classify-account" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"name":"AWS Cloud Bill","description":"Monthly EC2 hosting"}'
```

**14. Observations**
- **Low (`src/domains/books/controllers/aiController.ts:L7-46`):** Deterministic local regex heuristics labeled as AI endpoints.

---

### API-0399: AI Suggest Cost Center & Department Dimensions (`POST /api/v1/books/ai/suggest-dimensions`)

**1. Overview**
- **Purpose & Business Use Case:** Rule-based heuristic helper (`aiController.suggestDimensions`) jo GL classification, dimensions ya journal anomaly flags suggest karta hai (no external LLM call).
- **Method & Full Endpoint:** `POST /api/v1/books/ai/suggest-dimensions`
- **Module, Handler & Source:** `Books - ai` | `suggestDimensions` (`src/domains/books/controllers/aiController.ts:L47-73`) | `src/domains/books/routes/aiRoutes.ts:7 (mount app.ts:700)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `suggestDimensions` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `description` | `string` | Yes | No | `None` | Keyword regex rules | Transaction narration. |

- **Complete Valid JSON Example:**
```json
{
  "description": "Facebook ads lead generation campaign"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "description": "Facebook ads lead generation campaign"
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
    "costCenter": "Marketing",
    "department": "Growth",
    "confidence": 0.88
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `In-memory regex/numeric heuristics` | AI heuristic output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies deterministic regex/numeric rules inside `aiController.suggestDimensions` in-memory and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as suggestDimensions
    C->>Ctrl: POST /api/v1/books/ai/suggest-dimensions
    Ctrl-->>C: 200 heuristic result
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(n)$ pure in-memory rules without DB queries or external AI API latency.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/ai/suggest-dimensions" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"description":"Facebook ads lead generation campaign"}'
```

**14. Observations**
- **Low (`src/domains/books/controllers/aiController.ts:L47-73`):** Deterministic local regex heuristics labeled as AI endpoints.

---

### API-0400: AI Detect Journal Entry Anomalies (`POST /api/v1/books/ai/detect-anomalies`)

**1. Overview**
- **Purpose & Business Use Case:** Rule-based heuristic helper (`aiController.detectAnomalies`) jo GL classification, dimensions ya journal anomaly flags suggest karta hai (no external LLM call).
- **Method & Full Endpoint:** `POST /api/v1/books/ai/detect-anomalies`
- **Module, Handler & Source:** `Books - ai` | `detectAnomalies` (`src/domains/books/controllers/aiController.ts:L74-95`) | `src/domains/books/routes/aiRoutes.ts:8 (mount app.ts:700)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `detectAnomalies` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `journals` | `Array<Journal>` | Yes | No | `None` | Checks weekends, round amounts, high totals | Journal list to score. |

- **Complete Valid JSON Example:**
```json
{
  "journals": [
    {
      "_id": "1",
      "total": 500000,
      "date": "2026-11-29"
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "journals": [
    {
      "_id": "1",
      "total": 500000,
      "date": "2026-11-29"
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
    "anomalies": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `In-memory regex/numeric heuristics` | AI heuristic output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Applies deterministic regex/numeric rules inside `aiController.detectAnomalies` in-memory and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as detectAnomalies
    C->>Ctrl: POST /api/v1/books/ai/detect-anomalies
    Ctrl-->>C: 200 heuristic result
```

**10. Database Operations**
None

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
$O(n)$ pure in-memory rules without DB queries or external AI API latency.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/ai/detect-anomalies" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"journals":[{"_id":"1","total":500000,"date":"2026-11-29"}]}'
```

**14. Observations**
- **Low (`src/domains/books/controllers/aiController.ts:L74-95`):** Deterministic local regex heuristics labeled as AI endpoints.

---

### API-0401: List Manual Journals (`GET /api/v1/books/journals`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `getJournals` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/journals`
- **Module, Handler & Source:** `Books - journal` | `getJournals` (`src/domains/books/controllers/journalController.ts:7-17`) | `src/domains/books/routes/journalRoutes.ts:6 (mount app.ts:701)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getJournals` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `Journal[]` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.getJournals` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getJournals
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/journals
    Ctrl->>DB: getJournals + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `getJournals` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0402: Get Journal by ID (`GET /api/v1/books/journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `getJournalById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/journals/:id`
- **Module, Handler & Source:** `Books - journal` | `getJournalById` (`src/domains/books/controllers/journalController.ts:18-32`) | `src/domains/books/routes/journalRoutes.ts:7 (mount app.ts:701)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getJournalById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.getJournalById` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getJournalById
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/journals/:id
    Ctrl->>DB: getJournalById + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `getJournalById` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/journals/<JRN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0403: Create Manual Journal (Double-Entry Verified) (`POST /api/v1/books/journals`)

**1. Overview**
- **Purpose & Business Use Case:** Double-entry balance (`|totalDebit - totalCredit| <= 0.01`) verify karke `Journal` (`JRN-XXXXX`) save karta hai, `manual_journals` Approval Rule check karta hai aur Published hone par `LedgerService.postTransaction` run karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/journals`
- **Module, Handler & Source:** `Books - journal` | `createJournal` (`src/domains/books/controllers/journalController.ts:33-136`) | `src/domains/books/routes/journalRoutes.ts:8 (mount app.ts:701)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `lineItems / lines` | `Array<{ account, debits, credits, description, contact, costCenter, department }>` | Yes | No | `[]` | `Math.abs(totalDebit - totalCredit) <= 0.01` enforced on create (`L68`) | Balanced debit/credit lines. |
| `journalNumber` | `string` | No | No | `Auto `JRN-00001`` | Count per org | Journal voucher number. |
| `date` | `string (ISO Date)` | Yes | No | `None` | Date | Posting date. |
| `reportingMethod` | `string` | No | No | `"accrual"` | accrual / cash | Accounting basis. |
| `status` | `string` | No | No | `"Published"` | Draft / Pending / Published | Evaluates `manual_journals` threshold. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "notes": "Accrued payroll provision",
  "lineItems": [
    {
      "account": "<EXP_COA_ID>",
      "debits": 50000,
      "credits": 0
    },
    {
      "account": "<LIAB_COA_ID>",
      "debits": 0,
      "credits": 50000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "lineItems": [
    {
      "account": "Salary Expense",
      "debits": 1000,
      "credits": 0
    },
    {
      "account": "Salary Payable",
      "debits": 0,
      "credits": 1000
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
  "data": {
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Double-entry violation: Debits (<D>) do not equal Credits (<C>)` | Unbalanced journal lines (`L68-70`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Validates debits == credits (`<= 0.01`), evaluates `manual_journals` approval threshold, saves `Journal`, then posts `LedgerService.postTransaction` if `Published`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/journals
    Ctrl->>DB: createJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals, ledgerentries` | `createJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
Posts balanced `LedgerEntry` records via `LedgerService.postTransaction` (or submits `ApprovalRequest`).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0404: Update Manual Journal (`PUT /api/v1/books/journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `updateJournal` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/journals/:id`
- **Module, Handler & Source:** `Books - journal` | `updateJournal` (`src/domains/books/controllers/journalController.ts:137-150`) | `src/domains/books/routes/journalRoutes.ts:9 (mount app.ts:701)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `lineItems / lines` | `Array<{ account, debits, credits, description, contact, costCenter, department }>` | No | No | `[]` | `Math.abs(totalDebit - totalCredit) <= 0.01` enforced on create (`L68`) | Balanced debit/credit lines. |
| `journalNumber` | `string` | No | No | `Auto `JRN-00001`` | Count per org | Journal voucher number. |
| `date` | `string (ISO Date)` | No | No | `None` | Date | Posting date. |
| `reportingMethod` | `string` | No | No | `"accrual"` | accrual / cash | Accounting basis. |
| `status` | `string` | No | No | `"Published"` | Draft / Pending / Published | Evaluates `manual_journals` threshold. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "notes": "Accrued payroll provision",
  "lineItems": [
    {
      "account": "<EXP_COA_ID>",
      "debits": 50000,
      "credits": 0
    },
    {
      "account": "<LIAB_COA_ID>",
      "debits": 0,
      "credits": 50000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "lineItems": [
    {
      "account": "Salary Expense",
      "debits": 1000,
      "credits": 0
    },
    {
      "account": "Salary Payable",
      "debits": 0,
      "credits": 1000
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
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.updateJournal` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: PUT /api/v1/books/journals/:id
    Ctrl->>DB: updateJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `updateJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/journals/<JRN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0405: Delete Manual Journal (`DELETE /api/v1/books/journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `deleteJournal` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/journals/:id`
- **Module, Handler & Source:** `Books - journal` | `deleteJournal` (`src/domains/books/controllers/journalController.ts:151-164`) | `src/domains/books/routes/journalRoutes.ts:10 (mount app.ts:701)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Journal deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.deleteJournal` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: DELETE /api/v1/books/journals/:id
    Ctrl->>DB: deleteJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `deleteJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/journals/<JRN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0406: Reverse Published Journal (`POST /api/v1/books/journals/:id/reverse`)

**1. Overview**
- **Purpose & Business Use Case:** Published journal ke debits aur credits swap karke counter-journal (`<JRN>-REV`) banata hai, original ko `"Reversed"` mark karta hai aur `LedgerService` post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/journals/:id/reverse`
- **Module, Handler & Source:** `Books - journal` | `reverseJournal` (`src/domains/books/controllers/journalController.ts:165-228`) | `src/domains/books/routes/journalRoutes.ts:11 (mount app.ts:701)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `reverseJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `reversalDate` | `string (ISO Date)` | No | Yes | `new Date()` | Date | Effective date of reversal entry. |
| `reversalReason` | `string` | No | Yes | `Auto narration` | String | Audit note. |

- **Complete Valid JSON Example:**
```json
{
  "reversalDate": "2026-11-28",
  "reversalReason": "Duplicate accrual entry"
}
```
- **Minimum Valid JSON Example:**
```json
{}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Journal is already reversed` | Original status is already `Reversed` (`L173`). |
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Swaps `debits`/`credits` into new `<JRN>-REV` Journal, updates original to `"Reversed"`, posts reversal to `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as reverseJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/journals/:id/reverse
    Ctrl->>DB: reverseJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals, ledgerentries` | `reverseJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
Posts balanced `LedgerEntry` records via `LedgerService.postTransaction` (or submits `ApprovalRequest`).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/journals/<JRN_ID>/reverse" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0407: List Manual Journals (`GET /api/v1/books/accountant/journals`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `getJournals` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/journals`
- **Module, Handler & Source:** `Books - journal` | `getJournals` (`src/domains/books/controllers/journalController.ts:7-17`) | `src/domains/books/routes/journalRoutes.ts:6 (mount app.ts:701)`
- **Status & Version:** Active (Alias of `/api/v1/books/journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getJournals` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `Journal[]` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.getJournals` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getJournals
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/accountant/journals
    Ctrl->>DB: getJournals + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `getJournals` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0408: Get Journal by ID (`GET /api/v1/books/accountant/journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `getJournalById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/journals/:id`
- **Module, Handler & Source:** `Books - journal` | `getJournalById` (`src/domains/books/controllers/journalController.ts:18-32`) | `src/domains/books/routes/journalRoutes.ts:7 (mount app.ts:701)`
- **Status & Version:** Active (Alias of `/api/v1/books/journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getJournalById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.getJournalById` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getJournalById
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/accountant/journals/:id
    Ctrl->>DB: getJournalById + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `getJournalById` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/journals/<JRN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0409: Create Manual Journal (Double-Entry Verified) (`POST /api/v1/books/accountant/journals`)

**1. Overview**
- **Purpose & Business Use Case:** Double-entry balance (`|totalDebit - totalCredit| <= 0.01`) verify karke `Journal` (`JRN-XXXXX`) save karta hai, `manual_journals` Approval Rule check karta hai aur Published hone par `LedgerService.postTransaction` run karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/journals`
- **Module, Handler & Source:** `Books - journal` | `createJournal` (`src/domains/books/controllers/journalController.ts:33-136`) | `src/domains/books/routes/journalRoutes.ts:8 (mount app.ts:701)`
- **Status & Version:** Active (Alias of `/api/v1/books/journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `lineItems / lines` | `Array<{ account, debits, credits, description, contact, costCenter, department }>` | Yes | No | `[]` | `Math.abs(totalDebit - totalCredit) <= 0.01` enforced on create (`L68`) | Balanced debit/credit lines. |
| `journalNumber` | `string` | No | No | `Auto `JRN-00001`` | Count per org | Journal voucher number. |
| `date` | `string (ISO Date)` | Yes | No | `None` | Date | Posting date. |
| `reportingMethod` | `string` | No | No | `"accrual"` | accrual / cash | Accounting basis. |
| `status` | `string` | No | No | `"Published"` | Draft / Pending / Published | Evaluates `manual_journals` threshold. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "notes": "Accrued payroll provision",
  "lineItems": [
    {
      "account": "<EXP_COA_ID>",
      "debits": 50000,
      "credits": 0
    },
    {
      "account": "<LIAB_COA_ID>",
      "debits": 0,
      "credits": 50000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "lineItems": [
    {
      "account": "Salary Expense",
      "debits": 1000,
      "credits": 0
    },
    {
      "account": "Salary Payable",
      "debits": 0,
      "credits": 1000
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
  "data": {
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Double-entry violation: Debits (<D>) do not equal Credits (<C>)` | Unbalanced journal lines (`L68-70`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Validates debits == credits (`<= 0.01`), evaluates `manual_journals` approval threshold, saves `Journal`, then posts `LedgerService.postTransaction` if `Published`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/accountant/journals
    Ctrl->>DB: createJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals, ledgerentries` | `createJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
Posts balanced `LedgerEntry` records via `LedgerService.postTransaction` (or submits `ApprovalRequest`).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0410: Update Manual Journal (`PUT /api/v1/books/accountant/journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `updateJournal` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/accountant/journals/:id`
- **Module, Handler & Source:** `Books - journal` | `updateJournal` (`src/domains/books/controllers/journalController.ts:137-150`) | `src/domains/books/routes/journalRoutes.ts:9 (mount app.ts:701)`
- **Status & Version:** Active (Alias of `/api/v1/books/journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `lineItems / lines` | `Array<{ account, debits, credits, description, contact, costCenter, department }>` | No | No | `[]` | `Math.abs(totalDebit - totalCredit) <= 0.01` enforced on create (`L68`) | Balanced debit/credit lines. |
| `journalNumber` | `string` | No | No | `Auto `JRN-00001`` | Count per org | Journal voucher number. |
| `date` | `string (ISO Date)` | No | No | `None` | Date | Posting date. |
| `reportingMethod` | `string` | No | No | `"accrual"` | accrual / cash | Accounting basis. |
| `status` | `string` | No | No | `"Published"` | Draft / Pending / Published | Evaluates `manual_journals` threshold. |

- **Complete Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "notes": "Accrued payroll provision",
  "lineItems": [
    {
      "account": "<EXP_COA_ID>",
      "debits": 50000,
      "credits": 0
    },
    {
      "account": "<LIAB_COA_ID>",
      "debits": 0,
      "credits": 50000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "date": "2026-11-26",
  "lineItems": [
    {
      "account": "Salary Expense",
      "debits": 1000,
      "credits": 0
    },
    {
      "account": "Salary Payable",
      "debits": 0,
      "credits": 1000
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
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.updateJournal` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: PUT /api/v1/books/accountant/journals/:id
    Ctrl->>DB: updateJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `updateJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/accountant/journals/<JRN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0411: Delete Manual Journal (`DELETE /api/v1/books/accountant/journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `Journal` `deleteJournal` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/accountant/journals/:id`
- **Module, Handler & Source:** `Books - journal` | `deleteJournal` (`src/domains/books/controllers/journalController.ts:151-164`) | `src/domains/books/routes/journalRoutes.ts:10 (mount app.ts:701)`
- **Status & Version:** Active (Alias of `/api/v1/books/journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Journal deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `Journal.deleteJournal` scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: DELETE /api/v1/books/accountant/journals/:id
    Ctrl->>DB: deleteJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` | `deleteJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
None (`updateJournal`/`deleteJournal` do NOT update/delete associated `LedgerEntry` rows!).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/accountant/journals/<JRN_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0412: Reverse Published Journal (`POST /api/v1/books/accountant/journals/:id/reverse`)

**1. Overview**
- **Purpose & Business Use Case:** Published journal ke debits aur credits swap karke counter-journal (`<JRN>-REV`) banata hai, original ko `"Reversed"` mark karta hai aur `LedgerService` post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/journals/:id/reverse`
- **Module, Handler & Source:** `Books - journal` | `reverseJournal` (`src/domains/books/controllers/journalController.ts:165-228`) | `src/domains/books/routes/journalRoutes.ts:11 (mount app.ts:701)`
- **Status & Version:** Active (Alias of `/api/v1/books/journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `reverseJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `reversalDate` | `string (ISO Date)` | No | Yes | `new Date()` | Date | Effective date of reversal entry. |
| `reversalReason` | `string` | No | Yes | `Auto narration` | String | Audit note. |

- **Complete Valid JSON Example:**
```json
{
  "reversalDate": "2026-11-28",
  "reversalReason": "Duplicate accrual entry"
}
```
- **Minimum Valid JSON Example:**
```json
{}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1jrn...",
    "journalNumber": "JRN-00001",
    "status": "Published"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Journal` | Journal payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Journal is already reversed` | Original status is already `Reversed` (`L173`). |
| `404` | None | `Journal not found` | Journal missing in org. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Swaps `debits`/`credits` into new `<JRN>-REV` Journal, updates original to `"Reversed"`, posts reversal to `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as reverseJournal
    participant DB as MongoDB (journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/accountant/journals/:id/reverse
    Ctrl->>DB: reverseJournal + LedgerService (on create/reverse)
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals, ledgerentries` | `reverseJournal` | `{ orgId }` (Note: `deleteJournal`/`updateJournal` omit GL ledger reversal!) | `_id` | None |

**11. Side Effects and Dependencies**
Posts balanced `LedgerEntry` records via `LedgerService.postTransaction` (or submits `ApprovalRequest`).

**12. Security and Performance**
**Medium (`journalController.ts:137-164`):** `updateJournal`/`deleteJournal` mutate/delete Journal documents without updating or voiding corresponding `LedgerEntry` records.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/journals/<JRN_ID>/reverse" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/journalController.ts:137-164`):** Direct edit/delete leaves stale GL rows in `LedgerEntry` unlike `reverseJournal`.

---

### API-0413: List Recurring Journals (`GET /api/v1/books/recurring-journals`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule getRecurringJournals endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/recurring-journals`
- **Module, Handler & Source:** `Books - recurringJournal` | `getRecurringJournals` (`src/domains/books/controllers/recurringJournalController.ts:4-13`) | `src/domains/books/routes/recurringJournalRoutes.ts:6 (mount app.ts:702)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getRecurringJournals` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `RecurringJournal[]` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.getRecurringJournals` (with `orgId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringJournals
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: GET /api/v1/books/recurring-journals
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `getRecurringJournals` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
No server scheduler runs `nextRunDate`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/recurring-journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0414: Get Recurring Journal by ID (`GET /api/v1/books/recurring-journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule getRecurringJournalById endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/recurring-journals/:id`
- **Module, Handler & Source:** `Books - recurringJournal` | `getRecurringJournalById` (`src/domains/books/controllers/recurringJournalController.ts:15-23`) | `src/domains/books/routes/recurringJournalRoutes.ts:7 (mount app.ts:702)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getRecurringJournalById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1rj...",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Profile ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.getRecurringJournalById` (WITHOUT `orgId` check!).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringJournalById
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: GET /api/v1/books/recurring-journals/:id
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `getRecurringJournalById` | NONE (`_id` only!) | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
**High Cross-Tenant IDOR (`recurringJournalController.ts:15-67`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` lack `orgId` filter.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/recurring-journals/<RJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0415: Create Recurring Journal Profile (`POST /api/v1/books/recurring-journals`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule createRecurringJournal endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/recurring-journals`
- **Module, Handler & Source:** `Books - recurringJournal` | `createRecurringJournal` (`src/domains/books/controllers/recurringJournalController.ts:25-45`) | `src/domains/books/routes/recurringJournalRoutes.ts:8 (mount app.ts:702)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createRecurringJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `profileName` | `string` | Yes | No | `None` | String | Schedule name. |
| `startsOn` | `string (ISO Date)` | Yes | No | `None` | Initialized as `nextRunDate` (`L35`) | First run date. |
| `endsOn / endsAfterOccurrences` | `Date / number` | No | Yes | `None` | Optional termination criteria | Stop condition. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "Monthly Depreciation",
  "startsOn": "2026-12-01",
  "repeatEvery": "1 month",
  "lineItems": []
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Monthly Adj",
  "startsOn": "2026-12-01"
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
    "_id": "66f1rj...",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.createRecurringJournal` (with `orgId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createRecurringJournal
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: POST /api/v1/books/recurring-journals
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `createRecurringJournal` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
No server scheduler runs `nextRunDate`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/recurring-journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0416: Toggle Recurring Journal Status (`PATCH /api/v1/books/recurring-journals/:id/status`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule updateRecurringJournalStatus endpoint.
- **Method & Full Endpoint:** `PATCH /api/v1/books/recurring-journals/:id/status`
- **Module, Handler & Source:** `Books - recurringJournal` | `updateRecurringJournalStatus` (`src/domains/books/controllers/recurringJournalController.ts:47-57`) | `src/domains/books/routes/recurringJournalRoutes.ts:9 (mount app.ts:702)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateRecurringJournalStatus` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `status` | `string` | Yes | No | `None` | Active / Paused | Target status. |

- **Complete Valid JSON Example:**
```json
{
  "status": "Paused"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "status": "Paused"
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
    "_id": "66f1rj...",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Profile ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.updateRecurringJournalStatus` (WITHOUT `orgId` check!).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateRecurringJournalStatus
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: PATCH /api/v1/books/recurring-journals/:id/status
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `updateRecurringJournalStatus` | NONE (`_id` only!) | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
**High Cross-Tenant IDOR (`recurringJournalController.ts:15-67`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` lack `orgId` filter.

**13. cURL Example**
```bash
curl -X PATCH "https://api.example.com/api/v1/books/recurring-journals/<RJ_ID>/status" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0417: Delete Recurring Journal (`DELETE /api/v1/books/recurring-journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule deleteRecurringJournal endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/recurring-journals/:id`
- **Module, Handler & Source:** `Books - recurringJournal` | `deleteRecurringJournal` (`src/domains/books/controllers/recurringJournalController.ts:59-67`) | `src/domains/books/routes/recurringJournalRoutes.ts:10 (mount app.ts:702)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteRecurringJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted successfully"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Profile ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.deleteRecurringJournal` (WITHOUT `orgId` check!).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteRecurringJournal
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: DELETE /api/v1/books/recurring-journals/:id
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `deleteRecurringJournal` | NONE (`_id` only!) | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
**High Cross-Tenant IDOR (`recurringJournalController.ts:15-67`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` lack `orgId` filter.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/recurring-journals/<RJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0418: List Recurring Journals (`GET /api/v1/books/accountant/recurring-journals`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule getRecurringJournals endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/recurring-journals`
- **Module, Handler & Source:** `Books - recurringJournal` | `getRecurringJournals` (`src/domains/books/controllers/recurringJournalController.ts:4-13`) | `src/domains/books/routes/recurringJournalRoutes.ts:6 (mount app.ts:702)`
- **Status & Version:** Active (Alias of `/api/v1/books/recurring-journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getRecurringJournals` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `RecurringJournal[]` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.getRecurringJournals` (with `orgId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringJournals
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: GET /api/v1/books/accountant/recurring-journals
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `getRecurringJournals` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
No server scheduler runs `nextRunDate`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/recurring-journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0419: Get Recurring Journal by ID (`GET /api/v1/books/accountant/recurring-journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule getRecurringJournalById endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/recurring-journals/:id`
- **Module, Handler & Source:** `Books - recurringJournal` | `getRecurringJournalById` (`src/domains/books/controllers/recurringJournalController.ts:15-23`) | `src/domains/books/routes/recurringJournalRoutes.ts:7 (mount app.ts:702)`
- **Status & Version:** Active (Alias of `/api/v1/books/recurring-journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getRecurringJournalById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1rj...",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Profile ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.getRecurringJournalById` (WITHOUT `orgId` check!).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRecurringJournalById
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: GET /api/v1/books/accountant/recurring-journals/:id
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `getRecurringJournalById` | NONE (`_id` only!) | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
**High Cross-Tenant IDOR (`recurringJournalController.ts:15-67`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` lack `orgId` filter.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/recurring-journals/<RJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0420: Create Recurring Journal Profile (`POST /api/v1/books/accountant/recurring-journals`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule createRecurringJournal endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/recurring-journals`
- **Module, Handler & Source:** `Books - recurringJournal` | `createRecurringJournal` (`src/domains/books/controllers/recurringJournalController.ts:25-45`) | `src/domains/books/routes/recurringJournalRoutes.ts:8 (mount app.ts:702)`
- **Status & Version:** Active (Alias of `/api/v1/books/recurring-journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createRecurringJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `profileName` | `string` | Yes | No | `None` | String | Schedule name. |
| `startsOn` | `string (ISO Date)` | Yes | No | `None` | Initialized as `nextRunDate` (`L35`) | First run date. |
| `endsOn / endsAfterOccurrences` | `Date / number` | No | Yes | `None` | Optional termination criteria | Stop condition. |

- **Complete Valid JSON Example:**
```json
{
  "profileName": "Monthly Depreciation",
  "startsOn": "2026-12-01",
  "repeatEvery": "1 month",
  "lineItems": []
}
```
- **Minimum Valid JSON Example:**
```json
{
  "profileName": "Monthly Adj",
  "startsOn": "2026-12-01"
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
    "_id": "66f1rj...",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.createRecurringJournal` (with `orgId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createRecurringJournal
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: POST /api/v1/books/accountant/recurring-journals
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `createRecurringJournal` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
No server scheduler runs `nextRunDate`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/recurring-journals" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0421: Toggle Recurring Journal Status (`PATCH /api/v1/books/accountant/recurring-journals/:id/status`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule updateRecurringJournalStatus endpoint.
- **Method & Full Endpoint:** `PATCH /api/v1/books/accountant/recurring-journals/:id/status`
- **Module, Handler & Source:** `Books - recurringJournal` | `updateRecurringJournalStatus` (`src/domains/books/controllers/recurringJournalController.ts:47-57`) | `src/domains/books/routes/recurringJournalRoutes.ts:9 (mount app.ts:702)`
- **Status & Version:** Active (Alias of `/api/v1/books/recurring-journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateRecurringJournalStatus` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `status` | `string` | Yes | No | `None` | Active / Paused | Target status. |

- **Complete Valid JSON Example:**
```json
{
  "status": "Paused"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "status": "Paused"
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
    "_id": "66f1rj...",
    "status": "Active"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Profile ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.updateRecurringJournalStatus` (WITHOUT `orgId` check!).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateRecurringJournalStatus
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: PATCH /api/v1/books/accountant/recurring-journals/:id/status
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `updateRecurringJournalStatus` | NONE (`_id` only!) | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
**High Cross-Tenant IDOR (`recurringJournalController.ts:15-67`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` lack `orgId` filter.

**13. cURL Example**
```bash
curl -X PATCH "https://api.example.com/api/v1/books/accountant/recurring-journals/<RJ_ID>/status" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0422: Delete Recurring Journal (`DELETE /api/v1/books/accountant/recurring-journals/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Standing `RecurringJournal` schedule deleteRecurringJournal endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/accountant/recurring-journals/:id`
- **Module, Handler & Source:** `Books - recurringJournal` | `deleteRecurringJournal` (`src/domains/books/controllers/recurringJournalController.ts:59-67`) | `src/domains/books/routes/recurringJournalRoutes.ts:10 (mount app.ts:702)`
- **Status & Version:** Active (Alias of `/api/v1/books/recurring-journals*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteRecurringJournal` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted successfully"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `RecurringJournal` | Recurring journal record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Profile ID missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `RecurringJournal.deleteRecurringJournal` (WITHOUT `orgId` check!).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteRecurringJournal
    participant DB as MongoDB (recurringjournals)
    C->>Ctrl: DELETE /api/v1/books/accountant/recurring-journals/:id
    Ctrl->>DB: RecurringJournal operation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `recurringjournals` | `deleteRecurringJournal` | NONE (`_id` only!) | `_id` | None |

**11. Side Effects and Dependencies**
None (no active backend cron polls `nextRunDate`).

**12. Security and Performance**
**High Cross-Tenant IDOR (`recurringJournalController.ts:15-67`):** `findById`/`findByIdAndUpdate`/`findByIdAndDelete` lack `orgId` filter.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/accountant/recurring-journals/<RJ_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/recurringJournalController.ts:15-67`):** Unscoped ID endpoints + missing background recurring runner.

---

### API-0423: List Unreconciled & Matched Bank Statement Feeds (`GET /api/v1/books/reconciliation`)

**1. Overview**
- **Purpose & Business Use Case:** `BankStatementLine` feeds ke saath `BankingRule` + keyword heuristics se suggested ChartOfAccount predictions return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/reconciliation`
- **Module, Handler & Source:** `Books - reconciliation` | `getReconciliationFeeds` (`src/domains/books/controllers/reconciliationController.ts:38-90`) | `src/domains/books/routes/reconciliationRoutes.ts:11 (mount app.ts:703)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReconciliationFeeds` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string (ObjectId)` | No | `None` | Optional bank account filter | `66f1ba...` | Filter feeds by BankAccount. |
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
| `data` | `BankStatementLine[]` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.getReconciliationFeeds` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getReconciliationFeeds
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/reconciliation
    Ctrl->>DB: getReconciliationFeeds
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `getReconciliationFeeds` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reconciliation" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0424: List Unreconciled & Matched Bank Statement Feeds (`GET /api/v1/books/reconciliation/feeds`)

**1. Overview**
- **Purpose & Business Use Case:** `BankStatementLine` feeds ke saath `BankingRule` + keyword heuristics se suggested ChartOfAccount predictions return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/reconciliation/feeds`
- **Module, Handler & Source:** `Books - reconciliation` | `getReconciliationFeeds` (`src/domains/books/controllers/reconciliationController.ts:38-90`) | `src/domains/books/routes/reconciliationRoutes.ts:12 (mount app.ts:703)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReconciliationFeeds` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string (ObjectId)` | No | `None` | Optional bank account filter | `66f1ba...` | Filter feeds by BankAccount. |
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
| `data` | `BankStatementLine[]` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.getReconciliationFeeds` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getReconciliationFeeds
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/reconciliation/feeds
    Ctrl->>DB: getReconciliationFeeds
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `getReconciliationFeeds` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reconciliation/feeds" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0425: Confirm Bank Feed Match & Post GL (`POST /api/v1/books/reconciliation/feeds/:feedId/confirm`)

**1. Overview**
- **Purpose & Business Use Case:** Bank feed ko COA account se match karke `Journal` (`RECON-...`) + `LedgerService.postTransaction` create karta hai aur `BankAccount.unreconciledBalance` adjust karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/reconciliation/feeds/:feedId/confirm`
- **Module, Handler & Source:** `Books - reconciliation` | `confirmMatch` (`src/domains/books/controllers/reconciliationController.ts:91-220`) | `src/domains/books/routes/reconciliationRoutes.ts:13 (mount app.ts:703)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `confirmMatch` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `feedId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | BankStatementLine `_id`. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountId` | `string (ObjectId)` | Yes | No | `None` | Must exist in `ChartOfAccount` for `orgId` | Target offset GL account. |
| `createAs` | `string` | No | Yes | `"Expense" / "Deposit"` | Transaction type label | Accounting voucher label. |
| `notes` | `string` | No | Yes | `None` | String | Reconciliation note. |

- **Complete Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>",
  "createAs": "Expense",
  "notes": "Bank service charges"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>"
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
    "reconciled": true,
    "reconciledCount": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Feed statement line not found / Associated bank account not found` | Feed or bank account missing (`L100,115,229`). |
| `400` | None | `Statement line is already reconciled` | Invalid state transition (`L103,231`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.confirmMatch` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as confirmMatch
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/reconciliation/feeds/:feedId/confirm
    Ctrl->>DB: confirmMatch
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `confirmMatch` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates published `Journal`, posts double-entry `LedgerEntry` via `LedgerService.postTransaction`, updates `BankAccount.unreconciledBalance`.

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/reconciliation/feeds/<FEED_ID>/confirm" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:91-220`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0426: Unmatch Reconciled Bank Feed & Void GL (`POST /api/v1/books/reconciliation/feeds/:feedId/unmatch`)

**1. Overview**
- **Purpose & Business Use Case:** Reconciled feed ko revert karke `"Unreconciled"` karta hai aur linked `Journal` + `LedgerService.voidTransaction` void karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/reconciliation/feeds/:feedId/unmatch`
- **Module, Handler & Source:** `Books - reconciliation` | `unmatchFeed` (`src/domains/books/controllers/reconciliationController.ts:221-258`) | `src/domains/books/routes/reconciliationRoutes.ts:14 (mount app.ts:703)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `unmatchFeed` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `feedId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | BankStatementLine `_id`. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Reconciliation unmatched successfully",
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Feed statement line not found / Associated bank account not found` | Feed or bank account missing (`L100,115,229`). |
| `400` | None | `Feed is not reconciled` | Invalid state transition (`L103,231`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.unmatchFeed` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as unmatchFeed
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/reconciliation/feeds/:feedId/unmatch
    Ctrl->>DB: unmatchFeed
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `unmatchFeed` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Calls `LedgerService.voidTransaction` & marks Journal void.

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/reconciliation/feeds/<FEED_ID>/unmatch" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0427: Auto-Reconcile Feeds via Banking Rules (`POST /api/v1/books/reconciliation/auto-reconcile`)

**1. Overview**
- **Purpose & Business Use Case:** All `"Unreconciled"` bank statement lines par org ki active `BankingRule` entries match karke batch GL reconciliation run karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/reconciliation/auto-reconcile`
- **Module, Handler & Source:** `Books - reconciliation` | `autoReconcile` (`src/domains/books/controllers/reconciliationController.ts:259-364`) | `src/domains/books/routes/reconciliationRoutes.ts:15 (mount app.ts:703)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `autoReconcile` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string (ObjectId)` | No | Yes | `All org bank accounts` | ObjectId | Optional target bank account. |

- **Complete Valid JSON Example:**
```json
{
  "bankAccountId": "<BANK_ACC_ID>"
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
    "reconciled": true,
    "reconciledCount": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.autoReconcile` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as autoReconcile
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/reconciliation/auto-reconcile
    Ctrl->>DB: autoReconcile
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `autoReconcile` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates published `Journal`, posts double-entry `LedgerEntry` via `LedgerService.postTransaction`, updates `BankAccount.unreconciledBalance`.

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/reconciliation/auto-reconcile" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0428: Bank Feed & Balance Summary (`GET /api/v1/books/banking/accounts/summary`)

**1. Overview**
- **Purpose & Business Use Case:** Books Banking module `BankAccount` / `BankStatementLine` `getBankFeedSummary` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/banking/accounts/summary`
- **Module, Handler & Source:** `Books - bankAccount` | `getBankFeedSummary` (`src/domains/books/controllers/bankAccountController.ts:L270-302`) | `src/domains/books/routes/bankAccountRoutes.ts:14 (mount app.ts:704)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBankFeedSummary` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
  "data": {
    "_id": "66f1ba...",
    "accountName": "HDFC Corporate Checking"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BankAccount / BankStatementLine` | Bank account or import summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `bankAccountController.getBankFeedSummary` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBankFeedSummary
    participant DB as MongoDB (bankaccounts, bankstatementlines)
    C->>Ctrl: GET /api/v1/books/banking/accounts/summary
    Ctrl->>DB: getBankFeedSummary
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankaccounts, bankstatementlines` | `getBankFeedSummary` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly scoped by `orgId` across all 7 handlers!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/accounts/summary" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/bankAccountController.ts:L270-302`):** Tenant-scoped; statement import lacks deduplication on external bank `reference`.

---

### API-0429: List Bank & Credit Card Accounts (`GET /api/v1/books/banking/accounts`)

**1. Overview**
- **Purpose & Business Use Case:** Books Banking module `BankAccount` / `BankStatementLine` `getBankAccounts` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/banking/accounts`
- **Module, Handler & Source:** `Books - bankAccount` | `getBankAccounts` (`src/domains/books/controllers/bankAccountController.ts:L13-44`) | `src/domains/books/routes/bankAccountRoutes.ts:15 (mount app.ts:704)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBankAccounts` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `BankAccount[]` | Yes | `BankAccount / BankStatementLine` | Bank account or import summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `bankAccountController.getBankAccounts` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBankAccounts
    participant DB as MongoDB (bankaccounts, bankstatementlines)
    C->>Ctrl: GET /api/v1/books/banking/accounts
    Ctrl->>DB: getBankAccounts
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankaccounts, bankstatementlines` | `getBankAccounts` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly scoped by `orgId` across all 7 handlers!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/bankAccountController.ts:L13-44`):** Tenant-scoped; statement import lacks deduplication on external bank `reference`.

---

### API-0430: Get Bank Account & Statement Feeds (`GET /api/v1/books/banking/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Banking module `BankAccount` / `BankStatementLine` `getBankAccountById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/banking/accounts/:id`
- **Module, Handler & Source:** `Books - bankAccount` | `getBankAccountById` (`src/domains/books/controllers/bankAccountController.ts:L45-72`) | `src/domains/books/routes/bankAccountRoutes.ts:16 (mount app.ts:704)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBankAccountById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1ba...",
    "accountName": "HDFC Corporate Checking"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BankAccount / BankStatementLine` | Bank account or import summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Bank account not found` | Account missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `bankAccountController.getBankAccountById` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBankAccountById
    participant DB as MongoDB (bankaccounts, bankstatementlines)
    C->>Ctrl: GET /api/v1/books/banking/accounts/:id
    Ctrl->>DB: getBankAccountById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankaccounts, bankstatementlines` | `getBankAccountById` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly scoped by `orgId` across all 7 handlers!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/accounts/<BA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/bankAccountController.ts:L45-72`):** Tenant-scoped; statement import lacks deduplication on external bank `reference`.

---

### API-0431: Create Bank Account & Link/Create COA + Opening Balance GL (`POST /api/v1/books/banking/accounts`)

**1. Overview**
- **Purpose & Business Use Case:** Books Banking module `BankAccount` / `BankStatementLine` `createBankAccount` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/banking/accounts`
- **Module, Handler & Source:** `Books - bankAccount` | `createBankAccount` (`src/domains/books/controllers/bankAccountController.ts:L73-184`) | `src/domains/books/routes/bankAccountRoutes.ts:17 (mount app.ts:704)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createBankAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountName` | `string` | Yes | No | `None` | Required (`L78`) | Bank account display name. |
| `accountNumber / bankName / ifscCode / swiftCode / branch / currency` | `string` | No | Yes | `None` | Account metadata | Banking details. |
| `accountType` | `string` | No | No | `"Bank"` | Bank / CreditCard | Account classification. |
| `openingBalance / openingBalanceDate` | `number / Date` | No | No | `0` | > 0 posts opening GL via `LedgerService` | Opening balance. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "HDFC Corporate Checking",
  "accountType": "Bank",
  "bankName": "HDFC Bank",
  "accountNumber": "XXXX1234",
  "ifscCode": "HDFC0000123",
  "currency": "INR",
  "openingBalance": 500000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "HDFC Checking"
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
    "_id": "66f1ba...",
    "accountName": "HDFC Corporate Checking"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BankAccount / BankStatementLine` | Bank account or import summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Account Name is required` | Missing `accountName`. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `bankAccountController.createBankAccount` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createBankAccount
    participant DB as MongoDB (bankaccounts, bankstatementlines)
    C->>Ctrl: POST /api/v1/books/banking/accounts
    Ctrl->>DB: createBankAccount
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts, bankaccounts, ledgerentries` | `createBankAccount` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates linked `ChartOfAccount` (if `chartOfAccountId` omitted) and posts opening balance GL via `LedgerService`.

**12. Security and Performance**
Properly scoped by `orgId` across all 7 handlers!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/banking/accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/bankAccountController.ts:L73-184`):** Tenant-scoped; statement import lacks deduplication on external bank `reference`.

---

### API-0432: Update Bank Account (`PUT /api/v1/books/banking/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Banking module `BankAccount` / `BankStatementLine` `updateBankAccount` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/banking/accounts/:id`
- **Module, Handler & Source:** `Books - bankAccount` | `updateBankAccount` (`src/domains/books/controllers/bankAccountController.ts:L185-201`) | `src/domains/books/routes/bankAccountRoutes.ts:18 (mount app.ts:704)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateBankAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `accountName / isPrimary / status` | `string / boolean` | No | Yes | `None` | Schema validators | Account fields. |

- **Complete Valid JSON Example:**
```json
{
  "accountName": "HDFC Main Account"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountName": "HDFC Main Account"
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
    "_id": "66f1ba...",
    "accountName": "HDFC Corporate Checking"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BankAccount / BankStatementLine` | Bank account or import summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Bank account not found` | Account missing. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `bankAccountController.updateBankAccount` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateBankAccount
    participant DB as MongoDB (bankaccounts, bankstatementlines)
    C->>Ctrl: PUT /api/v1/books/banking/accounts/:id
    Ctrl->>DB: updateBankAccount
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankaccounts, bankstatementlines` | `updateBankAccount` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Properly scoped by `orgId` across all 7 handlers!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/banking/accounts/<BA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/bankAccountController.ts:L185-201`):** Tenant-scoped; statement import lacks deduplication on external bank `reference`.

---

### API-0433: Delete Bank Account & Unreconciled Feeds (`DELETE /api/v1/books/banking/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Books Banking module `BankAccount` / `BankStatementLine` `deleteBankAccount` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/banking/accounts/:id`
- **Module, Handler & Source:** `Books - bankAccount` | `deleteBankAccount` (`src/domains/books/controllers/bankAccountController.ts:L202-227`) | `src/domains/books/routes/bankAccountRoutes.ts:19 (mount app.ts:704)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteBankAccount` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1ba...",
    "accountName": "HDFC Corporate Checking"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BankAccount / BankStatementLine` | Bank account or import summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Cannot delete bank account with reconciled transactions. Deactivate it instead.` | Existing reconciled `BankStatementLine` (`L213`). |
| `404` | None | `Bank account not found` | Missing account (`L221`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `bankAccountController.deleteBankAccount` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteBankAccount
    participant DB as MongoDB (bankaccounts, bankstatementlines)
    C->>Ctrl: DELETE /api/v1/books/banking/accounts/:id
    Ctrl->>DB: deleteBankAccount
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankaccounts, bankstatementlines` | `deleteBankAccount` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Cascades delete to unreconciled `BankStatementLine` feeds.

**12. Security and Performance**
Properly scoped by `orgId` across all 7 handlers!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/banking/accounts/<BA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/bankAccountController.ts:L202-227`):** Tenant-scoped; statement import lacks deduplication on external bank `reference`.

---

### API-0434: Import Bulk Bank Statement Lines (`POST /api/v1/books/banking/accounts/import-statement`)

**1. Overview**
- **Purpose & Business Use Case:** Books Banking module `BankAccount` / `BankStatementLine` `importBankStatement` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/banking/accounts/import-statement`
- **Module, Handler & Source:** `Books - bankAccount` | `importBankStatement` (`src/domains/books/controllers/bankAccountController.ts:L229-269`) | `src/domains/books/routes/bankAccountRoutes.ts:20 (mount app.ts:704)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `importBankStatement` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string (ObjectId)` | Yes | No | `None` | Must belong to `orgId` (`L238`) | Target BankAccount ID. |
| `statements` | `Array<{ date, description, payee, reference, amount }>` | Yes | No | `None` | Non-empty Array (`L234`) | Statement lines (+ deposit, - withdrawal). |

- **Complete Valid JSON Example:**
```json
{
  "bankAccountId": "<BANK_ACC_ID>",
  "statements": [
    {
      "date": "2026-11-26",
      "description": "AWS Payment",
      "payee": "Amazon Web Services",
      "reference": "TXN991",
      "amount": -15000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "bankAccountId": "<BANK_ACC_ID>",
  "statements": [
    {
      "amount": -1000,
      "description": "Fee"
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
  "message": "Successfully imported 1 statement lines",
  "data": null,
  "importedCount": 1,
  "currentBalance": 485000
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object | null` | Yes | `BankAccount / BankStatementLine` | Bank account or import summary. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Valid bankAccountId and statements array required` | Invalid body (`L235`). |
| `404` | None | `Bank account not found` | Missing account (`L239`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `bankAccountController.importBankStatement` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as importBankStatement
    participant DB as MongoDB (bankaccounts, bankstatementlines)
    C->>Ctrl: POST /api/v1/books/banking/accounts/import-statement
    Ctrl->>DB: importBankStatement
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankaccounts, bankstatementlines` | `importBankStatement` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Increments `BankAccount.currentBalance` & `unreconciledBalance`.

**12. Security and Performance**
Properly scoped by `orgId` across all 7 handlers!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/banking/accounts/import-statement" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/bankAccountController.ts:L229-269`):** Tenant-scoped; statement import lacks deduplication on external bank `reference`.

---

### API-0435: List Unreconciled & Matched Bank Statement Feeds (`GET /api/v1/books/banking/reconciliation`)

**1. Overview**
- **Purpose & Business Use Case:** `BankStatementLine` feeds ke saath `BankingRule` + keyword heuristics se suggested ChartOfAccount predictions return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/banking/reconciliation`
- **Module, Handler & Source:** `Books - reconciliation` | `getReconciliationFeeds` (`src/domains/books/controllers/reconciliationController.ts:38-90`) | `src/domains/books/routes/reconciliationRoutes.ts:11 (mount app.ts:705)`
- **Status & Version:** Active (Alias of `/api/v1/books/reconciliation*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReconciliationFeeds` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string (ObjectId)` | No | `None` | Optional bank account filter | `66f1ba...` | Filter feeds by BankAccount. |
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
| `data` | `BankStatementLine[]` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.getReconciliationFeeds` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getReconciliationFeeds
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/banking/reconciliation
    Ctrl->>DB: getReconciliationFeeds
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `getReconciliationFeeds` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/reconciliation" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0436: List Unreconciled & Matched Bank Statement Feeds (`GET /api/v1/books/banking/reconciliation/feeds`)

**1. Overview**
- **Purpose & Business Use Case:** `BankStatementLine` feeds ke saath `BankingRule` + keyword heuristics se suggested ChartOfAccount predictions return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/banking/reconciliation/feeds`
- **Module, Handler & Source:** `Books - reconciliation` | `getReconciliationFeeds` (`src/domains/books/controllers/reconciliationController.ts:38-90`) | `src/domains/books/routes/reconciliationRoutes.ts:12 (mount app.ts:705)`
- **Status & Version:** Active (Alias of `/api/v1/books/reconciliation*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getReconciliationFeeds` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string (ObjectId)` | No | `None` | Optional bank account filter | `66f1ba...` | Filter feeds by BankAccount. |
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
| `data` | `BankStatementLine[]` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.getReconciliationFeeds` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getReconciliationFeeds
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/banking/reconciliation/feeds
    Ctrl->>DB: getReconciliationFeeds
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `getReconciliationFeeds` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/reconciliation/feeds" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0437: Confirm Bank Feed Match & Post GL (`POST /api/v1/books/banking/reconciliation/feeds/:feedId/confirm`)

**1. Overview**
- **Purpose & Business Use Case:** Bank feed ko COA account se match karke `Journal` (`RECON-...`) + `LedgerService.postTransaction` create karta hai aur `BankAccount.unreconciledBalance` adjust karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/banking/reconciliation/feeds/:feedId/confirm`
- **Module, Handler & Source:** `Books - reconciliation` | `confirmMatch` (`src/domains/books/controllers/reconciliationController.ts:91-220`) | `src/domains/books/routes/reconciliationRoutes.ts:13 (mount app.ts:705)`
- **Status & Version:** Active (Alias of `/api/v1/books/reconciliation*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `confirmMatch` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `feedId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | BankStatementLine `_id`. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountId` | `string (ObjectId)` | Yes | No | `None` | Must exist in `ChartOfAccount` for `orgId` | Target offset GL account. |
| `createAs` | `string` | No | Yes | `"Expense" / "Deposit"` | Transaction type label | Accounting voucher label. |
| `notes` | `string` | No | Yes | `None` | String | Reconciliation note. |

- **Complete Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>",
  "createAs": "Expense",
  "notes": "Bank service charges"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>"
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
    "reconciled": true,
    "reconciledCount": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Feed statement line not found / Associated bank account not found` | Feed or bank account missing (`L100,115,229`). |
| `400` | None | `Statement line is already reconciled` | Invalid state transition (`L103,231`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.confirmMatch` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as confirmMatch
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/banking/reconciliation/feeds/:feedId/confirm
    Ctrl->>DB: confirmMatch
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `confirmMatch` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates published `Journal`, posts double-entry `LedgerEntry` via `LedgerService.postTransaction`, updates `BankAccount.unreconciledBalance`.

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/banking/reconciliation/feeds/<FEED_ID>/confirm" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:91-220`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0438: Unmatch Reconciled Bank Feed & Void GL (`POST /api/v1/books/banking/reconciliation/feeds/:feedId/unmatch`)

**1. Overview**
- **Purpose & Business Use Case:** Reconciled feed ko revert karke `"Unreconciled"` karta hai aur linked `Journal` + `LedgerService.voidTransaction` void karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/banking/reconciliation/feeds/:feedId/unmatch`
- **Module, Handler & Source:** `Books - reconciliation` | `unmatchFeed` (`src/domains/books/controllers/reconciliationController.ts:221-258`) | `src/domains/books/routes/reconciliationRoutes.ts:14 (mount app.ts:705)`
- **Status & Version:** Active (Alias of `/api/v1/books/reconciliation*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `unmatchFeed` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `feedId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | BankStatementLine `_id`. |

**5. Query Params**
None

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Reconciliation unmatched successfully",
  "data": {}
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Feed statement line not found / Associated bank account not found` | Feed or bank account missing (`L100,115,229`). |
| `400` | None | `Feed is not reconciled` | Invalid state transition (`L103,231`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.unmatchFeed` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as unmatchFeed
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/banking/reconciliation/feeds/:feedId/unmatch
    Ctrl->>DB: unmatchFeed
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `unmatchFeed` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Calls `LedgerService.voidTransaction` & marks Journal void.

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/banking/reconciliation/feeds/<FEED_ID>/unmatch" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0439: Auto-Reconcile Feeds via Banking Rules (`POST /api/v1/books/banking/reconciliation/auto-reconcile`)

**1. Overview**
- **Purpose & Business Use Case:** All `"Unreconciled"` bank statement lines par org ki active `BankingRule` entries match karke batch GL reconciliation run karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/banking/reconciliation/auto-reconcile`
- **Module, Handler & Source:** `Books - reconciliation` | `autoReconcile` (`src/domains/books/controllers/reconciliationController.ts:259-364`) | `src/domains/books/routes/reconciliationRoutes.ts:15 (mount app.ts:705)`
- **Status & Version:** Active (Alias of `/api/v1/books/reconciliation*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `autoReconcile` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string (ObjectId)` | No | Yes | `All org bank accounts` | ObjectId | Optional target bank account. |

- **Complete Valid JSON Example:**
```json
{
  "bankAccountId": "<BANK_ACC_ID>"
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
    "reconciled": true,
    "reconciledCount": 1
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `BankStatementLine / Journal` | Reconciliation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `reconciliationController.autoReconcile` scoped by `orgId`, mutating `BankStatementLine`, `BankAccount`, `Journal`, and `LedgerService`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as autoReconcile
    participant DB as MongoDB (bankstatementlines, bankaccounts, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/banking/reconciliation/auto-reconcile
    Ctrl->>DB: autoReconcile
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines, bankingrules, bankaccounts, chartofaccounts, journals, ledgerentries` | `autoReconcile` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates published `Journal`, posts double-entry `LedgerEntry` via `LedgerService.postTransaction`, updates `BankAccount.unreconciledBalance`.

**12. Security and Performance**
Multi-step DB saves in `confirmMatch`/`autoReconcile` run sequentially without MongoDB transaction.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/banking/reconciliation/auto-reconcile" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/reconciliationController.ts:259-364`):** Feed, Journal, Ledger, and BankAccount updates execute non-atomically without `startSession()`.

---

### API-0445: Treasury 90-Day Cash Flow Forecast (`GET /api/v1/books/treasury/forecast`)

**1. Overview**
- **Purpose & Business Use Case:** Configured horizon (`days`, default `90`) ke liye expected inflows (open Invoices) aur outflows (open Bills) se multi-day treasury cash projection compute karta hai (`TreasuryForecastService`).
- **Method & Full Endpoint:** `GET /api/v1/books/treasury/forecast`
- **Module, Handler & Source:** `Books - treasuryForecast` | `getCashForecast` (`src/domains/books/controllers/treasuryForecastController.ts:8-18`) | `src/domains/books/routes/treasuryForecastRoutes.ts:6 (mount app.ts:711)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCashForecast` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `days` | `number` | No | `90` | Positive integer (`Number(req.query.days) || 90`) | `90` | Forecast horizon in days. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "currentCashBalance": 500000,
    "projectedInflows": 120000,
    "projectedOutflows": 45000,
    "timeline": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `TreasuryForecastService.getTreasuryForecast` | Cash forecast projection. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Resolves `orgId` (falls back to `"default-org"` literal if missing, `L5`).
2. Calls `TreasuryForecastService.getTreasuryForecast(orgId, horizon)` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCashForecast (L8)
    participant Svc as TreasuryForecastService
    C->>Ctrl: GET /api/v1/books/treasury/forecast?days=90
    Ctrl->>Svc: getTreasuryForecast(orgId, 90)
    Ctrl-->>C: 200 forecast
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankaccounts, invoices, bills, recurringinvoices, recurringbills` | `find` | `{ orgId }` (in service) | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Default `"default-org"` fallback (`L5`) if auth context lacks `req.org` and `x-org-id`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/treasury/forecast?days=90" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/treasuryForecastController.ts:5`):** Uses `"default-org"` fallback string when `orgId` header/org is missing.

---

### API-0446: GSTR-1 Outward Supplies Summary (`GET /api/v1/books/tax-compliance/gstr-1`)

**1. Overview**
- **Purpose & Business Use Case:** Indian statutory tax compliance report (`getGSTR1`) generated from Invoices/Bills/Payments by `GstComplianceService`.
- **Method & Full Endpoint:** `GET /api/v1/books/tax-compliance/gstr-1`
- **Module, Handler & Source:** `Books - gstCompliance` | `getGSTR1` (`src/domains/books/controllers/gstComplianceController.ts:L8-19`) | `src/domains/books/routes/gstComplianceRoutes.ts:11 (mount app.ts:712)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getGSTR1` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `month` | `number` | No | `Current month` | 1..12 | `11` | Return month. |
| `year` | `number` | No | `Current year` | YYYY | `2026` | Return year. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "totalTaxableValue": 100000,
    "totalTax": 18000,
    "b2b": [],
    "b2c": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `GstComplianceService` | Statutory return breakdown. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Delegates to `GstComplianceService` for `orgId` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getGSTR1
    participant Svc as GstComplianceService
    C->>Ctrl: GET /api/v1/books/tax-compliance/gstr-1
    Ctrl->>Svc: Compute summary
    Ctrl-->>C: 200 report JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, creditnotes, bills, vendorcredits` | `find / aggregate` | `{ orgId }` + period range | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Read-only aggregation; falls back to `"default-org"` literal on `L5` if `orgId` missing.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/tax-compliance/gstr-1?month=11&year=2026" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/gstComplianceController.ts:5`):** Hardcoded `"default-org"` fallback if `orgId` unresolved.

---

### API-0447: GSTR-2B Input Tax Credit Reconciliation (`GET /api/v1/books/tax-compliance/gstr-2b`)

**1. Overview**
- **Purpose & Business Use Case:** Indian statutory tax compliance report (`getGSTR2B`) generated from Invoices/Bills/Payments by `GstComplianceService`.
- **Method & Full Endpoint:** `GET /api/v1/books/tax-compliance/gstr-2b`
- **Module, Handler & Source:** `Books - gstCompliance` | `getGSTR2B` (`src/domains/books/controllers/gstComplianceController.ts:L21-32`) | `src/domains/books/routes/gstComplianceRoutes.ts:12 (mount app.ts:712)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getGSTR2B` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `month` | `number` | No | `Current month` | 1..12 | `11` | Return month. |
| `year` | `number` | No | `Current year` | YYYY | `2026` | Return year. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "totalTaxableValue": 100000,
    "totalTax": 18000,
    "b2b": [],
    "b2c": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `GstComplianceService` | Statutory return breakdown. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Delegates to `GstComplianceService` for `orgId` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getGSTR2B
    participant Svc as GstComplianceService
    C->>Ctrl: GET /api/v1/books/tax-compliance/gstr-2b
    Ctrl->>Svc: Compute summary
    Ctrl-->>C: 200 report JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, creditnotes, bills, vendorcredits` | `find / aggregate` | `{ orgId }` + period range | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Read-only aggregation; falls back to `"default-org"` literal on `L5` if `orgId` missing.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/tax-compliance/gstr-2b?month=11&year=2026" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/gstComplianceController.ts:5`):** Hardcoded `"default-org"` fallback if `orgId` unresolved.

---

### API-0448: GSTR-3B Monthly Tax Liability Summary (`GET /api/v1/books/tax-compliance/gstr-3b`)

**1. Overview**
- **Purpose & Business Use Case:** Indian statutory tax compliance report (`getGSTR3B`) generated from Invoices/Bills/Payments by `GstComplianceService`.
- **Method & Full Endpoint:** `GET /api/v1/books/tax-compliance/gstr-3b`
- **Module, Handler & Source:** `Books - gstCompliance` | `getGSTR3B` (`src/domains/books/controllers/gstComplianceController.ts:L34-45`) | `src/domains/books/routes/gstComplianceRoutes.ts:13 (mount app.ts:712)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getGSTR3B` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `month` | `number` | No | `Current month` | 1..12 | `11` | Return month. |
| `year` | `number` | No | `Current year` | YYYY | `2026` | Return year. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "totalTaxableValue": 100000,
    "totalTax": 18000,
    "b2b": [],
    "b2c": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `GstComplianceService` | Statutory return breakdown. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Delegates to `GstComplianceService` for `orgId` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getGSTR3B
    participant Svc as GstComplianceService
    C->>Ctrl: GET /api/v1/books/tax-compliance/gstr-3b
    Ctrl->>Svc: Compute summary
    Ctrl-->>C: 200 report JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices, creditnotes, bills, vendorcredits` | `find / aggregate` | `{ orgId }` + period range | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Read-only aggregation; falls back to `"default-org"` literal on `L5` if `orgId` missing.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/tax-compliance/gstr-3b?month=11&year=2026" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/gstComplianceController.ts:5`):** Hardcoded `"default-org"` fallback if `orgId` unresolved.

---

### API-0449: TDS Form 26Q Quarterly Return Summary (`GET /api/v1/books/tax-compliance/tds-26q`)

**1. Overview**
- **Purpose & Business Use Case:** Indian statutory tax compliance report (`getTdsReturn`) generated from Invoices/Bills/Payments by `GstComplianceService`.
- **Method & Full Endpoint:** `GET /api/v1/books/tax-compliance/tds-26q`
- **Module, Handler & Source:** `Books - gstCompliance` | `getTdsReturn` (`src/domains/books/controllers/gstComplianceController.ts:L47-58`) | `src/domains/books/routes/gstComplianceRoutes.ts:14 (mount app.ts:712)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTdsReturn` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `quarter` | `number` | No | `Current quarter` | 1..4 | `3` | Fiscal quarter. |
| `year` | `number` | No | `Current year` | YYYY | `2026` | Calendar year. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "totalTaxableValue": 100000,
    "totalTax": 18000,
    "b2b": [],
    "b2c": []
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `GstComplianceService` | Statutory return breakdown. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Delegates to `GstComplianceService` for `orgId` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTdsReturn
    participant Svc as GstComplianceService
    C->>Ctrl: GET /api/v1/books/tax-compliance/tds-26q
    Ctrl->>Svc: Compute summary
    Ctrl-->>C: 200 report JSON
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `paymentsmade, bills, expenses` | `find / aggregate` | `{ orgId }` + period range | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Read-only aggregation; falls back to `"default-org"` literal on `L5` if `orgId` missing.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/tax-compliance/tds-26q?quarter=3&year=2026" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/gstComplianceController.ts:5`):** Hardcoded `"default-org"` fallback if `orgId` unresolved.

---

### API-0450: List Fiscal Years for Closing (Auto-Seeds Active FY) (`GET /api/v1/books/closing/fiscal-years`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke Fiscal Years list karta hai aur agar koi FiscalYear exist na kare toh current Apr–Mar `FY YYYY-(YYYY+1)` with 4 quarters Q1–Q4 auto-seed karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/closing/fiscal-years`
- **Module, Handler & Source:** `Books - yearEndClosing` | `getFiscalYears` (`src/domains/books/controllers/yearEndClosingController.ts:9-38`) | `src/domains/books/routes/yearEndClosingRoutes.ts:10 (mount app.ts:713)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getFiscalYears` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `FiscalYear[]` | No | `YearEndClosingService / FiscalYear` | Closing data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries `FiscalYear.find({ orgId })`; auto-creates FY with 4 quarterly periods if empty.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getFiscalYears
    participant Svc as YearEndClosingService
    C->>Ctrl: GET /api/v1/books/closing/fiscal-years
    Ctrl->>Svc: getFiscalYears
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears` | `getFiscalYears` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates initial `FiscalYear` document on first GET if collection is empty for org!

**12. Security and Performance**
**Medium Side-Effect on GET (`YearEndClosingService.ts:53-64`):** `previewClosing` (a GET endpoint!) saves a new `Retained Earnings` `ChartOfAccount` document to DB if absent!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/closing/fiscal-years" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/yearEndClosingController.ts:9`):** Defaults missing `orgId` to `"default-org"`.

---

### API-0451: Preview Year-End Closing P&L Transfer (`GET /api/v1/books/closing/preview`)

**1. Overview**
- **Purpose & Business Use Case:** Target/active open FiscalYear ke Revenue vs Expense balances aggregate karke Net Income -> Retained Earnings closing entry preview aur pending Drafts/Unreconciled warnings dikhata hai.
- **Method & Full Endpoint:** `GET /api/v1/books/closing/preview`
- **Module, Handler & Source:** `Books - yearEndClosing` | `previewClosing` (`src/domains/books/controllers/yearEndClosingController.ts:40-59`) | `src/domains/books/routes/yearEndClosingRoutes.ts:11 (mount app.ts:713)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `previewClosing` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "netIncome": 250000,
    "retainedEarnings": 250000,
    "unreconciledFeeds": 0,
    "draftJournals": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `YearEndClosingService / FiscalYear` | Closing data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Fiscal Year not found / Fiscal Year already closed / <service error>` | Thrown by `YearEndClosingService` (`L57,70`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves active unclosed `FiscalYear` if param omitted; runs `YearEndClosingService.previewYearEndClosing`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as previewClosing
    participant Svc as YearEndClosingService
    C->>Ctrl: GET /api/v1/books/closing/preview
    Ctrl->>Svc: previewClosing
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears, chartofaccounts, ledgerentries, journals, bankstatementlines, transactionlocks` | `previewClosing` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
May auto-create `Retained Earnings` COA (`YearEndClosingService.ts:53-64`) even on GET `/preview`!!

**12. Security and Performance**
**Medium Side-Effect on GET (`YearEndClosingService.ts:53-64`):** `previewClosing` (a GET endpoint!) saves a new `Retained Earnings` `ChartOfAccount` document to DB if absent!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/closing/preview" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/services/YearEndClosingService.ts:53-64`):** Read-only GET `/preview` mutates DB by inserting `Retained Earnings` COA if missing.

---

### API-0452: Preview Year-End Closing P&L Transfer (`GET /api/v1/books/closing/preview/:fiscalYearId`)

**1. Overview**
- **Purpose & Business Use Case:** Target/active open FiscalYear ke Revenue vs Expense balances aggregate karke Net Income -> Retained Earnings closing entry preview aur pending Drafts/Unreconciled warnings dikhata hai.
- **Method & Full Endpoint:** `GET /api/v1/books/closing/preview/:fiscalYearId`
- **Module, Handler & Source:** `Books - yearEndClosing` | `previewClosing` (`src/domains/books/controllers/yearEndClosingController.ts:40-59`) | `src/domains/books/routes/yearEndClosingRoutes.ts:11 (mount app.ts:713)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `previewClosing` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `fiscalYearId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | FiscalYear `_id`. |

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
    "netIncome": 250000,
    "retainedEarnings": 250000,
    "unreconciledFeeds": 0,
    "draftJournals": 0
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `YearEndClosingService / FiscalYear` | Closing data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Fiscal Year not found / Fiscal Year already closed / <service error>` | Thrown by `YearEndClosingService` (`L57,70`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves active unclosed `FiscalYear` if param omitted; runs `YearEndClosingService.previewYearEndClosing`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as previewClosing
    participant Svc as YearEndClosingService
    C->>Ctrl: GET /api/v1/books/closing/preview/:fiscalYearId
    Ctrl->>Svc: previewClosing
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears, chartofaccounts, ledgerentries, journals, bankstatementlines, transactionlocks` | `previewClosing` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
May auto-create `Retained Earnings` COA (`YearEndClosingService.ts:53-64`) even on GET `/preview`!!

**12. Security and Performance**
**Medium Side-Effect on GET (`YearEndClosingService.ts:53-64`):** `previewClosing` (a GET endpoint!) saves a new `Retained Earnings` `ChartOfAccount` document to DB if absent!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/closing/preview/<FY_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/services/YearEndClosingService.ts:53-64`):** Read-only GET `/preview` mutates DB by inserting `Retained Earnings` COA if missing.

---

### API-0453: Execute Year-End Closing & Lock Fiscal Year (`POST /api/v1/books/closing/execute`)

**1. Overview**
- **Purpose & Business Use Case:** Year-end closing Journal (`Income` & `Expense` zero out -> `Retained Earnings`) post karta hai aur `FiscalYear` ko permanently lock karta hai (`YearEndClosingService.executeYearEndClosing`).
- **Method & Full Endpoint:** `POST /api/v1/books/closing/execute`
- **Module, Handler & Source:** `Books - yearEndClosing` | `executeClosing` (`src/domains/books/controllers/yearEndClosingController.ts:61-72`) | `src/domains/books/routes/yearEndClosingRoutes.ts:12 (mount app.ts:713)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `executeClosing` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `notes` | `string` | No | Yes | `None` | String | Closing audit notes. |

- **Complete Valid JSON Example:**
```json
{
  "notes": "FY 2025-26 Audited Close"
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
    "closed": true,
    "journalId": "66f1jrn..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `YearEndClosingService / FiscalYear` | Closing data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Fiscal Year not found / Fiscal Year already closed / <service error>` | Thrown by `YearEndClosingService` (`L57,70`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes closing P&L zero-out journal to Retained Earnings and locks `FiscalYear`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as executeClosing
    participant Svc as YearEndClosingService
    C->>Ctrl: POST /api/v1/books/closing/execute
    Ctrl->>Svc: executeClosing
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears, chartofaccounts, ledgerentries, journals, bankstatementlines, transactionlocks` | `executeClosing` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates Retained Earnings COA (if missing), posts closing `LedgerEntry` + `Journal`, updates `FiscalYear.isClosed = true` and `TransactionLock`.

**12. Security and Performance**
**Medium Side-Effect on GET (`YearEndClosingService.ts:53-64`):** `previewClosing` (a GET endpoint!) saves a new `Retained Earnings` `ChartOfAccount` document to DB if absent!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/closing/execute" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/yearEndClosingController.ts:61`):** Defaults missing `orgId` to `"default-org"`.

---

### API-0454: Execute Year-End Closing & Lock Fiscal Year (`POST /api/v1/books/closing/execute/:fiscalYearId`)

**1. Overview**
- **Purpose & Business Use Case:** Year-end closing Journal (`Income` & `Expense` zero out -> `Retained Earnings`) post karta hai aur `FiscalYear` ko permanently lock karta hai (`YearEndClosingService.executeYearEndClosing`).
- **Method & Full Endpoint:** `POST /api/v1/books/closing/execute/:fiscalYearId`
- **Module, Handler & Source:** `Books - yearEndClosing` | `executeClosing` (`src/domains/books/controllers/yearEndClosingController.ts:61-72`) | `src/domains/books/routes/yearEndClosingRoutes.ts:12 (mount app.ts:713)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `executeClosing` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `fiscalYearId` | `string (ObjectId)` | Yes | Mongoose ObjectId | `66f1doc...` | FiscalYear `_id`. |

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `notes` | `string` | No | Yes | `None` | String | Closing audit notes. |

- **Complete Valid JSON Example:**
```json
{
  "notes": "FY 2025-26 Audited Close"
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
    "closed": true,
    "journalId": "66f1jrn..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `YearEndClosingService / FiscalYear` | Closing data. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Fiscal Year not found / Fiscal Year already closed / <service error>` | Thrown by `YearEndClosingService` (`L57,70`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes closing P&L zero-out journal to Retained Earnings and locks `FiscalYear`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as executeClosing
    participant Svc as YearEndClosingService
    C->>Ctrl: POST /api/v1/books/closing/execute/:fiscalYearId
    Ctrl->>Svc: executeClosing
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fiscalyears, chartofaccounts, ledgerentries, journals, bankstatementlines, transactionlocks` | `executeClosing` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Creates Retained Earnings COA (if missing), posts closing `LedgerEntry` + `Journal`, updates `FiscalYear.isClosed = true` and `TransactionLock`.

**12. Security and Performance**
**Medium Side-Effect on GET (`YearEndClosingService.ts:53-64`):** `previewClosing` (a GET endpoint!) saves a new `Retained Earnings` `ChartOfAccount` document to DB if absent!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/closing/execute/<FY_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/yearEndClosingController.ts:61`):** Defaults missing `orgId` to `"default-org"`.

---

### API-0455: Sales/GST Tax Rate — List (`GET /api/v1/books/taxes`)

**1. Overview**
- **Purpose & Business Use Case:** GST/VAT compound or simple tax group (`totalRate` auto-calculated) getTaxes endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/taxes`
- **Module, Handler & Source:** `Books - tax` | `getTaxes` (`src/domains/books/controllers/taxController.ts:8-50`) | `src/domains/books/routes/taxRoutes.ts:13 (mount app.ts:714)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTaxes` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array` | No | `Tax` | Tax payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/saves tax configuration scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getTaxes
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/taxes
    Ctrl->>DB: getTaxes
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `taxes` | `getTaxes` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Auto-calculates compound component percentages cleanly.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/taxes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/taxController.ts`):** Clean tax calculation.

---

### API-0456: Sales/GST Tax Rate — Create (`POST /api/v1/books/taxes`)

**1. Overview**
- **Purpose & Business Use Case:** GST/VAT compound or simple tax group (`totalRate` auto-calculated) createTax endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/taxes`
- **Module, Handler & Source:** `Books - tax` | `createTax` (`src/domains/books/controllers/taxController.ts:8-50`) | `src/domains/books/routes/taxRoutes.ts:14 (mount app.ts:714)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createTax` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name / regime / taxType` | `string` | Yes | No | `None` | GST/VAT components | Tax metadata. |
| `components` | `Array<{ name, rate, isCompound, accountId }>` | No | No | `[]` | Computes effective `totalRate` (`L24-33`) | Tax components. |

- **Complete Valid JSON Example:**
```json
{
  "name": "GST 18%",
  "regime": "GST",
  "taxType": "Output",
  "components": [
    {
      "name": "CGST",
      "rate": 9
    },
    {
      "name": "SGST",
      "rate": 9
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "GST 18%",
  "regime": "GST",
  "taxType": "Output"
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
    "_id": "66f1tax...",
    "totalRate": 18
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Tax` | Tax payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/saves tax configuration scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createTax
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/taxes
    Ctrl->>DB: createTax
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `taxes` | `createTax` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Auto-calculates compound component percentages cleanly.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/taxes" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/taxController.ts`):** Clean tax calculation.

---

### API-0457: Sales/GST Tax Rate — Delete (`DELETE /api/v1/books/taxes/:id`)

**1. Overview**
- **Purpose & Business Use Case:** GST/VAT compound or simple tax group (`totalRate` auto-calculated) deleteTax endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/taxes/:id`
- **Module, Handler & Source:** `Books - tax` | `deleteTax` (`src/domains/books/controllers/taxController.ts:8-50`) | `src/domains/books/routes/taxRoutes.ts:15 (mount app.ts:714)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteTax` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Tax deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `Tax` | Tax payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `findByIdAndDelete(req.params.id)` WITHOUT checking `orgId` (`L45,78`)!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteTax
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/taxes/:id
    Ctrl->>DB: deleteTax
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `taxes` | `deleteTax` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`taxController.ts:45,78`):** `deleteTax`/`deleteWithholdingTax` delete any org's tax config by `_id` without checking `orgId`!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/taxes/<TAX_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/taxController.ts:45,78`):** Unscoped `findByIdAndDelete` lacks `orgId` check.

---

### API-0458: Withholding Tax (TDS/TCS) — List (`GET /api/v1/books/taxes/withholding`)

**1. Overview**
- **Purpose & Business Use Case:** TDS/TCS Section rate getWithholdingTaxes endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/taxes/withholding`
- **Module, Handler & Source:** `Books - tax` | `getWithholdingTaxes` (`src/domains/books/controllers/taxController.ts:55-83`) | `src/domains/books/routes/taxRoutes.ts:17 (mount app.ts:714)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getWithholdingTaxes` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array` | No | `WithholdingTax` | Tax payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/saves tax configuration scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getWithholdingTaxes
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/taxes/withholding
    Ctrl->>DB: getWithholdingTaxes
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `withholdingtaxes` | `getWithholdingTaxes` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Auto-calculates compound component percentages cleanly.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/taxes/withholding" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/taxController.ts`):** Clean tax calculation.

---

### API-0459: Withholding Tax (TDS/TCS) — Create (`POST /api/v1/books/taxes/withholding`)

**1. Overview**
- **Purpose & Business Use Case:** TDS/TCS Section rate createWithholdingTax endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/taxes/withholding`
- **Module, Handler & Source:** `Books - tax` | `createWithholdingTax` (`src/domains/books/controllers/taxController.ts:55-83`) | `src/domains/books/routes/taxRoutes.ts:18 (mount app.ts:714)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createWithholdingTax` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name / sectionCode` | `string` | Yes | No | `None` | Strings | TDS section e.g. 194J. |
| `rate` | `number` | Yes | No | `None` | Percentage | Withholding rate. |

- **Complete Valid JSON Example:**
```json
{
  "name": "194J Professional",
  "sectionCode": "194J",
  "rate": 10
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "194J",
  "sectionCode": "194J",
  "rate": 10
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
    "_id": "66f1tax...",
    "totalRate": 18
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `WithholdingTax` | Tax payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Queries/saves tax configuration scoped by `orgId`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createWithholdingTax
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/books/taxes/withholding
    Ctrl->>DB: createWithholdingTax
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `withholdingtaxes` | `createWithholdingTax` | `{ orgId }` | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Auto-calculates compound component percentages cleanly.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/taxes/withholding" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/taxController.ts`):** Clean tax calculation.

---

### API-0460: Withholding Tax (TDS/TCS) — Delete (`DELETE /api/v1/books/taxes/withholding/:id`)

**1. Overview**
- **Purpose & Business Use Case:** TDS/TCS Section rate deleteWithholdingTax endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/taxes/withholding/:id`
- **Module, Handler & Source:** `Books - tax` | `deleteWithholdingTax` (`src/domains/books/controllers/taxController.ts:55-83`) | `src/domains/books/routes/taxRoutes.ts:19 (mount app.ts:714)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteWithholdingTax` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Withholding Tax deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `object` | No | `WithholdingTax` | Tax payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `findByIdAndDelete(req.params.id)` WITHOUT checking `orgId` (`L45,78`)!

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteWithholdingTax
    participant DB as MongoDB
    C->>Ctrl: DELETE /api/v1/books/taxes/withholding/:id
    Ctrl->>DB: deleteWithholdingTax
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `withholdingtaxes` | `deleteWithholdingTax` | NONE (`_id` only, missing `orgId`!) | `_id` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
**High Cross-Tenant IDOR (`taxController.ts:45,78`):** `deleteTax`/`deleteWithholdingTax` delete any org's tax config by `_id` without checking `orgId`!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/taxes/withholding/<TAX_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/books/controllers/taxController.ts:45,78`):** Unscoped `findByIdAndDelete` lacks `orgId` check.

---

### API-0461: List / Auto-Seed Asset Categories (`GET /api/v1/books/fixed-assets/categories`)

**1. Overview**
- **Purpose & Business Use Case:** Fixed Asset management `getCategories` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/fixed-assets/categories`
- **Module, Handler & Source:** `Books - fixedAsset` | `getCategories` (`src/domains/books/controllers/fixedAssetController.ts:L14-44`) | `src/domains/books/routes/fixedAssetRoutes.ts:14 (mount app.ts:715)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCategories` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `FixedAsset / AssetCategory` | Fixed asset response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `fixedAssetController.getCategories` (`queries/creates FixedAsset or auto-seeds AssetCategory`).

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getCategories
    participant DB as MongoDB (fixedassets, assetcategories, journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/fixed-assets/categories
    Ctrl->>DB: getCategories
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fixedassets, assetcategories` | `getCategories` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Auto-seeds default asset categories on GET if none exist for `orgId`.

**12. Security and Performance**
Multi-asset loop in `runDepreciation` has no idempotency lock per month/period (calling twice in same month double-depreciates!).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/fixed-assets/categories" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/fixedAssetController.ts:L14-44`):** Tenant-scoped.

---

### API-0462: Create Fixed Asset Category (`POST /api/v1/books/fixed-assets/categories`)

**1. Overview**
- **Purpose & Business Use Case:** Fixed Asset management `createCategory` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/fixed-assets/categories`
- **Module, Handler & Source:** `Books - fixedAsset` | `createCategory` (`src/domains/books/controllers/fixedAssetController.ts:L45-66`) | `src/domains/books/routes/fixedAssetRoutes.ts:15 (mount app.ts:715)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createCategory` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | Yes | No | `None` | String | Category name. |
| `depreciationMethod` | `string` | No | No | `"Straight_Line"` | `Straight_Line` | `Declining_Balance` | Depreciation method. |
| `defaultUsefulLifeMonths` | `number` | No | No | `36` | Months | Default lifespan. |
| `assetAccountId / depreciationAccountId / accumulatedDepreciationAccountId` | `string` | No | Yes | `None` | COA IDs | GL mapping accounts. |

- **Complete Valid JSON Example:**
```json
{
  "name": "IT Hardware",
  "depreciationMethod": "Straight_Line",
  "defaultUsefulLifeMonths": 36
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "IT Hardware"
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
    "processedCount": 2,
    "totalDepreciationPosted": 12000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `FixedAsset / AssetCategory` | Fixed asset response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `fixedAssetController.createCategory` (`queries/creates FixedAsset or auto-seeds AssetCategory`).

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as createCategory
    participant DB as MongoDB (fixedassets, assetcategories, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/fixed-assets/categories
    Ctrl->>DB: createCategory
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fixedassets, assetcategories` | `createCategory` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-asset loop in `runDepreciation` has no idempotency lock per month/period (calling twice in same month double-depreciates!).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/fixed-assets/categories" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/fixedAssetController.ts:L45-66`):** Tenant-scoped.

---

### API-0463: Fixed Asset Depreciation & Net Book Value Schedule (`GET /api/v1/books/fixed-assets/schedule`)

**1. Overview**
- **Purpose & Business Use Case:** Fixed Asset management `getAssetSchedule` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/fixed-assets/schedule`
- **Module, Handler & Source:** `Books - fixedAsset` | `getAssetSchedule` (`src/domains/books/controllers/fixedAssetController.ts:L342-382`) | `src/domains/books/routes/fixedAssetRoutes.ts:16 (mount app.ts:715)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAssetSchedule` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `FixedAsset / AssetCategory` | Fixed asset response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `fixedAssetController.getAssetSchedule` (`queries/creates FixedAsset or auto-seeds AssetCategory`).

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getAssetSchedule
    participant DB as MongoDB (fixedassets, assetcategories, journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/fixed-assets/schedule
    Ctrl->>DB: getAssetSchedule
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fixedassets, assetcategories` | `getAssetSchedule` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-asset loop in `runDepreciation` has no idempotency lock per month/period (calling twice in same month double-depreciates!).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/fixed-assets/schedule" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/fixedAssetController.ts:L342-382`):** Tenant-scoped.

---

### API-0464: List Fixed Assets (`GET /api/v1/books/fixed-assets`)

**1. Overview**
- **Purpose & Business Use Case:** Fixed Asset management `getAssets` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/fixed-assets`
- **Module, Handler & Source:** `Books - fixedAsset` | `getAssets` (`src/domains/books/controllers/fixedAssetController.ts:L67-76`) | `src/domains/books/routes/fixedAssetRoutes.ts:17 (mount app.ts:715)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAssets` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `FixedAsset / AssetCategory` | Fixed asset response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `fixedAssetController.getAssets` (`queries/creates FixedAsset or auto-seeds AssetCategory`).

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getAssets
    participant DB as MongoDB (fixedassets, assetcategories, journals, ledgerentries)
    C->>Ctrl: GET /api/v1/books/fixed-assets
    Ctrl->>DB: getAssets
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fixedassets, assetcategories` | `getAssets` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-asset loop in `runDepreciation` has no idempotency lock per month/period (calling twice in same month double-depreciates!).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/fixed-assets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/fixedAssetController.ts:L67-76`):** Tenant-scoped.

---

### API-0465: Register New Fixed Asset (`POST /api/v1/books/fixed-assets`)

**1. Overview**
- **Purpose & Business Use Case:** Fixed Asset management `createAsset` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/fixed-assets`
- **Module, Handler & Source:** `Books - fixedAsset` | `createAsset` (`src/domains/books/controllers/fixedAssetController.ts:L77-120`) | `src/domains/books/routes/fixedAssetRoutes.ts:18 (mount app.ts:715)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createAsset` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `assetName` | `string` | Yes | No | `None` | String | Asset name. |
| `categoryId` | `string (ObjectId)` | Yes | No | `None` | Ref `AssetCategory` | Category ID. |
| `purchaseDate / purchasePrice / salvageValue / usefulLifeMonths` | `Date / number` | Yes | No | `None` | Cost & lifespan parameters | Acquisition parameters. |

- **Complete Valid JSON Example:**
```json
{
  "assetName": "MacBook Pro M4",
  "categoryId": "<CAT_ID>",
  "purchaseDate": "2026-10-01",
  "purchasePrice": 240000,
  "salvageValue": 24000,
  "usefulLifeMonths": 36,
  "depreciationMethod": "Straight_Line"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "assetName": "MacBook Pro M4",
  "categoryId": "<CAT_ID>",
  "purchasePrice": 240000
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
    "processedCount": 2,
    "totalDepreciationPosted": 12000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `FixedAsset / AssetCategory` | Fixed asset response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `fixedAssetController.createAsset` (`queries/creates FixedAsset or auto-seeds AssetCategory`).

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as createAsset
    participant DB as MongoDB (fixedassets, assetcategories, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/fixed-assets
    Ctrl->>DB: createAsset
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fixedassets, assetcategories` | `createAsset` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
Multi-asset loop in `runDepreciation` has no idempotency lock per month/period (calling twice in same month double-depreciates!).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/fixed-assets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/fixedAssetController.ts:L77-120`):** Tenant-scoped.

---

### API-0466: Run Monthly Depreciation Batch & Post GL (`POST /api/v1/books/fixed-assets/depreciation-run`)

**1. Overview**
- **Purpose & Business Use Case:** Org ke sabhi `Active` Fixed Assets par `Straight_Line` ya `Declining_Balance` monthly depreciation calculate karke `DEPR-...` Journal aur `LedgerService` post karta hai aur `currentBookValue` reduce karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/fixed-assets/depreciation-run`
- **Module, Handler & Source:** `Books - fixedAsset` | `runDepreciation` (`src/domains/books/controllers/fixedAssetController.ts:L121-227`) | `src/domains/books/routes/fixedAssetRoutes.ts:19 (mount app.ts:715)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `runDepreciation` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `runDate` | `string (ISO Date)` | No | Yes | `Date.now()` | Date | Depreciation posting period date. |

- **Complete Valid JSON Example:**
```json
{
  "runDate": "2026-11-30"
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
    "processedCount": 2,
    "totalDepreciationPosted": 12000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `FixedAsset / AssetCategory` | Fixed asset response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `fixedAssetController.runDepreciation` (`creates Journal + posts LedgerService`).

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as runDepreciation
    participant DB as MongoDB (fixedassets, assetcategories, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/fixed-assets/depreciation-run
    Ctrl->>DB: runDepreciation
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fixedassets, assetcategories, journals, ledgerentries` | `runDepreciation` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Posts double-entry `Journal` and `LedgerEntry` rows; `runDepreciation` updates asset `status` to `"Fully_Depreciated"` at salvage floor.

**12. Security and Performance**
Multi-asset loop in `runDepreciation` has no idempotency lock per month/period (calling twice in same month double-depreciates!).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/fixed-assets/depreciation-run" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/fixedAssetController.ts:121-226`):** No duplicate-run guard per billing month (`lastDepreciationDate` not checked).

---

### API-0467: Dispose / Sell Fixed Asset & Post Gain/Loss GL (`POST /api/v1/books/fixed-assets/:id/dispose`)

**1. Overview**
- **Purpose & Business Use Case:** Fixed Asset ko sell/scrap karta hai, `saleProceeds` vs `currentBookValue` se Realized Gain/Loss GL (`Fixed Asset Disposal`) post karta hai aur `status: "Disposed"` mark karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/fixed-assets/:id/dispose`
- **Module, Handler & Source:** `Books - fixedAsset` | `disposeAsset` (`src/domains/books/controllers/fixedAssetController.ts:L228-341`) | `src/domains/books/routes/fixedAssetRoutes.ts:20 (mount app.ts:715)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `disposeAsset` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `disposalDate` | `string (ISO Date)` | No | Yes | `Date.now()` | Date | Disposal date. |
| `saleProceeds` | `number` | No | No | `0` | Number | Cash/bank proceeds received. |
| `bankAccountId` | `string (ObjectId)` | No | Yes | `None` | Ref `BankAccount` | Deposit bank account. |
| `disposalReason` | `string` | No | Yes | `None` | String | Sale/scrap note. |

- **Complete Valid JSON Example:**
```json
{
  "disposalDate": "2026-11-28",
  "saleProceeds": 120000,
  "bankAccountId": "<BA_ID>",
  "disposalReason": "Upgraded fleet"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "saleProceeds": 0,
  "disposalReason": "Scrapped"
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
    "processedCount": 2,
    "totalDepreciationPosted": 12000
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `FixedAsset / AssetCategory` | Fixed asset response. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Asset not found` | Missing asset (`L234`). |
| `400` | None | `Asset is already disposed` | Status already Disposed. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Executes `fixedAssetController.disposeAsset` (`creates Journal + posts LedgerService`).

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as disposeAsset
    participant DB as MongoDB (fixedassets, assetcategories, journals, ledgerentries)
    C->>Ctrl: POST /api/v1/books/fixed-assets/:id/dispose
    Ctrl->>DB: disposeAsset
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `fixedassets, assetcategories, journals, ledgerentries` | `disposeAsset` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Posts double-entry `Journal` and `LedgerEntry` rows; `runDepreciation` updates asset `status` to `"Fully_Depreciated"` at salvage floor.

**12. Security and Performance**
Multi-asset loop in `runDepreciation` has no idempotency lock per month/period (calling twice in same month double-depreciates!).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/fixed-assets/<ASSET_ID>/dispose" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/fixedAssetController.ts:L228-341`):** Tenant-scoped.

---

### API-0468: List Budget Scenarios (`GET /api/v1/books/budgets`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `getScenarios` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/budgets`
- **Module, Handler & Source:** `Books - budget` | `getScenarios` (`src/domains/books/controllers/budgetController.ts:12-21`) | `src/domains/books/routes/budgetRoutes.ts:13 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getScenarios` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getScenarios` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getScenarios
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/budgets
    Ctrl->>DB: getScenarios
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `getScenarios` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/budgets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0469: Create Budget Scenario (`POST /api/v1/books/budgets`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `createScenario` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/budgets`
- **Module, Handler & Source:** `Books - budget` | `createScenario` (`src/domains/books/controllers/budgetController.ts:22-33`) | `src/domains/books/routes/budgetRoutes.ts:14 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createScenario` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name / fiscalYearId / type / periodType / description` | `string` | Yes (name) | Yes | `None` | Budget scenario metadata | Scenario details. |

- **Complete Valid JSON Example:**
```json
{
  "name": "FY 2026 Operating Budget",
  "fiscalYearId": "<FY_ID>",
  "type": "Expense",
  "periodType": "Monthly"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "FY 2026 Budget"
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.createScenario` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createScenario
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/budgets
    Ctrl->>DB: createScenario
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `createScenario` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/budgets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0470: List Budget Scenarios (`GET /api/v1/books/budgets/scenarios`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `getScenarios` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/budgets/scenarios`
- **Module, Handler & Source:** `Books - budget` | `getScenarios` (`src/domains/books/controllers/budgetController.ts:12-21`) | `src/domains/books/routes/budgetRoutes.ts:15 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getScenarios` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getScenarios` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getScenarios
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/budgets/scenarios
    Ctrl->>DB: getScenarios
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `getScenarios` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/budgets/scenarios" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0471: Create Budget Scenario (`POST /api/v1/books/budgets/scenarios`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `createScenario` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/budgets/scenarios`
- **Module, Handler & Source:** `Books - budget` | `createScenario` (`src/domains/books/controllers/budgetController.ts:22-33`) | `src/domains/books/routes/budgetRoutes.ts:16 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createScenario` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name / fiscalYearId / type / periodType / description` | `string` | Yes (name) | Yes | `None` | Budget scenario metadata | Scenario details. |

- **Complete Valid JSON Example:**
```json
{
  "name": "FY 2026 Operating Budget",
  "fiscalYearId": "<FY_ID>",
  "type": "Expense",
  "periodType": "Monthly"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "FY 2026 Budget"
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.createScenario` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createScenario
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/budgets/scenarios
    Ctrl->>DB: createScenario
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `createScenario` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/budgets/scenarios" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0472: Get Budget Scenario & Lines (`GET /api/v1/books/budgets/scenarios/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `getScenarioDetails` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/budgets/scenarios/:id`
- **Module, Handler & Source:** `Books - budget` | `getScenarioDetails` (`src/domains/books/controllers/budgetController.ts:34-44`) | `src/domains/books/routes/budgetRoutes.ts:17 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getScenarioDetails` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getScenarioDetails` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getScenarioDetails
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/budgets/scenarios/:id
    Ctrl->>DB: getScenarioDetails
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `getScenarioDetails` | `BudgetScenario.findById(id)` + `BudgetLine.find` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/budgets/scenarios/<SCENARIO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0473: Save / Replace Scenario Budget Lines (`POST /api/v1/books/budgets/scenarios/:id/lines`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `saveBudgetLines` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/budgets/scenarios/:id/lines`
- **Module, Handler & Source:** `Books - budget` | `saveBudgetLines` (`src/domains/books/controllers/budgetController.ts:45-77`) | `src/domains/books/routes/budgetRoutes.ts:18 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `saveBudgetLines` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `lines` | `Array<{ accountId, totalAmount, monthlyAmounts }>` | Yes | No | `None` | Replaces all lines for scenario `:id` (`L45-70`) | Account budget allocations. |

- **Complete Valid JSON Example:**
```json
{
  "lines": [
    {
      "accountId": "<COA_ID>",
      "totalAmount": 120000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "lines": [
    {
      "accountId": "<COA_ID>",
      "totalAmount": 10000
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.saveBudgetLines` (deletes old `BudgetLine`s for scenario and inserts new batch).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as saveBudgetLines
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/budgets/scenarios/:id/lines
    Ctrl->>DB: saveBudgetLines
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `saveBudgetLines` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/budgets/scenarios/<SCENARIO_ID>/lines" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0474: Compute Budget vs Actual GL Variance (`GET /api/v1/books/budgets/scenarios/:id/variance`)

**1. Overview**
- **Purpose & Business Use Case:** `BudgetLine` budgeted totals ko `LedgerEntry.aggregate` posted GL actuals se compare karke variance, utilization% aur `Normal`/`Warning` (>=80%)/`Exceeded` (>=100%) alerts return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/budgets/scenarios/:id/variance`
- **Module, Handler & Source:** `Books - budget` | `getBudgetVariance` (`src/domains/books/controllers/budgetController.ts:78-149`) | `src/domains/books/routes/budgetRoutes.ts:19 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBudgetVariance` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getBudgetVariance` (aggregates posted `LedgerEntry` docs per `accountId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBudgetVariance
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/budgets/scenarios/:id/variance
    Ctrl->>DB: getBudgetVariance
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetlines, chartofaccounts, ledgerentries` | `getBudgetVariance` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/budgets/scenarios/<SCENARIO_ID>/variance" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:95-142`):** N+1 `LedgerEntry.aggregate` query per budgeted account.

---

### API-0475: Check Pre-Spend Account Budget Threshold (`POST /api/v1/books/budgets/check-threshold`)

**1. Overview**
- **Purpose & Business Use Case:** Prospective expense `amount` aur `accountId` ke against current GL actuals check karke budget breach warning/block signal return karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/budgets/check-threshold`
- **Module, Handler & Source:** `Books - budget` | `checkBudgetThreshold` (`src/domains/books/controllers/budgetController.ts:151-206`) | `src/domains/books/routes/budgetRoutes.ts:20 (mount app.ts:716)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `checkBudgetThreshold` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountId` | `string (ObjectId)` | Yes | No | `None` | Required (`L156`) | Target GL account. |
| `amount` | `number` | No | No | `0` | Number | Proposed spend amount. |

- **Complete Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>",
  "amount": 25000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>"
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
    "hasBudget": false,
    "allowed": true,
    "message": "No active budget constraint on this account"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `accountId is required` | Missing `accountId` (`L156`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.checkBudgetThreshold` (aggregates posted `LedgerEntry` docs per `accountId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as checkBudgetThreshold
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/budgets/check-threshold
    Ctrl->>DB: checkBudgetThreshold
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetlines, chartofaccounts, ledgerentries` | `checkBudgetThreshold` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/budgets/check-threshold" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0476: List Budget Scenarios (`GET /api/v1/books/accountant/budgets`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `getScenarios` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/budgets`
- **Module, Handler & Source:** `Books - budget` | `getScenarios` (`src/domains/books/controllers/budgetController.ts:12-21`) | `src/domains/books/routes/budgetRoutes.ts:13 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getScenarios` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getScenarios` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getScenarios
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/accountant/budgets
    Ctrl->>DB: getScenarios
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `getScenarios` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/budgets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0477: Create Budget Scenario (`POST /api/v1/books/accountant/budgets`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `createScenario` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/budgets`
- **Module, Handler & Source:** `Books - budget` | `createScenario` (`src/domains/books/controllers/budgetController.ts:22-33`) | `src/domains/books/routes/budgetRoutes.ts:14 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createScenario` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name / fiscalYearId / type / periodType / description` | `string` | Yes (name) | Yes | `None` | Budget scenario metadata | Scenario details. |

- **Complete Valid JSON Example:**
```json
{
  "name": "FY 2026 Operating Budget",
  "fiscalYearId": "<FY_ID>",
  "type": "Expense",
  "periodType": "Monthly"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "FY 2026 Budget"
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.createScenario` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createScenario
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/accountant/budgets
    Ctrl->>DB: createScenario
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `createScenario` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/budgets" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0478: List Budget Scenarios (`GET /api/v1/books/accountant/budgets/scenarios`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `getScenarios` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/budgets/scenarios`
- **Module, Handler & Source:** `Books - budget` | `getScenarios` (`src/domains/books/controllers/budgetController.ts:12-21`) | `src/domains/books/routes/budgetRoutes.ts:15 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getScenarios` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getScenarios` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getScenarios
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/accountant/budgets/scenarios
    Ctrl->>DB: getScenarios
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `getScenarios` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/budgets/scenarios" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0479: Create Budget Scenario (`POST /api/v1/books/accountant/budgets/scenarios`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `createScenario` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/budgets/scenarios`
- **Module, Handler & Source:** `Books - budget` | `createScenario` (`src/domains/books/controllers/budgetController.ts:22-33`) | `src/domains/books/routes/budgetRoutes.ts:16 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createScenario` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name / fiscalYearId / type / periodType / description` | `string` | Yes (name) | Yes | `None` | Budget scenario metadata | Scenario details. |

- **Complete Valid JSON Example:**
```json
{
  "name": "FY 2026 Operating Budget",
  "fiscalYearId": "<FY_ID>",
  "type": "Expense",
  "periodType": "Monthly"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "name": "FY 2026 Budget"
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.createScenario` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createScenario
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/accountant/budgets/scenarios
    Ctrl->>DB: createScenario
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `createScenario` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/budgets/scenarios" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0480: Get Budget Scenario & Lines (`GET /api/v1/books/accountant/budgets/scenarios/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `getScenarioDetails` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/budgets/scenarios/:id`
- **Module, Handler & Source:** `Books - budget` | `getScenarioDetails` (`src/domains/books/controllers/budgetController.ts:34-44`) | `src/domains/books/routes/budgetRoutes.ts:17 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getScenarioDetails` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getScenarioDetails` (reads/creates `BudgetScenario`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getScenarioDetails
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/accountant/budgets/scenarios/:id
    Ctrl->>DB: getScenarioDetails
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `getScenarioDetails` | `BudgetScenario.findById(id)` + `BudgetLine.find` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/budgets/scenarios/<SCENARIO_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0481: Save / Replace Scenario Budget Lines (`POST /api/v1/books/accountant/budgets/scenarios/:id/lines`)

**1. Overview**
- **Purpose & Business Use Case:** Budgeting scenario & lines `saveBudgetLines` endpoint.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/budgets/scenarios/:id/lines`
- **Module, Handler & Source:** `Books - budget` | `saveBudgetLines` (`src/domains/books/controllers/budgetController.ts:45-77`) | `src/domains/books/routes/budgetRoutes.ts:18 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `saveBudgetLines` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `lines` | `Array<{ accountId, totalAmount, monthlyAmounts }>` | Yes | No | `None` | Replaces all lines for scenario `:id` (`L45-70`) | Account budget allocations. |

- **Complete Valid JSON Example:**
```json
{
  "lines": [
    {
      "accountId": "<COA_ID>",
      "totalAmount": 120000
    }
  ]
}
```
- **Minimum Valid JSON Example:**
```json
{
  "lines": [
    {
      "accountId": "<COA_ID>",
      "totalAmount": 10000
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
    "_id": "66f1bud..."
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.saveBudgetLines` (deletes old `BudgetLine`s for scenario and inserts new batch).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as saveBudgetLines
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/accountant/budgets/scenarios/:id/lines
    Ctrl->>DB: saveBudgetLines
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetscenarios, budgetlines` | `saveBudgetLines` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/budgets/scenarios/<SCENARIO_ID>/lines" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0482: Compute Budget vs Actual GL Variance (`GET /api/v1/books/accountant/budgets/scenarios/:id/variance`)

**1. Overview**
- **Purpose & Business Use Case:** `BudgetLine` budgeted totals ko `LedgerEntry.aggregate` posted GL actuals se compare karke variance, utilization% aur `Normal`/`Warning` (>=80%)/`Exceeded` (>=100%) alerts return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/budgets/scenarios/:id/variance`
- **Module, Handler & Source:** `Books - budget` | `getBudgetVariance` (`src/domains/books/controllers/budgetController.ts:78-149`) | `src/domains/books/routes/budgetRoutes.ts:19 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getBudgetVariance` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.getBudgetVariance` (aggregates posted `LedgerEntry` docs per `accountId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getBudgetVariance
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: GET /api/v1/books/accountant/budgets/scenarios/:id/variance
    Ctrl->>DB: getBudgetVariance
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetlines, chartofaccounts, ledgerentries` | `getBudgetVariance` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/budgets/scenarios/<SCENARIO_ID>/variance" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:95-142`):** N+1 `LedgerEntry.aggregate` query per budgeted account.

---

### API-0483: Check Pre-Spend Account Budget Threshold (`POST /api/v1/books/accountant/budgets/check-threshold`)

**1. Overview**
- **Purpose & Business Use Case:** Prospective expense `amount` aur `accountId` ke against current GL actuals check karke budget breach warning/block signal return karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/budgets/check-threshold`
- **Module, Handler & Source:** `Books - budget` | `checkBudgetThreshold` (`src/domains/books/controllers/budgetController.ts:151-206`) | `src/domains/books/routes/budgetRoutes.ts:20 (mount app.ts:716)`
- **Status & Version:** Active (Alias of `/api/v1/books/budgets*`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `checkBudgetThreshold` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountId` | `string (ObjectId)` | Yes | No | `None` | Required (`L156`) | Target GL account. |
| `amount` | `number` | No | No | `0` | Number | Proposed spend amount. |

- **Complete Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>",
  "amount": 25000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "accountId": "<COA_ID>"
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
    "hasBudget": false,
    "allowed": true,
    "message": "No active budget constraint on this account"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `BudgetScenario / BudgetLine / LedgerEntry` | Budget payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `accountId is required` | Missing `accountId` (`L156`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate and resolves `orgId`.
2. Runs `budgetController.checkBudgetThreshold` (aggregates posted `LedgerEntry` docs per `accountId`).

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as checkBudgetThreshold
    participant DB as MongoDB (budgetscenarios, budgetlines, ledgerentries)
    C->>Ctrl: POST /api/v1/books/accountant/budgets/check-threshold
    Ctrl->>DB: checkBudgetThreshold
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `budgetlines, chartofaccounts, ledgerentries` | `checkBudgetThreshold` | `{ orgId }` | `_id` / `orgId` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
`saveBudgetLines` runs `deleteMany({ scenarioId })` + `insertMany` without transaction or checking scenario ownership (`orgId`). `getBudgetVariance` runs N+1 `LedgerEntry.aggregate` queries inside `Promise.all` (`L95-142`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/budgets/check-threshold" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/budgetController.ts:34-77`):** Scenario ID lookup & line overwrite do not verify `orgId` ownership.

---

### API-0484: Preview Open Foreign Currency AR/AP Revaluation (`GET /api/v1/books/currency-adjustments/open-balances`)

**1. Overview**
- **Purpose & Business Use Case:** Open foreign-currency Invoices aur Bills ke remaining balances par `proposedRate` ke saath unrealized forex gain/loss preview karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/currency-adjustments/open-balances`
- **Module, Handler & Source:** `Books - currencyAdjustment` | `getOpenForeignBalances` (`src/domains/books/controllers/currencyAdjustmentController.ts:58-138`) | `src/domains/books/routes/currencyAdjustmentRoutes.ts:13 (mount app.ts:717)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getOpenForeignBalances` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `currency` | `string` | No | ``!= baseCurrency`` | ISO currency code | `USD` | Filter foreign currency. |
| `proposedRate` | `number` | No | `0` | Positive exchange rate | `85.25` | Proposed revaluation rate. |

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
| `data` | `array | object` | No | `CurrencyAdjustment / CurrencyService` | Forex revaluation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `currencyAdjustmentController.getOpenForeignBalances` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getOpenForeignBalances
    participant DB as MongoDB (currencyadjustments, exchangerates, ledgerentries)
    C->>Ctrl: GET /api/v1/books/currency-adjustments/open-balances
    Ctrl->>DB: getOpenForeignBalances
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `currencyadjustments, exchangerates, invoices, bills, ledgerentries` | `getOpenForeignBalances` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
AP bill revaluation in `CurrencyService.ts:98` uses `bill.totalAmount` directly without subtracting partial payments (`paidAmount`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/currency-adjustments/open-balances" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/currencyAdjustmentController.ts`):** Properly tenant-scoped.

---

### API-0485: Currency Adjustments — getCurrencyAdjustments (`GET /api/v1/books/currency-adjustments`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CurrencyAdjustment` `getCurrencyAdjustments` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/currency-adjustments`
- **Module, Handler & Source:** `Books - currencyAdjustment` | `getCurrencyAdjustments` (`src/domains/books/controllers/currencyAdjustmentController.ts:11-20`) | `src/domains/books/routes/currencyAdjustmentRoutes.ts:14 (mount app.ts:717)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCurrencyAdjustments` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
| `data` | `array | object` | No | `CurrencyAdjustment / CurrencyService` | Forex revaluation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `currencyAdjustmentController.getCurrencyAdjustments` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCurrencyAdjustments
    participant DB as MongoDB (currencyadjustments, exchangerates, ledgerentries)
    C->>Ctrl: GET /api/v1/books/currency-adjustments
    Ctrl->>DB: getCurrencyAdjustments
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `currencyadjustments` | `getCurrencyAdjustments` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
AP bill revaluation in `CurrencyService.ts:98` uses `bill.totalAmount` directly without subtracting partial payments (`paidAmount`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/currency-adjustments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/currencyAdjustmentController.ts`):** Properly tenant-scoped.

---

### API-0486: Currency Adjustments — getCurrencyAdjustmentById (`GET /api/v1/books/currency-adjustments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CurrencyAdjustment` `getCurrencyAdjustmentById` endpoint.
- **Method & Full Endpoint:** `GET /api/v1/books/currency-adjustments/:id`
- **Module, Handler & Source:** `Books - currencyAdjustment` | `getCurrencyAdjustmentById` (`src/domains/books/controllers/currencyAdjustmentController.ts:21-31`) | `src/domains/books/routes/currencyAdjustmentRoutes.ts:15 (mount app.ts:717)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getCurrencyAdjustmentById` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "_id": "66f1fx...",
    "currency": "USD",
    "newExchangeRate": 85.25
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `CurrencyAdjustment / CurrencyService` | Forex revaluation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Adjustment not found` | Missing record. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `currencyAdjustmentController.getCurrencyAdjustmentById` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getCurrencyAdjustmentById
    participant DB as MongoDB (currencyadjustments, exchangerates, ledgerentries)
    C->>Ctrl: GET /api/v1/books/currency-adjustments/:id
    Ctrl->>DB: getCurrencyAdjustmentById
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `currencyadjustments` | `getCurrencyAdjustmentById` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
AP bill revaluation in `CurrencyService.ts:98` uses `bill.totalAmount` directly without subtracting partial payments (`paidAmount`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/currency-adjustments/<CA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/currencyAdjustmentController.ts`):** Properly tenant-scoped.

---

### API-0487: Run Forex Currency Revaluation & Post GL (`POST /api/v1/books/currency-adjustments`)

**1. Overview**
- **Purpose & Business Use Case:** Exchange rate save karke open AR/AP revaluation calculate aur GL mein Unrealized Exchange Gain/Loss post karta hai (`CurrencyService.runCurrencyAdjustment`).
- **Method & Full Endpoint:** `POST /api/v1/books/currency-adjustments`
- **Module, Handler & Source:** `Books - currencyAdjustment` | `createCurrencyAdjustment` (`src/domains/books/controllers/currencyAdjustmentController.ts:32-56`) | `src/domains/books/routes/currencyAdjustmentRoutes.ts:16 (mount app.ts:717)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createCurrencyAdjustment` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `currency` | `string` | Yes | No | `None` | Required (`L37`) | Foreign currency code. |
| `newExchangeRate` | `number` | Yes | No | `None` | Required (`L37`) | New closing exchange rate. |
| `adjustmentDate` | `string (ISO Date)` | No | Yes | `Date.now()` | Date | Valuation date. |

- **Complete Valid JSON Example:**
```json
{
  "currency": "USD",
  "adjustmentDate": "2026-11-30",
  "newExchangeRate": 85.25
}
```
- **Minimum Valid JSON Example:**
```json
{
  "currency": "USD",
  "newExchangeRate": 85.25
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
    "_id": "66f1fx...",
    "currency": "USD",
    "newExchangeRate": 85.25
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `CurrencyAdjustment / CurrencyService` | Forex revaluation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Currency and newExchangeRate are required` | Missing `currency` or `newExchangeRate` (`L38`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `currencyAdjustmentController.createCurrencyAdjustment` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as createCurrencyAdjustment
    participant DB as MongoDB (currencyadjustments, exchangerates, ledgerentries)
    C->>Ctrl: POST /api/v1/books/currency-adjustments
    Ctrl->>DB: createCurrencyAdjustment
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `currencyadjustments, exchangerates, invoices, bills, ledgerentries` | `createCurrencyAdjustment` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
Persists `ExchangeRate`, creates `CurrencyAdjustment`, posts `Unrealized Exchange Gain/Loss` GL.

**12. Security and Performance**
AP bill revaluation in `CurrencyService.ts:98` uses `bill.totalAmount` directly without subtracting partial payments (`paidAmount`).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/currency-adjustments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/services/CurrencyService.ts:98`):** Foreign bill revaluation ignores already paid amount (`totalAmount` instead of `balanceDue`).

---

### API-0488: Currency Adjustments — updateCurrencyAdjustment (`PUT /api/v1/books/currency-adjustments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CurrencyAdjustment` `updateCurrencyAdjustment` endpoint.
- **Method & Full Endpoint:** `PUT /api/v1/books/currency-adjustments/:id`
- **Module, Handler & Source:** `Books - currencyAdjustment` | `updateCurrencyAdjustment` (`src/domains/books/controllers/currencyAdjustmentController.ts:139-149`) | `src/domains/books/routes/currencyAdjustmentRoutes.ts:17 (mount app.ts:717)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateCurrencyAdjustment` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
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
| `notes` | `string` | No | Yes | `None` | String | Updated notes. |

- **Complete Valid JSON Example:**
```json
{
  "notes": "Month-end RBI rate"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "notes": "Updated"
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
    "_id": "66f1fx...",
    "currency": "USD",
    "newExchangeRate": 85.25
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `CurrencyAdjustment / CurrencyService` | Forex revaluation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Missing record. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `currencyAdjustmentController.updateCurrencyAdjustment` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as updateCurrencyAdjustment
    participant DB as MongoDB (currencyadjustments, exchangerates, ledgerentries)
    C->>Ctrl: PUT /api/v1/books/currency-adjustments/:id
    Ctrl->>DB: updateCurrencyAdjustment
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `currencyadjustments` | `updateCurrencyAdjustment` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
AP bill revaluation in `CurrencyService.ts:98` uses `bill.totalAmount` directly without subtracting partial payments (`paidAmount`).

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/currency-adjustments/<CA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/currencyAdjustmentController.ts`):** Properly tenant-scoped.

---

### API-0489: Currency Adjustments — deleteCurrencyAdjustment (`DELETE /api/v1/books/currency-adjustments/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant-scoped `CurrencyAdjustment` `deleteCurrencyAdjustment` endpoint.
- **Method & Full Endpoint:** `DELETE /api/v1/books/currency-adjustments/:id`
- **Module, Handler & Source:** `Books - currencyAdjustment` | `deleteCurrencyAdjustment` (`src/domains/books/controllers/currencyAdjustmentController.ts:150-159`) | `src/domains/books/routes/currencyAdjustmentRoutes.ts:18 (mount app.ts:717)`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `deleteCurrencyAdjustment` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
    "message": "Deleted"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `array | object` | No | `CurrencyAdjustment / CurrencyService` | Forex revaluation output. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | Missing record. |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes `currencyAdjustmentController.deleteCurrencyAdjustment` scoped by `{ orgId }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as deleteCurrencyAdjustment
    participant DB as MongoDB (currencyadjustments, exchangerates, ledgerentries)
    C->>Ctrl: DELETE /api/v1/books/currency-adjustments/:id
    Ctrl->>DB: deleteCurrencyAdjustment
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `currencyadjustments` | `deleteCurrencyAdjustment` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
AP bill revaluation in `CurrencyService.ts:98` uses `bill.totalAmount` directly without subtracting partial payments (`paidAmount`).

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/currency-adjustments/<CA_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/currencyAdjustmentController.ts`):** Properly tenant-scoped.

---

### API-0519: Get Transaction Locking Rules (`GET /api/v1/books/transaction-locks`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke Sales/Purchases/Banking/Accountant period lock dates (`TransactionLock`) return karta hai (missing par default doc auto-create karta hai).
- **Method & Full Endpoint:** `GET /api/v1/books/transaction-locks`
- **Module, Handler & Source:** `Books - transactionLock` | `getTransactionLock` (`src/domains/books/controllers/transactionLockController.ts:8-23`) | `src/domains/books/routes/transactionLockRoutes.ts:6 (mount app.ts:720)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTransactionLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
  "data": {
    "_id": "66f1tl...",
    "orgId": "<ORG_ID>",
    "allTransactionsLockDate": "2026-10-31"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TransactionLock` | No | `TransactionLock` | Lock settings. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L12,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves `orgId` and fetches/creates `TransactionLock`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getTransactionLock
    participant DB as MongoDB (transactionlocks)
    C->>Ctrl: GET /api/v1/books/transaction-locks
    Ctrl->>DB: findOne / create
    Ctrl-->>C: 200 TransactionLock
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transactionlocks` | `findOne` / `create` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None (other controllers must explicitly invoke `validateTransactionLock`; not enforced globally via Mongoose hook).

**12. Security and Performance**
Tenant-scoped; missing admin/accountant RBAC permission guard.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/transaction-locks" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/transactionLockController.ts:8`):** Lacks `requirePermission` / Admin guard before modifying global lock dates.

---

### API-0520: Update Transaction Locking Dates & Reason (`PUT /api/v1/books/transaction-locks`)

**1. Overview**
- **Purpose & Business Use Case:** Module-level ya global transaction lock dates upsert karta hai (`lockedBy` track ke saath).
- **Method & Full Endpoint:** `PUT /api/v1/books/transaction-locks`
- **Module, Handler & Source:** `Books - transactionLock` | `updateTransactionLock` (`src/domains/books/controllers/transactionLockController.ts:27-43`) | `src/domains/books/routes/transactionLockRoutes.ts:7 (mount app.ts:720)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateTransactionLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `allTransactionsLockDate / salesLockDate / purchasesLockDate / bankingLockDate / accountantLockDate` | `string (ISO Date)` | No | Yes | `None` | Date cutoffs | Lock dates. |
| `reason` | `string` | No | Yes | `None` | String | Audit lock reason. |

- **Complete Valid JSON Example:**
```json
{
  "allTransactionsLockDate": "2026-10-31",
  "reason": "GST filing completed for Oct 2026"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "reason": "Audit freeze"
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
    "_id": "66f1tl...",
    "orgId": "<ORG_ID>",
    "allTransactionsLockDate": "2026-10-31"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TransactionLock` | No | `TransactionLock` | Lock settings. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L12,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves `orgId` and upserts `TransactionLock` with `lockedBy`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as updateTransactionLock
    participant DB as MongoDB (transactionlocks)
    C->>Ctrl: PUT /api/v1/books/transaction-locks
    Ctrl->>DB: findOneAndUpdate(upsert)
    Ctrl-->>C: 200 TransactionLock
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transactionlocks` | `findOneAndUpdate` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None (other controllers must explicitly invoke `validateTransactionLock`; not enforced globally via Mongoose hook).

**12. Security and Performance**
Tenant-scoped; missing admin/accountant RBAC permission guard.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/transaction-locks" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/transactionLockController.ts:27`):** Lacks `requirePermission` / Admin guard before modifying global lock dates.

---

### API-0521: Get Transaction Locking Rules (`GET /api/v1/books/accountant/transaction-locking`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke Sales/Purchases/Banking/Accountant period lock dates (`TransactionLock`) return karta hai (missing par default doc auto-create karta hai).
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/transaction-locking`
- **Module, Handler & Source:** `Books - transactionLock` | `getTransactionLock` (`src/domains/books/controllers/transactionLockController.ts:8-23`) | `src/domains/books/routes/transactionLockRoutes.ts:6 (mount app.ts:720)`
- **Status & Version:** Active (Alias of `/api/v1/books/transaction-locks`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTransactionLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
  "data": {
    "_id": "66f1tl...",
    "orgId": "<ORG_ID>",
    "allTransactionsLockDate": "2026-10-31"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TransactionLock` | No | `TransactionLock` | Lock settings. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L12,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves `orgId` and fetches/creates `TransactionLock`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getTransactionLock
    participant DB as MongoDB (transactionlocks)
    C->>Ctrl: GET /api/v1/books/accountant/transaction-locking
    Ctrl->>DB: findOne / create
    Ctrl-->>C: 200 TransactionLock
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transactionlocks` | `findOne` / `create` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None (other controllers must explicitly invoke `validateTransactionLock`; not enforced globally via Mongoose hook).

**12. Security and Performance**
Tenant-scoped; missing admin/accountant RBAC permission guard.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/transaction-locking" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/transactionLockController.ts:8`):** Lacks `requirePermission` / Admin guard before modifying global lock dates.

---

### API-0522: Update Transaction Locking Dates & Reason (`PUT /api/v1/books/accountant/transaction-locking`)

**1. Overview**
- **Purpose & Business Use Case:** Module-level ya global transaction lock dates upsert karta hai (`lockedBy` track ke saath).
- **Method & Full Endpoint:** `PUT /api/v1/books/accountant/transaction-locking`
- **Module, Handler & Source:** `Books - transactionLock` | `updateTransactionLock` (`src/domains/books/controllers/transactionLockController.ts:27-43`) | `src/domains/books/routes/transactionLockRoutes.ts:7 (mount app.ts:720)`
- **Status & Version:** Active (Alias of `/api/v1/books/transaction-locks`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateTransactionLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `allTransactionsLockDate / salesLockDate / purchasesLockDate / bankingLockDate / accountantLockDate` | `string (ISO Date)` | No | Yes | `None` | Date cutoffs | Lock dates. |
| `reason` | `string` | No | Yes | `None` | String | Audit lock reason. |

- **Complete Valid JSON Example:**
```json
{
  "allTransactionsLockDate": "2026-10-31",
  "reason": "GST filing completed for Oct 2026"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "reason": "Audit freeze"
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
    "_id": "66f1tl...",
    "orgId": "<ORG_ID>",
    "allTransactionsLockDate": "2026-10-31"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TransactionLock` | No | `TransactionLock` | Lock settings. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L12,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves `orgId` and upserts `TransactionLock` with `lockedBy`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as updateTransactionLock
    participant DB as MongoDB (transactionlocks)
    C->>Ctrl: PUT /api/v1/books/accountant/transaction-locking
    Ctrl->>DB: findOneAndUpdate(upsert)
    Ctrl-->>C: 200 TransactionLock
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transactionlocks` | `findOneAndUpdate` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None (other controllers must explicitly invoke `validateTransactionLock`; not enforced globally via Mongoose hook).

**12. Security and Performance**
Tenant-scoped; missing admin/accountant RBAC permission guard.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/accountant/transaction-locking" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/transactionLockController.ts:27`):** Lacks `requirePermission` / Admin guard before modifying global lock dates.

---

### API-0523: Get Transaction Locking Rules (`GET /api/v1/books/accountant/transaction-locks`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke Sales/Purchases/Banking/Accountant period lock dates (`TransactionLock`) return karta hai (missing par default doc auto-create karta hai).
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/transaction-locks`
- **Module, Handler & Source:** `Books - transactionLock` | `getTransactionLock` (`src/domains/books/controllers/transactionLockController.ts:8-23`) | `src/domains/books/routes/transactionLockRoutes.ts:6 (mount app.ts:720)`
- **Status & Version:** Active (Alias of `/api/v1/books/transaction-locks`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getTransactionLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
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
  "data": {
    "_id": "66f1tl...",
    "orgId": "<ORG_ID>",
    "allTransactionsLockDate": "2026-10-31"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TransactionLock` | No | `TransactionLock` | Lock settings. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L12,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves `orgId` and fetches/creates `TransactionLock`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as getTransactionLock
    participant DB as MongoDB (transactionlocks)
    C->>Ctrl: GET /api/v1/books/accountant/transaction-locks
    Ctrl->>DB: findOne / create
    Ctrl-->>C: 200 TransactionLock
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transactionlocks` | `findOne` / `create` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None (other controllers must explicitly invoke `validateTransactionLock`; not enforced globally via Mongoose hook).

**12. Security and Performance**
Tenant-scoped; missing admin/accountant RBAC permission guard.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/transaction-locks" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/transactionLockController.ts:8`):** Lacks `requirePermission` / Admin guard before modifying global lock dates.

---

### API-0524: Update Transaction Locking Dates & Reason (`PUT /api/v1/books/accountant/transaction-locks`)

**1. Overview**
- **Purpose & Business Use Case:** Module-level ya global transaction lock dates upsert karta hai (`lockedBy` track ke saath).
- **Method & Full Endpoint:** `PUT /api/v1/books/accountant/transaction-locks`
- **Module, Handler & Source:** `Books - transactionLock` | `updateTransactionLock` (`src/domains/books/controllers/transactionLockController.ts:27-43`) | `src/domains/books/routes/transactionLockRoutes.ts:7 (mount app.ts:720)`
- **Status & Version:** Active (Alias of `/api/v1/books/transaction-locks`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `updateTransactionLock` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `allTransactionsLockDate / salesLockDate / purchasesLockDate / bankingLockDate / accountantLockDate` | `string (ISO Date)` | No | Yes | `None` | Date cutoffs | Lock dates. |
| `reason` | `string` | No | Yes | `None` | String | Audit lock reason. |

- **Complete Valid JSON Example:**
```json
{
  "allTransactionsLockDate": "2026-10-31",
  "reason": "GST filing completed for Oct 2026"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "reason": "Audit freeze"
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
    "_id": "66f1tl...",
    "orgId": "<ORG_ID>",
    "allTransactionsLockDate": "2026-10-31"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data` | `TransactionLock` | No | `TransactionLock` | Lock settings. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L12,31`). |
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Resolves `orgId` and upserts `TransactionLock` with `lockedBy`.

```mermaid
sequenceDiagram
    participant C as Accountant
    participant Ctrl as updateTransactionLock
    participant DB as MongoDB (transactionlocks)
    C->>Ctrl: PUT /api/v1/books/accountant/transaction-locks
    Ctrl->>DB: findOneAndUpdate(upsert)
    Ctrl-->>C: 200 TransactionLock
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `transactionlocks` | `findOneAndUpdate` | `{ orgId }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None (other controllers must explicitly invoke `validateTransactionLock`; not enforced globally via Mongoose hook).

**12. Security and Performance**
Tenant-scoped; missing admin/accountant RBAC permission guard.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/accountant/transaction-locks" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/books/controllers/transactionLockController.ts:27`):** Lacks `requirePermission` / Admin guard before modifying global lock dates.

---

### API-0525: Query Immutable Audit Trail Logs (`GET /api/v1/books/audit-trail`)

**1. Overview**
- **Purpose & Business Use Case:** Filterable (`module`, `action`, `userId`, `startDate`, `endDate`, DB `page`/`limit`) audit trail logs paginate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/audit-trail`
- **Module, Handler & Source:** `Books - auditLog` | `getAuditLogs` (`src/domains/books/controllers/auditLogController.ts:8-43`) | `src/domains/books/routes/auditLogRoutes.ts:6 (mount app.ts:721)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAuditLogs` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | No | `None` | Exact equality | `Invoices` | Filter by module. |
| `action` | `string` | No | `None` | Exact equality | `Update` | Filter by action. |
| `userId` | `string` | No | `None` | Exact equality | `66f1usr...` | Filter by actor userId. |
| `startDate / endDate` | `string (ISO Date)` | No | `None` | Date range on `createdAt` | `2026-11-01` | Time window filter. |
| `page` | `number` | No | `1` | DB `.skip((page-1)*limit)` | `1` | Page index. |
| `limit` | `number` | No | `100` | DB `.limit(Number(limit))` (`L11,28`) | `100` | Records per page. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "total": 1,
  "page": 1,
  "limit": 100,
  "logs": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `logs` | `AuditLog[]` | No | `AuditLog` | Raw response properties preserved by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes DB-paginated `AuditLog.find(filter).skip().limit()` + `countDocuments(filter)`.

```mermaid
sequenceDiagram
    participant C as Auditor
    participant Ctrl as getAuditLogs
    participant DB as MongoDB (auditlogs)
    C->>Ctrl: GET /api/v1/books/audit-trail
    Ctrl->>DB: find + countDocuments
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `auditlogs (`AuditLog`)` | `find` + `countDocuments` | `{ orgId, module?, action?, userId?, createdAt? }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
DB-level `.skip().limit()` pagination (`L24-29`); relies on `"default-org"` fallback (`L5`) if `orgId` unresolved.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/audit-trail" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/auditLogController.ts:4-39`):** `auditPlugin.ts` is unwired globally, so audit logs depend on manual `createAuditLog` calls.

---

### API-0526: Record Manual Audit Log Entry (`POST /api/v1/books/audit-trail`)

**1. Overview**
- **Purpose & Business Use Case:** Client/service triggered audit log event (`oldValues`, `newValues`, `reason`) `AuditLog` mein persist karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/audit-trail`
- **Module, Handler & Source:** `Books - auditLog` | `createAuditLog` (`src/domains/books/controllers/auditLogController.ts:45-67`) | `src/domains/books/routes/auditLogRoutes.ts:7 (mount app.ts:721)`
- **Status & Version:** Active (Canonical) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createAuditLog` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | No | No | `"General"` | String | Module name. |
| `action` | `string` | No | No | `"Create"` | String | Action name. |
| `recordId / oldValues / newValues / reason` | `string / object` | No | Yes | `None` | Audit diff payload | Changed record snapshot. |

- **Complete Valid JSON Example:**
```json
{
  "module": "Invoices",
  "action": "Void",
  "recordId": "66f1inv...",
  "oldValues": {
    "status": "Open"
  },
  "newValues": {
    "status": "Void"
  },
  "reason": "Cancelled by customer"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "module": "Invoices",
  "action": "View",
  "recordId": "66f1inv..."
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "log": {
    "_id": "66f1log...",
    "module": "Invoices",
    "action": "Void"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `log` | `AuditLog` | No | `AuditLog` | Raw response properties preserved by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Saves `AuditLog` with caller `userId` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Auditor
    participant Ctrl as createAuditLog
    participant DB as MongoDB (auditlogs)
    C->>Ctrl: POST /api/v1/books/audit-trail
    Ctrl->>DB: log.save
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `auditlogs (`AuditLog`)` | `save` | `{ orgId, module?, action?, userId?, createdAt? }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
DB-level `.skip().limit()` pagination (`L24-29`); relies on `"default-org"` fallback (`L5`) if `orgId` unresolved.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/audit-trail" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/auditLogController.ts:45-67`):** `auditPlugin.ts` is unwired globally, so audit logs depend on manual `createAuditLog` calls.

---

### API-0527: Query Immutable Audit Trail Logs (`GET /api/v1/books/accountant/audit-trail`)

**1. Overview**
- **Purpose & Business Use Case:** Filterable (`module`, `action`, `userId`, `startDate`, `endDate`, DB `page`/`limit`) audit trail logs paginate karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/accountant/audit-trail`
- **Module, Handler & Source:** `Books - auditLog` | `getAuditLogs` (`src/domains/books/controllers/auditLogController.ts:8-43`) | `src/domains/books/routes/auditLogRoutes.ts:6 (mount app.ts:721)`
- **Status & Version:** Active (Alias of `/api/v1/books/audit-trail`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `getAuditLogs` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |

**4. Path Params**
None

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | No | `None` | Exact equality | `Invoices` | Filter by module. |
| `action` | `string` | No | `None` | Exact equality | `Update` | Filter by action. |
| `userId` | `string` | No | `None` | Exact equality | `66f1usr...` | Filter by actor userId. |
| `startDate / endDate` | `string (ISO Date)` | No | `None` | Date range on `createdAt` | `2026-11-01` | Time window filter. |
| `page` | `number` | No | `1` | DB `.skip((page-1)*limit)` | `1` | Page index. |
| `limit` | `number` | No | `100` | DB `.limit(Number(limit))` (`L11,28`) | `100` | Records per page. |

**6. Request Payload**
None

**7. Success Response**
- **Status `200 OK`:** 
```json
{
  "success": true,
  "total": 1,
  "page": 1,
  "limit": 100,
  "logs": []
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `logs` | `AuditLog[]` | No | `AuditLog` | Raw response properties preserved by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Executes DB-paginated `AuditLog.find(filter).skip().limit()` + `countDocuments(filter)`.

```mermaid
sequenceDiagram
    participant C as Auditor
    participant Ctrl as getAuditLogs
    participant DB as MongoDB (auditlogs)
    C->>Ctrl: GET /api/v1/books/accountant/audit-trail
    Ctrl->>DB: find + countDocuments
    Ctrl-->>C: 200
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `auditlogs (`AuditLog`)` | `find` + `countDocuments` | `{ orgId, module?, action?, userId?, createdAt? }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
DB-level `.skip().limit()` pagination (`L24-29`); relies on `"default-org"` fallback (`L5`) if `orgId` unresolved.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/audit-trail" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/auditLogController.ts:4-39`):** `auditPlugin.ts` is unwired globally, so audit logs depend on manual `createAuditLog` calls.

---

### API-0528: Record Manual Audit Log Entry (`POST /api/v1/books/accountant/audit-trail`)

**1. Overview**
- **Purpose & Business Use Case:** Client/service triggered audit log event (`oldValues`, `newValues`, `reason`) `AuditLog` mein persist karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/accountant/audit-trail`
- **Module, Handler & Source:** `Books - auditLog` | `createAuditLog` (`src/domains/books/controllers/auditLogController.ts:45-67`) | `src/domains/books/routes/auditLogRoutes.ts:7 (mount app.ts:721)`
- **Status & Version:** Active (Alias of `/api/v1/books/audit-trail`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement`, `verifyCapyngenToken`, and `requireBooksSubscription` (`app.ts:655`).
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`source="books"`, `app.ts:595`) -> `requireEntitlement` (`app.ts:655`) -> `verifyCapyngenToken` (`app.ts:655`) -> `requireBooksSubscription` (`app.ts:655`) -> `createAuditLog` *(no `requireFeature` wrapper on `app.ts:693-721`)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `<ORG_ID>` | Optional tenant header fallback. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
None

**5. Query Params**
None

**6. Request Payload**
- **Content-Type:** `application/json`

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | No | No | `"General"` | String | Module name. |
| `action` | `string` | No | No | `"Create"` | String | Action name. |
| `recordId / oldValues / newValues / reason` | `string / object` | No | Yes | `None` | Audit diff payload | Changed record snapshot. |

- **Complete Valid JSON Example:**
```json
{
  "module": "Invoices",
  "action": "Void",
  "recordId": "66f1inv...",
  "oldValues": {
    "status": "Open"
  },
  "newValues": {
    "status": "Void"
  },
  "reason": "Cancelled by customer"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "module": "Invoices",
  "action": "View",
  "recordId": "66f1inv..."
}
```
- **File Uploads:** None

**7. Success Response**
- **Status `201 Created`:** 
```json
{
  "success": true,
  "log": {
    "_id": "66f1log...",
    "module": "Invoices",
    "action": "Void"
  }
}
```
- **Response Headers & Cookies:** Standard JSON headers (`Content-Type: application/json`, `Cache-Control: no-store` via `app.ts:153`).

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `log` | `AuditLog` | No | `AuditLog` | Raw response properties preserved by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401 / 403 / 404 / 503` | None | `JWT / Entitlement / Subscription error` | Middleware rejection. |
| `500` | None | `Server Error / <err.message>` | Unexpected DB error. |

**9. Complete Flow**
1. Passes `L655` Books gate.
2. Saves `AuditLog` with caller `userId` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Auditor
    participant Ctrl as createAuditLog
    participant DB as MongoDB (auditlogs)
    C->>Ctrl: POST /api/v1/books/accountant/audit-trail
    Ctrl->>DB: log.save
    Ctrl-->>C: 201
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `auditlogs (`AuditLog`)` | `save` | `{ orgId, module?, action?, userId?, createdAt? }` | `{ orgId: 1 }` | None |

**11. Side Effects and Dependencies**
None

**12. Security and Performance**
DB-level `.skip().limit()` pagination (`L24-29`); relies on `"default-org"` fallback (`L5`) if `orgId` unresolved.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accountant/audit-trail" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/controllers/auditLogController.ts:45-67`):** `auditPlugin.ts` is unwired globally, so audit logs depend on manual `createAuditLog` calls.
