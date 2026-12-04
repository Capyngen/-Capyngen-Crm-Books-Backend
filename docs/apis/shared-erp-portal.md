# Module API Documentation: Shared Upload, Integrations, Customer Portal & ERP v3

> **Scope:** **22 APIs** (`API-0059`–`API-0080`) covering AWS S3 File Upload (`1`), HRMS/CRM Integrations (`8`, including `/integration/*` and `/integrations/*` aliases), Customer Portal (`3`), and ERP v3 Unified Operations (`10`).
> **Source of Truth:** Direct static inspection of `src/app.ts:623-627`, `src/routes/uploadRoutes.ts`, `src/core/middlewares/upload.ts`, `src/routes/integrationRoutes.ts`, `src/domains/books/listeners/journalListeners.ts`, `src/domains/billing/listeners/quoteListeners.ts`, `src/domains/books/routes/customerPortalRoutes.ts`, `src/domains/billing/controllers/customerPortalController.ts`, `src/domains/billing/services/CustomerPortalService.ts`, `src/routes/erpV3Routes.ts`, `src/core/services/EnterpriseV3MasterService.ts`, `src/core/models/ERPConfig.ts`, aur `src/core/middlewares/apiContract.ts`.

---

### API-0059: Single File Attachment Upload (`POST /api/v1/upload`)

