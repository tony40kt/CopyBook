import { useCallback, useState } from "react";
import { curriculum } from "../data/curriculum";

/**
 * 課程導覽狀態機：語言 → 分類 → 關卡地圖 → 練習。
 * 只管理畫面與選取狀態；解鎖判斷與提示訊息由呼叫端負責。
 *
 * @returns {{
 *   view: string, setView: Function, prevView: string,
 *   languageKey: string|null, groupId: string|null,
 *   currentIndex: number, setCurrentIndex: Function,
 *   lang: Object|null, groups: Array, currentGroup: Object|null,
 *   items: Array, current: Object|null,
 *   openSettings: Function, closeSettings: Function,
 *   selectLanguage: Function, selectGroup: Function,
 *   goHome: Function, goGroups: Function, goMap: Function,
 * }}
 */
export default function useNavigation() {
  const [view, setView] = useState("language");
  const [prevView, setPrevView] = useState("language");

  const [languageKey, setLanguageKey] = useState(null);
  const [groupId, setGroupId] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const lang = languageKey ? curriculum[languageKey] : null;
  const groups = lang?.groups || [];
  const currentGroup = groups.find((group) => group.id === groupId) || null;
  const items = currentGroup?.items || [];
  const current = items[currentIndex] || null;

  const openSettings = useCallback(() => {
    setPrevView(view);
    setView("settings");
  }, [view]);

  const closeSettings = useCallback(() => {
    setView(prevView || "language");
  }, [prevView]);

  const selectLanguage = useCallback((key) => {
    setLanguageKey(key);
    setGroupId(null);
    setCurrentIndex(0);
    setView("groups");
  }, []);

  const selectGroup = useCallback((id) => {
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
    languageKey,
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
