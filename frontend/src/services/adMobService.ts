import { isAdFree } from "./adFree";
import { Platform } from "react-native";
import {
  ADMOB_CONFIG,
  ADMOB_PRODUCTION_IDS,
  ADMOB_TEST_IDS,
  getActiveAdUnits,
  isTestMode,
} from "@/src/config/adMob";
import { createAdInterval } from "./adInterval";

type AdMobModule = typeof import("react-native-google-mobile-ads");

let isInitialized = false;
let initPromise: Promise<boolean> | null = null;
// Google's consent answer. No ad may be requested while this is false.
let adsAllowed = true;
let latestAgeGroup: string | null | undefined = undefined;
const adInterval = createAdInterval(ADMOB_CONFIG.interstitialIntervalMs);
let preloadedInterstitial: any = null;
let isPreloadingInterstitial = false;
let preloadedRewarded: any = null;
let isPreloadingRewarded = false;

// Google stops serving a loaded ad after an hour, so an older one is thrown away
const PRELOADED_AD_LIFETIME_MS = 55 * 60_000;
let interstitialLoadedAt = 0;
let rewardedLoadedAt = 0;

function dropExpiredAds(): void {
  const oldest = Date.now() - PRELOADED_AD_LIFETIME_MS;
  if (preloadedInterstitial && interstitialLoadedAt < oldest) preloadedInterstitial = null;
  if (preloadedRewarded && rewardedLoadedAt < oldest) preloadedRewarded = null;
}

// Banners load by themselves once shown, so they wait for this
const readyListeners = new Set<() => void>();

/** True once the consent answer is in and allows ads. */
export function canShowAds(): boolean {
  return isInitialized && adsAllowed;
}

export function subscribeToAdsReady(listener: () => void): () => void {
  readyListeners.add(listener);
  return () => {
    readyListeners.delete(listener);
  };
}

function notifyAdsReady(): void {
  readyListeners.forEach((listener) => listener());
}

/**
 * Safely load native react-native-google-mobile-ads module.
 * Returns null on Web or in environments where the native module is unavailable.
 */
function getNativeAdMob(): AdMobModule | null {
  if (Platform.OS === "web") {
    return null;
  }
  try {
    return require("react-native-google-mobile-ads");
  } catch (error) {
    console.log("[AdMob] Native module unavailable:", error);
    return null;
  }
}

/**
 * Update request configuration dynamically based on the player's selected age group.
 * Matches Google Play Families Policy for mixed-audience apps:
 * - Children (<13: "6-7", "8-10", "11-13" or unset): tagForChildDirectedTreatment=true, G-rating
 * - Teens ("14-16"): tagForChildDirectedTreatment=false, tagForUnderAgeOfConsent=true, PG-rating
 * - Adults (17+: "17-20", "21+"): tagForChildDirectedTreatment=false, tagForUnderAgeOfConsent=false, T-rating
 */
export async function updateAdMobAudienceForAge(ageGroup?: string | null): Promise<void> {
  if (ageGroup !== undefined) {
    latestAgeGroup = ageGroup;
  }
  const resolvedAge = latestAgeGroup !== undefined ? latestAgeGroup : ageGroup;
  const ads = getNativeAdMob();
  if (!ads || typeof ads.default !== "function") return;

  const { MaxAdContentRating } = ads;

  let isChild = true;
  let isUnderAge = true;
  let maxRating = MaxAdContentRating?.G || ("G" as any);

  if (resolvedAge === "17-20" || resolvedAge === "21+") {
    isChild = false;
    isUnderAge = false;
    maxRating = MaxAdContentRating?.T || MaxAdContentRating?.PG || ("T" as any);
  } else if (resolvedAge === "14-16") {
    isChild = false;
    isUnderAge = true;
    maxRating = MaxAdContentRating?.PG || MaxAdContentRating?.G || ("PG" as any);
  } else {
    // Under 13 or unset: strict child-directed treatment
    isChild = true;
    isUnderAge = true;
    maxRating = MaxAdContentRating?.G || ("G" as any);
  }

  try {
    await ads.default().setRequestConfiguration({
      maxAdContentRating: maxRating,
      tagForChildDirectedTreatment: isChild,
      tagForUnderAgeOfConsent: isUnderAge,
      ...(isTestMode() ? { testDeviceIdentifiers: ["EMULATOR"] } : {}),
    });
  } catch (e) {
    console.log("[AdMob] Audience configuration notice:", e);
  }
}

