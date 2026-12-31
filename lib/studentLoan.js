"use strict";
/**
 * Student Loan Repayment Planner — calculation engine.
 * Sample data only. The income-driven plan here is an illustrative model
 * (a % of income above 1.5x a sample poverty line, capped at the standard
 * payment, with a sample forgiveness horizon) — not any real federal plan,
 * servicer quote, or financial advice. All money is integer cents.
 */
const DEFAULT_PLAN = {
  balance: 42000,          // dollars owed today
  interestRate: 5.5,       // %/yr
  termYears: 10,           // standard term
  annualIncome: 65000,     // dollars/yr
  incomeGrowthPercent: 3,  // %/yr
  povertyLine: 15000,      // sample dollars/yr (illustrative)
  idrPercent: 10,          // % of discretionary income
  forgivenessYears: 20,    // sample income-driven forgiveness horizon
  refinanceRate: 4.5,      // %/yr private refinance sample
  refinanceTermYears: 7,
  extraMonthly: 100,       // extra principal $/mo on standard plan
  employerMonthly: 100,    // employer student-loan benefit $/mo
};
const clamp = (v, lo, hi, d) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
function normalize(input = {}) {
  const d = DEFAULT_PLAN;
  return {
    balance: clamp(input.balance, 0, 1000000, d.balance),
    interestRate: clamp(input.interestRate, 0, 30, d.interestRate),
    termYears: Math.round(clamp(input.termYears, 1, 30, d.termYears)),
    annualIncome: clamp(input.annualIncome, 0, 2000000, d.annualIncome),
    incomeGrowthPercent: clamp(input.incomeGrowthPercent, -5, 20, d.incomeGrowthPercent),
    povertyLine: clamp(input.povertyLine, 0, 200000, d.povertyLine),
    idrPercent: clamp(input.idrPercent, 0, 30, d.idrPercent),
    forgivenessYears: Math.round(clamp(input.forgivenessYears, 1, 30, d.forgivenessYears)),
    refinanceRate: clamp(input.refinanceRate, 0, 30, d.refinanceRate),
    refinanceTermYears: Math.round(clamp(input.refinanceTermYears, 1, 30, d.refinanceTermYears)),
    extraMonthly: clamp(input.extraMonthly, 0, 10000, d.extraMonthly),
    employerMonthly: clamp(input.employerMonthly, 0, 5000, d.employerMonthly),
  };
}
const cents = dollars => Math.round(dollars * 100);

/** Level monthly payment (cents) amortizing balanceCents over months. */
function levelPayment(balanceCents, annualRatePercent, months) {
  if (balanceCents <= 0 || months <= 0) return 0;
  const r = annualRatePercent / 100 / 12;
  if (r === 0) return Math.ceil(balanceCents / months);
  return Math.ceil((balanceCents * r) / (1 - Math.pow(1 + r, -months)));
}

/**
 * Month-by-month simulation. paymentFor(monthIndex, balanceCents) returns
 * the scheduled payment in cents. Stops at payoff or maxMonths; any balance
 * left at maxMonths is reported as forgivenCents (income-driven model).
 */
function simulate(balanceCents, annualRatePercent, paymentFor, maxMonths) {
  const r = annualRatePercent / 100 / 12;
  let balance = balanceCents, totalPaid = 0, totalInterest = 0, firstPayment = 0;
  let negativeAmortizationMonths = 0;
  for (let m = 0; m < maxMonths && balance > 0; m++) {
    const interest = Math.round(balance * r);
    const scheduled = Math.max(0, Math.round(paymentFor(m, balance)));
    if (m === 0) firstPayment = scheduled;
    if (scheduled < interest) negativeAmortizationMonths++;
    const due = balance + interest;
    const payment = Math.min(scheduled, due);
    // A zero scheduled payment still accrues interest (balance grows).
    balance = due - payment;
    totalPaid += payment;
    totalInterest += interest;
    if (balance === 0) {
      return { months: m + 1, firstPaymentCents: firstPayment, totalPaidCents: totalPaid,
        totalInterestCents: totalInterest, forgivenCents: 0, negativeAmortizationMonths, paidOff: true };
    }
  }
  return { months: maxMonths, firstPaymentCents: firstPayment, totalPaidCents: totalPaid,
    totalInterestCents: totalInterest, forgivenCents: balance, negativeAmortizationMonths,
    paidOff: balance === 0 };
}

