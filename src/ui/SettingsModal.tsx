import { useEffect, useRef, useState } from 'preact/hooks';
import {
  getLanguageDisplayName,
  normalizeLanguageCode,
} from '../core/subtitle-parser';
import {
  DEFAULT_SETTINGS,
  type SphinxSettings,
  type SubtitleTrackMeta,
} from '../types';

export interface SettingsModalProps {
  settings: SphinxSettings;
  availableTracks: SubtitleTrackMeta[];
  loadedLanguages: string[];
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
  loadedLanguages,
  onChange,
  onReset,
  onClose,
}: SettingsModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [dragCoords, setDragCoords] = useState<{ left: number; top: number } | null>(
    null
  );

  // Snap back to non-occluding smart anchor whenever dock position changes
  useEffect(() => {
    setDragCoords(null);
  }, [settings.dockPosition]);

  // Allow pressing Escape to close settings cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleDragStart = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const el = panelRef.current;
    if (!el) return;

    e.preventDefault();
    const rect = el.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const nextLeft = Math.max(
        12,
        Math.min(window.innerWidth - rect.width - 12, moveEvent.clientX - offsetX)
      );
      const nextTop = Math.max(
        12,
        Math.min(window.innerHeight - rect.height - 12, moveEvent.clientY - offsetY)
      );
      setDragCoords({ left: nextLeft, top: nextTop });
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  // Determine which languages are actually known/provided on this video
  const providedSet = new Set<string>();
  for (const l of loadedLanguages) {
    providedSet.add(normalizeLanguageCode(l));
  }
  for (const tr of availableTracks) {
    providedSet.add(normalizeLanguageCode(tr.language));
  }
  const hasKnownTrackInfo = providedSet.size > 0;

  // Build merged list of detected tracks + standard language options
  const trackMap = new Map<string, string>();
  for (const tr of availableTracks) {
    const norm = normalizeLanguageCode(tr.language);
    trackMap.set(norm, getLanguageDisplayName(norm, tr.label));
  }
  for (const code of DEFAULT_LANGUAGE_CODES) {
    if (!trackMap.has(code)) {
      trackMap.set(code, getLanguageDisplayName(code));
    }
  }
  const languageOptions = Array.from(trackMap.entries());

  const reqMain = normalizeLanguageCode(settings.mainLanguage);
  const reqSub = normalizeLanguageCode(settings.subLanguage);
  const isMainMissing = hasKnownTrackInfo && !providedSet.has(reqMain);
  const isSubMissing =
    hasKnownTrackInfo && reqSub !== 'none' && !providedSet.has(reqSub);

  const mode = settings.dockPosition;
  const popoverModeClass =
    mode === 'bottom'
      ? 'sphinx-settings-popover--for-bottom'
      : mode === 'floating'
      ? 'sphinx-settings-popover--for-floating'
      : 'sphinx-settings-popover--for-right';

  const anchorStyle: Record<string, string> = {
    '--sphinx-width': `${settings.sidebarWidth}px`,
    '--sphinx-height': `${settings.bottomPanelHeight}px`,
  };

  // If floating window was dragged into top-right corner, move default Settings anchor to top-left
  if (
    !dragCoords &&
    mode === 'floating' &&
    settings.floatingY !== null &&
    settings.floatingY < 240 &&
    (settings.floatingX === null || settings.floatingX > window.innerWidth * 0.35)
  ) {
    anchorStyle.left = '20px';
    anchorStyle.right = 'auto';
  }

  if (dragCoords) {
    anchorStyle.left = `${dragCoords.left}px`;
    anchorStyle.top = `${dragCoords.top}px`;
    anchorStyle.right = 'auto';
    anchorStyle.bottom = 'auto';
    anchorStyle.maxHeight = 'calc(100vh - 24px)';
  }

  const opacityPercent = Math.round((settings.floatingOpacity ?? 0.45) * 100);

  return (
    <div
      ref={panelRef}
      className={`sphinx-settings-popover ${popoverModeClass}`}
      style={anchorStyle}
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Sphinx 字幕設定"
    >
      <div
        className="sphinx-settings-header"
        onMouseDown={handleDragStart}
        title="按住標題列可自由拖曳視窗位置"
      >
        <div>
          <div className="sphinx-settings-title-row">
            <h3 className="sphinx-settings-title">字幕與學習設定</h3>
            <span className="sphinx-drag-hint">⋮⋮ 可拖曳</span>
          </div>
          <div className="sphinx-motif" style={{ marginBottom: 0 }}>
            <span className="sphinx-motif-bar" />
            <span className="sphinx-motif-square" />
          </div>
        </div>
        <button
          type="button"
          className="sphinx-icon-btn"
          onClick={onClose}
          title="關閉設定 (ESC)"
        >
          ✕
        </button>
      </div>

      {/* 0. 視窗顯示位置（側邊 / 下方 / 浮動）與半透明度、動畫 */}
      <div className="sphinx-section">
        <div className="sphinx-section-title">視窗位置與版面</div>

        <div className="sphinx-field">
          <label className="sphinx-label">字幕區位置</label>
          <div className="sphinx-segmented" role="group" aria-label="字幕區顯示位置">
            <button
              type="button"
              className={
                mode === 'right'
                  ? 'sphinx-seg-btn sphinx-seg-btn--active'
                  : 'sphinx-seg-btn'
              }
              onClick={() => onChange({ dockPosition: 'right' })}
            >
              側邊
            </button>
            <button
              type="button"
              className={
                mode === 'bottom'
                  ? 'sphinx-seg-btn sphinx-seg-btn--active'
                  : 'sphinx-seg-btn'
              }
              onClick={() =>
                onChange({ dockPosition: 'bottom', sidebarCollapsed: false })
              }
            >
              下方
            </button>
            <button
              type="button"
              className={
                mode === 'floating'
                  ? 'sphinx-seg-btn sphinx-seg-btn--active'
                  : 'sphinx-seg-btn'
              }
              onClick={() =>
                onChange({ dockPosition: 'floating', sidebarCollapsed: false })
              }
            >
              浮動
            </button>
          </div>
        </div>

        {mode === 'floating' && (
          <div className="sphinx-field">
            <label className="sphinx-label">背景不透明度</label>
            <div className="sphinx-range-wrap">
              <input
                type="range"
                aria-label="背景不透明度"
                className="sphinx-range"
                min={0}
                max={95}
                step={5}
                value={opacityPercent}
                onInput={(e) =>
                  onChange({
                    floatingOpacity:
                      Number((e.target as HTMLInputElement).value) / 100,
                  })
                }
              />
              <span className="sphinx-value-box">{opacityPercent}%</span>
            </div>
          </div>
        )}

        <div className="sphinx-field">
          <label className="sphinx-label">開啟動畫</label>
          <button
            type="button"
            aria-label="開啟動畫"
            className={
              settings.animationEnabled
                ? 'sphinx-toggle-btn sphinx-toggle-btn--on'
                : 'sphinx-toggle-btn'
            }
            onClick={() =>
              onChange({ animationEnabled: !settings.animationEnabled })
            }
          >
            {settings.animationEnabled ? '已開啟 ON' : '已關閉 OFF'}
          </button>
        </div>
      </div>

      {/* 1. 主字幕 (只限目前字幕) */}
      <div className="sphinx-section">
        <div className="sphinx-section-title">主字幕（目前字幕樣式）</div>

        <div className="sphinx-field">
          <label className="sphinx-label">語言</label>
          <select
            className="sphinx-select"
            aria-label="主字幕語言"
            value={settings.mainLanguage}
            onChange={(e) =>
              onChange({ mainLanguage: (e.target as HTMLSelectElement).value })
            }
          >
            {languageOptions.map(([code, label]) => {
              const unavailable = hasKnownTrackInfo && !providedSet.has(code);
              return (
                <option key={code} value={code}>
                  {unavailable ? `${label}（無此字幕）` : label}
                </option>
              );
            })}
          </select>
        </div>

        {isMainMissing && (
          <div className="sphinx-inline-alert" role="alert">
            ⚠ 目前影片無提供「{getLanguageDisplayName(reqMain)}」主字幕
          </div>
        )}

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
            aria-label="副字幕語言"
            value={settings.subLanguage}
            onChange={(e) =>
              onChange({ subLanguage: (e.target as HTMLSelectElement).value })
            }
          >
            <option value="none">{getLanguageDisplayName('none')}</option>
            {languageOptions.map(([code, label]) => {
              const unavailable = hasKnownTrackInfo && !providedSet.has(code);
              return (
                <option key={code} value={code}>
                  {unavailable ? `${label}（無此字幕）` : label}
                </option>
              );
            })}
          </select>
        </div>

        {isSubMissing && (
          <div className="sphinx-inline-alert" role="alert">
            ⚠ 目前影片無提供「{getLanguageDisplayName(reqSub)}」副字幕
          </div>
        )}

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
        onClick={onReset}
        title={`恢復為預設值（${DEFAULT_SETTINGS.visibleSubtitleCount} 句字幕）`}
      >
        恢復預設設定
      </button>
    </div>
  );
}
