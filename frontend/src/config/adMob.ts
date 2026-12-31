/**
 * FunGanit Centralized Google AdMob Configuration
 *
 * Centralizes:
 * - AdMob Android App ID
 * - Banner Ad Unit ID
 * - Rewarded Ad Unit ID (Daily Challenge)
 * - Interstitial Ad Unit ID (Midterm)
 *
 * Supports seamless switching between Google Test Ads (for development/testing)
 * and FunGanit Production IDs.
 */

// FunGanit Official Production AdMob IDs
export const ADMOB_PRODUCTION_IDS = {
  APP_ID: "ca-app-pub-1850810324754301~8214319241",
  BANNER: "ca-app-pub-1850810324754301/6697931288",
  REWARDED: "ca-app-pub-1850810324754301/8605221933", // Rewarded (Daily Challenge / Kingdom / Puzzles)
  INTERSTITIAL: "ca-app-pub-1850810324754301/6170630287", // Midterm Interstitial
  REWARDED_INTERSTITIAL: "ca-app-pub-1850810324754301/8605221933",
} as const;

// Official Google Mobile Ads Test IDs (Guaranteed safe for testing)
export const ADMOB_TEST_IDS = {
  APP_ID: "ca-app-pub-3940256099942544~3347511713",
  BANNER: "ca-app-pub-3940256099942544/6300978111",
  REWARDED: "ca-app-pub-3940256099942544/5224354917",
  INTERSTITIAL: "ca-app-pub-3940256099942544/1033173712",
  REWARDED_INTERSTITIAL: "ca-app-pub-3940256099942544/5354046379",
} as const;

/**
 * AdMob Operating Mode
 *
 * Automatically uses "test" in development (__DEV__) and "production" in release builds,
 * preventing accidental live ad clicks during local development while guaranteeing Play Store
 * / release bundles always serve real production ads.
 *
 * Can still be explicitly overridden with EXPO_PUBLIC_ADMOB_MODE="test" or "production"
 * (for example, in eas.json build profiles for internal preview APKs).
 */
export type AdMobMode = "test" | "production";

function resolveAdMobMode(): AdMobMode {
  const envMode = process.env.EXPO_PUBLIC_ADMOB_MODE;
  if (envMode === "production" || envMode === "test") {
    return envMode;
  }
  return typeof __DEV__ !== "undefined" && __DEV__ ? "test" : "production";
}

export const ADMOB_CONFIG = {
  mode: resolveAdMobMode(),

  // How often a full-screen ad is due. It shows at the end of the game being played.
  interstitialIntervalMs: 180_000, // 3 minutes

  // Maximum content rating for all ad requests (G = General Audiences / Family-safe)
  maxAdContentRating: "G",

  // Family policy compliance flags
  tagForChildDirectedTreatment: true,
  tagForUnderAgeOfConsent: true,
};

/**
 * Returns the currently active Ad Unit IDs according to ADMOB_CONFIG.mode.
 */
export function getActiveAdUnits() {
  if (ADMOB_CONFIG.mode === "production") {
    return ADMOB_PRODUCTION_IDS;
  }
  return ADMOB_TEST_IDS;
}

/**
 * Check if the app is currently running in test ad mode.
 */
export function isTestMode(): boolean {
  return ADMOB_CONFIG.mode === "test";
}
