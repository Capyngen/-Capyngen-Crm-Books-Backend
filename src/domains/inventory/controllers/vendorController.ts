import { requestContext } from '../../../context';
import { saveVendorMaster, archiveVendorMaster, archiveVendorBatch, vendorAccess } from '../services/VendorMasterService';
import { getPagination, paginationMeta } from '../../../core/http/apiResponse';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { LedgerService } from '../../books/services/ledgerService';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Vendor from '../models/Vendor';
import Bill from '../models/Bill';
import PurchaseOrder from '../models/PurchaseOrder';
import PaymentMade from '../../books/models/PaymentMade';
import VendorCredit from '../models/VendorCredit';
import { CurrencyService } from '../../books/services/currencyService';
import ExchangeRate from '../../books/models/ExchangeRate';
import VendorReview from '../models/VendorReview';
import { vendorDocumentBalances } from '../services/VendorBalances';
import { getVendorPayableStatement } from '../services/VendorStatementService';

export const getVendorConfiguration = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, capabilities } = await vendorAccess(req, 'configure');
    const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
    const currencies = await ExchangeRate.distinct('currency', { orgId });
    res.json({ success: true, data: { baseCurrency, currencies: [...new Set([baseCurrency, ...currencies.filter(value => /^[A-Z]{3}$/.test(value))])], capabilities } });
  } catch (error) { next(error); }
};

// @desc    Create new Vendor
// @route   POST /api/v1/books/sales/Vendors
export const createVendor = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await vendorAccess(req, 'create');
    const source = /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
    const doc = await saveVendorMaster(orgId, undefined, req.body, actor.id, source);
    res.status(201).json({ success: true, data: doc });
  } catch (error) {
    next(error);
  }
};

import { buildTenantFilter } from '../../../core/utils/tenantFilter';

// @desc    Get all Vendors
// @route   GET /api/v1/books/sales/Vendors
export const getVendors = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { capabilities } = await vendorAccess(req, 'view');
    const tenantFilter = buildTenantFilter(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [docs, total] = await Promise.all([
      Vendor.find({ ...tenantFilter, deletedAt: { $exists: false } }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      Vendor.countDocuments({ ...tenantFilter, deletedAt: { $exists: false } })
    ]);
    const ids = docs.map(vendor => vendor._id);
    const [openBills, vendorCredits] = await Promise.all([
      Bill.find({ ...tenantFilter, vendorId: { $in: ids }, status: { $nin: ['Draft', 'Void', 'Paid'] } }).select('vendorId currency balanceDue').lean(),
      VendorCredit.find({ ...tenantFilter, vendorId: { $in: ids }, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('vendorId currency remainingCredits').lean()
    ]);

    const position = vendorDocumentBalances(openBills, vendorCredits);
    const enriched = docs.map(vendor => ({ ...vendor, ...(capabilities.statement ? position(String(vendor._id), vendor.currency) : { financialSummaryRestricted: true, payables: null, outstandingPayable: null, unusedCredits: null, openingBalance: null }) }));

    res.status(200).json({ success: true, data: enriched, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single Vendor
// @route   GET /api/v1/books/sales/Vendors/:id
export const getVendorById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { capabilities } = await vendorAccess(req, 'view');
    const tenantFilter = buildTenantFilter(req);
    const filter = Object.keys(tenantFilter).length > 0 
      ? { _id: req.params.id, ...tenantFilter }
      : { _id: req.params.id };
    const doc = await Vendor.findOne(filter).lean();
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }
    const [openBills, vendorCredits, reviews] = await Promise.all([
      Bill.find({ ...tenantFilter, vendorId: doc._id, status: { $nin: ['Draft', 'Void', 'Paid'] } }).select('vendorId currency balanceDue').lean(),
      VendorCredit.find({ ...tenantFilter, vendorId: doc._id, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('vendorId currency remainingCredits').lean(),
      VendorReview.find({ vendorId: doc._id, ...tenantFilter }).sort({ createdAt: -1, _id: -1 }).limit(20).lean()
    ]);
    const position = vendorDocumentBalances(openBills, vendorCredits)(String(doc._id), doc.currency);
    res.status(200).json({
      success: true,
      data: {
        ...doc, capabilities, reviews,
        allowedOnboardingTransitions: doc.deletedAt ? [] : vendorNextStatuses(doc.onboardingStatus || 'Draft').filter(status => ['Approved', 'Rejected'].includes(status) ? capabilities.approve : capabilities.edit),
        ...(capabilities.statement ? position : { financialSummaryRestricted: true, payables: null, outstandingPayable: null, unusedCredits: null, openingBalance: null })
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Vendor
// @route   PUT /api/v1/books/sales/Vendors/:id
export const updateVendor = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await vendorAccess(req, 'edit');
    const doc = await saveVendorMaster(orgId, String(req.params.id), req.body, actor.id, 'system');
    res.json({ success: true, data: doc });
  } catch (error) { next(error); }
};

import { VendorOnboardingService, vendorNextStatuses } from '../services/VendorOnboardingService';

export const updateVendorOnboarding = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await vendorAccess(req, ['Approved', 'Rejected'].includes(req.body.status) ? 'approve' : 'edit');
    const vendor = await VendorOnboardingService.updateOnboardingStatus(orgId, String(req.params.id), req.body.status, actor.id, req.body.notes);
    res.json({ success: true, data: vendor });
  } catch (error) { next(error); }
};

export const reviewVendor = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await vendorAccess(req, 'edit');
    const result = await VendorOnboardingService.submitVendorRating(orgId, String(req.params.id), req.body, actor.id);
    res.status(201).json({ success: true, data: result });
  } catch (error) { next(error); }
};

export const bulkArchiveVendors = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await vendorAccess(req, 'delete');
    res.json({ success: true, data: await archiveVendorBatch(orgId, req.body.ids, actor.id) });
  } catch (error) { next(error); }
};

export const deleteVendor = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await vendorAccess(req, 'delete');
    const vendor = await archiveVendorMaster(orgId, String(req.params.id), actor.id);
    res.json({ success: true, data: vendor, message: 'Vendor archived; transaction history is retained.' });
  } catch (error) { next(error); }
};

