import type { EntitlementData } from '../middlewares/entitlements';
import { getActiveWorkspaceProducts } from '../middlewares/entitlements';

// Product responsibility is application policy. Purchased products always come
// from the platform; this registry never grants a subscription or role.
export const ERP_PRODUCTS = ['accounts', 'billing', 'inventory'] as const;
type Product = typeof ERP_PRODUCTS[number];
export const PRODUCT_OWNERSHIP = [
  { product: 'accounts', name: 'Books', modules: ['Chart of accounts', 'Journals and periods', 'Vendor bills and financial credits', 'Bank reconciliation', 'Financial and tax reporting', 'Standalone invoices and manual receipts'] },
  { product: 'billing', name: 'Billing', modules: ['Pricing and customer plans', 'Subscriptions and usage', 'Customer invoices and credits', 'Manual collections and refunds'] },
  { product: 'inventory', name: 'Inventory', modules: ['Warehouses and bins', 'Stocked sales and purchase orders', 'GRN and quality checks', 'Putaway and picking', 'Packages and shipments', 'Transfers and physical returns', 'Batches, serials and stock costing'] },
] as const;

export const SHARED_MASTER_OWNERSHIP = [
  { master: 'Customer', identity: 'Shared workspace customer ID', fields: { accounts: ['Receivable accounting'], billing: ['Billing terms and pricing'], inventory: ['Fulfillment references'] } },
  { master: 'Supplier', identity: 'Shared workspace vendor ID', fields: { accounts: ['Payable accounting and settlement'], billing: [], inventory: ['Procurement and receiving'] } },
  { master: 'Item', identity: 'Shared workspace item ID', fields: { accounts: ['Account mappings and tax treatment'], billing: ['Sale pricing'], inventory: ['Stock, tracking and valuation'] } },
  { master: 'Organization and branch', identity: 'Existing workspace and branch IDs', fields: { accounts: ['Accounting configuration'], billing: ['Billing configuration'], inventory: ['Warehouse configuration'] } },
] as const;

const WORKFLOWS: { id: string; name: string; requires: Product[]; nextPhase?: number }[] = [
  { id: 'books-standalone', name: 'Standalone accounting and manual settlement', requires: ['accounts'] },
  { id: 'billing-standalone', name: 'Standalone customer billing and manual collection', requires: ['billing'] },
  { id: 'inventory-standalone', name: 'Standalone receiving and fulfillment', requires: ['inventory'] },
  { id: 'shipment-invoice', name: 'Invoice Inventory shipments through Billing', requires: ['inventory', 'billing'] },
  { id: 'purchase-accounting', name: 'Match Inventory purchases and returns to Books', requires: ['inventory', 'accounts'] },
  { id: 'billing-accounting', name: 'Reconcile Billing documents in Books', requires: ['billing', 'accounts'] },
  { id: 'landed-source-bill', name: 'Allocate posted supplier charges to stock', requires: ['inventory', 'accounts'] },
  { id: 'inventory-independent-landed-cost', name: 'Record operational landed charges without Books', requires: ['inventory'], nextPhase: 2 },
];

export function workspaceProductContract(tenant: EntitlementData) {
  const active = tenant.entitled === true && !tenant.subscription?.locked
    ? getActiveWorkspaceProducts(tenant.products).filter((product): product is Product => ERP_PRODUCTS.includes(product as Product)) : [];
  return {
    version: 1,
    workspaceId: String(tenant.company.id),
    activeProducts: active,
    ownership: PRODUCT_OWNERSHIP.map(product => ({ ...product, active: active.includes(product.product) })),
    sharedMasters: SHARED_MASTER_OWNERSHIP,
    workflows: WORKFLOWS.map(workflow => ({ ...workflow,
      missingProducts: workflow.requires.filter(product => !active.includes(product)),
      entitlementAvailable: workflow.requires.every(product => active.includes(product)),
      implementation: workflow.nextPhase ? 'scheduled' : 'existing-workflow',
    })),
    lifecycle: {
      identity: 'Preserve workspace, master and source document IDs across subscription changes.',
      removal: 'Deny removed-product actions; preserve history and role assignments. Other active products retain their independent actions.',
      reactivation: 'Resume existing records. Reuse source references and idempotency keys; never clone history.',
      accountingActivation: 'Review historical opening positions and unposted sources before posting. Closed periods and already booked balances must not be posted again.',
      synchronization: 'Shared records are visible under the same IDs. Historical accounting adoption requires reconciliation; this response does not post or replay events.',
      authorization: 'Active product, plan feature, workspace role and document state must all allow an action. Subscription availability alone grants no action permission.',
    },
    standaloneLandedCostDesign: {
      owner: 'inventory', phase: 2,
      source: 'A durable operational charge record with supplier/reference, currency, date and supporting evidence; never a fabricated Books bill.',
      costing: 'Allocate charges to actual receipt cost layers without changing stock quantity; retain source IDs, allocations and reversals.',
      booksActivation: 'Reconcile each operational charge to an actual supplier bill or reviewed opening position before accounting adoption; preserve allocation identity and prevent double capitalization.',
    },
  };
}
