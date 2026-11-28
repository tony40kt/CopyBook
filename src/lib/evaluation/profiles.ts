export interface ToleranceOption {
  value: string;
  label: string;
  toleranceRadius: number;
  scoreBias: number;
}

export const TOLERANCE_OPTIONS: ToleranceOption[] = [
  { value: "strict", label: "嚴格", toleranceRadius: 2.5, scoreBias: -4 },
  { value: "standard", label: "標準", toleranceRadius: 5, scoreBias: 0 },
  { value: "relaxed", label: "寬鬆", toleranceRadius: 8, scoreBias: 6 },
];

const TOLERANCE_MAP: Record<string, ToleranceOption> = Object.fromEntries(
  TOLERANCE_OPTIONS.map((option) => [option.value, option])
);

export interface ScoringWeights {
  coverage?: number;
  precision?: number;
  containment?: number;
  activity?: number;
  spread?: number;
  control?: number;
}

export interface EvaluationProfileBase {
  id: string;
  mode: "writing" | "doodle";
  unit: "char" | "word";
  passThreshold: number;
  starThresholds: number[];
  minCoverage?: number;
  minPrecision?: number;
  maxOverflowRatio?: number;
  minStrokeCoverage?: number;
  maxInkRatio?: number;
  minLengthRatio?: number;
  minCellCoverage?: number;
  minAreaRatio?: number;
  scoringWeights: ScoringWeights;
}

export interface ResolvedEvaluationProfile extends EvaluationProfileBase {
  toleranceLevel: string;
  toleranceLabel: string;
  toleranceRadius: number;
}

const BASE_PROFILES: Record<string, EvaluationProfileBase> = {
  "writing-char": {
    id: "writing-char",
    mode: "writing",
    unit: "char",
    passThreshold: 55,
    starThresholds: [55, 70, 85],
    minCoverage: 0.65,
    minPrecision: 0.78,
    maxOverflowRatio: 0.22,
    minStrokeCoverage: 0.7,
    maxInkRatio: 2.2,
    scoringWeights: {
      coverage: 0.5,
      precision: 0.3,
      containment: 0.2,
    },
  },
  "writing-word": {
    id: "writing-word",
    mode: "writing",
    unit: "word",
    passThreshold: 58,
    starThresholds: [58, 72, 86],
    minCoverage: 0.6,
    minPrecision: 0.72,
    maxOverflowRatio: 0.28,
    minStrokeCoverage: 0.55,
    maxInkRatio: 2.4,
    scoringWeights: {
      coverage: 0.48,
      precision: 0.3,
      containment: 0.22,
    },
  },
  "doodle-char": {
    id: "doodle-char",
    mode: "doodle",
    unit: "char",
    passThreshold: 35,
    starThresholds: [35, 48, 64],
    minLengthRatio: 0.75,
    minCellCoverage: 0.16,
    minAreaRatio: 0.05,
    scoringWeights: {
      activity: 0.4,
      spread: 0.32,
      control: 0.28,
    },
  },
  "doodle-word": {
    id: "doodle-word",
    mode: "doodle",
    unit: "word",
    passThreshold: 35,
    starThresholds: [35, 48, 64],
    minLengthRatio: 0.85,
    minCellCoverage: 0.18,
    minAreaRatio: 0.06,
    scoringWeights: {
      activity: 0.38,
      spread: 0.34,
      control: 0.28,
    },
  },
};

export function getToleranceOption(level = "standard"): ToleranceOption {
  return TOLERANCE_MAP[level] || TOLERANCE_MAP.standard;
}

export function getProfileId({
  mode = "writing",
  unit = "char",
}: { mode?: string; unit?: string } = {}): string {
  return `${mode}-${unit}`;
}

export function resolveEvaluationProfile(
  profileId: string,
  toleranceLevel = "standard"
): ResolvedEvaluationProfile {
  const baseProfile =
    BASE_PROFILES[profileId] || BASE_PROFILES["writing-char"];
  const tolerance = getToleranceOption(toleranceLevel);
  const scoreBias = tolerance.scoreBias || 0;

  return {
    ...baseProfile,
    toleranceLevel: tolerance.value,
    toleranceLabel: tolerance.label,
    toleranceRadius: tolerance.toleranceRadius,
    passThreshold: Math.max(20, baseProfile.passThreshold - scoreBias),
    starThresholds: baseProfile.starThresholds.map((threshold) =>
      Math.max(20, threshold - scoreBias)
    ),
  };
}

export function scoreToStars(score: number, thresholds: number[] = [55, 70, 85]): number {
  if (score >= thresholds[2]) return 3;
  if (score >= thresholds[1]) return 2;
  if (score >= thresholds[0]) return 1;
  return 0;
}
