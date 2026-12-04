# ERP Backend API & Architecture Documentation Index

> **Scope:** Books, Billing, Inventory, Core RBAC/Org/Approvals, Integrations, Customer Portal & ERP v3 Unified Operations (`D:\backend`)
> **Language:** Explanations in simple Hinglish; technical terms, paths, field names, symbols & errors exact code ke mutabik English mein.
> **Completion Status:** **100% Completed** — All Phases 1–6 done! Independent static AST verification (`esbuild` + `acorn`) confirmed **1,143** routes = **1,143** inventoried entries = **1,143** 14-section documented APIs (`0` missing, `0` duplicates, `0` forbidden shorthand hits, `0` source files modified).

---

## Core & Architecture Documentation Files

| Document | Phase | Status | Description |
|---|---|---|---|
| [00-index.md](file:///D:/backend/docs/00-index.md) | Index | **Completed** | Master navigation index for all backend documentation files |
| [01-architecture.md](file:///D:/backend/docs/01-architecture.md) | Phase 3 | **Completed** | Tech stack, system architecture, request lifecycle, RBAC/Auth/Entitlements, 82 Mongoose models + ER diagram, EventBus, integrations, common standards & 19 env vars |
| [02-api-inventory.md](file:///D:/backend/docs/02-api-inventory.md) | Phase 1–2 | **Completed** | Complete **1143** APIs inventory (1125 Active, 16 Shadowed, 2 Unmounted), module/method counts, scanned files & legacy docs cross-check |
| [02a-inventory-verification.md](file:///D:/backend/docs/02a-inventory-verification.md) | Verification | **Completed** | Deleted docs recovery proof, independent `esbuild`+`acorn` AST count diff, 503 alias->canonical mappings, `next()` shadowing proof, security chain audit, EventBus trace & pilot plan |
| [03-business-flows.md](file:///D:/backend/docs/03-business-flows.md) | Phase 5 | **Completed** | End-to-end cross-API business flows (Auth/Provisioning, O2C, P2P, WMS Fulfillment, Manufacturing, Payroll, SaaS Subscriptions) with Mermaid diagrams |
| [04-coverage-report.md](file:///D:/backend/docs/04-coverage-report.md) | Phase 6 | **Completed** | Independent count check (`1143 == 1143 == 1143`), legacy spec reconciliation, 21 `NOT VERIFIED` external upstream items, Critical/High security findings & 1,143-API Coverage Matrix |

## Per-API Detailed Module Documentation (`docs/apis/`) — Phase 4 (1,143 APIs Total)

| Module File | Count | Scope Covered | Status |
|---|---:|---|---|
| [apis/pilot-auth-workspace-health.md](file:///D:/backend/docs/apis/pilot-auth-workspace-health.md) | 12 | `API-0001`–`0010`, `0015`, `0026` — Login, HRMS Proxies, Spinny/Dev Login, Workspace Entitlements, Books Session Introspection, Debug Me, Health | **Completed** |
| [apis/auth-core-system.md](file:///D:/backend/docs/apis/auth-core-system.md) | 46 | `API-0011`–`0014`, `0016`–`0025`, `0027`–`0058` — Org Setup/Purge, RBAC Roles & Users, Approvals (`/approvals` + `/books/approvals`), Settings Compat, Inline Banking/Guide Stubs | **Completed** |
| [apis/shared-erp-portal.md](file:///D:/backend/docs/apis/shared-erp-portal.md) | 22 | `API-0059`–`0080` — AWS S3 File Upload, HRMS/CRM Integrations, Customer Portal, ERP v3 Unified Operations | **Completed** |
| [apis/books-items-sales.md](file:///D:/backend/docs/apis/books-items-sales.md) | 103 | Books Items, Adjustments, Customers, Quotes, Sales Orders, Invoices, Recurring Invoices, Delivery Challans, Payments Received, Credit Notes | **Completed** |
| [apis/books-purchases.md](file:///D:/backend/docs/apis/books-purchases.md) | 84 | Books Vendors, Expenses, Recurring Expenses, Mileage, Purchase Orders, Bills, Recurring Bills, Payments Made, Vendor Credits | **Completed** |
| [apis/books-accountant-banking.md](file:///D:/backend/docs/apis/books-accountant-banking.md) | 130 | COA, Dimensions, Branches, Fiscal Calendars, Inter-Company, Books AI, Journals, Recurring Journals, Banking, Reconciliation, Treasury, Taxes, GST Compliance, Fixed Assets, Budgets, Currency Adj, Year-End Closing, Locks, Audit Logs | **Completed** |
| [apis/books-time-reports-hrms-docs.md](file:///D:/backend/docs/apis/books-time-reports-hrms-docs.md) | 145 | Books Public-Test Routes, Dashboard, Projects, Time Entries, Books Reports, Documents, Payroll, HRMS Employees/Leaves/Attendance/Claims | **Completed** |
| [apis/books-inventory-aliases.md](file:///D:/backend/docs/apis/books-inventory-aliases.md) | 73 | Books `/api/v1/books/inventory/*` & `/api/v1/books/sales/returns` mounts | **Completed** |
| [apis/billing.md](file:///D:/backend/docs/apis/billing.md) | 246 | Billing Dashboard, Customers, Items, Plans, Addons, Coupons, Pricing Widgets, Subscriptions, Invoices, Recurring Invoices, Credit Notes, Quotes, Sales Orders, Payments, Expenses, Reports, Webhooks & Lifecycle Events | **Completed** |
| [apis/inventory.md](file:///D:/backend/docs/apis/inventory.md) | 264 | Inventory Items, Warehouses, Transfer Orders, Adjustments, Move Orders, Putaways, Fulfillment Orders, Packages, Shipments, Challans, Sales Returns, Vendors, Purchase Orders, Purchase Receives, Bills, Vendor Credits, Landed Costs, Cycle Counts, MRP, BOM, Work Orders, Routings, Machines, AI, Reports, Documents | **Completed** |
| [apis/unmounted-and-shadowed.md](file:///D:/backend/docs/apis/unmounted-and-shadowed.md) | 18 | Unmounted routers (`debugRoutes.ts`, `whoami.ts`) & shadowed route/mount overrides | **Completed** |
| **Total Verified APIs** | **1143** | **100% Code-to-Doc Parity (`14/14` sections per API)** | **Completed** |
