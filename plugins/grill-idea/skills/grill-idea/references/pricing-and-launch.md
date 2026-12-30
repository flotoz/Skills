# Pricing, Launch and Business Case

## Contents

- Price position
- Revenue model
- Free at the beginning
- Advertising
- Launch plan
- Later offers
- Formulas

## Price position

Bracket the price from three sides, then choose:

1. **Floor**: full unit cost, fees, tax, refunds and the cost to win a customer.
2. **Anchors**: competitors' prices today, and what the substitute really costs.
3. **Ceiling**: value to the buyer (time, money or worry saved), and the budget
   line it comes from (a birthday gift is not a school supply).

| Position         | Choose it when                                                     | Danger                                         |
| ---------------- | ------------------------------------------------------------------ | ---------------------------------------------- |
| Below the market | The cost is truly lower, and the saving is what they buy           | Larger competitors match it; no money for ads  |
| At the market    | The difference is visible at once                                  | Becomes one more in a list                     |
| Above the market | Trust, safety, quality or service is provable                      | Proof is needed on the first screen            |
| Free core        | Each free user costs almost nothing and brings others, or converts | Most never pay: compute it before promising it |

Give one price, one alternative to test, and the evidence for each. Asking "would
you pay?" does not measure a price; a pre-order does.

## Revenue model

| Model                | Needs                                          | Usual trap                                               |
| -------------------- | ---------------------------------------------- | -------------------------------------------------------- |
| Paid once            | Little or no running cost                      | Servers or AI to pay for years after a single payment    |
| Subscription         | Value renewed every month                      | Resented on an object already paid for                   |
| Hardware + service   | Works usefully without the subscription        | The margin rests on an attach rate nobody has measured   |
| Free with purchases  | A wide audience, a few who pay a lot           | Ethics and law with children and vulnerable people       |
| Advertising          | Very large, frequent use                       | Revenue per user far below the cost of winning them      |
| Commission           | Control of the transaction                     | Both sides leave after the first deal                    |
| Licence to companies | A company with the same problem and a budget   | Long sales cycle, custom demands                         |
| Crowdfunding         | A demo that shows well, a community beforehand | It is a debt: it must be delivered at the promised price |

## Free at the beginning

Free is worth it to learn, to create content or a network, or to get proof. It
does not prove that anyone will pay. Choose one form:

- **Limited places** (first 100): best to learn. Ask for weekly feedback in return.
- **Free trial**: the value shows within days.
- **Free core, paid extra**: the free part is useful alone and costs almost nothing.
- **Founder price**: paid from day one, low for life or for a year. **Default choice**
  when running costs are real, since it tests payment.
- For an object: no free unit. Use a refundable deposit, a loan to test families, or
  a pilot with an organisation.

Always write down: what is free, the limit, the total cost, the date or number that
ends it, the message announced **from day one**, and what early users keep. Removing
something people had for free, without warning, loses them publicly.

## Advertising

Two different questions; answer both.

**Living from ads**: active users × sessions × ads shown × price per thousand ÷ 1000.
Work backwards from the income wanted to the users needed, then compare with the
reachable market. Check the rules for the audience: ads to children are heavily
restricted or refused by platforms.

**Buying ads**: only once a page or a hand sale converts. Start with a small capped
test on one channel, one message and one audience. Continue if the cost per customer
stays under a third of the lifetime margin and is recovered fast enough for the cash
available.

## Launch plan

1. **Before building**: a page with the real price and a payment or deposit button,
   shown to the exact target. Never take money that cannot be refunded.
2. **First 10**: sold and served by hand. Note the words they use.
3. **First 100**: one channel, repeated. One partner who already has the audience.
4. **First 1,000**: only the channel that worked, then paid ads.

For each step: action, channel, cost, target number, date, and what is done if the
target is missed.

## Later offers

Two or three at most, each for the same customers, each with the signal that
justifies starting it (not a date). Say what must **not** be built in year one.

## Formulas

Used by `scripts/business-case.mjs`; all rates are fractions.

- Price without tax = price ÷ (1 + tax rate)
- Fees = price without tax × platform rate + price × card rate + fixed card fee
- Sale margin = price without tax × (1 − refund rate) − fees − unit cost
- Lifetime margin = sale margin + subscribers' share × number of charges ×
  (price without tax × (1 − its refund rate) − fees − goods sent) + months served × (ads revenue − service cost)
- Cost to win a paying customer = given; or, with a free phase, (cost per signup +
  months × (monthly cost − ads revenue)) ÷ conversion
- Profit per customer = lifetime margin − cost to win them
- Break-even customers = (upfront + stock + fixed monthly × horizon) ÷ profit per customer

Check that the platform takes its commission on the price without tax; if it uses
the price with tax, add it to the card rate instead. Stock is cash: put the
minimum order in `business.stockUnits`, not in `upfront`. For a yearly plan, set
`subscription.everyMonths` to 12, with `sale` at 0. For a box or a refill sent every
month, use `subscription.unitCost` with `attachRate` 1. The model assumes constant
sales and immediate conversion of free users: say so, since a slow start needs more
cash than the table shows. For ads only, set prices to zero, put the ads in
`service`, and the cost per install in `acquisition`. The script refuses a monthly amount
without its number of months, and a free phase where nobody converts: for a pessimistic
scenario, use a low rate.
