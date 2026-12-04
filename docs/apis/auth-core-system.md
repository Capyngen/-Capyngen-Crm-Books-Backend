# Module API Documentation: Core Org, RBAC, Approvals, Settings Compat & Inline Stubs

> **Scope:** **46 APIs** (`API-0011`–`API-0014`, `API-0016`–`API-0025`, `API-0027`–`API-0058`) covering Compatibility User/Admin endpoints (`4`), Inline Banking/Accountant/Billing Stubs (`7`), Platform Quick Guides (`3`), Core Organizations (`4`), Core RBAC (`10`), and Core/Books Approvals (`18`).
> **Source of Truth:** Direct static inspection of `src/app.ts:605-614,706-710,753-754,778-779`, `src/domains/core/routes/{orgRoutes,rbacRoutes,approvalRoutes}.ts`, `src/domains/core/controllers/{orgController,roleController,userManagementController,adminDataController,approvalController}.ts`, `src/domains/core/middlewares/{rbacMiddleware,permissionMiddleware}.ts`, `src/core/services/ApprovalWorkflowService.ts`, aur models `Organization.ts`, `Role.ts`, `User.ts`, `UserOrganization.ts`, `ApprovalRule.ts`, `ApprovalRequest.ts`.

---

### API-0011: Compat Create/Invite Books-Only User (`POST /api/v1/settings/users/books-only-user`)