export const getVendorTransactions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await vendorAccess(req, 'view');
    const vendorId = String(req.params.id || "");
    const vendor = await Vendor.findOne({ _id: vendorId, ...buildTenantFilter(req) }).lean();
    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    const vendorFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { vendorId: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendorId: new mongoose.Types.ObjectId(vendorId) }] : []),
        { vendor: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendor: new mongoose.Types.ObjectId(vendorId) }] : []),
        { 'vendor._id': vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ 'vendor._id': new mongoose.Types.ObjectId(vendorId) }] : [])
      ]
    }] };

    const [bills, purchaseOrders, paymentsMade, vendorCredits] = await Promise.all([
      related.bills ? Bill.find(vendorFilter).sort({ billDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.purchaseOrders ? PurchaseOrder.find(vendorFilter).sort({ orderDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.paymentsMade ? PaymentMade.find(vendorFilter).sort({ paymentDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.vendorCredits ? VendorCredit.find(vendorFilter).sort({ creditDate: -1, createdAt: -1 }).lean() : Promise.resolve([])
    ]);

    res.status(200).json({
      success: true,
      data: {
        bills,
        purchaseOrders,
        paymentsMade,
        vendorCredits, restrictedSections: Object.entries(related).filter(([, allowed]) => !allowed).map(([key]) => key)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getVendorStatement = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await vendorAccess(req, 'statement');
    res.json({ success: true, data: await getVendorPayableStatement(orgId, String(req.params.id), req.query) });
  } catch (error) { next(error); }
};

export const getVendorActivity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await vendorAccess(req, 'view');
    const vendorId = String(req.params.id || "");
    const vendor = await Vendor.findOne({ _id: vendorId, ...buildTenantFilter(req) }).lean();
    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    const vendorFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { vendorId: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendorId: new mongoose.Types.ObjectId(vendorId) }] : []),
        { vendor: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendor: new mongoose.Types.ObjectId(vendorId) }] : []),
        { 'vendor._id': vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ 'vendor._id': new mongoose.Types.ObjectId(vendorId) }] : [])
      ]
    }] };

    const [bills, purchaseOrders, payments, credits] = await Promise.all([
      related.bills ? Bill.find(vendorFilter).sort({ createdAt: -1, billDate: -1 }).limit(20).lean() : Promise.resolve([]),
      related.purchaseOrders ? PurchaseOrder.find(vendorFilter).sort({ createdAt: -1, orderDate: -1 }).limit(10).lean() : Promise.resolve([]),
      related.paymentsMade ? PaymentMade.find(vendorFilter).sort({ createdAt: -1, paymentDate: -1 }).limit(20).lean() : Promise.resolve([]),
      related.vendorCredits ? VendorCredit.find(vendorFilter).sort({ createdAt: -1, creditDate: -1 }).limit(10).lean() : Promise.resolve([])
    ]);

    const activityList: any[] = [];

    // 1. Initial Onboarding Event
    activityList.push({
      id: `act-vnd-create-${vendor._id}`,
      action: 'Vendor Onboarded',
      type: 'create',
      title: 'Vendor Profile Registered',
      description: `Vendor "${vendor.displayName || vendor.companyName}" was onboarded into Supply Chain master.`,
      actorName: (vendor as any).createdByName || vendor.createdBy || 'Not recorded',
      role: 'Procurement',
      timestamp: vendor.createdAt || new Date(),
      date: vendor.createdAt || new Date(),
      status: vendor.status || 'Active'
    });

    // 2. Bills
    bills.forEach(b => {
      activityList.push({
        id: `act-bill-${b._id}`,
        action: 'Bill Received',
        type: 'bill',
        title: `Bill #${b.billNumber} Logged`,
        description: `Payable: ₹${Number(b.totalAmount || (b as any).total || 0).toLocaleString('en-IN')}`,
        referenceId: b._id,
        referenceNumber: b.billNumber,
        actorName: String(b.createdBy || 'Not recorded'),
        timestamp: b.createdAt || b.billDate,
        date: b.billDate || b.createdAt,
        status: b.status
      });
    });

    // 3. Purchase Orders
    purchaseOrders.forEach(po => {
      activityList.push({
        id: `act-po-${po._id}`,
        action: 'Purchase Order Issued',
        type: 'purchase_order',
        title: `PO #${po.purchaseOrderNumber || (po as any).poNumber} Issued`,
        description: `Committed value: ₹${Number(po.totalAmount || (po as any).total || 0).toLocaleString('en-IN')}`,
        referenceId: po._id,
        referenceNumber: po.purchaseOrderNumber || (po as any).poNumber,
        actorName: String(po.createdBy || 'Not recorded'),
        timestamp: po.createdAt || po.orderDate,
        date: po.orderDate || po.createdAt,
        status: po.status
      });
    });

    // 4. Payments Made
    payments.forEach(pmt => {
      activityList.push({
        id: `act-pmt-${pmt._id}`,
        action: 'Payment Disbursed',
        type: 'payment',
        title: `Disbursement #${pmt.paymentNumber}`,
        description: `Paid ₹${(pmt.amount || 0).toLocaleString('en-IN')} via ${pmt.paidThrough || pmt.paymentMode || 'Bank'}`,
        referenceId: pmt._id,
        referenceNumber: pmt.paymentNumber,
        actorName: String((pmt as any).createdBy || 'Not recorded'),
        timestamp: pmt.createdAt || pmt.paymentDate,
        date: pmt.paymentDate || pmt.createdAt,
        status: pmt.status || 'Not recorded'
      });
    });

    activityList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.status(200).json({
      success: true,
      data: activityList,
      timeline: activityList,
      count: activityList.length
    });
  } catch (error) {
    next(error);
  }
};

