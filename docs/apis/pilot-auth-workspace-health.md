# Module API Documentation (Pilot): Auth, HRMS Proxy, Workspace & System Health

> **Scope:** 12 APIs (`API-0001`–`API-0010`, `API-0015`, `API-0026`) covering Authentication, HRMS Reverse Proxy, Workspace Entitlements, Books Session Introspection & System Health.
> **Source of Truth:** Direct code inspection of `src/app.ts`, `src/core/middlewares/entitlements.ts`, `src/core/middlewares/hrmsAuth.ts`, `src/core/middlewares/apiContract.ts`, `src/core/middlewares/requestContext.ts`, aur `src/core/middlewares/errorHandler.ts`.
> **Rules Applied:** Koi bhi section skip nahi kiya gaya (`None` where N/A, `NOT VERIFIED: <reason>` jahan external/runtime detail code se confirm na ho). Koi real secret ya personal email copy nahi kiya gaya.

---

### API-0001: Employee & Workspace Login (HRMS Proxy + Standalone Fallback)

**1. Overview**
- **Purpose & Business Use Case:** Tenant administrator owner ya staff employee ko ERP workspace mein authenticate karke JWT session (`accessToken_hrms` / `accessToken`) aur user/company context return karta hai. Pehle upstream HRMS login API try karta hai aur unavailability ya `>=500` error par local MongoDB fallback se login complete karta hai.
- **Method & Full Endpoint:** `POST /api/v1/employees/login`
- **Module, Handler & Source:** `Auth & HRMS Proxy` | Inline async handler | `src/app.ts:217-422`
- **Status & Version:** Active | v1 (`/api/v1/...`)

**2. Authentication and Authorization**
- **Auth Type:** Public credential endpoint (`email` / `emailOrMobile` + optional `password` upstream ko forward hota hai; standalone DB fallback mein password verify nahi hota).
- **Required Roles/Permissions:** `None` (Multi-tenant subdomain check `targetSubdomainTenant` mismatch par `403` deta hai).
- **Middleware Chain (Execution Order):**
  1. `cors(...)` (`src/app.ts:119-149`)
  2. `/api` anti-cache headers & ETag header strip (`src/app.ts:153-163`)
  3. `apiLimiter` (`1000 req / 15 min`, **only when `NODE_ENV === 'production'`**) (`src/app.ts:165-172`)
  4. Route-level `express.json()` (`src/app.ts:217`)
  *(Note: `requestContextMiddleware`, `apiContract`, `req.body.source` aur `verifyCapyngenToken` is route ke baad mounted hain, isliye yahan run nahi hote.)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | Yes | `application/json` | JSON payload parse karne ke liye (`express.json()`). |
