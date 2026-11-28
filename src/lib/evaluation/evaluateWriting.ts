import { buildGuideLayout, drawGuideText } from "./buildGuideLayout";
import { resolveEvaluationProfile } from "./profiles";
import { drawLetterStrokes, hasLetterGuide } from "../strokeOrderRenderer";
import { getStrokeOrder } from "../../data/strokeOrder";
import type {
  CanvasSize,
  CurriculumItem,
  Stroke,
  WritingEvaluationResult,
} from "../../types";

const ALPHA_MIN = 8;

interface StrokeShape {
  d: number[][];
  label: number[];
  dot?: boolean;
}

function createCanvas(realWidth: number, realHeight: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = realWidth;
  canvas.height = realHeight;
  return canvas;
}

function renderStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[]): void {
  strokes.forEach((stroke) => {
    const points = stroke.points || [];
    if (!points.length) return;

    ctx.save();
    ctx.strokeStyle = "#000000";
    ctx.fillStyle = "#000000";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1, stroke.brushSize || 1);

    if (points.length === 1) {
      ctx.beginPath();
      ctx.arc(points[0].x, points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) {
      ctx.lineTo(points[index].x, points[index].y);
    }
    ctx.stroke();
    ctx.restore();
  });
}

/**
 * 可分離式膨脹（先橫向再縱向），比逐像素圓形膨脹快得多，
 * 效果為方形膨脹，對「容忍半徑」用途已足夠。
 */
function dilateCanvas(source: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  if (radius <= 0) return source;

  const { width, height } = source;
  const horizontal = createCanvas(width, height);
  const hctx = horizontal.getContext("2d");
  if (!hctx) return source;
  for (let dx = -radius; dx <= radius; dx += 1) {
    hctx.drawImage(source, dx, 0);
  }

  const out = createCanvas(width, height);
  const octx = out.getContext("2d");
  if (!octx) return source;
  for (let dy = -radius; dy <= radius; dy += 1) {
    octx.drawImage(horizontal, 0, dy);
  }

  return out;
}

function countMask(data: Uint8ClampedArray): number {
  let total = 0;
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] > ALPHA_MIN) total += 1;
  }
  return total;
}

