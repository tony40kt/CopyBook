import { normalizeStrokeData } from "./normalizeStrokeData";
import { resolveEvaluationProfile } from "./profiles";
import type { CanvasSize, CurriculumItem, Stroke } from "../../types";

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function evaluateDoodle({
  item,
  strokes = [],
  canvasSize,
  toleranceLevel = "standard",
}: {
  item: CurriculumItem | null;
  strokes?: Stroke[];
  canvasSize?: Partial<CanvasSize>;
  toleranceLevel?: string;
}): DoodleEvaluationResult {
  const profile = resolveEvaluationProfile(
    item?.evaluation?.profileId || "doodle-word",
    toleranceLevel
  );
  const summary = normalizeStrokeData(strokes, canvasSize);

  if (!summary.pointCount) {
    return {
      mode: "doodle",
      passed: false,
      score: 0,
      activity: 0,
      spread: 0,
      control: 0,
      passThreshold: profile.passThreshold,
      starThresholds: profile.starThresholds,
      toleranceLabel: profile.toleranceLabel,
      profileId: profile.id,
    };
  }

  const minLengthRatio = profile.minLengthRatio ?? 0.85;
  const minCellCoverage = profile.minCellCoverage ?? 0.18;
  const minAreaRatio = profile.minAreaRatio ?? 0.06;

  const activity = clamp(summary.totalLengthRatio / minLengthRatio, 0, 1);
  const spread = clamp(
    (summary.occupiedCellRatio / minCellCoverage + summary.areaRatio / minAreaRatio) / 2,
    0,
    1
  );
  const centered = clamp(1 - summary.centerDistanceRatio, 0, 1);
  const multiStrokeBonus = clamp(summary.strokeCount / 4, 0, 1);
  const control = clamp(centered * 0.65 + multiStrokeBonus * 0.35, 0, 1);

  const weights = profile.scoringWeights;
  const weightedScore =
    activity * (weights.activity ?? 0) +
    spread * (weights.spread ?? 0) +
    control * (weights.control ?? 0);

  const score = Math.max(0, Math.min(100, Math.round(weightedScore * 100)));
  const passed =
    score >= profile.passThreshold &&
    summary.totalLengthRatio >= minLengthRatio * 0.45 &&
    summary.occupiedCellRatio >= minCellCoverage * 0.55;

  return {
    mode: "doodle",
    passed,
    score,
    activity,
    spread,
    control,
    passThreshold: profile.passThreshold,
    starThresholds: profile.starThresholds,
    toleranceLabel: profile.toleranceLabel,
    profileId: profile.id,
  };
}