/**
 * Centralized, non-blocking AdMob initialization with Google UMP Consent.
 * Follows the official Google sequence:
 * App launch -> UMP update -> consent form if required -> determine whether ads can be requested -> initialize/request ads.
 */
export async function initAdMob(initialAgeGroup?: string | null): Promise<boolean> {
  if (isInitialized) {
    return true;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const ads = getNativeAdMob();
    if (!ads) {
      isInitialized = true;
      return false;
    }

    try {
      // 1. Google UMP Consent update in background (non-blocking)
      try {
        const { AdsConsent } = ads;
        if (AdsConsent) {
          const consentInfo = await AdsConsent.requestInfoUpdate();
          let finalConsent = consentInfo;
          if (
            consentInfo.status === ads.AdsConsentStatus?.REQUIRED ||
            consentInfo.status === ads.AdsConsentStatus?.UNKNOWN
          ) {
            finalConsent = (await AdsConsent.loadAndShowConsentFormIfRequired()) ?? consentInfo;
          }
          if (typeof finalConsent?.canRequestAds === "boolean") {
            adsAllowed = finalConsent.canRequestAds;
          }
        }
      } catch (consentErr) {
        console.log("[AdMob] UMP Consent background notice:", consentErr);
      }

      // 2. Set Audience & COPPA Request Configuration (respect latest loaded profile age)
      await updateAdMobAudienceForAge(
        latestAgeGroup !== undefined ? latestAgeGroup : initialAgeGroup
      );

      // 3. Initialize Mobile Ads SDK
      if (typeof ads.default === "function") {
        await ads.default().initialize();
        console.log(`[AdMob] SDK initialized successfully in ${ADMOB_CONFIG.mode.toUpperCase()} mode.`);
      }

      isInitialized = true;
      notifyAdsReady();

      // 4. Preload initial interstitial & rewarded ads (skipped without consent)
      preloadMidtermInterstitial();
      preloadRewardedAd();

      return true;
    } catch (err) {
      console.log("[AdMob] Initialization failed gracefully:", err);
      isInitialized = true;
      return false;
    }
  })();

  return initPromise;
}

/**
 * Preload the Midterm Interstitial Ad so it is ready when a game session ends.
 */
export function preloadMidtermInterstitial() {
  dropExpiredAds();
  // initAdMob() preloads the first ad itself, once it has the consent answer
  if (isAdFree() || !isInitialized || !adsAllowed || isPreloadingInterstitial || preloadedInterstitial) {
    return;
  }
  const ads = getNativeAdMob();
  if (!ads) return;

  try {
    const adUnits = getActiveAdUnits();
    const adUnitId = isTestMode()
      ? ads.TestIds?.INTERSTITIAL || ADMOB_TEST_IDS.INTERSTITIAL
      : adUnits.INTERSTITIAL;

    isPreloadingInterstitial = true;
    const interstitial = ads.InterstitialAd.createForAdRequest(adUnitId, {
      requestNonPersonalizedAdsOnly: true,
    });

    const unsubLoaded = interstitial.addAdEventListener(ads.AdEventType.LOADED, () => {
      preloadedInterstitial = interstitial;
      interstitialLoadedAt = Date.now();
      isPreloadingInterstitial = false;
      unsubLoaded();
      unsubError();
    });

    const unsubError = interstitial.addAdEventListener(ads.AdEventType.ERROR, (error: unknown) => {
      console.log("[AdMob] Interstitial preload error:", error);
      preloadedInterstitial = null;
      isPreloadingInterstitial = false;
      unsubLoaded();
      unsubError();
    });

    interstitial.load();
  } catch (e) {
    console.log("[AdMob] Preload exception:", e);
    isPreloadingInterstitial = false;
  }
}

