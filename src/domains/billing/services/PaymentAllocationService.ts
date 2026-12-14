import { allocateCustomerCredit } from './CustomerCreditSettlement';

export class PaymentAllocationService {
  static async autoAllocateCreditNote(orgId: string, creditNoteId: string) {
    return allocateCustomerCredit(orgId, creditNoteId);
  }
}
