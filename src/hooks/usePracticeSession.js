import { useCallback, useRef, useState } from "react";

/**
 * 練習工作階段：畫布 API ref、清除訊號、評分對話框狀態與最新結果。
 * 只管理練習期間的 UI 狀態，不涉評分計算本身。
 *
 * @returns {{
 *   canvasApiRef: Object, clearSignal: number, clearSessionCanvas: Function,
 *   scoreModalOpen: boolean, setScoreModalOpen: Function,
 *   modalStars: number, setModalStars: Function,
 *   lastResult: Object|null, setLastResult: Function,
 *   lastStars: number, setLastStars: Function,
 *   resetSession: Function,
 * }}
 */
export default function usePracticeSession() {
  const canvasApiRef = useRef(null);

  const [clearSignal, setClearSignal] = useState(0);
  const [scoreModalOpen, setScoreModalOpen] = useState(false);
  const [modalStars, setModalStars] = useState(0);
  const [lastResult, setLastResult] = useState(null);
  const [lastStars, setLastStars] = useState(0);

  /** 遞增清除訊號，通知畫布重設筆跡。 */
  const clearSessionCanvas = useCallback(() => {
    setClearSignal((signal) => signal + 1);
  }, []);

  /** 換關卡／重寫前重設本次練習狀態。 */
  const resetSession = useCallback(() => {
    setClearSignal((signal) => signal + 1);
    setLastStars(0);
    setScoreModalOpen(false);
    setLastResult(null);
    setModalStars(0);
  }, []);

  return {
    canvasApiRef,
    clearSignal,
    clearSessionCanvas,
    scoreModalOpen,
    setScoreModalOpen,
    modalStars,
    setModalStars,
    lastResult,
    setLastResult,
    lastStars,
    setLastStars,
    resetSession,
  };
}
