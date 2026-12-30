import { useState } from 'preact/hooks';
import type { JapaneseAnalyzer } from '../core/japanese';
import {
  findActiveCueIndex,
  getVisibleCueWindow,
} from '../core/subtitle-aligner';
import { normalizeLanguageCode } from '../core/subtitle-parser';
import type {
  AlignedSubtitleCue,
  PlatformType,
  SphinxSettings,
  SubtitleTrackMeta,
} from '../types';
import { FuriganaText } from './FuriganaText';
import { SettingsModal } from './SettingsModal';

export interface SidebarProps {
  platform: PlatformType;
  cues: AlignedSubtitleCue[];
  effectiveMainLanguage?: string;
  currentTime: number;
  availableTracks: SubtitleTrackMeta[];
  settings: SphinxSettings;
  analyzer: JapaneseAnalyzer;
  analyzerVersion: number;
  onSeek: (timeSeconds: number) => void;
  onUpdateSettings: (patch: Partial<SphinxSettings>) => void;
  onResetSettings: () => void;
}

function formatTimecode(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const PLATFORM_LABELS: Record<PlatformType, string> = {
  netflix: 'NETFLIX',
  hbo: 'HBO MAX',
  demo: 'PREVIEW',
  unknown: 'STREAM',
};

export function Sidebar({
  platform,
  cues,
  effectiveMainLanguage,
  currentTime,
  availableTracks,
  settings,
  analyzer,
  analyzerVersion,
  onSeek,
  onUpdateSettings,
  onResetSettings,
}: SidebarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (!settings.enabled) {
    return null;
  }

  if (settings.sidebarCollapsed) {
    return (
      <button
        type="button"
        className="sphinx-collapsed-tab"
        onClick={() => onUpdateSettings({ sidebarCollapsed: false })}
        title="展開 Sphinx 雙字幕側邊欄"
      >
        <span>⇤ SPHINX 字幕</span>
      </button>
    );
  }

  const { activeIndex } = findActiveCueIndex(cues, currentTime);
  const slots = getVisibleCueWindow(
    cues,
    activeIndex,
    settings.visibleSubtitleCount
  );
  const resolvedMainLang = normalizeLanguageCode(
    effectiveMainLanguage || settings.mainLanguage
  );
  const resolvedSubLang = normalizeLanguageCode(settings.subLanguage);
  const showSub = resolvedSubLang !== 'none';

  return (
    <aside
      className="sphinx-sidebar"
      style={{ '--sphinx-width': `${settings.sidebarWidth}px` } as Record<string, string>}
    >
      {/* Editorial Monochrome Top Bar */}
      <header className="sphinx-header">
        <div className="sphinx-brand">
          <span className="sphinx-logo-box">S</span>
          <span className="sphinx-brand-name">SPHINX</span>
          <span className="sphinx-badge">
            <span className="sphinx-badge-dot" />
            {PLATFORM_LABELS[platform]}
          </span>
        </div>

        <div className="sphinx-header-actions">
          <button
            type="button"
            className="sphinx-icon-btn"
            onClick={() => onUpdateSettings({ sidebarCollapsed: true })}
            title="收合側邊欄"
          >
            收合 ⇥
          </button>
        </div>
      </header>

      {/* Main Subtitle Teleprompter Area */}
      <div
        className="sphinx-stage"
        onClick={() => {
          if (settingsOpen) setSettingsOpen(false);
        }}
      >
        {cues.length === 0 ? (
          <div className="sphinx-empty-state">
            <div className="sphinx-empty-tag">
              <span className="sphinx-badge-dot" />
              WAITING FOR SUBTITLES
            </div>
            <h2 className="sphinx-empty-title">
              等待串流字幕載入中
            </h2>
            <div className="sphinx-motif">
              <span className="sphinx-motif-bar" />
              <span className="sphinx-motif-square" />
            </div>
            <p className="sphinx-empty-desc">
              請在 Netflix 或 HBO Max 播放器的字幕選單開啟日文或中文字幕軌道，Sphinx 將自動攔截雙語時間軸並標註漢字平假名。
            </p>
          </div>
        ) : (
          slots.map((slot) => {
            if (!slot.cue) {
              return (
                <div
                  key={`empty-${slot.slotOffset}`}
                  className="sphinx-slot sphinx-slot--empty"
                  aria-hidden="true"
                />
              );
            }

            const { cue, isCurrent } = slot;

            return (
              <div
                key={`${cue.id}-${slot.slotOffset}`}
                className={
                  isCurrent
                    ? 'sphinx-slot sphinx-slot--current sphinx-slot--clickable'
                    : 'sphinx-slot sphinx-slot--other sphinx-slot--clickable'
                }
                style={
                  isCurrent
                    ? { backgroundColor: settings.currentBgColor }
                    : undefined
                }
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(cue.startTime);
                }}
                title={`點擊跳轉至 ${formatTimecode(cue.startTime)}`}
              >
                <span className="sphinx-time-pill">
                  {formatTimecode(cue.startTime)} ↵
                </span>

                <div
                  className="sphinx-main-line"
                  style={
                    isCurrent
                      ? {
                          fontSize: `${settings.mainFontSize}px`,
                          color: settings.mainColor,
                        }
                      : {
                          fontSize: `${settings.otherFontSize}px`,
                          color: settings.otherColor,
                        }
                  }
                >
                  <FuriganaText
                    text={cue.mainText}
                    analyzer={analyzer}
                    isJapaneseTrack={resolvedMainLang === 'ja'}
                    furiganaEnabled={settings.furiganaEnabled}
                    analyzerVersion={analyzerVersion}
                  />
                </div>

                {showSub && cue.subText && (
                  <div
                    className={
                      isCurrent ? 'sphinx-sub-line' : 'sphinx-other-sub-line'
                    }
                    style={
                      isCurrent
                        ? {
                            fontSize: `${settings.subFontSize}px`,
                            color: settings.subColor,
                          }
                        : {
                            fontSize: `${settings.otherFontSize}px`,
                            color: settings.otherColor,
                          }
                    }
                  >
                    <FuriganaText
                      text={cue.subText}
                      analyzer={analyzer}
                      isJapaneseTrack={resolvedSubLang === 'ja'}
                      furiganaEnabled={settings.furiganaEnabled}
                      analyzerVersion={analyzerVersion}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Settings Popover Window */}
        {settingsOpen && (
          <SettingsModal
            settings={settings}
            availableTracks={availableTracks}
            onChange={onUpdateSettings}
            onReset={onResetSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {/* Bottom-Right Footer & Settings Trigger */}
        <div className="sphinx-footer-bar">
          <span className="sphinx-progress-meta">
            {cues.length > 0
              ? `${activeIndex + 1} / ${cues.length} · 辭典 ${
                  analyzer.getDictionarySize() > 0
                    ? `${(analyzer.getDictionarySize() / 1000).toFixed(1)}K`
                    : '載入中'
                }`
              : 'READY'}
          </span>

          <button
            type="button"
            className={
              settingsOpen
                ? 'sphinx-settings-trigger sphinx-settings-trigger--active'
                : 'sphinx-settings-trigger'
            }
            onClick={(e) => {
              e.stopPropagation();
              setSettingsOpen((prev) => !prev);
            }}
            aria-expanded={settingsOpen}
          >
            <span>⚙</span>
            <span>設定</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
