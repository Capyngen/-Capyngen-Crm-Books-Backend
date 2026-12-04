# Backend System Architecture (`D:\backend`)

> **Phase:** Phase 3 — Architecture Documentation
> **Source of Truth:** Direct static inspection of `package.json`, `tsconfig.json`, `src/app.ts`, `src/core/*`, `src/domains/{core,books,billing,inventory}/*`, aur `src/routes/*`.
> **Language:** Explanations simple Hinglish mein; exact symbol names, middleware names, DB collections, status codes aur env names English mein.

---

## 1. Tech Stack with Exact Versions (`package.json` & `tsconfig.json`)

| Layer / Purpose | Package / Tool | Declared Version / Config | Code Usage Verified |
|---|---|---|---|
| Runtime & Language | Node.js + TypeScript | `typescript ^7.0.2`, target `ES2022`, module `CommonJS`, `strict: true` | `package.json:15,43`, `tsconfig.json:3-9` |
| Web Framework | `express` | `^5.2.1` | `src/app.ts:2,111` |
| Database ODM | `mongoose` | `^9.9.3` | `src/core/db.ts:1,5`, 82 model files |
| Authentication / Crypto | `jsonwebtoken`, `bcryptjs` | `jsonwebtoken ^9.0.3`, `bcryptjs ^3.0.3`, Node `node:crypto` | `src/app.ts:21-22`, `src/core/middlewares/hrmsAuth.ts:3`, `webhookLifecycleRoutes.ts` |
| Reverse Proxy | `http-proxy-middleware` | `^4.2.0` | `src/app.ts:3,181,424-426` |
| Security & Rate Limit | `cors`, `express-rate-limit` | `cors ^2.8.6`, `express-rate-limit ^8.7.0` | `src/app.ts:119,165-172` (Note: `helmet ^8.3.0` & `morgan ^1.11.0` installed hain par `app.ts` mein unused hain) |
| File Storage | `@aws-sdk/client-s3`, `multer`, `multer-s3` | S3 `^3.1142.0`, Multer `^2.4.0`, Multer-S3 `^3.0.1` | `src/core/middlewares/upload.ts:1-26` |
| Email Dispatch | `nodemailer` | `^10.3.1` | `src/core/services/emailService.ts:1,32` |
| HTTP Clients | Native `fetch` + `node:https` | Node built-in | `src/app.ts:229`, `entitlements.ts:1,142`, `webhookLifecycleRoutes.ts:173` (Note: `axios ^1.21.0` dependency mein hai par `src/` mein unused hai) |
| Env & IDs | `dotenv`, `uuid`, `AsyncLocalStorage` | `dotenv ^17.4.2`, `uuid ^14.0.2`, Node `async_hooks` | `src/app.ts:15,107`, `src/context.ts:1`, `src/core/middlewares/requestContext.ts:1` |
| Dev Runner | `tsx`, `nodemon`, `ts-node` | `tsx ^4.23.12` | `package.json:8` (`npm run dev`) |

---

## 2. High-Level System Architecture

Yeh ek **modular monolith Express backend** hai jo ek hi process (`PORT` 5000 default, `0.0.0.0`) par chaar domains serve karta hai: **Core (Org/RBAC/Approvals)**, **Books**, **Billing**, aur **Inventory**, saath hi shared **ERP v3**, **Customer Portal**, **File Upload**, aur **HRMS/CRM Integrations**. Sabhi domains ek hi shared MongoDB database (`MONGODB_URI`, jisme HRMS ki collections `companyprofiles`, `employees`, `subscriptions`, `plans` bhi maujood hain) use karte hain.

```mermaid
flowchart TD
    Client["Web Frontends (Books / Billing / Inventory / Portal) + External Webhooks"]
    App["Express 5 App Gateway (src/app.ts, PORT 5000)"]
    HRMS["Upstream HRMS Backend (HRMS_BACKEND_URL, default 127.0.0.1:3000)"]
    Orinite["Orinite SaaS Entitlements API (ORINITE_API_BASE, X-Platform-Key)"]
    EntCache["In-Memory Map Cache (30s TTL / 15m stale fallback)"]
    Mongo[("MongoDB (MONGODB_URI): 82 Mongoose Model Files + HRMS Shared Collections")]
    S3["AWS S3 Bucket (AWS_S3_BUCKET, acl: public-read)"]
    SMTP["SMTP Mail Server (Nodemailer / emailService.ts)"]
    ExtWH["Customer Webhook Endpoints (HTTP POST + HMAC-SHA256)"]
    EB["In-Process AsyncEventEmitter (eventBus.ts)"]

    Client --> App
    App -->|"/api/v1/employees/login (fetch + DB fallback)"| HRMS
    App -->|"/api/v1/employees/*, /superadmin/public/*, /subscribe/*"| HRMS
    App -->|"requireEntitlement (node:https, 5s timeout)"| EntCache
    EntCache -->|"Cache miss"| Orinite
    App -->|"Core / Books / Billing / Inventory / ERP v3 / Portal"| Mongo
    App -->|"/api/v1/upload (multer-s3)"| S3
    App -->|"invoiceController -> sendInvoiceEmail"| SMTP
    App -->|"billing/events test-ping & trigger"| ExtWH
    App <-->|"Synchronous await emitAsync()"| EB
    EB -->|"journalListeners / stockListeners / quoteListeners"| Mongo
```

- **Clients -> Server:** Browser apps (`books`, `billing`, `inventory`, `localhost`, `*.orinite.com`) cookies (`accessToken_hrms`, `accessToken`) ya `Authorization: Bearer <JWT_TOKEN>` bhejte hain (`cors` with `credentials: true` at `src/app.ts:119-149`).
- **Gateway / Proxy:** Koi external Nginx ya API Gateway config repository mein maujood nahi hai (`NOT VERIFIED`); Express khud `/api/v1/employees/*`, `/api/v1/superadmin/public/*`, aur `/api/v1/subscribe/*` ko `http-proxy-middleware` ke zariye `HRMS_BACKEND_URL` par proxy karta hai (`src/app.ts:424-426`).
- **Cache / Queues:** Sirf in-memory `Map` cache `entitlements.ts:37` mein hai (Redis / Memcached / Bull / RabbitMQ: `None`).