**1. Overview**
- **Purpose & Business Use Case:** Authenticated user ko ek attachment file AWS S3 bucket (`AWS_S3_BUCKET`, default `claveecom`) par upload karke uska public S3 URL return karta hai.
- **Method & Full Endpoint:** `POST /api/v1/upload`
- **Module, Handler & Source:** `Shared - File Upload` | `upload.single('file')` + inline handler | `src/routes/uploadRoutes.ts:7-14` (mount `src/app.ts:623`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` (`src/core/middlewares/hrmsAuth.ts:6-112`) — valid Bearer/cookie JWT + `employees` lookup + subdomain isolation required.
- **Middleware Chain:** `cors` (`app.ts:119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source` middleware (`L584`) -> `verifyCapyngenToken` (`uploadRoutes.ts:7`) -> `upload.single('file')` (`uploadRoutes.ts:7`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookie `accessToken_hrms` / `accessToken`) | `Bearer <JWT_TOKEN>` | JWT token verified by `verifyCapyngenToken`. |
| `Content-Type` | Yes | `multipart/form-data; boundary=---` | Multipart form upload for `multer`. |
| `x-subdomain` | No | `acme` | Tenant isolation verification header. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `multipart/form-data`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `file` | `File (binary)` | Yes | No | None | **Explicit MIME type ya file size limit `None`** (`multer({ storage: multerS3(...) })` mein koi `limits` ya `fileFilter` nahi hai, `upload.ts:13-25`). | Single uploaded file attachment. |

- **Storage Location:** AWS S3 bucket `process.env.AWS_S3_BUCKET || 'claveecom'`, region `process.env.AWS_REGION || 'ap-south-1'`, `acl: 'public-read'`, object key `attachments/${Date.now()}-${Math.round(Math.random() * 1e9)}-${file.originalname}` (`upload.ts:5-24`).

**7. Success Response**
- **Status `200 OK` (wrapped by `apiContract.ts:16-34`):**
  Handler emits `res.json({ success: true, url: fileUrl })`; `apiContract` puts `url` inside `data`:
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "url": "https://claveecom.s3.ap-south-1.amazonaws.com/attachments/1733043000000-123456789-invoice.pdf"
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `apiContract.ts:30` | Always `true`. |
| `message` | `string` | No | `apiContract.ts:31` | `'Request successful'`. |
| `data.url` | `string` | No | `req.file.location` (`uploadRoutes.ts:12`) | Public S3 object URL. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `No file uploaded` | Request mein `file` part missing ho (`uploadRoutes.ts:8-9`). |
| `401` | None | `Access Denied: Missing Capyngen Token` | Missing JWT (`hrmsAuth.ts:20`). |
| `401` | None | `User not found in Capyngen Ecosystem` / `Invalid or Expired Capyngen Session` | Token user missing ya invalid (`hrmsAuth.ts:54,110`). |
| `403` | None | `Tenant Isolation Violation...` | Subdomain mismatch (`hrmsAuth.ts:100`). |
| `500` | None | `<S3 / Multer error message>` | AWS credentials invalid ya S3 network error (`next(err)` -> `errorHandler.ts:3-12`). |

**9. Complete Flow**
1. `verifyCapyngenToken` user authenticate karke `req.user` & `req.org` set karta hai.
2. `multerS3` incoming stream directly AWS S3 `attachments/<ts>-<rand>-<originalname>` key par `public-read` ACL ke saath upload karta hai.
3. `req.file` missing hone par `400`; upload complete hone par `req.file.location` `200` JSON (`apiContract` wrapped) mein return karta hai.

```mermaid
sequenceDiagram
    participant C as Client
    participant V as verifyCapyngenToken
    participant M as Multer-S3
    participant S3 as AWS S3
    C->>V: POST /api/v1/upload (multipart file + JWT)
    V->>M: Auth ok -> stream file
    M->>S3: PutObject (acl: public-read)
    S3-->>M: location URL
    M-->>C: 200 { success:true, data:{ url } }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
- **Third-Party Call:** AWS S3 (`@aws-sdk/client-s3`, `PutObject` via `multer-s3`, timeout/retry: AWS SDK defaults).

**12. Security and Performance**
- **High Risk (`src/core/middlewares/upload.ts:13-25`):** Missing `limits.fileSize` and `fileFilter` -> DoS via huge files ya malicious `.html`/`.svg`/`.exe` uploads with `acl: 'public-read'`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/upload" \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -F "file=@/path/to/receipt.pdf"
```

**14. Observations**
- **High (`src/core/middlewares/upload.ts:13-25`):** Unbounded upload size aur missing MIME whitelist + `public-read` ACL.

---

### API-0060: HRMS Payroll Finalized Inbound Integration (`POST /api/v1/integration/hrms/payroll-finalized`)

**1. Overview**
- **Purpose & Business Use Case:** Upstream HRMS se payroll finalize webhook accept karke synchronous `EventBus` (`EVENTS.PAYROLL_FINALIZED`) ke zariye Books mein balanced Salary Expense / TDS / PF / Salaries Payable `Journal` create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/integration/hrms/payroll-finalized`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler | `src/routes/integrationRoutes.ts:24-43` (mount `src/app.ts:624`)
- **Status & Version:** Active (Canonical for `integrationRoutes.ts:24`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** — Koi JWT ya HMAC webhook signature verification nahi hai; sirf `validateIntegrationPayload` middleware (`integrationRoutes.ts:10-18`) checks non-empty `companyId`/`orgId`.
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source` injector (`L584`) -> `validateIntegrationPayload` (`integrationRoutes.ts:10-18`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload required. |
| `x-org-id` / `x-company-id` | Conditional (agar body mein `companyId`/`orgId` na ho) | `6aa797278d301b4735f1d322` | Fallback tenant ID read by `validateIntegrationPayload` (`integrationRoutes.ts:11`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` | `string` | Conditional (ya `orgId` / header) | No | Header fallback | Must be truthy (`L11-14`) | Organization/Company ID. |
| `orgId` | `string` | Conditional (ya `companyId` / header) | No | Copied from `companyId` (`L16`) | Must be truthy | Alternate org ID field. |
| `totalSalary` | `number` | Yes | No | None | `typeof totalSalary === 'number' && totalSalary > 0` (`L28`) | Gross salary expense debit amount. |
| `totalTds` | `number` | No | Yes | `0` (`journalListeners.ts:107`) | None (`> 0` hone par TDS Payable line add hoti hai) | Tax deducted at source credit amount. |
| `totalPf` | `number` | No | Yes | `0` (`journalListeners.ts:107`) | None (`> 0` hone par PF Payable line add hoti hai) | Provident Fund credit amount. |
| `payrollMonth` | `string` | No | Yes | `'the month'` / `'the period'` | None | Label used in journal notes & response message. |
| `notes` | `string` | No | Yes | None | Documented in JSDoc `L22` only (`journalListeners` mein read nahi hota). | Optional notes. |

- **Complete Valid JSON Example:**
```json
{
  "companyId": "6aa797278d301b4735f1d322",
  "payrollMonth": "2026-11",
  "totalSalary": 500000,
  "totalTds": 45000,
  "totalPf": 30000,
  "notes": "November 2026 final payroll run"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "companyId": "6aa797278d301b4735f1d322",
  "totalSalary": 500000
}
```
- **File Uploads:** `None`

**7. Success Response**
- **Status `200 OK` (wrapped by `apiContract.ts:16-34`):**
```json
{
  "success": true,
  "message": "Payroll finalized for 2026-11. Journal entry generated successfully in Books.",
  "data": {}
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `integrationRoutes.ts:36` | Always `true`. |
| `message` | `string` | No | `integrationRoutes.ts:37` | Confirmation with `payrollMonth`. |
| `data` | `object` | No | `apiContract.ts:18` | `{}` added by `apiContract`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `validateIntegrationPayload` ko tenant ID na mile (`integrationRoutes.ts:13`). |
| `400` | None | `Invalid totalSalary amount. Must be a positive number.` | `totalSalary` missing, non-number, ya `<= 0` (`integrationRoutes.ts:29`). |
| `500` | None | `Failed to process payroll in Books` (`apiContract` drops top-level `error` on `success:false`, returning `data: null`! See `apiContract.ts:16-20`) | `journalListeners` throws double-entry validation ya MongoDB save error (`integrationRoutes.ts:41`). |

**9. Complete Flow**
1. `validateIntegrationPayload` extracts `companyId`/`orgId` from body or headers and normalizes `req.body.companyId` & `req.body.orgId`.
2. Handler validates `typeof totalSalary === 'number' && totalSalary > 0`.
3. `await eventBus.emitAsync(EVENTS.PAYROLL_FINALIZED, { payrollData: req.body, companyId })` invokes `journalListeners.ts:104-134`.
4. Listener computes `netPayable = totalSalary - totalTds - totalPf`, validates `toFixed2(Debits) === toFixed2(Credits)`, aur `Published` `Journal` (`JRN-PAY-...`) DB mein save karta hai.
5. `200 OK` return hota hai; listener error par rethrow hoke `500` return hota hai.

```mermaid
sequenceDiagram
    participant H as HRMS Webhook Caller
    participant R as integrationRoutes.ts:24
    participant EB as eventBus (PAYROLL_FINALIZED)
    participant JL as journalListeners.ts:104
    participant DB as MongoDB (journals)
    H->>R: POST /api/v1/integration/hrms/payroll-finalized
    R->>R: validateIntegrationPayload + check totalSalary > 0
    R->>EB: emitAsync(EVENTS.PAYROLL_FINALIZED)
    EB->>JL: Build Salary/TDS/PF/Salaries Payable lines
    JL->>DB: new Journal(...).save()
    DB-->>JL: Saved
    JL-->>R: Promise resolved
    R-->>H: 200 Payroll finalized
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` (`Journal`) | `save` (`insertOne`) | `orgId, date, journalNumber: 'JRN-PAY-...', lineItems, subTotal, total, status: 'Published'` (`journalListeners.ts:118-128`) | `orgId` index (`Journal.ts`) | None |

**11. Side Effects & Dependencies**
- **Events:** Synchronous `await eventBus.emitAsync(EVENTS.PAYROLL_FINALIZED)` -> `journalListeners.ts:104`.

**12. Security and Performance**
- **Critical Security Gap (`src/app.ts:624`, `integrationRoutes.ts:10-43`):** Zero authentication / shared secret / HMAC check; koi bhi unauthenticated actor fake `Journal` entries post kar sakta hai.
- **Data Integrity Bug (`journalListeners.ts:108`):** Agar `totalTds + totalPf > totalSalary` ho, to `netPayable` negative ho jata hai (negative credit line) jabki total debits == credits still pass ho sakta hai unless schema rejects negative credits.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integration/hrms/payroll-finalized" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","payrollMonth":"2026-11","totalSalary":500000,"totalTds":45000,"totalPf":30000}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:24`):** Completely unauthenticated financial ledger-mutating endpoint.

---

### API-0061: CRM Deal Won Inbound Integration (`POST /api/v1/integration/crm/deal-won`)

**1. Overview**
- **Purpose & Business Use Case:** External CRM mein deal win hone par Customer resolve/auto-create karke `EVENTS.CRM_DEAL_WON` ke zariye Billing domain mein ek `Draft` `Quote` (`QT-CRM-*`, 30-day expiry) auto-generate karta hai.
- **Method & Full Endpoint:** `POST /api/v1/integration/crm/deal-won`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler | `src/routes/integrationRoutes.ts:49-95` (mount `src/app.ts:624`)
- **Status & Version:** Active (Canonical for `integrationRoutes.ts:49`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** — `validateIntegrationPayload` sirf `companyId`/`orgId` check karta hai; no JWT / webhook secret.
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source` injector (`L584`) -> `validateIntegrationPayload` (`L10`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-company-id` | Conditional | `6aa797278d301b4735f1d322` | Body missing hone par tenant ID fallback (`L11`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` / `orgId` | `string` | Yes (body/header) | No | Header fallback | Must be truthy (`L11-14`) | Organization ID. |
| `dealAmount` | `number` | Yes | No | None | `typeof dealAmount === 'number' && dealAmount > 0` (`L54`) | Total quote value. |
| `dealName` | `string` | No | Yes | `'Won Deal'` / `'Inbound CRM Deal'` | None | Reference number & line item description label. |
| `customerId` / `clientId` | `string (ObjectId)` | No | Yes | Auto-provisioned | `mongoose.Types.ObjectId.isValid` check (`L59`) | Existing Customer ObjectId; invalid/missing hone par email lookup/creation chalta hai. |
| `customerName` / `clientName` | `string` | No | Yes | `dealName \|\| 'CRM Inbound Customer'` | None | Name used if auto-creating customer. |
| `customerEmail` | `string` | No | Yes | `'inbound-crm@client.com'` (lookup) / `client-<ts>@inbound-crm.com` (create) | None | Lookup key & email if auto-creating customer. |
| `customerPhone` | `string` | No | Yes | `'+1 555-0100'` (`L73`) | None | Phone if auto-creating customer. |
| `currency` | `string` | No | Yes | None (`L47` JSDoc only; `quoteListeners` mein forward nahi hota). | None | Unused by listener. |

- **Complete Valid JSON Example:**
```json
{
  "companyId": "6aa797278d301b4735f1d322",
  "customerId": "66f1a0000000000000000001",
  "customerName": "Acme Industries",
  "customerEmail": "procurement@acme.example",
  "customerPhone": "+91 9800000000",
  "dealName": "Enterprise SaaS Annual Contract",
  "dealAmount": 120000,
  "currency": "INR"
}
```
- **Minimum Valid JSON Example:**
```json
{
  "companyId": "6aa797278d301b4735f1d322",
  "dealAmount": 120000
}
```
- **File Uploads:** `None`

**7. Success Response**
- **Status `200 OK` (wrapped by `apiContract.ts:16-34`):**
```json
{
  "success": true,
  "message": "Deal Won event received. Draft Quote generated successfully in Billing.",
  "data": {
    "customerId": "66f1a0000000000000000001"
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `integrationRoutes.ts:87` | `true`. |
| `message` | `string` | No | `integrationRoutes.ts:88` | Confirmation text. |
| `data.customerId` | `string (ObjectId)` | No | Resolved or auto-created `Customer._id` (`L89`) | Resolved Customer ID attached to generated Quote. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `validateIntegrationPayload` failed (`L13`). |
| `400` | None | `Invalid dealAmount. Must be a positive number.` | `dealAmount` invalid (`L55`). |
| `500` | None | `Failed to process deal in Billing` | Customer save or `quoteListeners` Quote save failure (`L93`). |

**9. Complete Flow**
1. `validateIntegrationPayload` validates `companyId`/`orgId`.
2. Handler validates `dealAmount > 0`.
3. If `customerId` is missing or not a valid ObjectId, searches `Customer.findOne({ $or: [{ orgId }, { companyId }], email })`; if missing, creates an `Active` `Customer`.
4. Sets `req.body.customerId` and emits `await eventBus.emitAsync(EVENTS.CRM_DEAL_WON, ...)`.
5. `quoteListeners.ts:6-44` creates a `Draft` `Quote` (`QT-CRM-<ts>-<rand>`, 30-day expiry). Returns `200` with `customerId`.

```mermaid
sequenceDiagram
    participant CRM as CRM Caller
    participant R as integrationRoutes.ts:49
    participant DB as MongoDB (customers & quotes)
    participant QL as quoteListeners.ts:6
    CRM->>R: POST /api/v1/integration/crm/deal-won
    R->>R: Validate companyId + dealAmount > 0
    opt customerId missing/invalid
        R->>DB: Customer.findOne / new Customer.save()
    end
    R->>QL: emitAsync(CRM_DEAL_WON)
    QL->>DB: new Quote(Draft, 30d expiry).save()
    R-->>CRM: 200 { success:true, data:{ customerId } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 (Conditional) | `clientaccounts` / `customers` (`Customer`) | `findOne` / `save` | `{ $or: [{ orgId }, { companyId }], email }` (`L60-77`) | `NOT VERIFIED` | None |
| 2 | `quotes` (`Quote`) | `save` | `companyId, orgId, customer, quoteNumber: 'QT-CRM-...', total: dealAmount, status: 'Draft'` (`quoteListeners.ts:16-38`) | `NOT VERIFIED` | None |

**11. Side Effects & Dependencies**
- **Events:** Synchronous `await eventBus.emitAsync(EVENTS.CRM_DEAL_WON)` -> `quoteListeners.ts:6`.

**12. Security and Performance**
- **Critical Security Risk (`src/app.ts:624`, `integrationRoutes.ts:49`):** Unauthenticated endpoint can pollute tenant Customer & Quote collections arbitrarily.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integration/crm/deal-won" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","dealName":"Q4 Enterprise Deal","dealAmount":120000,"customerEmail":"buyer@acme.example"}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:49`):** No authentication or webhook secret verification.

---

### API-0062: CRM Contact Sync (`POST /api/v1/integration/crm/contact-sync`)

**1. Overview**
- **Purpose & Business Use Case:** External CRM se customer contact ko tenant ke Billing `Customer` directory mein create ya update (upsert by org + email) karta hai.
- **Method & Full Endpoint:** `POST /api/v1/integration/crm/contact-sync`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler | `src/routes/integrationRoutes.ts:100-134` (mount `src/app.ts:624`)
- **Status & Version:** Active (Canonical for `integrationRoutes.ts:100`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** — `validateIntegrationPayload` (`companyId`/`orgId` check only).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source` injector (`L584`) -> `validateIntegrationPayload` (`L10`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-company-id` | Conditional | `6aa797278d301b4735f1d322` | Body missing hone par tenant fallback (`L11`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` / `orgId` | `string` | Yes | No | Header fallback | Must be truthy (`L11-14`) | Organization ID. |
| `name` | `string` | Yes | No | None | Truthy check (`L103`) | Customer contact name. |
| `email` | `string` | Yes | No | None | Truthy check (`L103`) | Customer email lookup key. |
| `phone` | `string` | No | Yes | `''` (on create) | None | Contact phone. |
| `company` | `string` | No | Yes | `name` (on create) | None | Mapped to `customer.companyName`. |
| `address` | `string \| object` | No | Yes | None | Destructured at `L102` par code mein save nahi hota (`unused`). | Ignored field. |

- **Complete & Minimum Valid JSON Example:**
```json
{
  "companyId": "6aa797278d301b4735f1d322",
  "name": "Ravi Sharma",
  "email": "ravi@acme.example",
  "phone": "+91 9811122233",
  "company": "Acme Pvt Ltd"
}
```
- **File Uploads:** `None`

**7. Success Response**
- **Status `200 OK` (wrapped by `apiContract.ts:16-34`):**
```json
{
  "success": true,
  "message": "Customer synced successfully",
  "data": {
    "customer": {
      "_id": "66f1...",
      "orgId": "6aa797278d301b4735f1d322",
      "companyId": "6aa797278d301b4735f1d322",
      "name": "Ravi Sharma",
      "email": "ravi@acme.example",
      "phone": "+91 9811122233",
      "companyName": "Acme Pvt Ltd",
      "status": "Active"
    }
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `L130` | `true`. |
| `message` | `string` | No | `L130` | `'Customer synced successfully'`. |
| `data.customer` | `object` | No | Mongoose `Customer` document (`L130`) | Created or updated customer document. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `validateIntegrationPayload` failure (`L13`). |
| `400` | None | `Customer name and email are required` | `name` ya `email` missing (`L104`). |
| `500` | None | `<error.message> \|\| 'Error syncing contact'` | DB save failure (`L132`). |

**9. Complete Flow**
1. `validateIntegrationPayload` extracts `companyId`/`orgId`.
2. Checks `name` and `email` presence.
3. Queries `Customer.findOne({ $or: [{ orgId }, { companyId }], email })`; updates if found else inserts new `Active` `Customer`.
4. Returns `200` with `customer` (`apiContract` wrapped).

```mermaid
sequenceDiagram
    participant CRM as CRM Caller
    participant R as integrationRoutes.ts:100
    participant DB as MongoDB (Customer)
    CRM->>R: POST /api/v1/integration/crm/contact-sync
    R->>DB: Customer.findOne by org + email
    alt Exists
        R->>DB: Update name/phone/companyName & save()
    else Not exists
        R->>DB: new Customer(...).save()
    end
    R-->>CRM: 200 { success:true, data:{ customer } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `clientaccounts` (`Customer`) | `findOne` then `save` | `{ $or: [{ orgId: companyId }, { companyId }], email }` (`L107-128`) | `NOT VERIFIED` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`integrationRoutes.ts:100`):** Unauthenticated upsert can overwrite existing customer contact names/phones by email.
- **Low (`L102`):** Destructured `address` parameter is silently ignored.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integration/crm/contact-sync" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","name":"Ravi Sharma","email":"ravi@acme.example"}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:100`):** Unauthenticated write access.
- **Low (`src/routes/integrationRoutes.ts:102`):** `address` accepted in code destructuring but never saved.

---

### API-0063: HRMS Employee Sync (`POST /api/v1/integration/hrms/employee-sync`)

**1. Overview**
- **Purpose & Business Use Case:** External HRMS se employee profile (code, name, department, designation, `costRate`, `billingRate`) Books ke `Employee` model (project timesheets / payroll directory) mein upsert karta hai.
- **Method & Full Endpoint:** `POST /api/v1/integration/hrms/employee-sync`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler | `src/routes/integrationRoutes.ts:139-186` (mount `src/app.ts:624`)
- **Status & Version:** Active (Canonical for `integrationRoutes.ts:139`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** — `validateIntegrationPayload` (`companyId`/`orgId` check only).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source` injector (`L584`) -> `validateIntegrationPayload` (`L10`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-company-id` | Conditional | `6aa797278d301b4735f1d322` | Body missing hone par tenant fallback (`L11`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` / `orgId` | `string` | Yes | No | Header fallback | Must be truthy (`L11-14`) | Tenant ID. |
| `employeeCode` | `string` | Yes | No | None | Truthy check (`L142`) | Unique employee code inside tenant. |
| `email` | `string` | Yes | No | None | Truthy check (`L142`) | Employee email. |
| `firstName` | `string` | No | Yes | `displayName` on create | None | First name. |
| `lastName` | `string` | No | Yes | `''` | None | Last name. |
| `department` | `string` | No | Yes | `'General'` | None | Department label. |
| `designation` | `string` | No | Yes | `'Staff'` | None | Designation title. |
| `costRate` | `number` | No | Yes | `500` on create | Cast with `Number(costRate)` (`L161,176`) | Internal hourly cost rate (`0` falsy hone par skip/fallback). |
| `billingRate` | `number` | No | Yes | `1200` on create | Cast with `Number(billingRate)` (`L162,177`) | Billable hourly rate. |

- **Complete Valid JSON Example:**
```json
{
  "companyId": "6aa797278d301b4735f1d322",
  "employeeCode": "EMP-101",
  "firstName": "Amit",
  "lastName": "Verma",
  "email": "amit@acme.example",
  "department": "Engineering",
  "designation": "Senior Developer",
  "costRate": 800,
  "billingRate": 2000
}
```
- **Minimum Valid JSON Example:**
```json
{
  "companyId": "6aa797278d301b4735f1d322",
  "employeeCode": "EMP-101",
  "email": "amit@acme.example"
}
```
- **File Uploads:** `None`

**7. Success Response**
- **Status `200 OK` (wrapped by `apiContract.ts:16-34`):**
```json
{
  "success": true,
  "message": "Employee synced successfully",
  "data": {
    "employee": {
      "_id": "66f1...",
      "orgId": "6aa797278d301b4735f1d322",
      "companyId": "6aa797278d301b4735f1d322",
      "employeeCode": "EMP-101",
      "displayName": "Amit Verma",
      "email": "amit@acme.example",
      "department": "Engineering",
      "designation": "Senior Developer",
      "status": "Active",
      "costRate": 800,
      "billingRate": 2000
    }
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `L182` | `true`. |
| `message` | `string` | No | `L182` | `'Employee synced successfully'`. |
| `data.employee` | `object` | No | Mongoose `Employee` doc (`L182`) | Upserted Books employee record. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `validateIntegrationPayload` failed (`L13`). |
| `400` | None | `Employee code and email are required` | `employeeCode` ya `email` missing (`L143`). |
| `500` | None | `<error.message> \|\| 'Error syncing employee'` | DB save failure (`L184`). |

**9. Complete Flow**
1. `validateIntegrationPayload` normalizes `companyId`/`orgId`.
2. Checks `employeeCode` and `email`.
3. Searches `Employee.findOne({ $and: [{ $or: [{ orgId }, { companyId }] }, { $or: [{ employeeCode }, { email }] }] })`.
4. Updates existing record or inserts new `Active` `Employee` with defaults (`costRate: 500`, `billingRate: 1200`), returns `200`.

```mermaid
sequenceDiagram
    participant HRMS as HRMS Caller
    participant R as integrationRoutes.ts:139
    participant DB as MongoDB (Employee)
    HRMS->>R: POST /api/v1/integration/hrms/employee-sync
    R->>DB: Employee.findOne(org + employeeCode/email)
    alt Found
        R->>DB: Update fields & save()
    else Not found
        R->>DB: new Employee(...).save()
    end
    R-->>HRMS: 200 { success:true, data:{ employee } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees` (`Employee`) | `findOne` -> `save` | Org + `(employeeCode \| email)` (`L146-180`) | Index on `Employee` (`arch_scan.json`: 1 index) | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`integrationRoutes.ts:139`):** Unauthenticated write/overwrite of employee `costRate` & `billingRate`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integration/hrms/employee-sync" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","employeeCode":"EMP-101","email":"amit@acme.example"}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:139`):** Missing auth/HMAC verification.

---

### API-0064: HRMS Payroll Finalized Integration Plural Alias (`POST /api/v1/integrations/hrms/payroll-finalized`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0060` (`/api/v1/integration/hrms/payroll-finalized`) ka plural mount alias (`app.ts:625`), HRMS payroll finalize hone par Books mein `Journal` create karta hai.
- **Method & Full Endpoint:** `POST /api/v1/integrations/hrms/payroll-finalized`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler (`integrationRoutes.ts:24-43`, mount `src/app.ts:625`)
- **Status & Version:** Active (Alias of `API-0060`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** — `validateIntegrationPayload` (`companyId`/`orgId` check only).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source` injector (`L584`) -> `validateIntegrationPayload` -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-company-id` | Conditional | `6aa797278d301b4735f1d322` | Body missing hone par tenant fallback (`L11`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` | `string` | Conditional (ya `orgId`/header) | No | Header fallback | Truthy check (`L12`) | Organization ID. |
| `orgId` | `string` | Conditional (ya `companyId`/header) | No | `companyId` | Truthy check | Alternate organization ID. |
| `totalSalary` | `number` | Yes | No | None | `typeof === 'number' && > 0` (`L28`) | Salary expense debit total. |
| `totalTds` | `number` | No | Yes | `0` | None | TDS payable credit. |
| `totalPf` | `number` | No | Yes | `0` | None | PF payable credit. |
| `payrollMonth` | `string` | No | Yes | `'the month'` / `'the period'` | None | Period label. |

- **Complete Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","payrollMonth":"2026-11","totalSalary":500000,"totalTds":45000,"totalPf":30000}`
- **Minimum Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","totalSalary":500000}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Payroll finalized for 2026-11. Journal entry generated successfully in Books.","data":{}}`
- **Field Table:** `success` (`boolean`), `message` (`string`), `data` (`object`, empty `{}` via `apiContract`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `companyId`/`orgId` missing (`L13`). |
| `400` | None | `Invalid totalSalary amount. Must be a positive number.` | Invalid `totalSalary` (`L29`). |
| `500` | None | `Failed to process payroll in Books` | EventBus/DB error (`L41`). |

**9. Complete Flow**
1. Plural mount `app.ts:625` calls `validateIntegrationPayload` and validates `totalSalary > 0`.
2. Awaits `eventBus.emitAsync(EVENTS.PAYROLL_FINALIZED)` -> `journalListeners.ts:104` inserts balanced `Journal`. Returns `200`.

```mermaid
sequenceDiagram
    participant H as Caller
    participant R as /api/v1/integrations/hrms/payroll-finalized
    participant JL as journalListeners
    H->>R: POST payload
    R->>JL: emitAsync(PAYROLL_FINALIZED)
    JL-->>R: Journal saved
    R-->>H: 200 OK
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals` (`Journal`) | `save` | `orgId, journalNumber: 'JRN-PAY-...', lineItems, status: 'Published'` | `orgId` | None |

**11. Side Effects & Dependencies**
- `eventBus.emitAsync(EVENTS.PAYROLL_FINALIZED)` -> `journalListeners.ts:104`.

**12. Security and Performance**
- **Critical (`app.ts:625`):** Unauthenticated financial ledger creation endpoint.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integrations/hrms/payroll-finalized" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","totalSalary":500000}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:24`):** Lacks JWT or HMAC signature check.

---

### API-0065: CRM Deal Won Integration Plural Alias (`POST /api/v1/integrations/crm/deal-won`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0061` (`/api/v1/integration/crm/deal-won`) ka plural mount alias (`app.ts:625`), CRM Deal Won par Billing mein Customer provision + Draft Quote generate karta hai.
- **Method & Full Endpoint:** `POST /api/v1/integrations/crm/deal-won`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler (`integrationRoutes.ts:49-95`, mount `src/app.ts:625`)
- **Status & Version:** Active (Alias of `API-0061`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`validateIntegrationPayload` only).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> `validateIntegrationPayload` -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-company-id` | Conditional | `6aa797278d301b4735f1d322` | Body missing hone par tenant fallback. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` / `orgId` | `string` | Yes | No | Header fallback | Truthy check (`L12`) | Organization ID. |
| `dealAmount` | `number` | Yes | No | None | `typeof === 'number' && > 0` (`L54`) | Total quote value. |
| `dealName` | `string` | No | Yes | `'Won Deal'` / `'Inbound CRM Deal'` | None | Quote reference & line label. |
| `customerId` / `clientId` | `string (ObjectId)` | No | Yes | Auto-provisioned | `ObjectId.isValid` (`L59`) | Existing customer ObjectId. |
| `customerName` / `clientName` | `string` | No | Yes | `dealName \|\| 'CRM Inbound Customer'` | None | Auto-created customer name. |
| `customerEmail` | `string` | No | Yes | `'inbound-crm@client.com'` / `client-<ts>@inbound-crm.com` | None | Customer lookup/creation email. |
| `customerPhone` | `string` | No | Yes | `'+1 555-0100'` | None | Customer phone. |

- **Complete Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","dealName":"Annual Deal","dealAmount":120000,"customerEmail":"buyer@acme.example"}`
- **Minimum Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","dealAmount":120000}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Deal Won event received. Draft Quote generated successfully in Billing.","data":{"customerId":"66f1..."}}`
- **Field Table:** `success` (`boolean`), `message` (`string`), `data.customerId` (`string`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `companyId`/`orgId` missing (`L13`). |
| `400` | None | `Invalid dealAmount. Must be a positive number.` | `dealAmount` missing/invalid (`L55`). |
| `500` | None | `Failed to process deal in Billing` | Customer ya Quote creation failure (`L93`). |

**9. Complete Flow**
1. Plural mount `app.ts:625` validates payload, auto-resolves/creates `Customer`, emits `EVENTS.CRM_DEAL_WON` -> `quoteListeners.ts:6` creates `Draft` `Quote`, returns `200` with `customerId`.

```mermaid
sequenceDiagram
    participant C as CRM Caller
    participant R as /api/v1/integrations/crm/deal-won
    participant DB as MongoDB
    C->>R: POST deal payload
    R->>DB: Lookup/Create Customer + Quote via quoteListeners
    R-->>C: 200 { success:true, data:{ customerId } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers` / `clientaccounts` (`Customer`) | `findOne` / `save` | `{ $or: [{ orgId }, { companyId }], email }` | `NOT VERIFIED` | None |
| 2 | `quotes` (`Quote`) | `save` | `companyId, orgId, customer, quoteNumber: 'QT-CRM-...', status: 'Draft'` | `NOT VERIFIED` | None |

**11. Side Effects & Dependencies**
- `eventBus.emitAsync(EVENTS.CRM_DEAL_WON)` -> `quoteListeners.ts:6`.

**12. Security and Performance**
- **Critical (`app.ts:625`):** Unauthenticated tenant data insertion.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integrations/crm/deal-won" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","dealAmount":120000}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:49`):** No auth/HMAC secret.

---

### API-0066: CRM Contact Sync Plural Alias (`POST /api/v1/integrations/crm/contact-sync`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0062` (`/api/v1/integration/crm/contact-sync`) ka plural mount alias (`app.ts:625`).
- **Method & Full Endpoint:** `POST /api/v1/integrations/crm/contact-sync`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler (`integrationRoutes.ts:100-134`, mount `src/app.ts:625`)
- **Status & Version:** Active (Alias of `API-0062`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`validateIntegrationPayload` only).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> `validateIntegrationPayload` -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-company-id` | Conditional | `6aa797278d301b4735f1d322` | Body missing hone par tenant fallback. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` / `orgId` | `string` | Yes | No | Header fallback | Truthy (`L12`) | Tenant ID. |
| `name` | `string` | Yes | No | None | Truthy (`L103`) | Customer name. |
| `email` | `string` | Yes | No | None | Truthy (`L103`) | Lookup key email. |
| `phone` | `string` | No | Yes | `''` on create | None | Contact phone. |
| `company` | `string` | No | Yes | `name` on create | None | Stored in `companyName`. |

- **Complete Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","name":"Ravi Sharma","email":"ravi@acme.example","phone":"+91 9811122233","company":"Acme Pvt Ltd"}`
- **Minimum Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","name":"Ravi Sharma","email":"ravi@acme.example"}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Customer synced successfully","data":{"customer":{...}}}`
- **Field Table:** `success` (`boolean`), `message` (`string`), `data.customer` (`object`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `companyId`/`orgId` missing (`L13`). |
| `400` | None | `Customer name and email are required` | `name` ya `email` missing (`L104`). |
| `500` | None | `<error.message> \|\| 'Error syncing contact'` | DB save failure (`L132`). |

**9. Complete Flow**
1. Validates `companyId`, `name`, `email`; finds or inserts `Customer`, returns `200`.

```mermaid
sequenceDiagram
    participant C as CRM Caller
    participant R as /api/v1/integrations/crm/contact-sync
    participant DB as MongoDB
    C->>R: POST contact payload
    R->>DB: Customer findOne + save
    R-->>C: 200 { success:true, data:{ customer } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers` / `clientaccounts` (`Customer`) | `findOne` / `save` | `{ $or: [{ orgId }, { companyId }], email }` | `NOT VERIFIED` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`app.ts:625`):** Unauthenticated write/overwrite of Customer records.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integrations/crm/contact-sync" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","name":"Ravi","email":"ravi@acme.example"}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:100`):** Missing authentication.

---

### API-0067: HRMS Employee Sync Plural Alias (`POST /api/v1/integrations/hrms/employee-sync`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0063` (`/api/v1/integration/hrms/employee-sync`) ka plural mount alias (`app.ts:625`).
- **Method & Full Endpoint:** `POST /api/v1/integrations/hrms/employee-sync`
- **Module, Handler & Source:** `Shared - HRMS/CRM Integrations` | Inline async handler (`integrationRoutes.ts:139-186`, mount `src/app.ts:625`)
- **Status & Version:** Active (Alias of `API-0063`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`validateIntegrationPayload` only).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> `validateIntegrationPayload` -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` / `x-company-id` | Conditional | `6aa797278d301b4735f1d322` | Body missing hone par tenant fallback. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `companyId` / `orgId` | `string` | Yes | No | Header fallback | Truthy (`L12`) | Tenant ID. |
| `employeeCode` | `string` | Yes | No | None | Truthy (`L142`) | Employee code. |
| `email` | `string` | Yes | No | None | Truthy (`L142`) | Employee email. |
| `firstName` / `lastName` / `department` / `designation` | `string` | No | Yes | `'General'` / `'Staff'` | None | Profile metadata. |
| `costRate` / `billingRate` | `number` | No | Yes | `500` / `1200` on create | `Number(...)` | Hourly rates. |

- **Complete Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","employeeCode":"EMP-101","firstName":"Amit","lastName":"Verma","email":"amit@acme.example","costRate":800,"billingRate":2000}`
- **Minimum Valid JSON Example:** `{"companyId":"6aa797278d301b4735f1d322","employeeCode":"EMP-101","email":"amit@acme.example"}`

**7. Success Response**
- **Status `200 OK`:** `{"success":true,"message":"Employee synced successfully","data":{"employee":{...}}}`
- **Field Table:** `success` (`boolean`), `message` (`string`), `data.employee` (`object`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Invalid or missing companyId or orgId` | `companyId`/`orgId` missing (`L13`). |
| `400` | None | `Employee code and email are required` | `employeeCode` ya `email` missing (`L143`). |
| `500` | None | `<error.message> \|\| 'Error syncing employee'` | DB save failure (`L184`). |

**9. Complete Flow**
1. Validates `companyId`, `employeeCode`, `email`; upserts `Employee`, returns `200`.

```mermaid
sequenceDiagram
    participant H as HRMS Caller
    participant R as /api/v1/integrations/hrms/employee-sync
    participant DB as MongoDB
    H->>R: POST employee payload
    R->>DB: Employee findOne + save
    R-->>H: 200 { success:true, data:{ employee } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees` (`Employee`) | `findOne` / `save` | Org + `(employeeCode \| email)` | `Employee` index | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`app.ts:625`):** Unauthenticated upsert of employee records.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/integrations/hrms/employee-sync" \
  -H "Content-Type: application/json" \
  -d '{"companyId":"<ORG_ID>","employeeCode":"EMP-101","email":"amit@acme.example"}'
```

**14. Observations**
- **Critical (`src/routes/integrationRoutes.ts:139`):** Missing authentication.

---

### API-0068: Generate Customer Secure Portal Link (`GET /api/v1/portal/:customerId/secure-link`)

**1. Overview**
- **Purpose & Business Use Case:** Customer self-service payment portal URL generate karta hai (`base64(<customerId>:<timestamp>)` token ke saath).
- **Method & Full Endpoint:** `GET /api/v1/portal/:customerId/secure-link`
- **Module, Handler & Source:** `Customer Portal` | `getSecurePortalLink` (`customerPortalController.ts:4-11`) -> `CustomerPortalService.generateSecurePortalLink` (`CustomerPortalService.ts:12-19`) | `src/domains/books/routes/customerPortalRoutes.ts:7` (mount `src/app.ts:626`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None` — no `verifyCapyngenToken`, no `requireEntitlement`, no tenant check).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> `getSecurePortalLink`.

**3. Request Headers**
`None`

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `customerId` | `string (ObjectId)` | Yes | `Customer.findById(customerId)` lookup (`CustomerPortalService.ts:13`) | `66f1a0000000000000000001` | Target Customer `_id`. |

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (wrapped by `apiContract.ts:16-34`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "link": "https://your-erp-domain.com/portal/pay?token=NjZmMWEwMDAwMDAwMDAwMDAwMDAwMDAxOjE3MzMwNDMwMDAwMDA="
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `apiContract.ts:30` | `true`. |
| `message` | `string` | No | `apiContract.ts:31` | `'Request successful'`. |
| `data.link` | `string` | No | `CustomerPortalService.ts:18` | Hardcoded domain URL `https://your-erp-domain.com/portal/pay?token=<base64>`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Customer not found` | `Customer.findById` returns `null` (`CustomerPortalService.ts:14`). |
| `400` | None | `<Mongoose CastError message>` | Malformed ObjectId passed as `customerId` (`customerPortalController.ts:9`). |

**9. Complete Flow**
1. Controller extracts `req.params.customerId` and calls `CustomerPortalService.generateSecurePortalLink`.
2. Service checks `Customer.findById(customerId)`; if found, base64-encodes `${customerId}:${Date.now()}` (no cryptographic signing!) into a hardcoded `your-erp-domain.com` URL and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as customerPortalController.ts:4
    participant Svc as CustomerPortalService.ts:12
    participant DB as MongoDB (Customer)
    C->>Ctrl: GET /api/v1/portal/:customerId/secure-link
    Ctrl->>Svc: generateSecurePortalLink(customerId)
    Svc->>DB: Customer.findById(customerId)
    alt Missing
        Svc-->>Ctrl: throw Error('Customer not found')
        Ctrl-->>C: 400
    else Found
        Svc-->>Ctrl: mock base64 URL
        Ctrl-->>C: 200 { success:true, data:{ link } }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `customers` / `clientaccounts` (`Customer`) | `findById` | `{ _id: customerId }` | Primary `_id` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`CustomerPortalService.ts:17-18`):** Mock base64 URL (NOT signed JWT), hardcoded placeholder host `your-erp-domain.com`, aur zero caller authentication/org isolation (allows customer enumeration).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/portal/<CUSTOMER_ID>/secure-link"
```

**14. Observations**
- **Critical (`src/domains/billing/services/CustomerPortalService.ts:17-18`):** Unauthenticated + unsigned base64 token mock + hardcoded `your-erp-domain.com`.

---

### API-0069: Get Customer Statement of Account (`GET /api/v1/portal/:customerId/statement`)

**1. Overview**
- **Purpose & Business Use Case:** Customer portal ke liye date-range ke hisaab se non-Draft `Invoice` aur `PaymentReceived` entries merge karke chronological Statement of Account (running balance ledger) return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/portal/:customerId/statement`
- **Module, Handler & Source:** `Customer Portal` | `getStatementOfAccount` (`customerPortalController.ts:13-25`) -> `CustomerPortalService.getStatementOfAccount` (`CustomerPortalService.ts:25-89`) | `src/domains/books/routes/customerPortalRoutes.ts:8` (mount `src/app.ts:626`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None` — comment `customerPortalRoutes.ts:6` notes production token middleware is NOT implemented).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> `getStatementOfAccount`.

**3. Request Headers**
`None`

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `customerId` | `string (ObjectId)` | Yes | Passed directly to Mongoose `Invoice`/`PaymentReceived` queries (`customer: customerId`). | `66f1a0000000000000000001` | Target Customer ID. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `startDate` | `string (ISO Date)` | Yes | `undefined` -> `Invalid Date`! | Converted with `new Date(startDate as string)` (`L18`) | `2026-01-01` | Statement period start date (inclusive). |
| `endDate` | `string (ISO Date)` | Yes | `undefined` -> `Invalid Date`! | Converted with `new Date(endDate as string)` (`L19`) | `2026-12-31` | Statement period end date (inclusive). |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`customerPortalController.ts:21`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "openingBalance": 0,
    "closingBalance": 15000,
    "ledger": [
      {
        "date": "2026-04-05T00:00:00.000Z",
        "type": "Invoice",
        "reference": "INV-001",
        "debit": 25000,
        "credit": 0,
        "balance": 25000,
        "status": "PartiallyPaid"
      },
      {
        "date": "2026-04-10T00:00:00.000Z",
        "type": "Payment",
        "reference": "PMT-001",
        "debit": 0,
        "credit": 10000,
        "balance": 15000,
        "status": "Closed"
      }
    ]
  }
}
```
- **Empty Variant:** `{ "success": true, "message": "Request successful", "data": { "openingBalance": 0, "closingBalance": 0, "ledger": [] } }`.
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data.openingBalance` | `number` | No | Hardcoded `0` (`CustomerPortalService.ts:85`) | Opening balance (prior balance calculation TODO in code). |
| `data.closingBalance` | `number` | No | Computed `finalRunningBalance` (`L86`) | Net balance across range. |
| `data.ledger[]` | `array` | No | Sorted `Invoice` + `PaymentReceived` entries (`L73-82`) | `{ date, type: 'Invoice'\|'Payment', reference, debit, credit, balance, status }`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<Mongoose CastError message>` | Missing/invalid `startDate`/`endDate` (`Invalid Date` cast error) or invalid `customerId` (`customerPortalController.ts:23`). |

**9. Complete Flow**
1. Controller converts `req.query.startDate`/`endDate` to `Date`.
2. Service queries `Invoice.find({ customer, invoiceDate: { $gte, $lte }, status: { $ne: 'Draft' } })` & `PaymentReceived.find({ customer, paymentDate: { $gte, $lte } })`.
3. Combines invoices (debits) and payments (credits), sorts chronologically by `date`, recalculates running `balance` from `0`, and returns `{ openingBalance, closingBalance, ledger }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Svc as CustomerPortalService.ts:25
    participant DB as MongoDB
    C->>Svc: GET /api/v1/portal/:customerId/statement?startDate=&endDate=
    Svc->>DB: Invoice.find + PaymentReceived.find
    Svc->>Svc: Merge, sort chronologically & compute running balance
    Svc-->>C: 200 { success:true, data:{ openingBalance:0, closingBalance, ledger } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` (`Invoice`) | `find` | `{ customer: customerId, invoiceDate: { $gte, $lte }, status: { $ne: 'Draft' } }` | `Invoice` indexes | None |
| 2 | `paymentreceiveds` (`PaymentReceived`) | `find` | `{ customer: customerId, paymentDate: { $gte, $lte } }` | None explicit | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical IDOR / Data Leak (`customerPortalRoutes.ts:8`):** Unauthenticated endpoint — kisi bhi `customerId` ke financial invoices aur payments leak karta hai.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/portal/<CUSTOMER_ID>/statement?startDate=2026-01-01&endDate=2026-12-31"
```

**14. Observations**
- **Critical (`src/domains/books/routes/customerPortalRoutes.ts:6-8`):** Zero authentication / portal token check.
- **Medium (`src/domains/billing/services/CustomerPortalService.ts:45,85`):** `openingBalance` hardcoded to `0` (`startDate` se pehle ke invoices include nahi hote).

---

### API-0070: Get Customer Open Invoices (`GET /api/v1/portal/:customerId/invoices`)

**1. Overview**
- **Purpose & Business Use Case:** Customer portal par payment ke liye eligible open/unpaid invoices (`status` in `['Sent', 'Viewed', 'PartiallyPaid', 'Overdue']` aur `balanceDue > 0`) list karta hai.
- **Method & Full Endpoint:** `GET /api/v1/portal/:customerId/invoices`
- **Module, Handler & Source:** `Customer Portal` | `getOpenInvoices` (`customerPortalController.ts:27-34`) -> `CustomerPortalService.getOpenInvoices` (`CustomerPortalService.ts:94-100`) | `src/domains/books/routes/customerPortalRoutes.ts:9` (mount `src/app.ts:626`)
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None` JWT/portal token verification).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> `getOpenInvoices`.

**3. Request Headers**
`None`

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `customerId` | `string (ObjectId)` | Yes | Mongoose ObjectId cast in `Invoice.find` | `66f1a0000000000000000001` | Target Customer ID. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `page` | `number` | No | `1` | Parsed by `apiContract.ts:6` (`getPagination`) because `data` is an Array! | `1` | Page number for response array slicing. |
| `limit` | `number` | No | `25` | Integer `1..100` (`apiResponse.ts:5-13`) | `25` | Max items per page. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (Array wrapped & paginated by `apiContract.ts:23-34`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": [
    {
      "_id": "66f1b...",
      "invoiceNumber": "INV-001",
      "invoiceDate": "2026-04-05T00:00:00.000Z",
      "dueDate": "2026-05-05T00:00:00.000Z",
      "total": 25000,
      "balanceDue": 15000,
      "status": "PartiallyPaid",
      "notes": "Net 30"
    }
  ],
  "meta": { "page": 1, "limit": 25, "totalCount": 1, "totalPages": 1 }
}
```
- **Empty Variant:** `data: [], meta: { page: 1, limit: 25, totalCount: 0, totalPages: 0 }`.
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data[]._id` | `string` | No | `Invoice._id` | Invoice ID. |
| `data[].invoiceNumber` | `string` | No | `Invoice.invoiceNumber` | Invoice code. |
| `data[].invoiceDate`, `dueDate` | `Date` | Yes | `Invoice` | Issue & due dates. |
| `data[].total`, `balanceDue` | `number` | No | `Invoice` | Total & remaining balance due. |
| `data[].status`, `notes` | `string` | Yes | `Invoice` | Status & notes. |
| `meta` | `object` | No | `apiContract.ts:26` | Auto-injected array pagination metadata. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<Mongoose CastError message>` | Invalid `customerId` (`customerPortalController.ts:32`). |

**9. Complete Flow**
1. Controller calls `CustomerPortalService.getOpenInvoices(req.params.customerId)`.
2. Service queries `Invoice.find({ customer, status: { $in: ['Sent', 'Viewed', 'PartiallyPaid', 'Overdue'] }, balanceDue: { $gt: 0 } })` sorted ascending by `invoiceDate`.
3. `apiContract` slices the array using `?page` & `?limit` and injects `meta`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as customerPortalController.ts:27
    participant DB as MongoDB (Invoice)
    C->>Ctrl: GET /api/v1/portal/:customerId/invoices
    Ctrl->>DB: Invoice.find(open statuses & balanceDue > 0)
    DB-->>Ctrl: Invoice[]
    Ctrl-->>C: 200 paginated { success:true, data:[...], meta }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `invoices` (`Invoice`) | `find` | `{ customer, status: { $in: [...] }, balanceDue: { $gt: 0 } }` (`CustomerPortalService.ts:95-99`) | `Invoice` indexes | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical IDOR (`customerPortalRoutes.ts:9`):** Anyone with `customerId` can fetch all open customer invoices.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/portal/<CUSTOMER_ID>/invoices?page=1&limit=25"
```

**14. Observations**
- **Critical (`src/domains/books/routes/customerPortalRoutes.ts:9`):** Unauthenticated open-invoice leakage.

---

### API-0071: Get ERP v3 Configuration (`GET /api/v1/erp/config`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant ki enterprise ERP control profile (`LITE`/`STANDARD`/`STRICT`), delivery/PPV/negative-stock tolerances, 4-tier approval thresholds, status registries aur GST/TDS/TCS tax rules fetch (ya auto-create) karta hai.
- **Method & Full Endpoint:** `GET /api/v1/erp/config`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline async handler (`erpV3Routes.ts:15-23`, mount `src/app.ts:627`) -> `EnterpriseV3MasterService.getConfig` (`EnterpriseV3MasterService.ts:30-32`)
- **Status & Version:** Active | v3 under `/api/v1/erp`

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** — No `verifyCapyngenToken` or `requireEntitlement`. `getOrgId` (`erpV3Routes.ts:8-12`) reads `req.orgId || req.user?.orgId || req.headers['x-org-id'] || '6aa797278d301b4735f1d322'` (default hardcoded fallback orgId!).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler (`erpV3Routes.ts:15`).

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Target organization ID; omitted hone par `'6aa797278d301b4735f1d322'` fallback use hota hai (`erpV3Routes.ts:11`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:19`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "orgId": "6aa797278d301b4735f1d322",
    "controlProfile": "STANDARD",
    "tolerances": {
      "overDeliveryTolerancePct": 5,
      "underDeliveryTolerancePct": 5,
      "priceVarianceTolerancePct": 2,
      "reservationTtlHours": 2,
      "softReservationHours": 48,
      "scheduledDeliveryLeadWindowDays": 3,
      "confirmedSoReminderDays": 7,
      "confirmedSoAutoReleaseDays": 15,
      "negativeStockMaxHours": 24,
      "negativeStockAllowedCategories": ["CONSUMABLES", "PACKING_MATERIAL"],
      "msmeDaysWithAgreement": 45,
      "msmeDaysWithoutAgreement": 15,
      "rule37ItcReversalDays": 180,
      "dunningIntervalsDays": [0, 3, 7, 10]
    },
    "tieredApprovalThresholds": {
      "tier0AutoLimit": 5000,
      "tier1Limit": 50000,
      "tier2Limit": 200000,
      "tier3Limit": 200000,
      "cumulativeDailyUserLimit": 25000
    },
    "statusRegistries": {
      "locations": ["INBOUND_DOCK", "QC_AREA", "STORAGE_BINS", "PICK_CART", "PACKING_TABLE", "OUTBOUND_BAY", "TRANSIT_INTERWH", "SCRAP_BAY", "WIP_SHOP_FLOOR", "RETURN_DOCK", "CUSTOMER_TRANSIT", "RTO_TRANSIT"],
      "statuses": ["AVAILABLE", "QC_HOLD", "QUARANTINE", "ADJ_HOLD", "EXCESS_HOLD", "UNDER_INVESTIGATION", "RETURN_PENDING_QC", "REWORK", "DAMAGED"],
      "reservationStatuses": ["ACTIVE", "PICKED", "RELEASED", "EXPIRED"],
      "documentStatuses": {
        "purchaseOrder": ["DRAFT", "ISSUED", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED", "CANCELLED"],
        "salesOrder": ["DRAFT", "CONFIRMED", "ALLOCATED", "PICKING", "PACKED", "DISPATCHED", "DELIVERED", "CLOSED"],
        "grn": ["DRAFT", "ACCEPTED", "QUARANTINE_SPLIT", "POSTED"],
        "invoice": ["DRAFT", "IRN_GENERATED", "DISPATCHED", "PAID", "VOID"]
      }
    },
    "taxTable": {
      "defaultGstRate": 18,
      "rateRules": [],
      "tdsRates": { "194C": 2, "194J": 10, "194Q": 0.1, "194I": 10 },
      "tcsRates": { "206C": 0.1 }
    }
  }
}
```
- **Field Table (`ERPConfig.ts:57-196`):**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data.orgId` | `string` | No | `ERPConfig` (`unique, indexed`) | Tenant ID. |
| `data.controlProfile` | `string` | No | `'LITE'\|'STANDARD'\|'STRICT'` | Governance strictness level. |
| `data.tolerances` | `object` | No | `ERPConfig.tolerances` | Percentage & time-window rules. |
| `data.tieredApprovalThresholds` | `object` | No | `ERPConfig.tieredApprovalThresholds` | Cycle-count / adjustment approval slabs. |
| `data.statusRegistries` | `object` | No | `ERPConfig.statusRegistries` | Warehouse locations & doc statuses. |
| `data.taxTable` | `object` | No | `ERPConfig.taxTable` | Default GST rate, HSN rules, TDS & TCS rate tables. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<error.message>` | `ERPConfig.findOne` / `create` failure (`erpV3Routes.ts:21`). |

**9. Complete Flow**
1. `getOrgId(req)` extracts `x-org-id` header or uses hardcoded `'6aa797278d301b4735f1d322'`.
2. Calls `ERPConfig.getOrCreate(orgId)` (`ERPConfig.ts:198-204`); missing hone par default schema document create karta hai and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as GET /api/v1/erp/config
    participant DB as MongoDB (erpconfigs)
    C->>R: GET /api/v1/erp/config
    R->>DB: ERPConfig.findOne({ orgId })
    opt Not found
        R->>DB: ERPConfig.create({ orgId })
    end
    R-->>C: 200 { success:true, data: ERPConfig }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `erpconfigs` (`ERPConfig`) | `findOne` / `create` | `{ orgId }` (`ERPConfig.ts:59,199`) | Unique index `{ orgId: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:8-15`):** Unauthenticated read + auto-creation of `ERPConfig` + hardcoded orgId fallback.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/erp/config" -H "x-org-id: <ORG_ID>"
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:8-15`):** Missing JWT middleware aur hardcoded fallback orgId.

---

### API-0072: Update ERP v3 Configuration (`PUT /api/v1/erp/config`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke `ERPConfig` governance profile, tolerances, approval thresholds, status registries ya tax table ko update/upsert karta hai.
- **Method & Full Endpoint:** `PUT /api/v1/erp/config`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline async handler | `src/routes/erpV3Routes.ts:26-38` (mount `src/app.ts:627`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None` — reads `x-org-id` or hardcoded fallback `'6aa797278d301b4735f1d322'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler (`erpV3Routes.ts:26`).

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | Partial/full config JSON. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Tenant ID (default hardcoded `'6aa797278d301b4735f1d322'`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json` (`{ $set: req.body }` directly DB ko pass hota hai — `erpV3Routes.ts:31`!)
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `controlProfile` | `string` | No | No | `'STANDARD'` | `enum: ['LITE', 'STANDARD', 'STRICT']` (Note: `findOneAndUpdate` mein `runValidators` set nahi hai!) | Governance strictness. |
| `tolerances` | `object` | No | No | `ERPConfig` defaults | Partial object `$set` | Over/under delivery %, PPV %, reservation TTL, negative stock rules, MSME/dunning days. |
| `tieredApprovalThresholds` | `object` | No | No | `ERPConfig` defaults | Partial object `$set` | Tier 0/1/2/3 & cumulative limits. |
| `taxTable` | `object` | No | No | `ERPConfig` defaults | Partial object `$set` | GST default rate, HSN rules, TDS/TCS rates. |

- **Complete Valid JSON Example:** `{"controlProfile":"STRICT","tolerances":{"overDeliveryTolerancePct":2,"priceVarianceTolerancePct":1}}`
- **Minimum Valid JSON Example:** `{"controlProfile":"LITE"}`

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:34`):** Returns `{ success: true, message: "Request successful", data: <Updated ERPConfig Document> }`.
- **Field Table:** Same full `ERPConfig` schema as `API-0071`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<error.message>` | `ERPConfig.findOneAndUpdate` error (`erpV3Routes.ts:36`). |

**9. Complete Flow**
1. Extracts `orgId` via `getOrgId(req)`.
2. Executes `ERPConfig.findOneAndUpdate({ orgId }, { $set: req.body }, { new: true, upsert: true })` and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as PUT /api/v1/erp/config
    participant DB as MongoDB (erpconfigs)
    C->>R: PUT config fields
    R->>DB: findOneAndUpdate({ orgId }, { $set: req.body }, upsert:true)
    DB-->>R: Updated doc
    R-->>C: 200 { success:true, data }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `erpconfigs` (`ERPConfig`) | `findOneAndUpdate` (`upsert: true`) | `{ orgId }` -> `$set: req.body` (`L29-33`) | Unique index `{ orgId: 1 }` | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:31`):** Unauthenticated mass-assignment (`{ $set: req.body }`) can overwrite `orgId` ya disable approval tolerances (`LITE`) for any tenant! Also missing `runValidators: true`.

**13. cURL Example**
```bash
curl -X PUT "https://api.example.com/api/v1/erp/config" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"controlProfile":"STRICT"}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:26-34`):** Zero auth + unrestricted `$set: req.body` mass-assignment.

---

### API-0073: Query Live 3D Available-to-Promise (`GET /api/v1/erp/atp/:itemId`)

**1. Overview**
- **Purpose & Business Use Case:** `STORAGE_BINS` (`AVAILABLE`) stock balance mein se non-expired `ACTIVE` `StockReservation` minus karke item ki live ATP quantity compute karta hai.
- **Method & Full Endpoint:** `GET /api/v1/erp/atp/:itemId`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline async handler (`erpV3Routes.ts:41-51`) -> `EnterpriseV3MasterService.calculateATP` (`EnterpriseV3MasterService.ts:105-136`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `getOrgId` fallback `'6aa797278d301b4735f1d322'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Target org ID (`getOrgId`, fallback `'6aa797278d301b4735f1d322'`). |

**4. Path Params**

| Name | Type | Required | Validation | Example | Description |
|---|---|---|---|---|---|
| `itemId` | `string` | Yes | String cast (`erpV3Routes.ts:44`) | `66f1item0000000000000001` | Target Item/Product ID. |

**5. Query Params**

| Name | Type | Required | Default | Allowed Values / Validation | Example | Description |
|---|---|---|---|---|---|---|
| `warehouseId` | `string` | No | `undefined` (all warehouses in org) | Optional string cast (`erpV3Routes.ts:45`) | `66f1wh000000000000000001` | Scope ATP calculation to a specific warehouse. |

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:47`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "sellableOnHand": 120,
    "unpickedReservations": 20,
    "atp": 100
  }
}
```
- **Field Table (`EnterpriseV3MasterService.ts:131-135`):**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `data.sellableOnHand` | `number` | No | Sum of `StockBalance.quantity` (`STORAGE_BINS`, `AVAILABLE`) | Total sellable bin stock. |
| `data.unpickedReservations` | `number` | No | Sum of `StockReservation.quantity` (`status: 'ACTIVE'`, `expiresAt > now`) | Reserved unpicked units. |
| `data.atp` | `number` | No | `Math.max(0, sellableOnHand - unpickedReservations)` | Net Available-to-Promise stock. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `500` | None | `<error.message>` | MongoDB query failure (`erpV3Routes.ts:49`). |

**9. Complete Flow**
1. Extracts `orgId`, `itemId`, optional `warehouseId`.
2. Sums matching `StockBalance` (`location: 'STORAGE_BINS', status: 'AVAILABLE'`).
3. Sums active non-expired `StockReservation` (`status: 'ACTIVE', expiresAt > now`).
4. Returns `atp = Math.max(0, sellableOnHand - unpickedReservations)`.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as GET /api/v1/erp/atp/:itemId
    participant DB as MongoDB
    C->>R: GET ?warehouseId=...
    R->>DB: StockBalance.find(STORAGE_BINS, AVAILABLE)
    R->>DB: StockReservation.find(ACTIVE, expiresAt > now)
    R-->>C: 200 { success:true, data:{ sellableOnHand, unpickedReservations, atp } }
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `stockbalances` (`StockBalance`) | `find` | `{ orgId, itemId, location: 'STORAGE_BINS', status: 'AVAILABLE', warehouseId? }` | `StockBalance` index | None |
| 2 | `stockreservations` (`StockReservation`) | `find` | `{ orgId, itemId, status: 'ACTIVE', expiresAt: { $gt: now }, warehouseId? }` | None explicit | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **High (`erpV3Routes.ts:41`):** Unauthenticated tenant stock disclosure via spoofed `x-org-id`.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/erp/atp/<ITEM_ID>?warehouseId=<WAREHOUSE_ID>" -H "x-org-id: <ORG_ID>"
```

**14. Observations**
- **High (`src/routes/erpV3Routes.ts:41`):** Missing auth middleware.

---

### API-0074: Flow 1 Inbound Receipt / GRN Gate (`POST /api/v1/erp/inbound/receipt`)

**1. Overview**
- **Purpose & Business Use Case:** Purchase Order ke against supplier dock par goods receive karta hai with dynamic over-delivery & Purchase Price Variance (PPV) tolerance locks, accepted stock ko `INBOUND_DOCK` (`QC_HOLD`) mein aur rejected stock ko `QUARANTINE` mein move karta hai, `StockLedger` entry + `GRN` double-entry Journal post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/erp/inbound/receipt`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline handler (`erpV3Routes.ts:54-67`) -> `EnterpriseV3MasterService.executeInboundReceipt` (`EnterpriseV3MasterService.ts:141-281`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `actor.userId` defaults `'SYSTEM'`, `actor.role` defaults `'Warehouse Operator'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Org ID (hardcoded fallback if absent). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `poId` | `string (ObjectId)` | Yes | No | None | `PurchaseOrder.findById` must exist (`L155`) | Purchase Order ID. |
| `itemId` | `string` | Yes | No | None | Passed to `StockBalance` & `StockLedger` | Received item ID. |
| `itemSku` | `string` | Yes | No | None | Stored on balance & ledger | Item SKU. |
| `warehouseId` | `string` | Yes | No | None | Passed to `StockBalance` | Receiving warehouse ID. |
| `binCode` | `string` | No | Yes | `'INBOUND_STAGE_DOCK'` | Declared optional (`L147`, service always uses `'INBOUND_STAGE_DOCK'`) | Optional dock bin reference. |
| `receivedQty` | `number` | Yes | No | None | Subject to `overDeliveryTolerancePct` check (`L161-168`) | Accepted quantity placed into `INBOUND_DOCK` (`QC_HOLD`). |
| `rejectedQty` | `number` | Yes | No | None | Included in `totalIncoming = receivedQty + rejectedQty` | Rejected units moved to `QUARANTINE_BIN` (`QC_AREA`). |
| `vendorBillPricePerUnit` | `number` | Yes | No | None | Compared against `poRate` vs `priceVarianceTolerancePct` (`L171-178`) | Vendor invoice unit price for PPV gate. |

- **Complete & Minimum Valid JSON Example:**
```json
{
  "poId": "66f1po000000000000000001",
  "itemId": "66f1item0000000000000001",
  "itemSku": "SKU-100",
  "warehouseId": "66f1wh000000000000000001",
  "binCode": "INBOUND_STAGE_DOCK",
  "receivedQty": 50,
  "rejectedQty": 2,
  "vendorBillPricePerUnit": 1000
}
```

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:63`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "status": "RECEIVED_AT_DOCK",
    "acceptedQty": 50,
    "rejectedQty": 2,
    "acceptedValuation": 50000,
    "atp": { "sellableOnHand": 0, "unpickedReservations": 0, "atp": 0 }
  }
}
```
- **Field Table:** `data.status` (`'RECEIVED_AT_DOCK'`), `acceptedQty`, `rejectedQty`, `acceptedValuation` (`acceptedQty * poRate`), `atp` (`{ sellableOnHand, unpickedReservations, atp }`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `PO not found: <poId>` | Invalid/missing Purchase Order (`L155`). |
| `400` | None | `[LOCK 1.1] Over-delivery exceeds dynamic tolerance limit...` | `receivedQty + rejectedQty > maxAllowedQty` (`L165`). |
| `400` | None | `[LOCK 1.5] Purchase Price Variance of <pct>% exceeds allowed dynamic tolerance...` | PPV `% > priceVarianceTolerancePct` (`L175`). |
| `400` | None | `<other error.message>` | Any DB/validation error caught at `erpV3Routes.ts:65`. |

**9. Complete Flow**
1. Loads `ERPConfig` (`L153`) and `PurchaseOrder.findById(poId)` (`L154`).
2. Checks `[LOCK 1.1]` over-delivery tolerance (`L161-168`) and `[LOCK 1.5]` price variance (`L171-178`).
3. Increments/creates `INBOUND_DOCK` (`QC_HOLD`) `StockBalance` for `receivedQty` (`L184-209`).
4. If `rejectedQty > 0`, increments/creates `QC_AREA` (`QUARANTINE`) `StockBalance` (`L212-240`).
5. Inserts immutable `StockLedger` (`PURCHASE_RECEIVE`) (`L243-258`) and posts balanced `GRN` Journal (`Inventory Asset` Dr / `GRNI Accrual` Cr) + `LedgerEntry` (`L262-272`).
6. Computes live ATP (`INBOUND_DOCK` keeps `ATP = 0` until putaway) and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Svc as executeInboundReceipt
    participant DB as MongoDB
    C->>Svc: POST /api/v1/erp/inbound/receipt
    Svc->>DB: Load ERPConfig & PurchaseOrder
    alt LOCK 1.1 / LOCK 1.5 failed or PO missing
        Svc-->>C: 400 Error
    else Tolerance passed
        Svc->>DB: Upsert INBOUND_DOCK (+Quarantine if rejectedQty>0) StockBalance
        Svc->>DB: Insert StockLedger + Journal + LedgerEntry
        Svc-->>C: 200 RECEIVED_AT_DOCK + ATP
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `erpconfigs` | `findOne`/`create` | `{ orgId }` | `{ orgId: 1 }` | None |
| 2 | `purchaseorders` | `findById` | `{ _id: poId }` | `_id` | None |
| 3 | `stockbalances` | `findOne` + `save` (x1-2) | `{ orgId, warehouseId, itemId, location, status }` | `StockBalance` index | None (non-atomic!) |
| 4 | `stockledgers` | `create` | `PURCHASE_RECEIVE`, qty, valuationRate | `StockLedger` index | None |
| 5 | `journals`, `ledgerentries` | `create` | `GRN`: `Inventory Asset` Dr / `GRNI Accrual` Cr | `Journal` index | None |

**11. Side Effects & Dependencies**
- `EnterpriseV3MasterService.postBalancedJournal` + `calculateATP`.

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:54`):** Unauthenticated mutation of inventory stock & accounting journals.
- **High Concurrency Risk (`L184-272`):** Non-transactional read-modify-write on `StockBalance`; mid-flight failure leaves `StockBalance` updated without `StockLedger`/`Journal`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/erp/inbound/receipt" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"poId":"<PO_ID>","itemId":"<ITEM_ID>","itemSku":"SKU-1","warehouseId":"<WH_ID>","receivedQty":10,"rejectedQty":0,"vendorBillPricePerUnit":100}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:54`):** Unauthenticated route.
- **High (`src/core/services/EnterpriseV3MasterService.ts:157,173`):** Agar `poRate === 0` ho to division by zero (`Infinity`%) `[LOCK 1.5]` fail karega; no MongoDB session transaction across 5 collections.

---

### API-0075: Flow 2 Outbound Fulfillment & Dispatch (`POST /api/v1/erp/outbound/fulfill`)

**1. Overview**
- **Purpose & Business Use Case:** Sales Order ke against zero-overselling ATP check -> hard `StockReservation` -> `STORAGE_BINS` to `PICK_CART` stock move -> Draft Invoice AR/GST Journal -> Dispatch COGS + Revenue Realization Journal + `Item` stock deduction execute karta hai.
- **Method & Full Endpoint:** `POST /api/v1/erp/outbound/fulfill`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline handler (`erpV3Routes.ts:70-83`) -> `EnterpriseV3MasterService.executeOutboundFulfillment` (`EnterpriseV3MasterService.ts:450-599`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `actor.userId` defaults `'SYSTEM'`, role `'Dispatch Supervisor'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Org ID (hardcoded fallback if omitted). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `soId` | `string (ObjectId)` | Yes | No | None | `SalesOrder.findById` must exist (`L464`) | Target Sales Order ID. |
| `itemId` | `string` | Yes | No | None | Checked against ATP & bin balance | Fulfilled Item ID. |
| `itemSku` | `string` | Yes | No | None | Stored on reservation & balance | Item SKU. |
| `warehouseId` | `string` | Yes | No | None | Used for ATP & bin lookup | Warehouse ID. |
| `binCode` | `string` | No | Yes | `'BIN-RACK-B04'` (`L492`) | Must exist in `STORAGE_BINS` with `quantity >= fulfillQty` | Source storage bin code. |
| `fulfillQty` | `number` | Yes | No | None | Checked `atp >= fulfillQty` (`L468`) & bin qty | Units to pick & dispatch. |
| `sellingPricePerUnit` | `number` | Yes | No | None | Used for AR & Sales revenue journals | Selling unit price. |
| `costPricePerUnit` | `number` | Yes | No | None | Used for COGS & valuation | Inventory unit cost. |

- **Complete & Minimum Valid JSON Example:**
```json
{
  "soId": "66f1so000000000000000001",
  "itemId": "66f1item0000000000000001",
  "itemSku": "SKU-100",
  "warehouseId": "66f1wh000000000000000001",
  "binCode": "BIN-RACK-B04",
  "fulfillQty": 5,
  "sellingPricePerUnit": 2000,
  "costPricePerUnit": 1000
}
```

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:79`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "status": "DISPATCHED_AND_POSTED",
    "fulfillQty": 5,
    "grossSales": 10000,
    "cogs": 5000,
    "reservationId": "66f1res00000000000000001"
  }
}
```
- **Field Table:** `data.status` (`'DISPATCHED_AND_POSTED'`), `fulfillQty`, `grossSales`, `cogs`, `reservationId`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `SO not found: <soId>` | Missing SalesOrder (`L464`). |
| `400` | None | `[LOCK 2.1 - ZERO OVERSELLING] Insufficient ATP stock!...` | `atp < fulfillQty` (`L469`). |
| `400` | None | `[LOCK 2.2] Bin <binCode> does not contain enough physical stock!` | Source bin missing or `quantity < fulfillQty` (`L503`). |
| `400` | None | `<other error.message>` | Any DB error (`erpV3Routes.ts:81`). |

**9. Complete Flow**
1. Loads `ERPConfig` and `SalesOrder`.
2. Checks live `calculateATP`; rejects with `[LOCK 2.1]` if `atp < fulfillQty`.
3. Creates `HARD` `StockReservation` (`ACTIVE`, expires after `softReservationHours` default 48h).
4. Moves `fulfillQty` from `STORAGE_BINS` (`binCode`) -> `PICK_CART` (`CART-01`); posts Invoice AR/Output GST/Sales Clearing `Journal`; marks reservation `PICKED` and deducts `PICK_CART` balance.
5. Posts Dispatch COGS/Inventory/Realized Sales Revenue `Journal`, decrements `Item` `stockOnHand`/`stock`, and returns `200`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Svc as executeOutboundFulfillment
    participant DB as MongoDB
    C->>Svc: POST /api/v1/erp/outbound/fulfill
    Svc->>DB: Check SO + ATP + source STORAGE_BINS
    alt Overselling / Bin short / No SO
        Svc-->>C: 400 Lock error
    else OK
        Svc->>DB: Create StockReservation (PICKED) + Update Bins + Post 2 Journals + Decrement Item
        Svc-->>C: 200 DISPATCHED_AND_POSTED
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `erpconfigs`, `salesorders` | `findOne`/`findById` | `{ orgId }`, `{ _id: soId }` | `_id` / `orgId` | None |
| 2 | `stockreservations` | `create` + `save` | `ACTIVE` -> `PICKED` (`L478,560`) | None | None |
| 3 | `stockbalances` | `findOne` + `save` | Deduct `STORAGE_BINS`, +/- `PICK_CART` (`L493-564`) | `StockBalance` index | None |
| 4 | `journals`, `ledgerentries` | `create` (x2) | `Invoice` + `Dispatch` balanced journals (`L545,567`) | `Journal` index | None |
| 5 | `items` / `products` (`Item`) | `updateOne` | `{ _id: itemId }` -> `$inc: { stockOnHand: -qty, stock: -qty }` | `_id` | None |

**11. Side Effects & Dependencies**
- `EnterpriseV3MasterService.calculateATP` & `postBalancedJournal`.

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:70`):** Unauthenticated dispatch & COGS/Revenue journal mutation.
- **High (`EnterpriseV3MasterService.ts:478-504`):** If `[LOCK 2.2]` throws at line `503`, `StockReservation` created at line `478` stays orphaned as `ACTIVE`!

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/erp/outbound/fulfill" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"soId":"<SO_ID>","itemId":"<ITEM_ID>","itemSku":"SKU-1","warehouseId":"<WH_ID>","fulfillQty":2,"sellingPricePerUnit":2000,"costPricePerUnit":1000}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:70`):** Missing auth middleware.
- **High (`src/core/services/EnterpriseV3MasterService.ts:478-504`):** Orphaned `HARD` `StockReservation` created before bin balance validation (`LOCK 2.2`).

---

### API-0076: Flow 3 Ind AS 115 SSP Bundle Allocation (`POST /api/v1/erp/subscriptions/ssp-allocate`)

**1. Overview**
- **Purpose & Business Use Case:** Hybrid hardware + SaaS subscription bundle price ko Standalone Selling Price (SSP) ratio ke hisaab se Point-in-Time Hardware Revenue, Deferred SaaS Revenue aur 18% Output GST mein allocate karke balanced Day-1 `Subscription` Journal post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/erp/subscriptions/ssp-allocate`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline handler (`erpV3Routes.ts:86-97`) -> `EnterpriseV3MasterService.executeIndAS115SSPAllocation` (`EnterpriseV3MasterService.ts:606-660`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `getOrgId` fallback `'6aa797278d301b4735f1d322'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Target org ID. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `customerId` | `string` | Yes | No | None | Used as `transactionId` in Journal | Customer ID. |
| `bundlePrice` | `number` | Yes | No | None | Multiplied by SSP ratios | Total bundle pre-tax price. |
| `hardwareSSP` | `number` | Yes | No | None | `hardwareSSP + saasSSP > 0` (`L615`) | Hardware standalone selling price. |
| `saasSSP` | `number` | Yes | No | None | `hardwareSSP + saasSSP > 0` (`L615`) | SaaS subscription standalone selling price. |
| `durationMonths` | `number` | Yes | No | None | Divisor for `monthlyAmortization` | Subscription term in months (`0` causes `Infinity`!). |

- **Complete & Minimum Valid JSON Example:**
```json
{
  "customerId": "66f1cust0000000000000001",
  "bundlePrice": 30000,
  "hardwareSSP": 24000,
  "saasSSP": 12000,
  "durationMonths": 12
}
```

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:93`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "bundlePrice": 30000,
    "hardwareRatio": 0.6666666666666666,
    "saasRatio": 0.3333333333333333,
    "allocatedHardwareRevenue": 20000,
    "allocatedSaasRevenue": 10000,
    "monthlyAmortization": 833.33,
    "day1Total": 35400
  }
}
```
- **Field Table:** `bundlePrice`, `hardwareRatio`, `saasRatio`, `allocatedHardwareRevenue`, `allocatedSaasRevenue`, `monthlyAmortization`, `day1Total` (bundle + 18% GST).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Total Standalone Selling Price must be greater than 0` | `hardwareSSP + saasSSP <= 0` (`L615`). |
| `400` | None | `<error.message>` | `postBalancedJournal` / DB error (`erpV3Routes.ts:95`). |

**9. Complete Flow**
1. Computes `hardwareRatio` & `saasRatio`, splits `bundlePrice`, computes 18% GST (`hardwareGst` + `saasGst`), and posts 5-line balanced Day-1 `Journal` (`Accounts Receivable` Dr; `Realized Hardware Revenue`, `Output GST Payable (Goods)`, `Deferred SaaS Revenue`, `Output GST Payable (Services)` Cr). Returns allocation breakdown.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as POST /api/v1/erp/subscriptions/ssp-allocate
    participant DB as MongoDB (journals, ledgerentries)
    C->>R: POST bundle SSP params
    R->>R: Calculate SSP ratios + 18% GST
    R->>DB: postBalancedJournal(5 lines)
    R-->>C: 200 Allocation breakdown
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `journals`, `ledgerentries` | `create` | `Subscription` transactionType, 5 lines (`L636-649`) | `Journal` index | None |

**11. Side Effects & Dependencies**
- Calls `EnterpriseV3MasterService.postBalancedJournal`.

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:86`):** Unauthenticated financial revenue journal generation.
- **Medium (`L622`):** No check for `durationMonths > 0` (division by zero yields `Infinity`/`null` in JSON).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/erp/subscriptions/ssp-allocate" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"customerId":"<CUST_ID>","bundlePrice":30000,"hardwareSSP":24000,"saasSSP":12000,"durationMonths":12}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:86`):** Unauthenticated endpoint.
- **Medium (`src/core/services/EnterpriseV3MasterService.ts:624-626`):** Hardcodes `0.18` (18% GST) instead of reading `ERPConfig.taxTable.defaultGstRate`.

---

### API-0077: Flow 5 Cycle Count, Variance Approval & Dual-Witness Scrap (`POST /api/v1/erp/audits/cycle-count-scrap`)

**1. Overview**
- **Purpose & Business Use Case:** Physical cycle count variance validate karta hai with Segregation of Duties (`SoD`), cumulative daily auto-approval threshold (`LOCK 5.4`), 4-tier approval ladder (`ERPConfig.tieredApprovalThresholds`), aur shortage hone par dual physical witnesses (`LOCK 9.4`) + Inventory Loss & GST Sec 17(5)(h) ITC Reversal Journal post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/erp/audits/cycle-count-scrap`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline handler (`erpV3Routes.ts:100-113`) -> `EnterpriseV3MasterService.executeCycleCountAndScrap` (`EnterpriseV3MasterService.ts:744-829`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `actor.userId` defaults `'SYSTEM'`, role `'Stock Auditor'`; **client `req.body` se `approverUserId` & `witnessUserIds` spoof kar sakta hai!**).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Org ID (hardcoded fallback if absent). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `warehouseId` | `string` | Yes | No | None | None | Warehouse ID. |
| `itemId` | `string` | Yes | No | None | None | Item ID. |
| `itemSku` | `string` | Yes | No | None | Used in Journal ref | Item SKU. |
| `binCode` | `string` | Yes | No | None | Declared in params (`L749`) | Bin code. |
| `systemQty` | `number` | Yes | No | None | `varianceQty = countedQty - systemQty` | Book system quantity. |
| `countedQty` | `number` | Yes | No | None | Same | Physical counted quantity. |
| `unitCost` | `number` | Yes | No | None | `varianceValue = abs(varianceQty * unitCost)` | Unit valuation cost. |
| `witnessUserIds` | `string[]` | Conditional | No | None | `length >= 2` required when `varianceQty < 0` (`L799`) | Witness user IDs for scrap disposal. |
| `approverUserId` | `string` | Yes | No | None | Must differ from `actor.userId` when `STANDARD`/`STRICT` (`L762`) | Approver ID. |
| `approverRole` | `string` | No | Yes | None | Optional metadata | Approver role label. |
| `cumulativeDailyAdjustmentsByUser` | `number` | No | Yes | `0` | Checked in Tier 0 vs `cumulativeDailyUserLimit` (`L779-784`) | User's cumulative daily adjustment value. |

- **Complete & Minimum Valid JSON Example:**
```json
{
  "warehouseId": "66f1wh000000000000000001",
  "itemId": "66f1item0000000000000001",
  "itemSku": "SKU-100",
  "binCode": "BIN-A1",
  "systemQty": 100,
  "countedQty": 98,
  "unitCost": 500,
  "witnessUserIds": ["user-w1", "user-w2"],
  "approverUserId": "mgr-01",
  "cumulativeDailyAdjustmentsByUser": 0
}
```

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:109`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "status": "APPROVED_AND_POSTED",
    "varianceQty": -2,
    "varianceValue": 1000,
    "requiredTier": "Tier 0 (Auto-Approved)",
    "approvedBy": "mgr-01"
  }
}
```
- **Field Table:** `status` (`'APPROVED_AND_POSTED'`), `varianceQty`, `varianceValue`, `requiredTier`, `approvedBy`.

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `[LOCK 9.1 - SoD VIOLATION] Operator who performed the physical count...` | `actor.userId === approverUserId` in `STANDARD`/`STRICT` profile (`L764`). |
| `400` | None | `[LOCK 5.4] Cumulative daily adjustment limit of ₹<limit> breached!...` | Tier 0 + `currentDaily + varianceValue > cumulativeDailyUserLimit` (`L781`). |
| `400` | None | `[LOCK 9.4] Scrap disposal requires at least 2 authorized physical witnesses!` | `varianceQty < 0` and `witnessUserIds.length < 2` (`L800`). |
| `400` | None | `<other error.message>` | Invalid payload / `witnessUserIds` undefined TypeError (`erpV3Routes.ts:111`). |

**9. Complete Flow**
1. Loads `ERPConfig`, enforces SoD (`LOCK 9.1`), calculates `varianceQty` & `varianceValue`, classifies Tier 0–3 (`LOCK 5.4`).
2. If shortage (`varianceQty < 0`): enforces `>=2` witnesses (`LOCK 9.4`), calculates GST Sec 17(5)(h) reversal (`defaultGstRate`), posts 4-line `InventoryAdjustment` Journal & LedgerEntry, and returns `APPROVED_AND_POSTED`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Svc as executeCycleCountAndScrap
    participant DB as MongoDB
    C->>Svc: POST /api/v1/erp/audits/cycle-count-scrap
    Svc->>DB: getConfig(orgId)
    Svc->>Svc: Check SoD (LOCK 9.1) + Tier Slab (LOCK 5.4)
    opt varianceQty < 0
        Svc->>Svc: Check witnessUserIds.length >= 2 (LOCK 9.4)
        Svc->>DB: postBalancedJournal(Scrap Loss + Sec 17(5)(h) GST Reversal)
    end
    Svc-->>C: 200 APPROVED_AND_POSTED
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `erpconfigs` | `findOne`/`create` | `{ orgId }` | `{ orgId: 1 }` | None |
| 2 (Shortage) | `journals`, `ledgerentries` | `create` | `InventoryAdjustment`: Loss, Asset, Input GST Reversal, Input GST Pending | `Journal` index | None |

**11. Side Effects & Dependencies**
- Calls `EnterpriseV3MasterService.postBalancedJournal`.

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:100`):** Unauthenticated endpoint + client supplies `approverUserId` & `witnessUserIds` in request body (SoD aur witness checks trivially bypassed by client-controlled IDs!). Note: physical `StockBalance` update does NOT happen here (Journal only).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/erp/audits/cycle-count-scrap" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"warehouseId":"<WH_ID>","itemId":"<ITEM_ID>","itemSku":"SKU-1","binCode":"BIN-A1","systemQty":10,"countedQty":9,"unitCost":100,"witnessUserIds":["u1","u2"],"approverUserId":"mgr1"}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:100`):** Unauthenticated + self-reported `approverUserId`/`witnessUserIds`.
- **Medium (`src/core/services/EnterpriseV3MasterService.ts:795-821`):** Shortage hone par `StockBalance` ya `Item.stock` decrement nahi hota — sirf Journal post hota hai.

