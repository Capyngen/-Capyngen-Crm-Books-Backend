import { eventBus, EVENTS } from '../../../core/events/eventBus';
import Item from '../../inventory/models/Item';

// When a Delivery Challan is created, stock leaves the warehouse
(eventBus as any).on(EVENTS.DELIVERY_CHALLAN_CREATED, async (payload: { challan: any, companyId: string }) => {
  const { challan } = payload;
  if (!challan.items) return;

  for (const line of challan.items) {
    if (line.item) {
      await Item.findByIdAndUpdate(line.item, {
        $inc: { currentStock: -line.quantity }
      });
    }
  }
});

// When a direct Vendor Bill (not converted from a PO) is created, stock enters the warehouse
(eventBus as any).on(EVENTS.BILL_CREATED, async (payload: { bill: any, companyId: string }) => {
  const { bill } = payload;
  if (!bill || bill.purchaseOrderId) return;
  const lines = bill.items || bill.lineItems || [];

  for (const line of lines) {
    const itemId = line.item || line.itemId;
    const qty = Number(line.quantity || 0);
    if (itemId && qty > 0) {
      await Item.findByIdAndUpdate(itemId, {
        $inc: { currentStock: qty, stockOnHand: qty, stock: qty, stockQuantity: qty }
      });
    }
  }
});
