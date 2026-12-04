# End-to-End Business Flows (Phase 5)

> **Scope:** Is document mein ERP backend ke sabhi major cross-API business journeys code ke hisaab se exact API IDs (`API-0001`–`API-1143`), chained payload/response fields, status transitions, side effects (`PostingEngine`, `EventBus`, `StockLedger`, `ApprovalWorkflowService`), aur failure/rollback behavior ke saath documented hain.
> **Source of Truth:** Direct verification of `src/app.ts`, `src/domains/{core,books,billing,inventory}/*`, aur `src/core/{services,events,middlewares}/*`.

---

## Flow 1: Authentication, Workspace Entitlement & RBAC Bootstrap

**Triggered By:** User login via Frontend (`Books`, `Billing`, ya `Inventory` workspace subdomain).

```mermaid
flowchart LR
    A["API-0001 POST /api/v1/employees/login"] -->|JWT + Cookies + user/company| B["API-0007 GET /api/me/workspace"]
    B -->|Orinite Entitlements + Features| C["API-0008 GET /api/v1/workspace/entitlements"]
    C --> D["API-0030 GET /api/v1/rbac/roles"]
    C --> E["API-0071 GET /api/v1/erp/config"]
```

### Step-by-Step Sequence
1. **Login (`API-0001` `POST /api/v1/employees/login`):**
   - Request payload: `{ email, password }`.
   - `app.ts:217-370` pehle upstream `HRMS_BACKEND_URL` ko login proxy karta hai; upstream unavailable ya local fallback hone par MongoDB `employees` aur `companyprofiles` collections verify karta hai.
   - Chained output: `accessToken` (JWT signed with `ACCESS_TOKEN_SECRET` + `HttpOnly` auth cookies) aur `user.companyId` / `orgId`.
2. **Workspace & Multi-Product Entitlements (`API-0007` `GET /api/me/workspace`, `API-0008` `GET /api/v1/workspace/entitlements`):**
   - Subdomain / `x-subdomain` / `x-product` headers ke basis par `getMergedFinanceEntitlements(...)` (`entitlements.ts:233-274`) Orinite SaaS platform se `products` (`accounts`, `billing`, `inventory`), `modules`, aur `features` merge karke return karta hai.
3. **RBAC Role & Approval Setup (`API-0030` `GET /api/v1/rbac/roles`, `API-0041` `GET /api/v1/approvals/rules`):**
   - `verifyCapyngenToken` token decode karke `req.org` attach karta hai, phir `loadRbacContext` (`rbacMiddleware.ts`) `UserOrganization` aur `Role` permissions load karta hai.
4. **Enterprise v3 ERP Config (`API-0071` `GET /api/v1/erp/config`):**
   - `ERPConfig` (`threeWayMatchTolerancePercent`, `fifoNegativeStockRule`, `sspRules`) bootstrap karta hai.

### Failure Handling
- Invalid JWT -> `401 Unauthorized` (`verifyCapyngenToken`).
- Tenant suspended / feature absent -> `403` (`requireEntitlement` / `requireFeature`), lekin `Admin`/`Owner`/`HR_Admin` roles `requireFeature` ko bypass kar dete hain (`hrmsAuth.ts:174`).

---

## Flow 2: Order-to-Cash (O2C) — Item to Customer Payment & Statement

**Triggered By:** Sales Executive quote create karne se leke Warehouse dispatch, Invoice AR posting, aur Customer payment collection tak.

```mermaid
sequenceDiagram
    participant C as Sales / Accounts User
    participant API as Backend APIs
    participant App as ApprovalWorkflowService
    participant DB as MongoDB
    participant GL as PostingEngine / EventBus

    C->>API: 1. API-0105 POST /api/v1/books/sales/customers
    opt openingBalance > 0
        API->>GL: CUSTOMER_OPENING_BALANCE (AR Dr / Opening Equity Cr)
    end
    C->>API: 2. API-0089 POST /api/v1/books/items
    C->>API: 3. API-0225 POST /api/v1/books/sales/quotes
    C->>API: 4. API-0229 POST /api/v1/books/sales/quotes/:id/convert-to-sales-order
    API->>DB: Quote(Accepted) + SalesOrder(Confirmed) + Item.committedStock += qty
    C->>API: 5. API-0236 POST /api/v1/books/sales/sales-orders/:id/fulfill
    API->>DB: ACID Transaction -> SO(PartiallyFulfilled/Invoiced) + Backorder(-BO)
    C->>API: 6. API-0237 POST /api/v1/books/sales/sales-orders/:id/convert-to-delivery-challan
    API->>DB: DeliveryChallan(Delivered) + Item.stock -= qty & committedStock -= qty
    API->>GL: DELIVERY_CHALLAN_ISSUED (COGS Dr / Inventory Asset Cr)
    C->>API: 7. API-0238 POST /api/v1/books/sales/sales-orders/:id/convert-to-invoice
    API->>GL: INVOICE_APPROVED (AR Dr / Sales Revenue & Output Tax Cr)
    C->>API: 8. API-0258 POST /api/v1/books/sales/payments-received
    API->>GL: PAYMENT_RECEIVED (Bank Dr / AR Cr) + PAYMENT_RECEIVED_CREATED
    API->>DB: Invoice.balanceDue -= amountApplied -> Paid / PartiallyPaid
```

