"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_PLAN, normalize, levelPayment, simulate, analyze, sensitivity, createStore } =
  require("../lib/studentLoan");

test("defaults: standard plan amortizes in 120 months at $456/mo", () => {
  const a = analyze({});
  assert.equal(a.plans.standard.months, 120);
  assert.equal(a.plans.standard.firstPaymentCents, 45582);
  assert.equal(a.plans.standard.paidOff, true);
});

test("total paid = principal + interest for paid-off plans", () => {
  const a = analyze({});
  for (const p of Object.values(a.plans)) {
    if (p.paidOff) assert.equal(p.totalPaidCents, 4200000 + p.totalInterestCents);
  }
});

test("extended lowers payment but costs far more interest", () => {
  const a = analyze({});
  assert.ok(a.plans.extended.firstPaymentCents < a.plans.standard.firstPaymentCents);
  assert.ok(a.plans.extended.totalInterestCents > a.plans.standard.totalInterestCents * 2);
  assert.equal(a.lowestMonthlyKey, "extended");
});

test("graduated starts below standard, ends above, same term", () => {
  const a = analyze({});
  assert.ok(a.plans.graduated.firstPaymentCents < a.plans.standard.firstPaymentCents);
  assert.equal(a.plans.graduated.months, 120);
  assert.ok(a.plans.graduated.totalInterestCents > a.plans.standard.totalInterestCents);
});

test("income-driven sample: payment from discretionary income, capped at standard", () => {
  const a = analyze({});
  // (65000 - 1.5*15000) * 10% / 12 = $354.17
  assert.equal(a.plans.incomeDriven.firstPaymentCents, 35417);
  const rich = analyze({ annualIncome: 200000 });
  assert.equal(rich.plans.incomeDriven.firstPaymentCents, rich.standardPaymentCents);
});

test("low income: forgiveness after horizon + negative amortization flagged", () => {
  const a = analyze({ annualIncome: 40000 });
  assert.ok(a.plans.incomeDriven.forgivenCents > 0);
  assert.ok(a.plans.incomeDriven.negativeAmortizationMonths > 0);
  assert.ok(a.warnings.some(w => w.includes("negative amortization")));
});

test("refinance sample is cheapest total but highest monthly", () => {
  const a = analyze({});
  assert.equal(a.cheapestKey, "refinance");
  assert.ok(a.plans.refinance.firstPaymentCents > a.plans.standard.firstPaymentCents);
  assert.ok(a.warnings.some(w => w.includes("federal protections")));
});

test("extra $100/mo saves 27 months and about $3,020 interest", () => {
  const a = analyze({});
  assert.equal(a.extra.monthsSaved, 27);
  assert.ok(Math.abs(a.extra.interestSavedCents - 301964) < 200);
});

test("affordability band from payment share of gross income", () => {
  assert.equal(analyze({}).affordability.band, "manageable"); // 8.4%
  assert.equal(analyze({ annualIncome: 30000 }).affordability.band, "heavy");
  assert.equal(analyze({ annualIncome: 0 }).affordability.band, "unknown");
});

test("zero balance and zero rate edge cases", () => {
  const a = analyze({ balance: 0 });
  assert.equal(a.standardPaymentCents, 0);
  assert.equal(levelPayment(120000, 0, 12), 10000);
  const s = simulate(120000, 0, () => 10000, 24);
  assert.equal(s.months, 12);
  assert.equal(s.totalInterestCents, 0);
});

test("normalize clamps out-of-range input", () => {
  const p = normalize({ balance: -5, interestRate: 99, termYears: 0 });
  assert.equal(p.balance, 0);
  assert.equal(p.interestRate, 30);
  assert.equal(p.termYears, 1);
  assert.equal(normalize({}).balance, DEFAULT_PLAN.balance);
});

test("sensitivity: more extra always saves interest; IDR rises with income", () => {
  const s = sensitivity({});
  for (let i = 1; i < s.byExtra.length; i++)
    assert.ok(s.byExtra[i].interestSavedCents > s.byExtra[i - 1].interestSavedCents);
  for (let i = 1; i < s.byIncome.length; i++)
    assert.ok(s.byIncome[i].idrFirstPaymentCents >= s.byIncome[i - 1].idrFirstPaymentCents);
});

test("scenario store add/list/remove", () => {
  const store = createStore();
  const item = store.add("Base", {});
  assert.equal(store.list().length, 1);
  assert.equal(item.analysis.cheapestKey, "refinance");
  assert.equal(store.remove(item.id), true);
  assert.equal(store.remove(999), false);
});
