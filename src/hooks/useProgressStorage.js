import { useEffect, useState } from "react";

const STORAGE_KEY = "copybook_v43_progress";
const LEGACY_STORAGE_KEY = "copybook_v42_progress";
const SETTINGS_VERSION = 2;

/** 目前產品僅支援寫字模式；保留欄位供既有進度格式使用。 */
export const DEFAULT_PRACTICE_MODE = "writing";

function loadSavedProgress() {
  if (typeof window === "undefined") return {};
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    console.warn("[CopyBook] 讀取本機進度失敗：", error);
    return {};
  }
}

/**
 * 標準化舊版關卡星星資料格式（舊版 key 沒有 "::mode"）。
 * @param {Object} storedStars 本機讀出的舊版星星資料
 * @returns {Object} 標準化後的關卡索引物件
 */
export function normalizeStoredStars(storedStars = {}) {
  return Object.fromEntries(
    Object.entries(storedStars).map(([key, value]) => [
      key.includes("::") ? key : `${key}::writing`,
      value,
    ])
  );
}

/**
 * 練習進度與書寫偏好：星星、完成數、筆色、格線、評分寬容度。
 * 全部寫入單一 localStorage 記錄（copybook_v43_progress）。
 *
 * @returns {{
 *   starsByLevel: Object, setStarsByLevel: Function,
 *   completedCount: number, setCompletedCount: Function,
 *   brushColor: string, setBrushColor: Function,
 *   gridType: string, setGridType: Function,
 *   toleranceLevel: string, setToleranceLevel: Function,
 *   clearStoredProgress: Function,
 * }}
 */
export default function useProgressStorage() {
  const [savedProgress] = useState(loadSavedProgress);

  const [starsByLevel, setStarsByLevel] = useState(() =>
    normalizeStoredStars(savedProgress.starsByLevel || {})
  );
  const [completedCount, setCompletedCount] = useState(
    savedProgress.completedCount || 0
  );
  const [brushColor, setBrushColor] = useState(
    savedProgress.brushColor || "#111111"
  );
  const [gridType, setGridType] = useState(savedProgress.gridType || "tian");
  const [toleranceLevel, setToleranceLevel] = useState(
    savedProgress.toleranceLevel || "standard"
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          settingsVersion: SETTINGS_VERSION,
          starsByLevel,
          completedCount,
          brushColor,
          gridType,
          defaultPracticeMode: DEFAULT_PRACTICE_MODE,
          toleranceLevel,
          savedAt: new Date().toISOString(),
        })
      );
    } catch (error) {
      console.warn("[CopyBook] 儲存進度失敗：", error);
    }
  }, [starsByLevel, completedCount, brushColor, gridType, toleranceLevel]);

  /** 清除已儲存的練習進度（不影響購買或廣告解鎖權益）。 */
  const clearStoredProgress = () => {
    setStarsByLevel({});
    setCompletedCount(0);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (error) {
      console.warn("[CopyBook] 清除進度失敗：", error);
    }
  };

  return {
    starsByLevel,
    setStarsByLevel,
    completedCount,
    setCompletedCount,
    brushColor,
    setBrushColor,
    gridType,
    setGridType,
    toleranceLevel,
    setToleranceLevel,
    clearStoredProgress,
  };
}
