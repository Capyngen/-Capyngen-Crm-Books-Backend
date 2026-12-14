import mongoose, { type ClientSession } from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockSalesOrderBilling } from '../../billing/services/ShipmentInvoiceService';
import SalesOrder from '../../billing/models/SalesOrder';
import Shipment from '../models/Shipment';
import Package from '../models/Package';
import Item, { type IItem } from '../models/Item';
import StockLedger from '../models/StockLedger';
import DeliveryChallan from '../models/DeliveryChallan';
import { currentItemStock, setItemStock } from './WarehouseTransferService';
import { receiptError } from './receiptError';
import type { WarehouseActor } from './RejectedReceiptCustody';
import { consumeInventoryCost } from './InventoryCostService';

const shipped = ['Shipped', 'Delivered'];
const editable = ['shipmentNumber', 'salesOrderId', 'date', 'status', 'carrier', 'trackingNumber', 'trackingUrl',
  'shippingMethod', 'shippingCost', 'weight', 'dimensions', 'deliveryAddress', 'notes', 'items', 'customerName'];

async function deductLine(orgId: string, line: any, shipment: any, actor: WarehouseActor, session: ClientSession) {
  const item: IItem | null = await Item.findOne(scopedIdFilter(String(line.item), orgId)).session(session);
  if (!item || item.type === 'service') throw receiptError('Select a stock item in this workspace');
  if (item.trackingType === 'Serial') throw receiptError('Use the serialized package custody workflow');
  if (item.trackingType === 'Batch') throw receiptError('Use batch allocation before dispatching tracked goods');
  const quantity = Number(line.quantity);
  const stock = currentItemStock(item);
  if (!Number.isFinite(quantity) || quantity <= 0 || currentItemStock(item) < quantity) throw receiptError('Insufficient stock or invalid dispatch quantity for ' + item.name);
  if (!item.warehouseStock?.length && quantity > stock - (Number(item.get('committedStock')) || 0)) throw receiptError('Allocate reserved stock through its package before direct dispatch');
  const locations = (item.warehouseStock || []).filter(balance => balance.stockOnHand > 0 &&
    (!line.warehouseId || String(balance.warehouse) === line.warehouseId) && (!line.bin || balance.bin === line.bin));
  if (item.warehouseStock?.length) {
    if (locations.length !== 1 || locations[0].stockOnHand - (locations[0].committedStock || 0) < quantity) throw receiptError('Select one stock location with enough quantity for ' + item.name);
    const location = locations[0];
    location.stockOnHand -= quantity;
    // Direct dispatch may use only uncommitted stock; a managed package releases its own reservation.
    location.availableStock = Math.max(0, location.stockOnHand - (location.committedStock || 0));
    line.warehouseId = String(location.warehouse);
    line.bin = location.bin;
  }
  setItemStock(item, stock - quantity);
  const cost = await consumeInventoryCost(orgId, String(item._id), {
    key: 'shipment:' + String(shipment._id) + ':' + String(line._id), type: 'Shipment', id: String(shipment._id),
    date: new Date(), actorId: actor.userId || ''
  }, { quantity, physicalStockBefore: stock, salesOrderId: shipment.salesOrderId ? String(shipment.salesOrderId) : undefined }, session);
  await item.save({ session });
  const value = cost.valueMinor / 100, rate = value / quantity;
  await new StockLedger({ orgId, companyId: orgId, itemId: item._id, itemName: item.name, itemSku: item.sku,
    warehouseId: line.warehouseId, fromLocation: { type: 'STORAGE_BIN', code: line.bin || line.warehouseId || 'UNALLOCATED' },
    toLocation: { type: 'CUSTOMER', code: String(shipment.customerId || '') }, bucketFrom: 'ACTIVE_STORAGE_BINS', bucketTo: 'DISPATCHED_COGS',
    quantity, valuationRate: rate, totalValuation: value, costMovementId: cost._id, referenceDocType: 'SHIPMENT',
    referenceDocNumber: shipment.shipmentNumber, actor, timestamp: new Date() }).save({ session });
}

