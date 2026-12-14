import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Request, Response } from 'express';
import { apiContract } from '../core/middlewares/apiContract';

function wrap(statusCode: number, body: unknown, query: Record<string, string> = {}) {
  let result: unknown;
  const res = { statusCode, json: (value: unknown) => { result = value; } } as unknown as Response;
  apiContract({ query } as Request, res, () => {});
  res.json(body);
  return result;
}

test('a database page keeps its existing rows and total count', () => {
  const meta = { page: 2, limit: 2, totalCount: 5, totalPages: 3 };
  assert.deepEqual(wrap(200, { data: ['row 3', 'row 4'], meta }, { page: '2', limit: '2' }), {
    success: true,
    message: 'Request successful',
    data: ['row 3', 'row 4'],
    meta
  });
});

test('an unpaged list is still paged by the contract', () => {
  assert.deepEqual(wrap(200, ['a', 'b', 'c'], { page: '2', limit: '2' }), {
    success: true,
    message: 'Request successful',
    data: ['c'],
    meta: { page: 2, limit: 2, totalCount: 3, totalPages: 2 }
  });
});

test('an HTTP error stays an error when the body omits the success flag', () => {
  assert.deepEqual(wrap(404, { message: 'Record not found' }), {
    success: false,
    message: 'Record not found',
    data: null
  });
});
