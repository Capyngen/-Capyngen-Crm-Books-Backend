import mongoose, { type ClientSession } from 'mongoose';
import Item, { type IItem } from '../models/Item';
import InboundSerial from '../models/InboundSerial';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { receiptError } from './receiptError';

export function serialKey(serial: string) {
  return serial.trim().toUpperCase();
}

export function readSerialNumbers(value: unknown) {
  if (!Array.isArray(value)) throw receiptError('Enter serial numbers for this line', 400);
  const used = new Set<string>();
  return value.map(entry => {
    const serial = typeof entry === 'string' ? entry.trim() : '';
    if (!serial || serial.length > 120 || /[\u0000-\u001f\u007f]/.test(serial)) {
      throw receiptError('Each serial number must contain 1 to 120 printable characters', 400);
    }
    const key = serialKey(serial);
    if (used.has(key)) throw receiptError('Duplicate serial number: ' + serial, 400);
    used.add(key);
    return serial;
  });
}

export function selectReceiptSerials(input: unknown, expectedCount: number, allowed: string[], message: string) {
  const selected = readSerialNumbers(input);
  if (!Number.isSafeInteger(expectedCount) || selected.length !== expectedCount) {
    throw receiptError('Select exactly one serial number per unit', 400);
  }
  const available = new Map(allowed.map(serial => [serialKey(serial), serial]));
  return selected.map(serial => {
    const match = available.get(serialKey(serial));
    if (!match) throw receiptError(message + ': ' + serial);
    return match;
  });
}

interface SerialLine {
  lineId: string;
  itemId: string;
  name: string;
  serialNumbers?: string[];
}

export async function reserveReceivedSerials(orgId: string, receiptId: string, lines: SerialLine[], session: ClientSession) {
  const byItem = new Map<string, SerialLine[]>();
  for (const line of lines) {
    if (!line.serialNumbers?.length) continue;
    const existing = byItem.get(line.itemId) || [];
    existing.push(line);
    byItem.set(line.itemId, existing);
  }

  for (const itemId of [...byItem.keys()].sort()) {
    const item = await Item.findOneAndUpdate(
      { ...scopedIdFilter(itemId, orgId), trackingType: 'Serial' },
      { $inc: { receivingSerialRevision: 1 } },
      { session, returnDocument: 'after' }
    ).select('serialNumbers');
    if (!item) throw receiptError('The item serial tracking configuration changed. Refresh the purchase order.');

    const selected = byItem.get(itemId)!;
    const inInventory = new Set<string>();
    for (const entry of item.serialNumbers || []) {
      if (typeof entry?.serialNo === 'string') inInventory.add(serialKey(entry.serialNo));
    }
    const incoming = new Set<string>();
    const claims = selected.flatMap(line => line.serialNumbers!.map(serialNo => {
      const key = serialKey(serialNo);
      if (incoming.has(key)) throw receiptError('The same item serial appears on more than one receipt line: ' + serialNo);
      if (inInventory.has(key)) throw receiptError('This serial already exists for ' + line.name + ': ' + serialNo);
      incoming.add(key);
      return { orgId, itemId, serialKey: key, serialNo, purchaseReceiveId: receiptId, receiptLineId: line.lineId, status: 'Pending Inspection' };
    }));
    const duplicate = await InboundSerial.findOne({ orgId, itemId, serialKey: { $in: [...incoming] } }).session(session);
    if (duplicate) throw receiptError('This serial is already registered for the item: ' + duplicate.serialNo);
    await InboundSerial.insertMany(claims, { session });
  }
}

function receiptSerialFilter(orgId: string, receiptId: string, lineId: string, serials: string[]) {
  return { orgId, purchaseReceiveId: receiptId, receiptLineId: lineId, serialKey: { $in: serials.map(serialKey) } };
}

export async function updateReceiptSerialStatus(orgId: string, receiptId: string, lineId: string, serials: string[],
  previous: 'Pending Inspection' | 'Accepted', status: 'Accepted' | 'Rejected' | 'Stored', session: ClientSession) {
  if (!serials.length) return;
  const result = await InboundSerial.updateMany(
    { ...receiptSerialFilter(orgId, receiptId, lineId, serials), status: previous },
    { $set: { status } }, { session }
  );
  if (result.matchedCount !== serials.length) throw receiptError('The GRN serial custody record does not match this operation');
}

export async function releaseRejectedSerials(orgId: string, receiptId: string, lineId: string, serials: string[], session: ClientSession) {
  if (!serials.length) return;
  const result = await InboundSerial.deleteMany(
    { ...receiptSerialFilter(orgId, receiptId, lineId, serials), status: 'Rejected' }, { session }
  );
  if (result.deletedCount !== serials.length) throw receiptError('The rejected serials do not match the GRN custody record');
}

export function addSerialsToItem(item: IItem, serials: string[], warehouse: string, bin: string, now: Date) {
  item.serialNumbers ??= [];
  const existing = new Set(item.serialNumbers.filter(line => typeof line?.serialNo === 'string').map(line => serialKey(line.serialNo)));
  for (const serialNo of serials) {
    if (existing.has(serialKey(serialNo))) throw receiptError('The serial is already recorded on the item: ' + serialNo);
    item.serialNumbers.push({ serialNo, warehouse, bin, status: 'Available', addedDate: now.toISOString().slice(0, 10) });
  }
}