### Exact Chained Data & State Transitions
1. **Customer (`API-0105`):** Returns `data._id` (`customerId`). Optional `openingBalance > 0` triggers `PostingEngine.handleEvent('CUSTOMER_OPENING_BALANCE')`.
2. **Catalog Item (`API-0089`):** Returns `data._id` (`itemId`) with `type: 'goods'`.
3. **Quote (`API-0225`):** Takes `customer` + `items[].item`; non-Draft checks `ApprovalWorkflowService.evaluateApprovalNeed('quotes', total)`. Output `data._id` (`quoteId`).
4. **Quote -> Sales Order (`API-0229`):** Converts Quote -> `SalesOrder` (`SO-XXXXX`, `status: 'Confirmed'`), sets `quote.status = 'Accepted'` + `quote.salesOrderId`, increments `Item.committedStock += qty`.
5. **Partial Fulfillment (`API-0236`):** Runs inside `mongoose.startSession()` (`SalesOrderFulfillmentService.ts:15-98`); updates `items[].quantityFulfilled`. Agar remaining qty > 0 ho toh automatic Draft Backorder `SO-XXXXX-BO` (`backorderOf`) create hota hai.
6. **Sales Order -> Delivery Challan (`API-0237`):** Creates `DC-XXXXX` (`Delivered`), deducts `Item.stock`, `currentStock`, `stockQuantity` and releases `committedStock`, then fires `PostingEngine('DELIVERY_CHALLAN_ISSUED')`.
7. **Invoice (`API-0238` or direct `API-0239`):** Direct `API-0239` checks `invoices` approval rule (`Pending Approval` if triggered), warna `Open` + `PostingEngine('INVOICE_APPROVED')` + `EventBus.emitAsync('INVOICE_CREATED')`.
8. **Payment Collection (`API-0258`) or Credit Note Auto-Allocation (`API-0265` + `API-0264`):**
   - `API-0258`: Takes `{ customer, amount, paymentMode, depositTo, invoices: [{ invoice, amountApplied }] }`. Updates `Invoice.balanceDue` -> `'Paid'` / `'PartiallyPaid'`, posts `PAYMENT_RECEIVED` GL, emits `PAYMENT_RECEIVED_CREATED`.
   - `API-0265` + `API-0264`: `autoAllocateCreditNote` allocates open CreditNote balance across oldest unpaid customer invoices inside ACID session.
9. **Reconciliation Statement (`API-0107` `GET /api/v1/books/sales/customers/:id/statement`):** Computes `openingBalance + debits (Invoices) - credits (Payments + CreditNotes) = closingBalance`.

### Failure & Integrity Notes
- `API-0229`, `API-0237`, `API-0238` conversion endpoints look up documents via `findById` without `tenantFilter` and execute non-transactionally (unlike `API-0236` fulfillment and `API-0264` credit-note allocation, which DO use `startSession()`).

---

## Flow 3: Procure-to-Pay (P2P) & Inbound Warehouse Slotting

**Triggered By:** Vendor onboarding se Purchase Order, GRN Receipt, Putaway Bin Slotting, Landed Cost Capitalization, Vendor Bill, aur Bank Disbursement tak.

```mermaid
flowchart LR
    V["API-0141 Create Vendor"] --> VO["API-0153 Approve Onboarding"]
    VO --> PO["API-0188 Create PO"]
    PO --> POA["API-0192 / API-0193 Hierarchical PO Approval"]
    POA --> GRN["API-0195 PO -> GRN Receive"]
    GRN --> PUT["API-1138 Complete Putaway (ATP Active)"]
    GRN --> LC["API-0348 Apply Landed Cost (FIFO Layer)"]
    POA --> BILL["API-0198 Create Bill / API-0196 Convert PO->Bill"]
    BILL --> PM["API-0208 Payment Made -> Bill Paid"]
    BILL --> VC["API-0220 Vendor Credit (Debit Note)"]
```

