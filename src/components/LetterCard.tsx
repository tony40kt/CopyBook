import StrokeLetter from "./StrokeLetter";
import { canRenderStrokeLetter } from "../lib/strokeLetterSvg";

const UNIT_LABELS = {
  char: "字元",
  word: "詞語",
};

const LANGUAGE_LABELS = {
  english: "English",
  chinese: "中文",
};

interface LetterCardProps {
  text: string;
  index: number;
  total: number;
  title: string;
  unit: string;
  language: string;
  toleranceLabel: string;
}

export default function LetterCard({
  text,
  index,
  total,
  title,
  unit,
  language,
  toleranceLabel,
}: LetterCardProps) {
  return (
    <section className="letter-card" data-language={language}>
      <div className="letter-meta">
        <span>{title}</span>
        <span>第 {index + 1} / {total} 關</span>
      </div>

      <div className="letter-tags">
        <span className="fixed-tag">
          {(LANGUAGE_LABELS as Record<string, string>)[language] || language}
        </span>
        <span className="fixed-tag">
          {(UNIT_LABELS as Record<string, string>)[unit] || unit}
        </span>
        <span className="fixed-tag">寫字模式</span>
        <span className="fixed-tag">寬容度：{toleranceLabel}</span>
      </div>

      <div
        className={`letter-display ${
          language === "english"
            ? "english-practice-letter"
            : "chinese-practice-letter"
        }`}
      >
        {language === "english" && unit === "char" && canRenderStrokeLetter(text) ? (
          <StrokeLetter text={text} />
        ) : (
          text
        )}
      </div>
    </section>
  );
}