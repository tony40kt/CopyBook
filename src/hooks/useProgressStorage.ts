import { useEffect, useState } from "react";

const STORAGE_KEY = "copybook_v43_progress";
const LEGACY_STORAGE_KEY = "copybook_v42_progress";
const SETTINGS_VERSION = 2;

/** 目前產品僅支援寫字模式；保留欄位供既有進度格式使用。 */
export const DEFAULT_PRACTICE_MODE = "writing";

export type StarsByLevel = Record<string, number>;

export interface ProgressStorageState {
  starsByLevel: StarsByLevel;
  setStarsByLevel: (updater: (previous: StarsByLevel) => StarsByLevel) => void;
  completedCount: number;
  setCompletedCount: (updater: (previous: number) => number) => void;
  brushColor: string;
  setBrushColor: (color: string) => void;
  gridType: string;
  setGridType: (gridType: string) => void;
  toleranceLevel: string;
  setToleranceLevel: (level: string) => void;
  clearStoredProgress: () => void;
}

interface StoredProgress {
  starsByLevel?: Record<string, unknown>;
  completedCount?: number;
  brushColor?: string;
  gridType?: string;
  toleranceLevel?: string;
}

function loadSavedProgress(): StoredProgress {
  if (typeof window === "undefined") return {};
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredProgress) : {};
  } catch (error) {
    console.warn("[CopyBook] 讀取本機進度失敗：", error);
    return {};
  }
}

/** 標準化舊版關卡星星資料格式（舊版 key 沒有 "::mode"）。 */
export function normalizeStoredStars(
  storedStars: Record<string, unknown> = {}
): StarsByLevel {
  return Object.fromEntries(
    Object.entries(storedStars).map(([key, value]) => [
      key.includes("::") ? key : `${key}::writing`,
      Number(value) || 0,
    ])
  );
}

/**
 * 練習進度與書寫偏好：星星、完成數、筆色、格線、評分寬容度。
 * 全部寫入單一 localStorage 記錄（copybook_v43_progress）。
 */
export default function useProgressStorage(): ProgressStorageState {
  const [savedProgress] = useState<StoredProgress>(loadSavedProgress);

  const [starsByLevel, setStarsByLevel] = useState<StarsByLevel>(() =>
    normalizeStoredStars(savedProgress.starsByLevel || {})
  );
  const [completedCount, setCompletedCount] = useState<number>(
    savedProgress.completedCount || 0
  );
  const [brushColor, setBrushColor] = useState<string>(
    savedProgress.brushColor || "#111111"
  );
  const [gridType, setGridType] = useState<string>(savedProgress.gridType || "tian");
  const [toleranceLevel, setToleranceLevel] = useState<string>(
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
    setStarsByLevel(() => ({}));
    setCompletedCount(() => 0);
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
