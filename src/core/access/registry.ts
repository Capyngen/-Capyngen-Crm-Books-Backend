/**
 * The one list that ties a Books, Billing or Inventory feature to its Superadmin plan key and its
 * role-matrix permission. Routes, menus and page guards are all resolved from it.
 */
export type Product = 'books' | 'billing' | 'inventory';
export const PRODUCTS: Product[] = ['books', 'billing', 'inventory'];

export interface FeatureRule {
  /** Superadmin plan keys; any one of them enables the feature. */
  features: string[];
  /** Role matrix entries ("module.entity"); any one of them grants the action. */
  permissions: string[];
  /** Products whose plan key decides when the company also has them, because this product has no key of its own for the feature. */
  decidedBy?: Product[];
}
export type ProductRules = Partial<Record<Product, FeatureRule>>;

const rule = (feature: string, permission: string | string[], decidedBy?: Product[]): FeatureRule =>
  ({ features: [feature], permissions: [permission].flat(), ...(decidedBy ? { decidedBy } : {}) });

const SALES = 'inventory-fulfillment-sales-orders';
const PROCUREMENT = 'inventory-procurement-purchase-orders';

export const RESOURCES: Record<string, ProductRules> = {
  items: { books: rule('accounts-items-list', 'items.items'), billing: rule('billing-product-catalog-items', 'product_catalog.items'),
    inventory: rule('inventory-items-list', 'items.items') },
  customers: { books: rule('accounts-sales-customers', 'sales.customers'), billing: rule('billing-customers', 'sales.customers'),
    inventory: rule('inventory-fulfillment-customers', 'sales.customers') },
  vendors: { books: rule('accounts-purchases-vendors', 'purchases.vendors'), inventory: rule('inventory-procurement-vendors', 'purchases.vendors') },
  invoices: { books: rule('accounts-sales-invoices', 'sales.invoices'), billing: rule('billing-sales-invoices', 'sales.invoices'),
    inventory: rule(SALES, 'sales.invoices', ['books', 'billing']) },
  recurringInvoices: { books: rule('accounts-sales-recurring-invoices', 'sales.recurring_invoices'),
    billing: rule('billing-sales-subscriptions', 'sales.subscriptions') },
  quotes: { books: rule('accounts-sales-quotes', 'sales.quotes'), billing: rule('billing-sales-quotes', 'sales.quotes') },
  salesOrders: { books: rule('accounts-sales-sales-orders', 'sales.sales_orders'), inventory: rule(SALES, 'sales.sales_orders') },
  deliveryChallans: { books: rule('accounts-sales-delivery-challans', 'sales.delivery_challans'),
    billing: rule('billing-sales-invoices', 'sales.delivery_challans', ['books', 'inventory']),
    inventory: rule('inventory-fulfillment-delivery-challans', 'sales.delivery_challans') },
  paymentsReceived: { books: rule('accounts-sales-payments-received', 'sales.payments_received'),
    billing: rule('billing-payments-received', 'payments.payments_received'),
    inventory: rule(SALES, 'sales.payments_received', ['books', 'billing']) },
  creditNotes: { books: rule('accounts-sales-credit-notes', 'sales.credit_notes'), billing: rule('billing-sales-credit-notes', 'sales.credit_notes'),
    inventory: rule(SALES, 'sales.credit_notes', ['books', 'billing']) },
  salesReturns: { inventory: rule('inventory-fulfillment-sales-returns', ['fulfillment.sales_returns', 'sales.sales_returns']) },
  bills: { books: rule('accounts-purchases-bills', 'purchases.bills'), inventory: rule(PROCUREMENT, 'purchases.bills', ['books']) },
  recurringBills: { books: rule('accounts-purchases-recurring-bills', 'purchases.recurring_bills'),
    inventory: rule(PROCUREMENT, 'purchases.bills', ['books']) },
  purchaseOrders: { books: rule('accounts-purchases-purchase-orders', 'purchases.purchase_orders'),
    inventory: rule(PROCUREMENT, 'purchases.purchase_orders') },
  purchaseReceives: { inventory: rule('inventory-procurement-purchase-receives', ['purchases.purchase_receives', 'fulfillment.purchase_receives']) },
  paymentsMade: { books: rule('accounts-purchases-payments-made', 'purchases.payments_made'),
    inventory: rule(PROCUREMENT, 'purchases.payments_made', ['books']) },
  vendorCredits: { books: rule('accounts-purchases-vendor-credits', 'purchases.vendor_credits'),
    inventory: rule(PROCUREMENT, 'purchases.vendor_credits', ['books']) },
  expenses: { books: rule('accounts-purchases-expenses', 'purchases.expenses'), billing: rule('billing-expenses-list', 'expenses.expenses_list'),
    inventory: rule(PROCUREMENT, 'purchases.expenses', ['books', 'billing']) },
  recurringExpenses: { books: rule('accounts-purchases-recurring-expenses', 'purchases.recurring_expenses'),
    billing: rule('billing-expenses-recurring', 'expenses.recurring_expenses'),
    inventory: rule(PROCUREMENT, 'purchases.expenses', ['books', 'billing']) },
  // Superadmin has no separate mileage or landed-cost key; they follow Expenses and Inventory Adjustments.
  mileage: { books: rule('accounts-purchases-expenses', 'purchases.mileage_expenses'), billing: rule('billing-expenses-list', 'expenses.expenses_list'),
    inventory: rule(PROCUREMENT, 'purchases.expenses', ['books', 'billing']) },
  landedCosts: { books: rule('accounts-inventory-adjustments', 'inventory.landed_costs'),
    inventory: rule('inventory-ops-adjustments', 'warehousing.landed_costs') },
  inventoryAdjustments: { books: rule('accounts-inventory-adjustments', 'inventory.inventory_adjustments'),
    inventory: rule('inventory-ops-adjustments', 'warehousing.adjustments') },
  cycleCounts: { inventory: rule('inventory-ops-adjustments', 'warehousing.cycle_counts') },
  bankAccounts: { books: rule('accounts-banking-accounts', 'banking.banking_accounts') },
  bankRules: { books: rule('accounts-banking-rules', 'banking.banking_rules') },
  reconciliation: { books: rule('accounts-banking-reconciliation', 'banking.reconciliation') },
  chartOfAccounts: { books: rule('accounts-accountant-chart-of-accounts', 'accountant.chart_of_accounts') },
  journals: { books: rule('accounts-accountant-manual-journals', 'accountant.manual_journals') },
  bulkUpdate: { books: rule('accounts-accountant-bulk-update', 'accountant.bulk_update') },
  currencyAdjustments: { books: rule('accounts-accountant-currency-adjustments', 'accountant.currency_adjustments') },
  yearEnd: { books: rule('accounts-accountant-year-end-closing', 'accountant.year_end_closing') },
  transactionLocks: { books: rule('accounts-accountant-transaction-locking', 'accountant.transaction_locking') },
  fixedAssets: { books: rule('accounts-accountant-fixed-assets', 'accountant.fixed_assets') },
  budgets: { books: rule('accounts-accountant-budgets', 'accountant.budgets') },
  dimensions: { books: rule('accounts-accountant-dimensions', 'accountant.financial_dimensions') },
  fiscalCalendars: { books: rule('accounts-accountant-fiscal-calendars', 'accountant.fiscal_calendars') },
  interCompany: { books: rule('accounts-accountant-inter-company', 'accountant.inter_company') },
  taxes: { books: rule('accounts-accountant-taxes', 'accountant.taxes') },
  taxCompliance: { books: rule('accounts-accountant-tax-compliance', 'accountant.tax_compliance') },
  treasury: { books: rule('accounts-accountant-treasury-forecasting', 'accountant.treasury_forecasting') },
  projects: { books: rule('accounts-time-tracking-projects', 'time_tracking.projects'),
    billing: rule('billing-time-tracking-projects', 'time_tracking.projects') },
  timesheets: { books: rule('accounts-time-tracking-timesheets', 'time_tracking.timesheet'),
    billing: rule('billing-time-tracking-timesheet', 'time_tracking.timesheet') },
  plans: { billing: rule('billing-product-catalog-plans', 'product_catalog.plans') },
  addons: { billing: rule('billing-product-catalog-addons', 'product_catalog.addons') },
  coupons: { billing: rule('billing-product-catalog-coupons', 'product_catalog.coupons') },
  pricingWidgets: { billing: rule('billing-product-catalog-pricing-widgets', 'product_catalog.pricing_widgets') },
  events: { billing: rule('billing-events', 'events.events') },
  warehouses: { inventory: rule('inventory-ops-multi-warehouse', 'warehousing.warehouses') },
  transferOrders: { inventory: rule('inventory-ops-transfer-orders', 'warehousing.transfer_orders') },
  moveOrders: { inventory: rule('inventory-ops-move-orders', 'warehousing.move_orders') },
  putaways: { inventory: rule('inventory-ops-putaways', 'warehousing.putaways') },
  packages: { inventory: rule('inventory-fulfillment-packages', 'fulfillment.packages') },
  shipments: { inventory: rule('inventory-fulfillment-shipments', 'fulfillment.shipments') },
  fulfillment: { inventory: rule('inventory-fulfillment-queue', 'fulfillment.fulfillment_flow') },
  workOrders: { inventory: rule('inventory-manufacturing-work-orders', 'manufacturing.work_orders') },
  mrp: { inventory: rule('inventory-manufacturing-mrp-planning', 'manufacturing.work_orders') },
  routings: { inventory: rule('inventory-manufacturing-routings', 'manufacturing.routings') },
  machines: { inventory: rule('inventory-manufacturing-machines', 'manufacturing.machines') },
  ai: { books: rule('accounts-accountant-ai-anomalies', 'accountant.ai_anomalies'),
    inventory: rule('inventory-ai-insights', ['ai_intelligence.demand_forecast', 'ai_intelligence.reorder_suggestions', 'ai_intelligence.smart_vendor']) },
  documents: { books: rule('accounts-documents', 'settings.documents'),
    billing: rule('billing-documents', ['documents.documents', 'settings.documents']),
    inventory: rule('inventory-documents', 'settings.documents') },
};

