let bgm: HTMLAudioElement | null = null;

const STORAGE_KEY = "copybook_bgm_enabled";
const VOLUME_KEY = "copybook_bgm_volume";

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number(v)));
}

function ensureAudio() {
  if (!bgm) {
    bgm = new Audio("/audio/bgm-main.mp3");
    bgm.loop = true;
    bgm.preload = "auto";
    bgm.volume = getSavedVolume();
  }
  return bgm;
}

export function getSavedBgmEnabled() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true; // ✅ 預設開啟
    return raw === "true";
  } catch {
    return true;
  }
}

export function setSavedBgmEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    return;
  }
}

export function getSavedVolume() {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw === null) return 0.3; // ✅ 預設 30%
    return clamp(Number(raw), 0, 1);
  } catch {
    return 0.3;
  }
}

export function setSavedVolume(volume: number): void {
  const v = clamp(volume, 0, 1);
  if (bgm) bgm.volume = v;
  try {
    localStorage.setItem(VOLUME_KEY, String(v));
  } catch {
    return;
  }
}

export function getCurrentBgmVolume() {
  return bgm ? bgm.volume : getSavedVolume();
}

export function setBgmVolumeImmediate(volume: number): void {
  const v = clamp(volume, 0, 1);
  ensureAudio().volume = v;
}

export async function playBgm() {
  const audio = ensureAudio();
  try {
    await audio.play();
  } catch (err) {
    console.warn("BGM play blocked:", err);
  }
}

export function pauseBgm() {
  if (bgm) bgm.pause();
}