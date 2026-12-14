import { Request, Response } from 'express';
import CurrencyAdjustment from '../models/CurrencyAdjustment';
import { CurrencyService } from '../services/currencyService';
import Invoice from '../../billing/models/Invoice';
import Bill from '../../inventory/models/Bill';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';

const getOrgId = (req: any): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
};

async function currencyAccess(req: Request, action: 'view' | 'create' | 'edit' | 'delete') {
  const orgId = getOrgId(req);
  const actor = await getWorkspaceActor(req, orgId);
  if (!actor || (!actor.isAdmin && !actor.permissions.books?.accountant?.currency_adjustments?.[action])) {
    throw Object.assign(new Error('Books currency adjustment permission is required'), { statusCode: 403 });
  }
  return orgId;
}

export const getCurrencyAdjustments = async (req: Request, res: Response) => {
  try {
    const orgId = await currencyAccess(req, 'view');
    const adjustments = await CurrencyAdjustment.find({ orgId }).sort({ adjustmentDate: -1, createdAt: -1 });
    res.json(adjustments);
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Server Error' });
  }
};

export const getCurrencyAdjustmentById = async (req: Request, res: Response) => {
  try {
    const orgId = await currencyAccess(req, 'view');
    const adjustment = await CurrencyAdjustment.findOne({ _id: req.params.id, orgId });
    if (!adjustment) return res.status(404).json({ message: 'Adjustment not found' });
    const actor = await getWorkspaceActor(req, orgId);
    res.json({ ...adjustment.toObject(), canReverse: !!actor && (actor.isAdmin || !!actor.permissions.books?.accountant?.currency_adjustments?.delete) });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Server Error' });
  }
};

export const createCurrencyAdjustment = async (req: Request, res: Response) => {
  try {
    const orgId = await currencyAccess(req, 'create');
    const { currency, adjustmentDate, newExchangeRate } = req.body;

    if (!currency || !newExchangeRate) {
      return res.status(400).json({ message: 'Currency and newExchangeRate are required' });
    }

    const date = new Date(adjustmentDate || Date.now());
    const rate = Number(newExchangeRate);

    // Run enterprise forex revaluation service:
    // Calculates unrealized gain/loss on all open AR invoices & AP bills, saves CurrencyAdjustment doc, and posts to GL
    const adjustment = await CurrencyService.runCurrencyAdjustment(orgId, String(currency).trim().toUpperCase(), date, rate, String(req.body.notes || ''));

    res.status(201).json({
      success: true,
      message: `Forex adjustment completed for ${currency} at rate ${rate}`,
      adjustment
    });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ message: error.message || 'Error processing currency adjustment' });
  }
};

export const getOpenForeignBalances = async (req: Request, res: Response) => {
  try {
    const orgId = await currencyAccess(req, 'view');
    const { currency, proposedRate } = req.query;

    const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
    const filterCurrency = currency ? String(currency) : { $ne: baseCurrency };

    if (typeof filterCurrency !== 'string') return res.status(400).json({ message: 'Select a foreign currency' });
    const rate = proposedRate === undefined ? undefined : Number(proposedRate);
    const positions = await CurrencyService.positions(orgId, filterCurrency, new Date(), rate);
    const openInvoices = positions.filter(position => position.docType === 'Invoice');
    const openBills = positions.filter(position => position.docType === 'Bill');
    res.json({ baseCurrency, totalProjectedGainLoss: positions.reduce((sum, position) => sum + position.unrealizedGainLoss, 0),
      openInvoices, openBills });

  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Error fetching foreign balances' });
  }
};

export const updateCurrencyAdjustment = async (req: Request, res: Response) => {
  try {
    const orgId = await currencyAccess(req, 'edit');
    const existing = await CurrencyAdjustment.findOne({ _id: req.params.id, orgId });
    if (!existing) return res.status(404).json({ message: 'Not found' });
    return res.status(409).json({ message: 'Posted currency adjustments retain their accounting history. Record a new adjustment to change the valuation.' });

  } catch (error: any) {
    res.status(error.statusCode || 400).json({ message: error.message || 'Bad Request' });
  }
};

export const deleteCurrencyAdjustment = async (req: Request, res: Response) => {
  try {
    const orgId = await currencyAccess(req, 'delete');
    const existing = await CurrencyAdjustment.findOne({ _id: req.params.id, orgId });
    if (!existing) return res.status(404).json({ message: 'Not found' });
    return res.status(409).json({ message: 'Posted currency adjustments retain their accounting history.' });

  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Server Error' });
  }
};

export const reverseCurrencyAdjustment = async (req: Request, res: Response) => {
  try {
    const orgId = await currencyAccess(req, 'delete');
    const actor = await getWorkspaceActor(req, orgId);
    const adjustment = await CurrencyService.reverseCurrencyAdjustment(orgId, String(req.params.id), String(req.body.reason || ''), String(actor?.id || ''));
    res.json(adjustment);
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ message: error.message || 'Currency reversal failed' });
  }
};
