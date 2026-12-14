import { mock } from 'node:test';
import https from 'node:https';
import { EventEmitter } from 'node:events';

/** Replaces only the Superadmin entitlement answer; restore with mock.restoreAll(). */
export function superadminAnswers(orgId: string, features: string[]) {
  mock.method(https, 'get', (url: string, _options: unknown, done: (response: EventEmitter) => void) => {
    const product = new URL(url).searchParams.get('product');
    const body = { data: { company: { id: orgId }, entitled: true, products: ['accounts', 'billing', 'inventory'], product, subscription: { locked: false }, modules: [], features } };
    const response = Object.assign(new EventEmitter(), { statusCode: 200 });
    setImmediate(() => { done(response); response.emit('data', JSON.stringify(body)); response.emit('end'); });
    return Object.assign(new EventEmitter(), { destroy() {} });
  });
}
