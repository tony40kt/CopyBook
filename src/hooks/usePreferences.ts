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

/** 讀取英文筆順提示開關，預設為開啟。 */
function getSavedStrokeOrder(): boolean {
  try {
    const raw = localStorage.getItem(STROKE_ORDER_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export interface PreferencesState {
  bgmEnabled: boolean;
  setBgmEnabled: (value: boolean) => void;
  bgmVolume: number;
  setBgmVolume: (value: number) => void;
  ttsRate: number;
  setTtsRate: (value: number) => void;
  ttsVolume: number;
  setTtsVolume: (value: number) => void;
  zhVoice: string;
  setZhVoice: (value: string) => void;
  showStrokeOrder: boolean;
  setShowStrokeOrder: (value: boolean) => void;
}

/**
 * 使用者偏好設定：背景音樂、TTS 發音、英文筆順提示。
 * 每個設定各自持久化到 localStorage，與練習進度分開。
 */
export default function usePreferences(): PreferencesState {
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(getSavedBgmEnabled);
  const [bgmVolume, setBgmVolume] = useState<number>(getSavedVolume);

  const [ttsRate, setTtsRate] = useState<number>(getSavedTtsRate);
  const [ttsVolume, setTtsVolume] = useState<number>(getSavedTtsVolume);
  const [zhVoice, setZhVoice] = useState<string>(getSavedZhVoice);

  const [showStrokeOrder, setShowStrokeOrder] = useState<boolean>(getSavedStrokeOrder);

  useEffect(() => {
    setSavedBgmEnabled(bgmEnabled);
    if (bgmEnabled) void playBgm();
    else pauseBgm();
  }, [bgmEnabled]);

  useEffect(() => {
    setSavedVolume(bgmVolume);
  }, [bgmVolume]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") pauseBgm();
      else if (bgmEnabled) void playBgm();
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
