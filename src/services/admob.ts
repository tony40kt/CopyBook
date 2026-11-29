import { Capacitor } from "@capacitor/core";
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
  MaxAdContentRating,
} from "@capacitor-community/admob";

const isNative = Capacitor.isNativePlatform();
const platform = Capacitor.getPlatform();
const isIOS = platform === "ios";

/**
 * iOS 需要獨立的 AdMob App ID（同 Android 唔共用）。
 * 未設定 VITE_ADMOB_IOS_APP_ID 前，iOS 一律停用廣告，
 * 避免 Google Mobile Ads SDK 以錯誤 App ID 初始化而閃退。
 */
const iosAppId = (import.meta.env.VITE_ADMOB_IOS_APP_ID || "").trim();
const adsEnabled = isNative && (!isIOS || iosAppId.length > 0);

/**
 * 正式版：
 * .env.production 設 VITE_ADMOB_TESTING=false
 * 開發版：
 * .env.development 設 VITE_ADMOB_TESTING=true
 */
const isTesting = import.meta.env.VITE_ADMOB_TESTING !== "false";

const bannerAdId =
  import.meta.env.VITE_ADMOB_BANNER_ID ||
  "ca-app-pub-3940256099942544/6300978111";

const rewardedAdId =
  import.meta.env.VITE_ADMOB_REWARDED_ID ||
  "ca-app-pub-3940256099942544/5224354917";

let sdkInitialized = false;
let consentChecked = false;
let consentRequestInFlight: Promise<boolean> | null = null;
let canRequestAds = false;
let privacyOptionsRequired = false;

export async function initializeAds() {
  if (!isNative || !adsEnabled) return false;
  if (consentChecked) return canRequestAds;
  if (consentRequestInFlight) return consentRequestInFlight;

  consentRequestInFlight = (async () => {
    if (!sdkInitialized) {
      await AdMob.initialize({
        initializeForTesting: isTesting,
        // Play Console includes child age groups. Serve child-directed, non-personalized,
        // General-rated ads to every user rather than collecting age data in the app.
        tagForChildDirectedTreatment: true,
        tagForUnderAgeOfConsent: true,
        maxAdContentRating: MaxAdContentRating.General,
      });
      sdkInitialized = true;
    }

    let consentInfo = await AdMob.requestConsentInfo();
    if (
      consentInfo.status === AdmobConsentStatus.REQUIRED &&
      consentInfo.isConsentFormAvailable
    ) {
      consentInfo = await AdMob.showConsentForm();
    }

    canRequestAds = consentInfo.canRequestAds === true;
    privacyOptionsRequired =
      consentInfo.privacyOptionsRequirementStatus === "REQUIRED";
    consentChecked = true;
    return canRequestAds;
  })();

  try {
    return await consentRequestInFlight;
  } finally {
    consentRequestInFlight = null;
  }
}

export async function showHomeBanner() {
  if (!isNative || !adsEnabled) return;

  if (!(await initializeAds())) return;

  await AdMob.showBanner({
    adId: bannerAdId,
    adSize: BannerAdSize.ADAPTIVE_BANNER,
    position: BannerAdPosition.BOTTOM_CENTER,
    margin: 0,
    isTesting,
    npa: true,
  });
}

export async function hideHomeBanner() {
  if (!isNative || !adsEnabled) return;
  await AdMob.hideBanner();
}

export async function removeHomeBanner() {
  if (!isNative || !adsEnabled) return;
  await AdMob.removeBanner();
}

export async function showRewardedAd() {
  if (!isNative || !adsEnabled) {
    // 瀏覽器測試時模擬成功
    return { rewarded: true, simulated: true };
  }

  if (!(await initializeAds())) {
    return { rewarded: false, reason: "consent-unavailable" };
  }

  await AdMob.prepareRewardVideoAd({
    adId: rewardedAdId,
    isTesting,
    npa: true,
  });

  const reward = await AdMob.showRewardVideoAd();
  return {
    rewarded: Number(reward?.amount) > 0,
    amount: Number(reward?.amount) || 0,
    type: reward?.type || "",
  };
}

export async function showAdPrivacyOptions() {
  if (!isNative || !adsEnabled) return false;
  await initializeAds();
  if (!privacyOptionsRequired) return false;

  await AdMob.showPrivacyOptionsForm();
  const consentInfo = await AdMob.requestConsentInfo();
  canRequestAds = consentInfo.canRequestAds === true;
  privacyOptionsRequired =
    consentInfo.privacyOptionsRequirementStatus === "REQUIRED";
  return true;
}
