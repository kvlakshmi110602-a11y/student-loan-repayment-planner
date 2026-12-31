# Student Loan Repayment Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** (United States) — Full Stack Developer.
Contact: vlakshmik1106@gmail.com

> **Sample data only.** The income-driven plan here is an illustrative model
> (a % of income above 1.5× a sample poverty line, capped at the standard
> payment, with a sample forgiveness horizon) — not any real federal plan,
> servicer quote, or financial advice.

## What it does

The same loan looks completely different under each repayment plan. This
planner simulates five plans month-by-month on identical assumptions so the
trade-offs are honest:

- **Standard** — level payment over the chosen term (10 years by default).
- **Extended (25-yr)** — lowest monthly payment, far more interest.
- **Graduated** — payment steps up 7% every 2 years; the starting payment is
  solved by binary search so the loan still amortizes inside the term.
- **Income-driven sample** — 10% of discretionary income (income above 1.5× a
  sample poverty line), recalculated yearly as income grows, capped at the
  standard payment; any balance left after the forgiveness horizon is forgiven
  in-model, and months where the payment is below interest (negative
  amortization) are counted and warned about.
- **Refinance sample** — lower rate, shorter term; cheapest total, highest
  monthly, with a warning that refinancing federal loans generally gives up
  federal protections.
- **Extra payment / employer benefit** — how many months and how much interest
  an extra $100/mo (or an employer student-loan benefit) saves.
- **Affordability band** — standard payment as a % of gross monthly income
  (manageable <10%, stretch 10–15%, heavy >15%).
- **Sensitivity** — extra payment $0–$300/mo and income-driven outcomes at
  $40k/$55k/$70k/$90k income.
- **Saved scenarios** via the REST API (in-memory).

### Sample default result

$42,000 balance, 5.5%/yr, $65,000 income growing 3%/yr:

| Plan | First payment | Months | Total paid | Interest |
|---|---:|---:|---:|---:|
| Standard (10-yr) | $456/mo | 120 | $54,697 | $12,697 |
| Extended (25-yr) | $258/mo | 300 | $77,374 | $35,374 |
| Graduated (+7% / 2 yrs) | $402/mo | 120 | $55,514 | $13,514 |
| Income-driven sample | $354/mo | 135 | $57,248 | $15,248 |
| Refinance sample (4.5%, 7-yr) | $584/mo | 84 | $49,040 | $7,040 |

Standard payment is 8.4% of gross income (manageable). Paying an extra
$100/mo finishes 27 months early and saves about $3,020 of interest. At
$40,000 income the income-driven sample payment starts at $146/mo — below
monthly interest — and about $22,596 is forgiven in-model after 20 years.

## Tech stack

React.js + TypeScript (`src/`, source), Node.js REST API (`server/`, no framework
dependency), shared calculation engine (`lib/studentLoan.js`, integer-cents money),
Jest-style tests run with the Node test runner (`tests/`), WCAG-conscious demo page
(labels, focus outline, `aria-live` results).

## Architecture

![Architecture](docs/architecture.svg)

```mermaid
flowchart LR
  A[Demo page<br/>public/index.html] -->|POST /api/analyze| B[Node.js REST API<br/>server/server.js :3042]
  C[React + TypeScript UI<br/>src/ source] --> B
  B --> D[Loan engine<br/>lib/studentLoan.js]
  D --> E[5 plan simulations<br/>extra-payment + affordability]
  E --> A
```

## How to run

No install step is needed — the server uses only Node.js built-ins.

```bash
npm test    # run the test suite
npm start   # serve the demo page
```

Then open <http://localhost:3042> on the same computer. Try changing the
annual income to 40000 and watch the income-driven plan switch to negative
amortization with a forgiven balance. Stop the server with Ctrl+C.

**Which interface runs?** `npm start` serves the **demo page** in
`public/index.html`. The React/TypeScript UI in `src/` mirrors it as source
only — it is not wired to a build tool, so it is not what runs.

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/` | Demo page |
| GET | `/api/defaults` | Default sample assumptions |
| POST | `/api/analyze` | Analysis + sensitivity for a plan body |
| GET | `/api/scenarios` | List saved scenarios (in-memory) |
| POST | `/api/scenarios` | Save `{ name, plan }` |
| DELETE | `/api/scenarios/:id` | Delete a saved scenario |
