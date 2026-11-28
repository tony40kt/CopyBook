import { getStrokeOrder } from "../data/strokeOrder";

const TENSION = 1 / 6;
// 所有筆順資料共用的寬高比（0~1 座標的橫向單位 * ASPECT = 實際寬度）
export const STROKE_ASPECT = 0.7;
// 小寫：資料 0.42 為 x-height 頂；在方框中佔 0.28（其餘 0.72 為 x-height 高度）
const LOWER_X_START = 0.42;
const LOWER_X_TOP_IN_BOX = 0.28;

/**
 * 以與提示字相同的字型量度實際度量，令筆順圖層可精確疊在字上。
 * @param {CanvasRenderingContext2D} ctx 畫布
 * @param {{x:number,y:number,fontSize:number,fontWeight?:number,fontFamily?:string}} layout 提示字排版
 * @returns {{baseline:number,capHeight:number,ascenderHeight:number,xHeight:number}}
 */
export function measureGuideMetrics(ctx, layout) {
  const fontSize = layout?.fontSize || 48;
  const weight = layout?.fontWeight || 700;
  const family = layout?.fontFamily || '"Shantell Sans", system-ui, sans-serif';

  ctx.save();
  ctx.font = `${weight} ${fontSize}px ${family}`;

  const box = ctx.measureText("H");
  const fontAsc = box.fontBoundingBoxAscent ?? fontSize * 0.8;
  const fontDesc = box.fontBoundingBoxDescent ?? fontSize * 0.2;
  // drawGuideText 使用 textBaseline="middle"，基準線要由字型上下緣推算
  const baseline = (layout?.y || 0) + (fontAsc - fontDesc) / 2;

  const capHeight = ctx.measureText("H").actualBoundingBoxAscent || fontAsc * 0.72;
  const ascenderHeight = Math.max(
    ctx.measureText("b").actualBoundingBoxAscent || capHeight,
    capHeight
  );
  const xHeight = ctx.measureText("x").actualBoundingBoxAscent || capHeight * 0.55;

  const letterWidth = ctx.measureText("H").width;
  ctx.restore();

  return { baseline, capHeight, ascenderHeight, xHeight, letterWidth };
}

/**
 * 計算字母 0~1 座標對應的實際方框。
 * 大寫以 cap height 為高；小寫以 ascender 至 baseline 為高，
 * 並在 0.42 位置插入 x-height 折點，令 a/c/e 等字與字型完全貼合。
 */
const boxCache = new Map();

export function computeLetterBox({ ctx, layout, caseType = "upper", letter = "" }) {
  // 每次 pointermove 都會重繪；以字型參數快取方框，避免重複 measureText。
  const cacheKey = [
    letter,
    caseType,
    layout?.fontSize || 48,
    layout?.fontWeight || 700,
    layout?.fontFamily || "",
    layout?.x || 0,
    layout?.y || 0,
  ].join("|");

  const cached = boxCache.get(cacheKey);
  if (cached) return cached;

  const fontSize = layout?.fontSize || 48;
  // 幾何改由固定比例決定（不再依賴字型度量），大小寫共用同一字高，
  // 令三個渲染途徑（畫布、評分、卡片 SVG）完全一致且大小穩定。
  const height = fontSize * 0.78;
  const baseline = (layout?.y || 0) + fontSize * 0.36;
  const top = baseline - height;

  // 固定寬高比，確保畫布、評分與卡片 SVG 的字母外形完全一致
  const width = height * STROKE_ASPECT;

  const result = {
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
 * 小寫在 0.42 位置設折點：x-height 佔方框 0.28~1.0，
 * 上伸部（b/d/h/k/l）則映射到 0~0.28，令大小寫比例協調。
 */
export function mapStrokePoint(box, u, v) {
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

function traceSmoothPath(ctx, points) {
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

function drawArrowHead(ctx, tip, angle, size) {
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

function drawBadge(ctx, x, y, radius, label) {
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
  ctx,
  {
    letter,
    layout,
    color = "rgba(122, 122, 122, 0.32)",
    opacity = 1,
    weightScale = 0.085,
    onlyStroke = null,
  }
) {
  const info = getStrokeOrder(letter);
  if (!ctx || !info) return;

  const fontSize = layout?.fontSize || 48;
  const box = computeLetterBox({ ctx, layout, caseType: info.case, letter });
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
export function hasLetterGuide(letter) {
  return Boolean(getStrokeOrder(letter));
}

/**
 * 在畫布上繪製英文字母筆順：虛線筆順、方向箭嘴、起點編號。
 * 只支援單一英文字母（A-Z / a-z）；其他輸入直接略過。
 *
 * @param {CanvasRenderingContext2D} ctx 目標 2D 畫布
 * @param {{letter: string, layout: object, colors?: object, opacity?: number}} options
 */
export function drawStrokeOrder(ctx, { letter, layout, colors = {}, opacity = 1 }) {
  const info = getStrokeOrder(letter);
  if (!ctx || !info) return;

  const fontSize = layout?.fontSize || 48;
  const box = computeLetterBox({ ctx, layout, caseType: info.case, letter });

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
      // i / j 的點：實心圓點 + 向下箭嘴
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
