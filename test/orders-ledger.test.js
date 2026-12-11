'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1007, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 505
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first', function () {
  const db = makeDb();
  assert.deepEqual(
    orders.list(db).map(function (order) { return order.date; }),
    ['15/03/2022', '30/01/2022', '28/12/2021']
  );
});

test('CURRENT BEHAVIOUR: orders.list from YYYY-MM-DD includes dates on or after the boundary', function () {
  const db = makeDb();
  assert.deepEqual(
    orders.list(db, { from: '2022-02-01' }).map(function (order) { return order.date; }),
    ['15/03/2022']
  );
});

test('CURRENT BEHAVIOUR: orders.list to YYYY-MM-DD includes dates on or before the boundary', function () {
  const db = makeDb();
  assert.deepEqual(
    orders.list(db, { to: '2022-02-01' }).map(function (order) { return order.date; }),
    ['30/01/2022', '28/12/2021']
  );
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO input to DD/MM/YYYY', function () {
  assert.equal(dates.normalizeDateKey('2022-02-01'), '01/02/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera to ₹732.01', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('CURRENT BEHAVIOUR: string settlement amount is treated as a number', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON string amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement amount is rejected without a ledger entry', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, 0, 'cash', 'zero');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 505);
});

test('CURRENT BEHAVIOUR: negative settlement amount is rejected without a ledger entry', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, -500, 'cash', 'negative');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 505);
});

test('CURRENT BEHAVIOUR: non-numeric settlement amount is rejected without mutation', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, 'abc', 'cash', 'invalid string');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 505);
});

test('CORRECT BEHAVIOUR: order lists sort and filter by calendar date', function () {
  const db = makeDb();

  assert.deepEqual(
    orders.list(db).map(function (order) { return order.date; }),
    ['15/03/2022', '30/01/2022', '28/12/2021']
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-02-01' }).map(function (order) { return order.date; }),
    ['15/03/2022']
  );
  assert.deepEqual(
    orders.list(db, { to: '2022-02-01' }).map(function (order) { return order.date; }),
    ['30/01/2022', '28/12/2021']
  );
});

test('CORRECT BEHAVIOUR: settlement strings become numbers and invalid amounts are rejected', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON string amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  [0, -500, 'abc'].forEach(function (amount) {
    const invalidDb = makeDb();
    const invalidResult = ledger.recordSettlement(invalidDb, 1, amount, 'cash', 'invalid amount');
    assert.equal(invalidResult.ok, false, String(amount));
    assert.equal(invalidDb.customers[0].totalSettled, 1200, String(amount));
    assert.equal(invalidDb.customers[0].balance, 1232.01, String(amount));
    assert.equal(invalidDb.settlements.length, 0, String(amount));
    assert.equal(invalidDb.nextSettlementId, 505, String(amount));
  });
});