**1. Overview**
- **Purpose & Business Use Case:** Settings UI ke compatibility path se organization mein user invite/create karke use specific Books Role assign karta hai aur optional password dene par `User` + HRMS `employees` record bhi upsert karta hai.
- **Method & Full Endpoint:** `POST /api/v1/settings/users/books-only-user`
- **Module, Handler & Source:** `Core - User Management (Compat)` | `inviteUser` (`userManagementController.ts:9-126`) | `src/app.ts:611`
- **Status & Version:** Active (Canonical for `inviteUser`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`. *(Note: Unlike `/api/v1/rbac/users/invite` `API-0037`, yeh compatibility route `requirePermission('settings', 'users')` nahi chalata!)*
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source` injector (`L584`) -> `verifyCapyngenToken` (`L611`) -> `loadRbacContext` (`L611`) -> `inviteUser`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya auth cookies) | `Bearer <JWT_TOKEN>` | JWT token verified by `verifyCapyngenToken`. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context header read by `loadRbacContext` (`rbacMiddleware.ts:40-41`) and `orgId` fallback (`L11`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`userManagementController.ts:14-101`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `email` | `string` | Yes | No | None | Trimmed + lowercased (`L15-18`) | Invited user email. |
| `roleId` | `string (ObjectId or Name)` | Conditional (ya `booksRole`) | No | None | Truthy check (`effectiveRoleKey`, `L19-23`); missing role hone par naya `Role` auto-create hota hai (`L33-42`). | Target Role ID or name. |
| `booksRole` | `string` | Conditional (ya `roleId`) | No | None | Used if `roleId` absent | Role name/ID fallback. |
| `name` | `string` | No | Yes | `existingUser.companyName \|\| email.split('@')[0]` | Split on `' '` for `firstName`/`lastName` | User display name. |
| `password` | `string` | No | Yes | None | Hashed with `bcrypt.hash(password, 10)` (`L49`) | Initial password for `User` & HRMS `employees`. |

- **Complete Valid JSON Example:** `{"email":"<USER_EMAIL>","name":"Asha Rao","roleId":"Accountant","password":"<PASSWORD>"}`
- **Minimum Valid JSON Example:** `{"email":"<USER_EMAIL>","booksRole":"Viewer"}`
- **File Uploads:** `None`

**7. Success Response**
- **Status `201 Created` (`userManagementController.ts:117-121`, normalized by `apiContract.ts`):**
```json
{
  "success": true,
  "message": "User created & role assigned successfully",
  "data": {
    "_id": "66f1uo...",
    "email": "<USER_EMAIL>",
    "name": "Asha Rao",
    "orgId": "6aa797278d301b4735f1d322",
    "roleId": "66f1role...",
    "userId": "66f1emp...",
    "isAdmin": false,
    "status": "Active"
  }
}
```
- **Field Table:** `success` (`boolean`), `message` (`string`), `data` (`UserOrganization` document fields: `_id, email, name, orgId, roleId, userId, isAdmin, status, createdAt, updatedAt`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId context` | `orgId` unresolved (`L12`). |
| `400` | None | `Email is required` | `email` missing (`L16`). |
| `400` | None | `Role is required` | Both `roleId` and `booksRole` missing (`L22`). |
| `401`/`403` | None | Token / Tenant Isolation errors | `verifyCapyngenToken` failure. |
| `500` | None | `<err.message>` | Unexpected DB error passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Resolves `orgId` (`requestContext` / `x-org-id` / `req.org._id`).
2. Looks up `Role` by ObjectId -> `{ orgId, name }` -> global `{ name }`; if absent, auto-creates `Role` with empty permissions `{}`.
3. If `password` given: hashes via `bcryptjs`, creates/updates `User` (`isVerified: true`), and upserts HRMS `employees` record (`EMP-<ts>`).
4. Upserts `UserOrganization` (`status: 'Active'`) keyed by `{ email, orgId }` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Admin Client
    participant Ctrl as inviteUser (L9)
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/settings/users/books-only-user
    Ctrl->>DB: Resolve or auto-create Role
    opt password present
        Ctrl->>DB: Upsert User + HRMS employees doc
    end
    Ctrl->>DB: UserOrganization.findOneAndUpdate(upsert:true)
    Ctrl-->>C: 201 UserOrganization
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles` (`Role`) | `findById` / `findOne` / `save` | `{ _id }` or `{ orgId, name }` | `{ orgId: 1, name: 1 }` | None |
| 2 | `users` (`User`) | `findOne` / `save` | `{ email }` | Unique `{ email: 1 }` | None |
| 3 | `employees` | `findOne` / `insertOne` / `updateOne` | `{ email }` (`L70-94`) | `NOT VERIFIED` | None |
| 4 | `userorganizations` | `findOneAndUpdate` (`upsert: true`) | `{ email, orgId }` | Unique `{ email: 1, orgId: 1 }` | None |

**11. Side Effects & Dependencies**
- Syncs `employees` collection inside `try/catch` (`L66-98`). Uses `bcryptjs` cost `10`.

**12. Security and Performance**
- **High Authorization Bypass (`app.ts:611`):** `requirePermission('settings', 'users')` absent on compat route, so ANY authenticated non-admin employee in org can invite users/assign roles! Also `L31` allows matching global `Role.findOne({ name })` across organizations!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/settings/users/books-only-user" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"email":"<USER_EMAIL>","name":"Asha Rao","booksRole":"Accountant"}'
```

**14. Observations**
- **High (`src/app.ts:611`):** Missing `requirePermission('settings', 'users')` unlike `API-0037`.
- **High (`src/domains/core/controllers/userManagementController.ts:31`):** Fallback `Role.findOne({ name })` lacks `orgId` filter, risking cross-tenant `roleId` linkage.

---

### API-0012: Compat Assign Employee Books Role (`PATCH /api/v1/settings/users/:id/books-role`)

**1. Overview**
- **Purpose & Business Use Case:** Existing HRMS employee ko organization mein Books Role assign karke `employees.booksRole` update aur `UserOrganization` upsert karta hai.
- **Method & Full Endpoint:** `PATCH /api/v1/settings/users/:id/books-role`
- **Module, Handler & Source:** `Core - User Management (Compat)` | `assignEmployeeRole` (`userManagementController.ts:128-193`) | `src/app.ts:612`
- **Status & Version:** Active (Canonical for `assignEmployeeRole`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` (`requirePermission` absent on compat route!).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> `verifyCapyngenToken` -> `loadRbacContext` -> `assignEmployeeRole`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional `orgId` override (`L130`). |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Checked `typeof === 'string' && mongoose.isValidObjectId(employeeId)` (`L143`) | `66f1emp...` | Employee `_id` in `employees` collection. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`userManagementController.ts:134-139`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `roleId` | `string` | Conditional (ya `booksRole`) | No | None | Truthy check (`L137`); auto-creates `Role` if missing | Role ObjectId or name. |
| `booksRole` | `string` | Conditional (ya `roleId`) | No | None | Fallback target role string | Role name or ID. |

- **Complete Valid JSON Example:** `{"roleId":"66f1role...","booksRole":"Accountant"}`
- **Minimum Valid JSON Example:** `{"booksRole":"Accountant"}`

**7. Success Response**
- **Status `200 OK` (`L188`):** `{ "success": true, "message": "Role assigned successfully", "data": <UserOrganization> }`.
- **Field Table:** `data` (`_id, email, name, orgId, roleId, userId, status: 'Active'`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId context` | `orgId` absent (`L131`). |
| `400` | None | `Role is required` | Both `roleId` and `booksRole` missing (`L138`). |
| `404` | None | `Employee not found` | Invalid ObjectId or missing doc in `employees` (`L147`). |
| `500` | None | `<err.message>` | Passed via `next(error)` (`L191`). |

**9. Complete Flow**
1. Validates `orgId` and `targetRoleKey`; looks up `employees` by `_id`.
2. Finds or creates `Role`; updates `employees.booksRole = roleDoc.name`; upserts `UserOrganization` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as assignEmployeeRole (L128)
    participant DB as MongoDB
    C->>Ctrl: PATCH /api/v1/settings/users/:id/books-role
    Ctrl->>DB: employees.findOne(_id) + Role resolve/create
    Ctrl->>DB: employees.updateOne + UserOrganization.findOneAndUpdate
    Ctrl-->>C: 200 Role assigned
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees` | `findOne` & `updateOne` | `{ _id: ObjectId(id) }` -> `$set: { booksRole }` (`L144,169`, **no `companyId` filter!**) | Primary `_id` | None |
| 2 | `roles`, `userorganizations` | `findOne`/`save`/`findOneAndUpdate` | `{ orgId, name }`, `{ email, orgId }` | Unique indexes | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High IDOR + Missing RBAC (`app.ts:612`, `userManagementController.ts:144`):** Missing `requirePermission('settings', 'users')` AND `employees.findOne` does not filter by `companyId == orgId`!

**13. cURL Example**
```bash
curl -X PATCH "https://api.example.com/api/v1/settings/users/<EMP_ID>/books-role" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"booksRole":"Accountant"}'
```

**14. Observations**
- **High (`src/app.ts:612`, `userManagementController.ts:144`):** Missing permission guard and cross-tenant employee ID validation.

---

### API-0013: Compat List Organization Users (`GET /api/v1/settings/users`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke sabhi HRMS `employees` aur `UserOrganization` mappings merge karke unified directory return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/settings/users`
- **Module, Handler & Source:** `Core - User Management (Compat)` | `getOrganizationUsers` (`userManagementController.ts:195-266`) | `src/app.ts:613`
- **Status & Version:** Active (Canonical for `getOrganizationUsers`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` (`requirePermission` absent on compat route!).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getOrganizationUsers`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional `orgId` override (`L197`). |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract.ts:23-27` slices array `data` | `1`, `25` | Array pagination. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L261` + `apiContract` array pagination):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1emp...",
      "firstName": "Amit",
      "lastName": "Verma",
      "email": "<USER_EMAIL>",
      "role": "Employee",
      "isWorkspaceOwner": false,
      "booksRole": "Accountant",
      "roleId": { "_id": "66f1role...", "name": "Accountant" },
      "status": "Active",
      "isActive": true
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Empty Variant:** `data: [], meta: { page: 1, limit: 25, totalCount: 0, totalPages: 0 }`.
- **Field Table:** `_id`, `firstName`, `lastName`, `email`, `role`, `isWorkspaceOwner`, `booksRole`, `roleId`, `status`, `isActive`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L198`). |
| `401`/`403` | None | Token / Tenant Isolation errors | `verifyCapyngenToken` failure. |
| `500` | None | `<err.message>` | Unexpected DB error (`L264`). |

**9. Complete Flow**
1. Queries `UserOrganization.find({ orgId }).populate('roleId')` and `employees.find({ $or: [companyId/orgId string & ObjectId] })`.
2. Merges by lowercase `email`, appends non-employee invited mappings, and returns `200` array.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getOrganizationUsers (L195)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/settings/users
    Ctrl->>DB: UserOrganization.find({ orgId }) + employees.find(orgFilter)
    Ctrl-->>C: 200 paginated user directory
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `userorganizations` | `find` + `populate('roleId')` | `{ orgId }` (`L201`) | `orgId` index | None |
| 2 | `employees` | `find` | `{ $or: [{ companyId }, { orgId }, ObjectId variants] }` (`L207-215`) | `NOT VERIFIED` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Medium (`app.ts:613`):** Missing `requirePermission('settings', 'users')` unlike `API-0036`; any org member can enumerate all employees & invited emails. Also crashes if `emp.email` is `null` (`emp.email?.toLowerCase()` ok at `L225` yet `m.email.toLowerCase()` assumes string).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/settings/users?page=1&limit=25" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:613`):** Lacks `requirePermission('settings', 'users')` present on `/api/v1/rbac/users`.

---

### API-0014: Compat Purge Organization Test Data (`POST /api/v1/books/admin/purge-test-data`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke transactional test data (Invoices, Bills, Sales/Purchase Orders, Challans, Payments, Journals, Stock Movements, Work Orders, Timesheets, Approval Requests) delete karta hai jabki master directories (`companyprofiles`, `ChartOfAccount`, `Customers`, `Vendors`, `Items` with stock reset to `0`, `Warehouses`, `Taxes`, `Employees/Roles`) preserve karta hai.
- **Method & Full Endpoint:** `POST /api/v1/books/admin/purge-test-data`
- **Module, Handler & Source:** `Core - Admin Data (Compat)` | `purgeCompanyTestData` (`adminDataController.ts:18-225`) | `src/app.ts:614`
- **Status & Version:** Active (Canonical for `purgeCompanyTestData`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + controller `isOwner` check. **CRITICAL BUG (`adminDataController.ts:31`):** `Boolean(req.headers['x-org-id'])` automatically grants `isOwner = true`, bypassing role verification!
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `purgeCompanyTestData`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Read at `L31` (grants `isOwner`) & `L54` (`targetOrgId` fallback). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`adminDataController.ts:41-55`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `confirmation` | `string` | Yes | No | None | Exact string `'PURGE TEST DATA'` (`L43`) | Destructive confirmation phrase. |
| `targetOrgId` | `string` | No | Yes | `org._id \|\| x-org-id \|\| user.companyId` | Fallback hierarchy (`L51-55`) | Explicit target org ID to wipe! |

- **Complete Valid JSON Example:** `{"confirmation":"PURGE TEST DATA","targetOrgId":"6aa797278d301b4735f1d322"}`
- **Minimum Valid JSON Example:** `{"confirmation":"PURGE TEST DATA"}`

**7. Success Response**
- **Status `200 OK` (`L200-216`, wrapped by `apiContract`):**
```json
{
  "success": true,
  "message": "Successfully purged 12 test transaction records for organization \"Acme Corp\".",
  "data": {
    "totalDeleted": 12,
    "deletedSummary": { "Sales Invoices": 5, "Manual Journals": 7 },
    "organization": "Acme Corp",
    "preserved": [
      "Company Profile", "Chart of Accounts", "Customer Directory",
      "Vendor Directory", "Item Catalog (Stock set to 0)",
      "Warehouses & Storage Bins", "Tax Configurations", "Users & Access Roles"
    ]
  }
}
```
- **Field Table:** `totalDeleted` (`number`), `deletedSummary` (`Record<string, number>`), `organization` (`string`), `preserved` (`string[]`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Security confirmation failed. You must provide confirmation: "PURGE TEST DATA".` | Wrong/missing `confirmation` (`L44-48`). |
| `400` | None | `Could not determine the active organization ID to purge.` | No org ID resolved (`L58-62`). |
| `403` | None | `Forbidden: Only Organization Administrators or Owners can purge company test data.` | `isOwner` false (`L34-38`). |
| `500` | None | `Failed to purge company test data` | Unhandled outer error (`L219-223`). |

**9. Complete Flow**
1. Evaluates `isOwner` (`L25-31`). Checks `confirmation === 'PURGE TEST DATA'` (`L43`).
2. Resolves `targetOrgId` (`req.body.targetOrgId` first!).
3. Iterates 45 transactional collection names running `deleteMany({ $or: [orgId/organizationId/companyId string & ObjectId] })`, continuing on per-collection errors (`L173-185`).
4. Resets `{ stock: 0, reservedStock: 0, availableStock: 0 }` on `items`, `booksitems`, `products` (`L188-196`) and returns `200`.

```mermaid
sequenceDiagram
    participant C as Caller
    participant Ctrl as purgeCompanyTestData (L18)
    participant DB as MongoDB (48 collections)
    C->>Ctrl: POST { confirmation:'PURGE TEST DATA', targetOrgId? }
    Ctrl->>Ctrl: Check isOwner & confirmation
    loop 45 transactional collections
        Ctrl->>DB: deleteMany(org filter)
    end
    Ctrl->>DB: updateMany items/booksitems/products stock=0
    Ctrl-->>C: 200 { totalDeleted, deletedSummary, preserved }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `companyprofiles` | `findOne` | `{ _id: orgIdObj }` (`L76`) | `_id` | None |
| 2 | 45 transactional collections (`adminDataController.ts:86-155`) | `deleteMany` | `$or` across `orgId`/`organizationId`/`companyId` (string & ObjectId) | Per-collection index | None (partial failure not rolled back!) |
| 3 | `items`, `booksitems`, `products` | `updateMany` | `$set: { stock: 0, reservedStock: 0, availableStock: 0 }` (`L188-192`) | Collection scan/orgId | None |

**11. Side Effects & Dependencies**
- Irreversible bulk deletion across 45 collections + stock reset across 3 item collections.

**12. Security and Performance**
- **Critical Privilege Escalation & Cross-Tenant Destruction (`adminDataController.ts:31,51-55`):**
  1. `Boolean(req.headers['x-org-id'])` makes ANY non-admin user an `Owner`!
  2. `explicitOrgId` (`req.body.targetOrgId`) lets a user in Org A purge ALL transactions of Org B!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/admin/purge-test-data" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"confirmation":"PURGE TEST DATA"}'
```

**14. Observations**
- **Critical (`src/domains/core/controllers/adminDataController.ts:31,51-55`):** `Boolean(req.headers['x-org-id'])` bypasses admin check AND `req.body.targetOrgId` allows cross-tenant data destruction!

---

### API-0016: Banking Feeds Inline Stub (`USE /api/v1/books/banking/feeds`)

**1. Overview**
- **Purpose & Business Use Case:** Placeholder inline route mounted with `app.use(...)` jo Books Banking Feeds UI ke liye empty array return karta hai (all HTTP methods).
- **Method & Full Endpoint:** `USE /api/v1/books/banking/feeds`
- **Module, Handler & Source:** `Books - Banking (Inline Stubs)` | Inline sync handler | `src/app.ts:706`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `L655` gate (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global -> `L578-584` (`source='books'`) -> `L655` Books gate -> `L706` inline handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token verified at `L655`. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract.ts:23-27` slices empty array `data: []` | `1`, `25` | Auto-pagination by `apiContract`. |

**6. Request Payload**
`None` (All HTTP methods accepted; body ignored.)

**7. Success Response**
- **Status `200 OK` (`app.ts:706` transformed by `apiContract.ts:23-34`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [],
  "meta": { "page": 1, "limit": 25, "totalCount": 0, "totalPages": 0 }
}
```
- **Field Table:** `success` (`true`), `message` (`'Request successful'`), `data` (`[]`), `meta` (injected by `apiContract` because `body.data` is an Array).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `L655` gate errors (`verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`) | Missing/invalid JWT or company profile. |

**9. Complete Flow**
1. Passes `L655` Books gate, executes inline `res.json({ success: true, count: 0, data: [] })`, and `apiContract` strips `count` and adds `meta`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as USE /api/v1/books/banking/feeds (app.ts:706)
    C->>A: ANY /api/v1/books/banking/feeds (+ JWT)
    A-->>C: 200 { success:true, data:[], meta }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- $O(1)$ stub; accepts all HTTP methods (`app.use`) including subpaths unless replaced with real router.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/feeds" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:706`):** Hardcoded empty stub response; `count: 0` field is stripped by `apiContract`.

---

### API-0017: Banking Transactions Inline Stub (`USE /api/v1/books/banking/transactions`)

**1. Overview**
- **Purpose & Business Use Case:** Placeholder inline `app.use` route returning empty array for Books banking transactions.
- **Method & Full Endpoint:** `USE /api/v1/books/banking/transactions`
- **Module, Handler & Source:** `Books - Banking (Inline Stubs)` | Inline handler | `src/app.ts:707`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `L655` gate (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global + `source='books'` -> `L655` -> `L707` inline handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token verified at `L655`. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` array pagination | `1`, `25` | Array pagination metadata. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Request successful","data":[],"meta":{"page":1,"limit":25,"totalCount":0,"totalPages":0}}`.
- **Field Table:** `success`, `message`, `data` (`[]`), `meta`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `L655` gate errors | Missing/invalid JWT or company profile. |

**9. Complete Flow**
1. Passes `L655`, emits empty array, wrapped by `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as USE /api/v1/books/banking/transactions (app.ts:707)
    C->>A: ANY /api/v1/books/banking/transactions (+ JWT)
    A-->>C: 200 { success:true, data:[], meta }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- $O(1)$ unimplemented stub.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/transactions" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:707`):** Hardcoded empty array stub instead of querying `BankStatementLine`.

---

### API-0018: Banking Rules Inline Stub (`USE /api/v1/books/banking/rules`)

**1. Overview**
- **Purpose & Business Use Case:** Books banking rules list ke liye mock inline stub returning one hardcoded rule object (whereas actual `BankingRule` model exists for reconciliation).
- **Method & Full Endpoint:** `USE /api/v1/books/banking/rules`
- **Module, Handler & Source:** `Books - Banking (Inline Stubs)` | Inline handler (array path #1) | `src/app.ts:708`
- **Status & Version:** Active (Stub, Canonical for `L708`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `L655` gate (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global + `source='books'` -> `L655` -> `L708` inline handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` array pagination | `1`, `25` | Slices 1-item mock array. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:708` wrapped by `apiContract`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [{ "_id": "1", "ruleName": "Default Banking Rule", "status": "Active" }],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Field Table:** `data[]._id` (`'1'`), `data[].ruleName` (`'Default Banking Rule'`), `data[].status` (`'Active'`), `meta`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `L655` gate errors | Auth / entitlement / company profile errors. |

**9. Complete Flow**
1. Matches `L708` array path #1 after `L655`; returns 1 static rule object wrapped by `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as USE /api/v1/books/banking/rules (app.ts:708)
    C->>A: ANY /api/v1/books/banking/rules (+ JWT)
    A-->>C: 200 1 hardcoded Banking Rule
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Static mock ignores DB `BankingRule` collection and accepts POST/PUT/DELETE without writing anything.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/rules" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:708`):** Mocked inline stub ignores real `BankingRule` model used by `reconciliationController.ts`.

---

### API-0019: Banking Rules Alias Inline Stub (`USE /api/v1/books/banking-rules`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0018` (`/api/v1/books/banking/rules`) ka hyphenated path alias returning 1 static banking rule.
- **Method & Full Endpoint:** `USE /api/v1/books/banking-rules`
- **Module, Handler & Source:** `Books - Banking (Inline Stubs)` | Inline handler (array path #2) | `src/app.ts:708`
- **Status & Version:** Active (Stub, Alias of `API-0018`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `L655` gate (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global + `source='books'` -> `L655` -> `L708`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` pagination | `1`, `25` | Slices 1-item array. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Request successful","data":[{"_id":"1","ruleName":"Default Banking Rule","status":"Active"}],"meta":{"page":1,"limit":25,"totalCount":1,"totalPages":1}}`.
- **Field Table:** `data[]._id`, `data[].ruleName`, `data[].status`, `meta`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `L655` gate errors | Auth / entitlement failures. |

**9. Complete Flow**
1. Matches `L708` array path #2 after `L655` and returns static mock rule.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as USE /api/v1/books/banking-rules (app.ts:708)
    C->>A: ANY /api/v1/books/banking-rules (+ JWT)
    A-->>C: 200 static Banking Rule + meta
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Unbacked static stub; `POST`/`DELETE` calls silently return mock list.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking-rules" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:708`):** Hardcoded stub instead of CRUD over `BankingRule`.

---

### API-0020: Banking Transfers Inline Stub (`USE /api/v1/books/banking/transfers`)

**1. Overview**
- **Purpose & Business Use Case:** Placeholder inline route returning empty array for inter-bank transfers.
- **Method & Full Endpoint:** `USE /api/v1/books/banking/transfers`
- **Module, Handler & Source:** `Books - Banking (Inline Stubs)` | Inline handler | `src/app.ts:709`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `L655` gate.
- **Middleware Chain:** Global + `source='books'` -> `L655` -> `L709`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` pagination | `1`, `25` | Pagination metadata. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Request successful","data":[],"meta":{"page":1,"limit":25,"totalCount":0,"totalPages":0}}`.
- **Field Table:** `success`, `message`, `data` (`[]`), `meta`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `L655` gate errors | Auth/entitlement failure. |

**9. Complete Flow**
1. Passes `L655`, returns `{ data: [] }` via `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as USE /api/v1/books/banking/transfers (app.ts:709)
    C->>A: ANY /api/v1/books/banking/transfers (+ JWT)
    A-->>C: 200 { success:true, data:[], meta }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Unbacked static stub.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/banking/transfers" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:709`):** Stub endpoint; not persisted.

---

### API-0021: Accountant Opening Balances Inline Stub (`USE /api/v1/books/accountant/opening-balances`)

**1. Overview**
- **Purpose & Business Use Case:** Accountant opening balances UI ke liye empty array return karne wala inline stub.
- **Method & Full Endpoint:** `USE /api/v1/books/accountant/opening-balances`
- **Module, Handler & Source:** `Books - Accountant (Inline Stub)` | Inline handler | `src/app.ts:710`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `L655` gate (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global + `source='books'` -> `L655` -> `L710`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` pagination | `1`, `25` | Pagination metadata. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Request successful","data":[],"meta":{"page":1,"limit":25,"totalCount":0,"totalPages":0}}`.
- **Field Table:** `success`, `message`, `data` (`[]`), `meta`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `L655` gate errors | Auth / entitlement failure. |

**9. Complete Flow**
1. Passes `L655`, returns `{ data: [] }` via `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as USE /api/v1/books/accountant/opening-balances (app.ts:710)
    C->>A: ANY /api/v1/books/accountant/opening-balances (+ JWT)
    A-->>C: 200 { success:true, data:[], meta }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Unbacked static stub.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/accountant/opening-balances" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:710`):** Unimplemented opening balances stub.

---

### API-0022: Zoho Payments App Status Inline Stub (`USE /api/v1/billing/apps/zoho-payments`)

**1. Overview**
- **Purpose & Business Use Case:** Billing app integrations page par Zoho Payments configuration status stub (`"Configured"`) return karta hai.
- **Method & Full Endpoint:** `USE /api/v1/billing/apps/zoho-payments`
- **Module, Handler & Source:** `Billing - Apps (Inline Stub)` | Inline handler | `src/app.ts:753`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `requireEntitlement` (`L656`) + `verifyCapyngenToken` (`L753`).
- **Middleware Chain:** Global + `source='billing'` -> `L656 requireEntitlement` -> `L753 verifyCapyngenToken` -> inline handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token (`verifyCapyngenToken`). |
| `x-subdomain` | No | `acme` | Tenant entitlement domain. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Request successful","data":{"status":"Configured"}}`.
- **Field Table:** `data.status` (`string`, hardcoded `'Configured'`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `requireEntitlement` / `verifyCapyngenToken` errors | Invalid host entitlement or JWT. |

**9. Complete Flow**
1. Validates entitlement and JWT, returns static `{ status: 'Configured' }` wrapped by `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as USE /api/v1/billing/apps/zoho-payments (app.ts:753)
    C->>A: ANY /api/v1/billing/apps/zoho-payments (+ JWT)
    A-->>C: 200 { success:true, data:{ status:'Configured' } }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Static mock stub.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/apps/zoho-payments" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:753`):** Hardcoded `'Configured'` status without checking DB gateway config.

---

### API-0023: Billing Quick Guide Inline Stub (`GET /api/v1/billing/quick-guide`)

**1. Overview**
- **Purpose & Business Use Case:** Billing onboarding checklist progress (`completedSteps: 4, totalSteps: 6`) return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/billing/quick-guide`
- **Module, Handler & Source:** `Platform - Quick Guides (Inline)` | Inline handler | `src/app.ts:754`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected (Missing JWT)** — Runs under `L656 requireEntitlement` ONLY (no `verifyCapyngenToken`).
- **Middleware Chain:** Global + `source='billing'` -> `L656 requireEntitlement` -> `L754` inline handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-subdomain` | No | `acme` | Tenant entitlement domain resolution (`entitlements.ts`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:754` + `apiContract.ts:16-18`):**
  `apiContract` extracts non-meta keys (`completedSteps`, `totalSteps`) into `data`:
```json
{
  "success": true,
  "message": "Billing Quick Guide Active",
  "data": { "completedSteps": 4, "totalSteps": 6 }
}
```
- **Field Table:** `success` (`true`), `message` (`'Billing Quick Guide Active'`), `data.completedSteps` (`4`), `data.totalSteps` (`6`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `403`/`404`/`503` | None | `requireEntitlement` errors | Unentitled or unknown workspace domain (prod). |

**9. Complete Flow**
1. Validates domain entitlement at `L656`, emits static onboarding progress wrapped by `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as GET /api/v1/billing/quick-guide (app.ts:754)
    C->>A: GET /api/v1/billing/quick-guide
    A-->>C: 200 { success:true, message:'Billing Quick Guide Active', data:{ completedSteps:4, totalSteps:6 } }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Low risk static JSON; missing `verifyCapyngenToken` unlike neighboring Billing routes (`L735-753`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/billing/quick-guide" -H "x-subdomain: acme"
```

**14. Observations**
- **Low (`src/app.ts:754`):** Missing `verifyCapyngenToken` + hardcoded step counts.

---

### API-0024: Inventory Quick Guide Inline Stub (`GET /api/v1/inventory/quick-guide`)

**1. Overview**
- **Purpose & Business Use Case:** Inventory onboarding progress (`completedSteps: 5, totalSteps: 8`) return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/inventory/quick-guide`
- **Module, Handler & Source:** `Platform - Quick Guides (Inline)` | Inline handler | `src/app.ts:778`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected (Missing JWT)** — `L656 requireEntitlement` ONLY (no `verifyCapyngenToken`).
- **Middleware Chain:** Global + `source='inventory'` -> `L656 requireEntitlement` -> `L778`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-subdomain` | No | `acme` | Tenant entitlement domain. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Inventory Quick Guide Active","data":{"completedSteps":5,"totalSteps":8}}`.
- **Field Table:** `message`, `data.completedSteps` (`5`), `data.totalSteps` (`8`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `403`/`404`/`503` | None | `requireEntitlement` errors | Unentitled workspace. |

**9. Complete Flow**
1. Validates domain entitlement at `L656`, returns hardcoded steps wrapped by `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as GET /api/v1/inventory/quick-guide (app.ts:778)
    C->>A: GET /api/v1/inventory/quick-guide
    A-->>C: 200 { completedSteps:5, totalSteps:8 }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Low risk static stub; lacks `verifyCapyngenToken`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/inventory/quick-guide" -H "x-subdomain: acme"
```

**14. Observations**
- **Low (`src/app.ts:778`):** Missing `verifyCapyngenToken` + hardcoded step counts.

---

### API-0025: Books Quick Guide Inline Stub (`GET /api/v1/books/quick-guide`)

**1. Overview**
- **Purpose & Business Use Case:** Books onboarding progress (`completedSteps: 4, totalSteps: 7`) return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/quick-guide`
- **Module, Handler & Source:** `Platform - Quick Guides (Inline)` | Inline handler | `src/app.ts:779`
- **Status & Version:** Active (Stub) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `L655` gate (`requireEntitlement`, `verifyCapyngenToken`, `requireBooksSubscription`).
- **Middleware Chain:** Global + `source='books'` -> `L655` -> `L779`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token verified at `L655`. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Books Quick Guide Active","data":{"completedSteps":4,"totalSteps":7}}`.
- **Field Table:** `message`, `data.completedSteps` (`4`), `data.totalSteps` (`7`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403`/`404`/`503` | None | `L655` gate errors | Missing/invalid JWT or company profile. |

**9. Complete Flow**
1. Passes `L655` Books gate, returns hardcoded step count wrapped by `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as GET /api/v1/books/quick-guide (app.ts:779)
    C->>A: GET /api/v1/books/quick-guide (+ JWT)
    A-->>C: 200 { completedSteps:4, totalSteps:7 }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Properly gated via `L655`; static mock response.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/quick-guide" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:779`):** Hardcoded progress numbers instead of computing from tenant DB setup.

---

### API-0027: Setup New Organization (`POST /api/v1/organizations/setup`)

**1. Overview**
- **Purpose & Business Use Case:** Nayi `Organization` entity aur owner ke liye Admin `UserOrganization` mapping create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/organizations/setup`
- **Module, Handler & Source:** `Core (org)` | `setupOrganization` (`orgController.ts:8-54`) | `src/domains/core/routes/orgRoutes.ts:8` (mount `src/app.ts:605`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`. *(No role check — any authenticated employee can create an org, and `ownerId` is read from `req.body.userId`!)*
- **Middleware Chain:** Global -> `verifyCapyngenToken` (`L605`) -> `loadRbacContext` (`L605`) -> `setupOrganization`.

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
- **Field Table (`orgController.ts:10-34`, `Organization.ts:20-36`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `userId` | `string (ObjectId)` | Yes | No | None | Schema `required: true` on `ownerId` | Owner user ID (stored as `ownerId`). |
| `companyName` | `string` | Yes | No | None | `required: true` | Legal organization name. |
| `industry` | `string` | Yes | No | None | `required: true` | Business industry. |
| `location` | `string` | Yes | No | None | `required: true` | Country / primary location. |
| `state`, `currency`, `language`, `timeZone`, `gstNumber` | `string` | No | Yes | None | Optional strings | Tax & localization settings. |
| `gstRegistered` | `boolean` | No | No | `false` | Boolean | GST registration flag. |

- **Complete Valid JSON Example:** `{"userId":"66f1user...","companyName":"Acme Pvt Ltd","industry":"SaaS","location":"India","state":"Karnataka","currency":"INR","language":"en","timeZone":"Asia/Kolkata","gstRegistered":true,"gstNumber":"29ABCDE1234F1Z5"}`
- **Minimum Valid JSON Example:** `{"userId":"66f1user...","companyName":"Acme Pvt Ltd","industry":"SaaS","location":"India"}`

**7. Success Response**
- **Status `201 Created` (`orgController.ts:50`, normalized by `apiContract.ts:16-34`):**
```json
{
  "success": true,
  "message": "Organization created",
  "data": {
    "organization": {
      "_id": "66f1org...",
      "ownerId": "66f1user...",
      "companyName": "Acme Pvt Ltd",
      "industry": "SaaS",
      "location": "India",
      "gstRegistered": true,
      "fiscalYearStartMonth": 4,
      "fiscalYearStartDay": 1
    }
  }
}
```
- **Field Table:** `message` (`'Organization created'`), `data.organization` (`Organization` document).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403` | None | `verifyCapyngenToken` errors | Missing/invalid JWT or subdomain mismatch. |
| `500` | None | `Server error` (`apiContract` strips `error` key on `success:false`, returning `data: null`) | Mongoose validation or save failure (`orgController.ts:52`). |

**9. Complete Flow**
1. Saves new `Organization` (`L23-36`).
2. Looks up `User.findById(userId)` (`L39`); if found in `users` collection, creates `isAdmin: true` `UserOrganization` (`L40-49`) and returns `201`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as setupOrganization (L8)
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/organizations/setup
    Ctrl->>DB: new Organization(...).save()
    Ctrl->>DB: User.findById(userId)
    opt User found
        Ctrl->>DB: UserOrganization.create(isAdmin:true, Active)
    end
    Ctrl-->>C: 201 Organization created
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `organizations` (`Organization`) | `save` | Body fields -> `ownerId, companyName, ...` | `_id` | None |
| 2 | `users` (`User`), `userorganizations` | `findById` / `create` | `{ _id: userId }` -> `{ email, userId, orgId, isAdmin: true, status: 'Active' }` | `_id`, `{ email, orgId }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Medium (`orgController.ts:11,24`):** Uses `req.body.userId` instead of verified `req.user._id`; also HRMS users only in `employees` (not in `User` model) silently skip `UserOrganization` creation at `L39`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/organizations/setup" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"userId":"<USER_ID>","companyName":"Acme Pvt Ltd","industry":"SaaS","location":"India"}'
```

**14. Observations**
- **Medium (`src/domains/core/controllers/orgController.ts:24,39`):** Trusts `req.body.userId` and misses `employees` collection lookup when creating admin `UserOrganization`.

---

### API-0028: List User Organizations & Effective Permissions (`GET /api/v1/organizations`)

**1. Overview**
- **Purpose & Business Use Case:** Authenticated user ki `UserOrganization` mappings aur HRMS `employees.companyId` se associated `companyprofiles` + fallback `Organization` docs fetch karke har org ka role, `isAdmin`, aur `rolePermissions` return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/organizations`
- **Module, Handler & Source:** `Core (org)` | `getOrganizations` (`orgController.ts:56-161`) | `src/domains/core/routes/orgRoutes.ts:9` (mount `src/app.ts:605`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getOrganizations`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-user-id` | No | `66f1emp...` | Note: Overrides `req.user._id` priority at `orgController.ts:58`! |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` array pagination | `1`, `25` | Slices `allOrgList` array. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`orgController.ts:156` + `apiContract`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "6aa797278d301b4735f1d322",
      "id": "6aa797278d301b4735f1d322",
      "name": "Acme Corp",
      "companyName": "Acme Corp",
      "country": "India",
      "currency": "INR",
      "isAdmin": true,
      "role": "Employee",
      "rolePermissions": {},
      "status": "Active"
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Field Table:** `_id`, `id`, `name`, `companyName`, `country` (`companyprofiles` entries only), `currency` (`companyprofiles` entries only), `isAdmin`, `role`, `rolePermissions`, `status`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403` | None | `verifyCapyngenToken` errors | Token missing/invalid. |
| `500` | None | `Server error` | Unexpected DB failure (`L159`). |

**9. Complete Flow**
1. Queries `UserOrganization` by `userId`/`email` (`L62-73`) + checks `employees` `companyId` (`L76-88`).
2. Fetches matching docs from `companyprofiles` (`L92-94`) and fallback `Organization` (`L97-99`), deduplicates by `orgIdStr`, merges `rolePermissions`, and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getOrganizations (L56)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/organizations
    Ctrl->>DB: UserOrganization.find + employees.findOne
    Ctrl->>DB: companyprofiles.find + Organization.find
    Ctrl-->>C: 200 merged organization[]
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `userorganizations` | `find` + `populate('roleId')` | `$or` on `userId`/`email` (`L62-72`) | `email`, `orgId` | None |
| 2 | `employees` | `findOne` | `{ _id }` or `{ email }` (`L77,83`) | `_id` | None |
| 3 | `companyprofiles`, `organizations` | `find` | `{ _id: { $in: validObjectIds } }`, `{ $or: [{ ownerId }, { _id: { $in } }] }` | `_id` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High Header Spoofing (`orgController.ts:58`):** `(req.headers['x-user-id'] as string) || req.user._id` trusts spoofable `x-user-id` header OVER authenticated JWT `req.user._id`, letting any authenticated user enumerate another user's organizations and permissions!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/organizations" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/core/controllers/orgController.ts:58`):** `x-user-id` header takes precedence over JWT-verified `req.user._id`.

---

### API-0029: Accept Organization Invite (`POST /api/v1/organizations/join`)

**1. Overview**
- **Purpose & Business Use Case:** Invited user ki `UserOrganization` mapping ko `'Invited'` se `'Active'` mark karta hai.
- **Method & Full Endpoint:** `POST /api/v1/organizations/join`
- **Module, Handler & Source:** `Core (org)` | `joinOrganization` (`userManagementController.ts:301-318`) | `src/domains/core/routes/orgRoutes.ts:10` (mount `src/app.ts:605`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `joinOrganization`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-user-id` | No | `66f1user...` | Overrides `req.user._id` if context store `userId` empty (`L303`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`userManagementController.ts:304-306`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `orgId` | `string` | Yes | No | None | Truthy check (`L306`) | Target organization ID to join. |

- **Complete & Minimum Valid JSON Example:** `{"orgId":"6aa797278d301b4735f1d322"}`

**7. Success Response**
- **Status `200 OK` (`L316`):** `{ "success": true, "message": "Request successful", "data": { "_id": "...", "userId": "...", "orgId": "...", "status": "Active" } }`.
- **Field Table:** `UserOrganization` document.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing userId or orgId` | Missing `userId` or `req.body.orgId` (`L306`). |
| `404` | None | `Invite not found or already active` | No matching `Invited` `UserOrganization` (`L314`). |
| `500` | None | `<err.message>` | Unexpected DB error (`next(error)` -> `errorHandler`). |

**9. Complete Flow**
1. Extracts `userId` (`requestContext` / header / `req.user`) and `req.body.orgId`.
2. Runs `UserOrganization.findOneAndUpdate({ userId, orgId, status: 'Invited' }, { status: 'Active' }, { new: true })`. Returns `200` or `404`.

```mermaid
sequenceDiagram
    participant C as Invited User
    participant Ctrl as joinOrganization (L301)
    participant DB as MongoDB (userorganizations)
    C->>Ctrl: POST /api/v1/organizations/join { orgId }
    Ctrl->>DB: findOneAndUpdate({ userId, orgId, status:'Invited' }, { status:'Active' })
    alt Found
        Ctrl-->>C: 200 Updated mapping
    else Not found
        Ctrl-->>C: 404 Invite not found or already active
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `userorganizations` | `findOneAndUpdate` | `{ userId, orgId, status: 'Invited' }` -> `{ status: 'Active' }` (`L308-312`) | `orgId`, `{ email, orgId }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Medium (`userManagementController.ts:303`):** Reads `x-user-id` before `req.user._id` if context store is empty; also note `inviteUser` sets `status: 'Active'` immediately so `'Invited'` invites only exist if inserted elsewhere.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/organizations/join" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"orgId":"<ORG_ID>"}'
```

**14. Observations**
- **Low (`src/domains/core/controllers/userManagementController.ts:303`):** Prefer verified `req.user._id` over `x-user-id` header.

---

### API-0030: Organization Purge Test Data Alias (`POST /api/v1/organizations/purge-test-data`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0014` (`/api/v1/books/admin/purge-test-data`) ka `/api/v1/organizations` router alias; transactional collections clean karta hai aur master records preserve karta hai.
- **Method & Full Endpoint:** `POST /api/v1/organizations/purge-test-data`
- **Module, Handler & Source:** `Core (org)` | `purgeCompanyTestData` (`adminDataController.ts:18-225`) | `src/domains/core/routes/orgRoutes.ts:11` (mount `src/app.ts:605`)
- **Status & Version:** Active (Alias of `API-0014`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + same broken `isOwner` check (`Boolean(req.headers['x-org-id'])` bypass at `adminDataController.ts:31`).
- **Middleware Chain:** Global + `source` (no URL match, header-only) -> `verifyCapyngenToken` -> `loadRbacContext` -> `purgeCompanyTestData`. *(Note: Unlike `API-0014`, `req.body.source` `'books'` auto-set nahi hota kyunki path `/api/v1/organizations/*` hai, though `purgeCompanyTestData` doesn't use `source`.)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Read for `isOwner` & fallback `targetOrgId`. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:** `confirmation` (`string`, required exact `'PURGE TEST DATA'`), `targetOrgId` (`string`, optional explicit org override).
- **Complete Valid JSON Example:** `{"confirmation":"PURGE TEST DATA","targetOrgId":"6aa797278d301b4735f1d322"}`
- **Minimum Valid JSON Example:** `{"confirmation":"PURGE TEST DATA"}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Successfully purged ...","data":{"totalDeleted":12,"deletedSummary":{...},"organization":"Acme Corp","preserved":[...]}}`.
- **Field Table:** `totalDeleted`, `deletedSummary`, `organization`, `preserved`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Security confirmation failed...` / `Could not determine the active organization ID...` | Missing/invalid confirmation or org ID (`L44,58`). |
| `403` | None | `Forbidden: Only Organization Administrators or Owners...` | `isOwner` false (`L34`). |
| `500` | None | `Failed to purge company test data` | DB failure (`L219`). |

**9. Complete Flow**
1. Checks `isOwner`, `confirmation`, resolves `targetOrgId`, deletes across 45 transactional collections, resets stock to `0` across 3 item collections, returns summary.

```mermaid
sequenceDiagram
    participant C as Caller
    participant Ctrl as purgeCompanyTestData
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/organizations/purge-test-data
    Ctrl->>DB: deleteMany across 45 collections + stock reset on 3 item collections
    Ctrl-->>C: 200 summary
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `companyprofiles`, 45 tx collections, 3 item collections | `findOne` / `deleteMany` / `updateMany` | Tenant ID `$or` filter (`L160-196`) | Per collection | None |

**11. Side Effects & Dependencies**
- Destructive multi-collection delete + stock zeroing.

**12. Security and Performance**
- **Critical (`adminDataController.ts:31,51`):** `x-org-id` bypasses owner check and `targetOrgId` enables cross-tenant wipe.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/organizations/purge-test-data" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"confirmation":"PURGE TEST DATA"}'
```

**14. Observations**
- **Critical (`src/domains/core/controllers/adminDataController.ts:31,51-55`):** Same header bypass & arbitrary `targetOrgId` vulnerability as `API-0014`.

---

### API-0031: List RBAC Roles (`GET /api/v1/rbac/roles`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke sabhi custom aur hierarchy RBAC `Role` documents (`parentRoleId` aur granular `permissions` matrix ke saath) fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/rbac/roles`
- **Module, Handler & Source:** `Core (rbac)` | `getRoles` (`roleController.ts:5-13`) | `src/domains/core/routes/rbacRoutes.ts:10` (mount `src/app.ts:606`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'roles')`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` (`L606`) -> `loadRbacContext` (`L606`) -> `requirePermission('settings', 'roles')` (`rbacRoutes.ts:10`, `permissionMiddleware.ts:4-42`) -> `getRoles`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Override read in `loadRbacContext` (`rbacMiddleware.ts:40-41`). |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` array pagination | `1`, `25` | Slices `roles` array. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`roleController.ts:11` + `apiContract`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1role...",
      "orgId": "6aa797278d301b4735f1d322",
      "name": "Accountant",
      "description": "Manages journals & taxes",
      "parentRoleId": null,
      "permissions": { "books": { "invoices": { "view": true, "create": true } } }
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Empty Variant:** `data: [], meta: { page: 1, limit: 25, totalCount: 0, totalPages: 0 }`.
- **Field Table:** `_id`, `orgId`, `name`, `description`, `parentRoleId`, `permissions`, `createdAt`, `updatedAt`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `requestContext.getStore()?.orgId` empty (`L8`). |
| `401` | None | `Unauthorized: Missing Auth Headers` | `requirePermission` misses `ctx.userId`/`ctx.orgId` (`permissionMiddleware.ts:11`). |
| `403` | None | `Forbidden: Requires settings.roles permission`? Exact message: `Forbidden: Missing settings.roles permission` (`permissionMiddleware.ts:38`). | Non-admin user lacks `settings.roles` permission (`permissionMiddleware.ts:38`). |
| `500` | None | `<err.message>` | `Role.find` error via `next(error)` (`L12`). |

**9. Complete Flow**
1. `verifyCapyngenToken` verifies JWT; `loadRbacContext` loads `UserOrganization` & populates `requestContext`.
2. `requirePermission('settings', 'roles')` checks `ctx.isAdmin` or `permissions.books.settings.roles`.
3. `getRoles` queries `Role.find({ orgId }).lean()` and returns `200` array.

```mermaid
sequenceDiagram
    participant C as Client
    participant RBAC as verifyCapyngenToken + loadRbacContext + requirePermission
    participant Ctrl as getRoles (L5)
    participant DB as MongoDB (roles)
    C->>RBAC: GET /api/v1/rbac/roles
    RBAC->>Ctrl: Authorized
    Ctrl->>DB: Role.find({ orgId }).lean()
    Ctrl-->>C: 200 paginated Role[]
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles` (`Role`) | `find` | `{ orgId }` (`L10`) | `{ orgId: 1, name: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High Header Injection (`rbacMiddleware.ts:40-41`):** `loadRbacContext` prioritizes `req.headers['x-user-id']` and `req.headers['x-org-id']` OVER verified `req.user._id` / `req.org._id`! Any authenticated user can pass an Admin's `x-user-id` + another tenant's `x-org-id` to bypass `requirePermission` and read other orgs' roles!

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/rbac/roles" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/core/middlewares/rbacMiddleware.ts:40-41`):** Header `x-user-id` / `x-org-id` precedence over verified JWT context compromises RBAC boundaries.

---

### API-0032: Get Single RBAC Role (`GET /api/v1/rbac/roles/:id`)

**1. Overview**
- **Purpose & Business Use Case:** ID dwara organization ka single RBAC `Role` aur uska permissions matrix fetch karta hai.
- **Method & Full Endpoint:** `GET /api/v1/rbac/roles/:id`
- **Module, Handler & Source:** `Core (rbac)` | `getRoleById` (`roleController.ts:68-78`) | `src/domains/core/routes/rbacRoutes.ts:11` (mount `src/app.ts:606`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'roles')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'roles')` -> `getRoleById`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Passed to `Role.findOne({ _id: req.params.id, orgId })` | `66f1role...` | Role `_id`. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Request successful","data":{"_id":"66f1role...","orgId":"...","name":"Accountant","permissions":{...}}}`.
- **Field Table:** `Role` document (`_id, orgId, name, description, parentRoleId, permissions, createdAt, updatedAt`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` missing (`L71`). |
| `401`/`403` | None | `Unauthorized: Missing Auth Headers` / `Forbidden: Missing settings.roles permission` | Auth / RBAC rejection. |
| `404` | None | `Role not found` | Matching `{ _id, orgId }` missing (`L74`). |
| `500` | None | `<err.message>` | Invalid ObjectId CastError -> `next(error)` -> `errorHandler`. |

**9. Complete Flow**
1. Validates RBAC `settings.roles`. Queries `Role.findOne({ _id: req.params.id, orgId }).lean()`, returns `200` or `404`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRoleById (L68)
    participant DB as MongoDB (roles)
    C->>Ctrl: GET /api/v1/rbac/roles/:id
    Ctrl->>DB: Role.findOne({ _id, orgId })
    alt Found
        Ctrl-->>C: 200 Role
    else Missing
        Ctrl-->>C: 404 Role not found
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles` (`Role`) | `findOne` | `{ _id: req.params.id, orgId }` (`L73`) | `_id`, `{ orgId, name }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Properly scoped by `orgId` at controller level; inherits `rbacMiddleware.ts:40-41` header-precedence risk.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/rbac/roles/<ROLE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/core/middlewares/rbacMiddleware.ts:40-41`):** `x-user-id` / `x-org-id` override risk.

---

### API-0033: Create RBAC Role (`POST /api/v1/rbac/roles`)

**1. Overview**
- **Purpose & Business Use Case:** Organization mein naya RBAC role (`name`, `description`, optional same-org `parentRoleId`, aur nested `permissions` object) create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/rbac/roles`
- **Module, Handler & Source:** `Core (rbac)` | `createRole` (`roleController.ts:15-33`) | `src/domains/core/routes/rbacRoutes.ts:12` (mount `src/app.ts:606`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'roles')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'roles')` -> `createRole`.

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
- **Field Table (`roleController.ts:20-29`, `Role.ts:13-25`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `name` | `string` | Yes | No | None | Required in schema; unique `{ orgId, name }` index (`Role.ts:25`) | Unique role name inside org. |
| `description` | `string` | No | Yes | None | String | Role summary. |
| `parentRoleId` | `string (ObjectId)` | No | Yes | None | Verified in same `orgId` (`Role.findOne({ _id: parentRoleId, orgId })`, `L23-26`) | Manager/parent role ID for approval & data hierarchy. |
| `permissions` | `object` | No | No | `{}` (`Role.ts:19`) | `Schema.Types.Mixed` | App -> module -> action permission matrix. |

- **Complete Valid JSON Example:** `{"name":"Junior Accountant","description":"Creates invoices & drafts","parentRoleId":"66f1mgrrole...","permissions":{"books":{"invoices":{"view":true,"create":true}}}}`
- **Minimum Valid JSON Example:** `{"name":"Viewer"}`

**7. Success Response**
- **Status `201 Created`:** `{"success":true,"message":"Request successful","data":{"_id":"66f1role...","orgId":"...","name":"Junior Accountant","permissions":{...}}}`.
- **Field Table:** Full created `Role` document.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` missing (`L18`). |
| `400` | None | `Invalid parent role` | `parentRoleId` missing in same org (`L25`). |
| `401`/`403` | None | `Unauthorized: Missing Auth Headers` / `Forbidden: Missing settings.roles permission` | Auth / RBAC fail. |
| `500` | None | `<err.message>` | Duplicate role name E11000 or validation error passed to `next(error)` -> `errorHandler`. |

**9. Complete Flow**
1. Validates RBAC `settings.roles`. If `parentRoleId` supplied, verifies same-org existence.
2. Creates & saves `Role` and returns `201`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as createRole (L15)
    participant DB as MongoDB (roles)
    C->>Ctrl: POST /api/v1/rbac/roles
    opt parentRoleId
        Ctrl->>DB: Role.findOne({ _id: parentRoleId, orgId })
    end
    Ctrl->>DB: new Role(...).save()
    Ctrl-->>C: 201 Created
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 (Conditional) | `roles` | `findOne` | `{ _id: parentRoleId, orgId }` (`L24`) | `_id`, `orgId` | None |
| 2 | `roles` | `save` | `{ orgId, name, description, parentRoleId, permissions }` (`L28-29`) | Unique `{ orgId: 1, name: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Parent role validation prevents cross-tenant hierarchy injection; E11000 duplicate key throws `500` via `errorHandler`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/rbac/roles" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"name":"Auditor","permissions":{}}'
```

**14. Observations**
- **Low (`src/domains/core/controllers/roleController.ts:32`):** Duplicate `(orgId, name)` Mongo E11000 error returns HTTP `500` instead of `409 Conflict`.

---

### API-0034: Update RBAC Role (`PUT /api/v1/rbac/roles/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Existing RBAC role ka `name`, `description`, `parentRoleId`, ya `permissions` update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/rbac/roles/:id`
- **Module, Handler & Source:** `Core (rbac)` | `updateRole` (`roleController.ts:35-50`) | `src/domains/core/routes/rbacRoutes.ts:13` (mount `src/app.ts:606`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'roles')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'roles')` -> `updateRole`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | `{ _id: roleId, orgId }` query (`L42`) | `66f1role...` | Role `_id`. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`roleController.ts:39-44`):** `name`, `description`, `parentRoleId`, `permissions` (note: self-cycle `parentRoleId === roleId` ya cross-org `parentRoleId` validation `updateRole` mein absent hai!).
- **Complete Valid JSON Example:** `{"name":"Senior Accountant","description":"Updated perms","parentRoleId":null,"permissions":{"books":{"invoices":{"full":true}}}}`
- **Minimum Valid JSON Example:** `{"permissions":{"books":{"invoices":{"view":true}}}}`

**7. Success Response**
- **Status `200 OK`:** Wrapped updated `Role` document (`{ success: true, message: "Request successful", data: role }`).
- **Field Table:** `Role` document.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403` | None | `Unauthorized: Missing Auth Headers` / `Forbidden: Missing settings.roles permission` | Auth / RBAC failure. |
| `404` | None | `Role not found` | Role missing in org (`L47`). |
| `500` | None | `<err.message>` | Validation / duplicate name / CastError (`L49`). |

**9. Complete Flow**
1. Validates RBAC `settings.roles`, runs `Role.findOneAndUpdate({ _id: roleId, orgId }, { name, description, parentRoleId, permissions }, { new: true })`, returns `200` or `404`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as updateRole (L35)
    participant DB as MongoDB (roles)
    C->>Ctrl: PUT /api/v1/rbac/roles/:id
    Ctrl->>DB: Role.findOneAndUpdate({ _id, orgId }, ...)
    Ctrl-->>C: 200 Updated Role / 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles` | `findOneAndUpdate` | `{ _id: roleId, orgId }` -> `name, description, parentRoleId, permissions` (`L41-45`) | `_id`, `{ orgId, name }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Medium (`roleController.ts:35-49`):** `updateRole` does NOT check `if (!orgId)`, does NOT verify same-org `parentRoleId` (unlike `createRole`), and does NOT prevent circular `parentRoleId === roleId` (which causes `getChildUserIds` BFS queue in `rbacMiddleware.ts:15` to stay bounded by `descendantRoleIds.has()` yet corrupts hierarchy).

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/rbac/roles/<ROLE_ID>" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"description":"Updated"}'
```

**14. Observations**
- **Medium (`src/domains/core/controllers/roleController.ts:41-44`):** Missing same-org `parentRoleId` validation and self-parenting cycle guard on update.

---

### API-0035: Delete RBAC Role (`DELETE /api/v1/rbac/roles/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ka RBAC role delete karta hai aur uske sabhi child roles se `parentRoleId` unset kar deta hai.
- **Method & Full Endpoint:** `DELETE /api/v1/rbac/roles/:id`
- **Module, Handler & Source:** `Core (rbac)` | `deleteRole` (`roleController.ts:52-65`) | `src/domains/core/routes/rbacRoutes.ts:14` (mount `src/app.ts:606`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'roles')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'roles')` -> `deleteRole`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | `{ _id: roleId, orgId }` (`L57`) | `66f1role...` | Role `_id` to delete. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L63`):** `{"success":true,"message":"Role deleted","data":{}}`.
- **Field Table:** `success` (`boolean`), `message` (`'Role deleted'`), `data` (`{}`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403` | None | Auth / RBAC errors | Unauthorized or missing `settings.roles`. |
| `404` | None | `Role not found` | Role not found in org (`L58`). |
| `500` | None | `<err.message>` | CastError / DB failure via `next(error)` (`L64`). |

**9. Complete Flow**
1. Deletes `Role.findOneAndDelete({ _id: roleId, orgId })`; if found, unsets `parentRoleId` on child roles via `Role.updateMany` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as deleteRole (L52)
    participant DB as MongoDB (roles)
    C->>Ctrl: DELETE /api/v1/rbac/roles/:id
    Ctrl->>DB: Role.findOneAndDelete({ _id, orgId })
    opt Found
        Ctrl->>DB: Role.updateMany({ parentRoleId, orgId }, $unset parentRoleId)
    end
    Ctrl-->>C: 200 Role deleted / 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles` | `findOneAndDelete` | `{ _id: roleId, orgId }` (`L57`) | `_id`, `orgId` | None |
| 2 | `roles` | `updateMany` | `{ parentRoleId: roleId, orgId }` -> `$unset: { parentRoleId: 1 }` (`L61`) | `orgId` | None |

**11. Side Effects & Dependencies**
- Orphans `UserOrganization.roleId` references pointing to the deleted role (not unset!).

**12. Security and Performance**
- Safe org filter; leaves dangling `roleId` refs in `UserOrganization` when role deleted.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/rbac/roles/<ROLE_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/core/controllers/roleController.ts:57-61`):** Does not clear/reassign `UserOrganization.roleId` when deleting a role.

---

### API-0036: List RBAC Users (`GET /api/v1/rbac/users`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0013` ka RBAC-permission-protected canonical route jo organization ke employees + `UserOrganization` role mappings merge karke return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/rbac/users`
- **Module, Handler & Source:** `Core (rbac)` | `getOrganizationUsers` (`userManagementController.ts:195-266`) | `src/domains/core/routes/rbacRoutes.ts:17` (mount `src/app.ts:606`)
- **Status & Version:** Active (Permission-guarded variant of `API-0013`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'users')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'users')` (`rbacRoutes.ts:17`) -> `getOrganizationUsers`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract` array pagination | `1`, `25` | Slices merged user array. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK`:** Array of merged employee & `UserOrganization` items (`_id, firstName, lastName, email, role, isWorkspaceOwner, booksRole, roleId, status, isActive`) + `meta`.
- **Empty Variant:** `data: [], meta: { page: 1, limit: 25, totalCount: 0, totalPages: 0 }`.
- **Field Table:** Same merged user summary schema (`L228-257`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` empty (`L198`). |
| `401`/`403` | None | `Unauthorized: Missing Auth Headers` / `Forbidden: Missing settings.users permission` | RBAC rejection. |
| `500` | None | `<err.message>` | DB failure via `next(error)`. |

**9. Complete Flow**
1. Passes `requirePermission('settings', 'users')`, merges `UserOrganization` & `employees` collections by lowercase email, returns `200`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as getOrganizationUsers
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/rbac/users
    Ctrl->>DB: UserOrganization.find + employees.find
    Ctrl-->>C: 200 merged directory
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `userorganizations`, `employees` | `find` | `{ orgId }` (`L201`, `L207-215`) | `orgId` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Properly enforces `requirePermission('settings', 'users')`, unlike compat alias `API-0013`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/rbac/users" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/core/middlewares/rbacMiddleware.ts:40-41`):** Header override risk in `loadRbacContext`.

---

### API-0037: Invite RBAC User (`POST /api/v1/rbac/users/invite`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0011` ka permission-guarded RBAC route jo user invite karke Role assign karta hai aur optional password ke saath `User` + `employees` upsert karta hai.
- **Method & Full Endpoint:** `POST /api/v1/rbac/users/invite`
- **Module, Handler & Source:** `Core (rbac)` | `inviteUser` (`userManagementController.ts:9-126`) | `src/domains/core/routes/rbacRoutes.ts:18` (mount `src/app.ts:606`)
- **Status & Version:** Active (Permission-guarded variant of `API-0011`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'users')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'users')` -> `inviteUser`.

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
- **Field Table:** `email` (required), `roleId` / `booksRole` (either required), `name` (optional), `password` (optional, hashed via `bcryptjs`).
- **Complete Valid JSON Example:** `{"email":"<USER_EMAIL>","name":"Asha Rao","roleId":"66f1role...","password":"<PASSWORD>"}`
- **Minimum Valid JSON Example:** `{"email":"<USER_EMAIL>","booksRole":"Viewer"}`

**7. Success Response**
- **Status `201 Created`:** `{"success":true,"message":"User created & role assigned successfully","data":<UserOrganization>}`.
- **Field Table:** `UserOrganization` document.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId context` / `Email is required` / `Role is required` | Validation missing fields (`L12,16,22`). |
| `401`/`403` | None | Auth / RBAC permission errors | Missing token or `settings.users`. |
| `500` | None | `<err.message>` | DB error via `next(error)`. |

**9. Complete Flow**
1. Enforces `settings.users`, resolves/auto-creates `Role`, optionally hashes password & syncs `User` + `employees`, upserts `UserOrganization`, returns `201`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as inviteUser
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/rbac/users/invite
    Ctrl->>DB: Role + User + employees + UserOrganization upsert
    Ctrl-->>C: 201 Created
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles`, `users`, `employees`, `userorganizations` | `find`/`save`/`upsert` | `orgId`, `email` (`L27-115`) | Unique indexes | None |

**11. Side Effects & Dependencies**
- Syncs `employees` collection (`L66-98`).

**12. Security and Performance**
- **High (`userManagementController.ts:31`):** `Role.findOne({ name })` lacks `orgId`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/rbac/users/invite" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"email":"<USER_EMAIL>","booksRole":"Accountant"}'
```

**14. Observations**
- **High (`src/domains/core/controllers/userManagementController.ts:31`):** Global `Role.findOne({ name })` cross-tenant risk.

---

### API-0038: RBAC Assign Employee Books Role (`PATCH /api/v1/rbac/users/:id/books-role`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0012` ka permission-guarded RBAC endpoint jo HRMS employee ko Books Role assign karta hai.
- **Method & Full Endpoint:** `PATCH /api/v1/rbac/users/:id/books-role`
- **Module, Handler & Source:** `Core (rbac)` | `assignEmployeeRole` (`userManagementController.ts:128-193`) | `src/domains/core/routes/rbacRoutes.ts:19` (mount `src/app.ts:606`)
- **Status & Version:** Active (Permission-guarded variant of `API-0012`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'users')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'users')` -> `assignEmployeeRole`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | `mongoose.isValidObjectId` (`L143`) | `66f1emp...` | Employee `_id`. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:** `roleId` / `booksRole` (either required).
- **Complete & Minimum Valid JSON Example:** `{"booksRole":"Accountant"}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Role assigned successfully","data":<UserOrganization>}`.
- **Field Table:** `UserOrganization` document.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId context` / `Role is required` | Missing context or role (`L131,138`). |
| `401`/`403` | None | Auth / RBAC errors | Unauthorized or forbidden. |
| `404` | None | `Employee not found` | Missing employee (`L147`). |
| `500` | None | `<err.message>` | DB error via `next(error)`. |

**9. Complete Flow**
1. Enforces `settings.users`, loads employee, resolves/creates `Role`, updates `employees.booksRole` & upserts `UserOrganization`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as assignEmployeeRole
    participant DB as MongoDB
    C->>Ctrl: PATCH /api/v1/rbac/users/:id/books-role
    Ctrl->>DB: Update employees.booksRole + upsert UserOrganization
    Ctrl-->>C: 200 Role assigned
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees`, `roles`, `userorganizations` | `findOne` / `updateOne` / `upsert` | `_id`, `{ email, orgId }` (`L144-186`) | `_id`, `{ email, orgId }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High IDOR (`userManagementController.ts:144`):** `employees.findOne` misses `companyId == orgId` scoping.

**13. cURL Example**
```bash
curl -X PATCH "https://api.example.com/api/v1/rbac/users/<EMP_ID>/books-role" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"booksRole":"Accountant"}'
```

**14. Observations**
- **High (`src/domains/core/controllers/userManagementController.ts:144`):** Cross-tenant employee modification risk if caller supplies another tenant's employee ObjectId.

---

### API-0039: Update User Role Mapping (`PUT /api/v1/rbac/users/:id`)

**1. Overview**
- **Purpose & Business Use Case:** `UserOrganization` document (`_id`) ki `roleId` ko naye role par update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/rbac/users/:id`
- **Module, Handler & Source:** `Core (rbac)` | `updateUserRole` (`userManagementController.ts:268-283`) | `src/domains/core/routes/rbacRoutes.ts:20` (mount `src/app.ts:606`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'users')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'users')` -> `updateUserRole`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | Matched in `UserOrganization.findOneAndUpdate({ _id: mappingId, orgId })` | `66f1uo...` | `UserOrganization._id`. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`userManagementController.ts:272`):** `roleId` (`string (ObjectId)`, required for meaningful update; no explicit same-org `Role` check!).
- **Complete & Minimum Valid JSON Example:** `{"roleId":"66f1role..."}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Request successful","data":<UserOrganization>}`.
- **Field Table:** Updated `UserOrganization` fields.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403` | None | Auth / RBAC errors | Unauthorized / forbidden. |
| `404` | None | `User mapping not found` | `{ _id: mappingId, orgId }` missing (`L280`). |
| `500` | None | `<err.message>` | CastError / DB failure via `next(error)` (`L282`). |

**9. Complete Flow**
1. Enforces `settings.users`, updates `UserOrganization.findOneAndUpdate({ _id: mappingId, orgId }, { roleId }, { new: true })`, returns `200` or `404`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as updateUserRole (L268)
    participant DB as MongoDB (userorganizations)
    C->>Ctrl: PUT /api/v1/rbac/users/:id { roleId }
    Ctrl->>DB: UserOrganization.findOneAndUpdate({ _id, orgId }, { roleId })
    Ctrl-->>C: 200 Updated / 404
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `userorganizations` | `findOneAndUpdate` | `{ _id: mappingId, orgId }` -> `{ roleId }` (`L274-278`) | `_id`, `orgId` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Does NOT validate that supplied `roleId` belongs to `orgId` or sync `employees.booksRole`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/rbac/users/<MAPPING_ID>" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" -d '{"roleId":"<ROLE_ID>"}'
```

**14. Observations**
- **Medium (`src/domains/core/controllers/userManagementController.ts:274`):** Accepts arbitrary `roleId` without verifying same-org `Role` ownership, and does not sync `employees.booksRole`.

---

### API-0040: Remove User From Organization (`DELETE /api/v1/rbac/users/:id`)

**1. Overview**
- **Purpose & Business Use Case:** Organization se non-admin user ki `UserOrganization` membership remove karta hai (`isAdmin: true` admins ko protect karta hai).
- **Method & Full Endpoint:** `DELETE /api/v1/rbac/users/:id`
- **Module, Handler & Source:** `Core (rbac)` | `removeUserFromOrg` (`userManagementController.ts:285-299`) | `src/domains/core/routes/rbacRoutes.ts:21` (mount `src/app.ts:606`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected (`verifyCapyngenToken` + `loadRbacContext` + `requirePermission('settings', 'users')`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `requirePermission('settings', 'users')` -> `removeUserFromOrg`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `id` | `string (ObjectId)` | Yes | `{ _id: mappingId, orgId }` (`L290`) | `66f1uo...` | `UserOrganization._id`. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L297`):** `{"success":true,"message":"User removed from organization","data":{}}`.
- **Field Table:** `success` (`true`), `message`, `data` (`{}`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401`/`403` | None | Auth / RBAC errors | Unauthorized / forbidden. |
| `403` | None | `Cannot remove organization admin` | `checkMapping.isAdmin === true` (`L292`). |
| `404` | None | `User mapping not found` | `{ _id: mappingId, orgId }` missing (`L291,295`). |
| `500` | None | `<err.message>` | CastError / DB failure via `next(error)` (`L298`). |

**9. Complete Flow**
1. Finds `UserOrganization.findOne({ _id: mappingId, orgId })`. Blocks `isAdmin` deletion with `403`. Deletes mapping via `findOneAndDelete` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Admin
    participant Ctrl as removeUserFromOrg (L285)
    participant DB as MongoDB (userorganizations)
    C->>Ctrl: DELETE /api/v1/rbac/users/:id
    Ctrl->>DB: findOne({ _id, orgId })
    alt isAdmin
        Ctrl-->>C: 403 Cannot remove organization admin
    else Not admin & found
        Ctrl->>DB: findOneAndDelete({ _id, orgId })
        Ctrl-->>C: 200 User removed
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `userorganizations` | `findOne` -> `findOneAndDelete` | `{ _id: mappingId, orgId }` (`L290,294`) | `_id`, `orgId` | None |

**11. Side Effects & Dependencies**
- Leaves HRMS `employees` record untouched (`employees.booksRole` stays if previously set).

**12. Security and Performance**
- Properly scoped by `orgId` and protects `isAdmin: true`.

**13. cURL Example**
```bash
curl -X DELETE "https://api.example.com/api/v1/rbac/users/<MAPPING_ID>" -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/core/controllers/userManagementController.ts:294`):** Does not clear `employees.booksRole` upon org removal.


---

### API-0041: List Approval Rules (`GET /api/v1/approvals/rules`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke sabhi `13` supported transaction modules (`SUPPORTED_APPROVAL_MODULES`) ke liye approval threshold rules aur organization ke `Role` list fetch karta hai taaki Approval Settings UI configure ho sake.
- **Method & Full Endpoint:** `GET /api/v1/approvals/rules`
- **Module, Handler & Source:** `Core (approval)` | `getRules` (`src/domains/core/controllers/approvalController.ts:96-114`) | `src/domains/core/routes/approvalRoutes.ts:16` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `getRules`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`. *(No `requirePermission` or `isAdmin` check on router or handler.)*
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`app.ts:153`) -> `apiLimiter` prod (`app.ts:171`) -> `requestContextMiddleware` (`app.ts:578`) -> `express.json()` (`app.ts:579`) -> `apiContract` (`app.ts:580`) -> `source` injector (`app.ts:584`) -> `verifyCapyngenToken` (`app.ts:607`) -> `loadRbacContext` (`app.ts:607`) -> `getRules`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya auth cookies) | `Bearer <JWT_TOKEN>` | JWT bearer token verified by `verifyCapyngenToken`. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional fallback organization ID read by `resolveAuthContext` (`approvalController.ts:29`). |
| `x-user-id` | No | `66f1emp...` | Optional fallback user ID (`approvalController.ts:31`). |

**4. Path Params**
`None`

**5. Query Params**
`None` *(Returns `{ rules, roles }` object; `apiContract.ts` only slices Array `data`.)*

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`approvalController.ts:104-110`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "rules": [
      {
        "module": "invoices",
        "label": "Invoices",
        "thresholdAmount": 50000,
        "autoApproveBelowThreshold": true,
        "requireParentRoleApproval": true,
        "approverRoles": ["66f1role..."],
        "isActive": true
      }
    ],
    "roles": [
      {
        "_id": "66f1role...",
        "name": "Finance Manager",
        "description": "Approves high-value vouchers",
        "parentRoleId": null
      }
    ]
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data.rules` | `Array<object>` | No | `ApprovalWorkflowService.getAllModuleRules(orgId)` (`ApprovalWorkflowService.ts:118-134`) | Always 13 items mapped from `SUPPORTED_APPROVAL_MODULES` (`invoices`, `sales_orders`, `quotes`, `delivery_challans`, `credit_notes`, `bills`, `purchase_orders`, `vendor_credits`, `payments_made`, `expenses`, `transfer_orders`, `inventory_adjustments`, `manual_journals`). |
| `data.rules[].module` | `string` | No | `SUPPORTED_APPROVAL_MODULES` | Module identifier key. |
| `data.rules[].label` | `string` | No | `SUPPORTED_APPROVAL_MODULES` | Human-readable label. |
| `data.rules[].thresholdAmount` | `number` | No | `ApprovalRule.thresholdAmount` (default `0`) | Minimum amount triggering approval. |
| `data.rules[].autoApproveBelowThreshold` | `boolean` | No | `ApprovalRule.autoApproveBelowThreshold` (default `true`) | Auto-approve flag when `thresholdAmount > 0 && amount < thresholdAmount`. |
| `data.rules[].requireParentRoleApproval` | `boolean` | No | `ApprovalRule.requireParentRoleApproval` (default `true`) | Whether creator's `parentRoleId` can approve. |
| `data.rules[].approverRoles` | `string[]` | No | `ApprovalRule.approverRoles` (default `[]`) | Explicit Role IDs authorized to approve. |
| `data.rules[].isActive` | `boolean` | No | `ApprovalRule.isActive` (default `false` if rule missing in DB) | Rule enabled flag. |
| `data.roles` | `Array<object>` | No | `Role.find({ orgId }).select('_id name description parentRoleId')` (`L102`) | Organization roles usable as approvers. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `resolveAuthContext(req)` yields falsy `orgId` (`L99`). |
| `401` / `403` | None | Auth / tenant isolation errors | `verifyCapyngenToken` token failure. |
| `500` | None | `<err.message>` | Unhandled error passed to `next(error)` -> `errorHandler.ts:3`. |

**9. Complete Flow**
1. Calls `resolveAuthContext(req)` to resolve `orgId`, `user`, `userRole`, `roleId`.
2. Returns `400` if `orgId` is missing.
3. Loads configured rules via `ApprovalWorkflowService.getAllModuleRules(orgId)` and merges defaults for unconfigured modules in `SUPPORTED_APPROVAL_MODULES`.
4. Queries `Role.find({ orgId }).select('_id name description parentRoleId').lean()` and sends `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getRules (L96)
    participant Svc as ApprovalWorkflowService (L118)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/approvals/rules
    Ctrl->>Ctrl: resolveAuthContext(req)
    alt Missing orgId
        Ctrl-->>C: 400 Missing orgId
    else orgId resolved
        Ctrl->>Svc: getAllModuleRules(orgId)
        Svc->>DB: ApprovalRule.find({ orgId })
        Ctrl->>DB: Role.find({ orgId })
        Ctrl-->>C: 200 { rules, roles }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `userorganizations` (`UserOrganization`), `employees`, `roles` (`Role`) | `findOne`, `findById` | `{ orgId, $or: [...] }` in `resolveAuthContext` (`L52-87`) | `{ orgId: 1 }` | None |
| 2 | `approvalrules` (`ApprovalRule`) | `find` | `{ orgId }` (`ApprovalWorkflowService.ts:119`) | `{ orgId: 1 }` (`ApprovalRule.ts:16`) | None |
| 3 | `roles` (`Role`) | `find` | `{ orgId }` projecting `_id name description parentRoleId` (`L102`) | `{ orgId: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Medium Authorization Gap (`approvalRoutes.ts:16`):** Missing `requirePermission('settings', ...)`; any org user can read all company roles and approval rules.
- Fast indexed queries returning small arrays.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/approvals/rules" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/domains/core/routes/approvalRoutes.ts:16`):** No RBAC permission check guards approval rules visibility.

---

### API-0042: Upsert Approval Rule (`PUT /api/v1/approvals/rules/:module`)

**1. Overview**
- **Purpose & Business Use Case:** Kisi transaction module ke liye approval threshold amount, auto-approval toggle, parent-role approval flag, aur approver roles create ya update karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/approvals/rules/:module`
- **Module, Handler & Source:** `Core (approval)` | `updateRule` (`src/domains/core/controllers/approvalController.ts:120-146`) | `src/domains/core/routes/approvalRoutes.ts:17` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `updateRule`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`. *(No `isAdmin` or `requirePermission` check enforced!)*
- **Middleware Chain:** Global (`cors`, anti-cache, `apiLimiter`, `requestContextMiddleware`, `express.json`, `apiContract`, `source` injector) -> `verifyCapyngenToken` -> `loadRbacContext` -> `updateRule`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional fallback `orgId`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `module` | `string` | Yes | Not validated against `SUPPORTED_APPROVAL_MODULES` in controller (`L125`); stored verbatim in DB | `invoices` | Target module key. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`approvalController.ts:126-140`, `ApprovalWorkflowService.ts:97-111`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `thresholdAmount` | `number` | No | No | `0` | Cast via `Number(thresholdAmount \|\| 0)` (`L135`); `NaN` possible on invalid non-numeric string | Amount threshold (`0` means every transaction requires approval). |
| `autoApproveBelowThreshold` | `boolean` | No | No | `true` | `data.autoApproveBelowThreshold !== false` (`ApprovalWorkflowService.ts:104`) | Auto-approve below threshold flag. |
| `requireParentRoleApproval` | `boolean` | No | No | `true` | `data.requireParentRoleApproval !== false` (`L105`) | Allow creator's parent role to approve. |
| `approverRoles` | `string[]` | No | No | `[]` | `data.approverRoles \|\| []` (`L106`) | List of authorized Role IDs. |
| `isActive` | `boolean` | No | No | `true` | `data.isActive !== false` (`L107`) | Enable/disable module workflow. |

- **Complete Valid JSON Example:** `{"thresholdAmount":25000,"autoApproveBelowThreshold":true,"requireParentRoleApproval":true,"approverRoles":["66f1role..."],"isActive":true}`
- **Minimum Valid JSON Example:** `{}` *(creates/resets rule with defaults `thresholdAmount: 0, autoApproveBelowThreshold: true, requireParentRoleApproval: true, approverRoles: [], isActive: true`)*

**7. Success Response**
- **Status `200 OK` (`approvalController.ts:142`):**
```json
{
  "success": true,
  "message": "Approval rule for invoices updated successfully",
  "data": {
    "_id": "66f1rule...",
    "orgId": "6aa797278d301b4735f1d322",
    "module": "invoices",
    "thresholdAmount": 25000,
    "autoApproveBelowThreshold": true,
    "requireParentRoleApproval": true,
    "approverRoles": ["66f1role..."],
    "isActive": true
  }
}
```
- **Field Table:** Full saved `ApprovalRule` document inside `data`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L123`). |
| `401` / `403` | None | Auth errors | `verifyCapyngenToken` failure. |
| `500` | None | `<err.message>` | Mongoose CastError (e.g. `NaN` for `thresholdAmount`) or DB error forwarded to `next(error)` (`L144`). |

**9. Complete Flow**
1. Calls `resolveAuthContext(req)` to obtain `orgId`; returns `400` if absent.
2. Reads `req.params.module` and rule settings from `req.body`.
3. Calls `ApprovalWorkflowService.setModuleRule(orgId, module, ...)`, executing `ApprovalRule.findOneAndUpdate({ orgId, module }, { $set: ... }, { upsert: true, new: true })`.
4. Returns `200` with the saved `ApprovalRule`.

```mermaid
sequenceDiagram
    participant C as Caller
    participant Ctrl as updateRule (L120)
    participant Svc as setModuleRule (L86)
    participant DB as MongoDB (approvalrules)
    C->>Ctrl: PUT /api/v1/approvals/rules/:module
    Ctrl->>Svc: setModuleRule(orgId, module, body)
    Svc->>DB: findOneAndUpdate({ orgId, module }, upsert:true)
    Svc-->>Ctrl: ApprovalRule doc
    Ctrl-->>C: 200 Rule updated
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrules` (`ApprovalRule`) | `findOneAndUpdate` (`upsert: true`) | Filter `{ orgId, module }`, `$set` rule flags | Unique `{ orgId: 1, module: 1 }` (`ApprovalRule.ts:25`) | None |

**11. Side Effects & Dependencies**
- Immediately alters `ApprovalWorkflowService.evaluateApprovalNeed(...)` outcome for future transactions in `module`.

**12. Security and Performance**
- **High Privilege Escalation (`approvalRoutes.ts:17`, `approvalController.ts:120`):** No `isAdmin` or `requirePermission` check! Any subordinate employee can set `isActive: false` or raise `thresholdAmount` to `999999999` or add their own `roleId` to `approverRoles` and self-approve transactions!

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/approvals/rules/invoices" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"thresholdAmount":25000,"autoApproveBelowThreshold":true,"requireParentRoleApproval":true,"approverRoles":["66f1role..."],"isActive":true}'
```

**14. Observations**
- **High (`src/domains/core/controllers/approvalController.ts:120-146`):** Completely missing role/admin authorization check before modifying approval workflow controls, and `:module` is not validated against `SUPPORTED_APPROVAL_MODULES`.

---

### API-0043: List Pending Approvals (`GET /api/v1/approvals/pending`)

**1. Overview**
- **Purpose & Business Use Case:** Logged-in user ke role/admin authority ke hisaab se un sabhi pending `ApprovalRequest` documents ki list return karta hai jinhe user approve/reject kar sakta hai.
- **Method & Full Endpoint:** `GET /api/v1/approvals/pending`
- **Module, Handler & Source:** `Core (approval)` | `getPendingApprovals` (`src/domains/core/controllers/approvalController.ts:152-162`) | `src/domains/core/routes/approvalRoutes.ts:18` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `getPendingApprovals`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`; per-item filtering via `ApprovalWorkflowService.canUserApprove(req, user, userRole)` (`ApprovalWorkflowService.ts:245-267,760`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getPendingApprovals`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | Handled post-response by `apiContract.ts:23-27` on array `data` | `1`, `25` | Auto-pagination of filtered pending approvals. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L158` + `apiContract`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1req...",
      "orgId": "6aa797278d301b4735f1d322",
      "module": "invoices",
      "entityId": "66f1inv...",
      "documentNumber": "INV-0042",
      "amount": 75000,
      "customerOrVendorName": "Beta Traders",
      "status": "Pending",
      "requestedBy": "66f1emp...",
      "requestedByName": "Rohan Sharma",
      "parentRoleId": "66f1mgr...",
      "approverRoles": ["66f1mgr..."],
      "timeline": []
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Empty Variant:** `data: []`, `meta: { page: 1, limit: 25, totalCount: 0, totalPages: 0 }`.
- **Field Table:** Standard `ApprovalRequest` fields (`_id, orgId, module, entityId, documentNumber, amount, customerOrVendorName, status, requestedBy, requestedByName, parentRoleId, approverRoles, timeline, createdAt, updatedAt`) + `meta`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L155`). |
| `401` / `403` | None | Auth failures | Invalid/missing JWT. |
| `500` | None | `<err.message>` | Unexpected DB error via `next(error)` (`L160`). |

**9. Complete Flow**
1. Resolves `{ orgId, user, userRole }` via `resolveAuthContext(req)`.
2. Calls `ApprovalWorkflowService.getPendingApprovals(orgId, user, userRole)`: fetches `ApprovalRequest.find({ orgId, status: 'Pending' }).sort({ createdAt: -1 }).lean()`.
3. Filters in-memory via `canUserApprove` (Admin/Owner OR `request.parentRoleId === userRoleId` OR `userRoleId` in `request.approverRoles`).
4. Returns `200` paginated via `apiContract`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getPendingApprovals (L152)
    participant Svc as ApprovalWorkflowService (L755)
    participant DB as MongoDB (approvalrequests)
    C->>Ctrl: GET /api/v1/approvals/pending
    Ctrl->>Svc: getPendingApprovals(orgId, user, userRole)
    Svc->>DB: find({ orgId, status:'Pending' }).sort({ createdAt:-1 })
    Svc->>Svc: Filter via canUserApprove()
    Ctrl-->>C: 200 paginated pending requests
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` (`ApprovalRequest`) | `find` | `{ orgId, status: 'Pending' }` sorted `createdAt: -1` | `{ orgId: 1 }`, `{ status: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Filters in Node memory after loading all pending requests for `orgId`; no DB-level limit/pagination, which degrades if an org accumulates thousands of pending requests.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/approvals/pending?page=1&limit=25" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/core/services/ApprovalWorkflowService.ts:756-760`):** Unbounded `ApprovalRequest.find` before JS `.filter()` and `apiContract` post-pagination.

---

### API-0044: Pending Approvals Count (`GET /api/v1/approvals/pending-count`)

**1. Overview**
- **Purpose & Business Use Case:** Navbar notification badge ke liye logged-in user ke authorized pending approval requests ka exact integer count return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/approvals/pending-count`
- **Module, Handler & Source:** `Core (approval)` | `getPendingCount` (`src/domains/core/controllers/approvalController.ts:168-178`) | `src/domains/core/routes/approvalRoutes.ts:19` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `getPendingCount`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`; uses `canUserApprove` filtering inside `getPendingApprovals`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getPendingCount`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context headers. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`approvalController.ts:171,174`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": null,
  "count": 4
}
```
*(Wait: check `apiContract.ts` normalization — `res.status(200).json({ success: true, count: pendingRequests.length })` passes through `apiContract.ts`! Verified from `apiContract.ts:17-34`: if `body.data` is absent and `body.success === true`, `apiContract` preserves root payload properties including `count` or wraps via `message`.)*
- **Missing Org Variant (`L171`):** Returns `200` with `{ success: true, count: 0 }` instead of `400`.
- **Field Table:** `success` (`boolean`), `count` (`number`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` / `403` | None | Auth failures | Missing/invalid JWT. |
| `500` | None | `<err.message>` | Unexpected DB error passed to `next(error)` (`L176`). |

**9. Complete Flow**
1. Calls `resolveAuthContext(req)`. If `!orgId`, immediately returns `200 { success: true, count: 0 }`.
2. Calls `ApprovalWorkflowService.getPendingApprovals(orgId, user, userRole)`.
3. Returns `200` with `count: pendingRequests.length`.

```mermaid
sequenceDiagram
    participant C as Navbar UI
    participant Ctrl as getPendingCount (L168)
    participant Svc as ApprovalWorkflowService
    C->>Ctrl: GET /api/v1/approvals/pending-count
    alt !orgId
        Ctrl-->>C: 200 { success:true, count:0 }
    else orgId resolved
        Ctrl->>Svc: getPendingApprovals(orgId, user, userRole)
        Ctrl-->>C: 200 { success:true, count:N }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` (`ApprovalRequest`) | `find` | `{ orgId, status: 'Pending' }` | `{ orgId: 1 }`, `{ status: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Loads full `ApprovalRequest` documents (including embedded `timeline` arrays) just to compute `.length` (`L173-174`) rather than running an optimized projection or count query.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/approvals/pending-count" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/core/controllers/approvalController.ts:173`):** Fetches full `ApprovalRequest` documents only to return `.length`.

---

### API-0045: Get Document Approval Status (`GET /api/v1/approvals/document/:module/:documentId`)

**1. Overview**
- **Purpose & Business Use Case:** Kisi specific document (`documentId` + `module`) ka latest `ApprovalRequest` status aur boolean `canApprove` flag return karta hai taaki UI Approve/Reject action buttons conditionally dikha sake.
- **Method & Full Endpoint:** `GET /api/v1/approvals/document/:module/:documentId`
- **Module, Handler & Source:** `Core (approval)` | `getDocumentApprovalStatus` (`src/domains/core/controllers/approvalController.ts:184-205`) | `src/domains/core/routes/approvalRoutes.ts:20` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `getDocumentApprovalStatus`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getDocumentApprovalStatus`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional fallback `orgId`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `module` | `string` | Yes | String query match in `ApprovalRequest` (`L190`) | `invoices` | Module key. |
| `documentId` | `string` | Yes | Matched against `entityId` (`L190`) | `66f1inv...` | Transaction document ID. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (Found Variant, `L197-201`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "_id": "66f1req...",
    "orgId": "6aa797278d301b4735f1d322",
    "module": "invoices",
    "entityId": "66f1inv...",
    "status": "Pending",
    "timeline": []
  },
  "canApprove": true
}
```
- **Not Found Variant (`L192`):** `{ "success": true, "data": null, "canApprove": false }` (`200 OK`).
- **Field Table:** `data` (`ApprovalRequest | null`), `canApprove` (`boolean`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` / `403` | None | Auth failures | Token / tenant failure. |
| `500` | None | `<err.message>` | Unexpected DB error passed to `next(error)` (`L203`). |

**9. Complete Flow**
1. Calls `resolveAuthContext(req)`. *(Does not short-circuit if `!orgId`!)*
2. Queries `ApprovalRequest.findOne({ orgId, module, entityId: documentId }).lean()`.
3. Returns `{ success: true, data: null, canApprove: false }` if not found; otherwise evaluates `ApprovalWorkflowService.canUserApprove(request, user, userRole)` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDocumentApprovalStatus (L184)
    participant DB as MongoDB (approvalrequests)
    C->>Ctrl: GET /api/v1/approvals/document/:module/:documentId
    Ctrl->>DB: findOne({ orgId, module, entityId: documentId })
    alt Not found
        Ctrl-->>C: 200 { data:null, canApprove:false }
    else Found
        Ctrl->>Ctrl: canUserApprove(request, user, userRole)
        Ctrl-->>C: 200 { data:request, canApprove }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` (`ApprovalRequest`) | `findOne` | `{ orgId, module, entityId: documentId }` (`L190`) | `{ orgId: 1 }`, `{ module: 1 }`, `{ entityId: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Uses indexed equality filters on `ApprovalRequest`. Does not validate `orgId` presence explicitly (`orgId` would be `undefined` if unresolved).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/approvals/document/invoices/66f1inv..." \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/core/controllers/approvalController.ts:186`):** Missing `if (!orgId)` check unlike sibling endpoints `getRules` and `getPendingApprovals`.

---

### API-0046: Get Document Approval Timeline (`GET /api/v1/approvals/timeline/:module/:documentId`)

**1. Overview**
- **Purpose & Business Use Case:** Document ki end-to-end Activity History & Approval Audit Trail Timeline return karta hai — pehle stored `ApprovalRequest.timeline` check karta hai, aur missing hone par 34 collections scan karke creator, manager, timestamps aur module-specific synthetic workflow timeline synthesize karta hai.
- **Method & Full Endpoint:** `GET /api/v1/approvals/timeline/:module/:documentId`
- **Module, Handler & Source:** `Core (approval)` | `getDocumentTimeline` (`src/domains/core/controllers/approvalController.ts:211-700`) | `src/domains/core/routes/approvalRoutes.ts:21` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `getDocumentTimeline`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getDocumentTimeline`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional fallback `orgId` (`L214` falls back to `'6aa797278d301b4735f1d322'` if missing!). |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `module` | `string` | Yes | Lowercased (`L216`) | `invoices` | Module key (`quotes`, `invoices`, `sales_orders`, `bills`, `purchase_orders`, and other collections in `L234-245`). |
| `documentId` | `string` | Yes | Matched by `_id`, `id`, or 24 human document number/name/SKU fields (`L257-285`) | `INV-0042` | ObjectId or document number/SKU. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L339-349, 686-696`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "documentId": "66f1inv...",
    "module": "invoices",
    "documentNumber": "INV-0042",
    "status": "Approved",
    "canApprove": false,
    "timeline": [
      {
        "action": "Created",
        "actorName": "Rohan Sharma",
        "role": "Initiator / Staff",
        "timestamp": "2026-11-01T10:00:00.000Z",
        "comments": "Document INV-0042 created by Rohan Sharma in invoices module.",
        "status": "Draft"
      },
      {
        "action": "Approved",
        "actorName": "<APPROVER_NAME>",
        "role": "Manager / Approver",
        "timestamp": "2026-11-01T10:30:00.000Z",
        "comments": "Commercial terms, pricing, and compliance requirements verified and approved.",
        "status": "Approved"
      }
    ]
  }
}
```
- **Field Table:** `documentId` (`string`), `module` (`string`), `documentNumber` (`string`), `status` (`string`), `canApprove` (`boolean`), `timeline` (`Array<{ action, actorId?, actorName, role, timestamp, comments, status }>`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` / `403` | None | Auth failures | `verifyCapyngenToken` error. |
| `500` | None | `<err.message>` | Uncaught error outside swallowed collection loops (`L698`). |

**9. Complete Flow**
1. Calls `resolveAuthContext(req)`; defaults missing `orgId` to hardcoded `'6aa797278d301b4735f1d322'` (`L214`).
2. Checks `ApprovalRequest.findOne({ orgId, module, entityId: documentId })`.
3. Iterates up to 34 MongoDB collections (`L234-245`) with tenant filter `orgCondition` to find matching `doc`.
4. If `request?.timeline?.length > 0`, returns stored timeline immediately (`L338-350`).
5. Otherwise resolves creator (`doc.createdBy` -> `employees` -> `users` -> `doc.salesperson`/`paidBy` -> current user -> `'Authorized Personnel'`) and manager (`request.approvedByName` -> `doc.approvedBy` -> tenant Manager employee -> tenant Admin -> hardcoded literal `<HARDCODED_OWNER_NAME>` at `L518,523`).
6. Builds synthetic timestamps (`tCreated + 6m = tSubmitted`, `tSubmitted + 24m = tReviewed`, `tReviewed + 15m = tPostAction`) and module-specific post-action commentary (`L596-675`), returning `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as getDocumentTimeline (L211)
    participant DB as MongoDB (Up to 34 Collections)
    C->>Ctrl: GET /api/v1/approvals/timeline/:module/:documentId
    Ctrl->>DB: ApprovalRequest.findOne({ orgId, module, entityId })
    loop Collections until doc found
        Ctrl->>DB: collection.findOne(id/docNumber + orgCondition)
    end
    alt request.timeline exists
        Ctrl-->>C: 200 stored timeline
    else Synthesize fallback timeline
        Ctrl->>DB: Lookup creator & manager in employees/users
        Ctrl-->>C: 200 synthetic audit timeline
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `findOne` | `{ orgId, module, entityId: documentId }` (`L229`) | `{ orgId: 1 }`, `{ entityId: 1 }` | None |
| 2 | Up to 34 module collections (`quotes`, `invoices`, `bills`, `workorders`, `items`, plus remaining list at `L234-245`) | `findOne` | `_id` or 24 identifier fields + `orgCondition` (`L248-299`) | `_id` when valid ObjectId; full/field scans otherwise | None |
| 3 | `employees`, `users` | `findOne` | `{ _id }` or `{ role }` + `orgCondition` (`L365-513`) | `_id` or scan | None |

**11. Side Effects & Dependencies**
`None` (Read-only with synthetic fallback timestamps/events.)

**12. Security and Performance**
- **High Hardcoded Tenant Fallback (`approvalController.ts:214`):** `rawOrgId || '6aa797278d301b4735f1d322'` leaks/falls back into a hardcoded org ID if `orgId` is absent!
- **Medium Privacy/Integrity (`approvalController.ts:518,523,536-543,596-683`):** Hardcodes an individual's name as fallback approver and fabricates synthetic approval/execution timestamps when `ApprovalRequest.timeline` is missing, misrepresenting fabricated audit trails as real history.
- **Performance:** Sequential loop scanning up to 34 collections × 3 queries when `documentId` is not found.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/approvals/timeline/invoices/INV-0042" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/core/controllers/approvalController.ts:214`):** Hardcoded default `orgId` (`'6aa797278d301b4735f1d322'`).
- **Medium (`src/domains/core/controllers/approvalController.ts:518,523,536-683`):** Hardcoded personal name fallback and synthetic timeline fabrication when audit records do not exist.

---

### API-0047: Submit Document for Approval (`POST /api/v1/approvals/submit`)

**1. Overview**
- **Purpose & Business Use Case:** Kisi transaction document ko approval queue mein submit (ya rejected document ko re-submit) karke `ApprovalRequest` document upsert karta hai aur creator ka `parentRoleId` + module `approverRoles` attach karta hai.
- **Method & Full Endpoint:** `POST /api/v1/approvals/submit`
- **Module, Handler & Source:** `Core (approval)` | `submitForApproval` (`src/domains/core/controllers/approvalController.ts:706-732`) | `src/domains/core/routes/approvalRoutes.ts:22` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `submitForApproval`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `submitForApproval`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`approvalController.ts:711-726`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | Yes | No | None | Truthy check (`L712`) | Target module (`invoices`, `bills`, `purchase_orders`, `sales_orders`, `quotes`, `delivery_challans`, `credit_notes`, `vendor_credits`, `payments_made`, `expenses`, `transfer_orders`, `inventory_adjustments`, `manual_journals`). |
| `documentId` | `string` | Yes | No | None | Truthy check (`L712`) | Source transaction document ID (`entityId`). |
| `documentNumber` | `string` | No | Yes | `undefined` | None | Human-readable voucher number (e.g. `INV-0042`). |
| `amount` | `number` | No | No | `0` | Cast via `Number(amount \|\| 0)` (`L721`) | Document total amount. |
| `customerOrVendorName` | `string` | No | Yes | `undefined` | None | Counterparty display name. |

- **Complete Valid JSON Example:** `{"module":"invoices","documentId":"66f1inv...","documentNumber":"INV-0042","amount":75000,"customerOrVendorName":"Beta Traders"}`
- **Minimum Valid JSON Example:** `{"module":"invoices","documentId":"66f1inv..."}`

**7. Success Response**
- **Status `200 OK` (`approvalController.ts:728`):**
```json
{
  "success": true,
  "message": "Document submitted for approval",
  "data": {
    "_id": "66f1req...",
    "orgId": "6aa797278d301b4735f1d322",
    "module": "invoices",
    "entityId": "66f1inv...",
    "documentNumber": "INV-0042",
    "amount": 75000,
    "customerOrVendorName": "Beta Traders",
    "status": "Pending",
    "requestedBy": "66f1emp...",
    "requestedByName": "Rohan Sharma",
    "parentRoleId": "66f1mgr...",
    "approverRoles": ["66f1mgr..."],
    "timeline": [
      {
        "action": "Submitted for Approval",
        "actorId": "66f1emp...",
        "actorName": "Rohan Sharma",
        "role": "Creator / Subordinate",
        "timestamp": "2026-12-01T11:00:00.000Z",
        "comments": "Submitted for Manager approval & verification.",
        "status": "Pending"
      }
    ]
  }
}
```
- **Field Table:** Saved `ApprovalRequest` fields in `data`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L709`). |
| `400` | None | `Module and documentId are required` | Missing `module` or `documentId` (`L713`). |
| `401` / `403` | None | Auth failures | Token failure. |
| `500` | None | `<err.message>` | DB error via `next(error)` (`L730`). |

**9. Complete Flow**
1. Resolves `{ orgId, user, roleId }` and validates `module` & `documentId`.
2. Calls `ApprovalWorkflowService.submitForApproval(...)`: looks up `Role.findById(creatorRoleId)` for `parentRoleId` and `ApprovalRule` for `approverRoles`.
3. Checks existing `ApprovalRequest`; sets action `'Re-submitted for Approval'` if previous status was `'Rejected'`.
4. Upserts `ApprovalRequest` (`status: 'Pending'`), appends timeline entry, and returns `200`.

```mermaid
sequenceDiagram
    participant C as Subordinate User
    participant Ctrl as submitForApproval (L706)
    participant Svc as ApprovalWorkflowService (L178)
    participant DB as MongoDB
    C->>Ctrl: POST /api/v1/approvals/submit
    Ctrl->>Svc: submitForApproval(...)
    Svc->>DB: Role.findById + ApprovalRule.findOne + ApprovalRequest.findOne
    Svc->>DB: ApprovalRequest.findOneAndUpdate(upsert:true, status:'Pending')
    Ctrl-->>C: 200 Document submitted for approval
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles` | `findById` | `{ _id: creatorRoleId }` | `_id` | None |
| 2 | `approvalrules` | `findOne` | `{ orgId, module }` | `{ orgId: 1, module: 1 }` | None |
| 3 | `approvalrequests` | `findOne` -> `findOneAndUpdate` | `{ orgId, module, entityId: documentId }` | `{ orgId: 1 }`, `{ module: 1 }`, `{ entityId: 1 }` | None |

**11. Side Effects & Dependencies**
- Does NOT mutate the target source transaction document's status (`Invoice`, `Bill`) directly; only creates/resets the `ApprovalRequest` record.

**12. Security and Performance**
- Does not verify that `documentId` actually exists or belongs to `orgId` before creating an `ApprovalRequest`, nor verify client-supplied `amount`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/approvals/submit" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"module":"invoices","documentId":"66f1inv...","documentNumber":"INV-0042","amount":75000,"customerOrVendorName":"Beta Traders"}'
```

**14. Observations**
- **Medium (`src/domains/core/controllers/approvalController.ts:716-726`):** Trusts client-supplied `amount` and `documentId` without querying the underlying transaction document.

---

### API-0048: Approve Transaction (`POST /api/v1/approvals/approve`)

**1. Overview**
- **Purpose & Business Use Case:** Pending `ApprovalRequest` ko approve karta hai, target module document ka status promote karta hai, physical goods par `Item` stock / `committedStock` / `StockLedger` update karta hai, aur `PostingEngine.handleEvent` / `LedgerService.postTransaction` ke through double-entry General Ledger posting execute karta hai.
- **Method & Full Endpoint:** `POST /api/v1/approvals/approve`
- **Module, Handler & Source:** `Core (approval)` | `approveTransaction` (`src/domains/core/controllers/approvalController.ts:738-761`, `ApprovalWorkflowService.ts:275-666`) | `src/domains/core/routes/approvalRoutes.ts:23` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `approveTransaction`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + `ApprovalWorkflowService.canUserApprove(request, approverUser, approverRole)` (`ApprovalWorkflowService.ts:245-267`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `approveTransaction`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context headers. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`approvalController.ts:743-755`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | Yes | No | None | Truthy check (`L744`); 13 module cases handled in switch (`ApprovalWorkflowService.ts:311-663`) | Transaction module identifier. |
| `documentId` | `string` | Yes | No | None | Truthy check (`L744`) | Target transaction `_id`. |
| `comments` | `string` | No | Yes | `'Approved'` (`L297`) / timeline default string (`L305`) | None | Optional approver note. |

- **Complete Valid JSON Example:** `{"module":"invoices","documentId":"66f1inv...","comments":"Verified commercial terms"}`
- **Minimum Valid JSON Example:** `{"module":"invoices","documentId":"66f1inv..."}`

**7. Success Response**
- **Status `200 OK` (`approvalController.ts:757`):**
```json
{
  "success": true,
  "message": "Transaction approved successfully",
  "data": {
    "_id": "66f1req...",
    "orgId": "6aa797278d301b4735f1d322",
    "module": "invoices",
    "entityId": "66f1inv...",
    "status": "Approved",
    "approvedBy": "66f1mgr...",
    "approvedByName": "Finance Manager",
    "comments": "Verified commercial terms",
    "timeline": []
  }
}
```
- **Field Table:** Updated `ApprovalRequest` document (`status: 'Approved'`, `approvedBy`, `approvedByName`, `comments`, appended `timeline`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L741`). |
| `400` | None | `Module and documentId are required` | Missing `module` or `documentId` (`L745`). |
| `400` | None | `Approval request not found` | No matching `ApprovalRequest` (`ApprovalWorkflowService.ts:287`, caught at `L758`). |
| `400` | None | `You do not have permission to approve this transaction` | `canUserApprove` returns false — note controller catches Error and responds `400` instead of `403`! (`L291,759`). |
| `400` | None | `<Document> not found` (e.g. `Invoice not found`, `Bill not found`, `Journal not found`) | Underlying target document missing after `request.status` was already saved as `'Approved'` (`L308-640`)! |
| `401` / `403` | None | Auth failures | Middleware rejection before handler. |

**9. Complete Flow**
1. Resolves `{ orgId, user, userRole }` and validates `module` + `documentId`.
2. Finds `ApprovalRequest({ orgId, module, entityId: documentId })`, checks `canUserApprove` (Pending status + Admin/Owner OR `parentRoleId` match OR `approverRoles` inclusion).
3. Sets `request.status = 'Approved'`, pushes `'Approved'` timeline entry, and calls `request.save()`.
4. Switches on `module` (`ApprovalWorkflowService.ts:311-663`):
   - `invoices`: sets `status='Open', approvalStatus='Approved', postingStatus='Posted'`, decrements non-service `Item` stock/currentStock/stockQuantity, calls `PostingEngine.handleEvent('INVOICE_APPROVED', ...)`.
   - `bills`: sets `status='Open', approvalStatus='Approved'`, increments non-service `Item` stock, calls `PostingEngine.handleEvent('BILL_APPROVED', ...)`.
   - `sales_orders`: sets `status='Confirmed'`, increments `Item.committedStock`.
   - `purchase_orders`: sets `status='Issued'`.
   - `quotes`: sets `approvalStatus='Approved'`.
   - `delivery_challans`: sets `status='Delivered'`, decrements non-service `Item` stock, calls `PostingEngine.handleEvent('DELIVERY_CHALLAN_ISSUED', ...)`.
   - `transfer_orders`: sets `status='In Transit'`.
   - `payments_made`: sets `status='Closed'`, calls `PostingEngine.handleEvent('PAYMENT_MADE', ...)`.
   - `credit_notes`: sets `status='Open'`, increments non-service `Item` stock, calls `PostingEngine.handleEvent('CREDIT_NOTE_APPROVED', ...)`.
   - `vendor_credits`: sets `status='Open'`, decrements `Item` stock, calls `PostingEngine.handleEvent('VENDOR_CREDIT_APPROVED', ...)`.
   - `expenses`: sets `status = paidThroughAccount ? 'Paid' : 'Approved'`, calls `PostingEngine.handleEvent('EXPENSE_APPROVED', ...)`.
   - `inventory_adjustments`: sets `status='Adjusted'`, updates `Item.stock` & `warehouseStock`, writes `StockLedger.create({ referenceDocType: 'ADJUSTMENT' })`, calls `PostingEngine.handleEvent('INVENTORY_ADJUSTMENT', ...)`.
   - `manual_journals`: sets `status='Published'`, calls `LedgerService.postTransaction(orgId, journal._id, 'Manual Journal', ...)`.
5. Returns `200` with updated `ApprovalRequest`.

```mermaid
sequenceDiagram
    participant M as Manager / Admin
    participant Ctrl as approveTransaction (L738)
    participant Svc as ApprovalWorkflowService (L275)
    participant DB as MongoDB
    participant GL as PostingEngine / LedgerService
    M->>Ctrl: POST /api/v1/approvals/approve
    Ctrl->>Svc: approveTransaction(...)
    Svc->>DB: ApprovalRequest.findOne({ orgId, module, entityId })
    alt Request missing or !canUserApprove
        Svc-->>Ctrl: throw Error
        Ctrl-->>M: 400 error.message
    else Authorized
        Svc->>DB: Save ApprovalRequest(status:'Approved')
        Svc->>DB: Update module doc status + Item stock / StockLedger
        Svc->>GL: PostingEngine.handleEvent / LedgerService.postTransaction
        Ctrl-->>M: 200 Transaction approved successfully
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `findOne` -> `save` | `{ orgId, module, entityId: documentId }` -> `status: 'Approved'` | `{ orgId: 1 }`, `{ entityId: 1 }` | None |
| 2 | Target module collection (`invoices`, `bills`, `salesorders`, `purchaseorders`, `quotes`, `deliverychallans`, `transferorders`, `bookspaymentmades`, `creditnotes`, `vendorcredits`, `expenses`, `inventoryadjustments`, `journals`) | `findById` -> `save` | `_id: documentId` (`L313-643`, **not filtered by `orgId`!**) | `_id` | None (**non-atomic**: `ApprovalRequest` saves BEFORE target doc/stock/GL!) |
| 3 | `items`, `stockledgers`, `ledgerentries` / `journals` | `findByIdAndUpdate`, `create`, GL posting | `$inc` stock / `committedStock` / `warehouseStock`, `StockLedger.create`, `PostingEngine`/`LedgerService` | `_id` / `orgId` | None |

**11. Side Effects & Dependencies**
- Mutates Item inventory quantities (`stock`, `currentStock`, `stockQuantity`, `committedStock`, `warehouseStock`), creates `StockLedger` entries (for `inventory_adjustments`), and posts double-entry accounting entries via `PostingEngine.handleEvent` or `LedgerService.postTransaction`.

**12. Security and Performance**
- **High Non-Atomic State Split (`ApprovalWorkflowService.ts:308-663`):** `await request.save()` commits `'Approved'` BEFORE looking up the target document or executing stock/GL posting; any downstream failure leaves `ApprovalRequest` stuck in `'Approved'` while the underlying transaction was never approved/posted!
- **Medium Cross-Tenant Lookup (`L313-640`):** Target document `findById(documentId)` lacks `orgId`/`companyId` check (relies solely on `ApprovalRequest` having matched `orgId`). Also permission denial returns HTTP `400` instead of `403`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/approvals/approve" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"module":"invoices","documentId":"66f1inv...","comments":"Approved by Finance Manager"}'
```

**14. Observations**
- **High (`src/core/services/ApprovalWorkflowService.ts:308-663`):** Lacks MongoDB transaction/session around `ApprovalRequest`, document status update, stock mutation, and GL posting.
- **Low (`src/domains/core/controllers/approvalController.ts:758-759`):** Catches authorization errors and sends HTTP `400` instead of `403`.

---

### API-0049: Reject Transaction (`POST /api/v1/approvals/reject`)

**1. Overview**
- **Purpose & Business Use Case:** Pending `ApprovalRequest` ko mandatory `reason` ke saath reject karta hai aur target document ka `approvalStatus: 'Rejected'`, `rejectionReason`, aur `status: 'Draft'` (ya `payments_made` ke liye `'Void'`) par revert karta hai.
- **Method & Full Endpoint:** `POST /api/v1/approvals/reject`
- **Module, Handler & Source:** `Core (approval)` | `rejectTransaction` (`src/domains/core/controllers/approvalController.ts:767-793`, `ApprovalWorkflowService.ts:671-750`) | `src/domains/core/routes/approvalRoutes.ts:24` (mount `src/app.ts:607`)
- **Status & Version:** Active (Canonical for `rejectTransaction`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + `ApprovalWorkflowService.canUserApprove`.
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `rejectTransaction`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`approvalController.ts:772-787`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | Yes | No | None | Truthy check (`L773`) | Module identifier (`13` switch cases at `ApprovalWorkflowService.ts:707-747`). |
| `documentId` | `string` | Yes | No | None | Truthy check (`L773`) | Target document ID. |
| `reason` | `string` | Yes | No | None | Non-empty after `.trim()` (`L776`) | Rejection reason shown on document & audit timeline. |

- **Complete Valid JSON Example:** `{"module":"invoices","documentId":"66f1inv...","reason":"Incorrect GST rate applied"}`
- **Minimum Valid JSON Example:** `{"module":"invoices","documentId":"66f1inv...","reason":"Rejected"}`

**7. Success Response**
- **Status `200 OK` (`approvalController.ts:789`):**
```json
{
  "success": true,
  "message": "Transaction rejected successfully",
  "data": {
    "_id": "66f1req...",
    "orgId": "6aa797278d301b4735f1d322",
    "module": "invoices",
    "entityId": "66f1inv...",
    "status": "Rejected",
    "approvedBy": "66f1mgr...",
    "approvedByName": "Finance Manager",
    "rejectionReason": "Incorrect GST rate applied",
    "timeline": []
  }
}
```
- **Field Table:** Updated `ApprovalRequest` fields (`status: 'Rejected'`, `rejectionReason`, `approvedBy`, `approvedByName`, appended `timeline`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L770`). |
| `400` | None | `Module and documentId are required` | Missing `module` or `documentId` (`L774`). |
| `400` | None | `Rejection reason is required` | Blank/missing `reason` (`L777`). |
| `400` | None | `Approval request not found` | No matching `ApprovalRequest` (`ApprovalWorkflowService.ts:683`). |
| `400` | None | `You do not have permission to reject this transaction` | `canUserApprove` returns false (`L687`, returned `400` by `L791`). |
| `401` / `403` | None | Auth failures | Middleware rejection before handler. |

**9. Complete Flow**
1. Resolves `{ orgId, user, userRole }` and checks `module`, `documentId`, and non-empty trimmed `reason`.
2. Calls `ApprovalWorkflowService.rejectTransaction(...)`: finds `ApprovalRequest({ orgId, module, entityId: documentId })` and checks `canUserApprove`.
3. Saves `request.status = 'Rejected'`, `rejectionReason = reason`, and pushes `'Rejected'` timeline item.
4. Reverts target document in switch (`L707-747`): `{ status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason }` across 12 modules, and `{ status: 'Void', approvalStatus: 'Rejected', rejectionReason: reason }` for `payments_made`.
5. Returns `200`.

```mermaid
sequenceDiagram
    participant M as Manager / Admin
    participant Ctrl as rejectTransaction (L767)
    participant Svc as ApprovalWorkflowService (L671)
    participant DB as MongoDB
    M->>Ctrl: POST /api/v1/approvals/reject
    Ctrl->>Svc: rejectTransaction(...)
    Svc->>DB: ApprovalRequest.findOne({ orgId, module, entityId })
    alt Invalid or unauthorized
        Svc-->>Ctrl: throw Error
        Ctrl-->>M: 400 error.message
    else Authorized
        Svc->>DB: Save ApprovalRequest(status:'Rejected')
        Svc->>DB: Model.findByIdAndUpdate(documentId, Draft/Void + Rejected)
        Ctrl-->>M: 200 Transaction rejected successfully
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `findOne` -> `save` | `{ orgId, module, entityId: documentId }` | `{ orgId: 1 }`, `{ entityId: 1 }` | None |
| 2 | Target module collection (`13` switch models) | `findByIdAndUpdate` | `_id: documentId` (`L709-746`) -> `status: 'Draft'` (or `'Void'`), `approvalStatus: 'Rejected'`, `rejectionReason` | `_id` | None |

**11. Side Effects & Dependencies**
- Target document revert enables subordinate re-editing and re-submission via `API-0047`.

**12. Security and Performance**
- Permission error maps to HTTP `400` (`L791`) instead of `403`. `findByIdAndUpdate(documentId)` does not include `orgId` filter in query predicate.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/approvals/reject" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"module":"invoices","documentId":"66f1inv...","reason":"Incorrect GST rate applied"}'
```

**14. Observations**
- **Low (`src/domains/core/controllers/approvalController.ts:790-791`):** Authorization denial responds with `400` instead of `403`.

---

### API-0050: Books List Approval Rules (`GET /api/v1/books/approvals/rules`)

**1. Overview**
- **Purpose & Business Use Case:** Books product namespace ke andar `API-0041` (`/api/v1/approvals/rules`) ka exact router alias; organization ke 13 modules ki approval rules aur roles return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/approvals/rules`
- **Module, Handler & Source:** `Core (approval)` | `getRules` (`src/domains/core/controllers/approvalController.ts:96-114`) | `src/domains/core/routes/approvalRoutes.ts:16` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0041`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`. *(Mounted at `app.ts:608` BEFORE `L655` Books gate, so `requireEntitlement('books')` and `requireBooksSubscription` do NOT run!)*
- **Middleware Chain:** Global (`cors`, anti-cache, `apiLimiter`, `requestContextMiddleware`, `express.json`, `apiContract`, `source` injector setting `source='books'` only on object bodies) -> `verifyCapyngenToken` -> `loadRbacContext` -> `getRules`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`approvalController.ts:104-110`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "rules": [
      {
        "module": "invoices",
        "label": "Invoices",
        "thresholdAmount": 50000,
        "autoApproveBelowThreshold": true,
        "requireParentRoleApproval": true,
        "approverRoles": ["66f1role..."],
        "isActive": true
      }
    ],
    "roles": [
      {
        "_id": "66f1role...",
        "name": "Finance Manager",
        "description": "Approves high-value vouchers",
        "parentRoleId": null
      }
    ]
  }
}
```
- **Field Table:** `data.rules` (13 module entries from `SUPPORTED_APPROVAL_MODULES` + `ApprovalRule`), `data.roles` (`_id`, `name`, `description`, `parentRoleId` from `Role`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L99`). |
| `401` / `403` | None | Auth failures | Invalid/missing JWT. |
| `500` | None | `<err.message>` | Unexpected DB error via `next(error)` (`L112`). |

**9. Complete Flow**
1. Enters `/api/v1/books/approvals/rules` (`app.ts:608`), passes `verifyCapyngenToken` and `loadRbacContext`.
2. Calls `resolveAuthContext(req)`, fetches `ApprovalWorkflowService.getAllModuleRules(orgId)` and `Role.find({ orgId })`, and returns `200`.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant App as app.ts:608 (/api/v1/books/approvals)
    participant Ctrl as getRules (L96)
    participant DB as MongoDB
    C->>App: GET /api/v1/books/approvals/rules
    App->>Ctrl: verifyCapyngenToken + loadRbacContext -> getRules
    Ctrl->>DB: ApprovalRule.find({ orgId }) + Role.find({ orgId })
    Ctrl-->>C: 200 { rules, roles }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrules`, `roles` | `find` | `{ orgId }` (`ApprovalWorkflowService.ts:119`, `approvalController.ts:102`) | `{ orgId: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Medium (`app.ts:608`):** Placed before `L655` Books gate (`requireEntitlement`/`requireBooksSubscription`), so orgs without Books module entitlement can still invoke `/api/v1/books/approvals/*`. Also lacks `requirePermission`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/approvals/rules" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:608`):** Books-prefixed route bypasses `L655` `requireEntitlement('books')` gate due to mount order, and shares missing RBAC check.

---

### API-0051: Books Upsert Approval Rule (`PUT /api/v1/books/approvals/rules/:module`)

**1. Overview**
- **Purpose & Business Use Case:** Books product namespace ke andar `API-0042` (`/api/v1/approvals/rules/:module`) ka exact router alias; transaction module ka approval rule upsert karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/books/approvals/rules/:module`
- **Module, Handler & Source:** `Core (approval)` | `updateRule` (`src/domains/core/controllers/approvalController.ts:120-146`) | `src/domains/core/routes/approvalRoutes.ts:17` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0042`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext`. *(Bypasses `L655` Books gate and lacks `isAdmin`/`requirePermission`.)*
- **Middleware Chain:** Global (`source='books'` injected into `req.body.source` at `app.ts:594-595` because URL includes `/api/v1/books`) -> `verifyCapyngenToken` -> `loadRbacContext` -> `updateRule`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional fallback `orgId`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `module` | `string` | Yes | Unvalidated string (`L125`) | `bills` | Target module identifier. |

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json` *(Note: `app.ts:595` injects `req.body.source = 'books'` if absent; `updateRule` destructures only the 5 rule fields below.)*
- **Field Table (`approvalController.ts:126-140`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `thresholdAmount` | `number` | No | No | `0` | Cast via `Number(thresholdAmount \|\| 0)` | Threshold above which approval is required. |
| `autoApproveBelowThreshold` | `boolean` | No | No | `true` | `!== false` | Auto-approve below threshold toggle. |
| `requireParentRoleApproval` | `boolean` | No | No | `true` | `!== false` | Parent role approval toggle. |
| `approverRoles` | `string[]` | No | No | `[]` | Array fallback `[]` | Explicit approver role IDs. |
| `isActive` | `boolean` | No | No | `true` | `!== false` | Workflow active toggle. |

- **Complete Valid JSON Example:** `{"thresholdAmount":10000,"autoApproveBelowThreshold":true,"requireParentRoleApproval":false,"approverRoles":["66f1role..."],"isActive":true}`
- **Minimum Valid JSON Example:** `{}`

**7. Success Response**
- **Status `200 OK` (`L142`):**
```json
{
  "success": true,
  "message": "Approval rule for bills updated successfully",
  "data": {
    "_id": "66f1rule...",
    "orgId": "6aa797278d301b4735f1d322",
    "module": "bills",
    "thresholdAmount": 10000,
    "autoApproveBelowThreshold": true,
    "requireParentRoleApproval": false,
    "approverRoles": ["66f1role..."],
    "isActive": true
  }
}
```
- **Field Table:** Full upserted `ApprovalRule` fields in `data`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L123`). |
| `401` / `403` | None | Auth failures | Token failure. |
| `500` | None | `<err.message>` | DB / CastError passed to `next(error)`. |

**9. Complete Flow**
1. `app.ts:595` sets `req.body.source = 'books'`; passes `verifyCapyngenToken` and `loadRbacContext`.
2. Calls `resolveAuthContext(req)`, upserts `ApprovalRule` via `ApprovalWorkflowService.setModuleRule`, and returns `200`.

```mermaid
sequenceDiagram
    participant C as Books Caller
    participant App as app.ts:595,608
    participant Svc as setModuleRule (L86)
    participant DB as MongoDB (approvalrules)
    C->>App: PUT /api/v1/books/approvals/rules/:module
    App->>Svc: Inject source='books' -> verify token -> setModuleRule
    Svc->>DB: findOneAndUpdate({ orgId, module }, upsert:true)
    Svc-->>C: 200 Approval rule updated
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrules` | `findOneAndUpdate` (`upsert: true`) | `{ orgId, module }` | Unique `{ orgId: 1, module: 1 }` | None |

**11. Side Effects & Dependencies**
- `req.body.source` is mutated to `'books'` in middleware (`app.ts:595`) though unused by `updateRule`.

**12. Security and Performance**
- **High Privilege Escalation (`approvalController.ts:120`):** Any authenticated employee can modify or disable Books approval rules without admin/RBAC permission checks.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/books/approvals/rules/bills" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"thresholdAmount":10000,"isActive":true}'
```

**14. Observations**
- **High (`src/domains/core/controllers/approvalController.ts:120`, `src/app.ts:608`):** Unprotected by RBAC admin permission and placed before Books entitlement gate.

---

### API-0052: Books List Pending Approvals (`GET /api/v1/books/approvals/pending`)

**1. Overview**
- **Purpose & Business Use Case:** Books product path ke through logged-in approver ke authorized pending `ApprovalRequest` records list karta hai (`API-0043` alias).
- **Method & Full Endpoint:** `GET /api/v1/books/approvals/pending`
- **Module, Handler & Source:** `Core (approval)` | `getPendingApprovals` (`src/domains/core/controllers/approvalController.ts:152-162`) | `src/domains/core/routes/approvalRoutes.ts:18` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0043`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + in-memory `canUserApprove` filtering (`app.ts:608`, bypasses `L655` Books gate).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getPendingApprovals`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page`, `limit` | `number` | No | `1`, `25` | `apiContract.ts:23-27` slices array response | `1`, `25` | Array pagination metadata. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L158` + `apiContract`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1req...",
      "orgId": "6aa797278d301b4735f1d322",
      "module": "bills",
      "entityId": "66f1bill...",
      "documentNumber": "BILL-0019",
      "amount": 42000,
      "status": "Pending"
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Empty Variant:** `data: [], meta: { page: 1, limit: 25, totalCount: 0, totalPages: 0 }`.
- **Field Table:** `ApprovalRequest` array + `meta` object.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L155`). |
| `401` / `403` | None | Auth failures | Missing/invalid JWT. |
| `500` | None | `<err.message>` | Unexpected DB error (`L160`). |

**9. Complete Flow**
1. Enters `app.ts:608`, authenticates via `verifyCapyngenToken` + `loadRbacContext`.
2. Calls `ApprovalWorkflowService.getPendingApprovals(orgId, user, userRole)` and returns `200` paginated array.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getPendingApprovals (L152)
    participant DB as MongoDB (approvalrequests)
    C->>Ctrl: GET /api/v1/books/approvals/pending
    Ctrl->>DB: find({ orgId, status:'Pending' })
    Ctrl-->>C: 200 filtered pending approvals
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `find` | `{ orgId, status: 'Pending' }` | `{ orgId: 1 }`, `{ status: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Mounted before `L655` Books gate; loads full pending docs before JS `.filter()`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/approvals/pending?page=1&limit=25" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:608`, `ApprovalWorkflowService.ts:756`):** Bypasses Books entitlement gate and loads unfiltered org pending docs into JS memory.

---

### API-0053: Books Pending Approvals Count (`GET /api/v1/books/approvals/pending-count`)

**1. Overview**
- **Purpose & Business Use Case:** Books navbar badge ke liye authorized pending approvals count return karta hai (`API-0044` alias).
- **Method & Full Endpoint:** `GET /api/v1/books/approvals/pending-count`
- **Module, Handler & Source:** `Core (approval)` | `getPendingCount` (`src/domains/core/controllers/approvalController.ts:168-178`) | `src/domains/core/routes/approvalRoutes.ts:19` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0044`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + `canUserApprove` filtering (`app.ts:608`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getPendingCount`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L171,174`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": null,
  "count": 2
}
```
- **Field Table:** `success` (`boolean`), `count` (`number`, `0` if `orgId` missing).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` / `403` | None | Auth failures | Invalid/missing JWT. |
| `500` | None | `<err.message>` | Unexpected DB error (`L176`). |

**9. Complete Flow**
1. Calls `resolveAuthContext(req)`. Returns `{ success: true, count: 0 }` if `!orgId`, else returns `pendingRequests.length`.

```mermaid
sequenceDiagram
    participant C as Books Navbar
    participant Ctrl as getPendingCount (L168)
    participant Svc as getPendingApprovals
    C->>Ctrl: GET /api/v1/books/approvals/pending-count
    Ctrl->>Svc: getPendingApprovals(orgId, user, userRole)
    Ctrl-->>C: 200 { success:true, count }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `find` | `{ orgId, status: 'Pending' }` | `{ orgId: 1 }`, `{ status: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Reads full documents solely for array length; bypasses `L655` Books gate due to mount order (`app.ts:608`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/approvals/pending-count" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/core/controllers/approvalController.ts:171-174`):** Silent `count: 0` on missing `orgId` and full document read instead of field projection.

---

### API-0054: Books Get Document Approval Status (`GET /api/v1/books/approvals/document/:module/:documentId`)

**1. Overview**
- **Purpose & Business Use Case:** Books UI mein document ke approval request state aur `canApprove` permission flag ko check karta hai (`API-0045` alias).
- **Method & Full Endpoint:** `GET /api/v1/books/approvals/document/:module/:documentId`
- **Module, Handler & Source:** `Core (approval)` | `getDocumentApprovalStatus` (`src/domains/core/controllers/approvalController.ts:184-205`) | `src/domains/core/routes/approvalRoutes.ts:20` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0045`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` (`app.ts:608`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getDocumentApprovalStatus`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Optional fallback `orgId`. |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `module` | `string` | Yes | Exact string match (`L190`) | `bills` | Module key. |
| `documentId` | `string` | Yes | Exact match against `entityId` | `66f1bill...` | Document ID. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (Found / Missing, `L192,197-201`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": null,
  "canApprove": false
}
```
*(When found, `data` contains the `ApprovalRequest` document and `canApprove` reflects `canUserApprove` boolean.)*
- **Field Table:** `data` (`ApprovalRequest | null`), `canApprove` (`boolean`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` / `403` | None | Auth failures | Token error. |
| `500` | None | `<err.message>` | DB failure (`L203`). |

**9. Complete Flow**
1. Queries `ApprovalRequest.findOne({ orgId, module, entityId: documentId }).lean()`.
2. Returns `{ data: null, canApprove: false }` if missing, or `{ data: request, canApprove }` if present.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getDocumentApprovalStatus (L184)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/approvals/document/:module/:documentId
    Ctrl->>DB: ApprovalRequest.findOne({ orgId, module, entityId })
    Ctrl-->>C: 200 { data, canApprove }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `findOne` | `{ orgId, module, entityId: documentId }` | `{ orgId: 1 }`, `{ module: 1 }`, `{ entityId: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Lacks `orgId` guard (`L186`) and mounts before `L655` Books gate (`app.ts:608`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/approvals/document/bills/66f1bill..." \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/domains/core/controllers/approvalController.ts:186`):** Missing `if (!orgId)` validation.

---

### API-0055: Books Get Document Approval Timeline (`GET /api/v1/books/approvals/timeline/:module/:documentId`)

**1. Overview**
- **Purpose & Business Use Case:** Books UI mein document ke audit history aur approval timeline ko retrieve ya synthesize karta hai (`API-0046` alias).
- **Method & Full Endpoint:** `GET /api/v1/books/approvals/timeline/:module/:documentId`
- **Module, Handler & Source:** `Core (approval)` | `getDocumentTimeline` (`src/domains/core/controllers/approvalController.ts:211-700`) | `src/domains/core/routes/approvalRoutes.ts:21` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0046`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` (`app.ts:608`).
- **Middleware Chain:** Global -> `verifyCapyngenToken` -> `loadRbacContext` -> `getDocumentTimeline`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Fallback org ID (`L214` falls back to `'6aa797278d301b4735f1d322'` when absent). |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `module` | `string` | Yes | Lowercased (`L216`) | `bills` | Module identifier. |
| `documentId` | `string` | Yes | ObjectId or voucher number/name/SKU (`L257-285`) | `BILL-0019` | Target document reference. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`L339,686`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "documentId": "BILL-0019",
    "module": "bills",
    "documentNumber": "BILL-0019",
    "status": "Approved",
    "canApprove": false,
    "timeline": [
      {
        "action": "Created",
        "actorName": "Authorized Personnel",
        "role": "Initiator / Staff",
        "timestamp": "2026-11-01T10:00:00.000Z",
        "comments": "Document BILL-0019 created by Authorized Personnel in bills module.",
        "status": "Draft"
      }
    ]
  }
}
```
- **Field Table:** `documentId`, `module`, `documentNumber`, `status`, `canApprove`, `timeline` array.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` / `403` | None | Auth failures | Missing/invalid JWT. |
| `500` | None | `<err.message>` | Uncaught error (`L698`). |

**9. Complete Flow**
1. Resolves `orgId` (`L214` hardcoded fallback `'6aa797278d301b4735f1d322'`).
2. Checks `ApprovalRequest.findOne({ orgId, module, entityId: documentId })` and scans up to 34 MongoDB collections for `doc`.
3. Returns stored `request.timeline` if non-empty, else constructs synthetic 4-step lifecycle timeline with hardcoded fallback approver `<HARDCODED_OWNER_NAME>` (`L518,523`).

```mermaid
sequenceDiagram
    participant C as Books Client
    participant Ctrl as getDocumentTimeline (L211)
    participant DB as MongoDB
    C->>Ctrl: GET /api/v1/books/approvals/timeline/:module/:documentId
    Ctrl->>DB: ApprovalRequest + 34-collection lookup + employees/users
    Ctrl-->>C: 200 { documentId, module, documentNumber, status, timeline }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests`, 34 module collections, `employees`, `users` | `findOne` | Tenant-scoped `$or` queries (`L220-513`) | `_id` / entity indexes | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High (`approvalController.ts:214`):** Hardcoded default `orgId` fallback `'6aa797278d301b4735f1d322'`. Also scans 34 collections and fabricates synthetic timeline steps/names when real `ApprovalRequest.timeline` is empty.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/approvals/timeline/bills/BILL-0019" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **High (`src/domains/core/controllers/approvalController.ts:214,518,523`):** Hardcoded default tenant ID and personal name literal in fallback audit trail.

---

### API-0056: Books Submit Document for Approval (`POST /api/v1/books/approvals/submit`)

**1. Overview**
- **Purpose & Business Use Case:** Books product namespace ke andar document ko approval queue mein submit karta hai (`API-0047` alias).
- **Method & Full Endpoint:** `POST /api/v1/books/approvals/submit`
- **Module, Handler & Source:** `Core (approval)` | `submitForApproval` (`src/domains/core/controllers/approvalController.ts:706-732`) | `src/domains/core/routes/approvalRoutes.ts:22` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0047`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` (`app.ts:608`, bypasses `L655` Books gate).
- **Middleware Chain:** Global (`source='books'` injected into `req.body.source` at `app.ts:595`) -> `verifyCapyngenToken` -> `loadRbacContext` -> `submitForApproval`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json` *(Middleware sets `req.body.source = 'books'` at `app.ts:595`, ignored by handler.)*
- **Field Table (`approvalController.ts:711-726`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | Yes | No | None | Truthy check (`L712`) | Module key. |
| `documentId` | `string` | Yes | No | None | Truthy check (`L712`) | Document ID (`entityId`). |
| `documentNumber` | `string` | No | Yes | `undefined` | None | Voucher number. |
| `amount` | `number` | No | No | `0` | `Number(amount \|\| 0)` | Transaction amount. |
| `customerOrVendorName` | `string` | No | Yes | `undefined` | None | Customer/vendor name. |

- **Complete Valid JSON Example:** `{"module":"bills","documentId":"66f1bill...","documentNumber":"BILL-0019","amount":42000,"customerOrVendorName":"Apex Supplies"}`
- **Minimum Valid JSON Example:** `{"module":"bills","documentId":"66f1bill..."}`

**7. Success Response**
- **Status `200 OK` (`L728`):** `{ "success": true, "message": "Document submitted for approval", "data": <ApprovalRequest> }`.
- **Field Table:** Full `ApprovalRequest` fields in `data`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L709`). |
| `400` | None | `Module and documentId are required` | Missing `module` or `documentId` (`L713`). |
| `401` / `403` | None | Auth failures | Missing/invalid JWT. |
| `500` | None | `<err.message>` | Unexpected DB error (`L730`). |

**9. Complete Flow**
1. Injects `req.body.source = 'books'`, validates JWT, resolves `{ orgId, user, roleId }`.
2. Resolves creator's `parentRoleId` & module `ApprovalRule.approverRoles`, upserts `ApprovalRequest(status: 'Pending')`, and returns `200`.

```mermaid
sequenceDiagram
    participant C as Books Client
    participant App as app.ts:595,608
    participant Ctrl as submitForApproval (L706)
    participant DB as MongoDB
    C->>App: POST /api/v1/books/approvals/submit
    App->>Ctrl: Set source='books' -> auth -> submitForApproval
    Ctrl->>DB: Upsert ApprovalRequest(status:'Pending')
    Ctrl-->>C: 200 Document submitted for approval
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `roles`, `approvalrules`, `approvalrequests` | `findById`, `findOne`, `findOneAndUpdate` | `{ orgId, module, entityId: documentId }` | `{ orgId: 1, module: 1 }`, `{ entityId: 1 }` | None |

**11. Side Effects & Dependencies**
- `req.body.source` mutated to `'books'` in middleware. Target transaction document is untouched.

**12. Security and Performance**
- Trusts caller `amount` and `documentId` without validating underlying document ownership/existence.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/approvals/submit" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"module":"bills","documentId":"66f1bill...","documentNumber":"BILL-0019","amount":42000}'
```

**14. Observations**
- **Medium (`src/domains/core/controllers/approvalController.ts:716-726`):** Client-supplied `amount` and unverified `documentId` stored directly in `ApprovalRequest`.

---

### API-0057: Books Approve Transaction (`POST /api/v1/books/approvals/approve`)

**1. Overview**
- **Purpose & Business Use Case:** Books product namespace ke andar pending transaction ko approve karta hai, source document status update karta hai, stock adjust karta hai, aur `PostingEngine`/`LedgerService` GL posting chalata hai (`API-0048` alias).
- **Method & Full Endpoint:** `POST /api/v1/books/approvals/approve`
- **Module, Handler & Source:** `Core (approval)` | `approveTransaction` (`src/domains/core/controllers/approvalController.ts:738-761`) | `src/domains/core/routes/approvalRoutes.ts:23` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0048`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + `ApprovalWorkflowService.canUserApprove` (`app.ts:608`).
- **Middleware Chain:** Global (`source='books'` injected at `app.ts:595`) -> `verifyCapyngenToken` -> `loadRbacContext` -> `approveTransaction`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context headers. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`approvalController.ts:743-755`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | Yes | No | None | Truthy check (`L744`) | Target module (`13` switch cases in `ApprovalWorkflowService.ts:311-663`). |
| `documentId` | `string` | Yes | No | None | Truthy check (`L744`) | Target document ID. |
| `comments` | `string` | No | Yes | `'Approved'` | None | Optional approver comment. |

- **Complete Valid JSON Example:** `{"module":"bills","documentId":"66f1bill...","comments":"Approved against PO"}`
- **Minimum Valid JSON Example:** `{"module":"bills","documentId":"66f1bill..."}`

**7. Success Response**
- **Status `200 OK` (`L757`):** `{ "success": true, "message": "Transaction approved successfully", "data": <ApprovalRequest> }`.
- **Field Table:** Updated `ApprovalRequest` document in `data`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L741`). |
| `400` | None | `Module and documentId are required` | Missing `module` or `documentId` (`L745`). |
| `400` | None | `Approval request not found` / `You do not have permission to approve this transaction` / `<Doc> not found` | Thrown by `ApprovalWorkflowService` and mapped to `400` (`L759`). |
| `401` / `403` | None | Auth failures | Middleware error. |

**9. Complete Flow**
1. Middleware tags `req.body.source = 'books'`; validates JWT and `{ orgId, user, userRole }`.
2. Saves `ApprovalRequest` as `'Approved'`, then updates target module document, `Item` stock / `committedStock` / `StockLedger`, and triggers `PostingEngine.handleEvent` or `LedgerService.postTransaction`.
3. Returns `200`.

```mermaid
sequenceDiagram
    participant M as Books Approver
    participant Ctrl as approveTransaction (L738)
    participant Svc as ApprovalWorkflowService (L275)
    participant DB as MongoDB & GL
    M->>Ctrl: POST /api/v1/books/approvals/approve
    Ctrl->>Svc: approveTransaction(...)
    Svc->>DB: Save ApprovalRequest -> Update doc/stock -> Post GL
    Ctrl-->>M: 200 Transaction approved successfully
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `findOne` -> `save` | `{ orgId, module, entityId: documentId }` | `{ orgId: 1 }`, `{ entityId: 1 }` | None |
| 2 | Target module doc + `items` + `stockledgers` + `ledgerentries`/`journals` | `findById`, `save`, `findByIdAndUpdate`, `create` | `_id: documentId` + GL event | `_id` / `orgId` | None (non-atomic!) |

**11. Side Effects & Dependencies**
- Same stock & GL posting side effects as `API-0048`; plus `req.body.source = 'books'` set at `app.ts:595`.

**12. Security and Performance**
- **High Non-Atomic Mutation (`ApprovalWorkflowService.ts:308-663`):** `ApprovalRequest` saves `'Approved'` prior to doc/stock/GL execution without transaction rollback.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/approvals/approve" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"module":"bills","documentId":"66f1bill...","comments":"Approved against PO"}'
```

**14. Observations**
- **High (`src/core/services/ApprovalWorkflowService.ts:308-663`):** Non-atomic approval execution across `ApprovalRequest`, stock, and GL; also returns `400` on permission failure (`approvalController.ts:759`).

---

### API-0058: Books Reject Transaction (`POST /api/v1/books/approvals/reject`)

**1. Overview**
- **Purpose & Business Use Case:** Books product namespace ke andar pending transaction ko rejection reason ke saath reject karke source document ko `'Draft'` (ya `payments_made` ke liye `'Void'`) par revert karta hai (`API-0049` alias).
- **Method & Full Endpoint:** `POST /api/v1/books/approvals/reject`
- **Module, Handler & Source:** `Core (approval)` | `rejectTransaction` (`src/domains/core/controllers/approvalController.ts:767-793`) | `src/domains/core/routes/approvalRoutes.ts:24` (mount `src/app.ts:608`)
- **Status & Version:** Active (Alias of `API-0049`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` + `loadRbacContext` + `ApprovalWorkflowService.canUserApprove` (`app.ts:608`).
- **Middleware Chain:** Global (`source='books'` injected at `app.ts:595`) -> `verifyCapyngenToken` -> `loadRbacContext` -> `rejectTransaction`.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional | `Bearer <JWT_TOKEN>` | JWT token. |
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-user-id` | No | `6aa797278d301b4735f1d322` | Optional context overrides. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table (`approvalController.ts:772-787`):**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `module` | `string` | Yes | No | None | Truthy check (`L773`) | Module key. |
| `documentId` | `string` | Yes | No | None | Truthy check (`L773`) | Target document ID. |
| `reason` | `string` | Yes | No | None | Non-empty after `.trim()` (`L776`) | Mandatory rejection reason. |

- **Complete Valid JSON Example:** `{"module":"bills","documentId":"66f1bill...","reason":"Missing vendor GSTIN on bill"}`
- **Minimum Valid JSON Example:** `{"module":"bills","documentId":"66f1bill...","reason":"Rejected"}`

**7. Success Response**
- **Status `200 OK` (`L789`):** `{ "success": true, "message": "Transaction rejected successfully", "data": <ApprovalRequest> }`.
- **Field Table:** Updated `ApprovalRequest` fields in `data`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Missing orgId` | `orgId` unresolved (`L770`). |
| `400` | None | `Module and documentId are required` | Missing `module` or `documentId` (`L774`). |
| `400` | None | `Rejection reason is required` | Empty/missing `reason` (`L777`). |
| `400` | None | `Approval request not found` / `You do not have permission to reject this transaction` | Thrown by `ApprovalWorkflowService` and mapped to `400` (`L791`). |
| `401` / `403` | None | Auth failures | Middleware error. |

**9. Complete Flow**
1. Injects `req.body.source = 'books'`; validates token and `reason`.
2. Marks `ApprovalRequest` `'Rejected'` with `rejectionReason` and `'Rejected'` timeline step.
3. Updates target document via switch (`L707-747`) to `status: 'Draft'` (or `'Void'` for `payments_made`) + `approvalStatus: 'Rejected'`.
4. Returns `200`.

```mermaid
sequenceDiagram
    participant M as Books Approver
    participant Ctrl as rejectTransaction (L767)
    participant Svc as ApprovalWorkflowService (L671)
    participant DB as MongoDB
    M->>Ctrl: POST /api/v1/books/approvals/reject
    Ctrl->>Svc: rejectTransaction(...)
    Svc->>DB: Save ApprovalRequest(status:'Rejected')
    Svc->>DB: Revert module doc to Draft/Void + Rejected
    Ctrl-->>M: 200 Transaction rejected successfully
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `approvalrequests` | `findOne` -> `save` | `{ orgId, module, entityId: documentId }` | `{ orgId: 1 }`, `{ entityId: 1 }` | None |
| 2 | Target module collection (`13` switch models) | `findByIdAndUpdate` | `_id: documentId` -> `Draft`/`Void` + `Rejected` | `_id` | None |

**11. Side Effects & Dependencies**
- Mutates `req.body.source = 'books'` via middleware (`app.ts:595`).

**12. Security and Performance**
- Mounted before `L655` Books gate; authorization denial returns `400` instead of `403`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/books/approvals/reject" \
  -H "Authorization: Bearer <JWT_TOKEN>" -H "Content-Type: application/json" \
  -d '{"module":"bills","documentId":"66f1bill...","reason":"Missing vendor GSTIN on bill"}'
```

**14. Observations**
- **Low (`src/domains/core/controllers/approvalController.ts:791`):** Returns HTTP `400` instead of `403` when `canUserApprove` rejects permission.