### Exact Chained Sequence
1. **Vendor & Onboarding (`API-0141` -> `API-0153`):** `updateVendorOnboarding` with `{ status: 'Approved' }` auto-sets `portalAccess = true, portalAccessStatus = 'Invited'`.
2. **Purchase Order & Hierarchical Approval (`API-0188` -> `API-0192` / `API-0193`):**
   - `PurchaseOrderApprovalService.requestApproval` (`API-0192`): auto-approves PO `<= 50,000` (`ManagerApproved`, `Issued`); higher amounts move to `'Pending'` until Manager approval (`API-0193`).
3. **Inbound Receiving & Putaway Slotting (`API-0195` -> `API-1138`):**
   - `convertToReceive` (`API-0195`): sets `po.status = 'Received'`, increments `Item.stockOnHand`, inserts GRN doc in `purchasereceives`.
   - `completePutaway` (`API-1138`): sets Putaway `'Completed'`, places qty in sellable bin (`ATP Active`), writes `PUTAWAY` row to `StockLedger`.
4. **Landed Cost Capitalization (`API-0348`):** Allocates freight/customs charges onto `Item.purchaseRate` + pushes FIFO `costLayers`, posts `PostingEngine('LANDED_COST_APPLIED')`.
5. **Vendor Bill (`API-0196` or direct `API-0198`):** Non-Draft approved `API-0198` fires `EventBus('BILL_CREATED')` + `PostingEngine('BILL_APPROVED')` (Expense/COGS Dr + Input Tax Cr / AP Cr). *(Gap: `API-0196` `convertToBill` creates `Open` Bill without firing `BILL_APPROVED` GL!)*
6. **Vendor Payment & Debit Note (`API-0208`, `API-0220`):**
   - `API-0208`: Posts `PostingEngine('PAYMENT_MADE')` (AP Dr / Bank & TDS Cr) and decrements linked `Bill.balanceDue` -> `'Paid'`.
   - `API-0220`: Posts `PostingEngine('VENDOR_CREDIT_APPROVED')` (AP Dr / Purchase Returns Cr).

---

## Flow 4: WMS Stock Operations, Manufacturing BOM & RMA Returns

```mermaid
sequenceDiagram
    participant W as Warehouse / Prod Staff
    participant API as Inventory APIs
    participant Ledger as StockLedger + Item
    participant GL as PostingEngine / LedgerService

    W->>API: 1. API-0298 + API-0303 Create Warehouse & Add Storage Bins
    W->>API: 2. API-0309 Dispatch Transfer Order -> In-Transit
    API->>Ledger: Source bin stock -= qty + StockLedger(IN_TRANSIT)
    API->>GL: STOCK_TRANSFER_DISPATCHED
    W->>API: 3. API-0310 Receive Transfer Order -> Received
    API->>Ledger: Dest bin stock += qty + StockLedger(ACTIVE_STORAGE_BINS)
    API->>GL: STOCK_TRANSFER_RECEIVED
    W->>API: 4. API-1125 Execute Move Order (Bin-to-Bin)
    API->>Ledger: Source/Dest bin update + StockLedger(MOVE_ORDER)
    W->>API: 5. API-0353 Reconcile Cycle Count Variance
    API->>Ledger: Auto ADJ-CC-XXXXX + Item.warehouseStock update
    API->>GL: INVENTORY_ADJUSTMENT
    W->>API: 6. API-0285 Complete Work Order (BOM Production)
    API->>Ledger: Deduct BOM components + Increment Finished Good + StockLedger(WORK_ORDER)
    API->>GL: Finished Goods + Scrap Dr / Raw Material & 12% Overhead Cr
    W->>API: 7. API-0985 Receive & Restock Sales Return (RMA)
    API->>Ledger: Restock Item + StockLedger(SALES_RETURN)
```

- **Auth Note:** Ye sabhi routes `/api/v1/books/inventory/*` par `verifyCapyngenToken` + `requireBooksSubscription` ke saath protected hain, lekin unke exact `/api/v1/inventory/*` mirror mounts (`app.ts:757-777`) par `verifyCapyngenToken` missing hai (`Critical` finding).

