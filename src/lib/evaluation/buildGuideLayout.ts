import type { GuideStyle } from "../../types";

const DEFAULT_INNER_PADDING = 24;

export interface GuideLayoutResult {
  text: string;
  fontSize: number;
  fontWeight: number;
  fontFamily: string;
  letterSpacingPx: number;
  textWidth: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

function getLetterSpacingPx(letterSpacing: number | undefined, fontSize: number): number {
  if (!letterSpacing) return 0;
  return Math.max(0, fontSize * letterSpacing);
}

function measureTextWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacingPx: number
): number {
  if (!text) return 0;
  const baseWidth = ctx.measureText(text).width;
  const spacingWidth = Math.max(0, text.length - 1) * letterSpacingPx;
  return baseWidth + spacingWidth;
}

export function buildGuideLayout({
  ctx,
  text,
  guide = {},
  width,
  height,
}: {
  ctx: CanvasRenderingContext2D;
  text: string;
  guide?: GuideStyle;
  width: number;
  height: number;
}): GuideLayoutResult {
  const innerPadding = guide.innerPadding || DEFAULT_INNER_PADDING;

  // 字級以「直屏」尺寸為基準：用視窗短邊換算，令旋轉與裝置間大小一致
  const viewportShort = Math.min(
    typeof window !== "undefined" ? window.innerWidth : width,
    typeof window !== "undefined" ? window.innerHeight : height
  );
  const referenceWidth = Math.max(240, viewportShort - 32); // 卡片左右各 16px
  const referenceHeight = referenceWidth * 0.62;

  const maxWidth = Math.max(40, referenceWidth - innerPadding * 2);
  const maxHeight = Math.max(40, referenceHeight - innerPadding * 2);
  const isWord = (text?.length || 0) > 1;

  // 已移除塗鴉模式，固定 writing 比例
  const widthRatio = isWord ? 0.8 : 0.6;
  const heightRatio = isWord ? 0.32 : 0.58;

  const rawFontSize = Math.min(
    maxHeight * heightRatio,
    (maxWidth * widthRatio) / Math.max((text?.length || 1) * 0.62, 1)
  );

  const fontSize = Math.max(22, Math.floor(rawFontSize * (guide.maxScale ?? 1)));
  const letterSpacingPx = getLetterSpacingPx(guide.letterSpacing, fontSize);
  const fontWeight = guide.fontWeight || 700;

  // 英文固定 Shantell Sans；中文固定楷體鏈
  let fontFamily = guide.fontFamily;
  if (!fontFamily) {
    const hasChinese = /[\u3400-\u9FFF]/.test(text || "");
    if (hasChinese) {
      fontFamily = '"HK Standard Kai", "楷體", "DFKai-SB", "標楷體", serif';
    } else {
      fontFamily = '"Shantell Sans", system-ui, sans-serif';
    }
  }

  if ("fontKerning" in ctx) ctx.fontKerning = "normal";
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;

  return {
    text,
    fontSize,
    fontWeight,
    fontFamily,
    letterSpacingPx,
    textWidth: measureTextWidth(ctx, text, letterSpacingPx),
    x: width / 2,
    y: height / 2 + 2, // writing 固定置中
    width,
    height,
  };
}

export function drawGuideText(
  ctx: CanvasRenderingContext2D,
  layout: GuideLayoutResult,
  { fillStyle = "#000000", alpha = 1 }: { fillStyle?: string; alpha?: number } = {}
): void {
  if (!ctx || !layout?.text) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fillStyle;
  if ("fontKerning" in ctx) ctx.fontKerning = "normal";
  ctx.font = `${layout.fontWeight} ${layout.fontSize}px ${layout.fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const { text, x, y, letterSpacingPx } = layout;
  if (!letterSpacingPx || text.length <= 1) {
    ctx.fillText(text, x, y);
    ctx.restore();
    return;
  }

  const chars = Array.from(text);
  const totalWidth =
    chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0) +
    (chars.length - 1) * letterSpacingPx;

  let cursorX = x - totalWidth / 2;

  chars.forEach((char) => {
    const charWidth = ctx.measureText(char).width;
    ctx.fillText(char, cursorX + charWidth / 2, y);
    cursorX += charWidth + letterSpacingPx;
  });

  ctx.restore();
}
