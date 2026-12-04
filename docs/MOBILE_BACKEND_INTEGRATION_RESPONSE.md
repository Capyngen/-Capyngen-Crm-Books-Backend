# Backend Integration Specification & Verification Response — Books, Inventory & Billing Mobile Apps

> **Prepared From:** Direct static inspection of `D:\backend\src\` and verified documentation in `D:\backend\docs\`
> **Repository Commit (`HEAD`):** `f5908fae8912706fe906d424f9d38647989eb2f0` (`2026-12-01 11:18:00 +0530`) — `fix(entitlements): resolve tenant origin on cross-origin proxy and sync canonical plan features in /books/me`
> **Note on Gaps:** Any operational/deployment detail outside source code (live staging domain URLs, test account credentials, Postman exports, or roadmap ETA dates) is explicitly marked **`Requires Deployment / DevOps Confirmation`**.

---

## 1. Environment and API Testing Access

| Requirement | Current Codebase Status / Details |
|---|---|
| **API Base URLs (Auth, Books, Inventory, Billing, Upload)** | **Monolith Architecture:** A single Express 5 server (`src/app.ts:111, 790`, default `PORT=5000`) serves Auth, Books (`/api/v1/books/*`), Billing (`/api/v1/billing/*`), Inventory (`/api/v1/inventory/*`), Core RBAC/Orgs (`/api/v1/organizations`, `/api/v1/rbac`), and File Upload (`/api/v1/upload`). <br>• **S3 Upload Host:** Uploaded files go directly to AWS S3 (`multer-s3`, default region `ap-south-1`, bucket `process.env.AWS_S3_BUCKET` fallback `'claveecom'`, `acl: 'public-read'`, returning S3 `file.location` URL at `src/routes/uploadRoutes.ts:12`). <br>• **External Upstream Services:** HRMS Proxy (`HRMS_BACKEND_URL`, default `http://127.0.0.1:3000`) and Orinite Entitlements (`ORINITE_API_BASE`, default `https://api.orinite.com/api/v1`). <br>• **Live Staging Domain / Base URL:** `Requires Deployment / DevOps Confirmation` (CORS allowlist defaults in `app.ts:116-122` reference `https://books.orinite.com`, `*.orinite.com`, `localhost` ports, and `process.env.ALLOWED_ORIGINS`). |
| **Deployed Backend Version & Doc Alignment** | Current workspace documentation (`docs/00-index.md` through `docs/04-coverage-report.md` and 11 files in `docs/apis/*.md`, **1,143 endpoints**) matches commit **`f5908fae8912706fe906d424f9d38647989eb2f0`** 100%. `Requires Deployment / DevOps Confirmation` to confirm staging currently runs commit `f5908fae`. |
| **Postman Collection & Environment Template** | Not currently checked into `D:\backend`. Complete endpoint contracts and `cURL` examples for all **1,143 APIs** exist in `D:\backend\docs\apis\*.md` (a Postman v2.1 collection can be generated from this spec if requested). |
| **Test Workspace & Matrix Users** | `Requires Deployment / DevOps Confirmation` (staging tenant subdomains, owner credentials, and staff accounts for Books-only, Inventory-only, Billing-only, restricted staff, and all-product roles must be provisioned securely in the target database/Orinite workspace). |
| **Testing Expired / Locked Subscriptions & Denied Permissions** | • **Locked/Expired Subscriptions:** Controlled via Orinite SaaS (`ORINITE_API_BASE/platform/entitlements`), which sets `subscription.status` (`'past_due' | 'canceled' | 'none'`), `subscription.locked: true`, or `entitled: false` (HTTP `403`). Cannot be simulated locally unless Orinite state or a test workspace plan is toggled. <br>• **Denied Permissions:** Testable by creating a custom role via `POST /api/v1/rbac/roles` with partial permissions and assigning it to a non-admin employee via `PATCH /api/v1/rbac/users/:id/books-role` (note RBAC middleware bypasses `Admin`/`Owner` — see Section 4). |

---

## 2. Mobile Login and Workspace Flow

### 2.1 Pre-Login Workspace Code vs Post-Login Organization Selection
Both mechanisms are supported in `src/app.ts` and `src/domains/core/controllers/orgController.ts`:
1. **Workspace Subdomain Provided Before Login (Recommended):** If the user enters a workspace code/subdomain first, pass it in `req.body.subdomain` or header `x-subdomain`. In `POST /api/v1/employees/login` (`src/app.ts:218-226, 255-263, 367-375`), `extractSubdomainFromReq` resolves the tenant in `companyprofiles`, and **blocks login with `HTTP 403`** if the authenticated user belongs to a different organization.
2. **Login First -> Discover / Select Organization (`GET /api/v1/organizations`):** If `subdomain` is omitted during `POST /api/v1/employees/login`, authentication succeeds across `HRMS_BACKEND_URL` (or standalone local `companyprofiles`/`employees` lookup) and returns `user.company`. Mobile can then call **`GET /api/v1/organizations`** (`orgRoutes.ts:9` -> `orgController.ts:56-161`) to list all organizations mapped to the user across `UserOrganization`, `employees.companyId`, `companyprofiles`, and `Organization`.

### 2.2 Recommended App Launch Sequence (Native Flutter Apps)
1. **Login:** `POST /api/v1/employees/login` (`{ email, password, subdomain? }` + optional `x-subdomain`).
2. *(Optional multi-org switcher)* **List Orgs:** `GET /api/v1/organizations` (`Authorization: Bearer <JWT_TOKEN>`).
3. **Check App Entitlement (`Orinite`):** `GET /api/v1/workspace/entitlements` (or `/api/me/workspace`) with **`x-subdomain`** + **`x-product`** (`books` | `inventory` | `billing`).
4. **Bootstrap Unified Finance Plan & Modules:** `GET /api/v1/books/me` with `Authorization: Bearer <JWT_TOKEN>`, `x-org-id`, `x-subdomain`, and `x-app-target`.
5. **Read Authoritative User Role & Permissions:** Extract `isAdmin`, `role`, and `rolePermissions` for the active organization from **`GET /api/v1/organizations`** (`orgController.ts:118-130`). *(Do NOT trust `role` from `/books/me`; see Section 8.)*

### 2.3 Required Headers for Native Mobile Apps (Without `Origin` / `Referer`)
Because native iOS/Android HTTP clients do not send browser `Origin` or `Referer` headers, each Flutter app **MUST** send the following headers on requests:

| Header | Required | Values / Notes | Why Backend Needs It (`Source:Line`) |
|---|---|---|---|
| `Authorization` | Yes (all protected routes) | `Bearer <JWT_TOKEN>` | Verified by `verifyCapyngenToken` (`hrmsAuth.ts:9-11`). Preferred over cookies for mobile. |
| `x-subdomain` | **Yes** (Production / Multi-Tenant) | Tenant workspace slug (e.g. `acme`). Reserved strings (`www`, `api`, `admin`, `app`, `localhost`, `books`, `billing`, `inventory`) are ignored. | Used by `resolveHost` (`entitlements.ts:111-118`) and tenant replay protection in `verifyCapyngenToken` (`hrmsAuth.ts:74-105`). |
| `x-product` | **Yes** | Books app: `books` (or `accounts`) <br>Billing app: `billing` <br>Inventory app: `inventory` | Used by `resolveHost` (`entitlements.ts:112-117`) to synthesize `<subdomain>.<product>.orinite.com` when browser `Origin` is absent, and by `/books/me` (`app.ts:523`). |
| `x-app-target` | **Yes** (set same as `x-product`) | `books` \| `billing` \| `inventory` | Used by `/books/me` (`app.ts:523`), `resolveHost` fallback (`entitlements.ts:112`), and global `req.body.source` injector (`app.ts:588-596`). |
| `x-org-id` (or `x-company-id`) | **Yes** (especially `/books/me` & shared routes) | `<24-hex ObjectId>` from `user.company._id` | Required by `/api/v1/books/me` (`app.ts:486`), `loadRbacContext` (`rbacMiddleware.ts:41`), and fallback tenant resolution (`tenantFilter.ts:21-23`). |
| `Content-Type` | Yes for JSON bodies | `application/json` (`multipart/form-data` for `/api/v1/upload`) | Standard Express body parsing (`app.ts:579`). |

- **Is `x-subdomain` alone sufficient?** **No.** In `src/core/middlewares/entitlements.ts:111-118`, when `Origin`/`Referer` and tenant `Host` are absent, `resolveHost()` builds `${x-subdomain}.${productSegment}.orinite.com` where `productSegment` defaults to **`'books'`** if `x-product` and `x-app-target` are missing. Without `x-product`/`x-app-target`, the Inventory and Billing apps would check `books` entitlements instead of `inventory` or `billing`!

### 2.4 Authoritative Organization ID & Validation
- **Authoritative Field:** `user.company._id` (same as `user.company.id` / `companyprofiles._id`).
- **Validation Against Authenticated User:**
  - On JWT-protected routes, `verifyCapyngenToken` (`hrmsAuth.ts:25-105`) decodes the token, finds the user in `employees`, sets `req.org._id` from `employeeDoc.companyId || employeeDoc.orgId || decoded.companyId || decoded.orgId` (**ignoring spoofed `x-org-id` when `verifyCapyngenToken` runs**), and if `x-subdomain` is present, confirms `companyprofiles.findOne({ subdomain })._id === req.org._id` (`403` on mismatch).
  - **Upstream Proxy Login Note (`app.ts:229-265`):** When `HRMS_BACKEND_URL` is reachable (`status < 500`), `/api/v1/employees/login` forwards `req.body` as-is (`{ email, password }`) to upstream HRMS. Upstream behavior is external to `D:\backend` (`NOT VERIFIED`).

### 2.5 Success & Failure JSON Examples

**A. Login Success (`POST /api/v1/employees/login` — Standalone DB Mode, `app.ts:408-416`):**
*(Note: Mounted before `apiContract`, so response is NOT wrapped in `data` envelope; `token` and `user` appear at both root and `data`.)*
```json
{
  "success": true,
  "token": "<JWT_TOKEN>",
  "user": {
    "_id": "671a00000000000000000010",
    "id": "671a00000000000000000010",
    "email": "user@example.com",
    "firstName": "Acme",
    "lastName": "Admin",
    "role": "Admin",
    "isWorkspaceOwner": true,
    "isAdmin": true,
    "company": {
      "_id": "66f100000000000000000001",
      "id": "66f100000000000000000001",
      "name": "Acme Corp",
      "companyName": "Acme Corp",
      "subdomain": "acme"
    }
  },
  "data": {
    "token": "<JWT_TOKEN>",
    "user": { "...": "identical user object" }
  }
}
```
*(In upstream HRMS Proxy mode, `app.ts:237-265` forwards upstream JSON and injects `token` at top level `data.token` if present in `Set-Cookie`.)*

**B. Login Failures (`app.ts:258, 272, 363, 370`):**
- `400 Bad Request`: `{ "success": false, "message": "Email or Mobile is required" }`
- `401 Unauthorized`: `{ "success": false, "message": "User not found in Capyngen Ecosystem" }`
- `403 Forbidden` (Subdomain mismatch):
```json
{
  "success": false,
  "message": "Access Denied: Your account is not authorized for workspace \"Acme Corp\". Please log in at your assigned organization URL."
}
```

**C. Organization Discovery (`GET /api/v1/organizations` — wrapped by `apiContract`, `orgController.ts:156`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f100000000000000000001",
      "id": "66f100000000000000000001",
      "name": "Acme Corp",
      "companyName": "Acme Corp",
      "country": "India",
      "currency": "INR",
      "isAdmin": true,
      "role": "Admin",
      "rolePermissions": {},
      "status": "Active"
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

**D. Workspace Discovery (`GET /api/v1/workspace/entitlements` — mounted before `apiContract`, `app.ts:477-482`):**
```json
{
  "success": true,
  "data": {
    "company": {
      "id": "66f100000000000000000001",
      "name": "Acme Corp",
      "subdomain": "acme",
      "status": "Active"
    },
    "subscription": {
      "status": "active",
      "planName": "Enterprise",
      "planType": "All",
      "expiresAt": "2027-01-01T00:00:00.000Z",
      "locked": false
    },
    "products": ["accounts", "billing", "inventory"],
    "product": "inventory",
    "entitled": true,
    "modules": ["all"],
    "features": ["all"]
  }
}
```
- **Failure (`403` / `404` / `503`):**
  - `404`: `{ "success": false, "message": "Workspace not found" }`
  - `403`: `{ "success": false, "message": "Not available on your plan", "subscription": { ... } }`
  - `503`: `{ "success": false, "message": "Service unavailable" }`

---

## 3. Token and Session Lifecycle

| Item | Verified Backend Behavior (`Source:Line`) |
|---|---|
| **Canonical Token & Object Paths** | **Token:** `response.token` (and `response.data.token` in standalone mode). <br>**User:** `response.user` (and `response.data.user`). <br>**Company / Org:** `response.user.company._id` (same as `.id`). Standalone JWT payload claims (`app.ts:379-388`): `_id`, `id`, `email`, `role`, `orgId`, `companyId`, `isWorkspaceOwner`, `isAdmin`. |
| **Bearer vs Cookies** | **`Authorization: Bearer <JWT_TOKEN>` is sufficient** for all native `D:\backend` routes. `verifyCapyngenToken` (`hrmsAuth.ts:9-17`) checks `Authorization: Bearer` first, and only reads `accessToken_hrms` / `accessToken` cookies if `Authorization` is missing. <br>**Cookie-forwarding routes:** Passthrough HRMS proxies (`app.ts:424-426`: `/api/v1/employees/*`, `/api/v1/superadmin/public/*`, `/api/v1/subscribe/*`) forward both `Authorization` and `Cookie` headers to `HRMS_BACKEND_URL` (`NOT VERIFIED` if any upstream HRMS route enforces cookies strictly). |
| **Token Expiry & Refresh** | • **Standalone JWT Expiry:** `7d` (`expiresIn: '7d'`, `app.ts:390, 441`). Upstream HRMS expiry: `NOT VERIFIED` (controlled by `HRMS_BACKEND_URL`). <br>• **Refresh Token Endpoint:** **None.** There is no refresh-token endpoint in `D:\backend`. When the token expires (`HTTP 401: Invalid or Expired Capyngen Session`), the mobile app must force re-login via `POST /api/v1/employees/login`. |
| **Logout / Revocation & Device Limits** | **No local `/logout`, token blacklist, or device-session limit exists in `D:\backend`.** Tokens are stateless JWTs. Any `/api/v1/employees/logout` call proxies to external `HRMS_BACKEND_URL` (`NOT VERIFIED`). |
| **Cross-App Logout Impact** | Because local APIs validate stateless JWTs (`hrmsAuth.ts:25-55`) with no DB session/revocation table, clearing storage / logging out in one app (`Books`) does **NOT** invalidate active tokens in `Inventory` or `Billing`. |
| **Shared Sign-In Across the 3 Apps** | Each independently installable Flutter app will normally sign in independently unless OS-level shared storage (iOS Keychain Access Group / Android SharedUserId) is configured; however, **the backend accepts the same JWT across Books, Billing, and Inventory** as long as each app passes its own `x-product` / `x-app-target` header for the tenant. |

---

## 4. Product Access and User Permissions

### 4.1 Canonical Product Identifiers (`accounts` vs `books`)
- In Orinite entitlements & `entitlements.ts:59-77, 248-250`:
  - **`accounts`** = **Books** (`normalizeEntitlementProduct('books') -> 'accounts'`; `normalizeHostProductSegment('accounts') -> 'books'`)
  - **`billing`** = Billing
  - **`inventory`** = Inventory
  - Other ecosystem keys: `sales` (`crm`), `hrms`.
- In RBAC role `permissions` JSON (`Role.permissions`), nested app namespaces use **`books`**, **`billing`**, **`inventory`** (`permissionMiddleware.ts:23`). Mobile apps should map `accounts <-> books` identically as the web frontend does (`Books`, `Billing`, `Inventory`).

### 4.2 Authoritative Endpoints & `/books/me` Warning
1. **Product Entitlements & Subscription State:** `GET /api/v1/workspace/entitlements` (single current product via `x-product`) + `GET /api/v1/books/me` (merged Finance entitlements across `accounts`, `billing`, `inventory` via `getMergedFinanceEntitlements`).
2. **User Role & Effective Permissions:** **`GET /api/v1/organizations`** (protected by `verifyCapyngenToken` + `loadRbacContext`). Read `isAdmin`, `role`, and `rolePermissions` from the matching org object. *(Warning: Do NOT rely on `role` returned by `/api/v1/books/me` — `app.ts:484` mounts it without `verifyCapyngenToken`, so `app.ts:564` falls back to `'Admin'`!)*

### 4.3 Evaluation Rules (`entitled`, `accessLocked`, `status`, `products`, `modules`, `features`)
- **Subscription `status` enum (`entitlements.ts:12`):** `'trialing' | 'active' | 'past_due' | 'canceled' | 'none'`.
- **Gate 1 — `requireEntitlement` (`entitlements.ts:280-325`):** Calls Orinite (`30s` memory cache; `15m` stale fallback). Passes if `status === 200 && data.entitled === true`. Fails with `404` (`Workspace not found`), `403` (`Not available on your plan`), or `503`.
- **Gate 2 — `/api/v1/books/me` Merge (`app.ts:526-566`):**
  - If Orinite returns `200 && entitled`: populates `subscription.accessLocked = Boolean(merged.current.subscription?.locked)`, `subscription.activeProducts = merged.products`, `plan.modules = merged.modules`, `plan.featureKeys = merged.features`.
  - If Orinite returns `403`: **still returns `HTTP 200`**, with `subscription.accessLocked = true`, `plan.modules = []`, `plan.featureKeys = []`.
- **Gate 3 — Route-Level `requireFeature(featureKey)` (`hrmsAuth.ts:150-261`):**
  - Checks `req.tenant.features` (`'*'`, `'all'`, or alias match in `FEATURE_KEY_EQUIVALENTS` at `L134-148`).
  - **Important Backend Bypasses (`hrmsAuth.ts:153, 174, 185-190, 214, 243`):** `NODE_ENV === 'development'`, roles `['admin', 'owner', 'superadmin', 'super_admin', 'hradmin', 'hr_admin']`, `Enterprise` tier/plan, and companies with `accountStatus === 'Active'` (when subscription/plan doc is missing) currently bypass `requireFeature`!
- **Gate 4 — RBAC `requirePermission(module, action)` (`permissionMiddleware.ts:4-41`, `rbacMiddleware.ts:39-86`):**
  - If `UserOrganization.isAdmin === true` OR `user.role === 'Admin' | 'Owner'` -> `isAdmin = true` -> bypasses all RBAC checks.
  - Otherwise checks `(permissions['books'] || permissions)[module]`: passes if boolean `true`, `.full === true`, `[action] === true`, or nested `{ view | create | edit | full === true }`. Missing keys deny with `403 Forbidden: Missing <module>.<action> permission`.
  - **Mobile Combining Rule:** Effective access = `(!subscription?.accessLocked) && entitled && activeProducts.includes(appProduct) && (featureKeys.includes('all') || featureKeys.includes(requiredFeatureKey)) && (isAdmin || rolePermissionAllows(module, action))`. *(Note: On `requireFeature` / RBAC gaps in legacy Books/Billing/Inventory routes, UI enforcement by mobile is essential.)*

### 4.4 Response Examples by Access State

**A. Allowed Access (`GET /api/v1/books/me`, `200 OK`):**
```json
{
  "success": true,
  "data": {
    "subscription": {
      "status": "active",
      "accessLocked": false,
      "activeProducts": ["accounts", "billing", "inventory"]
    },
    "plan": {
      "name": "Enterprise",
      "modules": ["all"],
      "featureKeys": ["all"]
    },
    "role": "Admin",
    "entitlements": {
      "company": { "id": "66f1...", "name": "Acme Corp", "subdomain": "acme", "status": "Active" },
      "subscription": { "status": "active", "planName": "Enterprise", "planType": "All", "expiresAt": "2027-01-01", "locked": false },
      "products": ["accounts", "billing", "inventory"],
      "product": "accounts",
      "entitled": true,
      "modules": ["all"],
      "features": ["all"]
    }
  }
}
```

**B. Restricted Staff (`GET /api/v1/organizations`, `200 OK`, combined with `403` on protected RBAC endpoints):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "66f100000000000000000001",
      "name": "Acme Corp",
      "isAdmin": false,
      "role": "Sales Staff",
      "rolePermissions": {
        "books": {
          "sales": { "view": true, "create": true, "edit": false }
        }
      },
      "status": "Active"
    }
  ]
}
```
And if this staff user calls a guarded RBAC route (e.g. `GET /api/v1/rbac/roles`):
```json
{ "success": false, "message": "Forbidden: Missing settings.roles permission", "data": null }
```

**C. Missing Product Subscription (e.g. Inventory app called for Books+Billing tenant):**
- `GET /api/v1/workspace/entitlements` (with `x-product: inventory`): **`HTTP 403`**
```json
{
  "success": false,
  "message": "Not available on your plan",
  "subscription": { "status": "active", "planName": "Growth", "planType": "Custom", "expiresAt": "2027-01-01", "locked": false }
}
```
- `GET /api/v1/books/me` (called with `x-app-target: books`): returns `activeProducts: ["accounts", "billing"]` (`"inventory"` absent).

**D. Locked / Expired Subscription:**
- Any route behind `requireEntitlement`: **`HTTP 403`** `{ "success": false, "message": "Not available on your plan", "subscription": { "status": "past_due", "locked": true, ... } }`.
- `/api/v1/books/me`: **`HTTP 200`** with `subscription.accessLocked: true`, `plan.modules: []`, `plan.featureKeys: []`. **Clients MUST block UI access whenever `accessLocked === true`.**

### 4.5 How Permission Changes Take Effect
- **RBAC Role / Permission Changes:** Take effect **immediately on the next API request** (no re-login needed), because `loadRbacContext` (`rbacMiddleware.ts:59`) queries `UserOrganization.populate('roleId')` fresh per request. *(Exception: if a user's `employees.role` string changed from `'Admin'` to `'Employee'`, `UserOrganization` + `employees` are also checked live in `verifyCapyngenToken` / `loadRbacContext`.)*
- **Subscription / Plan Entitlement Changes:** Cached in memory in `entitlements.ts:35, 177` for **`30 seconds`** (`TTL_MS = 30_000`). Mobile apps should refresh `/api/v1/organizations` + `/api/v1/books/me` on app launch and foreground resume.

---

## 5. Data Ownership and Cross-App Workflows

| Resource / Workflow | Verified Backend Behavior |
|---|---|
| **Customers, Vendors & Items** | **100% Shared Collections across Books, Billing & Inventory** using the same MongoDB `_id`: <br>• Customers: `billing/models/Customer.ts` (`clientaccounts` / `customers`), shared via `billing/controllers/customerController.ts` across all 3 apps. <br>• Items: `inventory/models/Item.ts` (`products`), shared across Books, Billing, and Inventory. <br>• Vendors: `inventory/models/Vendor.ts` (`vendors`), shared across Books & Inventory. <br>• **Source Tagging (`app.ts:584-602`):** Middleware sets `req.body.source` (`'books'` \| `'billing'` \| `'inventory'`) on writes when absent, **without partitioning reads** (`buildTenantFilter` returns all org records regardless of `source`). |
| **Invoices & Payments** | **Same Collections & Controllers.** `/api/v1/books/sales/invoices` and `/api/v1/billing{/sales}/invoices` mount the exact same `invoiceRoutes` (`billing/controllers/invoiceController.ts`). Payments (`/api/v1/books/sales/payments-received` & `/api/v1/billing/payments`) share `paymentReceivedRoutes`. <br>• **Partial Payments:** Supported via `invoices: [{ invoice, amountApplied }]` updating `Invoice.amountPaid` & `Invoice.balanceDue` -> `'Open' | 'PartiallyPaid' | 'Paid'`. Overpayments remain unallocated unless assigned; credit notes support ACID auto-allocation (`POST .../credit-notes/:id/auto-allocate`). <br>• **Cancellation / Delete:** Deleting/voiding updates/removes the single shared record across both apps. |
| **Inventory Orders & Invoices** | Quotes (`quotes`), Sales Orders (`salesorders`), Purchase Orders (`purchaseorders`), and Bills (`bills`) are shared collections. <br>• **Recommended Ownership:** Quotes, Sales Orders, Invoices, and Credit Notes created/edited in Books or Billing are immediately visible in Inventory via shared `_id`. Warehouse Execution (`FulfillmentOrder`, `MoveOrder`, `Putaway`, `Package`, `Shipment`, `PurchaseReceive`, `SalesReturn`) is owned by Inventory and references `salesOrderId` / `purchaseOrderId` / `invoiceId`. |
| **Stock Movements (Reserve / Deduct / Reverse)** | • **Reserve (`committedStock += qty`):** `POST .../quotes/:id/convert-to-sales-order`, confirmed Sales Orders, or ERP v3 `StockReservation` (`ACTIVE`). <br>• **Deduct:** `POST .../sales-orders/:id/convert-to-delivery-challan` (deducts `stock` / `currentStock` / `stockQuantity`, releases `committedStock`), `InventoryAdjustment`, `TransferOrder` dispatch (source warehouse minus -> in-transit), `WorkOrder` complete (deducts BOM components), `FulfillmentOrder` / `Package` / `Shipment`. <br>• **Add / Restock:** `POST .../purchase-orders/:id/convert-to-receive` (`stockOnHand += qty`), `Putaway` complete (moves stock to `STORAGE_BINS` making ATP active + writes `StockLedger`), `Bill` create (`EVENTS.BILL_CREATED` -> `stockListeners.ts:19-30` increments `currentStock`), `TransferOrder` receive, `SalesReturn` (RMA) restock. <br>• **Partial Fulfillment & Partial Receiving:** `POST .../sales-orders/:id/fulfill` runs in a MongoDB ACID transaction (`SalesOrderFulfillmentService.ts:15-98`) updating `quantityFulfilled` and auto-creating a Draft Backorder (`SO-XXXXX-BO`) for remaining units. PO Receiving supports GRN + Putaway bin slotting (`PARTIALLY_RECEIVED` -> `RECEIVED`). |
| **Accounting Entries (`PostingEngine` & `journalListeners.ts`)** | • **Books/Billing Triggers:** Customer Opening Balance (`CUSTOMER_OPENING_BALANCE`), Invoice Approved/Created (`INVOICE_APPROVED` / `EVENTS.INVOICE_CREATED` -> AR Dr / Sales & Tax Cr), Payment Received (`PAYMENT_RECEIVED` -> Bank Dr / AR Cr), Credit Note Approved (`CREDIT_NOTE_APPROVED` -> Revenue & Tax Dr / AR Cr). <br>• **Inventory/Procurement Triggers:** Delivery Challan Issued (`DELIVERY_CHALLAN_ISSUED` -> COGS Dr / Inventory Asset Cr), Bill Approved/Created (`BILL_APPROVED` / `EVENTS.BILL_CREATED` -> Inventory/Expense Dr / AP Cr; *Gap: `PO -> convertToBill` skips `BILL_APPROVED`*), Payment Made (`PAYMENT_MADE` -> AP Dr / Bank & TDS Cr), Vendor Credit (`VENDOR_CREDIT_APPROVED`), Transfer Dispatch/Receive, Landed Cost (`LANDED_COST_APPLIED`), Cycle Count / Adjustment (`INVENTORY_ADJUSTMENT`), Work Order Complete (Finished Goods & Scrap Dr / Raw Material & 12% Overhead Cr), RMA Return (`SalesReturn` + `CreditNote`). |
| **Subscriptions** | `/api/v1/billing/subscriptions` & `/api/v1/billing/sales/subscriptions` store `RecurringInvoice` schedules (`recurringInvoiceController.ts`). <br>• **IMPORTANT GAP (`02a-inventory-verification.md:690`):** Backend has **ZERO cron jobs, background workers, `setInterval` timers, or job queues (`bull`/`node-cron`)**. Recurring invoices do **not** automatically spawn child invoices or auto-trigger gateway charges on a schedule inside `D:\backend`. Inbound webhooks (`/api/v1/billing/events/inbound/*` and `/api/v1/integration/*`) handle event-driven creation (`Expense`, `Draft Quote`, `Journal`, `LifecycleEvent`). Outbound `/api/v1/billing/events/emit` saves local logs only (no live HTTP dispatch except `/test-ping`). |
| **Existing Production Data** | Accessible across all 3 namespaces (`books`, `billing`, `inventory`) with **zero data migration required**, because `buildTenantFilter` scopes by `orgId` / `companyId` / `tenantId` (`ObjectId` or `string`) and never filters out records by `source`. *(Note: Legacy documents completely lacking `orgId`/`companyId`/`tenantId` will not match tenant-scoped queries unless backfilled.)* |
| **Shared `/api/v1/erp/*` Operations** | **DO NOT use `/api/v1/erp/*` in mobile production builds yet.** All 10 routes in `src/routes/erpV3Routes.ts` (`app.ts:627`) are currently **unauthenticated**, fall back to a hardcoded default `orgId` when `x-org-id` is missing, accept spoofed `approverUserId`/`witnessUserIds`, and execute non-transactional writes across stock & GL. Mobile apps should use the authenticated `/api/v1/books/*` / `/billing/*` / `/inventory/*` workflows until `/api/v1/erp/*` is hardened with JWT auth and ACID sessions. |

---

## 6. Endpoint Readiness and Preferred Routes

### 6.1 Preferred Namespace Strategy (`/books/*` vs `/inventory/*` vs `/billing/*`)
- **Current Deployed Security Reality (`app.ts:655-656, 757-777, 760`):**
  - `/api/v1/books/*` passes `requireEntitlement` + `verifyCapyngenToken` + `requireBooksSubscription` (+ `requireFeature` on core routes).
  - `/api/v1/billing/*` passes `requireEntitlement` + `verifyCapyngenToken` **EXCEPT `/api/v1/billing/sales-orders*`** (`app.ts:760`), which omits `verifyCapyngenToken`!
  - `/api/v1/inventory/*` (260 of 264 routes — everything except `/api/v1/inventory/documents`) currently passes `requireEntitlement` **WITHOUT `verifyCapyngenToken`**, and falls back to `x-org-id` / `{}` in `buildTenantFilter`!
- **Recommendation for 3 Separate Mobile Apps:**
  - **Target Architecture (once Section 8 middleware fixes are deployed):** Each app calls its own product namespace (`books` -> `/api/v1/books/*`, `billing` -> `/api/v1/billing/*`, `inventory` -> `/api/v1/inventory/*`) with matching `x-product` & `x-app-target`.
  - **Immediate Interim Safeguard:** For shared resources where `/books/*` is already JWT-protected and `/inventory/*` is not (Items, Customers, Vendors, POs, Sales Orders, Delivery Challans, Adjustments), either patch `app.ts:656, 760` before mobile staging release OR route Books/Billing shared calls via `/books/*` & `/billing/*` (except `/billing/sales-orders*` until patched).

### 6.2 Core Mobile Endpoint Status Matrix

| Product / Feature | Preferred Path | Status | Alias / Alternate Path | Auth & Required Key (`Code Verified`) | Staging Tested | Notes |
|---|---|---|---|---|---|---|
| Auth Login | `POST /api/v1/employees/login` | Working | None | Public (validates `x-subdomain`) | `Requires Staging` | Proxies HRMS; standalone fallback skips password check (`app.ts:266`). |
| Workspace Entitlement | `GET /api/v1/workspace/entitlements` | Working | `GET /api/me/workspace` | `requireEntitlement` | `Requires Staging` | Send `x-subdomain` + `x-product`. |
| Unified Bootstrap | `GET /api/v1/books/me` | Working | `GET /v1/books/me` | `x-org-id` header (No JWT!) | `Requires Staging` | Returns `200` even when `accessLocked: true`; ignore `role` field. |
| Org List & Permissions | `GET /api/v1/organizations` | Working | None | `verifyCapyngenToken` + `loadRbacContext` | `Requires Staging` | Authoritative `isAdmin`, `role`, `rolePermissions`. |
| Approvals Workflow | `GET/POST /api/v1/approvals/*` | Working | `/api/v1/books/approvals/*` | `verifyCapyngenToken` + `loadRbacContext` | `Requires Staging` | `PUT /rules/:module` lacks admin-only check (`approvalController.ts`). |
| File Upload (S3) | `POST /api/v1/upload` | Working | None | `verifyCapyngenToken` | `Requires Staging` | Field `file`; no size/type validation in Multer. |
| **Books** Dashboard | `GET /api/v1/books/dashboard/*` | Working | `/api/v1/inventory/dashboard/*` | Books Gate | `Requires Staging` | Sub-routes in `dashboardRoutes.ts`. |
| **Books** Customers | `CRUD /api/v1/books/sales/customers` | Working | `/books/customers`, `/billing/customers`, `/inventory/customers` | `accounts-sales-customers` / `billing-sales-customers` | `Requires Staging` | Shared model; `GET /customers/:id/portal-link` uses legacy unsigned token (`customerController.ts:524`). |
| **Books/Inv** Items | `CRUD /api/v1/books/items` | Working | `/api/v1/inventory/items`, `/api/v1/billing/items` | `accounts-items-directory` (Books) | `Requires Staging` | `products` collection. |
| **Books/Billing** Quotes | `CRUD /api/v1/books/sales/quotes` | Working | `/billing{/sales}/quotes` | `accounts-sales-quotes` (Books) | `Requires Staging` | Supports convert-to-SO & convert-to-invoice (`findById` lacks org filter). |
| **All** Sales Orders | `CRUD /api/v1/books/sales/sales-orders` | Working | `/billing{/sales}/sales-orders`, `/inventory/sales/sales-orders` | `accounts-sales-sales-orders` (Books only; **missing JWT on Billing/Inv**) | `Requires Staging` | Supports ACID `/fulfill` backorder + convert-to-DC/Invoice. |
| **Books/Billing** Invoices | `CRUD /api/v1/books/sales/invoices` | Working | `/billing{/sales}/invoices` | `accounts-sales-invoices` (Books) | `Requires Staging` | No server-side PDF binary endpoint. |
| **Books/Billing** Payments | `CRUD /api/v1/books/sales/payments-received` | Working | `/billing/payments` | `accounts-sales-payments-received` (Books) | `Requires Staging` | Updates `balanceDue` & posts `PAYMENT_RECEIVED` GL. |
| **Books/Billing** Credit Notes | `CRUD /api/v1/books/sales/credit-notes` | Working | `/billing/sales/credit-notes` | `accounts-sales-credit-notes` (Books) | `Requires Staging` | Includes ACID `/auto-allocate`. |
| **Billing** Catalog & Subs | `/api/v1/billing/{plans,addons,coupons,subscriptions}` | Working (Manual) | `/books/sales/recurring-invoices` | `verifyCapyngenToken` (Books gate for `recurring-invoices`) | `Requires Staging` | No auto-renewal cron scheduler in backend. |
| **Books/Inv** Vendors & POs | `/api/v1/books/purchases/{vendors,purchase-orders}` | Working | `/inventory/{vendors,purchases/purchase-orders}` | `accounts-purchases-vendors` / `purchase-orders` (Books; **missing JWT on Inv**) | `Requires Staging` | Supports approval (`<= 50k` auto), convert-to-receive & convert-to-bill. |
| **Books/Inv** Bills & Pay Made | `/api/v1/books/purchases/{bills,payments-made}` | Working | None | `accounts-purchases-{bills,payments-made}` | `Requires Staging` | `PO -> convertToBill` skips `BILL_APPROVED` GL. |
| **Inventory** WMS (Wh, Putaway, Move, Fulfill, Package, Ship, Receive, Returns) | `/api/v1/inventory/{warehouses,putaways,move-orders,fulfillment-orders,packages,shipments,purchase-receives,returns}` | Working (Auth Gap!) | `/api/v1/books/inventory/*` (for Warehouses, Transfer, Package, Ship, LandedCost, CycleCount, MRP, WorkOrders, AI) | **Missing `verifyCapyngenToken` on `/api/v1/inventory/*`**; Books aliases have Books Gate | `Requires Staging` | Putaway/Move/Fulfillment/PurchaseReceive ONLY mounted under `/api/v1/inventory/*` (and `sales/returns` also at `/books/inventory/sales/returns`). |
| **Banking Feeds / Rules / Transfers / Opening Bal** | `/api/v1/books/banking/{feeds,transactions,rules,transfers}`, `/accountant/opening-balances` | **Stub** | `/api/v1/books/banking-rules` | Books Gate | `Requires Staging` | Inline static stubs (`app.ts:706-710`). **Real DB endpoints:** `/api/v1/books/banking/accounts/*` & `/api/v1/books/reconciliation/*`. |
| **Billing Zoho Payments & Quick Guides** | `/api/v1/billing/apps/zoho-payments`, `/api/v1/*/quick-guide` | **Stub** | None | Mixed | `Requires Staging` | Static JSON (`app.ts:753-754, 778-779`). No live payment gateway SDK exists. |
| **Reports (Books, Billing, Inventory)** | `/api/v1/{books,billing,inventory}/reports/*` | Working (except root stub & 6 shadows) | None | Books Gate / JWT (`books`,`billing`); **No JWT on `/inventory/reports`** | `Requires Staging` | `GET /api/v1/books/reports` root is a stub; `/billing/reports/*` shadows 6 Books reports (`Section 6.3`). |
| **ERP v3 Unified** | `/api/v1/erp/*` | Pending Security Hardening | None | **Unauthenticated (`x-org-id` fallback)** | `Requires Staging` | `OFFLINE_SCAN_SYNC` is a stub; missing ACID sessions & auth. |

### 6.3 The 18 Unreachable / Shadowed APIs (`unmounted-and-shadowed.md`) & Reachable Replacements

| API ID(s) | Unreachable Declaration | Why Unreachable | Reachable Replacement / Action |
|---|---|---|---|
| `API-0375`–`0379` | `GET/POST/PUT/DELETE /api/v1/books/accounts` (`app.ts:694`) | Shadowed by `app.ts:693` (same router already mounted at `/api/v1/books/accounts`) | Use `GET/POST/PUT/DELETE /api/v1/books/chart-of-accounts` (or `/api/v1/books/accounts`, served by `L693`). |
| `API-0440`–`0444` | `GET/POST /api/v1/books/reconciliation` & subpaths (`app.ts:705` second path in `['/api/v1/books/banking/reconciliation', '/api/v1/books/reconciliation']`) | Shadowed by `app.ts:703` | Use `/api/v1/books/reconciliation/*` (`L703`) or `/api/v1/books/banking/reconciliation/*` (`L705`, which IS reachable). |
| `API-0814, 0815, 0838, 0865, 0869, 0870` | `reportsRoutes` handlers on `GET /api/v1/billing/reports/{drilldown,profit-and-loss,cash-flow,expenses-by-category,project-summary,timesheet-profitability}` (`app.ts:752` 2nd router) | Shadowed by `billingReportsRoutes` (1st router in `app.ts:752`) | Those 6 paths are actively served by **`billingReportsController`**! For Books ledger versions, call `/api/v1/books/reports/*`. |
| `API-1142` | `GET (Unmounted) /debug-categories` (`debugRoutes.ts`) | Router file is never imported/mounted in `app.ts` | None (internal dev snippet only; do not call). |
| `API-1143` | `GET (Unmounted) /whoami` (`whoami.ts`) | Router file is never imported/mounted in `app.ts` | Use `GET /api/v1/books/debug-me` (with Bearer JWT) or `GET /api/v1/organizations`. |

### 6.4 Alias Differences Summary
- `/api/v1/books/*` sets `req.body.source = 'books'` and enforces `verifyCapyngenToken` + `requireBooksSubscription`.
- `/api/v1/billing/*` sets `req.body.source = 'billing'` and enforces `verifyCapyngenToken` (except `/billing/sales-orders*`).
- `/api/v1/inventory/*` sets `req.body.source = 'inventory'` and currently **omits `verifyCapyngenToken`** (except `/inventory/documents`).
- **Pending Features & Availability Dates:** `Requires Product / Backend Roadmap Confirmation` (automated subscription cron billing, live payment gateway SDK checkout, live bank feed aggregation, and backend security fixes have no timeline committed in code).

---

## 7. Request, Response and Transaction Contracts

- **Standard Envelope (`apiContract.ts:4-38`, `apiResponse.ts:25-34`):**
  - Success (for routes after `app.ts:580`):
    ```json
    {
      "success": true,
      "message": "Request successful",
      "data": { "...": "..." },
      "meta": { "page": 1, "limit": 25, "totalCount": 120, "totalPages": 5 }
    }
    ```
  - Error (`errorHandler.ts:3-12`):
    ```json
    { "success": false, "message": "<human-readable error message>", "stack": null }
    ```
  - **No stable numeric/string `errorCode` or `fieldErrors` map** is returned consistently; validation errors return HTTP `400` or `500` with descriptive `message` strings.
- **Pagination, Search, Filter & Sort (`apiResponse.ts:3-23`, `apiContract.ts:23-27`):**
  - Query params: `page` (default `1`), `limit` (default `25`, max `100`).
  - `meta` (`{ page, limit, totalCount, totalPages }`) is added automatically when a controller passes an Array (`res.json(arr)` or `res.json({ data: arr })`) through `apiContract`. *Note:* Endpoints returning nested objects inside `data` (not arrays) omit `meta`. Controller-specific filters/sorts (`status`, `search`, `startDate`, `endDate`, `warehouseId`) are documented per endpoint in `D:\backend\docs\apis\*.md`.
- **Dates, Timezones, Money & Quantities:**
  - Dates serialize as ISO-8601 UTC strings; org timezone is metadata on `Organization.timeZone` / `companyprofiles`.
  - Monetary values use JS `Number` (two-decimal rounding in GL `toFixed2`, **no decimal-string or minor-unit integer format**). Tenant default currency is stored on `companyprofiles.currency` / `Organization.currency` (e.g. `'INR'`); transaction documents carry optional `currency` & `exchangeRate`. Quantities are `Number`.
- **File Uploads & Authenticated PDF/Document Downloads:**
  - Upload: `POST /api/v1/upload` (`verifyCapyngenToken`, `multipart/form-data`, field **`file`**). Returns `{ success: true, message: "Request successful", data: { url: "https://<bucket>.s3...amazonaws.com/attachments/..." } }`. **No max file size or MIME `fileFilter` is configured in `src/core/middlewares/upload.ts`.**
  - PDF Downloads: **No backend PDF generation route exists** (`D:\backend\src` has zero PDF rendering routes; `/documents` endpoints store metadata/URLs only). Only Payroll exports (`/bank-file`, `/compliance/epf-ecr`, `/compliance/esic-return`) stream CSV/TXT downloads.
- **Idempotency, Concurrency & Atomicity:**
  - **Idempotency:** Not supported (`OFFLINE_SCAN_SYNC` does not persist keys). Blindly retrying failed/timed-out `POST` writes can duplicate invoices, payments, stock adjustments, and journals.
  - **Concurrency:** Default MongoDB last-write-wins (no strict optimistic version checks enforced in controllers; stock counters mix `$inc` and read-modify-write).
  - **Atomicity (`mongoose.startSession()`):** Used **only in 4 service methods**: `InvoiceConsolidationService`, `PaymentAllocationService` (credit note allocation & vendor credit allocation), and `SalesOrderFulfillmentService` (`POST .../sales-orders/:id/fulfill`). All other multi-step operations (Invoice + GL, PO -> Receive -> Putaway, Approval Approve + Doc + Stock + GL) are **non-atomic**. On timeout/500, mobile must re-fetch the parent document list/detail before retrying.
- **Rate Limits & Timeouts:**
  - Production rate limit (`app.ts:165-172`, `NODE_ENV === 'production'`): **`1000 requests / 15 min / IP`** on `/api/*` (`HTTP 429`: `"Too many requests, please try again later."`). (`/v1/books/me` bypasses `/api/` limiter.)
  - Orinite entitlement HTTP calls enforce a **5,000 ms** timeout (`entitlements.ts:147`), returning `503` if uncached/stale (>15 min).

---

## 8. Documented Findings Requiring Deployment Verification

All 5 items below were re-verified directly against repository `HEAD` (`f5908fae`) on **2026-12-02** — **every one of them is STILL PRESENT in `D:\backend\src`** and requires backend hardening before external mobile release:

| Documented Finding | Verified Current Code State (`File:Line`) | Recommended Fix & Required Client Behavior |
|---|---|---|
| **1. Standalone login fallback does not validate password** | **Confirmed Still Present** (`src/app.ts:266-421`). When upstream `HRMS_BACKEND_URL` throws (unreachable or HTTP `>= 500`), fallback authenticates purely by email in `companyprofiles`/`employees` with **zero `bcrypt.compare` / password check** and issues a 7-day JWT. *(Note: Upstream `401` invalid-password responses do NOT trigger fallback.)* Also `POST /api/v1/auth/dev-login` & `spinny-login` (`app.ts:428-474`) mint Admin JWTs with zero auth in all environments. | Backend must disable fallback / verify hashed passwords and disable `dev-login`/`spinny-login` in staging & prod (`NODE_ENV === 'production'`). Mobile should never call `dev-login`/`spinny-login`. |
| **2. Multiple Inventory mounts omit JWT verification** | **Confirmed Still Present** (`src/app.ts:656, 688, 689, 692, 757-777`). **260 of 264** `/api/v1/inventory/*` endpoints run `requireEntitlement` only (no `verifyCapyngenToken`) and trust `x-org-id` / `query.orgId` / `{}` (`tenantFilter.ts`). Only `/api/v1/inventory/documents` (`app.ts:732`) enforces `verifyCapyngenToken` + `requireFeature`. | Backend must mount `verifyCapyngenToken` on `/api/v1/inventory/*` (`app.ts:656`). Mobile must still always send `Authorization: Bearer`, `x-org-id`, `x-subdomain`, `x-product: inventory`, and `x-app-target: inventory`. |
| **3. Billing sales-order mount is unauthenticated** | **Confirmed Still Present** (`src/app.ts:760`). `['/api/v1/inventory/sales/sales-orders', '/api/v1/billing/sales-orders', '/api/v1/billing/sales/sales-orders']` passes only `requireEntitlement` without `verifyCapyngenToken`. | Backend must add `verifyCapyngenToken` on `L760` (or split Billing vs Inventory with auth). Mobile should use `/api/v1/books/sales/sales-orders` until `L760` is patched. |
| **4. `/books/me` can return a fallback `'Admin'` role** | **Confirmed Still Present** (`src/app.ts:484, 564`). `/api/v1/books/me` & `/v1/books/me` skip `verifyCapyngenToken` (`req.user` is undefined) and return `role: req.user?.role || 'Admin'` + read unverified `x-org-id`. | **Authoritative RBAC source for mobile:** Always call **`GET /api/v1/organizations`** (`verifyCapyngenToken` + `loadRbacContext`) for `isAdmin`, `role`, and `rolePermissions`. Use `/books/me` strictly for `subscription`, `plan` (`modules`, `featureKeys`), `activeProducts`, and `entitlements`. |
| **5. `/books/me` returns HTTP 200 with `accessLocked`** | **Confirmed Intentional Design Still Present** (`src/app.ts:542-555, 568-572`). On Orinite `403`, `/books/me` intentionally returns `HTTP 200` with `subscription.accessLocked: true` and empty `plan.modules: []`, `plan.featureKeys: []`. | **Required Client Behavior:** Do not treat `HTTP 200` from `/books/me` as authorized access. Mobile must explicitly block the app and display an Upgrade/Locked screen whenever `subscription?.accessLocked === true`, `entitlements?.entitled === false`, or `!subscription?.activeProducts?.includes(expectedProduct)`. |

**Additional Critical Security Hardening Items Observed (`docs/04-coverage-report.md`):**
- Disable or protect `GET /api/v1/books/public-test/fix-vendors` (`testRoutes.ts:18-29`), `/api/v1/erp/*` (`erpV3Routes.ts`), `/api/v1/portal/*` (`customerPortalRoutes.ts`), legacy `?token=cust_<id>` (`customerController.ts:524`), `/api/v1/integration/*` (`integrationRoutes.ts`), and tighten `tenantFilter.ts:40` (returning `{}` when org context is missing) before opening mobile staging.

---

## 9. Minimum Handoff Checklist Before Starting Mobile Integration

| # | Handoff Item | Owner | Current Status |
|---|---|---|---|
| 1 | **Confirmed Staging Base URL + `f5908fae` Deployment Alignment** | DevOps / Backend Lead | Pending (`Requires Deployment Confirmation`) |
| 2 | **Test Workspaces + Provisioned Matrix Accounts (`Owner`, `Staff`, Single-App & Multi-App)** | Product / DevOps | Pending (will be provisioned securely alongside ongoing QA) |
| 3 | **Postman v2.1 Collection + Env Template** | Backend / QA | Can be generated from `D:\backend\docs\apis\*.md` if required |
| 4 | **Native Mobile Login, Header & Session Contract** | Completed in this doc | **Delivered** (Sections 2 & 3) |
| 5 | **Product Entitlement & Authoritative RBAC Contract** | Completed in this doc | **Delivered** (Section 4) |
| 6 | **Shared-Data Ownership, Transaction & Stock Rules** | Completed in this doc | **Delivered** (Section 5) |
| 7 | **Endpoint Readiness & Unreachable/Stub Inventory** | Completed in this doc | **Delivered** (Section 6 + `D:\backend\docs\02-api-inventory.md`) |
| 8 | **Security Hardening on Staging** (`verifyCapyngenToken` on `/inventory/*` & `/billing/sales-orders*`, disable `dev-login` / `public-test/fix-vendors` / passwordless fallback) | Backend Team | **Recommended Prerequisite Before Mobile Staging** |