---

## 3. Folder Structure & Layer Responsibilities

| Folder (`D:\backend\src\...`) | File Count | Responsibility |
|---|---:|---|
| `src/` | 3 | Entrypoint `app.ts`, RBAC `AsyncLocalStorage` (`context.ts`), aur unwired global `mongoosePlugin.ts`. |
| `src/core/` | 1 | `db.ts` MongoDB connection bootstrap. |
| `src/core/events/` | 1 | `eventBus.ts` (`AsyncEventEmitter` & 9 `EVENTS` constants). |
| `src/core/http/` | 1 | `apiResponse.ts` (`DEFAULT_PAGE=1`, `DEFAULT_LIMIT=25`, `MAX_LIMIT=100`, `sendSuccess`, `sendError`). |
| `src/core/middlewares/` | 7 | `apiContract.ts`, `entitlements.ts`, `errorHandler.ts`, `hrmsAuth.ts`, `requestContext.ts`, dead `requirePermission.ts`, `upload.ts`. |
| `src/core/models/` | 5 | Cross-cutting models: `ApprovalRequest`, `ApprovalRule`, `ERPConfig`, `WebhookSubscription` (+ logs/events), aur unused `core/models/Role`. |
| `src/core/plugins/` | 2 | `auditPlugin.ts` & `approvalPlugin.ts` (currently code mein kisi schema par attached nahi hain). |
| `src/core/services/` | 3 | `ApprovalWorkflowService.ts`, `EnterpriseV3MasterService.ts` (1,189 lines ERP v3 ledger/stock engine), `emailService.ts`. |
| `src/core/utils/` | 2 | `buildTenantFilter` (`tenantFilter.ts`) aur `buildBulkController` (`bulkActionFactory.ts`). |
| `src/routes/` | 3 | Root shared routers: `uploadRoutes.ts`, `integrationRoutes.ts`, `erpV3Routes.ts`. |
| `src/domains/core/*` | 14 | Controllers (5), middlewares (`rbacMiddleware.ts`, `permissionMiddleware.ts`), models (`Organization`, `Role`, `User`, `UserOrganization`), routes (3). |
| `src/domains/books/*` | 168 | Controllers (44), `journalListeners.ts`, models (41), routes (63 incl. 2 unmounted), services (19) — Accounting, Banking, Taxes, GST, Fixed Assets, Budgets, HRMS payroll/leaves/attendance, Reports, plus shared mounts. |
| `src/domains/billing/*` | 37 | Controllers (12), `quoteListeners.ts`, models (8), routes (9), services (7) — Subscriptions, Plans, Addons, Coupons, Pricing Widgets, Invoices, Quotes, Customer Portal, Billing Reports, Webhooks. |
| `src/domains/inventory/*` | 65 | Controllers (25), `stockListeners.ts`, models (24), routes (7), services (8) — Items, Warehouses, WMS Move Orders/Putaways/Fulfillment/Packages/Shipments, Returns, Procurement, Manufacturing/MRP/WorkOrders, Inventory Reports. |
| `src/tests/` & `src/scripts/` | 2 + 76 | E2E verification scripts & CLI maintenance scripts (runtime server se separate). |

---

## 4. Exact Request Lifecycle (`src/app.ts`)

Express top-to-bottom execution order **exact code order** ke hisaab se niche diya gaya hai (`app.ts:114-794`):

```mermaid
flowchart TD
    R["Incoming HTTP Request"] --> ETag["app.set etag false (L114)"]
    ETag --> CORS["app.use cors() (L119)"]
    CORS --> AntiCache["app.use /api -> strip if-none-match & Cache-Control no-store (L153)"]
    AntiCache --> RateLim["If NODE_ENV===production: app.use /api/ apiLimiter 1000/15m (L170)"]
    RateLim --> EarlyRoutes["Early Routes BEFORE json()/apiContract/books-gate: POST /employees/login (L217), HRMS Proxies (L424-426), POST /spinny-login & /dev-login (L428), GET /workspace (L477), GET /books/me & /v1/books/me (L484)"]
    EarlyRoutes --> Ctx["requestContextMiddleware (L578) + express.json() (L579) + apiContract response wrapper (L580)"]
    Ctx --> SrcInj["req.body.source Auto-Injector: billing / inventory / books (L584-602)"]
    SrcInj --> CoreMounts["Core & Compat Mounts: /organizations, /rbac, /approvals, /books/approvals, /settings/users*, /books/admin/purge-test-data -> verifyCapyngenToken + loadRbacContext (L605-614)"]
    CoreMounts --> SharedMounts["Shared Routes: /upload, /integration(s), /portal, /erp, GET /books/debug-me (L623-653)"]
    SharedMounts --> PubTest["/api/v1/books/public-test -> Unauthenticated testRoutes (L654)"]
    PubTest --> BooksGate["Gate L655: app.use /api/v1/books -> requireEntitlement, verifyCapyngenToken, requireBooksSubscription"]
    BooksGate --> BilInvGate["Gate L656: app.use [/api/v1/billing, /api/v1/inventory] -> requireEntitlement"]
    BilInvGate --> DomainRouters["Books L657-730 (most requireFeature) | Billing L731,L735-754 (verifyCapyngenToken, 2 requireFeature) | Inventory L688-692,L732,L757-778 (only /documents has verifyCapyngenToken) | /health (L782)"]
    DomainRouters --> Err["Global errorHandler (L788)"]
```

**Key Architectural Observations in Lifecycle:**
1. Early routes (`L217`–`L576`, including `/api/v1/employees/login`, `/auth/dev-login`, `/me/workspace`, `/books/me`) **L578 (`requestContextMiddleware`), L579 (`express.json()` global), L580 (`apiContract`), aur L584 (`req.body.source`) se pehle** run hoti hain. Isliye `L217` aur `L428` apna route-level `express.json()` lagate hain aur raw JSON return karte hain (`apiContract` wrap nahi hota).
2. `/v1/books/me` (`L484`) `/api` prefix use nahi karta, isliye yeh `L153` anti-cache aur `L171` rate-limiter dono ko bypass karta hai.
3. `app.ts:580` (`apiContract`) **saare** subsequent JSON responses (including `/health` at `L782`) ko `{ success, message, data, meta? }` shape mein normalize karta hai aur agar `data` array ho to query `?page=&limit=` se slice karke `meta` inject karta hai (`apiContract.ts:23-27`).
4. `errorHandler` (`L788`) sirf tab chalta hai jab controller/middleware `next(err)` call kare; jo controllers `catch` block mein khud `res.status(400/500).json(...)` bhej dete hain, woh `errorHandler` par nahi pahunchte.

