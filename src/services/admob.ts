import { MONETIZATION_ENABLED } from "../config/diagnosticBuild";

/**
 * TestFlight diagnostic build: monetization disabled.
 * Keep API surface so UI/business code remains reversible.
 */
export async function initializeAds() {
  return false;
}

export async function showHomeBanner() {
  return;
}

export async function hideHomeBanner() {
  return;
}

export async function removeHomeBanner() {
  return;
}

export async function showRewardedAd() {
  return {
    rewarded: MONETIZATION_ENABLED,
    simulated: true,
    reason: "diagnostic-build-monetization-disabled",
  };
}

export async function showAdPrivacyOptions() {
  return false;
}
