# Mobile Backend Handoff Follow-Up (Response to Mobile Team Points 1–7)

> **Source of Truth:** Verified directly against `D:\backend\src` at commit `f5908fae8912706fe906d424f9d38647989eb2f0` (`2026-12-01`).
> **Companion Spec:** [`MOBILE_BACKEND_INTEGRATION_RESPONSE.md`](file:///D:/backend/docs/MOBILE_BACKEND_INTEGRATION_RESPONSE.md)

---

## Summary Table (Items 1–7 Status)

| # | Requested Item | Status | Location / Next Owner |
|---|---|---|---|
| **1** | Working staging URL & deployed commit confirmation | **Blocked — Needs DevOps / Workspace Owner** | Staging URL & live deployment hash are outside `D:\backend` repository config. |
| **2** | Owner, restricted staff & single-product test accounts with sample data | **Blocked — Needs DevOps / Orinite Admin** | Must be provisioned securely in target staging workspaces (`books`, `inventory`, `billing`, `restricted staff`). |
| **3** | Postman collection & environment for first-release flows | **Delivered (Placeholder Template)** | See `D:\backend\docs\postman\` (`ERP_Mobile_First_Release.postman_collection.json` & `ERP_Mobile_Staging.postman_environment.json`). Fill `baseUrl`, `subdomain`, `email`, `password` once staging creds arrive. |
| **4** | Security fixes commit/deployment status | **Unresolved in Current Code (`HEAD f5908fae`)** | No patch commits have been pushed yet; exact unpatched file:line details below. |
| **5** | Inventory-only account access to Books aliases & shared endpoints | **Verified from Code (Gaps Found)** | See Section 5 below — non-admin staff on Inventory-only plans will fail `requireFeature('accounts-*')` on `/books/*` aliases! |
| **6** | Approved P2P (`Purchase Receive -> Putaway -> Bill`) & O2C (`SO -> Fulfillment -> DC -> Shipment`) sequences with stock & ledger changes | **Verified from Code (Critical Sequence Bugs Documented)** | See Section 6 below for exact `Item` counter, `StockLedger`, and `PostingEngine` GL changes — and double-counting warnings. |
| **7** | Automated recurring billing, payment gateway & banking feeds timeline | **Blocked — Needs Product / Backend Roadmap** | Currently all 3 are unimplemented/stubs in `D:\backend\src`; requires product priority confirmation. |

---

## 1. Staging URL & Deployed Commit Confirmation
- **Current Repo `HEAD`:** `f5908fae8912706fe906d424f9d38647989eb2f0` (`fix(entitlements): resolve tenant origin on cross-origin proxy and sync canonical plan features in /books/me`).
- **Pending from DevOps / Owner:** Provide the live staging HTTPS URL (e.g. `https://<staging-host>`) and confirm that staging is running commit `f5908fae` (or the upcoming security-hardening commit).

---

## 2. Test Accounts Matrix Needed
Pending secure provisioning by Workspace Owner / Orinite Admin:
1. **Company A (`HRMS + Books + Billing` — Inventory Disabled):** Workspace Owner + Restricted Staff.
2. **Company B (`Books + Billing + Inventory` — All Finance Products):** Workspace Owner + Restricted Staff.
3. **Single-Product Test Workspaces:** `Books-only`, `Inventory-only`, and `Billing-only` workspaces (plus an expired/locked tenant via Orinite SaaS for testing `accessLocked: true`).

---

## 3. Postman Collection & Environment (Delivered)
- Collection: [`ERP_Mobile_First_Release.postman_collection.json`](file:///D:/backend/docs/postman/ERP_Mobile_First_Release.postman_collection.json)
- Environment: [`ERP_Mobile_Staging.postman_environment.json`](file:///D:/backend/docs/postman/ERP_Mobile_Staging.postman_environment.json)
- Includes pre-configured headers (`Authorization: Bearer {{jwtToken}}`, `x-subdomain`, `x-product`, `x-app-target`, `x-org-id`), automatic token/ID extraction test scripts (`Login`, `Organizations`, `Workspace Entitlements`, `/books/me`, `Upload`, and first-release **Books**, **Inventory**, and **Billing** CRUD + sequence flows).

---

## 4. Security Hardening Commit / Deployment Status (`HEAD f5908fae`)
As of commit `f5908fae`, **none** of the 5 security vulnerabilities listed in Section 8 have been patched yet in source code:

| Vulnerability | Current Code State (`f5908fae`) | Required Fix Commit Before Production Mobile Release |
|---|---|---|
| **Passwordless Login Fallback** (`src/app.ts:266-421`) | Still active whenever `HRMS_BACKEND_URL` throws network error or returns `>= 500`. | Disable passwordless fallback in production (`NODE_ENV === 'production'`) or validate hashed passwords via `bcrypt.compare`. |
| **Hardcoded `dev-login` / `spinny-login`** (`src/app.ts:428-474`) | Still exposed with zero auth and zero `NODE_ENV` guard. | Remove routes or guard with `NODE_ENV !== 'production'` + explicit opt-in dev secret. |
| **Inventory Missing JWT Verification** (`src/app.ts:656, 688, 689, 692, 757-777`) | **260 / 264** routes still run `requireEntitlement` only (no `verifyCapyngenToken`); controllers accept `x-org-id` / `{}` via `buildTenantFilter`. | Mount `verifyCapyngenToken` onto `/api/v1/inventory` at `app.ts:656`. |
| **Billing Sales-Order Missing JWT** (`src/app.ts:760`) | `/api/v1/billing/sales-orders*` & `/api/v1/inventory/sales/sales-orders` omit `verifyCapyngenToken`. | Apply `verifyCapyngenToken` to line `760` (and enforce product entitlement per route prefix). |
| **Tenant Isolation Fallbacks** (`tenantFilter.ts:40`, `app.ts:484, 626-627, 654`) | `buildTenantFilter` returns `{}` when `orgId` is absent; `/erp/*`, `/portal/*`, `/integration/*`, `public-test/fix-vendors` lack JWT auth. | Fail closed when `orgId` missing; remove `fix-vendors`; add auth to `/erp/*` and signed tokens to `/portal/*`. |

---

## 5. Inventory-Only Account Access to Shared / Books Aliases (`Code Verified`)

An **Inventory-only** workspace has `products: ['inventory']` in Orinite (it does **NOT** subscribe to `'accounts'` / Books). Below is the exact runtime result when calling endpoints with `Authorization: Bearer <JWT_TOKEN>`, `x-subdomain: <invSub>`, `x-product: inventory`, `x-app-target: inventory`:

| Route Group Called | Middleware Stack (`src/app.ts`) | Inventory-Only Owner / Admin | Inventory-Only Restricted Staff (Non-Admin, Non-Enterprise Plan) | Verdict |
|---|---|---|---|---|
| **`/api/v1/inventory/*`** (Items, Customers, Vendors, POs, SOs, DCs, Warehouses, Putaways, Move Orders, Fulfillment, Packages, Shipments, Purchase Receives, Returns, Work Orders, Reports, `/inventory/documents`) | `requireEntitlement` (`L656`) *(resolves `inventory` via `x-product: inventory`)*; `/documents` adds `verifyCapyngenToken` + `requireFeature('inventory-documents')` (`L732`) | **200 OK** | **200 OK** | **Accessible**, **BUT** `/api/v1/inventory/*` currently lacks `verifyCapyngenToken` (`app.ts:656`) and needs JWT middleware added by backend before production. |
| **`/api/v1/books/items`**, **`/books/sales/{customers,sales-orders,delivery-challans}`**, **`/books/purchases/{vendors,purchase-orders}`**, **`/books/inventory-adjustments`** | `requireEntitlement` (`L655`) + `verifyCapyngenToken` + `requireBooksSubscription` + **`requireFeature('accounts-*')`** (`L657-675`) | **200 OK** *(bypass at `hrmsAuth.ts:174`)* **ONLY IF** `x-product: inventory` header is sent! *(If `x-product` omitted, `resolveHost` defaults to `'books'` -> Orinite returns `403`!)* | **`403 Upgrade Required`**! Because non-Enterprise Orinite response for Inventory-only plan does NOT contain `'accounts-*'` feature keys (`hrmsAuth.ts:252`). | **Do NOT use `/api/v1/books/*` gated paths for Inventory-only app!** Wait for `/api/v1/inventory/*` JWT hardening (or update `requireFeature` to accept `['inventory-*', 'accounts-*']`). |
| **`/api/v1/books/inventory/*`** (`warehouses`, `transfer-orders`, `packages`, `shipments`, `landed-costs`, `cycle-counts`, `mrp`, `work-orders`, `ai`) | `requireEntitlement` (`L655`) + `verifyCapyngenToken` + `requireBooksSubscription` (`L679-691`, **NO `requireFeature`**) | **200 OK** *(must send `x-product: inventory`)* | **200 OK** *(must send `x-product: inventory`)* | **Works today with JWT** for both Owner & Staff **provided `x-product: inventory` is sent** (`app.ts:655` checks `requireEntitlement` using `x-product` header, not URL path `'books'`). |
| **`/api/v1/books/inventory/sales/returns`** | Same as above (`L655` + `L763`) | **200 OK** | **200 OK** | Same (`requireEntitlement` passes via `x-product: inventory`). |

**Summary Rule for Inventory Mobile App:**
1. Always send `x-product: inventory` & `x-app-target: inventory` + `x-subdomain` + `x-org-id` + `Authorization: Bearer <JWT_TOKEN>`.
2. Use **`/api/v1/inventory/*`** for all Inventory workflows (once backend mounts `verifyCapyngenToken` on `app.ts:656`). Avoid relying on `requireFeature('accounts-*')` endpoints under `/api/v1/books/*` for Inventory-only non-admin staff.

---

## 6. Approved Transaction Sequences: Stock & Ledger Changes (`Code Verified`)

### 6.1 Inbound Flow: `Purchase Order -> Purchase Receive -> Putaway -> Bill`

> **Code Warning:** Currently, calling all of `convert-to-receive`, `completePutaway`, and direct `createBill` sequentially causes **stock double/triple-counting across inconsistent Item fields** AND **duplicate GL journals**. Follow the **Recommended Clean Sequence** below until backend unifies stock buckets.

#### Actual Current Code Behavior Per Step

| Step | Endpoint | Document Status Changes | `Item` & `StockLedger` Changes | `PostingEngine` / `Journal` Changes |
|---|---|---|---|---|
| **1. Create PO** | `POST /api/v1/inventory/purchases/purchase-orders` *(or `/books/purchases/purchase-orders`)* | Creates PO (`Issued` / `Draft` / `Pending`) | None | None |
| **2A. PO -> Convert to Receive** | `POST /api/v1/books/purchases/purchase-orders/:id/convert-to-receive` *(or `/inventory/...`)* | `po.status = 'Received'`; inserts `purchasereceives` (`GRN-...`, `status: 'Received'`) | **`Item.stockOnHand += line.quantity`** (`purchaseOrderController.ts:242`). Does NOT touch `Item.stock` or `StockLedger`. | None |
| **2B. Standalone GRN** | `POST /api/v1/inventory/purchase-receives` | Inserts `purchasereceives` doc (`purchaseReceiveController.ts:59-77`) | **None** (`Item` NOT updated!) | None |
| **3. Create & Complete Putaway** | `POST /api/v1/inventory/putaways` -> `POST /api/v1/inventory/putaways/:id/complete` | `Putaway.status = 'Put Away Completed'` | **`Item.stockOnHand += qty`** AND **`Item.stock += qty`** (`putawayController.ts:169-170`) + inserts **`StockLedger`** (`INBOUND_DOCK` -> `ACTIVE_STORAGE_BINS`, `PUTAWAY`). | None |
| **4A. PO -> Convert to Bill** | `POST /api/v1/books/purchases/purchase-orders/:id/convert-to-bill` | Creates `Bill` (`Open`, `Approved`), sets `po.status = 'Billed'` (`purchaseOrderController.ts:185-217`) | None | **None** (Does NOT call `PostingEngine` or `EVENTS.BILL_CREATED`!) |
| **4B. Direct Create Bill** | `POST /api/v1/books/purchases/bills` | Creates `Bill` (`Open`/`Pending Approval`) | Emits `EVENTS.BILL_CREATED` -> `stockListeners.ts:25` **`Item.currentStock += quantity`** | Posts **TWO GL Journals**: <br>1. `journalListeners` (`BILL_CREATED`): `Inventory Asset / Expense` Dr / `Accounts Payable` Cr <br>2. `PostingEngine` (`BILL_APPROVED`): `Cost of Goods Sold & Expenses` Dr (`subTotal`) + `Input Tax Credit (GST)` Dr (`taxTotal`) / `Accounts Payable` Cr (`grandTotal`). |

- **Approved Mobile Recommendation (Until Backend Dedupes Stock Counters):**
  - If using WMS **Putaway**: Create PO -> create GRN record via `POST /api/v1/inventory/purchase-receives` *(no stock change)* -> `POST /putaways` + `POST /putaways/:id/complete` *(adds `stockOnHand` + `stock` once cleanly & writes `StockLedger`)* -> create Bill via `POST /books/purchases/purchase-orders/:id/convert-to-bill` *(no double `currentStock`)* OR wait for backend to remove duplicate stock increment between `convert-to-receive` & `completePutaway` and duplicate GL between `journalListeners` & `PostingEngine`.

---

### 6.2 Outbound Flow: `Sales Order -> Fulfillment -> Delivery Challan -> Shipment`

> **Code Warning:** Both `convert-to-delivery-challan` AND `createShipment` (when `items[]` is passed) decrement `Item.stock` and `Item.committedStock`! Choose **one** physical-dispatch trigger as authoritative or omit `items[]` from `Shipment` when Delivery Challan already deducted stock.

#### Actual Current Code Behavior Per Step

| Step | Endpoint | Document Status Changes | `Item` & `StockLedger` Changes | `PostingEngine` / `Journal` Changes |
|---|---|---|---|---|
| **1. Confirm Sales Order** | `POST /api/v1/books/sales/sales-orders` *(or Quote -> `convert-to-sales-order`)* | `SO.status = 'Confirmed'` (or `'Draft'` if approval needed) | **`Item.committedStock += qty`** (`salesOrderController.ts:98`). Physical `stock`/`stockOnHand` unchanged. | None |
| **2A. Wave Fulfillment (WMS)** | `POST /api/v1/inventory/fulfillment` -> `POST /api/v1/inventory/fulfillment/:id/advance-stage` | `To Pick -> Picked -> Packed -> Shipped`; marks `SO.status = 'Fulfilled'`, `fulfillmentStatus = 'Fulfilled'` | **None** | None |
| **2B. Partial Fulfill (Backorder)** | `POST /api/v1/books/sales/sales-orders/:id/fulfill` | ACID session updates `items[].quantityFulfilled`, `SO.fulfillmentStatus`, spawns Draft `SO-...-BO` (`SalesOrderFulfillmentService.ts:15-98`) | **None** | None |
| **3. Convert SO -> Delivery Challan** | `POST /api/v1/books/sales/sales-orders/:id/convert-to-delivery-challan` | Creates `DeliveryChallan` (`DC-XXXXX`, `status: 'Delivered'`) | **`Item.$inc: { stock: -qty, currentStock: -qty, stockQuantity: -qty, committedStock: -qty }`** (`salesOrderController.ts:245-246`). No `StockLedger` row written. | **`PostingEngine('DELIVERY_CHALLAN_ISSUED')`** (`PostingEngine.ts:310-327`): **`Cost of Goods Sold` Dr / `Inventory Asset` Cr** (`subTotal`/`total`). |
| **4A. Package (Optional)** | `POST /api/v1/inventory/packages` | Creates `Package` (`PKG-...`), sets `SO.fulfillmentStatus = 'Partially Fulfilled'` | **None** | None |
| **4B. Create Shipment** | `POST /api/v1/inventory/shipments` | Creates `Shipment` (`SHP-...`), sets linked Package `status = 'Shipped'` & SO `fulfillmentStatus = 'Fulfilled'` | If `req.body.items` is non-empty: **`Item.$inc: { stockOnHand: -lineQty, committedStock: -lineQty, stock: -lineQty }`** (`shipmentController.ts:122-132`) + inserts **`StockLedger`** (`COMMITTED` -> `DISPATCHED_COGS`, `SHIPMENT`). | **None** (GL COGS entry only happens on `DeliveryChallan` or ERP v3 `/erp/outbound/fulfill`). |
| **5. Invoice & Payment** | `POST .../sales-orders/:id/convert-to-invoice` -> `POST .../payments-received` | `SO.status = 'Invoiced'`; `Invoice` (`Open` -> `PartiallyPaid` -> `Paid`) | None | `Invoice`: **`Accounts Receivable` Dr / `Sales Revenue` Cr (+ `Output GST Payable` Cr)**. <br>`Payment`: **`Bank Account` Dr / `Accounts Receivable` Cr**. |

- **Approved Mobile Recommendation (Avoid Double Deduction):**
  - **Sequence for Physical Stock + COGS GL + Carrier Tracking:**
    1. `Confirm Sales Order` (`committedStock += qty`).
    2. `Fulfillment` (`To Pick -> Picked -> Packed`) + `Package` creation *(status tracking only, zero stock impact)*.
    3. `Convert SO -> Delivery Challan` *(decrements `stock`, `currentStock`, `stockQuantity`, `committedStock` once + posts COGS/Inventory GL)*.
    4. `Create Shipment` with **`items: []`** *(or omit `items` so `shipmentController.ts:102` logs carrier tracking + Package `'Shipped'` + SO `'Fulfilled'` without deducting `stock` & `committedStock` a second time! Note: pass `items` ONLY if Delivery Challan step is skipped and `stockOnHand`/`StockLedger` deduction is desired from Shipment instead of DC)*.
    5. `Convert SO -> Invoice` -> `Record Payment Received`.

---

## 7. Automated Recurring Billing, Payment Gateway & Banking Feeds Timeline

| Feature | Current Backend Status (`D:\backend\src`) | First-Release Decision / Timeline |
|---|---|---|
| **Automated Recurring Billing** | **Not Implemented** (`RecurringInvoice` CRUD exists, but zero cron/queue/auto-invoice generator exists in `src/`). | `Requires Product & Backend Estimate` — Needs a scheduler worker (`node-cron` or external trigger) + idempotent invoice generation + `PostingEngine`. |
| **Live Payment Gateway Checkout** | **Stub** (`/api/v1/billing/apps/zoho-payments` returns static `{ status: 'Configured' }`; payments are manual DB records). | `Requires Product & Backend Estimate` — Needs Razorpay / Stripe order-create, signature webhook verification, and settlement posting. |
| **Live Banking Feeds & Rules** | **Stubs** (`/books/banking/feeds`, `/transactions`, `/rules`, `/transfers` return empty/mock arrays; manual `/books/banking/accounts` + `/reconciliation` CSV/JSON import work). | `Requires Product & Backend Estimate` — Use `/books/banking/accounts` + manual statement import in Release 1, or schedule bank-aggregator SDK integration. |
