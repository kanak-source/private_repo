export type CouponRange = {
  minAmount: number;
  maxAmountExclusive: number | null;
  rewardAmount: number;
};

// Demo values live here so they can later be replaced with seller-managed rules.
export const COUPON_RANGES: CouponRange[] = [
  { minAmount: 1, maxAmountExclusive: 5_000, rewardAmount: 100 },
  { minAmount: 5_000, maxAmountExclusive: 10_000, rewardAmount: 250 },
  { minAmount: 10_000, maxAmountExclusive: 25_000, rewardAmount: 500 },
  { minAmount: 25_000, maxAmountExclusive: 50_000, rewardAmount: 1_000 },
  { minAmount: 50_000, maxAmountExclusive: null, rewardAmount: 2_000 },
];

export function getEligibleCoupon(amount: number): CouponRange | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return (
    COUPON_RANGES.find(
      ({ minAmount, maxAmountExclusive }) =>
        amount >= minAmount &&
        (maxAmountExclusive === null || amount < maxAmountExclusive),
    ) ?? null
  );
}
