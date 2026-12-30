import { getLanguageDisplayName } from '../core/subtitle-parser';
import {
  DEFAULT_SETTINGS,
  type SphinxSettings,
  type SubtitleTrackMeta,
} from '../types';

export interface SettingsModalProps {
  settings: SphinxSettings;
  availableTracks: SubtitleTrackMeta[];
  onChange: (patch: Partial<SphinxSettings>) => void;
  onReset: () => void;
  onClose: () => void;
}

const DEFAULT_LANGUAGE_CODES = ['ja', 'zh-Hant', 'zh-Hans', 'en', 'ko'];

const BG_COLOR_PRESETS = [
  { color: '#202028', title: '極簡曜石灰 (預設)' },
  { color: '#2D1B28', title: '深邃櫻酒紅' },
  { color: '#17253B', title: '午夜靛藍' },
  { color: '#162B22', title: '墨玉森林綠' },
  { color: '#2B2416', title: '琥珀暖棕' },
];

const TEXT_COLOR_PRESETS = ['#FAFAFA', '#D4D4D8', '#71717A', '#FDE047', '#F472B6'];

export function SettingsModal({
  settings,
  availableTracks,
  onChange,
  onReset,
  onClose,
}: SettingsModalProps) {
  // Build merged list of detected tracks + standard language options
  const trackMap = new Map<string, string>();
  for (const tr of availableTracks) {
    trackMap.set(tr.language, getLanguageDisplayName(tr.language, tr.label));
  }
  for (const code of DEFAULT_LANGUAGE_CODES) {
    if (!trackMap.has(code)) {
      trackMap.set(code, getLanguageDisplayName(code));
    }
  }
  const languageOptions = Array.from(trackMap.entries());

  return (
    <div
      className="sphinx-settings-popover"
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Sphinx 字幕設定"
    >
      <div className="sphinx-settings-header">
        <div>
          <h3 className="sphinx-settings-title">字幕與學習設定</h3>
          <div className="sphinx-motif" style={{ marginBottom: 0 }}>
            <span className="sphinx-motif-bar" />
            <span className="sphinx-motif-square" />
          </div>
        </div>
        <button
          type="button"
          className="sphinx-icon-btn"
          onClick={onClose}
          title="關閉設定"
        >
          ✕
        </button>
      </div>

      {/* 1. 主字幕 (只限目前字幕) */}
      <div className="sphinx-section">
        <div className="sphinx-section-title">主字幕（目前字幕樣式）</div>

        <div className="sphinx-field">
          <label className="sphinx-label">語言</label>
          <select
            className="sphinx-select"
            value={settings.mainLanguage}
            onChange={(e) =>
              onChange({ mainLanguage: (e.target as HTMLSelectElement).value })
            }
          >
            {languageOptions.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="sphinx-field">
          <label className="sphinx-label">字體大小</label>
          <div className="sphinx-range-wrap">
            <input
              type="range"
              className="sphinx-range"
              min={14}
              max={38}
              step={1}
              value={settings.mainFontSize}
              onInput={(e) =>
                onChange({
                  mainFontSize: Number((e.target as HTMLInputElement).value),
                })
              }
            />
            <span className="sphinx-value-box">{settings.mainFontSize}px</span>
          </div>
        </div>

        <div className="sphinx-field">
          <label className="sphinx-label">顏色</label>
          <div className="sphinx-color-wrap">
            <div className="sphinx-swatches">
              {TEXT_COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={
                    settings.mainColor.toUpperCase() === hex
                      ? 'sphinx-swatch sphinx-swatch--selected'
                      : 'sphinx-swatch'
                  }
                  style={{ backgroundColor: hex }}
                  onClick={() => onChange({ mainColor: hex })}
                  title={hex}
                />
              ))}
            </div>
            <input
              type="color"
              className="sphinx-color-input"
              value={settings.mainColor}
              onInput={(e) =>
                onChange({ mainColor: (e.target as HTMLInputElement).value })
              }
            />
          </div>
        </div>
      </div>

      {/* 2. 副字幕 (只限目前字幕) */}
      <div className="sphinx-section">
        <div className="sphinx-section-title">副字幕（目前字幕樣式）</div>

        <div className="sphinx-field">
          <label className="sphinx-label">語言</label>
          <select
            className="sphinx-select"
            value={settings.subLanguage}
            onChange={(e) =>
              onChange({ subLanguage: (e.target as HTMLSelectElement).value })
            }
          >
            <option value="none">{getLanguageDisplayName('none')}</option>
            {languageOptions.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="sphinx-field">
          <label className="sphinx-label">字體大小</label>
          <div className="sphinx-range-wrap">
            <input
              type="range"
              className="sphinx-range"
              min={11}
              max={30}
              step={1}
              value={settings.subFontSize}
              onInput={(e) =>
                onChange({
                  subFontSize: Number((e.target as HTMLInputElement).value),
                })
              }
            />
            <span className="sphinx-value-box">{settings.subFontSize}px</span>
          </div>
        </div>

        <div className="sphinx-field">
          <label className="sphinx-label">顏色</label>
          <div className="sphinx-color-wrap">
            <div className="sphinx-swatches">
              {TEXT_COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={
                    settings.subColor.toUpperCase() === hex
                      ? 'sphinx-swatch sphinx-swatch--selected'
                      : 'sphinx-swatch'
                  }
                  style={{ backgroundColor: hex }}
                  onClick={() => onChange({ subColor: hex })}
                  title={hex}
                />
              ))}
            </div>
            <input
              type="color"
              className="sphinx-color-input"
              value={settings.subColor}
              onInput={(e) =>
                onChange({ subColor: (e.target as HTMLInputElement).value })
              }
            />
          </div>
        </div>
      </div>

      {/* 3. 顯示數量與目前字幕背景 */}
      <div className="sphinx-section">
        <div className="sphinx-section-title">字幕數量與高亮背景</div>

        <div className="sphinx-field">
          <label className="sphinx-label">顯示的字幕數量</label>
          <div className="sphinx-stepper">
            <button
              type="button"
              className="sphinx-step-btn"
              onClick={() =>
                onChange({
                  visibleSubtitleCount: Math.max(
                    1,
                    settings.visibleSubtitleCount - 1
                  ),
                })
              }
              aria-label="減少字幕數量"
            >
              −
            </button>
            <span className="sphinx-step-val">
              {settings.visibleSubtitleCount}
            </span>
            <button
              type="button"
              className="sphinx-step-btn"
              onClick={() =>
                onChange({
                  visibleSubtitleCount: Math.min(
                    11,
                    settings.visibleSubtitleCount + 1
                  ),
                })
              }
              aria-label="增加字幕數量"
            >
              +
            </button>
          </div>
        </div>

        <div className="sphinx-field">
          <label className="sphinx-label">目前字幕背景色</label>
          <div className="sphinx-color-wrap">
            <div className="sphinx-swatches">
              {BG_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.color}
                  type="button"
                  className={
                    settings.currentBgColor.toUpperCase() === preset.color
                      ? 'sphinx-swatch sphinx-swatch--selected'
                      : 'sphinx-swatch'
                  }
                  style={{ backgroundColor: preset.color }}
                  onClick={() => onChange({ currentBgColor: preset.color })}
                  title={preset.title}
                />
              ))}
            </div>
            <input
              type="color"
              className="sphinx-color-input"
              value={settings.currentBgColor}
              onInput={(e) =>
                onChange({
                  currentBgColor: (e.target as HTMLInputElement).value,
                })
              }
            />
          </div>
        </div>
      </div>

      {/* 4. 其他字幕 (過去與未來字幕統一設定) */}
      <div className="sphinx-section">
        <div className="sphinx-section-title">其他字幕（前後台詞統一設定）</div>

        <div className="sphinx-field">
          <label className="sphinx-label">字體大小</label>
          <div className="sphinx-range-wrap">
            <input
              type="range"
              className="sphinx-range"
              min={11}
              max={26}
              step={1}
              value={settings.otherFontSize}
              onInput={(e) =>
                onChange({
                  otherFontSize: Number((e.target as HTMLInputElement).value),
                })
              }
            />
            <span className="sphinx-value-box">{settings.otherFontSize}px</span>
          </div>
        </div>

        <div className="sphinx-field">
          <label className="sphinx-label">顏色</label>
          <div className="sphinx-color-wrap">
            <div className="sphinx-swatches">
              {TEXT_COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={
                    settings.otherColor.toUpperCase() === hex
                      ? 'sphinx-swatch sphinx-swatch--selected'
                      : 'sphinx-swatch'
                  }
                  style={{ backgroundColor: hex }}
                  onClick={() => onChange({ otherColor: hex })}
                  title={hex}
                />
              ))}
            </div>
            <input
              type="color"
              className="sphinx-color-input"
              value={settings.otherColor}
              onInput={(e) =>
                onChange({ otherColor: (e.target as HTMLInputElement).value })
              }
            />
          </div>
        </div>
      </div>

      {/* 5. 日文漢字平假名開關 */}
      <div className="sphinx-section">
        <div className="sphinx-section-title">語言學習輔助</div>
        <div className="sphinx-field">
          <label className="sphinx-label">漢字平假名標註 (Furigana)</label>
          <button
            type="button"
            className={
              settings.furiganaEnabled
                ? 'sphinx-toggle-btn sphinx-toggle-btn--on'
                : 'sphinx-toggle-btn'
            }
            onClick={() =>
              onChange({ furiganaEnabled: !settings.furiganaEnabled })
            }
          >
            {settings.furiganaEnabled ? '已開啟 ON' : '已關閉 OFF'}
          </button>
        </div>
      </div>

      <button
        type="button"
        className="sphinx-reset-btn"
        onClick={() => {
          onReset();
        }}
        title={`恢復為預設值（${DEFAULT_SETTINGS.visibleSubtitleCount} 句字幕）`}
      >
        恢復預設設定
      </button>
    </div>
  );
}
