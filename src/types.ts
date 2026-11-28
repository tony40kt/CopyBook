/**
 * 共用型別定義。
 * 由 JS 逐步遷移到 TS 期間，這裡集中放置跨模組共用的結構。
 */

/** 畫布上的一個取樣點（CSS px，相對畫布左上角）。 */
export interface StrokePoint {
  x: number;
  y: number;
  /** 取樣時間（毫秒） */
  t: number;
  pressure: number;
  pointerType: string;
}

/** 一筆完整筆跡。 */
export interface Stroke {
  id: string;
  mode: "writing" | "doodle";
  color: string;
  brushSize: number;
  pointerType?: string;
  points: StrokePoint[];
}

/** 畫布尺寸（CSS px + device pixel ratio）。 */
export interface CanvasSize {
  width: number;
  height: number;
  dpr: number;
}

/** 題目提示字的樣式設定。 */
export interface GuideStyle {
  fontFamily?: string;
  fontWeight?: number;
  fitMode?: string;
  maxScale?: number;
  letterSpacing?: number;
  innerPadding?: number;
}

/** 評分設定。 */
export interface EvaluationConfig {
  profileId: string;
  passThreshold: number;
  starThresholds: [number, number, number] | number[];
  segmentStrategy: "whole" | "perCharacter";
}

/** 可送入畫布與評分的最小題目結構（一般關卡與每日挑戰共用）。 */
export interface PracticeItem {
  id?: string;
  text: string;
  hint?: string;
  language?: string;
  unit?: string;
  type?: string;
  mode?: string;
  supportedModes?: string[];
  guide?: GuideStyle;
  evaluation?: Partial<EvaluationConfig>;
  segments?: Array<{ id: string; text: string }>;
}

/** 結果彈窗使用的完整評測資料。 */
export interface LastEvaluationResult extends CanvasEvaluation {
  stars?: number;
  text?: string;
  unit?: string;
  language?: string;
}

/** 課程中的一個練習項目。 */
export interface CurriculumItem {
  id: string;
  text: string;
  char: string;
  hint: string;
  language: "english" | "chinese";
  unit: "char" | "word";
  type: string;
  mode: "writing" | "doodle";
  supportedModes?: string[];
  guide: GuideStyle;
  evaluation: EvaluationConfig;
  segments?: Array<{ id: string; text: string }>;
}

/** 課程分類的解鎖條件。 */
export interface GroupUnlock {
  type: "none" | "requireGroupsAllOneStar" | "requireZhLayersTwentyStars";
  groups?: string[];
  description?: string;
}

/** 課程分類。 */
export interface CurriculumGroup {
  id: string;
  title: string;
  description: string;
  recommendedMode: "writing" | "doodle";
  items: CurriculumItem[];
  unlock: GroupUnlock;
}

/** 一個語言的課程資料。 */
export interface CurriculumLanguage {
  key: string;
  label: string;
  groups: CurriculumGroup[];
}

/** 塗鴉評分結果。 */
export interface DoodleEvaluationResult {
  mode: "doodle";
  passed: boolean;
  score: number;
  activity: number;
  spread: number;
  control: number;
  passThreshold: number;
  starThresholds: number[];
  toleranceLabel: string;
  profileId: string;
}

/** 畫布評測回傳值（寫字或塗鴉，附筆跡統計）。 */
export interface CanvasEvaluation {
  mode: string;
  passed: boolean;
  score: number;
  starThresholds: number[];
  toleranceLabel?: string;
  coverage?: number;
  precision?: number;
  containment?: number;
  activity?: number;
  spread?: number;
  control?: number;
  strokeCount?: number;
  pointCount?: number;
  [key: string]: unknown;
}

/** WritingCanvas 透過 ref 提供的指令式 API。 */
export interface StrokeCanvasApi {
  clearCanvas: () => void;
  evaluateTracing: () => CanvasEvaluation | null;
  getStrokeData: () => { canvasSize: CanvasSize; strokes: Stroke[] };
}

/** 寫字評分結果。 */
export interface WritingEvaluationResult {
  mode: "writing";
  passed: boolean;
  score: number;
  coverage: number;
  precision: number;
  containment: number;
  overflowRatio: number;
  inkRatio: number;
  grossOverflowRatio?: number;
  strokeCoverage: number[];
  minStrokeCoverage: number;
  passThreshold: number;
  starThresholds: number[];
  toleranceLabel: string;
  profileId: string;
  strokeCount?: number;
  pointCount?: number;
}
