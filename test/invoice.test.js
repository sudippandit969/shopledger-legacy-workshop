const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');
const config = require('../config');

function order(items, coupon = '') {
  const totals = pricing.computeTotals(items, coupon);
  return { id: 1, date: '01/01/2022', customer: 'Example', status: 'completed', items, coupon, ...totals };
}

test('invoice GST and total match checkout for a discounted mixed-slab order', () => {
  const o = order([{ id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 }, { id: 2, name: 'Tea', hsn: '0902', price: 140, qty: 1 }], 'SAVE10');
  const figures = invoice.computeInvoiceFigures(o);
  assert.equal(figures.discount, 78);
  assert.equal(figures.tax, o.tax);
  assert.equal(figures.total, o.total);
  assert.deepEqual(figures.rows.map(row => row.lineTax), o.lines.map(line => line.tax));
});

test('invoice uses the HSN slab and reconciles a rice sale', () => {
  const o = order([{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }]);
  const figures = invoice.computeInvoiceFigures(o);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.tax, 5);
  assert.equal(figures.cgst, 2.5);
  assert.equal(figures.sgst, 2.5);
  assert.equal(figures.total, 105);
  assert.doesNotMatch(invoice.render(o), /Accountant Reconciliation Notice/);
  assert.equal(reports.getGstReconciliation({ orders: [o] }).mismatchCount, 0);
});

test('invoice applies the checkout discount cap and post-discount tax', () => {
  const o = order([{ id: 1, name: 'Rice', hsn: '1006', price: 2000, qty: 1 }], 'SAVE10');
  const figures = invoice.computeInvoiceFigures(o);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 92.5);
  assert.equal(figures.total, 1942.5);
});

test('invoice uses checkout rules for expired and below-minimum coupons', () => {
  const items = [{ id: 1, name: 'Tea', hsn: '0902', price: 100, qty: 1 }];
  assert.equal(invoice.computeInvoiceFigures(order(items, 'DIWALI20')).discount, 0);
  assert.equal(invoice.computeInvoiceFigures(order(items, 'FLAT50')).discount, 0);
});

test('invoice uses checkout rules for zero and fractional GST rates', () => {
  const zero = [{ id: 1, name: 'Item', price: 100, qty: 1, gstRate: 0 }];
  const fractional = [{ id: 2, name: 'Item', price: 100, qty: 1, gstRate: 0.05 }];
  assert.equal(invoice.computeInvoiceFigures(order(zero)).tax, 0);
  assert.equal(invoice.computeInvoiceFigures(order(fractional)).tax, 5);
});

test('matching sale reconciles and cancelled orders are excluded', () => {
  const o = order([{ id: 1, name: 'Tea', hsn: '0902', price: 100, qty: 1 }]);
  const result = reports.getGstReconciliation({ orders: [o, { ...o, id: 2, status: 'cancelled' }] });
  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.rows[0].matched, true);
  assert.doesNotMatch(invoice.render(o), /Accountant Reconciliation Notice/);
});

test('historical differences still produce a reconciliation notice', () => {
  const o = order([{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }]);
  o.total = 118;
  o.tax = 18;
  assert.match(invoice.render(o), /Accountant Reconciliation Notice/);
  assert.equal(reports.getGstReconciliation({ orders: [o] }).mismatchCount, 1);
});

test('CURRENT BEHAVIOUR: changing an HSN rate can change historical invoice figures', () => {
  const o = order([{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }]);
  const original = config.tax.hsnSlabs['1006'];
  try {
    config.tax.hsnSlabs['1006'] = 12;
    assert.equal(invoice.computeInvoiceFigures(o).total, 112);
    assert.equal(o.total, 105);
    assert.match(invoice.render(o), /Accountant Reconciliation Notice/);
  } finally {
    config.tax.hsnSlabs['1006'] = original;
  }
});
