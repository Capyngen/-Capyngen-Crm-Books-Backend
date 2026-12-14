import { getPagination, paginationMeta } from '../../../core/http/apiResponse';
import { Request, Response } from 'express';
import { BankStatementLine } from '../models/BankStatementLine';
import { BankingRule } from '../models/BankingRule';
import BankAccount from '../models/BankAccount';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { bankingAccess } from './bankingAccess';
import { reconcileStatementLine, unmatchStatementLine, autoMatchStatementLines, bankRuleMatches, statementMatchSuggestions } from '../services/BankReconciliationService';

export const getReconciliationFeeds = async (req: Request, res: Response) => {
  try {
    const { orgId } = await bankingAccess(req, 'reconciliation', 'view');
    const status = String(req.query.status || 'Unreconciled');
    if (!['Unreconciled', 'Reconciled', 'Ignored', 'All'].includes(status)) return res.status(400).json({ message: 'Select a valid reconciliation status' });
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const filter = { orgId, ...(status === 'All' ? {} : { reconciliationStatus: status }), ...(req.query.bankAccountId ? { bankAccountId: String(req.query.bankAccountId) } : {}) };
    const total = await BankStatementLine.countDocuments(filter);
    const feeds = await BankStatementLine.find({ orgId, ...(status === 'All' ? {} : { reconciliationStatus: status }),
      ...(req.query.bankAccountId ? { bankAccountId: String(req.query.bankAccountId) } : {}) }).sort({ date: -1, _id: -1 }).skip(skip).limit(limit).lean();
    const rules = await BankingRule.find({ orgId, isActive: true }).sort({ order: 1, _id: 1 }).lean();
    const enriched = [];
    for (const feed of feeds) {
      const rule = rules.find(rule => bankRuleMatches(rule, feed));
      let existingMatches: Awaited<ReturnType<typeof statementMatchSuggestions>> = [];
      let matchError: string | undefined;
      if (feed.reconciliationStatus === 'Unreconciled') try { existingMatches = await statementMatchSuggestions(orgId, feed); } catch (error) { matchError = error instanceof Error ? error.message : 'Review bank configuration'; }
      enriched.push({ ...feed, existingMatches, matchError, suggestedMatch: rule ? { matchType: 'Rule', ruleId: rule._id, accountId: rule.assignAccountId,
        requiresTaxReview: Boolean(rule.assignTaxId), message: 'Matches rule: ' + rule.ruleName } : undefined });
    }
    res.json({ success: true, data: enriched, meta: paginationMeta(page, limit, total) });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const getReconciliationOptions = async (req: Request, res: Response) => {
  try {
    const { orgId, capabilities } = await bankingAccess(req, 'reconciliation', 'view');
    const [banks, accounts] = await Promise.all([BankAccount.find({ orgId }).lean(), ChartOfAccount.find({ orgId, status: 'Active' }).select('accountName accountType currency').lean()]);
    res.json({ banks, accounts, capabilities });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const confirmMatch = async (req: Request, res: Response) => {
  try {
    const { orgId, actor } = await bankingAccess(req, 'reconciliation', req.body.accountId || req.body.recoverLegacy ? 'approve' : 'edit');
    const result = await reconcileStatementLine(orgId, String(req.params.feedId), req.body, actor);
    res.json({ success: true, ...result });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const unmatchFeed = async (req: Request, res: Response) => {
  try {
    const { orgId, actor } = await bankingAccess(req, 'reconciliation', 'delete');
    const feed = await unmatchStatementLine(orgId, String(req.params.feedId), actor, String(req.body.reason || ''));
    res.json({ success: true, feed });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const autoReconcile = async (req: Request, res: Response) => {
  try {
    const { orgId, actor } = await bankingAccess(req, 'reconciliation', 'edit');
    const result = await autoMatchStatementLines(orgId, req.body.bankAccountId, actor);
    res.json({ success: true, ...result });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};
