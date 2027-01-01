// What the shop sells. The IDs must match the products in Play Console and backend/billing/routes.py.

export type Product =
  | { kind: "ad-free"; months: number }
  | { kind: "tokens"; tokens: number }
  /** Once per player: tokens and an outfit that isn't sold for tokens. */
  | { kind: "starter"; tokens: number }
  | { kind: "report" };

export const STARTER_ID = "starter_pack";
export const REPORT_ID = "parent_report";

export const PRODUCTS: Record<string, Product> = {
  ad_free_2_months: { kind: "ad-free", months: 2 },
  ad_free_1_year: { kind: "ad-free", months: 12 },
  tokens_200: { kind: "tokens", tokens: 200 },
  tokens_500: { kind: "tokens", tokens: 500 },
  [STARTER_ID]: { kind: "starter", tokens: 100 },
  [REPORT_ID]: { kind: "report" },
};
export const PRODUCT_IDS = Object.keys(PRODUCTS);

/** When ad-free time bought at this moment ends, in milliseconds. */
export function adFreeEnd(boughtAt: number, months: number): number {
  const bought = new Date(boughtAt);
  const end = new Date(boughtAt);
  end.setMonth(end.getMonth() + months);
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