---

## 5. Authentication, Entitlements & Authorization Matrix

### 5.1 Login & Token Lifecycle

| Flow | Endpoint & Source | Mechanism, Token & Expiry |
|---|---|---|
| Primary Login | `POST /api/v1/employees/login` (`app.ts:217-422`) | Pehle `HRMS_BACKEND_URL + /api/v1/employees/login` par `fetch` karta hai aur response `Set-Cookie` (`accessToken_hrms` / `accessToken`) extract karke body `data.token` mein deta hai. HRMS unreachable/`>=500` hone par standalone DB mode chalta hai: Tier 1 `companyprofiles` owner email match (`employees` upsert), Tier 2 `employees` email match. Dono modes mein subdomain isolation verify hota hai (`targetSubdomainTenant._id`). Standalone JWT `jwt.sign({ _id, id, email, role, orgId, companyId, isWorkspaceOwner, isAdmin }, secret, { expiresIn: '7d' })` issue karta hai + `httpOnly: true, sameSite: 'lax', secure: false` cookies set karta hai (`L377-394`). **Note:** Standalone fallback password verify nahi karta (`L278-360`). |
| Dev / Demo Login | `POST /api/v1/auth/spinny-login`, `POST /api/v1/auth/dev-login` (`app.ts:428-474`) | Hardcoded admin employee email lookup karta hai aur bina password 7-day JWT mint karta hai (koi `NODE_ENV` guard nahi). |
| Token Verification | `verifyCapyngenToken` (`hrmsAuth.ts:6-112`) | `Authorization: Bearer <token>` ya cookie `accessToken_hrms` / `accessToken` read karta hai -> `jwt.verify(token, ACCESS_TOKEN_SECRET || fallback)` -> 3-tier lookup in `employees` (`_id`/`id` -> `email` -> `companyId`/`orgId`) -> injects `req.user` (`_id, role, email, designation`) & `req.org` (`_id`) -> tenant subdomain isolation check vs `companyprofiles` (`403` on mismatch). |
| Refresh Token / Logout | `NOT VERIFIED` | `D:\backend` mein koi refresh token endpoint ya server-side token blacklist/revocation store nahi hai (`None`); agar frontend logout/refresh call kare aur `/api/v1/employees/*` ke under ho to woh `L424` HRMS proxy par forward hota hai. |

### 5.2 Subscription & Feature Entitlements (`entitlements.ts` & `hrmsAuth.ts`)

- **`requireEntitlement` (`entitlements.ts:280-325`):** `resolveHost(req)` se tenant subdomain/product (`<company>.<product>.orinite.com`) nikalta hai (`x-forwarded-host` -> `host` -> `Origin`/`Referer` -> `x-subdomain` header). Non-production `localhost`/`127.0.0.1` par synthetic Enterprise tenant (`modules: ['all'], features: ['all']`) inject karke bypass hota hai. Production mein `ORINITE_API_BASE/platform/entitlements?host=...` (`X-Platform-Key`) call karke `30s` memory cache (aur upstream error par `15m` stale cache) use karta hai. Failed check par `404` (`Workspace not found`), `403` (`Not available on your plan`), ya `503` deta hai.
- **`requireBooksSubscription` (`hrmsAuth.ts:114-131`):** Sirf check karta hai ki `req.org._id` ke liye `companyprofiles` document exist karta hai (`404 Company Profile missing`); active subscription status validate nahi karta.
- **`requireFeature(slug)` (`hrmsAuth.ts:150-261`):**
  - Bypass conditions: `NODE_ENV === 'development'` (`L153`); `req.tenant.features` mein match/wildcard (`L157-166`); role `admin`, `owner`, `superadmin`, `super_admin`, `hradmin`, `hr_admin` (`L174`); company `platformType`/`tier` includes `'enterprise'` (`L185-190`); company `accountStatus`/`status === 'Active'` jab subscription/plan missing ho (`L214,221,236`); plan `name` includes `'enterprise'` (`L243`). Feature key aliases `FEATURE_KEY_EQUIVALENTS` (`L134-148`) mein mapped hain.

### 5.3 Role & Permission Matrix (`rbacMiddleware.ts` & `permissionMiddleware.ts`)

- **`loadRbacContext` (`rbacMiddleware.ts:39-87`):** Sirf `L605-614` routes (`/organizations`, `/rbac`, `/approvals`, `/books/approvals`, `/settings/users*`, `/books/admin/purge-test-data`) par lagta hai (`app.ts:605-614`). `UserOrganization` lookup (`email` / `userId` + `orgId`) + `Role` hierarchy (`parentRoleId` BFS se `childUserIds`) nikal kar `src/context.ts` `AsyncLocalStorage` mein store karta hai.
- **`requirePermission(module, action)` (`permissionMiddleware.ts:4-42`):** Sirf `/api/v1/rbac/roles*` (`module='settings', action='roles'`) aur `/api/v1/rbac/users*` (`module='settings', action='users'`) par lagta hai (`rbacRoutes.ts:10-21`). `ctx.isAdmin` bypass deta hai; warna `permissions.books[module]` ya `permissions[module]` ke nested flags (`full`, `view`, `create`, `edit`, `[action]`) check karta hai.
- **Domain Route Access Matrix:**

