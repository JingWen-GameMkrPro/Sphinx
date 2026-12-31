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
* **目前版本**：`v0.3.1`
* **核心技術棧**：Chrome Extension Manifest V3 + TypeScript + Preact (3KB) + Shadow DOM (瑞士極簡深色模式 Dark Editorial UI) + esbuild + Vitest
* **雙世界橋接架構 (`MAIN` + `ISOLATED`)**：
  * `page-bridge.js` (`world: "MAIN"`, `document_start`)：攔截 Netflix `timedtexttracks` 與 TTML/WebVTT/fMP4 (`stpp`/`wvtt`) 字幕封包、以完整 URL／Token + `xml:lang` + 真假名字元比例三重校驗隔離中日雙軌（並自動過濾強制敘事軌道、支援 Cadmium 雙軌自動預載）、採集 HBO Max HTML5 `video.textTracks`，並透過 Netflix Cadmium Player API (`player.seek(ms)`) 與 HTML5 `currentTime` 實現防崩潰時間跳轉。
  * `content.js` (`world: "ISOLATED"`, `document_idle`)：採用非破壞式 CSS Dock 雙向並排佈局（支援**側邊 `right`／下方 `bottom`** 切換、邊緣拖曳縮放與全螢幕 `fullscreenchange` 相容）與 Shadow DOM 樣式隔離，設定視窗採無遮擋外部浮動定位與可拖曳設計，字幕推進採用 **FLIP (`translate3d`) GPU 硬體加速平滑上下滑動動畫**，且僅在目前活躍字幕索引變更時觸發 UI 重繪。
* **離線日文解析與日中辭典**：
  * 採用 Kuromoji (IPADIC) 搭配瀏覽器原生 `DecompressionStream('gzip')` 載入器與送り仮名分離演算法，嚴格僅針對日文軌道產生 `<ruby>` 平假名標註。
  * 透過 `scripts/build-dict.mjs` 自動收錄並使用 OpenCC (`cn -> twp`) 轉換編譯 12,684 筆繁體中文日中辭典（`public/data/ja-zh-dict.json`），支援單字游標懸浮即時查閱。
* **版號管理指令**：每次功能更新或修正請執行 `npm run build:release`（或 `npm run version:patch` / `version:minor`），自動同步遞增 `package.json` 與 `public/manifest.json` 版本號。
# 各版本調整
## v0.1.0 的調整 (已於 v0.1.1 完成修正)
 - ![alt text](image-2.png)
 - 字幕有錯，(是否是從netflix取得?)
   - **原因與修正**：字幕確實是從 Netflix 即時攔截取得，但 Netflix CDN 字幕網址皆共用根路徑 `/`（參數位於 `?o=...&t=...`），`v0.1.0` 以 `u.pathname` (`/`) 建立語言快取導致繁體中文與日文兩份完整字幕（共 3,194 句）都被歸類合併進 `ja` 主字幕陣列，且中文字幕也被套用日文平假名。`v0.1.1` 已改用無碰撞 Token/完整網址索引 + `xml:lang` + 真假名比例三重校驗、過濾強制敘事軌道、支援 Cadmium 雙軌自動預載，並嚴格限制僅日文軌道渲染平假名。
 - 相同視覺風格，改成深色模式設計
   - **修正**：保留 `image-1.png` 瑞士極簡幾何黑白編輯風格（`0px` 直角、`1px` 結構線、方點徽章、橫線＋空心方塊標誌），全面反轉為劇院級深色模式（`#0A0A0A` 曜石黑底、`#121216` 浮層、`#FAFAFA` 高對比字色與反白主按鈕），並自動將 `v0.1.0` 已儲存的淺色預設字色無痛遷移至深色預設值。

## v0.1.1 的調整 (已於 v0.2.0 完成實作)
 - 新增設定，目前視窗顯示在側邊，希望也可以設定顯示在下方
   - **實作**：新增 `dockPosition`（側邊顯示 `right` / 下方顯示 `bottom`）與尺寸記憶（側邊寬度 / 下方高度），可於設定視窗、字幕區標題列（`⇄ 下方` / `⇄ 側邊`）或擴充功能工具列 Popup 一鍵切換，並支援邊緣拖曳縮放與全螢幕上下／左右對齊。
 - 當點擊設定時會剛好擋到字幕，無法看到調整設定後的即時變化
   - **實作**：將設定視窗移出字幕容器外層改採 `position: fixed` 智慧無遮擋定位（側邊模式浮動於側邊欄左側、下方模式浮動於下方字幕區正上方），保留 100% 字幕可視區域供即時預覽，並支援按住設定標題列自由拖曳與 `ESC` 快捷關閉。

## v0.2.0 的調整 (已於 v0.3.0 完成實作)
 - 新增設定 "開啟動畫"，當跑下一個字幕時，不要瞬間切換，而是平滑過度的上下移動
   - **實作**：新增 `animationEnabled` 設定（「開啟動畫」，預設開啟），以穩定 `cueIndex` DOM Key 搭配 `useLayoutEffect` **FLIP (`First, Last, Invert, Play`)** 演算法與 `translate3d` GPU 合成動畫實現平滑上下推進（支援動畫中途連續跳句無斷點銜接）。
 - popup ui 只需保留 "啟用Sphinx" 和 "開啟互動式學習預覽室"的設定，其他都刪除，
 - "開啟互動式學習預覽室" 改名成 "測試"
   - **實作**：極簡化工具列 Popup 介面，僅保留「啟用 Sphinx」開關與更名為「測試」的按鈕。

## v0.3.0 的調整 (已於 v0.3.1 完成精簡)
 - 精簡測試頁標題列：左上角品牌名稱移除 `Stream Lab` 僅保留 `Sphinx`，並刪除頂部右側狀態標籤列（`NETFLIX READY` / `HBO MAX READY` / `KUROMOJI ACTIVE`）。
 - 精簡設定視窗與字幕區標題列：移除設定視窗內的「側邊欄寬度／下方視窗高度」滑桿欄位（保留邊緣直接拖曳縮放），並移除字幕區右上角重複的「⇄ 下方／側邊」切換按鈕（統一由設定視窗控制）。