---

### API-0078: Flow 6 Customer Returns / RMA / RTO Triage (`POST /api/v1/erp/returns/rma`)

**1. Overview**
- **Purpose & Business Use Case:** Customer RMA / RTO return process karta hai: `RESTOCK` decision par `BIN-RACK-B04` (`STORAGE_BINS`) stock badha kar Inventory Asset Dr / COGS Cr Journal banata hai; `SCRAP` decision par Inventory Loss (Scrap) Dr / COGS Cr Journal banata hai; dono cases mein Sales Return + Output GST Reversal Credit Note Journal post karta hai.
- **Method & Full Endpoint:** `POST /api/v1/erp/returns/rma`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline handler (`erpV3Routes.ts:116-129`) -> `EnterpriseV3MasterService.executeReturnsAndRTO` (`EnterpriseV3MasterService.ts:834-927`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `actor.userId` defaults `'SYSTEM'`, role `'RMA Specialist'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Target org ID (fallback hardcoded if absent). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `soId` | `string` | Yes | No | None | Used as Journal reference ID (`L886,911`) | Original Sales Order ID. |
| `itemId` | `string` | Yes | No | None | Used on `RESTOCK` `StockBalance` | Returned Item ID. |
| `itemSku` | `string` | Yes | No | None | Used on `StockBalance` | Item SKU. |
| `warehouseId` | `string` | Yes | No | None | Used on `StockBalance` | Receiving Warehouse ID. |
| `returnQty` | `number` | Yes | No | None | Numeric | Returned units count. |
| `originalCostPrice` | `number` | Yes | No | None | `totalCogsReversal = returnQty * originalCostPrice` | Unit cost for COGS/Inventory reversal. |
| `originalSellingPrice` | `number` | Yes | No | None | `grossSalesReturn = returnQty * originalSellingPrice` | Unit selling price for Credit Memo reversal. |
| `triageDecision` | `string` | Yes | No | None | Checked `=== 'RESTOCK'` vs `else` (`SCRAP`) | Inspection outcome (`'RESTOCK'` or `'SCRAP'`). |

- **Complete & Minimum Valid JSON Example:**
```json
{
  "soId": "66f1so000000000000000001",
  "itemId": "66f1item0000000000000001",
  "itemSku": "SKU-100",
  "warehouseId": "66f1wh000000000000000001",
  "returnQty": 2,
  "originalCostPrice": 1000,
  "originalSellingPrice": 2000,
  "triageDecision": "RESTOCK"
}
```

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:125`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "status": "RMA_COMPLETED",
    "returnQty": 2,
    "triageDecision": "RESTOCK",
    "creditMemoAmount": 4720
  }
}
```
- **Field Table:** `status` (`'RMA_COMPLETED'`), `returnQty`, `triageDecision`, `creditMemoAmount` (`grossSalesReturn + GST`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `<error.message>` | `ERPConfig`, `StockBalance`, ya `Journal` validation/DB failure (`erpV3Routes.ts:127`). |

**9. Complete Flow**
1. Loads `ERPConfig` (`taxTable.defaultGstRate`).
2. Computes `totalCogsReversal` & `creditMemoAmount` (plus GST).
3. On `RESTOCK`: increments `STORAGE_BINS` / `BIN-RACK-B04` `StockBalance` and posts Inventory Asset/COGS `SalesReturn` Journal; otherwise posts Inventory Loss (Scrap)/COGS Journal.
4. Posts `CreditNote` Journal (Realized Sales Revenue + Output GST Payable Dr / AR Cr) and returns `RMA_COMPLETED`.

```mermaid
sequenceDiagram
    participant C as Client
    participant Svc as executeReturnsAndRTO
    participant DB as MongoDB
    C->>Svc: POST /api/v1/erp/returns/rma
    alt triageDecision === 'RESTOCK'
        Svc->>DB: Upsert STORAGE_BINS BIN-RACK-B04 + SalesReturn Restock Journal
    else SCRAP
        Svc->>DB: Post SalesReturn Scrap Journal
    end
    Svc->>DB: Post CreditNote Revenue/GST Reversal Journal
    Svc-->>C: 200 RMA_COMPLETED
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `erpconfigs` | `findOne`/`create` | `{ orgId }` | `{ orgId: 1 }` | None |
| 2 (`RESTOCK`) | `stockbalances` | `findOne` + `save` | `{ orgId, warehouseId, itemId, location: 'STORAGE_BINS', binCode: 'BIN-RACK-B04', status: 'AVAILABLE' }` | `StockBalance` index | None |
| 3 | `journals`, `ledgerentries` | `create` (x2) | `SalesReturn` + `CreditNote` journals | `Journal` index | None |