| Route Scope | `requireEntitlement` | `verifyCapyngenToken` | `requireBooksSubscription` | `requireFeature` | `loadRbacContext` / `requirePermission` |
|---|---|---|---|---|---|
| `/api/v1/organizations`, `/approvals`, `/books/approvals`, `/settings/users*`, `/books/admin/purge-test-data` | No | Yes | No | No | `loadRbacContext` (No `requirePermission`) |
| `/api/v1/rbac/*` | No | Yes | No | No | `loadRbacContext` + `requirePermission` |
| `/api/v1/books/*` gated (`L657-675` except `vendor-credits`) | Yes | Yes | Yes | Yes | No |
| `/api/v1/books/*` un-featured (`L668, 678-730`, `L763` `/books/*/returns`) | Yes | Yes | Yes | No | No |
| `/api/v1/billing/documents`, `/dashboard`, `/customers` (`L731,735-736`) | Yes | Yes | No | Yes | No |
| `/api/v1/billing/*` (`L737-753`) | Yes | Yes | No | No | No |
| `/api/v1/billing/sales-orders*` (`L760`) & `/api/v1/billing/quick-guide` (`L754`) | Yes | **No** | No | No | No |
| `/api/v1/inventory/documents` (`L732`) | Yes | Yes | No | Yes | No |
| `/api/v1/inventory/*` all other 260 endpoints (`L688,689,692,757-778`) | Yes | **No** | No | No | No |
| `/api/v1/upload` (`L623`) | No | Yes | No | No | No |
| `/api/v1/integration(s)`, `/portal`, `/erp`, `/books/public-test`, `/books/me` | No | **No** | No | No | No |

---

## 6. Database Design (`MONGODB_URI` — 82 Model Files + Shared HRMS Collections)

### 6.1 Plugin Wiring Note (Important Code Reality)
- Codebase mein teen Mongoose plugins defined hain (`src/mongoosePlugin.ts`, `src/core/plugins/auditPlugin.ts`, `src/core/plugins/approvalPlugin.ts`), **lekin yeh kisi bhi model ya `src/app.ts` mein imported/attached nahi hain**.
- Additionally, `src/context.ts` (`rbacMiddleware.ts` dwara populated) aur `src/core/middlewares/requestContext.ts` (`app.ts:578` dwara populated) **do alag `AsyncLocalStorage` instances** hain.
- Isliye runtime par multi-tenant isolation controllers aur services ke explicit `buildTenantFilter(req)` (`src/core/utils/tenantFilter.ts`) aur `{ orgId }` / `{ companyId }` queries par depend karta hai.

### 6.2 Complete Mongoose Models Inventory (82 Model Files)