/** URL segment after the product (and its menu group) to the feature it belongs to. */
export const PATHS: Record<string, string> = {
  items: 'items', customers: 'customers', vendors: 'vendors', invoices: 'invoices', quotes: 'quotes', 'sales-orders': 'salesOrders',
  'recurring-invoices': 'recurringInvoices', subscriptions: 'recurringInvoices', 'delivery-challans': 'deliveryChallans',
  payments: 'paymentsReceived', 'payments-received': 'paymentsReceived', 'credit-notes': 'creditNotes',
  returns: 'salesReturns', 'sales-returns': 'salesReturns',
  bills: 'bills', 'recurring-bills': 'recurringBills', 'purchase-orders': 'purchaseOrders', receives: 'purchaseReceives',
  'purchase-receives': 'purchaseReceives', 'payments-made': 'paymentsMade', 'vendor-credits': 'vendorCredits', expenses: 'expenses',
  'recurring-expenses': 'recurringExpenses', mileage: 'mileage', 'mileage-expenses': 'mileage', 'landed-costs': 'landedCosts',
  'inventory-adjustments': 'inventoryAdjustments', adjustments: 'inventoryAdjustments', 'cycle-counts': 'cycleCounts',
  banking: 'bankAccounts', 'bank-accounts': 'bankAccounts', 'banking-rules': 'bankRules', rules: 'bankRules', reconciliation: 'reconciliation',
  'chart-of-accounts': 'chartOfAccounts', accounts: 'chartOfAccounts', 'opening-balances': 'chartOfAccounts',
  journals: 'journals', 'manual-journals': 'journals', 'recurring-journals': 'journals', 'bulk-update': 'bulkUpdate',
  'currency-adjustments': 'currencyAdjustments', closing: 'yearEnd', 'year-end-closing': 'yearEnd',
  'transaction-locks': 'transactionLocks', 'transaction-locking': 'transactionLocks', 'fixed-assets': 'fixedAssets', budgets: 'budgets',
  dimensions: 'dimensions', 'financial-dimensions': 'dimensions', branches: 'dimensions', 'fiscal-calendars': 'fiscalCalendars',
  'inter-company': 'interCompany', taxes: 'taxes', 'tax-compliance': 'taxCompliance', treasury: 'treasury', 'treasury-forecasting': 'treasury',
  projects: 'projects', 'time-entries': 'timesheets', timesheet: 'timesheets', timesheets: 'timesheets',
  plans: 'plans', addons: 'addons', coupons: 'coupons', 'pricing-widgets': 'pricingWidgets', events: 'events',
  warehouses: 'warehouses', 'transfer-orders': 'transferOrders', 'move-orders': 'moveOrders', putaways: 'putaways',
  packages: 'packages', shipments: 'shipments', fulfillment: 'fulfillment', 'fulfillment-orders': 'fulfillment',
  'work-orders': 'workOrders', mrp: 'mrp', 'mrp-planning': 'mrp', routings: 'routings', machines: 'machines',
  ai: 'ai', 'ai-insights': 'ai', 'ai-anomalies': 'ai', documents: 'documents',
};

