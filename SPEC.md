# Sphinx
## 介紹
該工具用於使用者觀賞串流影劇時的日文語言學習工具 (母語中文)
## 規格
 - Chrome 插件
## UI
### 結構
![alt text](image.png)
### 風格
![alt text](image-1.png)
參考該視覺風格
## 功能
 - 針對日文的漢字能夠在字幕上追加小的text表示他的平假名 (專案自動收錄日中辭典)
 - 點擊字幕會自動跳轉到該字幕說話時間點
### 設定選項
 - 會顯示在字幕區右下角，點擊後會開啟設定小視窗
 - 主、副字幕 (只限目前字幕)
   - 語言
   - 字體大小
   - 顏色
 - 顯示的字幕數量
 - 目前字幕的背景顏色
 - 其他字幕 (之前講過的字幕或還沒講的字幕)一律統一設定字體大小、顏色


## 支援串流
 - Netflix
 - HBO
## AI 協作與開發規範
* **動態規格準則**：本文件為動態更新的規格企劃書（Single Source of Truth），後續所有變更與實作一律以本文件最新內容為準。
* 若有推薦適合語言學習的功能歡迎提出
* **技術建議權限**：文件中所提及的實現方式若非最佳解，或業界有更推薦、更標準的專業做法（含框架選擇、UI 效能優化等），**請務必主動提出並說明理由**，不需盲目照單全收。
* 該專案由 git 版本管理，每個對話變更為一個 commit，並 push 到遠端
* 每次功能更新與修正皆自動遞增版本編號

## 目前版本與技術架構
* **目前版本**：`v0.1.0`
* **核心技術棧**：Chrome Extension Manifest V3 + TypeScript + Preact (3KB) + Shadow DOM + esbuild + Vitest
* **雙世界橋接架構 (`MAIN` + `ISOLATED`)**：
  * `page-bridge.js` (`world: "MAIN"`, `document_start`)：攔截 Netflix `timedtexttracks` 與 TTML/WebVTT/fMP4 (`stpp`/`wvtt`) 字幕封包、採集 HBO Max HTML5 `video.textTracks`，並透過 Netflix Cadmium Player API (`player.seek(ms)`) 與 HTML5 `currentTime` 實現防崩潰時間跳轉。
  * `content.js` (`world: "ISOLATED"`, `document_idle`)：採用非破壞式 CSS Dock 並排佈局（相容全螢幕 `fullscreenchange`）與 Shadow DOM 樣式隔離，僅在目前活躍字幕索引變更時觸發 UI 重繪。
* **離線日文解析與日中辭典**：
  * 採用 Kuromoji (IPADIC) 搭配瀏覽器原生 `DecompressionStream('gzip')` 載入器與送り仮名分離演算法，精準產生 `<ruby>` 平假名標註。
  * 透過 `scripts/build-dict.mjs` 自動收錄並使用 OpenCC (`cn -> twp`) 轉換編譯 12,684 筆繁體中文日中辭典（`public/data/ja-zh-dict.json`），支援單字游標懸浮即時查閱。
* **版號管理指令**：每次功能更新或修正請執行 `npm run build:release`（或 `npm run version:patch` / `version:minor`），自動同步遞增 `package.json` 與 `public/manifest.json` 版本號。
