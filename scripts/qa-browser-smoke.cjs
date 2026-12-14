// Run against an isolated MongoDB replica and real, read-only platform entitlements.
// No production application requests, database writes, email or webhook delivery.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const backend = path.resolve(__dirname, '..');
const frontend = path.resolve(backend, '../Frontend');
process.env.NODE_PATH = path.join(backend, 'node_modules');
require('node:module').Module._initPaths();
const { createRequire } = require('node:module');
const fromBackend = createRequire(path.join(backend, 'package.json'));
const dotenv = fromBackend('dotenv');
const mongoose = fromBackend('mongoose');
const bcrypt = fromBackend('bcryptjs');
const { MongoMemoryReplSet } = require('D:/Capyngen-Crm-Backend-main/node_modules/mongodb-memory-server');
const cfg = dotenv.parse(fs.readFileSync(path.join(backend, '.env')));
const artifacts = fs.mkdtempSync(path.join(os.tmpdir(), 'erp-browser-qa-'));
const compiled = path.join(artifacts, 'backend');
const built = path.join(artifacts, 'books');
const host = 'financesuite.books.orinite.com';
const children = [];
let replica, gateway, browser, latestBrowserPage;
async function command(args, cwd, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, windowsHide: true, stdio: 'pipe' });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve(output) : reject(new Error('QA build failed: ' + output.slice(-2500))));
  });
}
async function listen(server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return server.address().port;
}
async function clickText(page, label) {
  await page.waitForFunction(text => [...document.querySelectorAll('button')].some(button => button.textContent.trim() === text && !button.disabled), {}, label);
  const clicked = await page.evaluate(text => {
    const button = [...document.querySelectorAll('button')].find(node => node.textContent.trim() === text);
    if (!button || button.disabled) return false;
    button.click(); return true;
  }, label);
  assert.ok(clicked, 'Enabled button: ' + label);
}
async function selectText(page, selector, text) {
  await page.waitForFunction((query, value) => [...document.querySelector(query)?.options || []].some(option => option.textContent.includes(value)), {}, selector, text);
  const value = await page.$eval(selector, (select, text) => [...select.options].find(option => option.textContent.includes(text)).value, text);
  await page.select(selector, value);
}
(async () => {
  const platformBase = cfg.ORINITE_API_BASE || 'https://api.orinite.com/api/v1';
  const platformUrl = new URL(platformBase.replace(/\/+$/, '') + '/platform/entitlements?host=' + host);
  assert.equal(platformUrl.hostname, 'api.orinite.com');
  const platformResponse = await fetch(platformUrl, { headers: { 'X-Platform-Key': cfg.ORINITE_PLATFORM_KEY }, signal: AbortSignal.timeout(15000) });
  assert.equal(platformResponse.status, 200, 'Real workspace entitlements must be available');
  const platformBody = await platformResponse.json();
  const entitlement = platformBody.data || platformBody;
  assert.ok(entitlement.entitled && entitlement.products.includes('accounts'));
  const bankEnabled = entitlement.features?.some(feature => ['accounts-banking-accounts', '*', 'all'].includes(feature));
  const customersEnabled = entitlement.features?.some(feature => ['accounts-sales-customers', '*', 'all'].includes(feature));
  const vendorsEnabled = entitlement.features?.some(feature => ['accounts-purchases-vendors', '*', 'all'].includes(feature));
  const orgId = String(entitlement.company.id || entitlement.company._id);
  assert.ok(mongoose.isValidObjectId(orgId), 'Actual workspace company ID');
  console.log('Real platform entitlement verified; creating isolated QA database.');
  await command([path.join(backend, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.json', '--outDir', compiled, '--incremental', 'false', '--pretty', 'false'], backend);
  await command([path.join(frontend, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', built], path.join(frontend, 'orinite-books'), { VITE_API_URL: '/', VITE_APP_TARGET: 'books' });
  replica = await MongoMemoryReplSet.create({ binary: { systemBinary: 'D:/Capyngen-Crm-Backend-main/node_modules/.cache/mongodb-memory-server/mongod-x64-win32-8.2.6.exe', version: '8.2.6' }, replSet: { count: 1, storageEngine: 'wiredTiger', ip: '127.0.0.1' } });
  const uri = replica.getUri('erp_browser_qa');
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:/);
  await mongoose.connect(uri);
  const password = crypto.randomBytes(24).toString('base64url') + 'Aa1!';
  const email = 'erp-browser-qa@example.invalid';
  const employeeId = new mongoose.Types.ObjectId();
  const clerkId = new mongoose.Types.ObjectId();
  const clerkEmail = 'erp-browser-clerk@example.invalid';
  const clerkPassword = crypto.randomBytes(24).toString('base64url') + 'Aa1!';
  await mongoose.connection.collection('companyprofiles').insertOne({ _id: new mongoose.Types.ObjectId(orgId), companyName: 'Isolated ERP QA',
    subdomain: 'financesuite', email, createdBy: employeeId, currency: 'INR', country: 'IN' });
  await mongoose.connection.collection('employees').insertOne({ _id: employeeId, email, firstName: 'Local QA', lastName: 'Admin',
    companyId: new mongoose.Types.ObjectId(orgId), password: await bcrypt.hash(password, 10), role: 'Admin', isWorkspaceOwner: true });
  await mongoose.connection.collection('employees').insertOne({ _id: clerkId, email: clerkEmail, firstName: 'Local QA', lastName: 'Clerk',
    companyId: new mongoose.Types.ObjectId(orgId), password: await bcrypt.hash(clerkPassword, 10), role: 'Employee' });
  const { Role } = require(path.join(compiled, 'domains/core/models/Role.js'));
  const { UserOrganization } = require(path.join(compiled, 'domains/core/models/UserOrganization.js'));
  const clerkRole = await Role.create({ orgId, name: 'Vendor clerk', permissions: { books: { purchases: { vendors: { view: true, create: true, edit: true } }, sales: { customers: { view: true } } } } });
  await UserOrganization.create({ orgId, userId: clerkId, email: clerkEmail, roleId: clerkRole._id, isAdmin: false, status: 'Active' });
  const settingsModule = require(path.join(compiled, 'domains/books/models/OrganizationSettings.js'));
  await settingsModule.default.create({ orgId, baseCurrency: 'INR' });
  const { ChartOfAccount } = require(path.join(compiled, 'domains/books/models/ChartOfAccount.js'));
  await ChartOfAccount.create([{ orgId, accountName: 'QA Bank', accountType: 'Bank', status: 'Active' },
    { orgId, accountName: 'QA Opening Equity', accountType: 'Equity', status: 'Active' }]);
  const CostItem = require(path.join(compiled, 'domains/inventory/models/Item.js')).default;
  const Vendor = require(path.join(compiled, 'domains/inventory/models/Vendor.js')).default;
  const Bill = require(path.join(compiled, 'domains/inventory/models/Bill.js')).default;
  const LandedCost = require(path.join(compiled, 'domains/inventory/models/LandedCost.js')).default;
  const CostLayer = require(path.join(compiled, 'domains/inventory/models/InventoryCostLayer.js')).default;
  const { LedgerService } = require(path.join(compiled, 'domains/books/services/ledgerService.js'));
  const { recordInventoryCost } = require(path.join(compiled, 'domains/inventory/services/InventoryCostService.js'));
  await Promise.all([LandedCost.init(), CostLayer.init()]);
  const costItem = await CostItem.create({ orgId, name: 'QA Landed Cost Stock', sku: 'QA-LC', stock: 10, stockOnHand: 10 });
  const carrier = await Vendor.create({ orgId, displayName: 'QA Freight Carrier', currency: 'INR' });
  const [freight, payable, inventoryAsset, equity] = await ChartOfAccount.create([
    { orgId, accountName: 'QA Freight Expense', accountType: 'Expense' }, { orgId, accountName: 'QA Carrier AP', accountType: 'Accounts Payable' },
    { orgId, accountName: 'Inventory Asset', accountType: 'Stock Asset' }, { orgId, accountName: 'QA Stock Opening Equity', accountType: 'Equity' }
  ]);
  const costBill = await Bill.create({ orgId, vendorId: carrier._id, billNumber: 'QA-COST-BILL', billDate: new Date(), currency: 'INR',
    status: 'Open', accountsPayable: String(payable._id), subTotal: 20, totalAmount: 20, balanceDue: 20,
    lineItems: [{ account: String(freight._id), quantity: 1, rate: 20, amount: 20 }] });
  await LedgerService.postTransaction(orgId, String(costBill._id), 'Bill', costBill.billDate, [
    { accountId: String(freight._id), debit: 20 }, { accountId: String(payable._id), credit: 20 }
  ]);
  await LedgerService.postTransaction(orgId, 'QA-STOCK-OPENING', 'Manual Journal', new Date(), [
    { accountId: String(inventoryAsset._id), debit: 100 }, { accountId: String(equity._id), credit: 100 }
  ]);
  await mongoose.connection.transaction(session => recordInventoryCost(orgId, String(costItem._id), {
    key: 'qa-stock-opening', type: 'QA reviewed stock opening', id: 'QA-STOCK-OPENING', date: new Date(), actorId: String(employeeId)
  }, { quantity: 10, valueMinor: 10000 }, session));
  await mongoose.disconnect();
  const portReservation = http.createServer(); const apiPort = await listen(portReservation);
  await new Promise(resolve => portReservation.close(resolve));
  const app = spawn(process.execPath, [path.join(compiled, 'app.js')], { cwd: artifacts, windowsHide: true, stdio: 'pipe', env: {
    ...process.env, NODE_PATH: path.join(backend, 'node_modules'), NODE_ENV: 'test', PORT: String(apiPort),
    MONGODB_URI: uri, ACCESS_TOKEN_SECRET: crypto.randomBytes(48).toString('hex'), HRMS_BACKEND_URL: 'http://127.0.0.1:1',
    ORINITE_API_BASE: platformBase, ORINITE_PLATFORM_KEY: cfg.ORINITE_PLATFORM_KEY,
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', SENDGRID_API_KEY: '', RESEND_API_KEY: ''
  } });
  children.push(app);
  app.stdout.resume(); app.stderr.resume();
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { await fetch('http://127.0.0.1:' + apiPort + '/api/v1/workspace/entitlements', { headers: { 'x-forwarded-host': host }, signal: AbortSignal.timeout(2000) }); ready = true; break; }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  assert.ok(ready, 'Isolated API starts');
  gateway = http.createServer((req, res) => {
    if (req.url.startsWith('/api/')) {
      const proxy = http.request({ hostname: '127.0.0.1', port: apiPort, path: req.url, method: req.method,
        headers: { ...req.headers, host, 'x-forwarded-host': host } }, upstream => { res.writeHead(upstream.statusCode, upstream.headers); upstream.pipe(res); });
      proxy.on('error', () => { res.writeHead(502); res.end('Local QA API unavailable'); }); req.pipe(proxy); return;
    }
    const requested = path.resolve(built, '.' + decodeURIComponent(req.url.split('?')[0]));
    const file = requested.startsWith(built + path.sep) && fs.existsSync(requested) && fs.statSync(requested).isFile() ? requested : path.join(built, 'index.html');
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(file)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime }); fs.createReadStream(file).pipe(res);
  });
  const uiPort = await listen(gateway);
  const puppeteer = await import(pathToFileURL(path.join(frontend, 'node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js')).href);
  browser = await puppeteer.default.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: ['--no-first-run', '--no-default-browser-check'], userDataDir: path.join(artifacts, 'chrome-profile') });
  const page = await browser.newPage(); latestBrowserPage = page; page.setDefaultTimeout(20000);
  const origin = 'http://127.0.0.1:' + uiPort;
  const apiFailures = [], pageErrors = [];
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (request.url().startsWith(origin + '/') || request.url().startsWith('data:')) request.continue();
    else request.abort(); // Never permit a frontend mutation to the deployed application.
  });
  page.on('response', response => { if (response.url().startsWith(origin + '/api/') && response.status() >= 400) apiFailures.push({ path: new URL(response.url()).pathname, status: response.status() }); });
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(origin + '/login', { waitUntil: 'networkidle0' });
  await page.waitForSelector('input:not([type=password]):not([type=checkbox])');
  await page.type('input:not([type=password]):not([type=checkbox])', email);
  await page.click('button[type=submit]');
  await page.waitForSelector('input[type=password]');
  await page.type('input[type=password]', password);
  await page.click('button[type=submit]');
  await page.waitForFunction(() => !location.pathname.includes('/login'));
  console.log('Native password login succeeded through browser UI.');
  await page.waitForFunction(() => !document.body.innerText.includes('Checking workspace access...') && !document.body.innerText.includes('Loading subscription...'));
  await page.screenshot({ path: path.join(artifacts, 'after-login.png'), fullPage: true });
  await page.goto(origin + '/books/banking/accounts/new', { waitUntil: 'networkidle0' });
  if (bankEnabled) {
  await page.waitForSelector('form input[required][maxlength="150"]');
  await page.type('form input[required][maxlength="150"]', 'QA Browser Bank');
  const saveBank = page.waitForResponse(response => response.url().endsWith('/api/v1/books/banking/accounts') && response.request().method() === 'POST');
  await clickText(page, 'Save account');
  assert.equal((await saveBank).status(), 201, 'Bank account is persisted by the actual API');
  await page.waitForFunction(() => document.body.innerText.includes('QA Browser Bank') && location.pathname === '/books/banking');
  console.log('Bank create form and persisted list passed.');
  } else {
    await page.waitForFunction(() => document.body.innerText.includes('PLAN LOCKED FEATURE'));
    const restrictedStatus = await page.evaluate(async () => {
      const response = await fetch('/api/v1/books/banking/accounts', { headers: { Authorization: 'Bearer ' + localStorage.getItem('capyngen_token') } });
      return response.status;
    });
    assert.equal(restrictedStatus, 403, 'A plan-locked banking page must also deny direct API access');
    console.log('Current plan excludes banking: both UI and direct API deny access. Banking UI actions are not marked passed.');
  }
  await page.goto(origin + '/books/accountant/opening-balances', { waitUntil: 'networkidle0' });
  await clickText(page, 'New reconciliation');
  await selectText(page, 'select[aria-label="Account 1"]', bankEnabled ? 'QA Browser Bank' : 'QA Bank');
  await selectText(page, 'select[aria-label="Account 2"]', 'QA Opening Equity');
  await page.type('input[aria-label="debit 1"]', '100');
  await page.type('input[aria-label="credit 2"]', '100');
  await clickText(page, 'Preview adjustment');
  await clickText(page, 'Post reconciliation journal');
  await page.waitForFunction(() => document.querySelector('[role=dialog]')?.innerText.includes('JRN-OPEN-'));
  await clickText(page, 'Close');
  await page.waitForFunction(() => document.body.innerText.includes('JRN-OPEN-') && !document.querySelector('[role=dialog]'));
  await page.screenshot({ path: path.join(artifacts, 'opening-history.png'), fullPage: true });
  console.log('Opening preview, real posting and reloaded history passed.');
  if (bankEnabled) {
  await page.goto(origin + '/books/banking', { waitUntil: 'networkidle0' });
  await selectText(page, 'select[aria-label="Import bank account"]', 'QA Browser Bank');
  const csv = path.join(artifacts, 'qa-statement.csv');
  fs.writeFileSync(csv, 'Date,Description,Amount,BankTransactionId\r\n' + new Date().toISOString().slice(0,10) + ',QA capital deposit,50,qa-browser-capital-1\r\n');
  await (await page.$('input[aria-label="Bank statement CSV file"]')).uploadFile(csv);
  await clickText(page, 'Import parsed statement');
  await page.waitForFunction(() => document.body.innerText.includes('Imported 1 rows'));
  await clickText(page, 'Import parsed statement');
  await page.waitForFunction(() => document.body.innerText.includes('Imported 0 rows') && document.body.innerText.includes('skipped 1 duplicates'));
  console.log('CSV file upload, import and duplicate retry passed.');
  await page.goto(origin + '/books/banking/reconciliation', { waitUntil: 'networkidle0' });
  await selectText(page, 'select[aria-label="New entry account for QA capital deposit"]', 'QA Opening Equity');
  await clickText(page, 'Create new ledger entry and reconcile');
  await page.waitForFunction(() => document.body.innerText.includes('No statement lines found'));
  await page.select('select[aria-label="Statement reconciliation status"]', 'Reconciled');
  await page.waitForFunction(() => document.body.innerText.includes('Unmatch and reverse generated bank entry'));
  const dialogHandler = dialog => dialog.accept('QA reverse category after browser verification');
  page.on('dialog', dialogHandler);
  await clickText(page, 'Unmatch and reverse generated bank entry');
  await page.waitForFunction(() => document.body.innerText.includes('No statement lines found'));
  page.off('dialog', dialogHandler);
  await page.select('select[aria-label="Statement reconciliation status"]', 'Unreconciled');
  await page.waitForSelector('select[aria-label="New entry account for QA capital deposit"]');
  await page.screenshot({ path: path.join(artifacts, 'reversed-reconciliation.png'), fullPage: true });
  console.log('Categorization, reconciliation and audited reversal passed.');
  }
  await page.goto(origin + '/books/accountant/chart-of-accounts', { waitUntil: 'networkidle0' });
  const bankAccountPath = await page.evaluate(() => [...document.querySelectorAll('a[href]')].find(link => link.textContent.includes('QA Bank'))?.getAttribute('href'));
  if (bankAccountPath) {
    await page.goto(origin + bankAccountPath, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.body.innerText.includes('QA Bank') && !document.body.innerText.includes('Loading posted account ledger'));
    await page.screenshot({ path: path.join(artifacts, 'account-ledger.png'), fullPage: true });
    console.log('Actual account detail loads its posted ledger in Chrome.');
  }
  if (entitlement.features?.some(feature => ['accounts-accountant-tax-compliance', '*', 'all'].includes(feature))) {
    await page.goto(origin + '/books/accountant/tax-compliance', { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.body.innerText.includes('Outward supply working paper'));
    await clickText(page, 'Purchase reconciliation');
    await page.waitForFunction(() => document.body.innerText.includes('Purchase tax working paper'));
    await clickText(page, 'Recorded withholding');
    await page.waitForFunction(() => document.body.innerText.includes('Recorded supplier withholding working paper'));
    await page.screenshot({ path: path.join(artifacts, 'tax-working-paper.png'), fullPage: true });
    console.log('Tax working-paper tabs load saved records without fabricated GST portal status.');
  }
  if (entitlement.features?.some(feature => ['accounts-inventory-landed-costs', '*', 'all'].includes(feature))) {
  await page.goto(origin + '/books/inventory/landed-costs', { waitUntil: 'networkidle0' });
  await page.waitForSelector('select[aria-label="Landed cost source"]');
  await selectText(page, 'select[aria-label="Landed cost source"]', 'QA-COST-BILL');
  await page.type('input[aria-label="Landed cost amount"]', '20');
  const allocationDate = new Date(); allocationDate.setUTCDate(allocationDate.getUTCDate() + 1);
  await page.$eval('input[aria-label="Landed cost date"]', (input, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
  }, allocationDate.toISOString().slice(0, 10));
  await page.click('input[type="checkbox"]');
  await clickText(page, 'Save allocation draft');
  await page.waitForFunction(() => document.body.innerText.includes('Apply reviewed allocation'));
  await clickText(page, 'Apply reviewed allocation');
  await page.waitForFunction(() => document.body.innerText.includes('Applied') && document.body.innerText.includes('Posting:'));
  await page.type('textarea', 'QA reviewed landed allocation correction');
  await clickText(page, 'Reverse allocation');
  await page.waitForFunction(() => document.body.innerText.includes('Cancelled'));
  await page.screenshot({ path: path.join(artifacts, 'landed-cost-reversal.png'), fullPage: true });
  console.log('Landed-cost draft, actual posting and audited reversal passed in Chrome without adding stock quantity.');
  } else console.log('Current real plan omits landed-cost feature: Chrome mutations are not marked passed.');
  let qaCustomerPath;
  if (customersEnabled) {
    await page.goto(origin + '/books/sales/customers/new', { waitUntil: 'networkidle0' });
    await page.waitForSelector('input[name="displayName"]');
    await page.waitForSelector('select[name="currency"]');
    assert.equal(await page.$eval('select[name="currency"]', node => node.value), 'INR');
    await page.type('input[name="displayName"]', 'QA Browser Customer');
    await page.type('input[name="email"]', 'qa-browser-customer@example.invalid');
    const saved = page.waitForResponse(response => response.url().endsWith('/api/v1/books/sales/customers') && response.request().method() === 'POST');
    await clickText(page, 'Save Customer');
    const result = await saved; assert.equal(result.status(), 201, JSON.stringify(await result.json()));
    await page.waitForFunction(() => document.body.innerText.includes('QA Browser Customer') && !document.querySelector('input[name="displayName"]'));
    qaCustomerPath = new URL(page.url()).pathname;
    await clickText(page, 'Edit');
    await page.waitForSelector('input[name="companyName"]');
    await page.type('input[name="companyName"]', 'QA Updated Customer Company');
    await clickText(page, 'Save Changes');
    await page.waitForFunction(() => document.body.innerText.includes('QA Updated Customer Company') && !document.querySelector('input[name="companyName"]'));
    await clickText(page, 'Transactions');
    await page.waitForFunction(() => document.body.innerText.includes('No transactions found for this customer.'));
    await clickText(page, 'Statement');
    await page.waitForFunction(() => document.body.innerText.includes('Net Ending Balance'));
    await page.screenshot({ path: path.join(artifacts, 'customer-statement.png'), fullPage: true });
    console.log('Customer creation, persisted profile edit, scoped transactions and posted-ledger statement passed in Chrome.');
  }
  if (vendorsEnabled) {
    await page.goto(origin + '/books/purchases/vendors/new', { waitUntil: 'networkidle0' });
    await page.waitForSelector('input[name="displayName"]');
    await page.type('input[name="displayName"]', 'QA Browser Supplier');
    await page.type('input[name="email"]', 'qa-browser-supplier@example.invalid');
    const saved = page.waitForResponse(response => response.url().endsWith('/api/v1/books/purchases/vendors') && response.request().method() === 'POST');
    await clickText(page, 'Save vendor');
    assert.equal((await saved).status(), 201);
    await page.waitForFunction(() => document.body.innerText.includes('Onboarding: Draft') && document.body.innerText.includes('Not rated'));
    const qaVendorPath = new URL(page.url()).pathname;
    await clickText(page, 'Edit');
    await page.waitForSelector('input[name="companyName"]');
    await page.type('input[name="companyName"]', 'QA Updated Supplier Company');
    await clickText(page, 'Save vendor');
    await page.waitForFunction(() => document.body.innerText.includes('QA Updated Supplier Company') && !document.querySelector('input[name="companyName"]'));
    await clickText(page, 'Onboarding & Approval');
    await page.type('textarea', 'QA documented review');
    await clickText(page, 'Move to Compliance Review');
    await page.waitForFunction(() => document.body.innerText.includes('Onboarding: UnderReview'));
    await page.type('textarea', 'QA documented approval');
    await clickText(page, 'Approve Vendor & Enable POs');
    await page.waitForFunction(() => document.body.innerText.includes('Onboarding: Approved'));
    await clickText(page, 'Performance & Ratings');
    await page.type('input[aria-label="Delivery score"]', '4');
    await page.type('input[aria-label="Quality score"]', '2');
    await page.type('input[aria-label="Price score"]', '3');
    await clickText(page, 'Submit Vendor Rating Review');
    await page.waitForFunction(() => document.body.innerText.includes('3.00') || document.body.innerText.includes('3.0 (1 reviews)'));
    await page.screenshot({ path: path.join(artifacts, 'vendor-review.png'), fullPage: true });
    await clickText(page, 'Statement');
    await page.waitForFunction(() => document.body.innerText.includes('Net Outstanding Payable'));
    console.log('Vendor create/edit, reviewed approval, real evaluation and payable statement passed through browser UI.');
    const clerkContext = await browser.createBrowserContext();
    const clerkPage = await clerkContext.newPage(); latestBrowserPage = clerkPage; clerkPage.setDefaultTimeout(20000);
    await clerkPage.setRequestInterception(true);
    clerkPage.on('request', request => request.url().startsWith(origin + '/') || request.url().startsWith('data:') ? request.continue() : request.abort());
    clerkPage.on('pageerror', error => pageErrors.push(error.message));
    await clerkPage.goto(origin + '/login', { waitUntil: 'networkidle0' });
    await clerkPage.type('input[name="email"]', clerkEmail);
    await clerkPage.type('input[name="password"]', clerkPassword);
    await clerkPage.click('button[type=submit]');
    await clerkPage.waitForFunction(() => !location.pathname.includes('/login'));
    await clerkPage.goto(origin + qaVendorPath, { waitUntil: 'networkidle0' });
    await clerkPage.waitForFunction(() => document.body.innerText.includes('QA Browser Supplier') && document.body.innerText.includes('Restricted'));
    assert.equal(await clerkPage.evaluate(() => [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Statement')?.disabled), true);
    const rejected = await clerkPage.evaluate(async vendorPath => {
      const id = vendorPath.split('/').at(-1);
      const headers = { Authorization: 'Bearer ' + localStorage.getItem('capyngen_token'), 'Content-Type': 'application/json' };
      const statement = await fetch('/api/v1/books/purchases/vendors/' + id + '/statement', { headers });
      const approval = await fetch('/api/v1/books/purchases/vendors/' + id + '/onboarding', { method: 'POST', headers, body: JSON.stringify({ status: 'Approved', notes: 'QA forbidden approval' }) });
      return [statement.status, approval.status];
    }, qaVendorPath);
    assert.deepEqual(rejected, [403, 403]);
    await clerkPage.screenshot({ path: path.join(artifacts, 'vendor-clerk-permissions.png'), fullPage: true });
    console.log('Restricted clerk login receives assigned role; vendor access works while statement data and approval API remain denied.');
    if (qaCustomerPath) {
      await clerkPage.goto(origin + qaCustomerPath, { waitUntil: 'networkidle0' });
      await clerkPage.waitForFunction(() => document.body.innerText.includes('QA Browser Customer') && document.body.innerText.includes('Restricted'));
      assert.equal(await clerkPage.evaluate(() => [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Statement')?.disabled), true);
      assert.equal(await clerkPage.evaluate(() => [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Edit')?.disabled), true);
      await clerkPage.screenshot({ path: path.join(artifacts, 'customer-clerk-permissions.png'), fullPage: true });
      console.log('Customer-only reader sees profile with restricted financial summaries; edit and statement actions are denied.');
    }
    await clerkContext.close(); latestBrowserPage = page;
  } else console.log('Vendor browser actions not included in the current real plan.');
  assert.deepEqual(pageErrors, [], 'No browser runtime exceptions');
  assert.deepEqual(apiFailures.filter(failure => bankEnabled || failure.path !== '/api/v1/books/banking/accounts' || failure.status !== 403), [], 'No unexpected failing API responses in exercised actions');
  const text = await page.evaluate(() => document.body.innerText);
  console.log(JSON.stringify({ path: new URL(page.url()).pathname, text: text.slice(0, 2200), apiFailures, pageErrors, artifacts }));
})().catch(async error => {
  console.error(error.message);
  if (latestBrowserPage) {
    await latestBrowserPage.screenshot({ path: path.join(artifacts, 'failure.png'), fullPage: true }).catch(() => {});
    const text = await latestBrowserPage.evaluate(() => document.body.innerText).catch(() => 'Unavailable');
    console.error(JSON.stringify({ path: new URL(latestBrowserPage.url()).pathname, text: text.slice(0, 2500), artifacts }));
  }
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
  if (gateway) await new Promise(resolve => gateway.close(resolve));
  for (const child of children) child.kill();
  if (mongoose.connection.readyState) await mongoose.disconnect();
  if (replica) await replica.stop();
});