/** Inventory sells variants and kits separately from the item list, although all of them are stored as items. */
export const ITEM_PAGES: Record<string, { rule: ProductRules; itemClasses: string[] }> = {
  variants: { rule: { inventory: rule('inventory-items-variants', 'items.variants') }, itemClasses: ['Variant'] },
  'bom-kits': { rule: { inventory: rule('inventory-items-bom-kits', 'items.bom_kits') }, itemClasses: ['Kit', 'Assembly'] },
};

/** Menu groups that only wrap the feature segment, as in /books/sales/invoices. */
export const GROUPS = new Set(['sales', 'purchases', 'accountant', 'inventory', 'time-tracking', 'product-catalog', 'warehousing', 'manufacturing']);

const category = (names: string, value: string) => Object.fromEntries(names.split(' ').map(name => [name, value]));
/** Report endpoint to report category. The plan key is <product>-reports-<category>. */
export const REPORTS: Record<Product, Record<string, string>> = {
  books: {
    ...category('profit-and-loss balance-sheet cash-flow horizontal-pl horizontal-bs movement-of-equity business-performance-ratios business-ratios', 'business-overview'),
    ...category('sales-by-customer sales-by-item sales-by-salesperson sales-summary profit-by-item sales-channel-sync', 'sales'),
    ...category('expenses-by-category expense-details purchases-by-vendor purchases-by-item', 'purchases-expenses'),
    ...category('project-summary timesheet-profitability', 'projects-timesheets'),
    ...category('payments-received-report payments-made-report', 'payments'),
    ...category('tax-summary', 'taxes'),
    ...category('budget-vs-actual activity-log', 'budgets-activity'),
    ...category('inventory-summary committed-stock inventory-aging stock-summary inventory-adj-summary inventory-adj-details turnover-qty', 'inventory'),
    ...category('inventory-valuation fifo-tracking abc-classification turnover-amount weighted-average-cost', 'inventory-valuation'),
    ...category('customer-balances receivables-aging ar-aging-details invoice-details so-details delivery-challan-details quote-details quote-item-details receivable-summary receivable-details', 'receivables'),
    ...category('vendor-balances payables-aging ap-aging-details po-details vendor-credit-details payables-refund-history po-by-vendor po-by-item payable-summary payable-details', 'payables'),
    ...category('trial-balance general-ledger journal-report day-book account-transactions account-type-summary detailed-general-ledger payroll-drilldown', 'accountant'),
  },
  billing: {
    ...category('mrr-waterfall subscription-lifecycle arr-forecast trial-conversion net-revenue-retention', 'subscription-mrr'),
    ...category('recurring-invoices-schedule ar-aging payments-received dunning-retries receivables-summary', 'invoicing-collections'),
    ...category('plan-performance addon-consumption coupon-audit pricing-widget-analytics', 'catalog-monetization'),
    ...category('ltv-arpu churn-analysis top-customers credit-refund-ledger', 'customer-retention'),
    ...category('project-summary timesheet-profitability time-entries-log resource-utilization gateway-settlements', 'time-tracking'),
    ...category('expenses-by-category recurring-expenses cash-flow profit-and-loss', 'expenses-margin'),
  },
  inventory: {
    ...category('stock-summary inventory-valuation inventory-summary inventory-aging weighted-average-cost committed-stock', 'stock-valuation'),
    ...category('turnover-qty turnover-amount abc-classification inventory-adj-summary inventory-adj-details profit-by-item', 'turnover-adjustments'),
    ...category('warehouse-distribution transfer-orders putaways putaway-storage move-orders', 'warehouse-transfers'),
    ...category('fulfillment-progress packages shipments delivery-challans delivery-challan-details sales-returns', 'fulfillment-logistics'),
    ...category('purchase-receives po-by-item po-by-vendor po-details', 'procurement-inbound'),
    ...category('mrp-planning work-orders machines-capacity production-routings ai-insights', 'manufacturing-mrp'),
  },
};

