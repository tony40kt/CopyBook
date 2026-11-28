import { useCallback, useEffect, useState } from "react";

export interface EntitlementsState {
  version: number;
  refresh: () => void;
}

/**
 * 權益（解鎖狀態）版本計數器。
 * 任何購買、廣告解鎖、兌換碼或還原購買成功後，
 * 呼叫 refresh() 令 UI 重新讀取權益。
 */
export default function useEntitlements(): EntitlementsState {
  const [version, setVersion] = useState(0);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    const onChanged = () => setVersion((v) => v + 1);
    window.addEventListener("copybook-entitlements-changed", onChanged);
    return () =>
      window.removeEventListener("copybook-entitlements-changed", onChanged);
  }, []);

  return { version, refresh };
}