/**
 * Show Midterm Interstitial Ad at a natural game break.
 *
 * Every game calls this when it ends. The ad shows only if `interstitialIntervalMs` (3 minutes)
 * has passed since the app opened or since the last full-screen ad of any kind.
 * Never blocks the game; fails immediately if ad is not ready.
 */
export function showMidtermInterstitial(): Promise<boolean> {
  return new Promise((resolve) => {
    if (isAdFree() || !adInterval.isDue()) {
      resolve(false);
      return;
    }

    const ads = getNativeAdMob();
    if (!ads || !adsAllowed) {
      resolve(false);
      return;
    }

    // If preloaded ad is ready, display it
    dropExpiredAds();
    if (preloadedInterstitial) {
      const ad = preloadedInterstitial;
      preloadedInterstitial = null;
      let settled = false;

      const finish = (shown: boolean) => {
        if (settled) return;
        settled = true;
        unsubClosed();
        unsubError();
        if (shown) {
          adInterval.restart();
        }
        preloadMidtermInterstitial();
        resolve(shown);
      };

      const unsubClosed = ad.addAdEventListener(ads.AdEventType.CLOSED, () => {
        finish(true);
      });

      const unsubError = ad.addAdEventListener(ads.AdEventType.ERROR, (error: unknown) => {
        console.log("[AdMob] Preloaded interstitial show error:", error);
        finish(false);
      });

      try {
        Promise.resolve(ad.show()).catch((err) => {
          console.log("[AdMob] Preloaded interstitial show rejection:", err);
          finish(false);
        });
      } catch (err) {
        console.log("[AdMob] Preloaded interstitial show exception:", err);
        finish(false);
      }
      return;
    }

    // Not ready: skip it rather than hold up the results, and load one for next time
    preloadMidtermInterstitial();
    resolve(false);
  });
}

/**
 * Preload a Rewarded Ad so hints and continue rewards display immediately when requested.
 */
export function preloadRewardedAd(): void {
  dropExpiredAds();
  if (!isInitialized || !adsAllowed || isPreloadingRewarded || preloadedRewarded) {
    return;
  }
  const ads = getNativeAdMob();
  if (!ads) return;

  try {
    const adUnits = getActiveAdUnits();
    const adUnitId = isTestMode()
      ? ads.TestIds?.REWARDED || ADMOB_TEST_IDS.REWARDED
      : adUnits.REWARDED;

    isPreloadingRewarded = true;
    const rewarded = ads.RewardedAd.createForAdRequest(adUnitId, {
      requestNonPersonalizedAdsOnly: true,
    });

    const unsubLoaded = rewarded.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
      preloadedRewarded = rewarded;
      rewardedLoadedAt = Date.now();
      isPreloadingRewarded = false;
      unsubLoaded();
      unsubError();
    });

    const unsubError = rewarded.addAdEventListener(ads.AdEventType.ERROR, (error: unknown) => {
      console.log("[AdMob] Rewarded preload error:", error);
      preloadedRewarded = null;
      isPreloadingRewarded = false;
      unsubLoaded();
      unsubError();
    });

    rewarded.load();
  } catch (e) {
    console.log("[AdMob] Rewarded preload exception:", e);
    isPreloadingRewarded = false;
  }
}

/**
 * Show Rewarded Ad (used for Sudoku/Puzzle hints, continues, Daily Challenge, Kingdom, Results).
 *
 * Uses RewardedAdEventType.LOADED (required by react-native-google-mobile-ads; AdEventType.LOADED throws).
 * Prefers a preloaded ad instance for instant playback, with a safe 8s on-demand load timeout.
 */
