import { useEffect } from "react";
import type { RefObject } from "react";
import WritingCanvas from "./WritingCanvas";
import type { PracticeItem, StrokeCanvasApi } from "../types";

interface PracticeScreenProps {
  item: PracticeItem | null;
  text: string;
  index: number;
  total: number;
  onBack: () => void;
  onOpenSettings: () => void;
  onPronounce: () => void;
  onClear: () => void;
  onCheck: () => void;
  canvasRef: RefObject<StrokeCanvasApi | null>;
  brushSize: number;
  brushColor: string;
  gridType: string;
  toleranceLevel: string;
  clearSignal: number;
  showStrokeOrder: boolean;
}

const BookIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 5.4A2.4 2.4 0 0 1 6.4 3H11v16H6.4A2.4 2.4 0 0 0 4 21.4z" />
    <path d="M20 5.4A2.4 2.4 0 0 0 17.6 3H13v16h4.6A2.4 2.4 0 0 1 20 21.4z" />
  </svg>
);

const GearIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.1 14.6a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 1 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a1.9 1.9 0 1 1-3.8 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a1.9 1.9 0 1 1-2.7-2.7l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a1.9 1.9 0 1 1 0-3.8h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a1.9 1.9 0 1 1 3.8 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a1.9 1.9 0 1 1 0 3.8h-.2a1.6 1.6 0 0 0-1.5 1z" />
  </svg>
);

const SpeakIcon = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 10v4a1 1 0 0 0 1 1h3l4 3.5V5.5L8 9H5a1 1 0 0 0-1 1z" />
    <path d="M16.5 8.5a5 5 0 0 1 0 7" />
    <path d="M19 6a8.5 8.5 0 0 1 0 12" />
  </svg>
);

const ClearIcon = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 16.5 12.5 8a2.5 2.5 0 0 1 3.5 0l3 3a2.5 2.5 0 0 1 0 3.5L15 20H8z" />
    <path d="M8.5 12.5 15 19" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5 10 17.5 19.5 7" />
  </svg>
);

/**
 * 極簡練習畫面（方案 B2）：
 * 左上書本（返回）、中上題目膠囊、右上齒輪（設定）、
 * 中間全屏畫布、底部發音／完成／清除。
 * 整個畫面固定一屏，不允許滾動。
 */
export default function PracticeScreen({
  item,
  text,
  index,
  total,
  onBack,
  onOpenSettings,
  onPronounce,
  onClear,
  onCheck,
  canvasRef,
  brushSize,
  brushColor,
  gridType,
  toleranceLevel,
  clearSignal,
  showStrokeOrder,
}: PracticeScreenProps) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <main className="practice-shell">
      <header className="practice-top">
        <button type="button" className="practice-icon" aria-label="返回" onClick={onBack}>
          <BookIcon />
        </button>

        <div className="practice-title">
          {text}
          <span>
            {index} / {total}
          </span>
        </div>

        <button type="button" className="practice-icon" aria-label="設定" onClick={onOpenSettings}>
          <GearIcon />
        </button>
      </header>

      <div className="practice-canvas-area">
        <WritingCanvas
          ref={canvasRef}
          item={item}
          practiceMode="writing"
          brushSize={brushSize}
          brushColor={brushColor}
          gridType={gridType}
          toleranceLevel={toleranceLevel}
          clearSignal={clearSignal}
          showStrokeOrder={showStrokeOrder}
          fillHeight
        />
      </div>

      <div className="practice-actions">
        <button type="button" className="practice-round" aria-label="發音" onClick={onPronounce}>
          <SpeakIcon />
        </button>
        <button type="button" className="practice-check" aria-label="完成" onClick={onCheck}>
          <CheckIcon />
        </button>
        <button type="button" className="practice-round" aria-label="清除" onClick={onClear}>
          <ClearIcon />
        </button>
      </div>
    </main>
  );
}
