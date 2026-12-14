import { Router } from 'express';
import mongoose from 'mongoose';
import { BankingRule } from '../models/BankingRule';
import BankAccount from '../models/BankAccount';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { bankingAccess } from '../controllers/bankingAccess';
import { getPagination, paginationMeta } from '../../../core/http/apiResponse';

const router = Router();
router.get('/options', async (req, res) => {
  try {
    const { orgId, capabilities } = await bankingAccess(req, 'banking_rules', 'configure');
    const [banks, accounts] = await Promise.all([BankAccount.find({ orgId }).select('accountName currency').lean(),
      ChartOfAccount.find({ orgId, status: 'Active', accountType: { $nin: ['Accounts Receivable', 'Accounts Payable'] } }).select('accountName accountType').lean()]);
    res.json({ banks, accounts, capabilities });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
router.get('/', async (req, res) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_rules', 'view');
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [data, total] = await Promise.all([
      BankingRule.find({ orgId }).sort({ order: 1, _id: 1 }).skip(skip).limit(limit).lean(),
      BankingRule.countDocuments({ orgId })
    ]);
    res.json({ success: true, data, meta: paginationMeta(page, limit, total) });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
router.get('/:id', async (req, res) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_rules', 'view');
    const rule = await BankingRule.findOne({ _id: req.params.id, orgId }).lean();
    if (!rule) return res.status(404).json({ message: 'Banking rule not found' });
    res.json(rule);
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});

export async function saveBankingRule(orgId: string, id: string | undefined, input: any) {
  const rule = id ? await BankingRule.findOne({ _id: id, orgId }) : new BankingRule({ orgId });
  const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
  if (!rule) throw fail('Banking rule not found in this workspace');
  const fields = ['ruleName', 'bankAccountId', 'transactionType', 'matchType', 'conditions', 'assignAccountId', 'isActive', 'order'];
  rule.set(Object.fromEntries(fields.filter(field => Object.hasOwn(input, field)).map(field => [field, input[field]])));
  if (!rule.ruleName?.trim() || rule.ruleName.length > 150 || !Array.isArray(rule.conditions) || !rule.conditions.length || rule.conditions.length > 20) throw fail('Enter a rule name and between 1 and 20 conditions');
  for (const condition of rule.conditions) {
    if (!condition.value?.trim() || condition.value.length > 250 ||
      (condition.field === 'Amount' && (!['Equals', 'IsGreaterThan', 'IsLessThan'].includes(condition.operator) || !Number.isFinite(Number(condition.value)) || !Number.isSafeInteger(Math.round(Number(condition.value) * 100)) || !/^\d+(?:\.\d{1,2})?$/.test(condition.value) || Number(condition.value) < 0)) ||
      (condition.field !== 'Amount' && !['Contains', 'Equals', 'StartsWith'].includes(condition.operator))) throw fail('Enter valid text or numeric conditions for each selected field');
  }
  if (rule.bankAccountId && !await BankAccount.exists({ _id: rule.bankAccountId, orgId })) throw fail('Select a bank account in this workspace');
  if (!mongoose.isValidObjectId(rule.assignAccountId) || !await ChartOfAccount.exists({ _id: rule.assignAccountId, orgId, status: 'Active', accountType: { $nin: ['Accounts Receivable', 'Accounts Payable'] } })) throw fail('Select an active company counterparty account; customer/vendor settlements belong in their source workflow');
  if (!Number.isSafeInteger(rule.order) || rule.order < 0 || rule.order > 10000) throw fail('Enter a rule priority from 0 to 10000');
  rule.ruleName = rule.ruleName.trim();
  return rule.save();
}
router.post('/', async (req, res) => {
  try { const { orgId } = await bankingAccess(req, 'banking_rules', 'create'); res.status(201).json(await saveBankingRule(orgId, undefined, req.body)); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
router.put('/:id', async (req, res) => {
  try { const { orgId } = await bankingAccess(req, 'banking_rules', 'edit'); res.json(await saveBankingRule(orgId, String(req.params.id), req.body)); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
router.delete('/:id', async (req, res) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_rules', 'delete');
    const rule = await BankingRule.findOneAndDelete({ _id: req.params.id, orgId });
    if (!rule) return res.status(404).json({ message: 'Banking rule not found' });
    res.json({ success: true });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
});
export default router;