export function showDailyChallengeRewardedAd(onReward: () => void): Promise<boolean> {
  return new Promise((resolve) => {
    const ads = getNativeAdMob();
    if (!ads || !adsAllowed) {
      resolve(false);
      return;
    }

    const presentAd = (rewarded: any, isPreloaded: boolean) => {
      let rewardEarned = false;
      let hasCalledReward = false;
      let settled = false;
      let unsubLoaded: (() => void) | null = null;

      const timeout = setTimeout(() => {
        if (!isPreloaded && !settled) {
          console.log("[AdMob] Rewarded ad load timed out.");
          finish(false);
        }
      }, 8000);

      const cleanup = () => {
        clearTimeout(timeout);
        if (unsubLoaded) unsubLoaded();
        unsubEarned();
        unsubClosed();
        unsubError();
      };

      const finish = (granted: boolean) => {
        if (settled) return;
        settled = true;
        cleanup();
        preloadRewardedAd();
        resolve(granted);
      };

      const unsubEarned = rewarded.addAdEventListener(
        ads.RewardedAdEventType.EARNED_REWARD,
        () => {
          rewardEarned = true;
          if (!hasCalledReward) {
            hasCalledReward = true;
            onReward();
          }
        }
      );

      const unsubClosed = rewarded.addAdEventListener(ads.AdEventType.CLOSED, () => {
        adInterval.restart();
        finish(rewardEarned);
      });

      const unsubError = rewarded.addAdEventListener(ads.AdEventType.ERROR, (error: unknown) => {
        console.log("[AdMob] Rewarded ad error:", error);
        finish(false);
      });

      const showNow = () => {
        clearTimeout(timeout);
        try {
          Promise.resolve(rewarded.show()).catch((err) => {
            console.log("[AdMob] Rewarded show rejection:", err);
            finish(false);
          });
        } catch (err) {
          console.log("[AdMob] Rewarded show exception:", err);
          finish(false);
        }
      };

      if (isPreloaded) {
        showNow();
      } else {
        unsubLoaded = rewarded.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
          if (!settled) {
            showNow();
          }
        });
        rewarded.load();
      }
    };

    try {
      dropExpiredAds();
      if (preloadedRewarded) {
        const readyAd = preloadedRewarded;
        preloadedRewarded = null;
        presentAd(readyAd, true);
        return;
      }

      const adUnits = getActiveAdUnits();
      const adUnitId = isTestMode()
        ? ads.TestIds?.REWARDED || ADMOB_TEST_IDS.REWARDED
        : adUnits.REWARDED;

      const rewarded = ads.RewardedAd.createForAdRequest(adUnitId, {
        requestNonPersonalizedAdsOnly: true,
      });

      presentAd(rewarded, false);
    } catch (err) {
      console.log("[AdMob] Rewarded ad exception:", err);
      preloadRewardedAd();
      resolve(false);
    }
  });
}

/**
 * Rewarded Ad for Kingdom Journey Continue (+30 Seconds).
 * Uses existing rewarded unit: ca-app-pub-1850810324754301/8605221933
 */
export const showKingdomRewardedAd = showDailyChallengeRewardedAd;
export const showRewardedAd = showDailyChallengeRewardedAd;

/**
 * Show Google UMP Privacy Options Form (Called from Settings -> Data & Privacy).
 */
export async function showPrivacyOptionsForm(): Promise<boolean> {
  const ads = getNativeAdMob();
  if (!ads || !ads.AdsConsent) {
    return false;
  }
  try {
    const consent = await ads.AdsConsent.showPrivacyOptionsForm();
    if (typeof consent?.canRequestAds === "boolean") {
      adsAllowed = consent.canRequestAds;
      notifyAdsReady();
    }
    return true;
  } catch (err) {
    console.log("[AdMob] Privacy options form error:", err);
    return false;
  }
}
