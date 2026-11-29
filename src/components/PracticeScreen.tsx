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

/** 童趣風：用 emoji 做大圖示，配合白底圓形按鈕 */
const BookIcon = () => <span className="practice-emoji" aria-hidden="true">📖</span>;
const GearIcon = () => <span className="practice-emoji" aria-hidden="true">⚙️</span>;
const SpeakIcon = () => <span className="practice-emoji practice-emoji-lg" aria-hidden="true">🔊</span>;
const ClearIcon = () => <span className="practice-emoji practice-emoji-lg" aria-hidden="true">🧽</span>;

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