---

## Flow 5: Hierarchical Approval Workflow & Period-End Financial Closing

1. **Configure Thresholds (`API-0042` `PUT /api/v1/approvals/rules/:module`):** Sets `thresholdAmount`, `autoApproveBelowThreshold`, `requireParentRoleApproval`, `approverRoles` across 13 `SUPPORTED_APPROVAL_MODULES`.
2. **Transaction Submission (`API-0047` or inline during Create):** Subordinate employee ka transaction exceeding threshold `ApprovalRequest(status: 'Pending', parentRoleId)` banata hai.
3. **Manager Decision (`API-0048` Approve / `API-0049` Reject):**
   - `canUserApprove` allows `Admin`/`Owner` OR matching `parentRoleId` OR role in `approverRoles`.
   - **Approve:** Saves `ApprovalRequest(status: 'Approved')`, activates source document (`Open`/`Confirmed`/`Issued`/`Delivered`/`Published`), mutates `Item` stock / `committedStock`, aur `PostingEngine` / `LedgerService` GL post karta hai *(non-atomic!)*.
   - **Reject:** Reverts source document to `'Draft'` (ya `'Void'` for `payments_made`) with `approvalStatus: 'Rejected'` & `rejectionReason`.
4. **Bank Reconciliation (`API-0434` -> `API-0425` / `API-0427`):** Statements import hone par rule matching / manual confirm automatic `Journal(RECON-...)` + `LedgerService.postTransaction` execute karta hai aur `unreconciledBalance` adjust karta hai.
5. **Transaction Lock & Year-End Close (`API-0520` -> `API-0451` -> `API-0454`):** Accountant period lock set karta hai, closing preview check karta hai (`unreconciledFeeds`, `draftJournals`), aur execute par `Income`/`Expense` accounts ko `Retained Earnings` mein zero-out karke `FiscalYear.isClosed = true` lock kar deta hai.

---

## Flow 6: HRMS Payroll & Expense Reimbursement to Books GL

1. **Onboarding & Compensation (`API-0599` -> `API-0613`):** Creates Employee (`EMP-...`), configures CTC + EPF/ESIC/TDS/PT structure (`SalaryStructure`).
2. **Monthly Payroll Run (`API-0616` -> `API-0618` -> `API-0619` -> `API-0620`):**
   - `process` generates `PayrollBatch` + per-employee `Payslip` records.
   - `approve` marks batch Approved and posts `PostingEngine('PAYROLL_FINALIZED')`.
   - `disburse` posts `PostingEngine('PAYROLL_DISBURSED')`.
   - `API-0620`, `API-0621`, `API-0622` export HDFC/ICICI Bank CSV, EPF ECR `.txt`, and ESIC `.csv` files.
3. **Employee Expense Claims (`API-0625` -> `API-0627` -> `API-0628` -> `API-0629` -> `API-0630`):** Multi-stage workflow (`Draft` -> `Submitted` -> `Manager_Approved` -> `Finance_Approved` triggering `PostingEngine('EMPLOYEE_EXPENSE_APPROVED')` -> `Paid` triggering `PostingEngine('EMPLOYEE_EXPENSE_REIMBURSED')`).

---

## Flow 7: Billing Subscriptions, Customer Portal & Outbound/Inbound Webhooks

1. **Catalog & Subscription Setup:** Create `Plan` (`API-0679`), `Addon` (`API-0684`), `Coupon` (`API-0689`), and customer `RecurringInvoice` (`API-0698`).
2. **Outbound Webhook Subscription & Dispatch (`API-0776` -> `API-0781` / `API-0783`):** Generates `whsec_live_<hex>` signing key; `test-ping` signs `X-Billing-Signature: t=...,v1=...` with HMAC-SHA256 and delivers payload (`API-0783` `/emit` simulates delivery logs locally).
3. **Inbound Cross-Product Webhooks (`API-0784`, `API-0785`, or Shared `API-0060`–`0067`):** External HRMS payroll or CRM won deals record `LifecycleEvent` and auto-create Salary Expense / Customer / Employee documents.
4. **Customer Self-Service Portal (`API-0068` -> `API-0069` -> `API-0070`):** Generates cryptographically signed HMAC portal token (`API-0068`), enabling customers to inspect Statements (`API-0069`) and Open Invoices (`API-0070`) using `?token=`. *(Warning: Legacy `API-0121` generates predictable unsigned `cust_<id>` tokens!)*
