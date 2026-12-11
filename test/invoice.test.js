'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, price, qty, hsn) {
  return { id, name, price, qty, hsn, gstRate: null };
}

function calculate(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses HSN 5% and 12% rates', function () {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      item(2, 'Toor Dal', 165, 2, '0713'),
      item(6, 'Ghee', 450, 1, '0405')
    ]
  };
  const result = calculate(order);

  assert.deepEqual(result.invoice.rows.map(function (row) { return row.gstPercent; }), [5, 12]);
  assert.deepEqual(result.invoice.rows.map(function (row) { return row.lineTax; }), [16.5, 54]);
  assert.equal(result.invoice.subtotal, 780);
  assert.equal(result.invoice.discount, 0);
  assert.equal(result.invoice.tax, 70.5);
  assert.equal(result.invoice.total, 850.5);
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { subtotal: 780, discount: 0, tax: 70.5, total: 850.5 }
  );
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 to the 5% HSN lines before tax', function () {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      item(1, 'Rice', 640, 1, '1006'),
      item(4, 'Sunflower Oil', 190, 2, '1512')
    ]
  };
  const result = calculate(order);

  assert.deepEqual(result.invoice.rows.map(function (row) { return row.gstPercent; }), [5, 5]);
  assert.deepEqual(result.invoice.rows.map(function (row) { return row.lineTax; }), [28.8, 17.1]);
  assert.equal(result.invoice.subtotal, 1020);
  assert.equal(result.invoice.discount, 102);
  assert.equal(result.invoice.tax, 45.9);
  assert.equal(result.invoice.total, 963.9);
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  );
});

test('CURRENT BEHAVIOUR: #1004 invoice honors SAVE10 cap on ₹2,240 before tax', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [item(5, 'Groundnut Oil', 1120, 2, '1508')]
  };
  const result = calculate(order);

  assert.equal(result.invoice.subtotal, 2240);
  assert.deepEqual(result.invoice.rows.map(function (row) { return row.gstPercent; }), [5]);
  assert.equal(result.invoice.discount, 150);
  assert.equal(result.invoice.tax, 104.5);
  assert.equal(result.invoice.total, 2194.5);
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  );
});

test('CURRENT BEHAVIOUR: #1008 all-18% lines without a coupon agree with checkout', function () {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      item(8, 'Tea', 140, 1, '0902'),
      item(12, 'Sherbet', 180, 2, '2106')
    ]
  };
  const result = calculate(order);

  assert.deepEqual(result.invoice.rows.map(function (row) { return row.gstPercent; }), [18, 18]);
  assert.equal(result.invoice.subtotal, 500);
  assert.equal(result.invoice.discount, 0);
  assert.equal(result.invoice.tax, 90);
  assert.equal(result.invoice.total, 590);
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { subtotal: 500, discount: 0, tax: 90, total: 590 }
  );
});

test('invoice matches checkout HSN rates, capped coupon, and totals', function () {
  const cases = [
    {
      label: '#1001',
      order: { id: 1001, coupon: '', items: [
        item(2, 'Toor Dal', 165, 2, '0713'),
        item(6, 'Ghee', 450, 1, '0405')
      ] },
      rates: [5, 12],
      expected: { subtotal: 780, discount: 0, tax: 70.5, total: 850.5 }
    },
    {
      label: '#1002',
      order: { id: 1002, coupon: 'SAVE10', items: [
        item(1, 'Rice', 640, 1, '1006'),
        item(4, 'Sunflower Oil', 190, 2, '1512')
      ] },
      rates: [5, 5],
      expected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
    },
    {
      label: '#1004',
      order: { id: 1004, coupon: 'SAVE10', items: [
        item(5, 'Groundnut Oil', 1120, 2, '1508')
      ] },
      rates: [5],
      expected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
    },
    {
      label: '#1008',
      order: { id: 1008, coupon: '', items: [
        item(8, 'Tea', 140, 1, '0902'),
        item(12, 'Sherbet', 180, 2, '2106')
      ] },
      rates: [18, 18],
      expected: { subtotal: 500, discount: 0, tax: 90, total: 590 }
    }
  ];

  cases.forEach(function (scenario) {
    const invoiceResult = invoice.computeInvoiceFigures(scenario.order);
    const checkoutResult = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const invoiceTotals = {
      subtotal: invoiceResult.subtotal,
      discount: invoiceResult.discount,
      tax: invoiceResult.tax,
      total: invoiceResult.total
    };

    assert.deepEqual(invoiceResult.rows.map(function (row) { return row.gstPercent; }), scenario.rates, scenario.label + ' HSN rates');
    assert.deepEqual(invoiceResult.rows.map(function (row) { return row.lineTax; }), checkoutResult.lines.map(function (line) { return line.tax; }), scenario.label + ' line GST');
    assert.deepEqual(invoiceTotals, scenario.expected, scenario.label + ' invoice totals');
    assert.deepEqual(
      { subtotal: checkoutResult.subtotal, discount: checkoutResult.discount, tax: checkoutResult.tax, total: checkoutResult.total },
      scenario.expected,
      scenario.label + ' checkout reference totals'
    );
  });
});
