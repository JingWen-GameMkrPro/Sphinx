# Sphinx — 串流影劇日文學習雙字幕 Chrome 擴充功能

**Sphinx** 是一款專為母語中文學習者設計的串流影劇日文學習 Chrome 插件（Manifest V3），支援 **Netflix** 與 **HBO Max**（`max.com` / `hbomax.com` / `hbogoasia.com`）。

## 核心功能

- **並排雙語字幕側邊欄**：左側維持完整串流畫面與原生控制列，右側以提詞機置中結構呈現過去、目前與未來字幕。
- **日文漢字自動標註平假名 (Furigana)**：內建離線 Kuromoji (IPADIC) 形態素解析器與送り仮名精準分離演算法（如 `<ruby>新<rt>あたら</rt></ruby>しい`、`<ruby>申<rt>もう</rt></ruby>し<ruby>訳<rt>わけ</rt></ruby>`）。
- **自動收錄 12,684 詞條繁體中文日中辭典**：游標移至字幕中的日文單字即可即時顯示詞根（基本形）、假名讀音、詞性與台灣繁體中文釋義。
- **點擊字幕即時跳轉**：點擊任一過去或未來字幕，立即安全跳轉至該句台詞發音時間點（Netflix 自動呼叫 Cadmium Player API 避免 `M7375` 緩衝錯誤）。
- **右下角設定小視窗**：
  - 主、副字幕（僅套用於目前字幕）：語言選擇、字體大小、顏色
  - 顯示的字幕數量（1～11 句）
  - 目前字幕的高亮背景顏色
  - 其他字幕（過去與未來台詞統一設定）：字體大小、顏色
- **內建互動式測試環境 (`demo.html`)**：點擊 Chrome 工具列 Sphinx 圖示 → **「測試」** 即可一鍵開啟模擬串流播放器，無須登入串流帳號即可立即測試所有功能。

## 安裝與使用方式

1. 安裝依賴並建置擴充功能：
   ```bash
   npm install
   npm run build
   ```
2. 開啟 Chrome 瀏覽器前往 `chrome://extensions/`。
3. 開啟右上角 **「開發人員模式 (Developer mode)」**。
4. 點擊左上角 **「載入未封裝項目 (Load unpacked)」**，選擇本專案編譯產出的 `dist` 資料夾。
5. 前往 Netflix 或 HBO Max 播放影集，或點擊工具列 **Sphinx [S]** 圖示 → **「測試」** 立即體驗。

## 開發與版號管理指令

- `npm run build`：編譯擴充功能至 `dist/`
- `npm run build:dict`：重新下載/編譯繁體中文日中辭典 (`public/data/ja-zh-dict.json`)
- `npm test`：執行 Vitest 單元與 UI 整合測試
- `npm run typecheck`：執行 TypeScript 嚴格型別檢查
- `npm run build:release`：自動遞增版本號（同步更新 `package.json` 與 `public/manifest.json`）並重新建置
