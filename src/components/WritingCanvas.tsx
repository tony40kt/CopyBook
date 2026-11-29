import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { buildGuideLayout, drawGuideText } from "../lib/evaluation/buildGuideLayout";
import { evaluateWriting } from "../lib/evaluation/evaluateWriting";
import { evaluateDoodle } from "../lib/evaluation/evaluateDoodle";
import { getProfileId } from "../lib/evaluation/profiles";
import {
  drawStrokeOrder,
  drawLetterStrokes,
  hasLetterGuide,
} from "../lib/strokeOrderRenderer";
import type {
  PracticeItem,
  Stroke,
  StrokeCanvasApi,
  StrokePoint,
} from "../types";

interface WritingCanvasProps {
  item: PracticeItem | null;
  practiceMode: "writing" | "doodle";
  brushSize: number;
  brushColor: string;
  gridType: string;
  toleranceLevel: string;
  clearSignal: number;
  showStrokeOrder?: boolean;
  /** 讓畫布填滿父容器高度（練習全屏版面用） */
  fillHeight?: boolean;
}

interface CanvasMetrics {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
}

const DEFAULT_CANVAS: CanvasMetrics = {
  cssWidth: 320,
  cssHeight: 200,
  dpr: 1,
};
const SHANTELL_FONT_DESCRIPTOR = '500 48px "Shantell Sans"';

function createStroke(
  point: StrokePoint,
  brushSize: number,
  brushColor: string,
  mode: "writing" | "doodle",
  pointerType: string
): Stroke {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mode,
    color: brushColor,
    brushSize,
    pointerType,
    points: [point],
  };
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  const points = stroke?.points || [];
  if (!ctx || !points.length) return;

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = stroke.brushSize;

  if (points.length === 1) {
    const point = points[0];
    ctx.beginPath();
    ctx.arc(point.x, point.y, stroke.brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    ctx.lineTo(point.x, point.y);
  }

  ctx.stroke();
  ctx.restore();
}