| Domain | File (`D:\backend\...`) | Exported Model Names | Key References (`ref`) | Explicit `.index()` Count |
|---|---|---|---|---:|
| core-root | `src/core/models/ApprovalRequest.ts` | `ApprovalRequest` | None | 0 |
| core-root | `src/core/models/ApprovalRule.ts` | `ApprovalRule` | None | 1 |
| core-root | `src/core/models/ERPConfig.ts` | `ERPConfig` | None | 0 |
| core-root | `src/core/models/Role.ts` | `Role` | None | 0 |
| core-root | `src/core/models/WebhookSubscription.ts` | `WebhookSubscription`, `WebhookDeliveryLog`, `LifecycleEvent` | `WebhookSubscription` | 0 |
| billing | `src/domains/billing/models/CreditNote.ts` | `CreditNote` | `ClientAccount`, `BooksInvoice`, `Invoice`, `Product` | 1 |
| billing | `src/domains/billing/models/Customer.ts` | `ClientAccount`, `BooksCustomer`, `Customer` | None | 0 |
| billing | `src/domains/billing/models/Invoice.ts` | `ClientAccount`, `Invoice` | `Product`, `TaxConfiguration`, `BooksBranch`, `BooksProject`, `ReportingTag`, `ClientAccount`, `SalesOrder`, `ProjectMilestone`, `Invoice` | 1 |
| billing | `src/domains/billing/models/PaymentReceived.ts` | `PaymentReceived` | `BooksBranch`, `BooksProject`, `ReportingTag`, `ClientAccount`, `Invoice` | 0 |
| billing | `src/domains/billing/models/Plan.ts` | `BillingPlan` | None | 0 |
| billing | `src/domains/billing/models/Quote.ts` | `Quote` | `Product`, `ClientAccount`, `SalesOrder`, `Invoice`, `Quote` | 0 |
| billing | `src/domains/billing/models/RecurringInvoice.ts` | `RecurringInvoice` | `Product`, `Customer` | 0 |
| billing | `src/domains/billing/models/SalesOrder.ts` | `SalesOrder` | `Product`, `ClientAccount`, `SalesOrder` | 0 |
| books | `src/domains/books/models/AssetCategory.ts` | `AssetCategory` | `ChartOfAccount` | 0 |
| books | `src/domains/books/models/Attendance.ts` | `Attendance` | `Employee` | 1 |
| books | `src/domains/books/models/AuditLog.ts` | `AuditLog` | None | 0 |
| books | `src/domains/books/models/AutomationLog.ts` | `AutomationLog` | None | 0 |
| books | `src/domains/books/models/BankAccount.ts` | `BankAccount` | None | 1 |
| books | `src/domains/books/models/BankStatementLine.ts` | `BankStatementLine` | `BankAccount` | 0 |
| books | `src/domains/books/models/BankingRule.ts` | `BankingRule` | `BankAccount`, `ChartOfAccount` | 0 |
| books | `src/domains/books/models/Branch.ts` | `BooksBranch` | None | 0 |
| books | `src/domains/books/models/Budget.ts` | `Budget` | `ChartOfAccount`, `BooksBranch`, `BooksProject` | 0 |
| books | `src/domains/books/models/BudgetLine.ts` | `BudgetLine` | `BudgetScenario`, `ChartOfAccount` | 0 |
| books | `src/domains/books/models/BudgetScenario.ts` | `BudgetScenario` | `FiscalYear` | 0 |
| books | `src/domains/books/models/ChartOfAccount.ts` | `ChartOfAccount` | `ChartOfAccount` | 0 |
| books | `src/domains/books/models/CurrencyAdjustment.ts` | `CurrencyAdjustment` | None | 0 |
| books | `src/domains/books/models/Document.ts` | `BooksDocument` | None | 0 |
| books | `src/domains/books/models/Employee.ts` | `Employee` | `Employee`, `BooksBranch`, `SalaryStructure` | 1 |
| books | `src/domains/books/models/EmployeeExpenseClaim.ts` | `EmployeeExpenseClaim` | `ClientAccount`, `BooksProject`, `Employee` | 0 |
| books | `src/domains/books/models/ExceptionLog.ts` | `ExceptionLog` | None | 0 |
| books | `src/domains/books/models/ExchangeRate.ts` | `ExchangeRate` | None | 1 |
| books | `src/domains/books/models/Expense.ts` | `Expense`, `BooksExpense` | `BooksBranch`, `ReportingTag`, `Vendor`, `ClientAccount`, `BooksProject`, `Invoice` | 0 |
| books | `src/domains/books/models/FinancialDimension.ts` | `FinancialDimension` | `FinancialDimension` | 1 |
| books | `src/domains/books/models/FiscalYear.ts` | `FiscalYear` | None | 1 |
| books | `src/domains/books/models/FixedAsset.ts` | `FixedAsset` | `AssetCategory`, `Journal` | 0 |
| books | `src/domains/books/models/InterCompanyTransaction.ts` | `InterCompanyTransaction` | None | 0 |
| books | `src/domains/books/models/Journal.ts` | `Journal`, `BooksJournal` | `Journal` | 2 |
| books | `src/domains/books/models/Leave.ts` | `LeaveApplication`, `LeaveBalance` | `Employee` | 1 |
| books | `src/domains/books/models/LedgerEntry.ts` | `LedgerEntry` | `BooksBranch`, `BooksProject`, `ReportingTag` | 0 |
| books | `src/domains/books/models/MileageExpense.ts` | `BooksMileageExpense` | `Vendor`, `ClientAccount` | 0 |
| books | `src/domains/books/models/OrganizationSettings.ts` | `OrganizationSettings` | None | 0 |
| books | `src/domains/books/models/PaymentMade.ts` | `PaymentMade`, `BooksPaymentMade` | `BooksBranch`, `BooksProject`, `ReportingTag`, `Vendor`, `BooksBill` | 0 |
| books | `src/domains/books/models/PayrollBatch.ts` | `PayrollBatch` | None | 1 |
| books | `src/domains/books/models/Payslip.ts` | `Payslip` | `PayrollBatch`, `Employee` | 1 |
| books | `src/domains/books/models/Project.ts` | `BooksProject`, `Project` | None | 0 |
| books | `src/domains/books/models/RecurringExpense.ts` | `RecurringExpense`, `BooksRecurringExpense` | `Vendor`, `ClientAccount` | 0 |
| books | `src/domains/books/models/RecurringJournal.ts` | `RecurringJournal` | None | 0 |
| books | `src/domains/books/models/ReportingTag.ts` | `ReportingTag` | None | 0 |
| books | `src/domains/books/models/SalaryStructure.ts` | `BooksSalaryStructure` | `Employee` | 1 |
| books | `src/domains/books/models/Tax.ts` | `Tax` | `ChartOfAccount` | 1 |
| books | `src/domains/books/models/TaxConfiguration.ts` | `TaxConfiguration` | None | 0 |
| books | `src/domains/books/models/TimeEntry.ts` | `TimeEntry` | `Project`, `Employee`, `Invoice` | 0 |
| books | `src/domains/books/models/TransactionLock.ts` | `TransactionLock` | None | 0 |
| books | `src/domains/books/models/WithholdingTax.ts` | `WithholdingTax` | `ChartOfAccount` | 0 |
| core | `src/domains/core/models/Organization.ts` | `Organization` | `User` | 0 |
| core | `src/domains/core/models/Role.ts` | `Role` | `Role` | 1 |
| core | `src/domains/core/models/User.ts` | `User` | None | 0 |
| core | `src/domains/core/models/UserOrganization.ts` | `UserOrganization` | `User`, `Role` | 1 |
| inventory | `src/domains/inventory/models/Bill.ts` | `BooksVendor`, `Bill`, `BooksBill` | `TaxConfiguration`, `BooksBranch`, `BooksProject`, `ReportingTag`, `Vendor`, `BooksPurchaseOrder`, `Product`, `ClientAccount` | 1 |
| inventory | `src/domains/inventory/models/CycleCount.ts` | `BooksCycleCount` | `Product`, `BooksWarehouse`, `BooksInventoryAdjustment` | 2 |
| inventory | `src/domains/inventory/models/DeliveryChallan.ts` | `DeliveryChallan` | `Product`, `ClientAccount`, `SalesOrder`, `Invoice` | 0 |
| inventory | `src/domains/inventory/models/FulfillmentOrder.ts` | `FulfillmentOrder` | `SalesOrder` | 2 |
| inventory | `src/domains/inventory/models/InventoryAdjustment.ts` | `BooksInventoryAdjustment` | `BooksWarehouse`, `Product` | 2 |
| inventory | `src/domains/inventory/models/Item.ts` | `Product`, `BooksItem`, `Item` | `Product`, `BooksWarehouse` | 0 |
| inventory | `src/domains/inventory/models/LandedCost.ts` | `BooksLandedCost` | `Product`, `BooksBill`, `PurchaseOrder` | 2 |
| inventory | `src/domains/inventory/models/Machine.ts` | `Machine`, `BooksMachine` | None | 0 |
| inventory | `src/domains/inventory/models/MoveOrder.ts` | `MoveOrder` | None | 2 |
| inventory | `src/domains/inventory/models/Package.ts` | `Package` | `SalesOrder`, `ClientAccount`, `Warehouse` | 0 |
| inventory | `src/domains/inventory/models/PurchaseOrder.ts` | `PurchaseOrder`, `BooksPurchaseOrder` | `Vendor`, `ClientAccount`, `Product` | 0 |
| inventory | `src/domains/inventory/models/Putaway.ts` | `Putaway` | `PurchaseReceive` | 2 |
| inventory | `src/domains/inventory/models/RecurringBill.ts` | `RecurringBill`, `BooksRecurringBill` | `Vendor`, `TaxConfiguration`, `Product`, `Customer` | 0 |
| inventory | `src/domains/inventory/models/Routing.ts` | `Routing`, `BooksRouting` | `BooksMachine` | 0 |
| inventory | `src/domains/inventory/models/SalesReturn.ts` | `SalesReturn` | `SalesOrder`, `ClientAccount`, `Warehouse`, `CreditNote` | 2 |
| inventory | `src/domains/inventory/models/Shipment.ts` | `Shipment`, `BooksShipment` | `SalesOrder`, `BooksCustomer`, `Product` | 2 |
| inventory | `src/domains/inventory/models/StockBalance.ts` | `StockBalance` | None | 1 |
| inventory | `src/domains/inventory/models/StockLedger.ts` | `StockLedger` | None | 2 |
| inventory | `src/domains/inventory/models/StockReservation.ts` | `StockReservation` | None | 0 |
| inventory | `src/domains/inventory/models/TransferOrder.ts` | `TransferOrder`, `BooksTransferOrder` | `BooksWarehouse`, `Product` | 2 |
| inventory | `src/domains/inventory/models/Vendor.ts` | `BooksVendor`, `Vendor` | None | 0 |
| inventory | `src/domains/inventory/models/VendorCredit.ts` | `VendorCredit` | `Vendor`, `BooksBill`, `Product` | 0 |
| inventory | `src/domains/inventory/models/Warehouse.ts` | `Warehouse`, `BooksWarehouse` | None | 2 |
| inventory | `src/domains/inventory/models/WorkOrder.ts` | `WorkOrder`, `BooksWorkOrder` | `Product`, `BooksRouting`, `SalesOrder`, `BooksWarehouse` | 2 |

