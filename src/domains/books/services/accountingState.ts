import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';

const schema = new mongoose.Schema({ orgId: { type: String, required: true }, revision: { type: Number, default: 0 } });
const AccountingState = mongoose.models.AccountingState || mongoose.model('AccountingState', schema);

export async function lockAccountingState(orgId: string, session: ClientSession) {
  const id = new mongoose.Types.ObjectId(createHash('sha256').update('accounting-state:' + orgId).digest('hex').slice(0, 24));
  await AccountingState.findOneAndUpdate({ _id: id, orgId }, { $inc: { revision: 1 }, $setOnInsert: { orgId } },
    { session, upsert: true, returnDocument: 'after' });
}
