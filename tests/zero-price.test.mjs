import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../src/modules/client/utils/zero-price.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exports = {};
runInNewContext(compiled, { exports });
const { isZeroAmount, moneyAmount, isPaidPayment, cartLineAmounts, ZERO_PRICE_PAYMENT_METHOD } = exports;

test('zero amounts stay zero and blank values stay unknown', () => {
  for (const value of [0, 0.0, '0', '0.00', ' 0.00 ']) {
    assert.equal(isZeroAmount(value), true, String(value));
    assert.equal(moneyAmount(value), 0);
  }
  for (const value of [null, undefined, '', '   ', 'NaN', Number.NaN, false, true, [], {}]) {
    assert.equal(isZeroAmount(value), false);
    assert.equal(moneyAmount(value), null);
  }
  assert.equal(isZeroAmount(-1), false);
  assert.equal(isZeroAmount(105), false);
});

test('a free cart line does not fall back to the catalog sale price', () => {
  const line = cartLineAmounts({
    salePrice: 100,
    amountWithoutTax: 100,
    amountWithTax: 0,
    originalPrice: 120,
  }, 0.05);
  assert.equal(line.unitPrice, 0);
  assert.equal(line.priceWithTax, 0);
  assert.equal(line.originalPrice, 120);
});

test('a charged cart line keeps the backend tax-inclusive amount', () => {
  const line = cartLineAmounts({
    salePrice: 100,
    amountWithoutTax: 100,
    amountWithTax: 105,
    originalPrice: 100,
  }, 0.05);
  assert.equal(line.unitPrice, 100);
  assert.equal(line.priceWithTax, 105);
  assert.equal(line.originalPrice, undefined);
});

test('an absent amount never turns a cart line with a list price into a free service', () => {
  for (const amountWithTax of [null, undefined, '', false]) {
    const line = cartLineAmounts({ originalPrice: 120, amountWithTax }, 0.05);
    assert.equal(line.free, false);
    assert.equal(line.originalPrice, undefined);
    const paid = cartLineAmounts({ amountWithTax, amountWithoutTax: 100 }, 0.05);
    assert.equal(paid.priceWithTax, 105);
    assert.equal(paid.free, false);
  }
  const free = cartLineAmounts({ amountWithoutTax: 0, salePrice: 100 }, 0.05);
  assert.equal(free.free, true);
  assert.equal(free.unitPrice, 0);
});

test('only a fully free cart with all VAT-inclusive original prices shows a crossed-out total', () => {
  const { freeCartOriginalTotal } = exports;
  const service = cartLineAmounts({ amountWithTax: '0.00', originalPrice: 100, originalPriceWithTax: '105.00' }, 0.05);
  const pack = cartLineAmounts({ amountWithTax: 0, originalPrice: 80, originalPriceWithTax: 84 }, 0.05);
  assert.equal(freeCartOriginalTotal([service, pack]), 189);
  assert.equal(freeCartOriginalTotal([]), null);
  assert.equal(freeCartOriginalTotal([service, { ...pack, free: false }]), null);
  for (const value of [0, -1, null, undefined, '', 'invalid']) {
    const partial = cartLineAmounts({ amountWithTax: 0, originalPrice: 80, originalPriceWithTax: value }, 0.05);
    assert.equal(freeCartOriginalTotal([service, partial]), null);
  }
});

test('the order list requires an explicit zero total and a positive original with VAT', () => {
  const { hasFreeOrderPrice } = exports;
  assert.equal(hasFreeOrderPrice({ orderAmount: '0.00', originalAmountWithTax: '105.00' }), true);
  assert.equal(hasFreeOrderPrice({ orderAmount: 0, originalAmountWithoutTax: 100 }), false);
  for (const value of [100, -1, null, undefined, '', 'invalid']) {
    assert.equal(hasFreeOrderPrice({ orderAmount: value, originalAmountWithTax: 105 }), false);
  }
});

test('payment success is only an explicit paid flag', () => {
  assert.equal(ZERO_PRICE_PAYMENT_METHOD, 'ZERO_PRICE');
  assert.equal(isPaidPayment({ paid: true }), true);
  assert.equal(isPaidPayment({ paid: false, clientSecret: 'secret' }), false);
  assert.equal(isPaidPayment(null), false);
});

test('checkout checks paid before looking for a card secret', () => {
  for (const path of [
    'src/modules/client/pages/order-confirm.vue',
    'src/modules/h5/pages/order-confirm.vue',
    'src/modules/client/pages/cart.vue',
    'src/modules/h5/pages/cart.vue',
  ]) {
    const text = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    const paidAt = text.indexOf('paid === true');
    const secretAt = text.indexOf('clientSecret', paidAt);
    assert.ok(paidAt > 0, path);
    assert.ok(secretAt > paidAt, path);
    assert.equal(text.includes('markPaidTest'), false);
  }
});