### 6.3 Direct Native MongoDB Collections (`mongoose.connection.collection(...)`)

Mongoose schemas ke alawa code **23 collections** directly read/write karta hai (khaaskar HRMS DB ke saath shared `companyprofiles`, `employees`, `subscriptions`, `plans`, `users`, plus Books/Billing/Inventory reconciliation & reports):

| Collection Name | Sample Access Locations |
|---|---|
| `addons` | `src/domains/billing/controllers/billingReportsController.ts:615`, `src/domains/billing/routes/addonRoutes.ts:19`, `src/domains/billing/routes/addonRoutes.ts:36`, `src/domains/billing/routes/addonRoutes.ts:46`, `src/domains/billing/routes/addonRoutes.ts:70` (+3 more locations) |
| `bills` | `src/domains/inventory/controllers/itemController.ts:163` |
| `booksinventoryadjustments` | `src/domains/inventory/controllers/inventoryReportsController.ts:94`, `src/domains/inventory/services/InventoryReportsService.ts:479`, `src/domains/inventory/services/InventoryReportsService.ts:510` |
| `clientaccounts` | `src/domains/billing/controllers/customerController.ts:56`, `src/domains/billing/controllers/customerController.ts:59`, `src/domains/books/controllers/dashboardController.ts:500` |
| `companyprofiles` | `src/app.ts:222`, `src/app.ts:278`, `src/app.ts:336`, `src/app.ts:434`, `src/app.ts:493` (+8 more locations) |
| `coupons` | `src/domains/billing/controllers/billingReportsController.ts:634`, `src/domains/billing/routes/couponRoutes.ts:19`, `src/domains/billing/routes/couponRoutes.ts:36`, `src/domains/billing/routes/couponRoutes.ts:46`, `src/domains/billing/routes/couponRoutes.ts:70` (+3 more locations) |
| `creditnotes` | `src/domains/inventory/services/InventoryReportsService.ts:217` |
| `customers` | `src/domains/billing/controllers/customerController.ts:55`, `src/domains/billing/controllers/customerController.ts:58` |
| `employees` | `src/app.ts:312`, `src/app.ts:330`, `src/app.ts:430`, `src/core/middlewares/hrmsAuth.ts:31`, `src/core/middlewares/hrmsAuth.ts:38` (+21 more locations) |
| `invoices` | `src/domains/inventory/controllers/itemController.ts:160` |
| `items` | `src/domains/books/controllers/dashboardController.ts:520`, `src/domains/inventory/controllers/itemController.ts:49`, `src/domains/inventory/controllers/itemController.ts:54` |
| `moveorders` | `src/domains/inventory/controllers/inventoryReportsController.ts:157` |
| `packages` | `src/domains/books/controllers/dashboardController.ts:461` |
| `plans` | `src/app.ts:509`, `src/app.ts:510`, `src/core/middlewares/hrmsAuth.ts:231` |
| `pricingwidgets` | `src/domains/billing/routes/pricingWidgetRoutes.ts:19`, `src/domains/billing/routes/pricingWidgetRoutes.ts:36`, `src/domains/billing/routes/pricingWidgetRoutes.ts:46`, `src/domains/billing/routes/pricingWidgetRoutes.ts:70`, `src/domains/billing/routes/pricingWidgetRoutes.ts:73` (+1 more locations) |
| `products` | `src/domains/inventory/controllers/itemController.ts:50`, `src/domains/inventory/controllers/itemController.ts:55` |
| `purchaseorders` | `src/domains/inventory/controllers/itemController.ts:162` |
| `purchasereceives` | `src/domains/inventory/controllers/inventoryReportsController.ts:193`, `src/domains/inventory/services/InventoryReportsService.ts:902` |
| `putaways` | `src/domains/books/controllers/dashboardController.ts:462` |
| `salesorders` | `src/domains/inventory/controllers/itemController.ts:161` |
| `stockledgers` | `src/domains/books/controllers/dashboardController.ts:463`, `src/domains/inventory/controllers/itemController.ts:141`, `src/domains/inventory/controllers/itemController.ts:195` |
| `subscriptions` | `src/app.ts:500`, `src/app.ts:501`, `src/app.ts:502`, `src/app.ts:503`, `src/app.ts:634` (+6 more locations) |
| `users` | `src/domains/core/controllers/approvalController.ts:378` |

### 6.4 Core Entity-Relationship Diagram

