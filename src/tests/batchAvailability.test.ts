import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isBatchAvailable, planBatchesFEFO } from '../domains/inventory/services/batchAvailability';

test('batch selection excludes quarantined, expired and invalid-expiry stock', () => {
  const date = new Date('2026-12-12T12:00:00Z');
  assert.equal(isBatchAvailable({ status: 'Active', expiryDate: '2026-12-12' }, date), true);
  assert.equal(isBatchAvailable({ status: 'Active', expiryDate: '2026-12-11' }, date), false);
  assert.equal(isBatchAvailable({ status: 'Quarantine', expiryDate: '2027-01-01' }, date), false);
  assert.equal(isBatchAvailable({ status: 'Active', expiryDate: 'invalid-date' }, date), false);
  assert.equal(isBatchAvailable({ status: 'Active' }, date), true);
});


test('FEFO plans split quantities without consuming quarantined, expired or reserved stock', () => {
  const now = new Date('2026-12-12T12:00:00Z');
  const batches = [
    { batchNo: 'UNDATED', quantity: 5, warehouse: 'W', bin: 'A', status: 'Active' },
    { batchNo: 'LATER', expiryDate: '2027-01-02', quantity: 4, warehouse: 'W', bin: 'A', status: 'Active' },
    { batchNo: 'FIRST', expiryDate: '2026-12-12', quantity: 3, committedQuantity: 1, warehouse: 'W', bin: 'A', status: 'Active' },
    { batchNo: 'OTHER-WH', expiryDate: '2026-12-12', quantity: 100, warehouse: 'OTHER', bin: 'A', status: 'Active' },
    { batchNo: 'HELD', expiryDate: '2026-12-12', quantity: 100, warehouse: 'W', bin: 'A', status: 'Quarantine' },
    { batchNo: 'EXPIRED', expiryDate: '2026-12-11', quantity: 100, warehouse: 'W', bin: 'A', status: 'Active' }
  ];
  assert.deepEqual(planBatchesFEFO(batches, 'W', 'A', 7, undefined, now).map(line => [line.batch.batchNo, line.quantity]), [['FIRST', 2], ['LATER', 4], ['UNDATED', 1]]);
  assert.equal(batches[2].quantity, 3);
  assert.throws(() => planBatchesFEFO(batches, 'W', 'A', 12, undefined, now), /Insufficient/);
  assert.throws(() => planBatchesFEFO(batches, 'W', 'A', 1, 'EXPIRED', now), /active batch/);
});
