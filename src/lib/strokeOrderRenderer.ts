import { getStrokeOrder } from "../data/strokeOrder";

const TENSION = 1 / 6;
/** 所有筆順資料共用的寬高比（0~1 座標的橫向單位 * ASPECT = 實際寬度） */
export const STROKE_ASPECT = 0.7;
const LOWER_X_START = 0.42;
const LOWER_X_TOP_IN_BOX = 0.28;

export interface GuideLayout {
  x: number;
  y: number;
  fontSize: number;
  fontWeight?: number;
  fontFamily?: string;
}

export interface LetterBox {
  x: number;
  y: number;
  width: number;
  height: number;
  baseline: number;
  xHeightTop: number;
  caseType: "upper" | "lower";
}

export interface StrokeOrderColors {
  line?: string;
  accent?: string;
}

interface StrokeShape {
  d: number[][];
  label: number[];
  dot?: boolean;
}

interface StrokeOrderInfo {
  case: "upper" | "lower";
  strokes: StrokeShape[];
}

const boxCache = new Map<string, LetterBox>();

/** 取得字母的 0~1 對應方框（固定比例，唔依賴字型度量）。 */
export function computeLetterBox({
  layout,
  caseType = "upper",
  letter = "",
}: {
  layout: GuideLayout;
  caseType?: "upper" | "lower";
  letter?: string;
}): LetterBox {
  const cacheKey = [
    letter,
    caseType,
    layout?.fontSize || 48,
    layout?.x || 0,
    layout?.y || 0,
  ].join("|");

  const cached = boxCache.get(cacheKey);
  if (cached) return cached;

  const fontSize = layout?.fontSize || 48;
  const height = fontSize * 0.78;
  const baseline = (layout?.y || 0) + fontSize * 0.36;
  const top = baseline - height;
  const width = height * STROKE_ASPECT;

  const result: LetterBox = {
    x: (layout?.x || 0) - width / 2,
    y: top,
    width,
    height,
    baseline,
    xHeightTop: baseline - height * (1 - LOWER_X_TOP_IN_BOX),
    caseType,
  };

  if (boxCache.size > 64) boxCache.clear();
  boxCache.set(cacheKey, result);
  return result;
}

/**
 * 將資料座標 (0~1) 映射到畫布像素。
 * 小寫在 0.42 位置設折點：x-height 佔方框 0.28~1.0。
 */
export function mapStrokePoint(
  box: LetterBox,
  u: number,
  v: number
): [number, number] {
  const x = box.x + u * box.width;
  if (box.caseType === "upper") {
    return [x, box.y + v * box.height];
  }
  if (v <= LOWER_X_START) {
    return [x, box.y + (v / LOWER_X_START) * LOWER_X_TOP_IN_BOX * box.height];
  }
  const ratio = (v - LOWER_X_START) / (1 - LOWER_X_START);
  return [x, box.y + (LOWER_X_TOP_IN_BOX + ratio * (1 - LOWER_X_TOP_IN_BOX)) * box.height];
}

function traceSmoothPath(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>
): void {
  if (!points.length) return;
  ctx.moveTo(points[0][0], points[0][1]);
  if (points.length === 2) {
    ctx.lineTo(points[1][0], points[1][1]);
    return;
  }
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    ctx.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * TENSION,
      p1[1] + (p2[1] - p0[1]) * TENSION,
      p2[0] - (p3[0] - p1[0]) * TENSION,
      p2[1] - (p3[1] - p1[1]) * TENSION,
      p2[0],
      p2[1]
    );
  }
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  tip: [number, number],
  angle: number,
  size: number
): void {
  const backX = tip[0] - Math.cos(angle) * size;
  const backY = tip[1] - Math.sin(angle) * size;
  const halfW = size * 0.44;
  const nx = Math.cos(angle + Math.PI / 2) * halfW;
  const ny = Math.sin(angle + Math.PI / 2) * halfW;

  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1]);
  ctx.lineTo(backX + nx, backY + ny);
  ctx.lineTo(backX - nx, backY - ny);
  ctx.closePath();
  ctx.fill();
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  label: number
): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${Math.max(8, Math.round(radius * 1.3))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(label), x, y + radius * 0.04);
  ctx.restore();
}

