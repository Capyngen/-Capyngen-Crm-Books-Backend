# Orinite CRM <-> ERP (Books / Billing / Inventory) Webhook & Sync Integration Specification

**Purpose:** This document defines the exact integration contracts between **Orinite CRM** and **Orinite ERP (`Books` / `Billing` / `Inventory`)** so that CRM clients and won deals flow seamlessly into ERP without duplicate data entry, and ERP billing/quote status updates flow back to CRM.

It covers:
1. **Live ERP Inbound Endpoints** available today for CRM to call
2. **What the CRM Developer Needs to Build** (outbound triggers, payloads, inbound webhook receiver)
3. **What the ERP Team Needs From the CRM Developer** (shared-DB alignment, auth confirmation, CRM webhook & schema details)

---

## Architecture Overview: Client = Customer Across ERP

In Orinite ERP, CRM **Clients** become ERP **Customers** (used in Quotes, Sales Orders, Delivery Challans, Invoices, Subscriptions, Customer Statements, and Ledger Receivables).

Currently, the ERP `Customer` Mongoose model (`D:\backend\src\domains\billing\models\Customer.ts`) maps the model name `'ClientAccount'` to MongoDB collection `'customers'`, while selected ERP read paths (`findCustomerById`, `CustomerPortalService`, `dashboardController`) also fall back to `'clientaccounts'`. However, standard customer listing (`getCustomers`) currently queries `'customers'`.

Therefore, **one of two integration modes** must be finalized with the CRM team (Webhook Push Sync vs. Shared-DB Collection Sync — or both).

---

## 1. Live ERP Inbound Endpoints (Available Today)

All endpoints below are mounted on the ERP backend (`D:\backend\src\app.ts`):
- Base Paths: `/api/v1/integration/*` (alias `/api/v1/integrations/*`)
- **Authentication Guard:** Protected by `verifyCapyngenToken` (`Authorization: Bearer <JWT>` signed with `ACCESS_TOKEN_SECRET`, or Orinite proxy token with `x-subdomain` / `x-org-id`).
- **Tenant Header Requirement:** `validateIntegrationPayload` requires `companyId` or `orgId` via request body (`companyId` / `orgId`) or headers (`x-org-id` / `x-company-id`).

### 1.1 CRM Contact / Client Sync -> ERP Customer
- **Endpoint:** `POST /api/v1/integration/crm/contact-sync` (alias: `POST /api/v1/integrations/crm/contact-sync`)
- **Headers:**
  - `Authorization: Bearer <token>`
  - `Content-Type: application/json`
  - `x-org-id: <companyId>` (or pass `companyId` / `orgId` in JSON body)
- **Request Body:**
```json
{
  "companyId": "67f1234567890abcdef12345",
  "name": "Acme Enterprises Pvt Ltd",
  "email": "accounts@acme.example.com",
  "phone": "+91-9876543210",
  "company": "Acme Enterprises",
  "address": "123 MG Road, Bengaluru, Karnataka 560001"
}
```
- **Required Fields (Current ERP Validation):**
  - `companyId` (or `orgId` in body or `x-org-id` / `x-company-id` header)
  - `name`
  - `email`
- **Current ERP Behavior:**
  - Upserts in MongoDB `'customers'` collection matching `{ $or: [{ orgId: companyId }, { companyId }], email }`.
  - Returns `200/201`:
    ```json
    {
      "success": true,
      "message": "Customer synced successfully",
      "customer": { "...": "..." }
    }
    ```
- **Important Current Limitations to Coordinate:**
  1. `name` and `email` are currently mandatory (a CRM client without email will be rejected).
  2. `address` is accepted in the payload destructuring (`integrationRoutes.ts`) but not yet mapped into structured `billingAddress` / `shippingAddress`.
  3. CRM `_id` (e.g., from `'clientaccounts'`) is not yet preserved as the ERP `Customer._id` when created via `/crm/contact-sync` (a new `ObjectId` is generated unless matched by email), and `source: 'crm'` / `crmClientId` are not yet persisted by this endpoint.

---

### 1.2 CRM Deal Won -> Auto-Create Draft Quote in Billing/Books
- **Endpoint:** `POST /api/v1/integration/crm/deal-won`
- **Headers:**
  - `Authorization: Bearer <token>`
  - `Content-Type: application/json`
  - `x-org-id: <companyId>`