export const getVendorBills = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await vendorAccess(req, 'view');
    if (!related.bills) return res.status(403).json({ success: false, message: 'The related vendor document permission is required' });
    const vendorId = String(req.params.id || "");
    if (!await Vendor.exists({ _id: vendorId, ...buildTenantFilter(req) })) return res.status(404).json({ success: false, message: 'Vendor not found' });
    const vendorFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { vendorId: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendorId: new mongoose.Types.ObjectId(vendorId) }] : []),
        { vendor: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendor: new mongoose.Types.ObjectId(vendorId) }] : [])
      ]
    }] };
    const bills = await Bill.find(vendorFilter).sort({ billDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: bills.length, data: bills });
  } catch (error) { next(error); }
};

export const getVendorPurchaseOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await vendorAccess(req, 'view');
    if (!related.purchaseOrders) return res.status(403).json({ success: false, message: 'The related vendor document permission is required' });
    const vendorId = String(req.params.id || "");
    if (!await Vendor.exists({ _id: vendorId, ...buildTenantFilter(req) })) return res.status(404).json({ success: false, message: 'Vendor not found' });
    const vendorFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { vendorId: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendorId: new mongoose.Types.ObjectId(vendorId) }] : []),
        { vendor: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendor: new mongoose.Types.ObjectId(vendorId) }] : [])
      ]
    }] };
    const pos = await PurchaseOrder.find(vendorFilter).sort({ orderDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: pos.length, data: pos });
  } catch (error) { next(error); }
};

export const getVendorPayments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await vendorAccess(req, 'view');
    if (!related.paymentsMade) return res.status(403).json({ success: false, message: 'The related vendor document permission is required' });
    const vendorId = String(req.params.id || "");
    if (!await Vendor.exists({ _id: vendorId, ...buildTenantFilter(req) })) return res.status(404).json({ success: false, message: 'Vendor not found' });
    const vendorFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { vendorId: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendorId: new mongoose.Types.ObjectId(vendorId) }] : []),
        { vendor: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendor: new mongoose.Types.ObjectId(vendorId) }] : [])
      ]
    }] };
    const pmts = await PaymentMade.find(vendorFilter).sort({ paymentDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: pmts.length, data: pmts });
  } catch (error) { next(error); }
};

export const getVendorCredits = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await vendorAccess(req, 'view');
    if (!related.vendorCredits) return res.status(403).json({ success: false, message: 'The related vendor document permission is required' });
    const vendorId = String(req.params.id || "");
    if (!await Vendor.exists({ _id: vendorId, ...buildTenantFilter(req) })) return res.status(404).json({ success: false, message: 'Vendor not found' });
    const vendorFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { vendorId: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendorId: new mongoose.Types.ObjectId(vendorId) }] : []),
        { vendor: vendorId },
        ...(mongoose.isValidObjectId(vendorId) ? [{ vendor: new mongoose.Types.ObjectId(vendorId) }] : [])
      ]
    }] };
    const credits = await VendorCredit.find(vendorFilter).sort({ creditDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: credits.length, data: credits });
  } catch (error) { next(error); }
};