const WritingCanvas = forwardRef<StrokeCanvasApi, WritingCanvasProps>(
  function WritingCanvas(
  {
    item,
    practiceMode,
    brushSize,
    brushColor,
    gridType,
    toleranceLevel,
    clearSignal,
    showStrokeOrder = true,
    fillHeight = false,
  },
  ref
) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const guideFontReadyRef = useRef(false);
  const [canvasSize, setCanvasSize] = useState<CanvasMetrics>(DEFAULT_CANVAS);
  const [guideFontReady, setGuideFontReady] = useState(false);
  const [guideFontError, setGuideFontError] = useState(false);
  const [, setStrokeVersion] = useState(0);

  const effectiveItem = useMemo(() => {
    if (!item) return null;

    return {
      ...item,
      mode: practiceMode,
      evaluation: {
        ...item.evaluation,
        profileId: getProfileId({
          mode: practiceMode,
          unit: item.unit,
        }),
      },
    };
  }, [item, practiceMode]);

  const getCtx = useCallback(() => canvasRef.current?.getContext("2d") || null, []);

  const getPoint = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      t: Date.now(),
      pressure: event.pressure || 0.5,
      pointerType: event.pointerType || "mouse",
    };
  }, []);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    // 不繪製任何提示底字或筆跡，直到本地字型已由 FontFaceSet 確認載入。
    if (!canvas || !ctx || !guideFontReadyRef.current) return;

    const { cssWidth, cssHeight, dpr } = canvasSize;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    ctx.save();
    ctx.strokeStyle = "#d9e2ff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 10, cssWidth - 20, cssHeight - 20);

    if (gridType === "tian" || gridType === "mi") {
      ctx.beginPath();
      ctx.moveTo(cssWidth / 2, 10);
      ctx.lineTo(cssWidth / 2, cssHeight - 10);
      ctx.moveTo(10, cssHeight / 2);
      ctx.lineTo(cssWidth - 10, cssHeight / 2);
      ctx.stroke();
    }

    if (gridType === "mi") {
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(10, 10);
      ctx.lineTo(cssWidth - 10, cssHeight - 10);
      ctx.moveTo(cssWidth - 10, 10);
      ctx.lineTo(10, cssHeight - 10);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    if (effectiveItem?.text) {
      const layout = buildGuideLayout({
        ctx,
        text: effectiveItem.text,
        guide: effectiveItem.guide,
        width: cssWidth,
        height: cssHeight,
      });

      // 英文單一字元：底字與筆順都由同一套筆順資料繪製，確保外形一致。
      const useStrokeGuide =
        practiceMode === "writing" &&
        effectiveItem.language === "english" &&
        effectiveItem.unit === "char" &&
        hasLetterGuide(effectiveItem.text);

      if (useStrokeGuide) {
        drawLetterStrokes(ctx, {
          letter: effectiveItem.text,
          layout,
          color: "rgba(122, 122, 122, 0.55)",
        });
      } else {
        drawGuideText(ctx, layout, {
          fillStyle: practiceMode === "doodle" ? "#7f8ccf" : "#7a7a7a",
          alpha: practiceMode === "doodle" ? 0.24 : 0.18,
        });
      }

      if (practiceMode === "doodle") {
        ctx.save();
        ctx.setLineDash([10, 8]);
        ctx.strokeStyle = "rgba(127, 140, 207, 0.35)";
        ctx.lineWidth = 2;
        ctx.strokeRect(24, layout.y + 20, cssWidth - 48, cssHeight - layout.y - 34);
        ctx.restore();
      }

      // 英文字母筆順提示：只在寫字模式下、單一字元時顯示。
      if (
        showStrokeOrder &&
        practiceMode === "writing" &&
        effectiveItem.language === "english" &&
        effectiveItem.unit === "char"
      ) {
        drawStrokeOrder(ctx, { letter: effectiveItem.text, layout });
      }
    }

    strokesRef.current.forEach((stroke) => drawStroke(ctx, stroke));
  }, [canvasSize, effectiveItem, getCtx, gridType, practiceMode, showStrokeOrder]);

  const clearCanvas = useCallback(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    redraw();
    setStrokeVersion((value) => value + 1);
  }, [redraw]);

  const resizeCanvas = useCallback(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = wrapper.getBoundingClientRect();
    const cssWidth = Math.max(240, Math.floor(rect.width));
    const availableHeight = Math.floor(wrapper.clientHeight);
    const cssHeight =
      fillHeight && availableHeight > 80
        ? availableHeight
        : Math.floor(cssWidth * 0.62);

    canvas.width = Math.floor(cssWidth * dpr);
    canvas.height = Math.floor(cssHeight * dpr);
    canvas.style.width = `${Math.floor(cssWidth)}px`;
    canvas.style.height = `${Math.floor(cssHeight)}px`;

    setCanvasSize({
      cssWidth,
      cssHeight,
      dpr,
    });
  }, [fillHeight]);

  const evaluateTracing = useCallback(() => {
    if (!effectiveItem) {
      return {
        mode: practiceMode,
        passed: false,
        score: 0,
        starThresholds: [41, 46, 60],
        toleranceLabel: "",
      };
    }

    const evaluationInput = {
      item: effectiveItem,
      strokes: strokesRef.current,
      toleranceLevel,
      canvasSize: {
        width: canvasSize.cssWidth,
        height: canvasSize.cssHeight,
        dpr: canvasSize.dpr,
      },
    };

    const result =
      practiceMode === "doodle"
        ? evaluateDoodle(evaluationInput)
        : evaluateWriting(evaluationInput);

    const detailed = {
      ...result,
      strokeCount: strokesRef.current.length,
      pointCount: strokesRef.current.reduce(
        (total, stroke) => total + (stroke.points?.length || 0),
        0
      ),
    };

    // 供診斷與日後統計使用；不改變評分流程。
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("copybook-eval", { detail: detailed }));
    }

    return detailed;
  }, [canvasSize, effectiveItem, practiceMode, toleranceLevel]);

  const getStrokeData = useCallback(() => {
    return {
      canvasSize: {
        width: canvasSize.cssWidth,
        height: canvasSize.cssHeight,
        dpr: canvasSize.dpr,
      },
      strokes: strokesRef.current,
    };
  }, [canvasSize]);

  const startDrawing = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      event.preventDefault();
      if (!guideFontReadyRef.current) return;
      const canvas = canvasRef.current;
      const ctx = getCtx();
      const point = getPoint(event);
      if (!canvas || !ctx || !point) return;

      canvas.setPointerCapture?.(event.pointerId);
      const stroke = createStroke(point, brushSize, brushColor, practiceMode, event.pointerType);
      strokesRef.current = [...strokesRef.current, stroke];
      activeStrokeRef.current = stroke;
      redraw();
    },
    [brushColor, brushSize, getCtx, getPoint, practiceMode, redraw]
  );

  const moveDrawing = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!activeStrokeRef.current) return;
      event.preventDefault();
      const point = getPoint(event);
      if (!point) return;

      activeStrokeRef.current.points.push(point);
      redraw();
    },
    [getPoint, redraw]
  );

  const stopDrawing = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      event?.preventDefault?.();
      if (activeStrokeRef.current && event) {
        const point = getPoint(event);
        const lastPoint =
          activeStrokeRef.current.points[activeStrokeRef.current.points.length - 1];
        if (
          point &&
          (!lastPoint || lastPoint.x !== point.x || lastPoint.y !== point.y)
        ) {
          activeStrokeRef.current.points.push(point);
          redraw();
        }
      }

      const canvas = canvasRef.current;
      if (canvas && event?.pointerId != null) {
        canvas.releasePointerCapture?.(event.pointerId);
      }

      activeStrokeRef.current = null;
      setStrokeVersion((value) => value + 1);
    },
    [getPoint, redraw]
  );

  useImperativeHandle(
    ref,
    () => ({
      clearCanvas,
      evaluateTracing,
      getStrokeData,
    }),
    [clearCanvas, evaluateTracing, getStrokeData]
  );

  useEffect(() => {
    resizeCanvas();
    const onResize = () => resizeCanvas();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [resizeCanvas]);

  /**
   * 等待 CSS 宣告的本地 Shantell Sans 字型完成載入，再允許畫布繪製與書寫。
   * 若字型缺失或載入失敗，維持畫布停用並顯示錯誤提示，避免悄悄降級。
   */
  useEffect(() => {
    let isMounted = true;

    const loadGuideFont = async () => {
      try {
        if (!document.fonts) {
          throw new Error("此環境不支援 FontFaceSet，無法確認提示字型已載入。");
        }

        const loadedFaces = await document.fonts.load(
          SHANTELL_FONT_DESCRIPTOR,
          "Aa"
        );
        await document.fonts.ready;

        if (!loadedFaces.length) {
          throw new Error("找不到已載入的 Shantell Sans 本地字型。");
        }

        if (isMounted) {
          guideFontReadyRef.current = true;
          setGuideFontReady(true);
          setGuideFontError(false);
        }
      } catch (error) {
        console.error("[WritingCanvas] Shantell Sans 字型載入失敗：", error);
        if (isMounted) setGuideFontError(true);
      }
    };

    void loadGuideFont();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    redraw();
  }, [guideFontReady, redraw]);

  useEffect(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    redraw();
    setStrokeVersion((value) => value + 1);
  }, [clearSignal, effectiveItem?.id, practiceMode, redraw]);

  return (
    <div
      className="canvas-wrapper"
      ref={wrapperRef}
      data-language={item?.language}
      aria-busy={!guideFontReady && !guideFontError}
    >
      {!guideFontReady && (
        <p className="canvas-font-status" role="status">
          {guideFontError
            ? "本地手寫字型載入失敗，畫布暫時無法使用。"
            : "正在載入本地手寫字型……"}
        </p>
      )}
      <canvas
        ref={canvasRef}
        className="writing-canvas"
        style={{ pointerEvents: guideFontReady ? "auto" : "none" }}
        onPointerDown={startDrawing}
        onPointerMove={moveDrawing}
        onPointerUp={stopDrawing}
        onLostPointerCapture={stopDrawing}
        onPointerCancel={stopDrawing}
      />
    </div>
  );
});



export default WritingCanvas;