**11. Side Effects & Dependencies**
- `EnterpriseV3MasterService.postBalancedJournal`.

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:116`):** Unauthenticated credit memo & restock creation; `RESTOCK` `binCode` is hardcoded to `'BIN-RACK-B04'`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/erp/returns/rma" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"soId":"<SO_ID>","itemId":"<ITEM_ID>","itemSku":"SKU-1","warehouseId":"<WH_ID>","returnQty":1,"originalCostPrice":100,"originalSellingPrice":200,"triageDecision":"RESTOCK"}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:116`):** Missing auth middleware.
- **Low (`src/core/services/EnterpriseV3MasterService.ts:860`):** Hardcoded `'BIN-RACK-B04'` destination bin.

---

### API-0079: Flow 10 Finance Operations Engine (`POST /api/v1/erp/finance/operation`)

**1. Overview**
- **Purpose & Business Use Case:** Gateway net settlement, 3PL COD courier remittance, Ind AS 109 Bad Debt ECL provision, Fixed Asset straight-line depreciation update + journal, aur Year-End P&L close to Retained Earnings execute karta hai based on `flowType`.
- **Method & Full Endpoint:** `POST /api/v1/erp/finance/operation`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline handler (`erpV3Routes.ts:132-145`) -> `EnterpriseV3MasterService.executeFinanceOperations` (`EnterpriseV3MasterService.ts:988-1094`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `actor.userId` `'SYSTEM'`, role `'Finance Executive'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Org ID (fallback hardcoded if absent). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `flowType` | `string` | Yes | No | None | Switch: `'GATEWAY_SETTLEMENT'`, `'COD_REMITTANCE'`, `'BAD_DEBT_ECL'`, `'FIXED_ASSET_DEPRECIATION'`, `'YEAR_END_CLOSE'` | Operation variant selector. |
| `payload` | `object` | Yes | No | None | Variant-specific fields destructured without extra validation | Operation parameters below. |
| `payload.grossAmount`, `feeAmount`, `gstOnFee` | `number` | Required for `GATEWAY_SETTLEMENT` | No | None | `net = grossAmount - feeAmount - gstOnFee` | Settlement amounts. |
| `payload.codCashCollected`, `courierFee`, `gstOnFee` | `number` | Required for `COD_REMITTANCE` | No | None | `net = codCashCollected - courierFee - gstOnFee` | Courier COD settlement amounts. |
| `payload.overdueAmount`, `provisionRatePct` | `number` | Required for `BAD_DEBT_ECL` | No | None | `(overdueAmount * provisionRatePct) / 100` | Bad debt provision calculation. |
| `payload.assetId`, `monthlyDepreciation` | `string`, `number` | Required for `FIXED_ASSET_DEPRECIATION` | No | None | Optional `FixedAsset.findById` update | Asset ID & depreciation amount. |
| `payload.totalRevenue`, `totalExpense` | `number` | Required for `YEAR_END_CLOSE` | No | None | `netProfit = totalRevenue - totalExpense` | Year-end closing summary figures. |

- **Complete Valid JSON Example (`GATEWAY_SETTLEMENT`):**
```json
{
  "flowType": "GATEWAY_SETTLEMENT",
  "payload": {
    "grossAmount": 10000,
    "feeAmount": 200,
    "gstOnFee": 36
  }
}
```
- **Minimum Valid JSON Example (`BAD_DEBT_ECL`):**
```json
{
  "flowType": "BAD_DEBT_ECL",
  "payload": { "overdueAmount": 50000, "provisionRatePct": 5 }
}
```

**7. Success Response**
- **Status `200 OK` (`erpV3Routes.ts:141`):** Returns `{ success: true, message: "Request successful", data: <Saved Journal Document> }`.
- **Field Table:** `data` is the created `Journal` Mongoose document (`_id, orgId, date, journalNumber, referenceNumber, notes, reportingMethod, currency, lineItems[], subTotal, total, status: 'Published'`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Unsupported Finance Operation: <flowType>` | Unknown `flowType` (`L1092`). |
| `400` | None | `<error.message>` | Missing `payload` / DB error (`erpV3Routes.ts:143`). |

**9. Complete Flow**
1. Extracts `orgId` (`getOrgId`) and switches on `flowType`.
2. For `FIXED_ASSET_DEPRECIATION`, updates `FixedAsset.accumulatedDepreciation` & `currentBookValue` if `assetId` exists (`L1053-1058`).
3. Calls `postBalancedJournal` to write `Journal` + `LedgerEntry` and returns `Journal` in `data`.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as POST /api/v1/erp/finance/operation
    participant DB as MongoDB
    C->>R: POST { flowType, payload }
    opt FIXED_ASSET_DEPRECIATION
        R->>DB: FixedAsset.findById & save()
    end
    alt Invalid flowType
        R-->>C: 400 Unsupported Finance Operation
    else Valid
        R->>DB: Create Journal + LedgerEntry
        R-->>C: 200 { success:true, data: Journal }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 (Conditional) | `fixedassets` (`FixedAsset`) | `findById` -> `save` | `{ _id: payload.assetId }` -> `accumulatedDepreciation`, `currentBookValue` (`L1053-1057`) | `_id` | None |
| 2 | `journals`, `ledgerentries` | `create` | Balanced journal lines per `flowType` | `Journal` index | None |

**11. Side Effects & Dependencies**
- Calls `EnterpriseV3MasterService.postBalancedJournal`.

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:132`):** Unauthenticated arbitrary General Ledger posting and Year-End close execution! Also `YEAR_END_CLOSE` fails `postBalancedJournal` double-entry balance if `totalExpense > totalRevenue` unless negative credit handles loss cleanly.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/erp/finance/operation" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"flowType":"BAD_DEBT_ECL","payload":{"overdueAmount":50000,"provisionRatePct":5}}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:132`):** Missing auth on critical GL/depreciation/year-end closing operations.

