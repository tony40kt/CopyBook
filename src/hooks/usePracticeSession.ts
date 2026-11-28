import { useCallback, useRef, useState } from "react";
import type { RefObject, SetStateAction, Dispatch } from "react";
import type {
  DoodleEvaluationResult,
  StrokeCanvasApi,
  WritingEvaluationResult,
} from "../types";

export type EvaluationSnapshot = (WritingEvaluationResult | DoodleEvaluationResult) | null;

export interface PracticeSessionState {
  canvasApiRef: RefObject<StrokeCanvasApi | null>;
  clearSignal: number;
  clearSessionCanvas: () => void;
  scoreModalOpen: boolean;
  setScoreModalOpen: Dispatch<SetStateAction<boolean>>;
  modalStars: number;
  setModalStars: Dispatch<SetStateAction<number>>;
  lastResult: EvaluationSnapshot;
  setLastResult: Dispatch<SetStateAction<EvaluationSnapshot>>;
  lastStars: number;
  setLastStars: Dispatch<SetStateAction<number>>;
  resetSession: () => void;
}

/**
 * 練習工作階段：畫布 API ref、清除訊號、評分對話框狀態與最新結果。
 * 只管理練習期間的 UI 狀態，不涉評分計算本身。
 */
export default function usePracticeSession(): PracticeSessionState {
  const canvasApiRef = useRef<StrokeCanvasApi | null>(null);

  const [clearSignal, setClearSignal] = useState(0);
  const [scoreModalOpen, setScoreModalOpen] = useState(false);
  const [modalStars, setModalStars] = useState(0);
  const [lastResult, setLastResult] = useState<EvaluationSnapshot>(null);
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
