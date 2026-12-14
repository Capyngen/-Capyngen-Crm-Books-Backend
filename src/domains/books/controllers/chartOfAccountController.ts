import mongoose, { type ClientSession } from 'mongoose';
import LedgerEntry from '../models/LedgerEntry';
import Journal from '../models/Journal';
import AuditLog from '../models/AuditLog';
import { lockAccountingState } from '../services/accountingState';
﻿import { Request, Response } from 'express';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { postedGeneralLedger } from '../services/PostedLedgerReports';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';

export const getAccountLedger = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ message: 'Authenticated workspace is required' });
    if (!actor.isAdmin && actor.permissions.books?.accountant?.chart_of_accounts?.view !== true)
      return res.status(403).json({ message: 'Chart of accounts view permission is required' });
    const account = await ChartOfAccount.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (!account) return res.status(404).json({ message: 'Account not found' });
    const ledger = await postedGeneralLedger(orgId);
    const entries = ledger.entries.filter(row => row.accountId === String(account._id));
    const debit = entries.reduce((sum, row) => sum + Math.round(row.debit * 100), 0);
    const credit = entries.reduce((sum, row) => sum + Math.round(row.credit * 100), 0);
    res.json({ success: true, data: { currency: ledger.currency, basis: ledger.basis,
      totalDebits: debit / 100, totalCredits: credit / 100, netDebitBalance: (debit - credit) / 100, entries } });
  } catch (error: any) { res.status(error.statusCode || 500).json({ message: error.message || 'Unable to load the posted account ledger' }); }
};

export const getAccounts = async (req: Request, res: Response) => {
  try {
    const accounts = await ChartOfAccount.find(buildTenantFilter(req)).sort({ createdAt: -1 });
    res.json(accounts);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getAccountById = async (req: Request, res: Response) => {
  try {
    const account = await ChartOfAccount.findOne(scopedIdFilter(String(req.params.id), req));
    if (!account) return res.status(404).json({ message: 'Not found' });
    res.json(account);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

const accountFailure = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const editableFields = ['accountType', 'accountGroup', 'accountName', 'accountCode', 'description', 'addToWatchlist', 'isSubAccount',
  'parentAccount', 'applicableBranches', 'costCenters', 'profitCenters', 'departments', 'effectiveDate', 'currency', 'accountNumber', 'ifsc', 'users', 'status'];
async function validateParent(orgId: string, id: string | undefined, parent: unknown, session: ClientSession) {
  if (!parent) return;
  const visited = new Set<string>(id ? [id] : []);
  let cursor = String(parent);
  while (cursor) {
    if (!mongoose.isValidObjectId(cursor) || visited.has(cursor)) throw accountFailure('Select a valid parent account without a hierarchy cycle');
    visited.add(cursor);
    const account = await ChartOfAccount.findOne({ _id: cursor, orgId }).session(session);
    if (!account) throw accountFailure('Parent account is unavailable in this workspace', 404);
    cursor = account.parentAccount || '';
  }
}
async function accountReferenced(orgId: string, account: any, session: ClientSession) {
  const refs = [String(account._id), account.accountName];
  const [posting, journal, config] = await Promise.all([
    LedgerEntry.exists({ orgId, 'lines.accountId': { $in: refs } }).session(session),
    Journal.exists({ orgId, 'lineItems.account': { $in: refs } }).session(session),
    Promise.all(['invoices', 'bills', 'paymentmades', 'paymentsmade', 'paymentreceiveds', 'bankaccounts', 'booksbankaccounts', 'booksinventoryadjustments'].map(collection =>
      mongoose.connection.collection(collection).findOne({ $and: [buildTenantFilter(orgId), { $or: [
        { accountsReceivable: { $in: refs } }, { accountsPayable: { $in: refs } }, { account: { $in: refs } },
        { accountId: { $in: [account._id, ...refs] } }, { ledgerAccountId: { $in: [account._id, ...refs] } },
        { 'lineItems.account': { $in: refs } }
      ] }] }, { session, projection: { _id: 1 } })))
  ]);
  return Boolean(posting || journal || config.some(Boolean));
}
async function saveAccount(req: Request, id?: string) {
  const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!orgId || !actor) throw accountFailure('Authenticated workspace is required', 401);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const current = id ? await ChartOfAccount.findOne(scopedIdFilter(id, orgId)).session(session) : null;
    if (id && !current) throw accountFailure('Account not found', 404);
    for (const field of ['orgId', 'companyId', 'tenantId', '_id', 'isSystemAccount', 'systemAccountType']) {
      if (req.body[field] !== undefined && String(req.body[field]) !== String(current?.get(field) ?? (['orgId', 'companyId'].includes(field) ? orgId : '')))
        throw accountFailure('Account identity and system mappings cannot be changed through the account form');
    }
    if (Object.keys(req.body).some(key => key.startsWith('$') || key.includes('.'))) throw accountFailure('Use account form fields', 400);
    const changes = Object.fromEntries(editableFields.filter(field => Object.hasOwn(req.body, field)).map(field => [field, req.body[field]]));
    const accountName = String(changes.accountName ?? current?.accountName ?? '').trim();
    if (!accountName || accountName.length > 200) throw accountFailure('Enter an account name of at most 200 characters', 400);
    changes.accountName = accountName;
    if (await ChartOfAccount.exists({ orgId, accountName, ...(id ? { _id: { $ne: id } } : {}) }).session(session)) throw accountFailure('Account name already exists in this workspace');
    await validateParent(orgId, id, changes.parentAccount ?? current?.parentAccount, session);
    if (current && (current.isSystemAccount || await accountReferenced(orgId, current, session))) {
      for (const field of ['accountName', 'accountType', 'currency', 'parentAccount']) {
        if (changes[field] !== undefined && String(changes[field]) !== String(current.get(field) || ''))
          throw accountFailure('A referenced or system account retains its name, classification, currency and parent. Create a new account and record a reviewed reclassification');
      }
    }
    const oldValues = current?.toObject();
    const account = current || new ChartOfAccount({ orgId }); account.set(changes); await account.save({ session });
    await AuditLog.create([{ orgId, userId: actor.id, module: 'ChartOfAccount', action: current ? 'Update' : 'Create',
      recordId: account._id, oldValues, newValues: account.toObject(), reason: current ? 'Account metadata update' : 'Account creation' }], { session });
    return account;
  });
}
export const createAccount = async (req: Request, res: Response) => {
  try { res.status(201).json(await saveAccount(req)); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};
export const updateAccount = async (req: Request, res: Response) => {
  try { res.json(await saveAccount(req, String(req.params.id))); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};
export const deleteAccount = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) throw accountFailure('Authenticated workspace is required', 401);
    await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const account = await ChartOfAccount.findOne(scopedIdFilter(String(req.params.id), orgId)).session(session);
      if (!account) throw accountFailure('Account not found', 404);
      if (account.isSystemAccount || await accountReferenced(orgId, account, session) || await ChartOfAccount.exists({ orgId, parentAccount: String(account._id) }).session(session))
        throw accountFailure('A system, parent or referenced account cannot be deleted. Retain its history and set it inactive when appropriate');
      await AuditLog.create([{ orgId, userId: actor.id, module: 'ChartOfAccount', action: 'Delete', recordId: account._id, oldValues: account.toObject(), reason: 'Delete unreferenced account' }], { session });
      await account.deleteOne({ session });
    });
    res.json({ success: true, message: 'Unreferenced account deleted' });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};
