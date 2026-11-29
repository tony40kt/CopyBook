/**
 * AdMob 設定（非機密；每平台獨立 App ID 及版位）。
 * 可用環境變數覆寫，方便測試或臨時抽換。
 */
export interface AdmobPlatformIds {
  appId: string;
  banner: string;
  rewarded: string;
}

export const ADMOB_IDS: { android: AdmobPlatformIds; ios: AdmobPlatformIds } = {
  android: {
    appId: "ca-app-pub-6534294537643972~7759997441",
    banner: "ca-app-pub-6534294537643972/2492348574",
    rewarded: "ca-app-pub-6534294537643972/3442788964",
  },
  ios: {
    appId: "ca-app-pub-6534294537643972~3165914808",
    banner: "ca-app-pub-6534294537643972/8051797010",
    rewarded: "ca-app-pub-6534294537643972/4095853098",
  },
};

/** Google 官方測試版位（開發用）。 */
export const ADMOB_TEST_IDS: AdmobPlatformIds = {
  // Google 官方 iOS 測試 App ID（Android 測試 App ID 不同，測試時兩者皆可）
  appId: "ca-app-pub-3940256099942544~1458002511",
  banner: "ca-app-pub-3940256099942544/2934735716",
  rewarded: "ca-app-pub-3940256099942544/1712485313",
};
