import { useEffect, useState } from "react";
import {
  getSavedBgmEnabled,
  setSavedBgmEnabled,
  getSavedVolume,
  setSavedVolume,
  playBgm,
  pauseBgm,
} from "../services/audioManager";
import {
  getSavedTtsRate,
  setSavedTtsRate,
  getSavedTtsVolume,
  setSavedTtsVolume,
  getSavedZhVoice,
  setSavedZhVoice,
} from "../services/tts";

const STROKE_ORDER_KEY = "copybook_show_stroke_order";

/**
 * 讀取英文筆順提示開關，預設為開啟。
 * @returns {boolean} 是否顯示筆順提示。
 */
function getSavedStrokeOrder() {
  try {
    const raw = localStorage.getItem(STROKE_ORDER_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

/**
 * 使用者偏好設定：背景音樂、TTS 發音、英文筆順提示。
 * 每個設定各自持久化到 localStorage，與練習進度分開。
 *
 * @returns {{
 *   bgmEnabled: boolean, setBgmEnabled: Function,
 *   bgmVolume: number, setBgmVolume: Function,
 *   ttsRate: number, setTtsRate: Function,
 *   ttsVolume: number, setTtsVolume: Function,
 *   zhVoice: string, setZhVoice: Function,
 *   showStrokeOrder: boolean, setShowStrokeOrder: Function,
 * }}
 */
export default function usePreferences() {
  const [bgmEnabled, setBgmEnabled] = useState(getSavedBgmEnabled);
  const [bgmVolume, setBgmVolume] = useState(getSavedVolume);

  const [ttsRate, setTtsRate] = useState(getSavedTtsRate);
  const [ttsVolume, setTtsVolume] = useState(getSavedTtsVolume);
  const [zhVoice, setZhVoice] = useState(getSavedZhVoice);

  const [showStrokeOrder, setShowStrokeOrder] = useState(getSavedStrokeOrder);

  useEffect(() => {
    setSavedBgmEnabled(bgmEnabled);
    if (bgmEnabled) playBgm();
    else pauseBgm();
  }, [bgmEnabled]);

  useEffect(() => {
    setSavedVolume(bgmVolume);
  }, [bgmVolume]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") pauseBgm();
      else if (bgmEnabled) playBgm();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [bgmEnabled]);

  useEffect(() => {
    setSavedTtsRate(ttsRate);
  }, [ttsRate]);

  useEffect(() => {
    setSavedTtsVolume(ttsVolume);
  }, [ttsVolume]);

  useEffect(() => {
    setSavedZhVoice(zhVoice);
  }, [zhVoice]);

  useEffect(() => {
    try {
      localStorage.setItem(STROKE_ORDER_KEY, showStrokeOrder ? "true" : "false");
    } catch (error) {
      console.warn("[CopyBook] 儲存筆順提示設定失敗：", error);
    }
  }, [showStrokeOrder]);

  return {
    bgmEnabled,
    setBgmEnabled,
    bgmVolume,
    setBgmVolume,
    ttsRate,
    setTtsRate,
    ttsVolume,
    setTtsVolume,
    zhVoice,
    setZhVoice,
    showStrokeOrder,
    setShowStrokeOrder,
  };
}