export function evaluateWriting({
  item,
  strokes = [],
  canvasSize,
  toleranceLevel = "standard",
}: {
  item: CurriculumItem | null;
  strokes?: Stroke[];
  canvasSize?: Partial<CanvasSize>;
  toleranceLevel?: string;
}): WritingEvaluationResult {
  const width = canvasSize?.width ?? 0;
  const height = canvasSize?.height ?? 0;
  const dpr = canvasSize?.dpr ?? 1;

  const profile = resolveEvaluationProfile(
    item?.evaluation?.profileId || "writing-char",
    toleranceLevel
  );

  const baseResult: WritingEvaluationResult = {
    mode: "writing",
    passed: false,
    score: 0,
    coverage: 0,
    precision: 0,
    containment: 0,
    overflowRatio: 1,
    inkRatio: 0,
    strokeCoverage: [],
    minStrokeCoverage: 0,
    passThreshold: profile.passThreshold,
    starThresholds: profile.starThresholds,
    toleranceLabel: profile.toleranceLabel,
    profileId: profile.id,
  };

  if (!width || !height || !strokes.length) return baseResult;

  const realWidth = Math.max(1, Math.floor(width * dpr));
  const realHeight = Math.max(1, Math.floor(height * dpr));

  const guideCanvas = createCanvas(realWidth, realHeight);
  const userCanvas = createCanvas(realWidth, realHeight);
  const guideCtx = guideCanvas.getContext("2d");
  const userCtx = userCanvas.getContext("2d");
  if (!guideCtx || !userCtx) return baseResult;

  [guideCtx, userCtx].forEach((ctx) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
  });

  const layout = buildGuideLayout({
    ctx: guideCtx,
    text: item?.text || "",
    guide: item?.guide,
    width,
    height,
  });

  const useStrokeGuide =
    item?.language === "english" &&
    item?.unit === "char" &&
    hasLetterGuide(item?.text || "");

  if (useStrokeGuide) {
    drawLetterStrokes(guideCtx, {
      letter: item!.text,
      layout,
      color: "#000000",
      opacity: 1,
      weightScale: 0.08,
    });
  } else {
    drawGuideText(guideCtx, layout, { fillStyle: "#000000", alpha: 1 });
  }

  renderStrokes(userCtx, strokes);

  const radius = Math.max(1, Math.round(profile.toleranceRadius * dpr));
  // 逐筆檢查用更緊的半徑：避免「旁邊的筆畫」也算描到
  const strokeRadius = Math.max(1, Math.round(profile.toleranceRadius * dpr * 0.5));
  const guideDilated = dilateCanvas(guideCanvas, radius);
  const userDilated = dilateCanvas(userCanvas, radius);
  const userDilatedTight = dilateCanvas(userCanvas, strokeRadius);

  const guideData = guideCtx.getImageData(0, 0, realWidth, realHeight).data;
  const userData = userCtx.getImageData(0, 0, realWidth, realHeight).data;
  const guideDilatedData = guideDilated
    .getContext("2d")!
    .getImageData(0, 0, realWidth, realHeight).data;
  const userDilatedData = userDilated
    .getContext("2d")!
    .getImageData(0, 0, realWidth, realHeight).data;
  const tightData = userDilatedTight
    .getContext("2d")!
    .getImageData(0, 0, realWidth, realHeight).data;

  let guidePixels = 0;
  let matchedGuidePixels = 0;
  let userPixels = 0;
  let inkNearGuide = 0;

  for (let index = 0; index < guideData.length; index += 4) {
    const isGuide = guideData[index + 3] > ALPHA_MIN;
    const isUser = userData[index + 3] > ALPHA_MIN;

    if (isGuide) {
      guidePixels += 1;
      if (userDilatedData[index + 3] > ALPHA_MIN) matchedGuidePixels += 1;
    }
    if (isUser) {
      userPixels += 1;
      if (guideDilatedData[index + 3] > ALPHA_MIN) inkNearGuide += 1;
    }
  }

  if (!guidePixels || !userPixels) return baseResult;

  const coverage = matchedGuidePixels / guidePixels;
  const precision = inkNearGuide / userPixels;
  const overflowRatio = 1 - precision;
  const containment = 1 - overflowRatio;
  const inkRatio = userPixels / guidePixels;

  // 逐筆覆蓋率：每一筆都必須被描到
  let strokeCoverage: number[] = [];
  if (useStrokeGuide) {
    const info = getStrokeOrder(item!.text) as unknown as {
      strokes: StrokeShape[];
    } | null;
    if (info) {
      strokeCoverage = info.strokes.map((_, strokeIndex) => {
        const canvas = createCanvas(realWidth, realHeight);
        const ctx = canvas.getContext("2d");
        if (!ctx) return 0;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        drawLetterStrokes(ctx, {
          letter: item!.text,
          layout,
          color: "#000000",
          opacity: 1,
          weightScale: 0.08,
          onlyStroke: strokeIndex,
        });
        const data = ctx.getImageData(0, 0, realWidth, realHeight).data;
        const total = countMask(data);
        if (!total) return 0;
        let covered = 0;
        for (let index = 0; index < data.length; index += 4) {
          if (data[index + 3] > ALPHA_MIN && tightData[index + 3] > ALPHA_MIN) {
            covered += 1;
          }
        }
        return covered / total;
      });
    }
  }

  const minStrokeCoverage = strokeCoverage.length
    ? Math.min(...strokeCoverage)
    : 1;

  const weights = profile.scoringWeights;
  let normalized =
    coverage * (weights.coverage ?? 0) +
    precision * (weights.precision ?? 0) +
    containment * (weights.containment ?? 0);

  if (strokeCoverage.length) {
    normalized *= 0.55 + 0.45 * minStrokeCoverage;
  }

  const maxInkRatio = profile.maxInkRatio ?? 2.2;
  if (inkRatio > maxInkRatio) {
    normalized *= Math.max(0.45, 1 - (inkRatio - maxInkRatio) * 0.2);
  }

  let score = Math.max(0, Math.min(100, Math.round(normalized * 100)));

  const passed =
    score >= profile.passThreshold &&
    coverage >= (profile.minCoverage ?? 0) &&
    precision >= (profile.minPrecision ?? 0) &&
    overflowRatio <= (profile.maxOverflowRatio ?? 1) &&
    inkRatio <= maxInkRatio * 1.5 &&
    (!strokeCoverage.length || minStrokeCoverage >= (profile.minStrokeCoverage ?? 0.5));

  // 未達門檻時，分數一律壓到及格線以下
  if (!passed) {
    score = Math.min(score, profile.passThreshold - 1);
  }

  return {
    mode: "writing",
    passed,
    score,
    coverage,
    precision,
    containment,
    overflowRatio,
    inkRatio,
    strokeCoverage,
    minStrokeCoverage,
    passThreshold: profile.passThreshold,
    starThresholds: profile.starThresholds,
    toleranceLabel: profile.toleranceLabel,
    profileId: profile.id,
  };
}
