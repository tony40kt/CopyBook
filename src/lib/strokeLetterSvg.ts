import { STROKE_ORDER } from "../data/strokeOrder";

const TENSION = 1 / 6;
export const SVG_WIDTH = 70;
export const SVG_HEIGHT = 145;
const BASELINE = 100;
const LOWER_X_START = 0.42;
const LOWER_X_TOP_IN_BOX = 0.28;

export interface StrokeDotPath {
  dot: { cx: number; cy: number; r: number };
}

export interface StrokeLinePath {
  d: string;
}

export type RenderedStroke = StrokeDotPath | StrokeLinePath;

export interface StrokeLetterSvg {
  viewBox: string;
  paths: RenderedStroke[];
}

/** 與畫布相同的座標映射（0~1 → SVG 單位） */
function mapPoint(u: number, v: number, isLower: boolean): [number, number] {
  const x = u * SVG_WIDTH;
  if (!isLower) return [x, v * BASELINE];
  if (v <= LOWER_X_START) {
    return [x, (v / LOWER_X_START) * LOWER_X_TOP_IN_BOX * BASELINE];
  }
  const ratio = (v - LOWER_X_START) / (1 - LOWER_X_START);
  return [x, (LOWER_X_TOP_IN_BOX + ratio * (1 - LOWER_X_TOP_IN_BOX)) * BASELINE];
}

function smoothPath(points: Array<[number, number]>): string {
  if (points.length === 1) return "";
  if (points.length === 2) {
    return `M${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)} L${points[1][0].toFixed(2)} ${points[1][1].toFixed(2)}`;
  }
  const get = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  let d = `M${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    d +=
      ` C${(p1[0] + (p2[0] - p0[0]) * TENSION).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) * TENSION).toFixed(2)}` +
      ` ${(p2[0] - (p3[0] - p1[0]) * TENSION).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) * TENSION).toFixed(2)}` +
      ` ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

/**
 * 由筆順資料建立可供 React 渲染的 SVG 路徑。
 * 幾何與畫布渲染完全共用（同一 0~1 資料、同一平滑方式、同一寬高比）。
 */
export function buildStrokeLetterSvg(text: string): StrokeLetterSvg | null {
  if (!text || text.length !== 1) return null;

  const upper = (STROKE_ORDER as any).upper;
  const lower = (STROKE_ORDER as any).lower;

  let strokes: Array<{ d: number[][]; dot?: boolean }> | null = null;
  let isLower = false;

  if (/[A-Z]/.test(text)) strokes = upper[text] ?? null;
  else if (/[a-z]/.test(text)) {
    strokes = lower[text] ?? null;
    isLower = true;
  }
  if (!strokes) return null;

  const paths: RenderedStroke[] = strokes.map((stroke) => {
    const points = stroke.d.map(
      ([u, v]) => mapPoint(u, v, isLower) as [number, number]
    );
    if (stroke.dot) {
      return { dot: { cx: points[0][0], cy: points[0][1], r: 4.6 } };
    }
    return { d: smoothPath(points) };
  });

  return { viewBox: `0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`, paths };
}

/** 是否可由此資料渲染（單一英文字母） */
export function canRenderStrokeLetter(text: string): boolean {
  return Boolean(buildStrokeLetterSvg(text));
}
