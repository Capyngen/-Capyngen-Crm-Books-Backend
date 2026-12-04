# Module API Documentation: Unmounted & Shadowed Routes (18 Unreachable APIs)

> **Scope:** **18 Unreachable APIs** (`API-0375`–`API-0379`, `API-0440`–`API-0444`, `API-0814`, `API-0815`, `API-0838`, `API-0865`, `API-0869`, `API-0870`, `API-1142`, `API-1143`) — **16** shadowed duplicate mounts in `src/app.ts` aur **2** unmounted routers (`debugRoutes.ts`, `whoami.ts`).
> **Source of Truth:** Direct inspection of `src/app.ts:693-705,752`, `chartOfAccountRoutes.ts`, `chartOfAccountController.ts`, `ChartOfAccount.ts`, `reconciliationRoutes.ts`, `reconciliationController.ts`, `BankAccount.ts`, `BankStatementLine.ts`, `reportsRoutes.ts`, `drilldownController.ts`, `reportsController.ts`, `purchasesReportsController.ts`, `otherReportsController.ts`, `debugRoutes.ts`, `AssetCategory.ts`, aur `whoami.ts`.

---

### API-0375: Get Chart of Accounts Shadowed Duplicate (`GET /api/v1/books/accounts`)

**1. Overview**
- **Purpose & Business Use Case:** Duplicate mount `app.ts:694` ke through `ChartOfAccount` listing fetch karne ke liye declared tha, lekin `app.ts:693` array ke 3rd element mein pehle se mount hone ki wajah se runtime par unreachable hai.
- **Method & Full Endpoint:** `GET /api/v1/books/accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccounts` (`chartOfAccountController.ts:7-14`) | `src/domains/books/routes/chartOfAccountRoutes.ts:5` (shadowed mount `src/app.ts:694`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:693`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Declared under `/api/v1/books` gate (`app.ts:655`: `requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source='books'` (`L584`) -> `requireEntitlement, verifyCapyngenToken, requireBooksSubscription` (`L655`) -> **intercepted at `L693` before reaching `L694`**.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya auth cookies) | `Bearer <JWT_TOKEN>` | JWT token verified by `verifyCapyngenToken`. |
| `x-subdomain` | No | `acme` | Tenant domain/isolation resolution header. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | Positive integer (`apiContract.ts:6`, `apiResponse.ts:10`) | `1` | Slices `accounts` array response via `apiContract`. |
| `limit` | `number` | No | `25` | Integer `1..100` (`apiResponse.ts:11-12`) | `25` | Max array items per page. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (if executed via handler + `apiContract`):** `chartOfAccountController.ts:10` emits `res.json(accounts)`; `apiContract` wraps Array with `meta`:
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1...",
      "orgId": "6aa797278d301b4735f1d322",
      "accountType": "Cash",
      "accountName": "Petty Cash",
      "status": "Active"
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Empty Variant:** `data: [], meta: { page: 1, limit: 25, totalCount: 0, totalPages: 0 }`.
- **Field Table:** `data[]` contains `ChartOfAccount` fields (`orgId`, `accountType`, `accountGroup`, `accountName`, `accountCode`, `description`, `addToWatchlist`, `isSubAccount`, `parentAccount`, `applicableBranches`, `costCenters`, `profitCenters`, `departments`, `effectiveDate`, `systemAccountType`, `currency`, `accountNumber`, `ifsc`, `users`, `status`, `isSystemAccount`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` | None | `Access Denied: Missing Capyngen Token` / `User not found...` / `Invalid or Expired...` | `verifyCapyngenToken` rejection (`hrmsAuth.ts:20,54,110`). |
| `403`/`404`/`503` | None | Entitlement / company profile errors | `requireEntitlement` / `requireBooksSubscription` failure. |
| `500` | None | `Server Error` | `ChartOfAccount.find()` fails (`chartOfAccountController.ts:12`). |

**9. Complete Flow**
1. Incoming `GET /api/v1/books/accounts` passes `L655` Books gate and immediately matches `app.ts:693` (`['/api/v1/books/chart-of-accounts', '/api/v1/books/accountant/chart-of-accounts', '/api/v1/books/accounts']`).
2. `getAccounts` executes `ChartOfAccount.find().sort({ createdAt: -1 })` without calling `next()`, so `app.ts:694` is never reached.

```mermaid
sequenceDiagram
    participant C as Client
    participant L693 as app.ts:693 (Active)
    participant L694 as app.ts:694 (Shadowed)
    C->>L693: GET /api/v1/books/accounts
    L693-->>C: 200 accounts[] (terminates response; never reaches L694)
    Note over L694: Unreachable dead mount
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` (`ChartOfAccount`) | `find` | `{}` (**No `orgId` filter!**) sorted by `{ createdAt: -1 }` (`L9`) | Collection scan | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High Security/Tenant Gap (`chartOfAccountController.ts:9`):** `ChartOfAccount.find()` mein `orgId` filter bilkul missing hai (`mongoosePlugin` bhi unwired hai), jisse multi-tenant leakage hoti hai.
- **Shadowing:** `app.ts:694` dead duplicate mount.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accounts" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:694`):** Duplicate mount of `/api/v1/books/accounts` (already mounted at `app.ts:693`).
- **High (`src/domains/books/controllers/chartOfAccountController.ts:9`):** Missing tenant `orgId` filter in `getAccounts`.

---

### API-0376: Get Chart of Account By ID Shadowed Duplicate (`GET /api/v1/books/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Duplicate mount `app.ts:694` par single `ChartOfAccount` fetch route; `app.ts:693` pehle match karne ki wajah se unreachable hai.
- **Method & Full Endpoint:** `GET /api/v1/books/accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `getAccountById` (`chartOfAccountController.ts:16-24`) | `src/domains/books/routes/chartOfAccountRoutes.ts:6` (mount `src/app.ts:694`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:693`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global middlewares + `L655` gate -> intercepted at `L693` before `L694`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token (`verifyCapyngenToken`). |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Passed directly to `ChartOfAccount.findById(req.params.id)` | `66f1coa00000000000000001` | Target account `_id`. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `apiContract` wraps returned document into `{ success: true, message: "Request successful", data: { _id, orgId, accountType, accountName, status, ... } }`.
- **Field Table:** `ChartOfAccount` document fields (`ChartOfAccount.ts:29-53`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404` | None | Auth / Entitlement errors | Pre-route middleware failures. |
| `404` | None | `Not found` | `ChartOfAccount.findById` returns `null` (`L19`). |
| `500` | None | `Server Error` | CastError / DB failure (`L22`). |

**9. Complete Flow**
1. Matches `app.ts:693` first; runs `ChartOfAccount.findById(req.params.id)` without calling `next()`, so `L694` never runs.

```mermaid
sequenceDiagram
    participant C as Client
    participant L693 as app.ts:693
    participant L694 as app.ts:694 (Shadowed)
    C->>L693: GET /api/v1/books/accounts/:id
    L693-->>C: 200 / 404 (terminates; L694 never hit)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` (`ChartOfAccount`) | `findById` | `{ _id: req.params.id }` (`L18`, no `orgId` check!) | Primary `_id` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High IDOR (`chartOfAccountController.ts:18`):** No `orgId` check in `findById`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accounts/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:694`):** Shadowed duplicate mount.
- **High (`src/domains/books/controllers/chartOfAccountController.ts:18`):** Missing tenant filter on lookup.

---

### API-0377: Create Chart of Account Shadowed Duplicate (`POST /api/v1/books/accounts`)

**1. Overview**
- **Purpose & Business Use Case:** Duplicate mount `app.ts:694` par `ChartOfAccount` creation endpoint; `app.ts:693` ke kaaran unreachable hai.
- **Method & Full Endpoint:** `POST /api/v1/books/accounts`
- **Module, Handler & Source:** `Books - chartOfAccount` | `createAccount` (`chartOfAccountController.ts:26-34`) | `src/domains/books/routes/chartOfAccountRoutes.ts:7` (mount `src/app.ts:694`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:693`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global middlewares + `source='books'` -> `L655` -> intercepted at `L693` before `L694`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`ChartOfAccount.ts:29-51`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountType` | `string` | Yes | No | None | Mongoose `required: true` (`L31`) | Account type (e.g. `Cash`, `Income`, `Expense`). |
| `accountName` | `string` | Yes | No | None | Mongoose `required: true` (`L33`) | Account display name. |
| `orgId` | `string` | No | Yes | None | Schema indexed string | Organization ID (not auto-injected by controller!). |
| `accountGroup` | `string` | No | Yes | None | None | Account group. |
| `accountCode` | `string` | No | Yes | None | None | Ledger code. |
| `description` | `string` | No | Yes | None | `maxlength: 500` (`L35`) | Account description. |
| `addToWatchlist`, `isSubAccount`, `isSystemAccount` | `boolean` | No | No | `false` | Boolean | Config flags. |
| `parentAccount` | `string` | No | Yes | None | Ref `ChartOfAccount` | Parent account ID. |
| `applicableBranches`, `costCenters`, `profitCenters`, `departments`, `users` | `string[]` | No | Yes | `[]` | Array of strings | Dimension & user scopes. |
| `effectiveDate` | `Date` | No | Yes | None | ISO date | Effective start date. |
| `systemAccountType`, `currency`, `accountNumber`, `ifsc` | `string` | No | Yes | None | String | Bank/currency metadata. |
| `status` | `string` | No | No | `'Active'` | `enum: ['Active', 'Inactive']` (`L49`) | Account status. |

- **Complete Valid JSON Example:** `{"orgId":"6aa797278d301b4735f1d322","accountType":"Expense","accountGroup":"Expenses","accountName":"Cloud Hosting","accountCode":"EXP-601","status":"Active"}`
- **Minimum Valid JSON Example:** `{"accountType":"Expense","accountName":"Cloud Hosting"}`

**7. Success Response**
- **Status `201 Created`:** `apiContract` wraps saved document into `{ success: true, message: "Request successful", data: { _id, accountType, accountName, status, createdAt, updatedAt } }`.
- **Field Table:** Full saved `ChartOfAccount` document.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message> \|\| 'Bad Request'` | Missing `accountType` / `accountName` or Mongoose validation error (`L32`). |
| `401`/`403`/`404` | None | Auth/Entitlement failures | `L655` gate rejections. |

**9. Complete Flow**
1. Matched at `L693` (`L694` never reached); creates `new ChartOfAccount(req.body)` and saves, returning `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant L693 as app.ts:693
    participant L694 as app.ts:694 (Shadowed)
    C->>L693: POST /api/v1/books/accounts
    L693-->>C: 201 / 400 (L694 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` (`ChartOfAccount`) | `save` | Direct `req.body` | `orgId`, `systemAccountType` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High Mass-Assignment & Missing Org Injection (`chartOfAccountController.ts:28`):** Passes `req.body` blindly without forcing `orgId = req.org._id`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/accounts" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"accountType":"Expense","accountName":"Office Supplies"}'
```

**14. Observations**
- **Medium (`src/app.ts:694`):** Shadowed duplicate mount.
- **High (`src/domains/books/controllers/chartOfAccountController.ts:28`):** Unscoped `req.body` save without `orgId` enforcement.

---

### API-0378: Update Chart of Account Shadowed Duplicate (`PUT /api/v1/books/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Duplicate mount `app.ts:694` par `ChartOfAccount` update route; `app.ts:693` dwara shadowed hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `updateAccount` (`chartOfAccountController.ts:36-44`) | `src/domains/books/routes/chartOfAccountRoutes.ts:8` (mount `src/app.ts:694`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:693`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global middlewares -> `L655` -> intercepted at `L693` before `L694`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON update payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | `findByIdAndUpdate(req.params.id, ...)` | `66f1coa00000000000000001` | Target account `_id`. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:** Any fields of `ChartOfAccount` (`accountType`, `accountName`, `accountGroup`, `accountCode`, `description`, `status`, `parentAccount`, `costCenters`, `currency`, `ifsc`) passed directly in `req.body` (`L38`).
- **Complete & Minimum Valid JSON Example:** `{"accountName":"Cloud Hosting Revised","status":"Active"}`

**7. Success Response**
- **Status `200 OK`:** Wrapped updated `ChartOfAccount` document (`{ success: true, message: "Request successful", data: updated }`).
- **Field Table:** Updated `ChartOfAccount` fields.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message> \|\| 'Bad Request'` | CastError / update failure (`L42`). |
| `404` | None | `Not found` | Account `_id` not found (`L39`). |
| `401`/`403` | None | Auth/Entitlement failures | `L655` gate errors. |

**9. Complete Flow**
1. Intercepted at `L693`; calls `ChartOfAccount.findByIdAndUpdate(req.params.id, req.body, { new: true })` and returns `200` or `404` (`L694` never called).

```mermaid
sequenceDiagram
    participant C as Client
    participant L693 as app.ts:693
    participant L694 as app.ts:694 (Shadowed)
    C->>L693: PUT /api/v1/books/accounts/:id
    L693-->>C: 200 / 404 (L694 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `findByIdAndUpdate` | `{ _id: id }` (`L38`, no `orgId` filter!) | `_id` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High IDOR (`chartOfAccountController.ts:38`):** Unscoped `findByIdAndUpdate` allows modifying another tenant's COA by ID; missing `runValidators: true`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/accounts/<ID>" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"status":"Inactive"}'
```

**14. Observations**
- **Medium (`src/app.ts:694`):** Shadowed duplicate mount.
- **High (`src/domains/books/controllers/chartOfAccountController.ts:38`):** Missing tenant isolation filter & missing `runValidators: true`.

---

### API-0379: Delete Chart of Account Shadowed Duplicate (`DELETE /api/v1/books/accounts/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Duplicate mount `app.ts:694` par `ChartOfAccount` delete endpoint; `app.ts:693` dwara shadowed hai.
- **Method & Full Endpoint:** `DELETE /api/v1/books/accounts/:id`
- **Module, Handler & Source:** `Books - chartOfAccount` | `deleteAccount` (`chartOfAccountController.ts:46-54`) | `src/domains/books/routes/chartOfAccountRoutes.ts:9` (mount `src/app.ts:694`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:693`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global middlewares -> `L655` -> intercepted at `L693` before `L694`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | `findByIdAndDelete(req.params.id)` | `66f1coa00000000000000001` | Account `_id` to delete. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Deleted","data":{}}` (wrapped by `apiContract`).
- **Field Table:** `success` (`boolean`), `message` (`'Deleted'`), `data` (`{}`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Not found` | `findByIdAndDelete` returns `null` (`L49`). |
| `500` | None | `Server Error` | CastError / DB failure (`L52`). |

**9. Complete Flow**
1. Executed at `L693`; deletes account by ID without calling `next()` (`L694` unreachable).

```mermaid
sequenceDiagram
    participant C as Client
    participant L693 as app.ts:693
    participant L694 as app.ts:694 (Shadowed)
    C->>L693: DELETE /api/v1/books/accounts/:id
    L693-->>C: 200 Deleted / 404 (L694 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `chartofaccounts` | `findByIdAndDelete` | `{ _id: id }` (`L48`, no `orgId` filter!) | `_id` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High IDOR (`chartOfAccountController.ts:48`):** No tenant scope or `isSystemAccount` guard on delete!

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/books/accounts/<ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:694`):** Shadowed duplicate mount.
- **High (`src/domains/books/controllers/chartOfAccountController.ts:48`):** Missing tenant filter & system-account deletion guard.

---

### API-0440: Bank Reconciliation Feeds Root Shadowed Duplicate (`GET /api/v1/books/reconciliation`)

**1. Overview**
- **Purpose & Business Use Case:** Duplicate array entry at `app.ts:705` (`reconciliationRoutes` on `/api/v1/books/reconciliation`), shadowed because `app.ts:703` mounts `reconciliationRoutes` on `/api/v1/books/reconciliation` two lines earlier.
- **Method & Full Endpoint:** `GET /api/v1/books/reconciliation`
- **Module, Handler & Source:** `Books - reconciliation` | `getReconciliationFeeds` (`reconciliationController.ts:38-89`) | `src/domains/books/routes/reconciliationRoutes.ts:11` (mount `src/app.ts:705`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:703`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global middlewares -> `L655` -> intercepted at `L703` before `L705`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token (`req.org._id`). |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string` | No | None | Filter in `BankStatementLine.find` (`L44`) | `66f1bank...` | Optional bank account filter. |
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` array pagination | `1`, `25` | Slices enriched feeds array. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** Enriched `BankStatementLine[]` (`suggestedMatch` populated via `BankingRule` or `getAIAccountSuggestion`), wrapped by `apiContract` with `meta`.
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1...",
      "orgId": "6aa797278d301b4735f1d322",
      "description": "AWS Cloud Billing",
      "amount": -4500,
      "reconciliationStatus": "Unreconciled",
      "suggestedMatch": { "matchType": "AI", "confidence": 95, "message": "AI suggests: IT & Cloud Services" }
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Field Table:** `BankStatementLine` fields + computed `suggestedMatch` (`matchType: 'Rule'|'AI'`, `confidence`, `ruleId?`, `accountId?`, `message`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<error.message> \|\| 'Error fetching feeds'` | DB query error (`L87`). |

**9. Complete Flow**
1. Request hits `L703` first; `getReconciliationFeeds` loads up to 100 `Unreconciled` lines + active `BankingRule`s, enriches with Rule or AI suggestions, returns `200` without calling `next()`, leaving `L705` unreachable.

```mermaid
sequenceDiagram
    participant C as Client
    participant L703 as app.ts:703 (Active)
    participant L705 as app.ts:705 (Shadowed)
    C->>L703: GET /api/v1/books/reconciliation
    L703-->>C: 200 enrichedFeeds[] (L705 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines` | `find` | `{ orgId, reconciliationStatus: 'Unreconciled', bankAccountId? }` limit `100` (`L46`) | `orgId`, `reconciliationStatus`, `bankAccountId` | None |
| 2 | `bankingrules` | `find` | `{ orgId, isActive: true }` sorted by `order` (`L47`) | `NOT VERIFIED` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Low (`app.ts:705`):** Redundant second mount of `/api/v1/books/reconciliation`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reconciliation" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:705`):** Duplicate mount shadowed by `app.ts:703`.

---

### API-0441: Bank Reconciliation Feeds Subpath Shadowed Duplicate (`GET /api/v1/books/reconciliation/feeds`)

**1. Overview**
- **Purpose & Business Use Case:** Duplicate array entry `app.ts:705` par `/feeds` route; `app.ts:703` dwara shadowed hai.
- **Method & Full Endpoint:** `GET /api/v1/books/reconciliation/feeds`
- **Module, Handler & Source:** `Books - reconciliation` | `getReconciliationFeeds` (`reconciliationController.ts:38-89`) | `src/domains/books/routes/reconciliationRoutes.ts:12` (mount `src/app.ts:705`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:703`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655` (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global middlewares -> `L655` -> intercepted at `L703`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string` | No | None | Filtered if truthy (`L44`) | `66f1bank...` | Filter feeds by bank account ID. |
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` pagination | `1`, `25` | Page & limit. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** Enriched `BankStatementLine[]` wrapped in `{ success: true, message: "Request successful", data: [...], meta: {...} }`.
- **Field Table:** `BankStatementLine` fields + `suggestedMatch` (`L65-80`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<error.message> \|\| 'Error fetching feeds'` | Query failure (`L87`). |

**9. Complete Flow**
1. Intercepted at `L703`; `getReconciliationFeeds` runs and terminates (`L705` unreachable).

```mermaid
sequenceDiagram
    participant C as Client
    participant L703 as app.ts:703
    participant L705 as app.ts:705 (Shadowed)
    C->>L703: GET /api/v1/books/reconciliation/feeds
    L703-->>C: 200 enrichedFeeds[] (L705 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines`, `bankingrules` | `find` | `{ orgId, reconciliationStatus: 'Unreconciled' }`, `{ orgId, isActive: true }` | `orgId` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Low (`app.ts:705`):** Redundant shadowed mount.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/reconciliation/feeds" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:705`):** Shadowed duplicate mount.

---

### API-0442: Confirm Bank Feed Match Shadowed Duplicate (`POST /api/v1/books/reconciliation/feeds/:feedId/confirm`)

**1. Overview**
- **Purpose & Business Use Case:** Unreconciled bank feed line ko confirm karke `Journal`, `LedgerEntry` aur `BankAccount` balances update karta hai; `app.ts:705` entry `L703` dwara shadowed hai.
- **Method & Full Endpoint:** `POST /api/v1/books/reconciliation/feeds/:feedId/confirm`
- **Module, Handler & Source:** `Books - reconciliation` | `confirmMatch` (`reconciliationController.ts:91-219`) | `src/domains/books/routes/reconciliationRoutes.ts:13` (mount `src/app.ts:705`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:703`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655`.
- **Middleware Chain:** Global -> `L655` -> intercepted at `L703`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `feedId` | `string (ObjectId)` | Yes | `BankStatementLine.findOne({ _id: feedId, orgId })` | `66f1feed...` | Statement feed ID. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`reconciliationController.ts:95`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `accountId` | `string` | No | Yes | AI / Rule fallback (`L108-130`) | `ChartOfAccount.findOne({ _id, orgId })` | Target offset COA account ID. |
| `createAs` | `string` | No | Yes | `'Expense'` | Destructured at `L95` | Unused hint flag. |
| `notes` | `string` | No | Yes | Automated note string | String | Custom journal notes (`L176`). |

- **Complete Valid JSON Example:** `{"accountId":"66f1coa...","createAs":"Expense","notes":"Verified AWS invoice"}`
- **Minimum Valid JSON Example:** `{}`

**7. Success Response**
- **Status `200 OK`:** `apiContract` wraps `{ feed, journal, updatedBalances: { currentBalance, reconciledBalance, unreconciledBalance } }` into `data` (`L206-215`).
- **Field Table:** `data.feed`, `data.journal`, `data.updatedBalances`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Statement line is already reconciled` | `feed.reconciliationStatus === 'Reconciled'` (`L100`). |
| `404` | None | `Feed statement line not found` | Feed missing (`L98`). |
| `404` | None | `Associated bank account not found` | BankAccount missing (`L104`). |
| `500` | None | `<error.message> \|\| 'Server Error during reconciliation'` | DB/Ledger error (`L217`). |

**9. Complete Flow**
1. Executed at `L703` (`L705` shadowed): fetches feed & bank account, resolves or auto-creates `ChartOfAccount`, creates `Journal`, posts `LedgerService.postTransaction`, marks feed `Reconciled`, updates `BankAccount` balances.

```mermaid
sequenceDiagram
    participant C as Client
    participant L703 as app.ts:703
    participant L705 as app.ts:705 (Shadowed)
    C->>L703: POST .../feeds/:feedId/confirm
    L703-->>C: 200 Reconciled (L705 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines`, `bankaccounts`, `chartofaccounts` | `findOne` / `save` | Scoped by `orgId` (`L97-130`) | `orgId` indexes | None |
| 2 | `journals`, `ledgerentries` | `save` / `postTransaction` | `RECON-*` published journal & ledger (`L184-193`) | `Journal` index | None |

**11. Side Effects & Dependencies**
- `LedgerService.postTransaction` (`L187`).

**12. Security and Performance**
- **Low (`app.ts:705`):** Shadowed mount.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/reconciliation/feeds/<FEED_ID>/confirm" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{}'
```

**14. Observations**
- **Low (`src/app.ts:705`):** Duplicate mount shadowed by `L703`.

---

### API-0443: Unmatch Bank Feed Shadowed Duplicate (`POST /api/v1/books/reconciliation/feeds/:feedId/unmatch`)

**1. Overview**
- **Purpose & Business Use Case:** Reconciled feed line ko unmatch karke ledger/journal void karta hai aur bank balances revert karta hai; `app.ts:705` par shadowed hai.
- **Method & Full Endpoint:** `POST /api/v1/books/reconciliation/feeds/:feedId/unmatch`
- **Module, Handler & Source:** `Books - reconciliation` | `unmatchFeed` (`reconciliationController.ts:221-257`) | `src/domains/books/routes/reconciliationRoutes.ts:14` (mount `src/app.ts:705`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:703`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655`.
- **Middleware Chain:** Global -> `L655` -> intercepted at `L703`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `feedId` | `string (ObjectId)` | Yes | `BankStatementLine.findOne({ _id: feedId, orgId })` | `66f1feed...` | Reconciled feed ID. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{ success: true, message: "Reconciliation unmatched successfully", data: { feed } }`.
- **Field Table:** `data.feed` (`reconciliationStatus: 'Unreconciled'`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Feed is not reconciled` | Status is not `'Reconciled'` (`L229`). |
| `404` | None | `Feed statement line not found` | Missing feed (`L227`). |
| `500` | None | `<error.message> \|\| 'Server Error'` | DB/Ledger void failure (`L255`). |

**9. Complete Flow**
1. Intercepted at `L703`; voids ledger + journal (`L235-238`), resets feed (`L241-244`), restores `BankAccount` balances (`L247-251`). `L705` never executes.

```mermaid
sequenceDiagram
    participant C as Client
    participant L703 as app.ts:703
    participant L705 as app.ts:705 (Shadowed)
    C->>L703: POST .../feeds/:feedId/unmatch
    L703-->>C: 200 Unmatched (L705 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines`, `bankaccounts`, `journals`, `ledgerentries` | `findOne` / `save` / `void` | Scoped by `orgId` (`L226-250`) | `orgId`, `_id` | None |

**11. Side Effects & Dependencies**
- `LedgerService.voidTransaction` (`L236`).

**12. Security and Performance**
- **Low (`app.ts:705`):** Shadowed mount.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/reconciliation/feeds/<FEED_ID>/unmatch" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:705`):** Shadowed duplicate mount.

---

### API-0444: Auto-Reconcile Feeds Shadowed Duplicate (`POST /api/v1/books/reconciliation/auto-reconcile`)

**1. Overview**
- **Purpose & Business Use Case:** Rules aur high-confidence AI (`>=90`) matching se bulk feeds auto-reconcile karta hai; `app.ts:705` par shadowed hai.
- **Method & Full Endpoint:** `POST /api/v1/books/reconciliation/auto-reconcile`
- **Module, Handler & Source:** `Books - reconciliation` | `autoReconcile` (`reconciliationController.ts:259-364`) | `src/domains/books/routes/reconciliationRoutes.ts:15` (mount `src/app.ts:705`)
- **Status & Version:** **Unreachable (Shadowed by `app.ts:703`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `L655`.
- **Middleware Chain:** Global -> `L655` -> intercepted at `L703`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`reconciliationController.ts:262`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `bankAccountId` | `string` | No | Yes | All org bank accounts | Optional query filter (`L265`) | Scope auto-reconcile to 1 bank account. |

- **Complete Valid JSON Example:** `{"bankAccountId":"66f1bank..."}`
- **Minimum Valid JSON Example:** `{}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Auto-reconciliation complete. Reconciled 3 transactions.","data":{"reconciledCount":3}}`.
- **Field Table:** `data.reconciledCount` (`number`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<error.message> \|\| 'Auto reconciliation failed'` | DB/Ledger exception (`L362`). |

**9. Complete Flow**
1. Intercepted at `L703`; loops unreconciled feeds, matches against `BankingRule` or `AI >= 90` COA, creates journals + ledger entries + updates feeds & bank account balances (`L705` unreachable).

```mermaid
sequenceDiagram
    participant C as Client
    participant L703 as app.ts:703
    participant L705 as app.ts:705 (Shadowed)
    C->>L703: POST /api/v1/books/reconciliation/auto-reconcile
    L703-->>C: 200 reconciledCount (L705 unreachable)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `bankstatementlines`, `bankingrules`, `chartofaccounts`, `bankaccounts`, `journals`, `ledgerentries` | Loop `find` + `save` | Scoped by `orgId` (`L267-350`) | `orgId` | None |

**11. Side Effects & Dependencies**
- `LedgerService.postTransaction` (`L327`).

**12. Security and Performance**
- **Low (`app.ts:705`):** Shadowed mount.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/reconciliation/auto-reconcile" -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{}'
```

**14. Observations**
- **Low (`src/app.ts:705`):** Shadowed duplicate mount.

---

### API-0814: Billing Reports Drilldown Shadowed Books Route (`GET /api/v1/billing/reports/drilldown`)

**1. Overview**
- **Purpose & Business Use Case:** `app.ts:752` par `billingReportsRoutes, reportsRoutes` sequential mount hone se `reportsRoutes.ts:28` (`getDrilldown`) shadowed rehta hai kyunki `billingReportsRoutes.ts:36` (`getBillingDrilldown`) pehle match hokar response bhej deta hai.
- **Method & Full Endpoint:** `GET /api/v1/billing/reports/drilldown`
- **Module, Handler & Source:** `Billing - reports` | `getDrilldown` (`drilldownController.ts:22`) | `src/domains/books/routes/reportsRoutes.ts:28` (mount `src/app.ts:752`, 2nd router)
- **Status & Version:** **Unreachable (Shadowed by `billingReportsRoutes.ts:36` on same `app.ts:752` line)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected at `app.ts:656` + `752` (`requireEntitlement`, `verifyCapyngenToken`).
- **Middleware Chain:** Global -> `L656 requireEntitlement` -> `L752 verifyCapyngenToken` -> **`billingReportsRoutes` (`L36`) terminates request** -> `reportsRoutes` (`L28`) never reached.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | Verified at `app.ts:752`. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `accountId`, `customerId`, `vendorId`, `itemId`, `itemName`, `projectId`, `type`, `date`, `salesperson`, `title`, `quoteNumber` | `string` | No | None | Destructured in shadowed `drilldownController.ts:25` | `type=Sales` | Books drilldown filter params (at runtime `billingReportsController.ts:252` params run instead!). |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (if reached directly):** `drilldownController.ts` returns `{ success: true, data: results }` (at runtime `getBillingDrilldown` returns `200 OK` with billing drilldown rows).
- **Field Table:** Unreachable handler; runtime active handler is `API-0774` (`getBillingDrilldown`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`500` | None | Auth or uncaught `next(err)` | Note: Even on `next(err)` in `billingReportsController.ts:250+`, Express jumps straight to `errorHandler`, skipping `reportsRoutes`. |

**9. Complete Flow**
1. Request `/api/v1/billing/reports/drilldown` matches `billingReportsRoutes` router argument #1 on `app.ts:752`.
2. `getBillingDrilldown` terminates with JSON (or `next(err)` -> `errorHandler`), so `reportsRoutes` argument #2 (`drilldownController.ts:22`) is unreachable at this URL.

```mermaid
sequenceDiagram
    participant C as Client
    participant BR as billingReportsRoutes:36 (Active)
    participant R2 as reportsRoutes:28 (Shadowed)
    C->>BR: GET /api/v1/billing/reports/drilldown
    BR-->>C: 200 Billing Drilldown JSON (never reaches R2)
```

**10. Database Operations**
`None` (at runtime; shadowed handler would query Books collections `Customer`, `Vendor`, `Invoice`, `Bill`, `Expense`, `LedgerEntry`).

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Active path on Books domain is `/api/v1/books/reports/drilldown`; mounting full `reportsRoutes` behind `billingReportsRoutes` on `L752` causes 6 dead handler collisions.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/reports/drilldown" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:752`):** Shadowed by `billingReportsRoutes.ts:36`.

---

### API-0815: Billing Reports Profit & Loss Shadowed Books Route (`GET /api/v1/billing/reports/profit-and-loss`)

**1. Overview**
- **Purpose & Business Use Case:** `reportsRoutes.ts:31` (`getProfitAndLoss` in `reportsController.ts:296`) shadowed under `/api/v1/billing/reports` kyunki `billingReportsRoutes.ts:75` (`billingReportsController.ts:238`) pehle match hota hai.
- **Method & Full Endpoint:** `GET /api/v1/billing/reports/profit-and-loss`
- **Module, Handler & Source:** `Billing - reports` | `getProfitAndLoss` (`reportsController.ts:296`) | `src/domains/books/routes/reportsRoutes.ts:31` (mount `src/app.ts:752`, 2nd router)
- **Status & Version:** **Unreachable (Shadowed by `billingReportsRoutes.ts:75`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`requireEntitlement`, `verifyCapyngenToken` at `app.ts:656,752`).
- **Middleware Chain:** Global -> `L656` -> `L752 verifyCapyngenToken` -> **`billingReportsRoutes:75` executes & terminates** -> `reportsRoutes:31` unreachable.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `month` | `string` | No | `'OCT'` | Uppercased month code (`reportsController.ts:326`) | `OCT` | Month filter used in shadowed Books P&L handler (`billingReportsRoutes:75` takes precedence). |

**6. Request Payload**
`None`

**7. Success Response**
- Runtime executes `billingReportsController.ts:238` (`BillingReportsService.getProfitAndLoss`); shadowed Books `reportsController.ts:296` is unreachable here.
- **Field Table:** Unreachable handler (`reportsController.ts:390-410+` returns P&L + forex rate + payroll summary on `/api/v1/books/reports/profit-and-loss`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`500` | None | Auth or `next(err)` -> `errorHandler` | Middleware or runtime error. |

**9. Complete Flow**
1. Intercepted by `billingReportsRoutes.ts:75` (`getProfitAndLoss` from `billingReportsController.ts`); `reportsRoutes.ts:31` never executes on `/api/v1/billing/reports/profit-and-loss`.

```mermaid
sequenceDiagram
    participant C as Client
    participant BR as billingReportsRoutes:75 (Active)
    participant R2 as reportsRoutes:31 (Shadowed)
    C->>BR: GET /api/v1/billing/reports/profit-and-loss
    BR-->>C: 200 Billing P&L JSON (R2 unreachable)
```

**10. Database Operations**
`None` (at runtime on `/billing/reports/profit-and-loss`, `BillingReportsService.getProfitAndLoss` queries DB instead).

**11. Side Effects & Dependencies**
`None` (shadowed handler would call `https://open.er-api.com/v6/latest/USD` if reached).

**12. Security and Performance**
- Shadowed route ambiguity in `app.ts:752`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/reports/profit-and-loss" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:752`):** Shadowed by `billingReportsRoutes.ts:75`.

---

### API-0838: Billing Reports Cash Flow Shadowed Books Route (`GET /api/v1/billing/reports/cash-flow`)

**1. Overview**
- **Purpose & Business Use Case:** `reportsRoutes.ts:58` (`getCashFlow` in `reportsController.ts:713`) shadowed under `/api/v1/billing/reports` kyunki `billingReportsRoutes.ts:74` pehle match karta hai.
- **Method & Full Endpoint:** `GET /api/v1/billing/reports/cash-flow`
- **Module, Handler & Source:** `Billing - reports` | `getCashFlow` (`reportsController.ts:713-719`) | `src/domains/books/routes/reportsRoutes.ts:58` (mount `src/app.ts:752`)
- **Status & Version:** **Unreachable (Shadowed by `billingReportsRoutes.ts:74`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`requireEntitlement`, `verifyCapyngenToken` at `app.ts:656,752`).
- **Middleware Chain:** Global -> `L656` -> `L752 verifyCapyngenToken` -> `billingReportsRoutes:74` terminates -> `reportsRoutes:58` unreachable.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- Runtime returns `BillingReportsService.getCashFlow` via `billingReportsRoutes.ts:74`; shadowed `reportsController.ts:713` (`AdvancedReportsService.getCashFlowStatement`) never executes here.
- **Field Table:** Unreachable here (active on `/api/v1/books/reports/cash-flow`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`500` | None | Auth or `errorHandler` | Middleware or runtime failure. |

**9. Complete Flow**
1. Express hits `billingReportsRoutes:74` first and ends response (`L713` shadowed).

```mermaid
sequenceDiagram
    participant C as Client
    participant BR as billingReportsRoutes:74 (Active)
    participant R2 as reportsRoutes:58 (Shadowed)
    C->>BR: GET /api/v1/billing/reports/cash-flow
    BR-->>C: 200 Billing Cash Flow (R2 unreachable)
```

**10. Database Operations**
`None` (shadowed handler never executes).

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Shadowed route collision on `app.ts:752`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/reports/cash-flow" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:752`):** Shadowed by `billingReportsRoutes.ts:74`.

---

### API-0865: Billing Reports Expenses By Category Shadowed Books Route (`GET /api/v1/billing/reports/expenses-by-category`)

**1. Overview**
- **Purpose & Business Use Case:** `reportsRoutes.ts:97` (`purchasesReportsController.getExpensesByCategory`) shadowed under `/api/v1/billing/reports` kyunki `billingReportsRoutes.ts:72` pehle match karta hai.
- **Method & Full Endpoint:** `GET /api/v1/billing/reports/expenses-by-category`
- **Module, Handler & Source:** `Billing - reports` | `getExpensesByCategory` (`purchasesReportsController.ts:5-11`) | `src/domains/books/routes/reportsRoutes.ts:97` (mount `src/app.ts:752`)
- **Status & Version:** **Unreachable (Shadowed by `billingReportsRoutes.ts:72`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`requireEntitlement`, `verifyCapyngenToken`).
- **Middleware Chain:** Global -> `L656` -> `L752 verifyCapyngenToken` -> `billingReportsRoutes:72` terminates -> `reportsRoutes:97` unreachable.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- Runtime serves `billingReportsController.ts:214` (`BillingReportsService.getExpensesByCategory`); shadowed Books handler never runs on this path.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`500` | None | Auth or `errorHandler` | Middleware or runtime failure. |

**9. Complete Flow**
1. Intercepted by `billingReportsRoutes:72` on `app.ts:752`.

```mermaid
sequenceDiagram
    participant C as Client
    participant BR as billingReportsRoutes:72 (Active)
    participant R2 as reportsRoutes:97 (Shadowed)
    C->>BR: GET /api/v1/billing/reports/expenses-by-category
    BR-->>C: 200 Billing Expenses By Category (R2 unreachable)
```

**10. Database Operations**
`None` (shadowed).

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Shadowed route collision on `app.ts:752`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/reports/expenses-by-category" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:752`):** Shadowed by `billingReportsRoutes.ts:72`.

---

### API-0869: Billing Reports Project Summary Shadowed Books Route (`GET /api/v1/billing/reports/project-summary`)

**1. Overview**
- **Purpose & Business Use Case:** `reportsRoutes.ts:101` (`otherReportsController.getProjectSummary`) shadowed under `/api/v1/billing/reports` kyunki `billingReportsRoutes.ts:65` pehle match karta hai.
- **Method & Full Endpoint:** `GET /api/v1/billing/reports/project-summary`
- **Module, Handler & Source:** `Billing - reports` | `getProjectSummary` (`otherReportsController.ts:5-11`) | `src/domains/books/routes/reportsRoutes.ts:101` (mount `src/app.ts:752`)
- **Status & Version:** **Unreachable (Shadowed by `billingReportsRoutes.ts:65`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`requireEntitlement`, `verifyCapyngenToken`).
- **Middleware Chain:** Global -> `L656` -> `L752 verifyCapyngenToken` -> `billingReportsRoutes:65` terminates -> `reportsRoutes:101` unreachable.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- Runtime serves `billingReportsController.ts:173` (`BillingReportsService.getProjectSummary`); `otherReportsController.getProjectSummary` unreachable here.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`500` | None | Auth or `errorHandler` | Middleware or runtime error. |

**9. Complete Flow**
1. Intercepted by `billingReportsRoutes:65` on `app.ts:752`.

```mermaid
sequenceDiagram
    participant C as Client
    participant BR as billingReportsRoutes:65 (Active)
    participant R2 as reportsRoutes:101 (Shadowed)
    C->>BR: GET /api/v1/billing/reports/project-summary
    BR-->>C: 200 Billing Project Summary (R2 unreachable)
```

**10. Database Operations**
`None` (shadowed).

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Shadowed route collision on `app.ts:752`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/reports/project-summary" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:752`):** Shadowed by `billingReportsRoutes.ts:65`.

---

### API-0870: Billing Reports Timesheet Profitability Shadowed Books Route (`GET /api/v1/billing/reports/timesheet-profitability`)

**1. Overview**
- **Purpose & Business Use Case:** `reportsRoutes.ts:102` (`otherReportsController.getTimesheetProfitability`) shadowed under `/api/v1/billing/reports` kyunki `billingReportsRoutes.ts:66` pehle match karta hai.
- **Method & Full Endpoint:** `GET /api/v1/billing/reports/timesheet-profitability`
- **Module, Handler & Source:** `Billing - reports` | `getTimesheetProfitability` (`otherReportsController.ts:13-19`) | `src/domains/books/routes/reportsRoutes.ts:102` (mount `src/app.ts:752`)
- **Status & Version:** **Unreachable (Shadowed by `billingReportsRoutes.ts:66`)** | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`requireEntitlement`, `verifyCapyngenToken`).
- **Middleware Chain:** Global -> `L656` -> `L752 verifyCapyngenToken` -> `billingReportsRoutes:66` terminates -> `reportsRoutes:102` unreachable.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- Runtime serves `billingReportsController.ts:181` (`BillingReportsService.getTimesheetProfitability`); `otherReportsController.getTimesheetProfitability` unreachable here.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`500` | None | Auth or `errorHandler` | Middleware or runtime failure. |

**9. Complete Flow**
1. Intercepted by `billingReportsRoutes:66` on `app.ts:752`.

```mermaid
sequenceDiagram
    participant C as Client
    participant BR as billingReportsRoutes:66 (Active)
    participant R2 as reportsRoutes:102 (Shadowed)
    C->>BR: GET /api/v1/billing/reports/timesheet-profitability
    BR-->>C: 200 Billing Timesheet Profitability (R2 unreachable)
```

**10. Database Operations**
`None` (shadowed).

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Shadowed route collision on `app.ts:752`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/reports/timesheet-profitability" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:752`):** Shadowed by `billingReportsRoutes.ts:66`.

---

### API-1142: Unmounted Debug Asset Categories Route (`GET (Unmounted) /debug-categories`)

**1. Overview**
- **Purpose & Business Use Case:** First company profile ke liye `AssetCategory` list/seed karne ke liye likha gaya debug endpoint; **`src/app.ts` mein kahin import ya mount nahi hai** (dead/unreachable file).
- **Method & Full Endpoint:** `GET (Unmounted) /debug-categories`
- **Module, Handler & Source:** `Books - Unmounted (debug)` | Inline async handler | `src/domains/books/routes/debugRoutes.ts:8-36`
- **Status & Version:** **Unreachable (Unmounted)** | None

**2. Authentication and Authorization**
- **Auth Type:** Declared `None` (comment says `// Public debug route`, `debugRoutes.ts:7`), lekin router mounted nahi hai so runtime par inaccessible hai.
- **Middleware Chain:** Unmounted (Not registered in `src/app.ts`).

**3. Request Headers**
`None`

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **If mounted (`debugRoutes.ts:32`):** Returns `{ success: true, categories: [AssetCategory...] }`.
- **Field Table (`AssetCategory.ts:15-28`):** `orgId`, `name`, `description`, `depreciationMethod` (`'Straight_Line'|'Declining_Balance'|'None'`), `defaultUsefulLifeMonths`, `assetAccountId`, `depreciationAccountId`, `accumulatedDepreciationAccountId`, `isActive`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` (at runtime) | None | Express default Cannot GET | Route unmounted in `app.ts`. |
| `200` (inside handler catch `L34`) | None | `{ success: false, error, stack }` | DB exception inside unmounted handler returns stack trace! |

**9. Complete Flow**
1. Unmounted router; if mounted and invoked, picks first `companyprofiles` doc (`L10`), searches `AssetCategory.find({ orgId })` (`L13`), aur empty hone par `'Computers & Equipment'` (`36` months `Straight_Line`) auto-create karta hai (`L20-30`).

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express app.ts
    participant DR as debugRoutes.ts (Unmounted)
    C->>A: GET /debug-categories
    A-->>C: 404 (Router not mounted in app.ts)
    Note over DR: Dead code in repository
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 (If called) | `companyprofiles`, `assetcategories`, `chartofaccounts` | `findOne` / `find` / `save` | `{ orgId }` (`L10-30`) | `orgId` index | None |

**11. Side Effects & Dependencies**
`None` (unmounted dead code).

**12. Security and Performance**
- Unmounted; par agar future mein mount kiya gaya to public seeding + stack-trace exposure risk hai (`L7,34`), aur `L1` uses CommonJS `require('express')` mixed with ES imports (`L3-5`).

**13. cURL Example**
```bash
# Unmounted in app.ts — returns 404 on live server
curl -X GET "https://api.example.com/debug-categories"
```

**14. Observations**
- **Medium (`src/domains/books/routes/debugRoutes.ts:1-38`):** Unmounted dead debug route that mixes `require('express')` with ES `import` and mutates `AssetCategory` without authentication if ever mounted.

---

### API-1143: Unmounted WhoAmI Diagnostics Route (`GET (Unmounted) /whoami`)

**1. Overview**
- **Purpose & Business Use Case:** Authenticated user ki resolved `orgId` aur `FiscalYear` document count inspect karne ka diagnostic route; **`src/app.ts` mein kahin import ya mount nahi hai** (dead/unreachable file).
- **Method & Full Endpoint:** `GET (Unmounted) /whoami`
- **Module, Handler & Source:** `Books - Unmounted (whoami)` | `verifyCapyngenToken` + inline async handler | `src/domains/books/routes/whoami.ts:7-25`
- **Status & Version:** **Unreachable (Unmounted)** | None

**2. Authentication and Authorization**
- **Auth Type:** Protected internally via `verifyCapyngenToken` (`whoami.ts:7`), lekin router unmounted hai so runtime par inaccessible hai.
- **Middleware Chain:** Unmounted (router itself attaches `verifyCapyngenToken` on `/whoami`).

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | Required by `verifyCapyngenToken` if mounted. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Fallback if `req.org._id` absent (`whoami.ts:9`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **If mounted (`whoami.ts:15-21`):**
```json
{
  "reqOrg": { "_id": "6aa797278d301b4735f1d322" },
  "headers": { "host": "api.example.com" },
  "resolvedOrgId": "6aa797278d301b4735f1d322",
  "myFiscalCount": 1,
  "totalFiscalCount": 4
}
```
- **Field Table:** `reqOrg`, `headers` (echos ALL request headers including `Authorization` / `Cookie`!), `resolvedOrgId`, `myFiscalCount`, `totalFiscalCount`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` (at runtime) | None | Express default Cannot GET | Route unmounted in `app.ts`. |
| `401`/`403` (if mounted) | None | `verifyCapyngenToken` errors | Missing/invalid JWT or tenant mismatch. |

**9. Complete Flow**
1. Unmounted in `app.ts`. If called, `verifyCapyngenToken` validates token, counts `FiscalYear` for `orgId` and total DB, and echoes full `req.headers` in response (`whoami.ts:17`).

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express app.ts
    participant W as whoami.ts (Unmounted)
    C->>A: GET /whoami
    A-->>C: 404 (Router not mounted in app.ts)
    Note over W: Dead code (would echo headers + fiscal counts)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 (If called) | `fiscalyears` (`FiscalYear`) | `countDocuments` (x2) | `{ orgId }`, `{}` (`L12-13`) | `FiscalYear` index | None |

**11. Side Effects & Dependencies**
`None` (unmounted dead code).

**12. Security and Performance**
- **Medium (if ever mounted, `whoami.ts:17`):** Response `req.headers` echo karta hai (reflection of raw `Authorization` & `Cookie` headers) + cross-tenant `totalFiscalCount`. Currently unmounted so unreachable.

**13. cURL Example**
```bash
# Unmounted in app.ts — returns 404 on live server
curl -X GET "https://api.example.com/whoami" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/books/routes/whoami.ts:1-27`):** Dead unmounted diagnostic file; `req.headers` echo hazard if ever mounted.
