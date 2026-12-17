# iOS 啟動閃退診斷（CopyBook）

## App 內建診斷可覆蓋範圍

- JS bootstrap start / render 呼叫 / render 失敗
- `window.onerror`、`unhandledrejection`
- React root error boundary（可覆蓋一般 render/runtime 錯誤）
- iOS `AppDelegate` 啟動生命週期 breadcrumbs
- Capacitor bridge controller / WebView 是否建立成功（可觀測階段）
- iOS uncaught native exception（可攔截範圍）

## 技術限制（重要）

以下類型**不保證能在 app 內安全攔截或落盤**：

- `SIGKILL`
- watchdog timeout（啟動過慢被系統殺掉）
- native fatal signal（例如 `SIGABRT`、`EXC_BAD_ACCESS`）
- 進入 AppDelegate 前就發生的崩潰（超早期啟動崩潰）

## React UI 起不來時，如何拿 iPhone 系統層日誌

### A) 直接從 iPhone 取 Analytics panic/crash

1. iPhone 開啟：**設定 → 隱私權與安全性 → 分析與改進 → 分析資料**
2. 找檔名關鍵字：
   - `CopyBook` / App bundle 名稱
   - `panic-full-...`
   - `JetsamEvent...`
3. 點進去後全選複製，貼回給開發者（可先刪除個資字串）

### B) 透過 macOS Console 擷取裝置即時日誌（若可借 Mac）

1. 用線連接 iPhone 到 Mac
2. 開啟 **Console.app**
3. 左側選 iPhone 裝置，搜尋 app 名稱或 bundle id
4. 重現閃退後，匯出該時間段 log

### C) Xcode / Organizer 可提供的崩潰資料（若可借 Mac + Xcode）

1. 開啟 Xcode：**Window → Organizer**
2. 進入 **Crashes**
3. 選擇對應 App 版本與裝置
4. 匯出 crash report（含 exception type、thread backtrace、binary images）

## 隱私設計

- 診斷日誌預設只在裝置本地保存
- 不自動上傳、不接第三方 telemetry
- 內容會嘗試去識別化：避免記錄輸入內容、金鑰、完整 URL（query/hash 會移除）
