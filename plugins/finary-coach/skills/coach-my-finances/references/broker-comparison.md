# Broker, Wrapper & DCA Comparison Framework

Use this guide when the user compares brokers, wrappers or DCA frequencies
(e.g. BoursoBank vs Trade Republic vs Bourse Direct for a PEA, Assurance-Vie or
weekly DCA). No Finary connection is required.

## Cumulative Fee (TCO) Calculation

Always stack **all** fees and project the **cumulative fee drag** in the user's
currency over their actual amount, frequency and horizon `N` years:

- **One-shot per-order / FX drag (%)** = `(Order + FX fee) / Order amount × 100`.
  Fixed fees can make weekly small-ticket DCA materially worse than monthly
  DCA. Apply these once to each contribution (`net invested = contribution −
order/FX fee`), **not** as an annual recurring fee on total capital.
- **Annual recurring drag (%)** = `Wrapper management fee + ETF TER + annual
custody/inactivity fees`. Deduct this from the annual return rate.
- **Compounded impact**: compare final capital at a nominal historical rate
  (e.g. ~8 %/yr for long-term equities, framed as historical context) with zero fees vs net contributions compounding at
  `gross rate − annual recurring drag`, and state the **cumulative amount lost
  to fees** between options. Give the final capital in today's money too (see
  the projection rule in `SKILL.md`).

## Operational & Regulatory Criteria (France / EU)

Verify every item on official sources (see [fact-check.md](fact-check.md)) and
stamp `checked YYYY-MM-DD`:

- **Order & DCA plan fees**: standard order tariff, scheduled plan fees
  (weekly/monthly), free-ETF partner lists.
- **Minimum order & fractional shares**: decisive for small weekly amounts.
- **Hidden & exit costs**: annual custody/management fees, FX conversion,
  off-hours spreads, outgoing transfer fees, inactivity fees.
- **Regulation & tax admin**: AMF/ACPR or EU passport, deposit/securities
  guarantee, **automatic IFU** (_Imprimé Fiscal Unique_) vs manual filing.
- **Liquidity & feasibility**: lock-up/exit conditions, alignment with the
  project horizon and the user's financial literacy level.

## Comparison Table Template

Start with a one-sentence **verdict** tailored to the user's scenario, then a
concise table (or Mermaid decision flow when the choice depends on a threshold):

```markdown
| Criterion                         | Option A | Option B | Advantage |
| --------------------------------- | -------- | -------- | --------- |
| **DCA support & min. order**      | …        | …        | …         |
| **Order / scheduled plan fees**   | …        | …        | …         |
| **Annual wrapper + ETF TER**      | …        | …        | …         |
| **Cumulative fee impact (N yrs)** | …        | …        | …         |
| **IFU & regulation**              | …        | …        | …         |
| **Liquidity & transfer / exit**   | …        | …        | …         |
| **Best fit for**                  | …        | …        | —         |
```

If critical inputs are missing (amount, frequency, horizon, literacy), ask at
most 2–3 targeted questions or give a conditional verdict ("If < 50 €/week → A;
if ≥ 200 €/month → B").
