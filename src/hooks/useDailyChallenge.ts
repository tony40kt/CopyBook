import { useState } from "react";
import { getChallengeForDate, getPlanBounds } from "../data/dailyChallengePlan";
import { getDailyState } from "../services/dailyChallengeState";

/** 活動計畫的月份邊界（與 dailyChallengePlan 的 START/END 一致）。 */
const PLAN_FIRST = { year: 2026, month: 10 };
const PLAN_LAST = { year: 2027, month: 9 };

export type DailyCellStatus =
  | "future"
  | "today"
  | "past_done"
  | "past_unlocked"
  | "past_locked";

export interface DailyChallenge {
  date: string;
  title: string;
  text: string;
  language: string;
  unit: string;
  hint: string;
}

export interface DailyChallengeState {
  dailyYear: number;
  dailyMonth: number;
  activeDailyDate: string | null;
  setActiveDailyDate: (date: string | null) => void;
  currentDailyChallenge: DailyChallenge | null;
  todayStr: string;
  focusCurrentMonth: () => void;
  shiftMonth: (delta: number) => void;
  getDailyCellStatus: (dateStr: string) => DailyCellStatus;
}

/** 取得裝置當地的今日日期（YYYY-MM-DD）。 */
function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * 每日挑戰：顯示月份、目前挑戰日期與日期格狀態。
 * 開啟地圖的畫面切換由呼叫端負責。
 */
export default function useDailyChallenge(): DailyChallengeState {
  const [dailyYear, setDailyYear] = useState(PLAN_FIRST.year);
  const [dailyMonth, setDailyMonth] = useState(PLAN_FIRST.month);
  const [activeDailyDate, setActiveDailyDate] = useState<string | null>(null);

  const todayStr = getTodayStr();

  const currentDailyChallenge = (
    activeDailyDate ? getChallengeForDate(activeDailyDate) : null
  ) as DailyChallenge | null;

  /** 將顯示月份對齊「今天」，並夾在活動期間內。 */
  const focusCurrentMonth = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;

    const beforePlan =
      y < PLAN_FIRST.year || (y === PLAN_FIRST.year && m < PLAN_FIRST.month);
    const afterPlan =
      y > PLAN_LAST.year || (y === PLAN_LAST.year && m > PLAN_LAST.month);

    if (beforePlan) {
      setDailyYear(PLAN_FIRST.year);
      setDailyMonth(PLAN_FIRST.month);
    } else if (afterPlan) {
      setDailyYear(PLAN_LAST.year);
      setDailyMonth(PLAN_LAST.month);
    } else {
      setDailyYear(y);
      setDailyMonth(m);
    }
  };

  /** 依月數切換；超出活動月份範圍時不更新。 */
  const shiftMonth = (delta: number) => {
    let y = dailyYear;
    let m = dailyMonth + delta;

    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }

    const { startDate, endDate } = getPlanBounds();
    const nextYm = `${y}-${String(m).padStart(2, "0")}`;
    if (nextYm < startDate.slice(0, 7) || nextYm > endDate.slice(0, 7)) return;

    setDailyYear(y);
    setDailyMonth(m);
  };

  /** 判斷日期格狀態。 */
  const getDailyCellStatus = (dateStr: string): DailyCellStatus => {
    if (dateStr > todayStr) return "future";
    if (dateStr === todayStr) return "today";

    const state = getDailyState(dateStr);
    if (state.done) return "past_done";
    if (state.adUnlocked) return "past_unlocked";
    return "past_locked";
  };

  return {
    dailyYear,
    dailyMonth,
    activeDailyDate,
    setActiveDailyDate,
    currentDailyChallenge,
    todayStr,
    focusCurrentMonth,
    shiftMonth,
    getDailyCellStatus,
  };
}