function analyze(input = {}) {
  const plan = normalize(input);
  const balanceCents = cents(plan.balance);
  const standardMonths = plan.termYears * 12;
  const standardPayment = levelPayment(balanceCents, plan.interestRate, standardMonths);

  const standard = simulate(balanceCents, plan.interestRate, () => standardPayment, standardMonths + 12);
  const extendedPayment = levelPayment(balanceCents, plan.interestRate, 25 * 12);
  const extended = simulate(balanceCents, plan.interestRate, () => extendedPayment, 25 * 12 + 12);

  // Graduated: payment steps up 7% every 24 months; solve the starting
  // payment by binary search so the loan amortizes within the term.
  const graduatedFactor = m => Math.pow(1.07, Math.floor(m / 24));
  let lo = 0, hi = standardPayment * 2 || 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const trial = simulate(balanceCents, plan.interestRate, m => mid * graduatedFactor(m), standardMonths);
    if (trial.paidOff) hi = mid; else lo = mid;
  }
  const graduatedStart = Math.ceil(hi);
  const graduated = simulate(balanceCents, plan.interestRate,
    m => graduatedStart * graduatedFactor(m), standardMonths + 12);

  // Income-driven (illustrative): idrPercent of income above 1.5x the sample
  // poverty line, recalculated yearly as income grows, capped at the standard
  // payment; remaining balance after forgivenessYears is forgiven in-model.
  const idrPaymentFor = m => {
    const year = Math.floor(m / 12);
    const income = plan.annualIncome * Math.pow(1 + plan.incomeGrowthPercent / 100, year);
    const discretionary = Math.max(0, income - 1.5 * plan.povertyLine);
    return Math.min(standardPayment, cents((discretionary * plan.idrPercent / 100) / 12));
  };
  const incomeDriven = simulate(balanceCents, plan.interestRate, idrPaymentFor, plan.forgivenessYears * 12);

  const refinancePayment = levelPayment(balanceCents, plan.refinanceRate, plan.refinanceTermYears * 12);
  const refinance = simulate(balanceCents, plan.refinanceRate, () => refinancePayment,
    plan.refinanceTermYears * 12 + 12);

  const withExtra = simulate(balanceCents, plan.interestRate,
    () => standardPayment + cents(plan.extraMonthly), standardMonths + 12);
  const withEmployer = simulate(balanceCents, plan.interestRate,
    () => standardPayment + cents(plan.employerMonthly), standardMonths + 12);

  const plans = {
    standard: { label: `Standard (${plan.termYears}-yr)`, ...standard },
    extended: { label: "Extended (25-yr)", ...extended },
    graduated: { label: `Graduated (${plan.termYears}-yr, +7% every 2 yrs)`, ...graduated },
    incomeDriven: { label: `Income-driven sample (${plan.idrPercent}% discretionary, ${plan.forgivenessYears}-yr forgiveness)`, ...incomeDriven },
    refinance: { label: `Refinance sample (${plan.refinanceRate}%, ${plan.refinanceTermYears}-yr)`, ...refinance },
  };
  const cheapestKey = Object.keys(plans).reduce((a, b) =>
    plans[b].totalPaidCents < plans[a].totalPaidCents ? b : a);
  const lowestMonthlyKey = Object.keys(plans).reduce((a, b) =>
    plans[b].firstPaymentCents < plans[a].firstPaymentCents ? b : a);

  const grossMonthlyCents = cents(plan.annualIncome / 12);
  const paymentSharePercent = grossMonthlyCents > 0
    ? Math.round((standardPayment / grossMonthlyCents) * 1000) / 10 : null;
  const affordability = paymentSharePercent === null ? "unknown"
    : paymentSharePercent < 10 ? "manageable"
    : paymentSharePercent <= 15 ? "stretch" : "heavy";

  const warnings = [];
  if (incomeDriven.negativeAmortizationMonths > 0)
    warnings.push(`Income-driven sample payment is below monthly interest for ${incomeDriven.negativeAmortizationMonths} month(s) — the balance grows before it shrinks (negative amortization).`);
  if (incomeDriven.forgivenCents > 0)
    warnings.push("Forgiven balance in this model may be taxable and real plan rules differ — illustrative only, not a real federal plan.");
  if (extended.totalInterestCents > standard.totalInterestCents)
    warnings.push("Extended lowers the monthly payment but adds interest over 25 years versus standard.");
  warnings.push("Refinancing federal loans into a private loan generally gives up federal protections (income-driven plans, forgiveness, deferment) — the sample rate is not a quote.");
  if (affordability === "heavy")
    warnings.push(`Standard payment is ${paymentSharePercent}% of gross monthly income — above the 15% heavy band in this model.`);

  return {
    plan,
    standardPaymentCents: standardPayment,
    plans,
    cheapestKey, lowestMonthlyKey,
    affordability: { paymentSharePercent, band: affordability },
    extra: {
      extraMonthly: plan.extraMonthly,
      monthsSaved: standard.months - withExtra.months,
      interestSavedCents: standard.totalInterestCents - withExtra.totalInterestCents,
      payoffMonths: withExtra.months,
    },
    employer: {
      employerMonthly: plan.employerMonthly,
      monthsSaved: standard.months - withEmployer.months,
      interestSavedCents: standard.totalInterestCents - withEmployer.totalInterestCents,
      payoffMonths: withEmployer.months,
    },
    warnings,
  };
}