---

### API-0080: Flow 11 Ground Exception Handler (`POST /api/v1/erp/ground/exception`)

**1. Overview**
- **Purpose & Business Use Case:** Warehouse ground exceptions handle karta hai: `PROVISIONAL_DOCK_INTAKE` (vendor bill pending hone par dock par `QC_HOLD` stock record), `CONTROLLED_NEGATIVE_STOCK` (strictly non-batch consumables ke liye supervisor override ke saath temporary negative window authorization), aur `OFFLINE_SCAN_SYNC`.
- **Method & Full Endpoint:** `POST /api/v1/erp/ground/exception`
- **Module, Handler & Source:** `ERP v3 Unified Operations` | Inline handler (`erpV3Routes.ts:148-161`) -> `EnterpriseV3MasterService.executeFlow11GroundExceptions` (`EnterpriseV3MasterService.ts:1099-1188`)
- **Status & Version:** Active | v3

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected** (`None`, `actor.userId` `'SYSTEM'`, role `'Ground Operator'`).
- **Middleware Chain:** `cors` -> `/api` anti-cache -> `apiLimiter` (prod) -> `requestContextMiddleware` -> `express.json()` -> `apiContract` -> `source` injector -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload. |
| `x-org-id` | No | `6aa797278d301b4735f1d322` | Org ID (fallback hardcoded if absent). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `exceptionType` | `string` | Yes | No | None | Switch: `'PROVISIONAL_DOCK_INTAKE'`, `'CONTROLLED_NEGATIVE_STOCK'`, `'OFFLINE_SCAN_SYNC'` | Ground exception type. |
| `payload` | `object` | Yes | No | None | Variant fields below | Mode payload. |
| `payload.itemId`, `itemSku`, `warehouseId`, `qty` | `string`/`number` | Required for `PROVISIONAL_DOCK_INTAKE` | No | None | Adds `qty` to `INBOUND_DOCK` (`QC_HOLD`) | Provisional dock stock fields. |
| `payload.itemCategory`, `isBatchTracked`, `supervisorOverrideId` | `string`/`boolean`/`string` | Required for `CONTROLLED_NEGATIVE_STOCK` | No | None | `isBatchTracked !== true`, category in `negativeStockAllowedCategories`, truthy `supervisorOverrideId` (`L1150-1163`) | Negative stock rule checks. |
| `payload.idempotencyKey`, `scans` | `string`/`array` | Used for `OFFLINE_SCAN_SYNC` | Yes | None | None | Sync key & scan array (Note: mock echo only, DB save nahi hota `L1177-1182`). |