export const featurePrefix = (product: Product) => product === 'books' ? 'accounts' : product;
export const reportRule = (product: Product, name: string): FeatureRule =>
  ({ features: [`${featurePrefix(product)}-reports-${name}`], permissions: ['reports.' + name.replace(/-/g, '_')] });

const SALES_DOCUMENTS = ['invoices', 'quotes', 'salesOrders', 'deliveryChallans', 'creditNotes', 'recurringInvoices', 'salesReturns'];
const PURCHASE_DOCUMENTS = ['bills', 'recurringBills', 'purchaseOrders', 'vendorCredits', 'expenses', 'recurringExpenses', 'mileage'];
const STOCK_DOCUMENTS = ['inventoryAdjustments', 'cycleCounts', 'landedCosts', 'transferOrders', 'moveOrders', 'putaways', 'packages',
  'shipments', 'fulfillment', 'purchaseReceives', 'workOrders', 'mrp', 'routings'];

/**
 * Records a form has to pick from. Someone who may create or edit a listed document can read these
 * records for selection, without getting the record's own page or menu.
 */
export const LOOKUPS: Record<string, string[]> = {
  customers: [...SALES_DOCUMENTS, 'paymentsReceived', 'projects', 'timesheets', 'expenses', 'recurringExpenses', 'shipments', 'packages', 'events'],
  vendors: [...PURCHASE_DOCUMENTS, 'paymentsMade', 'purchaseReceives', 'landedCosts', 'items', 'fixedAssets', 'mrp'],
  items: [...SALES_DOCUMENTS, ...PURCHASE_DOCUMENTS, ...STOCK_DOCUMENTS, 'plans', 'addons', 'projects'],
  chartOfAccounts: [...SALES_DOCUMENTS, ...PURCHASE_DOCUMENTS, 'paymentsReceived', 'paymentsMade', 'items', 'customers', 'vendors', 'journals',
    'bankAccounts', 'bankRules', 'reconciliation', 'budgets', 'fixedAssets', 'inventoryAdjustments', 'landedCosts', 'interCompany', 'taxes',
    'currencyAdjustments', 'yearEnd'],
  bankAccounts: ['paymentsReceived', 'paymentsMade', 'expenses', 'recurringExpenses', 'reconciliation', 'bankRules', 'creditNotes', 'vendorCredits'],
  projects: ['timesheets', 'expenses', 'invoices', 'bills', 'journals'],
  plans: ['recurringInvoices', 'addons', 'coupons', 'pricingWidgets'],
  addons: ['recurringInvoices', 'plans', 'pricingWidgets'],
  coupons: ['recurringInvoices'],
  invoices: ['paymentsReceived', 'creditNotes', 'salesReturns'],
  bills: ['paymentsMade', 'vendorCredits', 'landedCosts'],
  salesOrders: ['invoices', 'shipments', 'packages', 'deliveryChallans', 'fulfillment', 'purchaseOrders', 'workOrders', 'salesReturns'],
  purchaseOrders: ['bills', 'purchaseReceives', 'landedCosts'],
  purchaseReceives: ['bills', 'landedCosts', 'putaways', 'vendorCredits'],
  packages: ['shipments', 'fulfillment'],
  shipments: ['invoices', 'salesReturns', 'packages'],
  routings: ['workOrders', 'mrp'],
  machines: ['workOrders', 'routings'],
  workOrders: ['mrp'],
  timesheets: ['projects', 'invoices'],
};