- **Request Body:**
```json
{
  "companyId": "67f1234567890abcdef12345",
  "dealName": "Annual Enterprise SaaS License",
  "dealAmount": 120000,
  "customerId": "67f9999999990abcdef99999",
  "customerName": "Acme Enterprises Pvt Ltd",
  "customerEmail": "accounts@acme.example.com",
  "customerPhone": "+91-9876543210"
}
```
*(Fallback aliases accepted for customer lookup: `clientId`, `clientName`)*
- **Required Fields (Current ERP Validation):**
  - `companyId` (or `orgId` / `x-org-id` / `x-company-id`)
  - `dealAmount` (strictly `typeof dealAmount === 'number' && dealAmount > 0`)
- **Current ERP Behavior:**
  - Resolves `customerId` (`req.body.customerId || req.body.clientId`), falls back to finding by `customerEmail`, or creates a new `Customer` if needed.
  - Emits internal event `EVENTS.CRM_DEAL_WON` (`quoteListeners.ts`), which auto-generates a **Draft Quote** (`QT-CRM-<ts>-<rand>`, `status: 'Draft'`, `approvalStatus: 'Draft'`, `subTotal: dealAmount`, `total: dealAmount`, 30-day `expiryDate`, single line item `"Generated from CRM Deal: <dealName>"`).
  - Returns:
    ```json
    {
      "success": true,
      "message": "Deal Won event received. Draft Quote generated successfully in Billing.",
      "customerId": "67f9999999990abcdef99999"
    }
    ```

---

### 1.3 Billing Lifecycle Inbound Deal Event (Audit Log Endpoint)
- **Endpoint:** `POST /api/v1/billing/events/inbound/crm-deal`
- **Access Guard:** `verifyCapyngenToken` + `requireProduct('billing')`
- **Request Body:**
```json
{
  "dealName": "Annual Enterprise SaaS License",
  "clientName": "Acme Enterprises Pvt Ltd",
  "dealValue": 120000,
  "billingCycle": "annual"
}
```
- **Current ERP Behavior:** Logs a `LifecycleEvent` (`eventType: 'crm.deal_won'`, `domain: 'billing'`, `status: 'DELIVERED'`). Note: Unlike `/api/v1/integration/crm/deal-won`, this endpoint logs the lifecycle audit record only and does **not** auto-generate a Quote or Subscription.

---

## 2. What the CRM Developer Needs to Build

To complete full end-to-end CRM <-> ERP integration, the CRM backend needs the following components:

### 2.1 Outbound Webhook / Event Triggers (CRM -> ERP)
Fire reliable webhooks (with retry on 5xx/network failure and idempotency keys) whenever the following CRM actions occur:

1. **Client Created / Updated (`client.created` / `client.updated`):**
   - Trigger when a Lead converts to Client, a new Client is created, or Client contact/GST/billing details are edited.
   - Send client details to ERP (`/api/v1/integration/crm/contact-sync` — or agreed expanded webhook endpoint) including:
     - `companyId` / `orgId` (tenant ID)
     - `crmClientId` (CRM's Mongo `_id` for `'clientaccounts'`)
     - `name` (Display Name / Company Name)
     - `email`, `phone`
     - Structured `billingAddress` / `shippingAddress` (street, city, state, country, zip)
     - Tax details (`gstin` / `taxId` / `pan`, `placeOfSupply`, `currency`, `paymentTerms`)
     - Primary & additional contacts (`firstName`, `lastName`, `email`, `phone`)
     - `updatedAt` timestamp for idempotent ordering

2. **Deal Marked "Won" (`deal.won`):**
   - Trigger when a CRM Deal/Opportunity moves to `Won` stage.
   - Call `POST /api/v1/integration/crm/deal-won` (or agreed unified webhook) with:
     - `companyId`, `crmDealId`, `dealName`, numeric `dealAmount`, `currency`
     - `customerId` (`crmClientId`), `customerName`, `customerEmail`, `customerPhone`
     - Optional line items (if products/services & quantities are selected on the CRM deal) and desired ERP target (`quote` vs `sales_order` vs `subscription`).

3. **Client Deactivated / Archived (`client.deleted` / `client.archived`):**
   - Notify ERP so the corresponding customer is marked `inactive` cleanly (instead of hard-deleting customers that already have invoices/ledger entries).

### 2.2 Authentication Support for Server-to-Server Calls
- **Critical Technical Note:** `/api/v1/integration/*` is currently guarded by `verifyCapyngenToken` (user/proxy JWT).
- If CRM fires **background/async webhooks** (where no user JWT exists in headers), `verifyCapyngenToken` will return `401 Unauthorized`.
- **CRM Dev Action Required:** Either:
  - **(A)** Forward the logged-in user's JWT (`Authorization: Bearer <token>` + `x-org-id`), **OR**
  - **(B)** Implement signed server-to-server webhook headers (recommended for reliable async webhooks):
    - `X-CRM-Event: <event_name>`
    - `X-CRM-Org: <companyId>`
    - `X-CRM-Timestamp: <unix_seconds>`
    - `X-CRM-Signature: t=<unix_seconds>,v1=<hmac_sha256_hex>`
    *(So ERP can verify HMAC signatures without depending on an active user session.)*

### 2.3 CRM Inbound Webhook Receiver (ERP -> CRM)
ERP Billing already supports outbound webhook subscriptions (`POST /api/v1/billing/events/subscriptions` with `{ url, description, events, isActive }`, returning signing secret `whsec_live_...`).

ERP sends these signed headers on every delivery:
- `X-Billing-Signature: t=<unixTimestamp>,v1=<hmac_sha256_hex>` (HMAC-SHA256 over `"${timestamp}.${JSON.stringify(payload)}"`)
- `X-Billing-Event`
- `X-Billing-Org`

**CRM Dev needs to expose an endpoint** (e.g. `POST /api/crm/webhooks/erp`) that:
1. Verifies `X-Billing-Signature` using the shared subscription secret (`whsec_live_...`).
2. Handles idempotency cleanly (safe on retries).
3. Updates CRM client/deal timeline status when ERP fires events such as quote acceptance, invoice creation/payment, or subscription status changes.

---

## 3. What the ERP Team Needs From the CRM Developer

Please share the following details so both systems can be aligned and tested end-to-end:

| # | Requirement from CRM Team | Why It Is Needed |
|---|---|---|
| **1** | **Decision: Shared-DB Read (`clientaccounts`) vs Webhook Push (`customers`)** | Right now CRM writes Clients into MongoDB `'clientaccounts'`, while ERP `Customer` model uses `'customers'`. Confirm whether CRM & ERP share the same MongoDB database for tenants and if ERP should also auto-sync directly from `'clientaccounts'` (like HRMS -> Books), OR strictly rely on CRM calling `/crm/contact-sync`. |
| **2** | **Actual MongoDB Schema / Sample JSON of `'clientaccounts'` & `'deals'`** | Exact field names and types (e.g., `companyId` as `ObjectId` vs `string`, nested `primaryContact`, `gstin`, `billingAddress`, `dealAmount`) so ERP maps CRM clients 1:1 without missing fields. |
| **3** | **Auth Mechanism Confirmation for Webhook Calls** | Confirm whether CRM will pass `Authorization: Bearer <JWT>` on synchronous actions or use HMAC secret (`X-CRM-Signature`) for async server-to-server webhooks. |
| **4** | **CRM Inbound Webhook URL & Expected Payload Format** | Endpoint URL on CRM staging/prod where ERP should push Billing/Books lifecycle events (`quote.*`, `invoice.*`, `subscription.*`), plus verification secret/headers CRM expects. |
| **5** | **Single-Product Tenant Behavior** | Confirm what CRM should display/do if a company has **CRM only** (without Billing/Books enabled) vs **CRM + Books/Billing** enabled (`403` / module-not-purchased graceful handling). |
| **6** | **CRM Staging URL + Test Company Credentials** | Working CRM staging environment URL and test tenant login (plus a tenant that has CRM + Books/Billing enabled) so we can run full cross-product E2E testing together. |

---

## 4. Recommended Next Step for Joint E2E Launch Verification

1. CRM dev shares items **#1–#6** above and implements outbound triggers (`client.created/updated`, `deal.won`) + inbound ERP webhook receiver.
2. ERP team extends `/api/v1/integration/crm/contact-sync` (or shared-DB `'clientaccounts'` sync if chosen) to preserve `crmClientId`, `source: 'crm'`, addresses, and HMAC webhook auth if selected.
3. Run joint E2E test:
   - Create Client in CRM -> Verify immediate visibility as Customer in ERP Books/Billing (without duplicate entry).
   - Mark Deal Won in CRM -> Verify Draft Quote created in Billing -> Convert to Sales Order / Invoice -> Record Payment -> Verify payment/status reflected back in CRM.
