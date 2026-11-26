"""Calculate compound interest: A = P * (1 + r / n) ** (n * t)."""

import argparse
import sys
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation, getcontext

getcontext().prec = 40
CENT = Decimal("0.01")


def compound_interest(principal: Decimal, annual_rate_percent: Decimal, compounds_per_year: int,
                      years: Decimal) -> tuple[Decimal, Decimal]:
    """Return (final_amount, interest_earned) rounded to cents."""
    rate_per_period = annual_rate_percent / 100 / compounds_per_year
    amount = principal * (1 + rate_per_period) ** (compounds_per_year * years)
    amount = amount.quantize(CENT, rounding=ROUND_HALF_UP)
    return amount, amount - principal.quantize(CENT, rounding=ROUND_HALF_UP)


def _decimal(value: str) -> Decimal:
    try:
        number = Decimal(value)
    except InvalidOperation:
        raise argparse.ArgumentTypeError(f"'{value}' is not a number")
    if not number.is_finite():
        raise argparse.ArgumentTypeError(f"'{value}' is not a finite number")
    return number


def _non_negative(value: str) -> Decimal:
    number = _decimal(value)
    if number < 0:
        raise argparse.ArgumentTypeError("must not be negative")
    return number


def _positive_int(value: str) -> int:
    try:
        number = int(value)
    except ValueError:
        raise argparse.ArgumentTypeError(f"'{value}' is not a whole number")
    if number < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return number


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Calculate compound interest.")
    parser.add_argument("principal", type=_non_negative, help="starting amount, e.g. 15847")
    parser.add_argument("rate", type=_non_negative, help="annual interest rate in percent, e.g. 7.34")
    parser.add_argument("compounds_per_year", type=_positive_int, help="compounding periods per year, e.g. 12")
    parser.add_argument("years", type=_non_negative, help="total years, may be fractional, e.g. 8.5833333")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    amount, interest = compound_interest(args.principal, args.rate, args.compounds_per_year, args.years)
    print(f"Final amount:    {amount:,.2f}")
    print(f"Interest earned: {interest:,.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