- **Complete Valid JSON Example (`PROVISIONAL_DOCK_INTAKE`):**
```json
{
  "exceptionType": "PROVISIONAL_DOCK_INTAKE",
  "payload": {
    "itemId": "66f1item0000000000000001",
    "itemSku": "SKU-100",
    "warehouseId": "66f1wh000000000000000001",
    "qty": 15
  }
}
```
- **Minimum Valid JSON Example (`OFFLINE_SCAN_SYNC`):**
```json
{
  "exceptionType": "OFFLINE_SCAN_SYNC",
  "payload": { "idempotencyKey": "sync-001", "scans": [] }
}
```

**7. Success Response**
- **`PROVISIONAL_DOCK_INTAKE` (`200 OK`):**
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "status": "PROVISIONALLY_STORED_AT_DOCK",
    "location": "INBOUND_DOCK",
    "statusField": "QC_HOLD",
    "atpImpact": 0,
    "notes": "Truck released from dock; stock locked pending vendor documentation."
  }
}
```
- **`CONTROLLED_NEGATIVE_STOCK` (`200 OK`):** `data: { status: 'CONTROLLED_NEGATIVE_CONSUMABLE_AUTHORIZED', authorizedBy, allowedHours, mandatoryReconciliationDeadline }`.
- **`OFFLINE_SCAN_SYNC` (`200 OK`):** `data: { status: 'SYNCED_IDEMPOTENTLY', idempotencyKey, processedScansCount }`.
- **Field Table:** Variant-dependent status object (`L1137-1182`).

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `[LOCK 11.3 - MATHEMATICAL BLOCK] Batch-tracked and serialized goods can NEVER go negative!` | `isBatchTracked === true` (`L1151`). |
| `400` | None | `[LOCK 11.3] Negative stock is prohibited for sellable category "<cat>"...` | `itemCategory` not in `negativeStockAllowedCategories` (`L1156`). |
| `400` | None | `[LOCK 11.4] Controlled Negative Stock requires Supervisor Override ID!` | `supervisorOverrideId` missing (`L1162`). |
| `400` | None | `Unsupported Ground Exception: <exceptionType>` | Unknown `exceptionType` (`L1186`). |

**9. Complete Flow**
1. Loads `ERPConfig` (`L1105`) and switches on `exceptionType`:
   - `PROVISIONAL_DOCK_INTAKE`: upserts `StockBalance` (`INBOUND_DOCK`, `PROVISIONAL_DOCK`, `QC_HOLD`, `atpImpact: 0`).
   - `CONTROLLED_NEGATIVE_STOCK`: verifies non-batch, allowed consumable category, and supervisor override ID; computes deadline (`now + negativeStockMaxHours`).
   - `OFFLINE_SCAN_SYNC`: echoes `{ status: 'SYNCED_IDEMPOTENTLY', idempotencyKey, processedScansCount }` without DB persistence.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as POST /api/v1/erp/ground/exception
    participant DB as MongoDB
    C->>R: POST { exceptionType, payload }
    R->>DB: getConfig(orgId)
    alt PROVISIONAL_DOCK_INTAKE
        R->>DB: Upsert INBOUND_DOCK QC_HOLD StockBalance
        R-->>C: 200 PROVISIONALLY_STORED_AT_DOCK
    else CONTROLLED_NEGATIVE_STOCK
        R-->>C: 200 Authorized deadline or 400 LOCK 11.3/11.4
    else OFFLINE_SCAN_SYNC
        R-->>C: 200 SYNCED_IDEMPOTENTLY (in-memory only)
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `erpconfigs` | `findOne`/`create` | `{ orgId }` | `{ orgId: 1 }` | None |
| 2 (`PROVISIONAL_DOCK_INTAKE`) | `stockbalances` | `findOne` + `save` | `{ orgId, warehouseId, itemId, location: 'INBOUND_DOCK', status: 'QC_HOLD' }` | `StockBalance` index | None |

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- **Critical (`erpV3Routes.ts:148`):** Unauthenticated dock stock insertion + client-supplied `supervisorOverrideId` accepted without verifying any supervisor user!
- **Medium (`L1176-1183`):** `OFFLINE_SCAN_SYNC` is a no-op stub (does not store `idempotencyKey` or persist scans to DB).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/erp/ground/exception" \
  -H "Content-Type: application/json" -H "x-org-id: <ORG_ID>" \
  -d '{"exceptionType":"CONTROLLED_NEGATIVE_STOCK","payload":{"itemCategory":"CONSUMABLES","isBatchTracked":false,"supervisorOverrideId":"sup-01"}}'
```

**14. Observations**
- **Critical (`src/routes/erpV3Routes.ts:148`):** Missing authentication.
- **Medium (`src/core/services/EnterpriseV3MasterService.ts:1176-1183`):** `OFFLINE_SCAN_SYNC` idempotency key & scans are not persisted in DB.
