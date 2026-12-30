export const TEST_AD_UNITS = {
  BANNER: "ca-app-pub-3940256099942544/9214589741",
  INTERSTITIAL: "ca-app-pub-3940256099942544/1033173712",
  REWARDED: "ca-app-pub-3940256099942544/5224354917",
  REWARDED_INTERSTITIAL: "ca-app-pub-3940256099942544/5354046379",
};

/** The website has no ads, so screens hide their "watch an ad" buttons. */
export const REWARDED_ADS_AVAILABLE = false;

export function preloadMidtermInterstitial(): void {}

export function preloadRewardedAd(): void {}

export async function showInterstitialAd(): Promise<boolean> {
  return false;
}

export async function showRewardedAd(_onReward: () => void): Promise<boolean> {
  return false;
}

export async function showRewardedInterstitialAd(_onReward: () => void): Promise<boolean> {
  return false;
}