```mermaid
erDiagram
    COMPANYPROFILES ||--o{ EMPLOYEES : "has staff (companyId)"
    COMPANYPROFILES ||--o| SUBSCRIPTIONS : "has subscription"
    PLANS ||--o{ SUBSCRIPTIONS : "defines features"
    USER ||--o{ USERORGANIZATION : "maps to org"
    ROLE ||--o{ USERORGANIZATION : "assigns permissions"
    ROLE ||--o{ ROLE : "parentRoleId hierarchy"
    CLIENTACCOUNT ||--o{ QUOTE : "receives"
    CLIENTACCOUNT ||--o{ SALESORDER : "orders"
    SALESORDER ||--o{ INVOICE : "converted/billed"
    SALESORDER ||--o{ DELIVERYCHALLAN : "dispatched"
    CLIENTACCOUNT ||--o{ INVOICE : "billed to"
    INVOICE ||--o{ PAYMENTRECEIVED : "paid via"
    VENDOR ||--o{ PURCHASEORDER : "receives PO"
    PURCHASEORDER ||--o{ BILL : "billed via"
    BILL ||--o{ PAYMENTMADE : "paid via"
    WAREHOUSE ||--o{ PRODUCT : "stores stock"
    WAREHOUSE ||--o{ TRANSFERORDER : "moves stock"
    CHARTOFACCOUNT ||--o{ JOURNAL : "ledger posting"
    BANKACCOUNT ||--o{ BANKSTATEMENTLINE : "reconciles"
    WEBHOOKSUBSCRIPTION ||--o{ WEBHOOKDELIVERYLOG : "logs delivery"
```

---

## 7. Cache, Queues, Background Jobs & EventBus

- **Cache:** `src/core/middlewares/entitlements.ts:35-37` mein in-process `Map<string, CacheEntry>` hai: `TTL_MS = 30_000` (30s fresh hit) aur `STALE_OK_MS = 15 * 60_000` (15m stale fallback jab Orinite API reachable na ho). Koi Redis/external cache nahi hai (`None`).
- **Queues & Cron Jobs:** `None` (`0` Bull/Agenda/Bree queues, `0` `node-cron`, `0` `setInterval`). Sirf 3 mock `setTimeout` delays `aiController.ts` mein synchronous HTTP handlers ke andar hain.
- **In-Process EventBus (`src/core/events/eventBus.ts`):** `AsyncEventEmitter.emitAsync()` sequentially listeners run karta hai (`src/app.ts:620-622` par loaded):
  - `INVOICE_CREATED` -> `journalListeners` (`Accounts Receivable` Dr / `Sales Revenue` Cr)
  - `BILL_CREATED` -> `journalListeners` (`Inventory Asset / Expense` Dr / `Accounts Payable` Cr) + `stockListeners` (`$inc currentStock`)
  - `PAYMENT_RECEIVED_CREATED` -> `journalListeners` (`Cash/Bank` Dr / `Accounts Receivable` Cr)
  - `PAYROLL_FINALIZED` -> `journalListeners` (Salary Expense / TDS / PF / Salaries Payable `Journal`)
  - `CRM_DEAL_WON` -> `quoteListeners` (Billing `Draft Quote` creation)
  - `DELIVERY_CHALLAN_CREATED` -> `stockListeners` registered hai par koi active emitter nahi hai (orphan listener).

---

## 8. External Integrations

| Integration | Code Location | Purpose | Timeout / Retry / Failure Handling |
|---|---|---|---|
| **HRMS Backend (`HRMS_BACKEND_URL`)** | `src/app.ts:178,229,424-426` | Login cookie forwarding + `/employees/*`, `/superadmin/public/*`, `/subscribe/*` proxy | Login `fetch` par koi explicit timeout nahi (`AbortSignal` absent); failure/`>=500` par standalone MongoDB fallback login chalta hai (`app.ts:266-421`). Proxy routes par error handling `http-proxy-middleware` default hai (`retry: None`). |
| **Orinite Entitlements API (`ORINITE_API_BASE`)** | `src/core/middlewares/entitlements.ts:140-274` | Tenant domain entitlement, modules & feature keys verification (`X-Platform-Key`) | `https.get` with IPv4 (`family: 4`) + `5000ms` socket timeout; retry `None`; HTTP `429`/`>=500`/network error par `<=15 min` stale cache reuse karta hai, warna `503 Service unavailable`. |
| **AWS S3 (`@aws-sdk/client-s3`)** | `src/core/middlewares/upload.ts:5-26`, `src/routes/uploadRoutes.ts` | Single file attachment upload (`acl: public-read`, key `attachments/<ts>-<rand>-<filename>`) | Multer-S3 stream; explicit size limit/MIME filter/timeout `None` (no `limits`/`fileFilter` configured). |
| **SMTP Email (`nodemailer`)** | `src/core/services/emailService.ts:17-184`, `invoiceController.ts:296` | Tax invoice HTML/text email dispatch with online payment link | Transporter init `try/catch`; send failure par `{ success: false, error }` return karta hai (non-throwing, retry `None`, timeout default). |
| **Outgoing Customer Webhooks** | `src/domains/billing/routes/webhookLifecycleRoutes.ts:131-360` | Billing/ERP lifecycle webhook delivery with `X-Billing-Signature` (`HMAC-SHA256`) | Native `fetch` with `AbortSignal.timeout(5000)` (`L177`), `WebhookDeliveryLog` save karta hai; timeout par HTTP `504` log hota hai (`retry: None`). |
| **Inbound HRMS & CRM Webhooks** | `src/routes/integrationRoutes.ts:24-188` | Payroll journal trigger, CRM Deal Won -> Quote, contact/employee sync | Synchronous request handling with payload `companyId`/`orgId` validation only (`validateIntegrationPayload`). |

---

## 9. Common Standards Across APIs

