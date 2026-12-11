'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: inventory.check permits a quantity equal to sellable stock', function () {
  const products = [{ id: 7, name: 'Tea', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities above sellable stock', function () {
  const products = [{ id: 7, name: 'Tea', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 2 }]), {
    ok: false,
    msg: 'Tea is out of stock (1 sellable available)'
  });
  assert.equal(inventory.check(products, [
    { id: 7, qty: 1 },
    { id: 7, qty: 1 }
  ]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check allows zero quantity when one unit is sellable', function () {
  const products = [{ id: 7, name: 'Tea', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check permits the last unreserved unit', function () {
  const products = [{ id: 7, name: 'Tea', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock exactly once', function () {
  const product = { id: 7, sku: 'TEA-7', name: 'Tea', hsn: '0902', price: 120, stock: 5, reserved: 2 };
  const item = { id: 7, sku: 'TEA-7', name: 'Tea', hsn: '0902', price: 120, qty: 2 };
  const db = {
    products: [product],
    orders: [{ id: 88, status: 'pending', paymentMode: 'cash', items: [item], total: 240 }]
  };
  const before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const result = orders.cancel(db, 88, 'customer changed mind');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, before);
  assert.equal(orders.cancel(db, 88, 'repeat').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, before);
});

test('CORRECT BEHAVIOUR: inventory.check allows exactly sellable stock but rejects more', function () {
  const products = [{ id: 7, name: 'Tea', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 2 }]), {
    ok: false,
    msg: 'Tea is out of stock (1 sellable available)'
  });
});

test('CORRECT BEHAVIOUR: cancelling a reserved pending order restores stock exactly once', function () {
  const product = { id: 7, sku: 'TEA-7', name: 'Tea', hsn: '0902', price: 120, stock: 5, reserved: 2 };
  const item = { id: 7, sku: 'TEA-7', name: 'Tea', hsn: '0902', price: 120, qty: 2 };
  const db = {
    products: [product],
    orders: [{ id: 88, status: 'pending', paymentMode: 'cash', items: [item], total: 240 }]
  };

  inventory.reserve(db.products, [item]);
  assert.equal(product.stock, 3);
  assert.equal(product.reserved, 2);
  assert.equal(orders.cancel(db, 88, 'customer changed mind').ok, true);
  assert.equal(product.stock, 5);
  assert.equal(product.reserved, 2);
  assert.deepEqual(orders.cancel(db, 88, 'repeat').ok, false);
  assert.equal(product.stock, 5);
  assert.equal(product.reserved, 2);
});