export async function saveStandardShipment(orgId: string, id: string | undefined, input: Record<string, any>, actor: WarehouseActor) {
  return mongoose.connection.transaction(async session => {
    let shipment = id ? await Shipment.findOne(scopedIdFilter(id, orgId)).session(session) : null;
    if (id && !shipment) throw receiptError('Shipment not found', 404);
    if (shipment?.serialCustody) throw receiptError('Use the serialized shipment workflow');
    const previousStatus = shipment?.status;
    if (previousStatus === 'Cancelled') throw receiptError('A cancelled shipment remains in history. Create a new shipment to dispatch goods.');
    const values = Object.fromEntries(editable.filter(field => Object.hasOwn(input, field)).map(field => [field, input[field]]));
    if (shipped.includes(previousStatus || '')) {
      if (Object.keys(values).some(field => !['status', 'notes', 'carrier', 'trackingNumber', 'trackingUrl'].includes(field)) ||
          (values.status && values.status !== previousStatus && !(previousStatus === 'Shipped' && values.status === 'Delivered'))) {
        throw receiptError('Only tracking, notes and delivery confirmation can change after dispatch');
      }
      shipment!.set(values);
      return shipment!.save({ session });
    }
    const shipmentId = shipment?._id || new mongoose.Types.ObjectId();
    if (!shipment) shipment = new Shipment({ _id: shipmentId, orgId, companyId: orgId,
      shipmentNumber: input.shipmentNumber || 'SHP-' + String(shipmentId).slice(-12).toUpperCase(), status: 'Draft' });
    shipment.set(values);
    shipment.set('standardShipmentKey', orgId + ':' + shipment.shipmentNumber);
    if (!Array.isArray(shipment.items) || !shipment.items.length || shipment.items.length > 200) throw receiptError('Add between 1 and 200 shipment lines', 400);
    const seen = new Set<string>();
    for (const line of shipment.items) {
      if (!mongoose.isValidObjectId(line.item) || !Number.isFinite(line.quantity) || line.quantity <= 0 || seen.has(String(line.item))) {
        throw receiptError('Select each stock item once with a positive quantity', 400);
      }
      seen.add(String(line.item));
    }
    if (await Item.countDocuments({ ...buildTenantFilter(orgId), _id: { $in: [...seen] } }).session(session) !== seen.size) {
      throw receiptError('Select stock items belonging to this workspace', 400);
    }
    const packageId = input.packageId || shipment.packageId;
    const packageNumber = input.packageNumber || shipment.packageNumber;
    const pkg = packageId ? await Package.findOne(scopedIdFilter(String(packageId), orgId)).session(session) :
      packageNumber ? await Package.findOne({ ...buildTenantFilter(orgId), packageNumber }).session(session) : null;
    if (packageId && !pkg) throw receiptError('Package not found in this workspace');
    if (pkg?.serialCustody) throw receiptError('Use serialized package dispatch');
    if (pkg && shipment.salesOrderId && pkg.salesOrderId && String(shipment.salesOrderId) !== String(pkg.salesOrderId)) {
      throw receiptError('The package belongs to a different sales order');
    }
    const orderId = shipment.salesOrderId || pkg?.salesOrderId;
    const order = orderId ? await lockSalesOrderBilling(orgId, String(orderId), session) : input.salesOrderNumber
      ? await SalesOrder.findOne({ ...buildTenantFilter(orgId), salesOrderNumber: input.salesOrderNumber }).session(session) : null;
    if ((orderId || input.salesOrderNumber) && !order) throw receiptError('Sales order not found in this workspace');
    if (order) { shipment.salesOrderId = order._id; shipment.customerId = order.customer; }
    if (pkg) { shipment.packageId = String(pkg._id); shipment.packageNumber = pkg.packageNumber; }
    if (shipped.includes(shipment.status)) {
      if (pkg && (pkg.status !== 'Packed' || pkg.items.length !== shipment.items.length || shipment.items.some((line: any) =>
        !pkg.items.some((packed: any) => String(packed.itemId) === String(line.item) && packed.quantity === line.quantity)))) {
        throw receiptError('Dispatch the exact items and quantities from a packed package');
      }
      if (await StockLedger.exists({ ...buildTenantFilter(orgId), referenceDocType: 'SHIPMENT', referenceDocNumber: shipment.shipmentNumber }).session(session)) {
        throw receiptError('Reconcile existing stock movements before dispatching this legacy shipment');
      }
      if (order && (['Draft', 'Cancelled', 'Closed'].includes(order.status) || ['Pending', 'Rejected'].includes(order.approvalStatus || ''))) {
        throw receiptError('Dispatch requires an approved open sales order');
      }
      if (order && await DeliveryChallan.exists({ ...buildTenantFilter(orgId), salesOrderId: order._id, status: 'Delivered' }).session(session)) {
        throw receiptError('Reconcile the delivery challan stock movement before creating another dispatch');
      }
      const prior = order ? await Shipment.find({ ...buildTenantFilter(orgId), salesOrderId: order._id,
        _id: { $ne: shipment._id }, status: { $in: shipped } }).select('items').session(session) : [];
      for (const line of shipment.items) {
        if (order) {
          const ordered = order.items.filter(entry => String(entry.item) === String(line.item)).reduce((sum, entry) => sum + entry.quantity, 0);
          const dispatched = prior.flatMap(record => record.items).filter(entry => String(entry.item) === String(line.item))
            .reduce((sum, entry) => sum + entry.quantity, 0);
          if (dispatched + line.quantity > ordered + 1e-9) throw receiptError('Dispatch quantity exceeds the remaining sales order quantity');
        }
        await deductLine(orgId, line, shipment, actor, session);
      }
      if (pkg) {
        if (pkg.status === 'Shipped' || pkg.shipmentId) throw receiptError('This package has already been dispatched');
        pkg.status = 'Shipped'; pkg.shipmentId = String(shipment._id);
        await pkg.save({ session });
      }
      if (order) {
        const all = [...prior.flatMap(record => record.items), ...shipment.items];
        order.fulfillmentStatus = order.items.every(line => all.filter(entry => String(entry.item) === String(line.item))
          .reduce((sum, entry) => sum + entry.quantity, 0) >= line.quantity) ? 'Fulfilled' : 'PartiallyFulfilled';
        await order.save({ session });
      }
    }
    return shipment.save({ session });
  });
}