| Standard | Exact Behaviour Verified in Code | Source (`file:line`) |
|---|---|---|
| **Base URLs & Prefixes** | `/api/v1/organizations`, `/api/v1/rbac`, `/api/v1/approvals`, `/api/v1/books/*`, `/api/v1/billing/*`, `/api/v1/inventory/*`, `/api/v1/portal/*`, `/api/v1/erp/*`, `/api/v1/integration(s)/*`, `/api/v1/upload`, `/api/me/workspace`, `/api/v1/workspace/entitlements`, `/v1/books/me`, `/health` | `src/app.ts:217-784` |
| **CORS** | `credentials: true`; allows `localhost`, `127.0.0.1`, `192.168.*`, `*.orinite.com`, `ALLOWED_ORIGINS`, empty origin, ya `NODE_ENV !== 'production'`. Exposed header: `Set-Cookie`. Allowed custom headers include `x-company-id`, `x-tenant-id`, `x-org-id`, `x-user-id`, `x-subdomain`, `x-app-target`, `x-product`. | `src/app.ts:116-149` |
| **Anti-Cache** | `app.set('etag', false)` + `/api` strips `if-none-match`/`if-modified-since` & sets `no-store, no-cache, must-revalidate`. | `src/app.ts:114,153-163` |
| **Rate Limiting** | Production only (`NODE_ENV === 'production'`): `/api/` limited to **1000 requests per 15 minutes** per IP (`{ success: false, message: 'Too many requests, please try again later.' }`). | `src/app.ts:165-172` |
| **Response & Pagination Envelope** | `apiContract` wraps routes after `L580` into `{ success, message, data, meta? }`; if `data` is an Array, slices by `?page` (default `1`) & `?limit` (default `25`, max `100`) and injects `{ page, limit, totalCount, totalPages }`. Note: routes before `L580` return unwrapped raw JSON. | `src/core/middlewares/apiContract.ts:4-38`, `src/core/http/apiResponse.ts:3-34` |
| **Error Format** | Uncaught `next(err)` -> `errorHandler`: `{ success: false, message, stack: prod ? null : err.stack }`. Handled errors in controllers mostly return `{ success: false, message }` with `400/401/403/404/500`. | `src/core/middlewares/errorHandler.ts:3-12` |
| **Logging** | `console.log`/`warn`/`error` across middleware/controllers + `AuditLog` persistence via `LoggingService` (`src/domains/books/services/loggingService.ts`). HTTP access logger (`morgan`) installed hai par mounted nahi hai. | `src/app.ts`, `loggingService.ts` |

---

## 10. Environment Variable Names & Purpose (19 Variables, Zero Secrets)

| Env Variable Name | Purpose | Code References (`file:line`) |
|---|---|---|
| `ACCESS_TOKEN_SECRET` | JWT signing aur verification secret (`src/app.ts:377,437`, `src/core/middlewares/hrmsAuth.ts:23`). Hardcoded fallback string code mein maujood hai (High security risk). | `src/app.ts:377`, `src/app.ts:437`, `src/core/middlewares/hrmsAuth.ts:23`, `src/tests/master_e2e_lifecycle_test.ts:90` |
| `ALLOWED_ORIGINS` | Comma-separated CORS allowed origin URLs list (`src/app.ts:116`). Missing hone par localhost/orinite defaults use hote hain. | `src/app.ts:116`, `src/app.ts:117` |
| `AWS_ACCESS_KEY_ID` | AWS S3 client access key file upload ke liye (`src/core/middlewares/upload.ts:8`). | `src/core/middlewares/upload.ts:8` |
| `AWS_REGION` | AWS S3 bucket region, default `ap-south-1` (`src/core/middlewares/upload.ts:6`). | `src/core/middlewares/upload.ts:6` |
| `AWS_S3_BUCKET` | AWS S3 bucket name for file attachments, default `claveecom` (`src/core/middlewares/upload.ts:16`). | `src/core/middlewares/upload.ts:16` |
| `AWS_SECRET_ACCESS_KEY` | AWS S3 client secret key (`src/core/middlewares/upload.ts:9`). | `src/core/middlewares/upload.ts:9` |
| `FRONTEND_URL` | Email template ke customer portal payment link ke base URL ke liye (`src/domains/billing/controllers/invoiceController.ts:295`). | `src/domains/billing/controllers/invoiceController.ts:295` |
| `HRMS_BACKEND_URL` | Upstream HRMS service base URL for login fetch aur `http-proxy-middleware` routes, default `http://127.0.0.1:3000` (`src/app.ts:178`). | `src/app.ts:178` |
| `MONGODB_URI` | MongoDB connection string (`src/core/db.ts:5`). Empty hone par `connectDB()` fail hokar process exit `1` karta hai. | `src/core/db.ts:5`, `src/tests/master_e2e_lifecycle_test.ts:81`, `src/tests/master_rbac_dynamic_nav_test.ts:223` |
| `NODE_ENV` | Runtime mode (`production` / `development`). CORS (`app.ts:122`), rate limiter (`app.ts:170`), dev entitlement bypass (`entitlements.ts:284`), feature bypass (`hrmsAuth.ts:153`), error stack trace (`errorHandler.ts:10`) aur logging (`reportsController.ts:184`) ko control karta hai. | `src/app.ts:122`, `src/app.ts:170`, `src/app.ts:793`, `src/core/middlewares/entitlements.ts:284`, `src/core/middlewares/errorHandler.ts:10`, `src/core/middlewares/hrmsAuth.ts:153`, `src/domains/books/controllers/reportsController.ts:184` |
| `ORINITE_API_BASE` | Orinite SaaS entitlements API base URL, default `https://api.orinite.com/api/v1` (`src/core/middlewares/entitlements.ts:208,215,223`). | `src/core/middlewares/entitlements.ts:208`, `src/core/middlewares/entitlements.ts:215`, `src/core/middlewares/entitlements.ts:223` |
| `ORINITE_PLATFORM_KEY` | `X-Platform-Key` header value sent to Orinite Entitlements API (`src/core/middlewares/entitlements.ts:181`). | `src/core/middlewares/entitlements.ts:181` |
| `PORT` | HTTP server listen port, default `5000` (`src/app.ts:790`). | `src/app.ts:790` |
| `SMTP_FROM` | Email `From` address header (`src/core/services/emailService.ts:51`). | `src/core/services/emailService.ts:51` |
| `SMTP_HOST` | SMTP server hostname, default `smtpout.secureserver.net` (`src/core/services/emailService.ts:25`). | `src/core/services/emailService.ts:25` |
| `SMTP_PASS` | SMTP account password (`src/core/services/emailService.ts:29`). Hardcoded fallback codebase mein committed hai. | `src/core/services/emailService.ts:29` |
| `SMTP_PORT` | SMTP port number, default `465` (`src/core/services/emailService.ts:26`). | `src/core/services/emailService.ts:26` |
| `SMTP_SECURE` | Boolean string (`"true"`) to force TLS; `port === 465` par bhi true hota hai (`src/core/services/emailService.ts:27`). | `src/core/services/emailService.ts:27` |
| `SMTP_USER` | SMTP login username (`src/core/services/emailService.ts:28,51`). Hardcoded fallback codebase mein committed hai. | `src/core/services/emailService.ts:28`, `src/core/services/emailService.ts:51` |