/**
 * 以同一套筆順資料繪製實心字母（作為練習底字）。
 * 與 drawStrokeOrder 共用幾何，確保底字與筆順圖示完全一致。
 */
export function drawLetterStrokes(
  ctx: CanvasRenderingContext2D,
  {
    letter,
    layout,
    color = "rgba(122, 122, 122, 0.32)",
    opacity = 1,
    weightScale = 0.085,
    onlyStroke = null,
  }: {
    letter: string;
    layout: GuideLayout;
    color?: string;
    opacity?: number;
    weightScale?: number;
    onlyStroke?: number | null;
  }
): void {
  const info = getStrokeOrder(letter) as unknown as StrokeOrderInfo | null;
  if (!ctx || !info) return;

  const fontSize = layout?.fontSize || 48;
  const box = computeLetterBox({ layout, caseType: info.case, letter });
  const lineWidth = Math.max(2, fontSize * weightScale);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = lineWidth;

  info.strokes.forEach((stroke, index) => {
    if (onlyStroke !== null && index !== onlyStroke) return;
    const points = stroke.d.map(([u, v]) => mapStrokePoint(box, u, v));

    if (stroke.dot) {
      ctx.beginPath();
      ctx.arc(points[0][0], points[0][1], lineWidth * 0.8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.beginPath();
    traceSmoothPath(ctx, points);
    ctx.stroke();
  });

  ctx.restore();
}

/** 是否支援以此資料繪製的字母（單一英文字母） */
export function hasLetterGuide(letter: string): boolean {
  return Boolean(getStrokeOrder(letter));
}

/**
 * 在畫布上繪製英文字母筆順：虛線筆順、方向箭嘴、起點編號。
 * 只支援單一英文字母（A-Z / a-z）；其他輸入直接略過。
 */
export function drawStrokeOrder(
  ctx: CanvasRenderingContext2D,
  {
    letter,
    layout,
    colors = {},
    opacity = 1,
  }: {
    letter: string;
    layout: GuideLayout;
    colors?: StrokeOrderColors;
    opacity?: number;
  }
): void {
  const info = getStrokeOrder(letter) as unknown as StrokeOrderInfo | null;
  if (!ctx || !info) return;

  const fontSize = layout?.fontSize || 48;
  const box = computeLetterBox({ layout, caseType: info.case, letter });

  const lineColor = colors.line || "rgba(91, 111, 214, 0.9)";
  const accent = colors.accent || "#4f6bff";
  const lineWidth = Math.max(1.2, fontSize * 0.022);
  const dashOn = Math.max(3, fontSize * 0.045);
  const dashOff = Math.max(2.5, fontSize * 0.035);
  const arrowSize = Math.max(5, fontSize * 0.085);
  const badgeRadius = Math.max(6, fontSize * 0.062);
  const dotRadius = Math.max(2.2, fontSize * 0.032);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = lineColor;
  ctx.fillStyle = accent;

  info.strokes.forEach((stroke, index) => {
    const points = stroke.d.map(([u, v]) => mapStrokePoint(box, u, v));
    const last = points[points.length - 1];

    if (stroke.dot) {
      ctx.beginPath();
      ctx.arc(last[0], last[1], dotRadius, 0, Math.PI * 2);
      ctx.fill();
      drawArrowHead(
        ctx,
        [last[0], last[1] - dotRadius * 1.2],
        Math.PI / 2,
        dotRadius * 2.2
      );
    } else if (points.length > 1) {
      ctx.save();
      ctx.setLineDash([dashOn, dashOff]);
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      traceSmoothPath(ctx, points);
      ctx.stroke();
      ctx.restore();

      const prev = points[points.length - 2];
      const angle = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
      drawArrowHead(ctx, last, angle, arrowSize);
    }

    const [bx, by] = mapStrokePoint(box, stroke.label[0], stroke.label[1]);
    drawBadge(ctx, bx, by, badgeRadius, index + 1);
  });

  ctx.restore();
}

export default drawStrokeOrder;
