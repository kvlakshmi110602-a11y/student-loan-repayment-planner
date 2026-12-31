import React, { useEffect, useState } from "react";
import type { Analysis, LoanPlanInput } from "../types";

const money = (cents: number) => "$" + Math.round(cents / 100).toLocaleString("en-US");

/**
 * React + TypeScript source mirroring public/index.html.
 * NOTE: this src/ UI is source only — it is not wired to a build tool.
 * `npm start` serves the demo page in public/ against the same REST API.
 */
export function StudentLoanPlanner(): JSX.Element {
  const [plan, setPlan] = useState<LoanPlanInput | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);

  useEffect(() => {
    fetch("/api/defaults")
      .then(r => r.json())
      .then(d => setPlan(d.defaultPlan));
  }, []);

  useEffect(() => {
    if (!plan) return;
    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    })
      .then(r => r.json())
      .then(d => setAnalysis(d.analysis));
  }, [plan]);

  if (!plan || !analysis) return <p>Loading sample loan…</p>;

  return (
    <main>
      <h1>Student Loan Repayment Planner</h1>
      <p>Sample data only — illustrative model, not a real federal plan or advice.</p>
      <section aria-live="polite">
        <p>
          Standard payment {money(analysis.standardPaymentCents)}/mo (
          {analysis.affordability.paymentSharePercent}% of gross income —{" "}
          {analysis.affordability.band})
        </p>
        <table>
          <thead>
            <tr><th>Plan</th><th>First payment</th><th>Months</th><th>Total paid</th><th>Interest</th></tr>
          </thead>
          <tbody>
            {Object.values(analysis.plans).map(p => (
              <tr key={p.label}>
                <td>{p.label}</td>
                <td>{money(p.firstPaymentCents)}</td>
                <td>{p.months}</td>
                <td>{money(p.totalPaidCents)}</td>
                <td>{money(p.totalInterestCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul>
          {analysis.warnings.map(w => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