| `x-subdomain` | No | `spinny` | Explicit workspace subdomain (`extractSubdomainFromReq`, `app.ts:187`). Reserved values (`www`, `api`, `admin`, `app`, `localhost`, `books`, `billing`, `inventory`) ignore hote hain. |
| `Origin` / `Referer` | No | `https://spinny.books.orinite.com` | Fallback subdomain extraction jab explicit header/body `subdomain` na ho (`app.ts:194-203`). |
| `Host` | Yes (HTTP) | `api.orinite.com` | 3rd fallback subdomain extraction agar 3+ domain labels hon (`app.ts:205-212`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
- **Content-Type:** `application/json`
- **Field Table:**

| Field | Type | Required | Nullable | Default | Validation | Description |
|---|---|---|---|---|---|---|
| `email` | `string` | Conditional (ya `emailOrMobile`) | No | None | Standalone fallback mein trimmed lowercase + regex-escaped match (`app.ts:270-275`). | Login email address (Tier 1 `companyprofiles` owner aur Tier 2 `employees` lookup ke liye). |
| `emailOrMobile` | `string` | Conditional (ya `email`) | No | None | Fallback input jab `email` missing ho (`app.ts:270`). | Upstream HRMS login ko forward hota hai; local fallback mein `email` filter par check hota hai. |
| `password` | `string` | Conditional (upstream HRMS par depend) | Yes | None | Upstream HRMS `NOT VERIFIED`; **standalone fallback mein bilkul validate nahi hota**. | User password (`req.body` as-is upstream `fetch` mein jata hai). |
| `subdomain` | `string` | No | Yes | Extracted from headers | Ignored if reserved keyword (`app.ts:190`). | Tenant isolation verification ke liye explicit subdomain override (`app.ts:187`). |

- **Complete Valid JSON Example:**
```json
{
  "email": "<USER_EMAIL>",
  "password": "<USER_PASSWORD>",
  "subdomain": "acme"
}
```
- **Minimum Valid JSON Example (Standalone Fallback / Minimum):**
```json
{
  "email": "<USER_EMAIL>"
}
```
- **File Uploads:** `None`

**7. Success Response**
- **Status `200 OK` (Upstream HRMS Proxy Success):** Upstream JSON body return karta hai with optional `data.token` injected from `Set-Cookie` (`accessToken_hrms` ya `accessToken`, `app.ts:237-265`). Exact upstream schema: `NOT VERIFIED: Upstream HRMS backend repository D:\backend se baahar hai.`
- **Status `200 OK` (Standalone DB Fallback Success, `app.ts:408-416`):**
  - **Response Cookies (`app.ts:393-394`):**
    - `accessToken_hrms=<JWT_TOKEN>; HttpOnly; SameSite=Lax` (`secure: false`)
    - `accessToken=<JWT_TOKEN>; HttpOnly; SameSite=Lax` (`secure: false`)
  - **Response Headers:** `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`, `Pragma: no-cache`, `Expires: 0`, `Surrogate-Control: no-store`.
  - **Example Response Body:**
```json
{
  "success": true,
  "token": "<JWT_TOKEN>",
  "user": {
    "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
    "id": "66f1a2b3c4d5e6f7a8b9c0d1",
    "email": "<USER_EMAIL>",
    "firstName": "Acme Corp",
    "lastName": "Admin",
    "role": "Admin",
    "isWorkspaceOwner": true,
    "isAdmin": true,
    "company": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Acme Corp",
      "companyName": "Acme Corp",
      "subdomain": "acme"
    }
  },
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "email": "<USER_EMAIL>",
      "firstName": "Acme Corp",
      "lastName": "Admin",
      "role": "Admin",
      "isWorkspaceOwner": true,
      "isAdmin": true,
      "company": {
        "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
        "id": "66f1a2b3c4d5e6f7a8b9c0d1",
        "name": "Acme Corp",
        "companyName": "Acme Corp",
        "subdomain": "acme"
      }
    }
  }
}
```
- **Field Table (`Standalone Fallback`):**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | Hardcoded `true` (`L409`) | Login operation success flag. |
| `token` | `string` | No | `jwt.sign(...)` (`L378-391`) | 7-day signed JWT containing `_id, id, email, role, orgId, companyId, isWorkspaceOwner, isAdmin`. |
| `user._id`, `user.id` | `string` | No | `company.createdBy \|\| company._id` (Tier 1) or `employee._id` (Tier 2) | Authenticated principal identifier. |
| `user.email` | `string` | No | `company.email` or `employee.email` | Matched user email. |
| `user.firstName` | `string` | No | `company.companyName \|\| 'Workspace'` or `employee.firstName \|\| 'Employee'` | Display first name. |
| `user.lastName` | `string` | No | `'Admin'` (Tier 1) or `employee.lastName \|\| ''` (Tier 2) | Display last name. |
| `user.role` | `string` | No | `'Admin'` (Tier 1) or `employee.role \|\| 'Employee'` (Tier 2) | Role label. |
| `user.isWorkspaceOwner` | `boolean` | No | `true` (Tier 1) / `false` (Tier 2) | Company creator/owner flag. |
| `user.isAdmin` | `boolean` | No | `true` (Tier 1) / `role.includes('admin')` (Tier 2) | Admin flag. |
| `user.company` | `object` | No | `companyprofiles` document (`_id, id, name, companyName, subdomain`) | Associated tenant workspace summary. |
| `data` | `object` | No | Duplicate of `{ token, user }` (`L412-415`) | Compatibility wrapper for clients reading `res.data`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `400` | None | `Email or Mobile is required` | Standalone fallback mode mein `req.body.email` aur `req.body.emailOrMobile` dono missing/empty hon (`app.ts:272`). |
| `401` | None | `User not found in Capyngen Ecosystem` | Standalone fallback mein na Tier 1 `companyprofiles` mila aur na Tier 2 `employees` + `targetCompany` (`app.ts:363`). |
| `403` | None | `Access Denied: Your account is not authorized for workspace "<companyName \|\| subdomain>". Please log in at your assigned organization URL.` | Proxy mode mein subdomain tenant resolved hua aur `data.user` ki company ID match nahi hui (`app.ts:258-261`). |
| `403` | None | `Access Denied: Your account (<rawEmail>) is not authorized for workspace "<companyName \|\| subdomain>". Please log in at your assigned organization URL.` | Standalone fallback mein `targetSubdomainTenant._id` vs `targetCompany._id` mismatch hua (`app.ts:370-373`). |
| `429` | None | `Too many requests, please try again later.` | Production mein `apiLimiter` limit (`1000 req/15min`) exceed hone par (`app.ts:168`). |
| `500` | None | `Local Authentication Failed` | Standalone DB fallback try block mein uncaught exception (`app.ts:419`). |
| `4xx` (Upstream) | `NOT VERIFIED` | Upstream HRMS `<4xx>` JSON forwarded as-is (`app.ts:265`). | Jab upstream HRMS `2xx`/`4xx` return kare (only `>=500` triggers fallback). |

**9. Complete Flow**
1. `extractSubdomainFromReq(req)` request body, `x-subdomain`, `Origin`, `Referer`, ya `Host` se subdomain nikalta hai (`app.ts:186-214`).
2. Subdomain milne par `companyprofiles` collection se case-insensitive regex query ke zariye `targetSubdomainTenant` load hota hai (`app.ts:220-226`).
3. Server `fetch(HRMS_BACKEND_URL + '/api/v1/employees/login', { method: 'POST', body })` execute karta hai (`app.ts:229-233`).
4. Agar upstream status `< 500`: response `Set-Cookie` headers se `accessToken_hrms`/`accessToken` parse karke `data.token` mein inject kiya jata hai, tenant isolation check pass hone par upstream status + JSON forward hota hai (`app.ts:237-265`).
5. Agar upstream `fetch` fail ho (e.g. `ECONNREFUSED`) ya status `>= 500`: catch block standalone DB fallback start karta hai (`app.ts:266-421`).
6. Tier 1 (`companyprofiles` par email match) hit hone par user Admin banta hai aur `employees` collection mein upsert hota hai; warna Tier 2 (`employees` email match + `companyprofiles` lookup by `employee.companyId`) chalta hai (`app.ts:278-360`).
7. Subdomain isolation pass hone par 7-day JWT sign hota hai (`ACCESS_TOKEN_SECRET` ya hardcoded fallback), cookies set hoti hain, aur `{ success: true, token, user, data }` return hota hai (`app.ts:367-416`).

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express app.ts:217
    participant DB as MongoDB
    participant H as HRMS_BACKEND_URL

    C->>A: POST /api/v1/employees/login
    A->>DB: findOne(companyprofiles by subdomain)
    A->>H: fetch POST /api/v1/employees/login
    alt Upstream HTTP < 500
        H-->>A: status + JSON + Set-Cookie
        A->>A: Extract token + Subdomain tenant check
        alt Tenant mismatch
            A-->>C: 403 Access Denied
        else Match or No subdomain
            A-->>C: Upstream status + JSON
        end
    else Network error or HTTP >= 500
        A->>DB: Tier 1 findOne(companyprofiles by email)
        opt Tier 1 hit
            A->>DB: updateOne(employees, upsert: true)
        end
        opt Tier 1 miss
            A->>DB: Tier 2 findOne(employees by email) + findOne(companyprofiles)
        end
        alt Not found
            A-->>C: 401 User not found
        else Subdomain mismatch
            A-->>C: 403 Access Denied
        else Valid
            A->>A: jwt.sign(7d) + set cookies
            A-->>C: 200 { success, token, user, data }
        end
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `companyprofiles` | `findOne` | `{ subdomain: RegExp('^<sub$>', 'i') }` (`L222`) | `NOT VERIFIED: native HRMS collection schema external` | None |
| 2 (Fallback) | `companyprofiles` | `findOne` | `{ email: RegExp('^<email$>', 'i') }` (`L278`) | `NOT VERIFIED: native HRMS collection` | None |
| 3 (Fallback T1) | `employees` | `updateOne` (`upsert: true`) | Filter: `{ email, companyId: ObjectId }` -> `$set: { firstName, lastName, role: 'Admin', status: 'Active', ... }` (`L312-326`) | `NOT VERIFIED: native HRMS collection` | None |
| 4 (Fallback T2) | `employees` | `findOne` | `{ email: RegExp('^<email$>', 'i') }` (`L330`) | `NOT VERIFIED: native HRMS collection` | None |
| 5 (Fallback T2) | `companyprofiles` | `findOne` | `{ _id: ObjectId(employee.companyId) }` (`L336`) | Primary `_id` index | None |

**11. Side Effects & Dependencies**
- **Cache:** `None`
- **Queue / Events / Emails:** `None`
- **Third-Party Calls:** Outbound HTTP `POST` via native `fetch` to `${HRMS_BACKEND_URL}/api/v1/employees/login` (no explicit timeout configured; fallback on any network/5xx error).
- **Internal Calls:** `extractSubdomainFromReq` (`app.ts:186`).

**12. Security and Performance**
- **Critical Finding (`app.ts:278-360`):** Standalone DB fallback **kabhi password verify nahi karta**! Agar `HRMS_BACKEND_URL` down ho ya HTTP `>=500` de, to koi bhi sirf email bhejkar 7-day Admin JWT le sakta hai.
- **High Finding (`app.ts:377`):** `ACCESS_TOKEN_SECRET` missing hone par hardcoded fallback `<HARDCODED_JWT_SECRET>` use hota hai; cookies `secure: false` hain.
- **Performance:** `RegExp(..., 'i')` query case-insensitive regex scan karta hai agar collection par case-insensitive index na ho; fallback upsert har owner login par write karta hai.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/employees/login" \
  -H "Content-Type: application/json" \
  -H "x-subdomain: acme" \
  -d '{"email":"<USER_EMAIL>","password":"<USER_PASSWORD>"}'
```

**14. Observations**
- **Critical (`src/app.ts:266-391`):** Password verification absent in standalone fallback mode.
- **High (`src/app.ts:377`):** Hardcoded JWT signing secret fallback committed in source.
- **Medium (`src/app.ts:229-233`):** `fetch` call par koi timeout (`AbortSignal.timeout`) nahi hai; agar HRMS hang ho to login request lambi hold ho sakti hai.
- **Medium (`src/app.ts:393-394`):** Cookies `secure: false` aur `sameSite: 'lax'` par set hoti hain.

---

### API-0002: HRMS Employees Reverse Proxy (`USE /api/v1/employees/*`)

**1. Overview**
- **Purpose & Business Use Case:** `/api/v1/employees/*` ke saare sub-routes (`POST /api/v1/employees/login` ko chhodkar jo `L217` par intercept hota hai) upstream HRMS service par forward karta hai aur response cookies ke `SameSite` attribute ko cross-site (`SameSite=None; Secure`) rewrite karta hai.
- **Method & Full Endpoint:** `USE` (All HTTP methods) `/api/v1/employees/*`
- **Module, Handler & Source:** `Auth & HRMS Proxy` | `http-proxy-middleware` instance | `src/app.ts:424`
- **Status & Version:** Active | v1 (`/api/v1/employees`)

**2. Authentication and Authorization**
- **Auth Type:** Delegated upstream (`Authorization`, `Cookie` aur sabhi request headers upstream HRMS ko forward hote hain). `NOT VERIFIED: Specific upstream auth rules HRMS repo mein hain.`
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> `createProxyMiddleware` (`L424`).

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Cookie` / `Authorization` | Upstream-dependent | `Bearer <JWT_TOKEN>` | Proxy as-is upstream `HRMS_BACKEND_URL` ko pass karta hai. |
| `Host` | Rewritten (`changeOrigin: true`) | `api.example.com` | Upstream host header `target` (`HRMS_BACKEND_URL`) ke hisaab se rewrite hota hai. |

**4. Path Params**
`None` (`originalUrl` unchanged forward hota hai: `pathRewrite: (path, req) => req.originalUrl`).

**5. Query Params**
Forwarded as-is in `req.originalUrl` (`NOT VERIFIED: Upstream HRMS query schema external hai`).

**6. Request Payload**
Forwarded stream as-is before global `express.json()` (`L579`), jisse multipart/JSON stream corruption na ho (`NOT VERIFIED: Upstream payloads`).

**7. Success Response**
- Upstream HRMS response status + body pass-through.
- **Cookie Rewrite (`onProxyRes`, `app.ts:424`):** Agar upstream `Set-Cookie` bheje, to har cookie par `SameSite=<val>` hata kar `; SameSite=None; Secure` append karta hai.

**8. Error Responses**
- Upstream errors forwarded verbatim; upstream unreachable par `http-proxy-middleware` default HTTP `502`/`504` return karta hai.

**9. Complete Flow**
1. Request `/api/v1/employees/*` (`login` ke alawa) CORS, anti-cache, aur prod rate-limiter pass karke `L424` par aati hai.
2. `createProxyMiddleware` `req.originalUrl` preserve karke request ko `HRMS_BACKEND_URL` (default `http://127.0.0.1:3000`) par forward karta hai (`changeOrigin: true`, `cookieDomainRewrite: { '*': '' }`).
3. Upstream response aane par `onProxyRes` `set-cookie` headers ko `SameSite=None; Secure` par rewrite karke client ko stream karta hai.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express Proxy app.ts:424
    participant H as HRMS_BACKEND_URL
    C->>A: ANY /api/v1/employees/<subpath>
    A->>H: Forward request (originalUrl, changeOrigin:true)
    H-->>A: Response + optional Set-Cookie
    A->>A: Rewrite cookie SameSite=None; Secure + domain:*->""
    A-->>C: Proxied Response
```

**10. Database Operations**
`None` (in `D:\backend`)

**11. Side Effects & Dependencies**
- **Third-Party / Upstream Call:** HTTP proxy to `HRMS_BACKEND_URL` (`default http://127.0.0.1:3000`, retry: `None`, timeout: `http-proxy-middleware` default).

**12. Security and Performance**
- Because `L424` `apiLimiter` (`L170`) ke baad mounted hai, production mein `1000/15min` IP limit apply hoti hai.
- `cookieDomainRewrite: { '*': '' }` aur `SameSite=None; Secure` cross-origin frontend deployments ke liye zaroori hai, par CSRF protection upstream `HRMS_BACKEND_URL` par depend karta hai (`NOT VERIFIED`).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/employees/profile" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Low (`src/app.ts:181,424-426`):** Line `181` par `const hrmsProxy = createProxyMiddleware(...)` define kiya gaya hai par unused hai; lines `424-426` teen alag `createProxyMiddleware(...)` instances duplicate options ke saath banate hain.

---

### API-0003: HRMS Superadmin Public Reverse Proxy (`USE /api/v1/superadmin/public/*`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant onboarding, public plans ya superadmin public endpoints ko upstream HRMS backend par proxy karta hai.
- **Method & Full Endpoint:** `USE` (All HTTP methods) `/api/v1/superadmin/public/*`
- **Module, Handler & Source:** `Auth & HRMS Proxy` | `http-proxy-middleware` instance | `src/app.ts:425`
- **Status & Version:** Active | v1 (`/api/v1/superadmin/public`)

**2. Authentication and Authorization**
- **Auth Type:** Public proxy (`NOT VERIFIED: Exact sub-routes and upstream checks live in external HRMS backend`).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> `createProxyMiddleware` (`L425`).

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| All headers | Upstream-dependent | `Content-Type: application/json` | Upstream `HRMS_BACKEND_URL` ko forwarded (Host rewritten). |

**4. Path Params**
`None` (`req.originalUrl` preserved).

**5. Query Params**
Forwarded as-is (`NOT VERIFIED: External HRMS repo`).

**6. Request Payload**
Forwarded raw stream (`NOT VERIFIED: External HRMS repo`).

**7. Success Response**
Upstream response forwarded with `Set-Cookie` rewritten (`cookieDomainRewrite: { '*': '' }`, `SameSite=None; Secure`). Exact payload: `NOT VERIFIED: External HRMS repo`.

**8. Error Responses**
Upstream error status/body forwarded verbatim; upstream failure par proxy `502`/`504`.

**9. Complete Flow**
1. Request `/api/v1/superadmin/public/*` CORS, anti-cache, aur prod `apiLimiter` se guzarti hai.
2. `createProxyMiddleware` `req.originalUrl` ke saath `HRMS_BACKEND_URL` par forward karta hai (`app.ts:425`).
3. Upstream cookies rewrite karke client ko response send karta hai.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express Proxy app.ts:425
    participant H as HRMS_BACKEND_URL
    C->>A: ANY /api/v1/superadmin/public/<subpath>
    A->>H: Proxy request (originalUrl)
    H-->>A: Upstream Response
    A-->>C: Rewritten Cookies + Body
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
- Proxies to `HRMS_BACKEND_URL` (`default http://127.0.0.1:3000`).

**12. Security and Performance**
- Rate-limited in prod (`1000/15min`). Upstream security `NOT VERIFIED` (`D:\backend` se baahar).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/superadmin/public/plans"
```

**14. Observations**
- **Low (`src/app.ts:425`):** Same `onProxyRes` cookie-regex logic `L424, L425, L426` par 3 baar duplicated hai.

---

### API-0004: Subscription Onboarding Reverse Proxy (`USE /api/v1/subscribe/*`)

**1. Overview**
- **Purpose & Business Use Case:** Tenant plan subscription/checkout/webhook endpoints ko upstream HRMS backend (`HRMS_BACKEND_URL`) par forward karta hai.
- **Method & Full Endpoint:** `USE` (All HTTP methods) `/api/v1/subscribe/*`
- **Module, Handler & Source:** `Auth & HRMS Proxy` | `http-proxy-middleware` instance | `src/app.ts:426`
- **Status & Version:** Active | v1 (`/api/v1/subscribe`)

**2. Authentication and Authorization**
- **Auth Type:** Proxied (`Authorization`/cookies forwarded to HRMS; local token middleware nahi hai). `NOT VERIFIED: Upstream HRMS auth checks external repo mein hain.`
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> `createProxyMiddleware` (`L426`).

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` / `Cookie` / `Authorization` | Upstream-dependent | `application/json` | Upstream HRMS ko forward hoti hain. |

**4. Path Params**
`None` (`req.originalUrl` preserved).

**5. Query Params**
Forwarded as-is (`NOT VERIFIED: External HRMS repo`).

**6. Request Payload**
Forwarded raw stream (`NOT VERIFIED: External HRMS repo`).

**7. Success Response**
Upstream response forwarded with `Set-Cookie` rewritten (`cookieDomainRewrite: { '*': '' }`, `SameSite=None; Secure`). Exact payload: `NOT VERIFIED: External HRMS repo`.

**8. Error Responses**
Upstream errors forwarded; unreachable upstream par proxy `502`/`504`.

**9. Complete Flow**
1. Request `/api/v1/subscribe/*` CORS, anti-cache, aur prod `apiLimiter` pass karti hai.
2. `createProxyMiddleware` request ko `HRMS_BACKEND_URL` par `originalUrl` ke saath bhejta hai (`app.ts:426`).
3. Upstream cookies rewrite karke client ko response milta hai.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express Proxy app.ts:426
    participant H as HRMS_BACKEND_URL
    C->>A: ANY /api/v1/subscribe/<subpath>
    A->>H: Proxy request (originalUrl)
    H-->>A: Upstream Response
    A-->>C: Rewritten Cookies + Body
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
- Proxies to `HRMS_BACKEND_URL` (`default http://127.0.0.1:3000`).

**12. Security and Performance**
- Express timeout/retry customized nahi hai (`http-proxy-middleware` default).

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/subscribe" \
  -H "Content-Type: application/json" \
  -d '{"planId":"<PLAN_ID>"}'
```

**14. Observations**
- **Low (`src/app.ts:426`):** `NOT VERIFIED` upstream route surface; shared cookie rewrite helper extract kiya ja sakta hai.

---

### API-0005: Spinny Quick Login (`POST /api/v1/auth/spinny-login`)

**1. Overview**
- **Purpose & Business Use Case:** Passwordless demo/dev login endpoint jo database mein hardcoded admin employee (`<HARDCODED_ADMIN_EMAIL>`) ko lookup karke 7-day Admin JWT issue karta hai.
- **Method & Full Endpoint:** `POST /api/v1/auth/spinny-login`
- **Module, Handler & Source:** `Auth & Workspace Entitlements` | Inline async handler (array path #1) | `src/app.ts:428-474`
- **Status & Version:** Active (Canonical for `L428`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Public (`None` — ZERO password, token, secret ya `NODE_ENV` guard!).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> route `express.json()` (`L428`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | No | `application/json` | Handler request body ki kisi field ko read nahi karta. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None` (Request body bilkul use nahi hoti; empty `{}` ya no body valid hai).

**7. Success Response**
- **Status `200 OK` (`app.ts:462-470`):**
  - **Cookies Set (`L444-445`):** `accessToken_hrms=<JWT_TOKEN>` aur `accessToken=<JWT_TOKEN>` (`httpOnly: true, secure: false, sameSite: 'lax'`).
```json
{
  "success": true,
  "token": "<JWT_TOKEN>",
  "user": {
    "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
    "id": "66f1a2b3c4d5e6f7a8b9c0d1",
    "email": "<HARDCODED_ADMIN_EMAIL>",
    "firstName": "Nitesh",
    "lastName": "Thakur",
    "role": "Admin",
    "company": {
      "_id": "6aa797278d301b4735f1d322",
      "id": "6aa797278d301b4735f1d322",
      "name": "Spinny",
      "companyName": "Spinny"
    }
  },
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "email": "<HARDCODED_ADMIN_EMAIL>",
      "firstName": "Nitesh",
      "lastName": "Thakur",
      "role": "Admin",
      "company": {
        "_id": "6aa797278d301b4735f1d322",
        "id": "6aa797278d301b4735f1d322",
        "name": "Spinny",
        "companyName": "Spinny"
      }
    }
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | Literal `true` | Request success indicator. |
| `token` | `string` | No | `jwt.sign({ _id, id, email, role, orgId }, secret, { expiresIn: '7d' })` (`L438-442`) | Signed JWT session token. |
| `user._id`, `user.id` | `string` | No | `employee._id.toString()` | Matched employee ID. |
| `user.email` | `string` | No | `employee.email` | Hardcoded employee email. |
| `user.firstName` | `string` | No | `employee.firstName \|\| 'Nitesh'` (`L451`) | First name. |
| `user.lastName` | `string` | No | `employee.lastName \|\| 'Thakur'` (`L452`) | Last name. |
| `user.role` | `string` | No | `employee.role \|\| 'Admin'` (`L453`) | Employee role. |
| `user.company` | `object` | No | `companyprofiles` (`companyName \|\| 'Spinny'`, `L434-435`) | Company profile object (`_id, id, name, companyName`). |
| `data` | `object` | No | Duplicate `{ token, user }` (`L466-469`) | Compatibility data block. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Spinny admin employee not found` | Hardcoded email wala record `employees` collection mein na mile (`app.ts:431`). |
| `429` | None | `Too many requests, please try again later.` | Prod mein `apiLimiter` exceed hone par (`app.ts:168`). |
| `500` | None | `<err.message>` | Invalid `employee.companyId` ObjectId ya DB/JWT exception (`app.ts:472`). |

**9. Complete Flow**
1. Handler `employees` collection mein hardcoded email search karta hai (`app.ts:430`).
2. Document missing hone par `404` return karta hai (`L431`).
3. `employee.companyId` ko `ObjectId` mein cast karke `companyprofiles` fetch karta hai (`L433-434`).
4. `jwt.sign` (`7d` expiry) se `ACCESS_TOKEN_SECRET` (ya hardcoded fallback `<HARDCODED_JWT_SECRET>`) ke saath token banata hai (`L437-442`).
5. Dono auth cookies set karke `200 JSON` return karta hai (`L444-470`).

```mermaid
sequenceDiagram
    participant C as Attacker/Dev Client
    participant A as POST /api/v1/auth/spinny-login
    participant DB as MongoDB
    C->>A: POST (no body/credentials required)
    A->>DB: employees.findOne(hardcoded admin email)
    alt Employee missing
        A-->>C: 404 Spinny admin employee not found
    else Found
        A->>DB: companyprofiles.findOne(_id)
        A->>A: jwt.sign(7d) + set accessToken_hrms & accessToken cookies
        A-->>C: 200 { success, token, user, data }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees` | `findOne` | `{ email: '<HARDCODED_ADMIN_EMAIL>' }` (`L430`) | `NOT VERIFIED: HRMS collection` | None |
| 2 | `companyprofiles` | `findOne` | `{ _id: ObjectId(employee.companyId) }` (`L434`) | Primary `_id` index | None |

**11. Side Effects & Dependencies**
- Sets browser cookies `accessToken_hrms` and `accessToken`. No cache/events/emails/3rd-party calls.

**12. Security and Performance**
- **Critical Vulnerability:** Bina kisi authentication ya `NODE_ENV` check ke public internet par Admin JWT issue kar sakta hai.
- **High Vulnerability (`app.ts:437`):** Hardcoded JWT fallback `<HARDCODED_JWT_SECRET>`.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/auth/spinny-login"
```

**14. Observations**
- **Critical (`src/app.ts:428-474`):** Production deployment mein immediate removal ya `NODE_ENV !== 'production'` + secret guard lagana zaroori hai.

---

### API-0006: Dev Quick Login (`POST /api/v1/auth/dev-login`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0005` (`/api/v1/auth/spinny-login`) ka path alias jo same passwordless hardcoded admin employee login execute karta hai.
- **Method & Full Endpoint:** `POST /api/v1/auth/dev-login`
- **Module, Handler & Source:** `Auth & Workspace Entitlements` | Inline async handler (array path #2) | `src/app.ts:428-474`
- **Status & Version:** Active (Alias of `API-0005`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Public (`None` — ZERO password, token, secret ya `NODE_ENV` check).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> route `express.json()` (`L428`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Content-Type` | No | `application/json` | Body read nahi hoti. |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:462-470`):**
  - **Cookies Set:** `accessToken_hrms=<JWT_TOKEN>`, `accessToken=<JWT_TOKEN>` (`httpOnly: true, secure: false, sameSite: 'lax'`).
```json
{
  "success": true,
  "token": "<JWT_TOKEN>",
  "user": {
    "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
    "id": "66f1a2b3c4d5e6f7a8b9c0d1",
    "email": "<HARDCODED_ADMIN_EMAIL>",
    "firstName": "Nitesh",
    "lastName": "Thakur",
    "role": "Admin",
    "company": {
      "_id": "6aa797278d301b4735f1d322",
      "id": "6aa797278d301b4735f1d322",
      "name": "Spinny",
      "companyName": "Spinny"
    }
  },
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "email": "<HARDCODED_ADMIN_EMAIL>",
      "firstName": "Nitesh",
      "lastName": "Thakur",
      "role": "Admin",
      "company": {
        "_id": "6aa797278d301b4735f1d322",
        "id": "6aa797278d301b4735f1d322",
        "name": "Spinny",
        "companyName": "Spinny"
      }
    }
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `true` (`L463`) | Success flag. |
| `token` | `string` | No | `jwt.sign(..., { expiresIn: '7d' })` (`L438`) | Signed 7-day JWT. |
| `user`, `data` | `object` | No | `employees` + `companyprofiles` lookup (`L447-469`) | User profile & company payload. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `404` | None | `Spinny admin employee not found` | Hardcoded employee record DB mein na mile (`app.ts:431`). |
| `429` | None | `Too many requests, please try again later.` | Prod `apiLimiter` exceeded (`app.ts:168`). |
| `500` | None | `<err.message>` | Unexpected DB or JWT error (`app.ts:472`). |

**9. Complete Flow**
1. Express array router `/api/v1/auth/dev-login` match karke `app.ts:428` handler execute karta hai.
2. `employees` collection se hardcoded admin email lookup hota hai (`L430`).
3. Missing par `404`; milne par `companyprofiles` query karke `companyName` resolve hota hai (`L433-435`).
4. `jwt.sign` (`7d`) token create karke cookies set hoti hain aur `200 JSON` return hota hai (`L437-470`).

```mermaid
sequenceDiagram
    participant C as Client
    participant A as POST /api/v1/auth/dev-login
    participant DB as MongoDB
    C->>A: POST /api/v1/auth/dev-login
    A->>DB: findOne(employees) + findOne(companyprofiles)
    alt Employee missing
        A-->>C: 404 Spinny admin employee not found
    else Found
        A-->>C: 200 JWT + cookies
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `employees` | `findOne` | `{ email: '<HARDCODED_ADMIN_EMAIL>' }` (`L430`) | `NOT VERIFIED` | None |
| 2 | `companyprofiles` | `findOne` | `{ _id: ObjectId(employee.companyId) }` (`L434`) | Primary `_id` | None |

**11. Side Effects & Dependencies**
- Sets `accessToken_hrms` and `accessToken` cookies.

**12. Security and Performance**
- **Critical Vulnerability (`app.ts:428`):** Unauthenticated Admin JWT bypass with zero `NODE_ENV` guard; frontend search (`D:\frontend\src`) mein iska koi caller bhi nahi mila.

**13. cURL Example**
```bash
curl -X POST "https://api.example.com/api/v1/auth/dev-login"
```

**14. Observations**
- **Critical (`src/app.ts:428-474`):** Production par public exposure hai even though name `dev-login` hai.

---

### API-0007: Get Workspace Entitlements (`GET /api/me/workspace`)

**1. Overview**
- **Purpose & Business Use Case:** Current tenant domain/host ki Orinite subscription entitlement, active products, modules aur feature keys return karta hai.
- **Method & Full Endpoint:** `GET /api/me/workspace`
- **Module, Handler & Source:** `Auth & Workspace Entitlements` | Inline handler + `requireEntitlement` | `src/app.ts:477-482` (`entitlements.ts:280-325`)
- **Status & Version:** Active (Canonical for `L477`) | Root `/api/me/...`

**2. Authentication and Authorization**
- **Auth Type:** Tenant Domain Entitlement (`requireEntitlement` — **no user JWT check**; verifies `<company>.<product>.orinite.com` host/subdomain via Orinite SaaS Platform API).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> `requireEntitlement` (`L477`, `entitlements.ts:280-325`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-forwarded-host` | No | `acme.books.orinite.com` | 1st priority host resolution agar 4-part `*.orinite.com` ho (`entitlements.ts:81-87`). |
| `Host` | Yes (HTTP) | `acme.books.orinite.com` | 2nd priority (`*.orinite.com`) ya last fallback (`entitlements.ts:90-96,121`). |
| `Origin` / `Referer` | No | `https://acme.books.orinite.com` | 3rd priority (`entitlements.ts:99-108`). |
| `x-subdomain` | No | `acme` | 4th priority (`<x-subdomain>.<product>.orinite.com`, `entitlements.ts:111-119`). |
| `x-product` / `x-app-target` | No | `books` | Product segment normalization (`accounts/books`, `billing`, `inventory`, `crm/sales`, `hrms`, `entitlements.ts:59-67,112`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:478-481`):** *(Raw JSON; `apiContract` L580 ke pehle hai.)*
```json
{
  "success": true,
  "data": {
    "company": {
      "id": "6aa797278d301b4735f1d322",
      "name": "Acme Corp",
      "subdomain": "acme",
      "status": "Active"
    },
    "subscription": {
      "status": "active",
      "planName": "Enterprise",
      "planType": "All",
      "expiresAt": "2099-01-01",
      "locked": false
    },
    "products": ["accounts", "billing", "inventory"],
    "product": "accounts",
    "entitled": true,
    "modules": ["all"],
    "features": ["all"]
  }
}
```
- **Field Table (`EntitlementData`, `entitlements.ts:4-27`):**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | Hardcoded `true` | Success flag. |
| `data` | `EntitlementData \| null` | Yes | `req.tenant` set by `requireEntitlement` | Workspace entitlement payload (local dev mein synthetic Enterprise tenant inject hota hai, `L285-293`). |
| `data.company` | `object` | No | Orinite API / dev mock | `{ id, name, subdomain, status }`. |
| `data.subscription` | `object` | No | Orinite API / dev mock | `{ status: 'trialing'\|'active'\|'past_due'\|'canceled'\|'none', planName, planType, expiresAt, locked }`. |
| `data.products` | `string[]` | No | Orinite API / dev mock | Tenant ke subscribed products. |
| `data.product` | `string` | No | Orinite API / dev mock | Current resolved product key. |
| `data.entitled` | `boolean` | No | Orinite API / dev mock | Access grant flag (`true` jab 200). |
| `data.modules` | `string[]` | No | Orinite API / dev mock | Enabled module keys. |
| `data.features` | `string[]` | No | Orinite API / dev mock | Enabled feature keys. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `403` | None | `Not available on your plan` (+ `subscription` field) | Orinite API HTTP `403` return kare (`entitlements.ts:311-317`). |
| `404` | None | `Workspace not found` | Orinite API HTTP `404` return kare (`entitlements.ts:307-309`). |
| `429` | None | `Too many requests, please try again later.` | Prod `apiLimiter` exceed hone par (`app.ts:168`). |
| `503` | None | `Service unavailable` | Orinite API unexpected status (`!200, !403, !404` e.g. invalid `ORINITE_PLATFORM_KEY`, `entitlements.ts:319-320`). |
| `503` | None | `Service unavailable, try again shortly` | Orinite API `500`/`429`/timeout (`5000ms`)/network error jab `<15 min` stale cache bhi unavailable ho (`entitlements.ts:191-204,321-324`). |

**9. Complete Flow**
1. `requireEntitlement` (`entitlements.ts:280`) `resolveHost(req)` run karke tenant host resolve karta hai.
2. Agar `isLocalDevHost(host)` aur `NODE_ENV !== 'production'`: synthetic Enterprise `req.tenant` attach karke direct `next()` karta hai (`L284-296`).
3. Warna `getEntitlements(host)` pehle in-memory `cache` (`30s` TTL) check karta hai; miss hone par `https.get` (IPv4 forced, `5000ms` timeout, header `X-Platform-Key`) se `${ORINITE_API_BASE}/platform/entitlements?host=...` fetch karta hai (`L140-218`).
4. Upstream failure par agar `hit.status === 200` aur age `< 15 min` ho to stale cache reuse karta hai (`L198-203`).
5. `status === 200 && data.entitled` par `req.tenant` & `req.entitlements` set karke handler `res.json({ success: true, data: req.tenant })` bhejta hai (`app.ts:478-481`).

```mermaid
sequenceDiagram
    participant C as Client
    participant A as GET /api/me/workspace
    participant M as requireEntitlement + Cache
    participant O as ORINITE_API_BASE
    C->>A: GET /api/me/workspace
    A->>M: resolveHost(req)
    alt LocalDevHost & NODE_ENV != production
        M->>M: Inject synthetic Enterprise tenant
        M-->>A: next()
        A-->>C: 200 synthetic data
    else Live / Prod Host
        M->>M: Check Map cache (TTL 30s)
        opt Cache miss
            M->>O: HTTPS GET /platform/entitlements?host=... (5s timeout)
            O-->>M: 200/403/404/error
        end
        alt 200 & entitled
            M-->>A: next()
            A-->>C: 200 { success: true, data }
        else 403 / 404 / Error (no <15m stale cache)
            M-->>C: 403 / 404 / 503
        end
    end
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
- **Cache Read/Write:** In-memory `Map` (`cache`, key `host`, TTL `30,000 ms`, stale grace `900,000 ms`, invalidation: `None`).
- **Third-Party Call:** `node:https` GET to `${ORINITE_API_BASE}/platform/entitlements` with `X-Platform-Key: process.env.ORINITE_PLATFORM_KEY` (`family: 4`, `timeout: 5000ms`, retry: `None`).

**12. Security and Performance**
- **Unauthenticated Workspace Metadata:** Intentionally public pre-login bootstrap endpoint, par non-prod `isLocalDevHost` check (`L284`) spoofable nahi agar prod mein `NODE_ENV=production` set ho; warna fake `x-subdomain` header kisi bhi tenant ke entitlement status/plan name ko read karne de sakta hai.
- **Performance:** 30s TTL + 15m stale cache prevents Orinite outage cascade.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/me/workspace" \
  -H "x-subdomain: acme" \
  -H "x-product: books"
```

**14. Observations**
- **Medium (`src/core/middlewares/entitlements.ts:37`):** `cache` Map unbounded hai; high-cardinality arbitrary `x-subdomain` headers bhejkar memory growth karaya ja sakta hai (no max-size eviction).

---

### API-0008: Workspace Entitlements v1 (`GET /api/v1/workspace/entitlements`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0007` (`/api/me/workspace`) ka versioned `/api/v1/...` alias endpoint; tenant subscription & enabled feature keys return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/workspace/entitlements`
- **Module, Handler & Source:** `Auth & Workspace Entitlements` | Inline handler + `requireEntitlement` | `src/app.ts:477-482`
- **Status & Version:** Active (Alias of `API-0007`) | v1

**2. Authentication and Authorization**
- **Auth Type:** Tenant Domain Entitlement (`requireEntitlement`, no JWT check).
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> `requireEntitlement` (`L477`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-forwarded-host` | No | `acme.billing.orinite.com` | 1st priority 4-part `*.orinite.com` host (`entitlements.ts:81`). |
| `Host` | Yes | `acme.billing.orinite.com` | 2nd priority / default fallback host (`entitlements.ts:90,121`). |
| `Origin` / `Referer` | No | `https://acme.billing.orinite.com` | 3rd priority (`entitlements.ts:99`). |
| `x-subdomain` | No | `acme` | 4th priority (`entitlements.ts:111`). |
| `x-product` / `x-app-target` | No | `billing` | Product segment normalization (`entitlements.ts:112`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:478-481`):**
```json
{
  "success": true,
  "data": {
    "company": { "id": "6aa797278d301b4735f1d322", "name": "Acme Corp", "subdomain": "acme", "status": "Active" },
    "subscription": { "status": "active", "planName": "Enterprise", "planType": "All", "expiresAt": "2099-01-01", "locked": false },
    "products": ["accounts", "billing"],
    "product": "billing",
    "entitled": true,
    "modules": ["all"],
    "features": ["all"]
  }
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `true` | Success flag. |
| `data` | `EntitlementData \| null` | Yes | `req.tenant` | Same `EntitlementData` object (`company`, `subscription`, `products`, `product`, `entitled`, `modules`, `features`). |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `403` | None | `Not available on your plan` (+ `subscription`) | Orinite `403` (`entitlements.ts:311`). |
| `404` | None | `Workspace not found` | Orinite `404` (`entitlements.ts:307`). |
| `429` | None | `Too many requests, please try again later.` | Prod rate limit exceeded (`app.ts:168`). |
| `503` | None | `Service unavailable` / `Service unavailable, try again shortly` | Orinite API unreachable/timeout/auth failure (`entitlements.ts:320,323`). |

**9. Complete Flow**
1. Array mount `L477` par request aati hai, `requireEntitlement` host resolve karta hai.
2. Non-prod localhost bypass ya `cache` / Orinite HTTPS fetch (`5000ms` timeout) execute hota hai.
3. Entitled response par `req.tenant` JSON body mein return hota hai.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as GET /api/v1/workspace/entitlements
    participant M as requireEntitlement
    participant O as ORINITE_API_BASE
    C->>A: GET /api/v1/workspace/entitlements
    A->>M: resolveHost & check entitlement
    M->>O: GET /platform/entitlements (if cache miss & non-local)
    O-->>M: EntitlementData
    M-->>A: attach req.tenant
    A-->>C: 200 { success: true, data }
```

**10. Database Operations**
`None`

**11. Side Effects & Dependencies**
- **Cache:** In-memory `Map` (`30s` TTL / `15m` stale fallback).
- **Third-Party Call:** `ORINITE_API_BASE/platform/entitlements` via `node:https`.

**12. Security and Performance**
- Identical to `API-0007`: relies on `NODE_ENV=production` for host bypass disablement; unbounded cache key growth on arbitrary headers.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/workspace/entitlements" \
  -H "x-subdomain: acme" \
  -H "x-app-target: billing"
```

**14. Observations**
- **Medium (`src/core/middlewares/entitlements.ts:37`):** Cache eviction missing.

---

### API-0009: Books Current Workspace Plan & Merged Entitlements (`GET /api/v1/books/me`)

**1. Overview**
- **Purpose & Business Use Case:** Organization ke local `companyprofiles`, `subscriptions`, `plans` aur live Orinite multi-product Finance (`accounts`, `billing`, `inventory`) entitlements ko merge karke UI permission matrix aur feature gating ke liye return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/me`
- **Module, Handler & Source:** `Auth & Workspace Entitlements` | Inline async handler (array path #1) | `src/app.ts:484-576`
- **Status & Version:** Active (Canonical for `L484`) | v1

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected (`None` JWT Check)** — Yeh route `app.ts:655` (`verifyCapyngenToken`) se pehle mounted hai; handler sirf `req.org?._id || req.headers['x-org-id'] || req.headers['x-company-id']` check karta hai (`app.ts:486-489`). Because no auth middleware runs prior to `L484`, `req.org` aur `req.user` undefined rehte hain aur koi bhi unauthenticated client sirf `x-org-id` header bhejkar data padh sakta hai!
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` if prod (`L171`) -> handler (`L484`). *(Bypasses `requestContextMiddleware`, `apiContract`, `verifyCapyngenToken`, `requireEntitlement`, `requireBooksSubscription`.)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-org-id` | Conditional (ya `x-company-id`) | `6aa797278d301b4735f1d322` | Organization ID lookup ke liye (`app.ts:486`). |
| `x-company-id` | Conditional (ya `x-org-id`) | `6aa797278d301b4735f1d322` | Alternate org ID header (`app.ts:486`). |
| `x-subdomain` | No | `acme` | Orinite live entitlements fetch karne ke liye explicit subdomain fallback (`app.ts:518-522`). |
| `x-app-target` / `x-product` | No | `accounts` | Current active product key (`normalizeEntitlementProduct`, `L523-524`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:568-572`):** *(Unwrapped raw JSON — includes BOTH nested `data` AND top-level spread `...dataObj`.)*
```json
{
  "success": true,
  "data": {
    "subscription": {
      "_id": "66f1b1...",
      "companyId": "6aa797278d301b4735f1d322",
      "status": "active",
      "accessLocked": false,
      "activeProducts": ["accounts", "billing", "inventory"]
    },
    "plan": {
      "name": "Enterprise",
      "modules": ["books-sales", "books-purchases", "billing-subscriptions"],
      "featureKeys": ["accounts-sales-invoices", "billing-sales-customers"]
    },
    "role": "Admin",
    "entitlements": {
      "company": { "id": "6aa797278d301b4735f1d322", "name": "Acme Corp", "subdomain": "acme", "status": "Active" },
      "subscription": { "status": "active", "planName": "Enterprise", "planType": "All", "expiresAt": "2099-01-01", "locked": false },
      "products": ["accounts", "billing", "inventory"],
      "product": "accounts",
      "entitled": true,
      "modules": ["books-sales"],
      "features": ["accounts-sales-invoices"]
    }
  },
  "subscription": { "status": "active", "accessLocked": false, "activeProducts": ["accounts", "billing", "inventory"] },
  "plan": { "name": "Enterprise", "modules": ["books-sales", "books-purchases", "billing-subscriptions"], "featureKeys": ["accounts-sales-invoices", "billing-sales-customers"] },
  "role": "Admin",
  "entitlements": { "entitled": true }
}
```
- **Orinite `403` Locked Variant (`app.ts:542-554`):** Sets `subscription.accessLocked: true`, `plan.modules: []`, `plan.featureKeys: []`, `entitlements: merged.current`, still returns HTTP `200 OK`.
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `true` (`L569`) | Response status flag. |
| `subscription` / `data.subscription` | `object \| null` | Yes | MongoDB `subscriptions` merged with Orinite `merged.current.subscription` | Subscription record with `accessLocked` & `activeProducts`. |
| `plan` / `data.plan` | `object \| null` | Yes | MongoDB `plans` merged with Orinite `merged.modules` & `merged.features` | Plan object (`modules`, `featureKeys`). |
| `role` / `data.role` | `string` | No | `req.user?.role \|\| 'Admin'` (`L564`) | Kyunki auth middleware nahi chalta, hardcoded fallback `'Admin'` hi return hota hai! |
| `entitlements` / `data.entitlements` | `object \| null` | Yes | `req.tenant \|\| merged.current \|\| null` (`L514,529`) | Live Orinite current-product `EntitlementData`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` | None | `Unauthorized: Company context missing` | `req.org?._id`, `x-org-id`, aur `x-company-id` sab missing/empty hon (`app.ts:487-489`). |
| `429` | None | `Too many requests, please try again later.` | Prod `apiLimiter` exceed hone par (`app.ts:168`). |
| `500` | None | `<err.message>` | Unexpected DB error (`app.ts:574`). |

*(Note: Orinite entitlements fetch failure par error swallow karke warning log karta hai aur local DB `plan`/`subscription` par fallback karta hai, `L557-559`.)*

**9. Complete Flow**
1. Extract `orgId` from headers (`L486`). Missing par `401` (`L488`).
2. `companyprofiles` (`_id` ObjectId OR string) query karta hai (`L493-498`).
3. `subscriptions` (`companyId` or `orgId` in ObjectId/string) query karta hai, phir `subscription.planId` hone par `plans` document fetch karta hai (`L500-511`).
4. `resolveHost` + `extractSubdomainFromHost` + `x-subdomain` + `company.subdomain` se tenant subdomain resolve karta hai (`L516-525`).
5. Agar valid subdomain (`!== 'dev' && !== 'localhost'`) mile: `getMergedFinanceEntitlements(subdomain, currentProduct)` call karke Orinite se `primary` + baaki `['accounts', 'billing', 'inventory']` products parallel `Promise.allSettled` mein fetch aur merge karta hai (`entitlements.ts:233-274`).
6. Merged modules/features ya lock state ko `plan`/`subscription` par apply karke top-level + `data` envelope mein `200` return karta hai (`L528-572`).

```mermaid
sequenceDiagram
    participant C as Client
    participant A as GET /api/v1/books/me
    participant DB as MongoDB
    participant O as Orinite (getMergedFinanceEntitlements)
    C->>A: GET /api/v1/books/me + x-org-id
    alt Missing orgId header
        A-->>C: 401 Unauthorized: Company context missing
    else orgId present
        A->>DB: findOne(companyprofiles), findOne(subscriptions), findOne(plans)
        opt Valid non-dev subdomain
            A->>O: Fetch primary + parallel accounts/billing/inventory entitlements
            alt Orinite 200
                O-->>A: Merged modules & features
            else Orinite 403
                O-->>A: accessLocked:true, empty modules/features
            else Orinite Error
                O-->>A: Catch & fallback to DB plan
            end
        end
        A-->>C: 200 { success, data, subscription, plan, role:'Admin', entitlements }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `companyprofiles` | `findOne` | `{ $or: [{ _id: orgIdObj }, { _id: orgId }] }` (`L493`) | Primary `_id` | None |
| 2 | `subscriptions` | `findOne` (up to 4 sequential queries!) | `companyId` / `orgId` (`ObjectId` then `string`, `L500-503`) | `NOT VERIFIED` | None |
| 3 | `plans` | `findOne` (up to 2 queries) | `{ _id: planIdObj }` then `{ _id: planIdStr }` (`L509-510`) | Primary `_id` | None |

**11. Side Effects & Dependencies**
- **Cache:** Reads/writes `entitlements.ts` `cache` via `getEntitlementsByProduct` (`30s` TTL, key `<sub::prod>`).
- **Third-Party Calls:** Up to 3 parallel `https.get` requests to `${ORINITE_API_BASE}/platform/entitlements?subdomain=...&product=...` (`5000ms` timeout each).

**12. Security and Performance**
- **High Security Risk (`app.ts:484`):** No `verifyCapyngenToken`! Unauthenticated user koi bhi valid `x-org-id` bhejkar tenant ka plan, subscription status, active products, modules aur hardcoded `'Admin'` role receive kar sakta hai.
- **Performance:** Line `500-503` par `$or` ki jagah 4 sequential `await findOne` queries chalayi gayi hain (if missing, 4 DB roundtrips).

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/me" \
  -H "x-org-id: <ORG_ID>" \
  -H "x-subdomain: acme" \
  -H "x-product: accounts"
```

**14. Observations**
- **High (`src/app.ts:484-489, 564`):** `verifyCapyngenToken` aur `requireEntitlement` dono missing hain; response `role` hamesha `'Admin'` fallback karta hai kyunki `req.user` kabhi populate hi nahi hota.
- **Medium (`src/app.ts:500-503`):** 4 sequential fallback queries ek single `$or` query se replace ki ja sakti hain.

---

### API-0010: Books Legacy Path Session & Entitlements (`GET /v1/books/me`)

**1. Overview**
- **Purpose & Business Use Case:** `API-0009` (`/api/v1/books/me`) ka `/v1/` prefix alias (legacy/short path support ke liye).
- **Method & Full Endpoint:** `GET /v1/books/me`
- **Module, Handler & Source:** `Auth & Workspace Entitlements` | Inline async handler (array path #2) | `src/app.ts:484-576`
- **Status & Version:** Active (Alias of `API-0009`) | v1 (Non-`/api` prefix)

**2. Authentication and Authorization**
- **Auth Type:** **Confirmed Unprotected (`None` JWT Check)** — `x-org-id`/`x-company-id` headers par rely karta hai (`app.ts:486`).
- **Middleware Chain:** `cors` (`L119`) -> Handler (`L484`).
  *(CRITICAL DIFFERENCE vs `API-0009`: Path `/v1/books/me` `/api` se start nahi hota, isliye yeh `app.ts:153` `/api` anti-cache middleware AUR `app.ts:171` production `apiLimiter` rate-limiter dono ko bhi bypass karta hai!)*

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `x-org-id` | Conditional (ya `x-company-id`) | `6aa797278d301b4735f1d322` | Organization lookup ID (`app.ts:486`). |
| `x-company-id` | Conditional (ya `x-org-id`) | `6aa797278d301b4735f1d322` | Alternate org ID header (`app.ts:486`). |
| `x-subdomain` | No | `acme` | Subdomain override (`app.ts:518`). |
| `x-app-target` / `x-product` | No | `accounts` | Product override (`app.ts:523`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:568-572`):** No anti-cache `Cache-Control` headers (since `/api` middleware skipped; `etag` is still `false` globally at `L114`). Payload structure identical to `API-0009` (`{ success, data: { subscription, plan, role, entitlements }, subscription, plan, role, entitlements }`).
```json
{
  "success": true,
  "data": { "subscription": null, "plan": null, "role": "Admin", "entitlements": null },
  "subscription": null,
  "plan": null,
  "role": "Admin",
  "entitlements": null
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `true` | Status flag. |
| `subscription` / `data.subscription` | `object \| null` | Yes | MongoDB + Orinite merge | Subscription summary & lock flag. |
| `plan` / `data.plan` | `object \| null` | Yes | MongoDB + Orinite merge | Plan `modules` and `featureKeys`. |
| `role` / `data.role` | `string` | No | `'Admin'` fallback (`L564`) | Always `'Admin'` because no token middleware precedes `L484`. |
| `entitlements` / `data.entitlements` | `object \| null` | Yes | `merged.current` | Orinite `EntitlementData` or `null`. |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` | None | `Unauthorized: Company context missing` | No `x-org-id`/`x-company-id` (`app.ts:487`). |
| `500` | None | `<err.message>` | DB exception (`app.ts:574`). *(Note: No `429` here because `/api/` rate-limiter skipped!)* |

**9. Complete Flow**
1. Request `/v1/books/me` sirf global `cors()` se guzarkar `app.ts:484` par aati hai (anti-cache & `apiLimiter` bypass).
2. `x-org-id`/`x-company-id` na milne par `401`.
3. `companyprofiles`, `subscriptions`, `plans` query + optional `getMergedFinanceEntitlements` call -> `200` unwrapped JSON response.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as GET /v1/books/me (no /api middlewares)
    participant DB as MongoDB
    participant O as Orinite API
    C->>A: GET /v1/books/me + x-org-id
    A->>DB: companyprofiles / subscriptions / plans
    opt Subdomain resolved
        A->>O: getMergedFinanceEntitlements
    end
    A-->>C: 200 raw JSON (not rate-limited)
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 | `companyprofiles` | `findOne` | `{ $or: [{ _id: orgIdObj }, { _id: orgId }] }` | `_id` | None |
| 2 | `subscriptions` | `findOne` (up to 4) | `companyId` / `orgId` (`ObjectId` / `string`) | `NOT VERIFIED` | None |
| 3 | `plans` | `findOne` (up to 2) | `_id` (`ObjectId` / `string`) | `_id` | None |

**11. Side Effects & Dependencies**
- Same as `API-0009`: Orinite entitlement cache read/write + up to 3 parallel HTTPS requests.

**12. Security and Performance**
- **High Security Risk (`app.ts:484` + `L153,171`):** Unauthenticated + **rate-limiter aur anti-cache dono se bahar** (kyunki path `/api` se start nahi hota!). Unlimited unauthenticated probing aur external Orinite fan-out amplification possible hai.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/v1/books/me" \
  -H "x-org-id: <ORG_ID>"
```

**14. Observations**
- **High (`src/app.ts:484`):** Same auth gap as `API-0009` + skips `/api` rate limiter & anti-cache headers.

---

### API-0015: Debug Token & Subscription Mapping (`GET /api/v1/books/debug-me`)

**1. Overview**
- **Purpose & Business Use Case:** Authenticated user ki resolved `orgId` ke against `companyprofiles` aur `subscriptions` collection (ObjectId vs string matching diagnostics + ek sample subscription document) return karta hai.
- **Method & Full Endpoint:** `GET /api/v1/books/debug-me`
- **Module, Handler & Source:** `Auth & Workspace Entitlements` | Inline async handler + `verifyCapyngenToken` | `src/app.ts:629-653`
- **Status & Version:** Active | v1

**2. Authentication and Authorization**
- **Auth Type:** Protected via `verifyCapyngenToken` (`hrmsAuth.ts:6-112`) — valid JWT + `employees` match + subdomain isolation required. (Mounted **before** `L655` `requireBooksSubscription`, taaki missing company/subscription profile wale orgs bhi debug kar sakein.)
- **Middleware Chain:** `cors` (`L119`) -> `/api` anti-cache (`L153`) -> `apiLimiter` prod (`L171`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `source='books'` injector (`L584`) -> `verifyCapyngenToken` (`L629`) -> handler.

**3. Request Headers**

| Header | Required | Example | Description |
|---|---|---|---|
| `Authorization` | Conditional (ya cookie `accessToken_hrms` / `accessToken`) | `Bearer <JWT_TOKEN>` | JWT token verified by `verifyCapyngenToken` (`hrmsAuth.ts:9-17`). |
| `x-subdomain` | No | `acme` | Tenant isolation check against JWT org (`hrmsAuth.ts:74-105`). |

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:641-649`, wrapped by `apiContract` `app.ts:580`!):**
  Because handler calls `res.json({ orgIdFromToken, ... })` without top-level `success` or `data` keys, `apiContract.ts:16-18,29-34` moves all keys into `data` and wraps with `success: true, message: 'Request successful'`:
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "orgIdFromToken": "6aa797278d301b4735f1d322",
    "companyProfileFound": true,
    "companySubscriptionId": "66f1b1...",
    "subsFoundByCompanyIdObj": 1,
    "subsFoundByOrgIdObj": 0,
    "subsFoundByCompanyIdStr": 0,
    "sampleSubStructure": {
      "_id": "66f1b1...",
      "companyId": "6aa797278d301b4735f1d322",
      "planId": "66f1c2..."
    }
  }
}
```
- *(Note: Agar `catch` block hit ho to handler `res.json({ error: err.message })` bhejta hai — aur `apiContract` usse bhi HTTP `200` with `success: true, data: { error }` mein wrap kar dega!)*
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `apiContract.ts:9,30` | Always `true` unless `body.success === false`. |
| `message` | `string` | No | `apiContract.ts:10,31` | `'Request successful'`. |
| `data.orgIdFromToken` | `string` | No | `req.org._id` set by `verifyCapyngenToken` | Resolved company/org ID. |
| `data.companyProfileFound` | `boolean` | No | `!!company` (`L643`) | Whether `companyprofiles` exists. |
| `data.companySubscriptionId` | `any` | Yes | `company?.subscriptionId` (`L644`) | Reference ID stored on company profile. |
| `data.subsFoundByCompanyIdObj` | `number` | No | Count by `companyId: ObjectId(orgId)` | Matching subscription docs count. |
| `data.subsFoundByOrgIdObj` | `number` | No | Count by `orgId: ObjectId(orgId)` | Matching subscription docs count. |
| `data.subsFoundByCompanyIdStr` | `number` | No | Count by `companyId: String(orgId)` | Matching subscription docs count. |
| `data.sampleSubStructure` | `object \| null` | Yes | `subscriptions.findOne({})` (**UNFILTERED BY TENANT!**) | First arbitrary document in `subscriptions` collection across entire DB! |

**8. Error Responses**

| HTTP Status | Error Code | Exact Message | Trigger Condition |
|---|---|---|---|
| `401` | None | `Access Denied: Missing Capyngen Token` | Missing Bearer token & cookies (`hrmsAuth.ts:20`). |
| `401` | None | `User not found in Capyngen Ecosystem` | 3-tier `employees` lookup fails (`hrmsAuth.ts:54`). |
| `401` | None | `Invalid or Expired Capyngen Session` | Invalid/expired JWT (`hrmsAuth.ts:110`). |
| `403` | None | `Tenant Isolation Violation: Active session belongs to a different workspace...` | Request subdomain belongs to a different tenant (`hrmsAuth.ts:100-103`). |
| `429` | None | `Too many requests, please try again later.` | Prod rate limit exceeded (`app.ts:168`). |

**9. Complete Flow**
1. Request `requestContextMiddleware`, `express.json()`, `apiContract`, aur `source='books'` injector se pass hoti hai.
2. `verifyCapyngenToken` JWT verify karke `employees` aur subdomain isolation check karta hai, aur `req.user` & `req.org` attach karta hai.
3. Handler `orgId` (`req.org._id`) ko `new mongoose.Types.ObjectId(orgId)` mein convert karta hai (invalid ObjectId par catch block HTTP 200 `{ data: { error } }` bhejta hai).
4. `companyprofiles.findOne` aur 3 `subscriptions.find(...).toArray()` + 1 unfiltered `subscriptions.findOne({})` execute hote hain (`L632-639`).
5. Response `apiContract` se wrap hokar `200 OK` return hota hai.

```mermaid
sequenceDiagram
    participant C as Client
    participant V as verifyCapyngenToken
    participant A as debug-me Handler + apiContract
    participant DB as MongoDB
    C->>V: GET /api/v1/books/debug-me + JWT
    alt Token invalid or tenant mismatch
        V-->>C: 401 / 403
    else Valid Token
        V-->>A: req.org._id set
        A->>DB: companyprofiles.findOne + 3x subscriptions.find + 1x subscriptions.findOne({})
        A-->>C: 200 wrapped { success:true, data:{ ... } }
    end
```

**10. Database Operations**

| Step | Collection | Operation | Filters / Fields | Index Used | Transaction |
|---|---|---|---|---|---|
| 1 (`verifyCapyngenToken`) | `employees` | `findOne` | `_id` -> `email` -> `companyId` (`hrmsAuth.ts:31-49`) | `NOT VERIFIED` | None |
| 2 (`verifyCapyngenToken`) | `companyprofiles` | `findOne` | `{ subdomain: RegExp }` if subdomain present (`hrmsAuth.ts:96`) | `NOT VERIFIED` | None |
| 3 | `companyprofiles` | `findOne` | `{ _id: ObjectId(orgId) }` (`L632`) | Primary `_id` | None |
| 4 | `subscriptions` | `find().toArray()` (x3) | `{ companyId: ObjectId }`, `{ orgId: ObjectId }`, `{ companyId: string }` (`L634-636`) | `NOT VERIFIED` | None |
| 5 | `subscriptions` | `findOne({})` | **Empty `{}` filter** (`L639`) | Collection scan | None |

**11. Side Effects & Dependencies**
- **Middlewares:** `verifyCapyngenToken`, `apiContract`.

**12. Security and Performance**
- **Medium Cross-Tenant Leak (`app.ts:639,648`):** `const anySub = await mongoose.connection.collection('subscriptions').findOne({});` kisi bhi tenant ka raw subscription document (`sampleSubStructure`) dump kar deta hai authenticated user ko!
- **Low Bug (`app.ts:632,651`):** Invalid ObjectId ya DB error par catch block `res.json({ error: err.message })` bhejta hai jo `200 OK` with `success: true` return karta hai.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/api/v1/books/debug-me" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**14. Observations**
- **Medium (`src/app.ts:639,648`):** Cross-tenant `sampleSubStructure` exposure in production debug endpoint.
- **Low (`src/app.ts:651`):** Error catch returns HTTP `200` (`success: true`) because `{ success: false }` is omitted before `apiContract`.

---

### API-0026: System Health Probe (`GET /health`)

**1. Overview**
- **Purpose & Business Use Case:** Container/load-balancer readiness & liveness health check endpoint.
- **Method & Full Endpoint:** `GET /health`
- **Module, Handler & Source:** `System / Health` | Inline sync handler | `src/app.ts:782-784`
- **Status & Version:** Active | Unversioned root route

**2. Authentication and Authorization**
- **Auth Type:** Public (`None`)
- **Middleware Chain:** `cors` (`L119`) -> `requestContextMiddleware` (`L578`) -> `express.json()` (`L579`) -> `apiContract` (`L580`) -> `req.body.source` injector (`L584`) -> handler (`L782`).
  *(Note: Path `/health` hai, `/api` nahi, isliye `/api` anti-cache `L153` aur prod `apiLimiter` `L171` skip hote hain; lekin `apiContract` `L580` **chalta hai**!)*

**3. Request Headers**
`None`

**4. Path Params**
`None`

**5. Query Params**
`None`

**6. Request Payload**
`None`

**7. Success Response**
- **Status `200 OK` (`app.ts:783` transformed by `apiContract.ts:16-34`):**
  Handler calls `res.status(200).json({ success: true, message: 'Backend is healthy' })`; `apiContract` extracts `data` from remaining keys (`{}`) and emits:
```json
{
  "success": true,
  "message": "Backend is healthy",
  "data": {}
}
```
- **Field Table:**

| Field | Type | Nullable | Source | Description |
|---|---|---|---|---|
| `success` | `boolean` | No | `app.ts:783` + `apiContract.ts:9` | Always `true`. |
| `message` | `string` | No | `app.ts:783` | `'Backend is healthy'`. |
| `data` | `object` | No | `apiContract.ts:18` | Empty `{}` added by `apiContract`. |

**8. Error Responses**
`None` (Handler synchronous static JSON return karta hai; MongoDB ping check nahi karta.)

**9. Complete Flow**
1. Request `GET /health` `cors`, `requestContextMiddleware`, `express.json()`, `apiContract`, aur `source` injector se guzarti hai.
2. Handler `res.status(200).json({ success: true, message: 'Backend is healthy' })` call karta hai.
3. `apiContract` override `data: {}` add karke final JSON send karta hai.

```mermaid
sequenceDiagram
    participant C as Load Balancer / Client
    participant A as GET /health (app.ts:782)
    participant W as apiContract (app.ts:580)
    C->>A: GET /health
    A->>W: res.json({ success:true, message:'Backend is healthy' })
    W-->>C: 200 { success:true, message:'Backend is healthy', data:{} }
```

**10. Database Operations**
`None` (Does NOT ping MongoDB!)

**11. Side Effects & Dependencies**
`None`

**12. Security and Performance**
- Rate-limiter exempt (not under `/api/`), $O(1)$ instant response, no sensitive data leaked.
- Note: DB disconnect hone par bhi `/health` `200 OK` return karega kyunki `mongoose.connection.readyState` check nahi hota.

**13. cURL Example**
```bash
curl -X GET "https://api.example.com/health"
```

**14. Observations**
- **Medium (`src/app.ts:782-784`):** Shallow liveness check only — MongoDB connectivity (`mongoose.connection.readyState`) verify nahi karta.
