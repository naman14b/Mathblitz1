// What the shop sells. The IDs must match the products in Play Console and backend/billing/routes.py.

export const AD_FREE_ID = "ad_free_2_months";
export const TOKEN_PACK_ID = "tokens_200";
export const TOKEN_PACK_TOKENS = 200;
export const PRODUCT_IDS = [AD_FREE_ID, TOKEN_PACK_ID];

const AD_FREE_MONTHS = 2;

/** When ad-free time bought at this moment ends, in milliseconds. */
export function adFreeEnd(boughtAt: number): number {
  const bought = new Date(boughtAt);
  const end = new Date(boughtAt);
  end.setMonth(end.getMonth() + AD_FREE_MONTHS);
  // 31 December + 2 months would roll over into March, so stop at the end of February
  if (end.getDate() !== bought.getDate()) end.setDate(0);
  return end.getTime();
}

const ADULT_AGE = 18;
const OLDEST_AGE = 110;

/** The question before paying. The answer isn't kept. */
export function isGrownUp(birthYear: string, now: Date = new Date()): boolean {
  if (!/^\d{4}$/.test(birthYear)) return false;
  // The birthday may still be ahead this year, so count only full years
  const age = now.getFullYear() - Number(birthYear) - 1;
  return age >= ADULT_AGE && age <= OLDEST_AGE;
}
