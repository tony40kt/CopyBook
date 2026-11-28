import { useCallback, useState } from "react";
import { curriculum } from "../data/curriculum";
import type { CurriculumGroup, CurriculumItem, CurriculumLanguage } from "../types";

export interface NavigationState {
  view: string;
  setView: (view: string) => void;
  prevView: string;
  groupId: string | null;
  currentIndex: number;
  setCurrentIndex: (index: number) => void;
  lang: CurriculumLanguage | null;
  groups: CurriculumGroup[];
  currentGroup: CurriculumGroup | null;
  items: CurriculumItem[];
  current: CurriculumItem | null;
  openSettings: () => void;
  closeSettings: () => void;
  selectLanguage: (key: string) => void;
  selectGroup: (id: string) => void;
  goHome: () => void;
  goGroups: () => void;
  goMap: () => void;
}

const CURRICULUM = curriculum as unknown as Record<string, CurriculumLanguage>;

/**
 * 課程導覽狀態機：語言 → 分類 → 關卡地圖 → 練習。
 * 只管理畫面與選取狀態；解鎖判斷與提示訊息由呼叫端負責。
 */
export default function useNavigation(): NavigationState {
  const [view, setView] = useState("language");
  const [prevView, setPrevView] = useState("language");

  const [languageKey, setLanguageKey] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const lang = languageKey ? CURRICULUM[languageKey] ?? null : null;
  const groups = lang?.groups ?? [];
  const currentGroup = groups.find((group) => group.id === groupId) ?? null;
  const items = currentGroup?.items ?? [];
  const current = items[currentIndex] ?? null;

  const openSettings = useCallback(() => {
    setPrevView(view);
    setView("settings");
  }, [view]);

  const closeSettings = useCallback(() => {
    setView(prevView || "language");
  }, [prevView]);

  const selectLanguage = useCallback((key: string) => {
    setLanguageKey(key);
    setGroupId(null);
    setCurrentIndex(0);
    setView("groups");
  }, []);

  const selectGroup = useCallback((id: string) => {
    setGroupId(id);
    setCurrentIndex(0);
    setView("map");
  }, []);

  const goHome = useCallback(() => {
    setView("language");
    setLanguageKey(null);
    setGroupId(null);
    setCurrentIndex(0);
  }, []);

  const goGroups = useCallback(() => {
    setView("groups");
    setGroupId(null);
    setCurrentIndex(0);
  }, []);

  const goMap = useCallback(() => setView("map"), []);

  return {
    view,
    setView,
    prevView,
    groupId,
    currentIndex,
    setCurrentIndex,
    lang,
    groups,
    currentGroup,
    items,
    current,
    openSettings,
    closeSettings,
    selectLanguage,
    selectGroup,
    goHome,
    goGroups,
    goMap,
  };
}