function sensitivity(input = {}) {
  const plan = normalize(input);
  const balanceCents = cents(plan.balance);
  const standardPayment = levelPayment(balanceCents, plan.interestRate, plan.termYears * 12);
  const base = simulate(balanceCents, plan.interestRate, () => standardPayment, plan.termYears * 12 + 12);
  const byExtra = [0, 50, 100, 200, 300].map(extra => {
    const s = simulate(balanceCents, plan.interestRate,
      () => standardPayment + cents(extra), plan.termYears * 12 + 12);
    return { extraMonthly: extra, payoffMonths: s.months,
      monthsSaved: base.months - s.months,
      interestSavedCents: base.totalInterestCents - s.totalInterestCents,
      totalInterestCents: s.totalInterestCents };
  });
  const byIncome = [40000, 55000, 70000, 90000].map(income => {
    const a = analyze({ ...plan, annualIncome: income });
    return { annualIncome: income,
      idrFirstPaymentCents: a.plans.incomeDriven.firstPaymentCents,
      idrTotalPaidCents: a.plans.incomeDriven.totalPaidCents,
      idrForgivenCents: a.plans.incomeDriven.forgivenCents };
  });
  return { byExtra, byIncome };
}

function createStore() {
  let nextId = 1;
  const items = [];
  return {
    list: () => items.slice(),
    add(name, plan) {
      const item = { id: nextId++, name: String(name || `Scenario ${nextId}`),
        plan: normalize(plan), analysis: analyze(plan) };
      items.push(item);
      return item;
    },
    remove(id) {
      const i = items.findIndex(x => x.id === Number(id));
      if (i < 0) return false;
      items.splice(i, 1);
      return true;
    },
  };
}

module.exports = { DEFAULT_PLAN, normalize, levelPayment, simulate, analyze, sensitivity, createStore };
