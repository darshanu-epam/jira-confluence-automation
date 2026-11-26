---
description: Use tools/compound_interest.py to calculate compound interest, final amount and interest earned.
---

# Calculate Compound Interest

Calculate compound interest with `tools/compound_interest.py` instead of computing by hand. The tool uses exact decimal arithmetic and rounds to cents only at the end.

## When to Use

- Use when asked for compound interest, a future value, a final amount, or interest earned for a principal, rate, compounding frequency and time span.
- Do not use for simple interest, loan amortisation, recurring deposits, or variable rates. Say so and explain the limit.
- Do not estimate or compute mentally. Always run the tool and report its output.

## Invocation

```
python tools\compound_interest.py <principal> <rate> <compounds_per_year> <years>
```

| Argument | Meaning | Rules | Example |
|---|---|---|---|
| `principal` | Starting amount, no currency symbol or commas | Number, not negative | `15847` |
| `rate` | Annual rate in percent, not a fraction | Number, not negative | `7.34` for 7.34% |
| `compounds_per_year` | Compounding periods per year | Whole number, at least 1 | `12` monthly |
| `years` | Total time in years | Number, not negative, may be fractional | `10` |

Compounding frequency:

| Wording | `compounds_per_year` |
|---|---|
| Annually / yearly | `1` |
| Semi-annually | `2` |
| Quarterly | `4` |
| Monthly | `12` |
| Weekly | `52` |
| Daily | `365` |

Converting time to years:
- Years and months: `years + months / 12`, for example 8 years 7 months = `103 / 12`.
- Pass fractional years with at least 12 decimal places, for example `8.583333333333`, so the number of periods stays exact.
- Months only: `months / 12`. Days only: `days / 365`.

Example, 15,847 at 7.34% compounded monthly for 8 years 7 months:

```
python tools\compound_interest.py 15847 7.34 12 8.583333333333
```

Output:

```
Final amount:    29,697.95
Interest earned: 13,850.95
```

## Handling Errors

- Exit code 2 with a usage message means an argument was invalid: a non-number, a negative value, or `compounds_per_year` below 1. Fix the argument from the user's request and run again.
- If a value is missing or unclear (rate, frequency or time span), ask the user. Do not assume.
- Strip `$`, `%` and thousands separators from values before passing them.

## Presenting Results

Present the answer in this order:

1. The result first, in one sentence: final amount and total interest.
2. A table of the inputs used and the results:

| Item | Value |
|---|---|
| Principal | 15,847.00 |
| Annual rate | 7.34% |
| Compounding | Monthly (12 per year) |
| Term | 8 years 7 months (103 periods) |
| Final amount | 29,697.95 |
| Interest earned | 13,850.95 |

3. The formula on one line: `A = P × (1 + r / n)^(n × t)`.

- Copy the final amount and interest exactly from the tool output.
- Use the user's currency symbol and write amounts with thousands separators and two decimals.
- State the term in the user's own wording and give the number of compounding periods when it is a whole number.
- Mention any assumption made, such as converting months to years.
- Do not add commentary, advice or projections beyond the calculation.

## Constraints

- Never edit the tool to fit a request. If the request is outside its scope, say so.
- The tool treats a fractional number of periods as continuous growth within the period. For whole-period compounding only, use a `years` value that gives a whole number of periods.
- Amounts are rounded to cents using half-up rounding. State this when exact cents matter.

## Checklist

- [ ] Tool was run, not calculated by hand
- [ ] Rate passed as a percent, time converted to years
- [ ] Final amount and interest copied from the tool output
- [ ] Inputs and assumptions shown in the table
