import { buildStrokeLetterSvg } from "../lib/strokeLetterSvg";

/**
 * 以筆順資料渲染英文字母，確保與畫布底字及筆順提示外形一致。
 * 中文或非單一字元不處理（回傳 null，交由原文字渲染）。
 */
interface StrokeLetterProps {
  text: string;
  color?: string;
  className?: string;
}

export default function StrokeLetter({
  text,
  color = "#202d4f",
  className = "",
}: StrokeLetterProps) {
  const data = buildStrokeLetterSvg(text);
  if (!data) return null;

  return (
    <svg
      className={`stroke-letter ${className}`.trim()}
      viewBox={data.viewBox}
      role="img"
      aria-label={text}
      preserveAspectRatio="xMidYMid meet"
    >
      {data.paths.map((path, index) =>
        "dot" in path ? (
          <circle
            key={`dot-${index}`}
            cx={path.dot.cx}
            cy={path.dot.cy}
            r={path.dot.r}
            fill={color}
          />
        ) : (
          <path
            key={`stroke-${index}`}
            d={path.d}
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )
      )}
    </svg>
  );
}
