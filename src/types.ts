export interface LoanPlanInput {
  balance: number;
  interestRate: number;
  termYears: number;
  annualIncome: number;
  incomeGrowthPercent: number;
  povertyLine: number;
  idrPercent: number;
  forgivenessYears: number;
  refinanceRate: number;
  refinanceTermYears: number;
  extraMonthly: number;
  employerMonthly: number;
}

export interface PlanResult {
  label: string;
  months: number;
  firstPaymentCents: number;
  totalPaidCents: number;
  totalInterestCents: number;
  forgivenCents: number;
  negativeAmortizationMonths: number;
  paidOff: boolean;
}

export interface Analysis {
  plan: LoanPlanInput;
  standardPaymentCents: number;
  plans: Record<string, PlanResult>;
  cheapestKey: string;
  lowestMonthlyKey: string;
  affordability: { paymentSharePercent: number | null; band: string };
  extra: { extraMonthly: number; monthsSaved: number; interestSavedCents: number; payoffMonths: number };
  employer: { employerMonthly: number; monthsSaved: number; interestSavedCents: number; payoffMonths: number };
  warnings: string[];
}
