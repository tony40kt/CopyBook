package com.tony40kt.copybook;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    applyOrientationPolicy();
  }

  /**
   * 手機（短邊 < 600dp）固定橫屏；平板可自由旋轉（直屏或橫屏）。
   */
  private void applyOrientationPolicy() {
    Configuration configuration = getResources().getConfiguration();
    int screenLayout = configuration.screenLayout & Configuration.SCREENLAYOUT_SIZE_MASK;
    boolean isTablet = screenLayout >= Configuration.SCREENLAYOUT_SIZE_LARGE
        || configuration.smallestScreenWidthDp >= 600;

    setRequestedOrientation(
        isTablet
            ? ActivityInfo.SCREEN_ORIENTATION_FULL_USER
            : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
    );
  }
}
