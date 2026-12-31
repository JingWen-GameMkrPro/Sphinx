import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { JapaneseAnalyzer } from '../core/japanese';
import {
  findActiveCueIndex,
  getVisibleCueWindow,
} from '../core/subtitle-aligner';
import {
  getLanguageDisplayName,
  normalizeLanguageCode,
} from '../core/subtitle-parser';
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
  loadedLanguages?: string[];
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

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
  }
  return hex;
}

function readCurrentTranslateY(el: HTMLElement): number {
  try {
    const raw = window.getComputedStyle(el).transform;
    if (!raw || raw === 'none') return 0;
    const mat3d = raw.match(/^matrix3d\((.+)\)$/);
    if (mat3d) {
      const vals = mat3d[1].split(',').map((v) => parseFloat(v.trim()));
      return Number.isFinite(vals[13]) ? vals[13] : 0;
    }
    const mat2d = raw.match(/^matrix\((.+)\)$/);
    if (mat2d) {
      const vals = mat2d[1].split(',').map((v) => parseFloat(v.trim()));
      return Number.isFinite(vals[5]) ? vals[5] : 0;
    }
  } catch {
    // ignore in minimal environments
  }
  return 0;
}

const PLATFORM_LABELS: Record<PlatformType, string> = {
  netflix: 'NETFLIX',
  hbo: 'HBO MAX',
  demo: 'PREVIEW',
  unknown: 'STREAM',
};

type ResizeEdge = 'left' | 'right' | 'top' | 'bottom';

export function Sidebar({
  platform,
  cues,
  effectiveMainLanguage,
  loadedLanguages = [],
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
  const [resizing, setResizing] = useState(false);
  const asideRef = useRef<HTMLElement | null>(null);
  const slotsContainerRef = useRef<HTMLDivElement | null>(null);
  const currentSlotRef = useRef<HTMLDivElement | null>(null);
  const suppressSeekClickRef = useRef<boolean>(false);
  // Re-render on viewport resize so the floating window is re-clamped inside the visible area
  const [, setViewportTick] = useState(0);
  useEffect(() => {
    const onResize = () => setViewportTick((t) => t + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // FLIP animation state refs
  const prevLayoutTopsRef = useRef<Map<number, number>>(new Map());
  const prevActiveIndexRef = useRef<number>(-1);
  const animFrameRef = useRef<number | null>(null);

  const mode = settings.dockPosition;
  const isBottom = mode === 'bottom';
  const isFloating = mode === 'floating';
  const { activeIndex } = findActiveCueIndex(cues, currentTime);

  // FLIP (First, Last, Invert, Play) vertical sliding engine when activeIndex advances
  useLayoutEffect(() => {
    const container = slotsContainerRef.current;
    if (!container) return;

    if ((isBottom || isFloating) && currentSlotRef.current?.scrollIntoView) {
      currentSlotRef.current.scrollIntoView({
        block: 'center',
        behavior: 'auto',
      });
    }

    const slotNodes = Array.from(
      container.querySelectorAll<HTMLElement>('[data-cue-index]')
    );

    const inFlightOffsets = new Map<number, number>();
    for (const el of slotNodes) {
      const idx = Number(el.dataset.cueIndex);
      if (idx >= 0) {
        inFlightOffsets.set(idx, readCurrentTranslateY(el));
      }
      el.style.transition = 'none';
      el.style.transform = '';
      el.style.opacity = '';
    }

    const nextLayoutTops = new Map<number, number>();
    let sampleHeight = 0;
    for (const el of slotNodes) {
      const idx = Number(el.dataset.cueIndex);
      if (idx >= 0) {
        const rect = el.getBoundingClientRect();
        nextLayoutTops.set(idx, rect.top);
        if (rect.height > 0) sampleHeight = rect.height;
      }
    }

    const prevTops = prevLayoutTopsRef.current;
    const prevActive = prevActiveIndexRef.current;
    const indexStep =
      prevActive >= 0 && activeIndex >= 0 ? activeIndex - prevActive : 0;

    prevLayoutTopsRef.current = nextLayoutTops;
    prevActiveIndexRef.current = activeIndex;

    if (
      !settings.animationEnabled ||
      indexStep === 0 ||
      prevTops.size === 0 ||
      slotNodes.length === 0
    ) {
      return;
    }

    const deltas = new Map<number, number>();
    let deltaSum = 0;
    let deltaCount = 0;

    for (const [idx, newTop] of nextLayoutTops.entries()) {
      const oldTop = prevTops.get(idx);
      if (oldTop !== undefined) {
        const visualOldTop = oldTop + (inFlightOffsets.get(idx) || 0);
        const dy = visualOldTop - newTop;
        deltas.set(idx, dy);
        deltaSum += dy;
        deltaCount++;
      }
    }

    const fallbackDistance = Math.max(48, sampleHeight || 68);
    const sharedDelta =
      deltaCount > 0 && Math.abs(deltaSum / deltaCount) > 0.5
        ? deltaSum / deltaCount
        : (indexStep > 0 ? 1 : -1) * fallbackDistance;

    const animatedEls: Array<{ el: HTMLElement; isEntering: boolean }> = [];
    for (const el of slotNodes) {
      const idx = Number(el.dataset.cueIndex);
      if (idx < 0) continue;
      const isEntering = !deltas.has(idx);
      const dy = deltas.get(idx) ?? sharedDelta;

      const clampedDy = Math.max(-220, Math.min(220, dy));
      el.style.transform = `translate3d(0, ${clampedDy.toFixed(1)}px, 0)`;
      if (isEntering) {
        el.style.opacity = '0';
      }
      animatedEls.push({ el, isEntering });
    }

    void container.offsetHeight;

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
    }

    animFrameRef.current = requestAnimationFrame(() => {
      animFrameRef.current = null;
      for (const { el, isEntering } of animatedEls) {
        el.style.transition =
          'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease, background-color 260ms ease';
        el.style.transform = 'translate3d(0, 0, 0)';
        if (isEntering) {
          el.style.opacity = '1';
        }
      }
    });
  }, [
    activeIndex,
    isBottom,
    isFloating,
    settings.animationEnabled,
    settings.visibleSubtitleCount,
    cues.length,
  ]);

  if (!settings.enabled) {
    return null;
  }

  // Note: Floating mode omits the collapse button per v0.4.1 minimal overlay spec;
  // if user switched to floating while collapsed, show it directly.
  if (settings.sidebarCollapsed && !isFloating) {
    const collapsedClass = isBottom
      ? 'sphinx-collapsed-tab sphinx-collapsed-tab--bottom'
      : 'sphinx-collapsed-tab sphinx-collapsed-tab--right';
    const collapsedLabel = isBottom ? '⇧ SPHINX 字幕' : '⇤ SPHINX 字幕';

    return (
      <button
        type="button"
        className={collapsedClass}
        onClick={() => onUpdateSettings({ sidebarCollapsed: false })}
        title="展開 Sphinx 雙字幕區"
      >
        <span>{collapsedLabel}</span>
      </button>
    );
  }

  const slots = getVisibleCueWindow(
    cues,
    activeIndex,
    settings.visibleSubtitleCount
  );
  const requestedMainLang = normalizeLanguageCode(settings.mainLanguage);
  const resolvedMainLang = normalizeLanguageCode(
    effectiveMainLanguage || settings.mainLanguage
  );
  const resolvedSubLang = normalizeLanguageCode(settings.subLanguage);
  const showSub = resolvedSubLang !== 'none';

  // Detect missing selected languages (Main & Sub)
  const normLoaded = new Set(
    loadedLanguages.map((l) => normalizeLanguageCode(l)).filter((l) => l !== 'unknown')
  );
  const normTrackLangs = new Set(
    availableTracks
      .map((t) => normalizeLanguageCode(t.language))
      .filter((l) => l !== 'unknown')
  );
  const allKnownLangs = Array.from(new Set([...normLoaded, ...normTrackLangs]));
  const hasAnyTrackKnowledge = allKnownLangs.length > 0;

  const isMainMissing =
    hasAnyTrackKnowledge &&
    cues.length === 0 &&
    !normLoaded.has(requestedMainLang);
  const isMainInTrackList = normTrackLangs.has(requestedMainLang);

  const isSubMissing =
    hasAnyTrackKnowledge &&
    showSub &&
    resolvedSubLang !== resolvedMainLang &&
    !normLoaded.has(resolvedSubLang);
  const isSubInTrackList = normTrackLangs.has(resolvedSubLang);

  const alternativeSubLangs = allKnownLangs.filter(
    (code) => code !== resolvedMainLang && code !== resolvedSubLang
  );

  /**
   * Headerless Floating Window Drag Handler:
   * Distinguishes click-to-seek (pointer travel <= 6px) from drag-to-move (> 6px)
   * so Floating Mode needs ZERO title bar or drag handle clutter!
   */
  const handleFloatingSurfaceMouseDown = (e: MouseEvent) => {
    if (!isFloating || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (
      target.closest('button') ||
      target.closest('.sphinx-resize-handle')
    ) {
      return;
    }
    const el = asideRef.current;
    if (!el) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const rect = el.getBoundingClientRect();
    const offsetX = startClientX - rect.left;
    const offsetY = startClientY - rect.top;
    let isDragging = false;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startClientX;
      const dy = moveEvent.clientY - startClientY;
      if (!isDragging && Math.hypot(dx, dy) > 6) {
        isDragging = true;
        suppressSeekClickRef.current = true;
      }
      if (!isDragging) return;

      moveEvent.preventDefault();
      const nextX = Math.round(
        Math.max(
          8,
          Math.min(window.innerWidth - rect.width - 8, moveEvent.clientX - offsetX)
        )
      );
      const nextY = Math.round(
        Math.max(
          8,
          Math.min(window.innerHeight - rect.height - 8, moveEvent.clientY - offsetY)
        )
      );
      onUpdateSettings({ floatingX: nextX, floatingY: nextY });
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (isDragging) {
        window.setTimeout(() => {
          suppressSeekClickRef.current = false;
        }, 60);
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  // Edge drag-to-resize handler for Right, Bottom, and Floating modes
  const handleResizeStart = (edge: ResizeEdge, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setResizing(true);

    const startRect = asideRef.current?.getBoundingClientRect();

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (isFloating && startRect) {
        if (edge === 'right') {
          const nextW = Math.round(
            Math.max(320, Math.min(1200, moveEvent.clientX - startRect.left))
          );
          onUpdateSettings({
            floatingWidth: nextW,
            floatingX: Math.round(startRect.left),
            floatingY: Math.round(startRect.top),
          });
        } else if (edge === 'left') {
          const rightEdge = startRect.right;
          const nextW = Math.round(
            Math.max(320, Math.min(1200, rightEdge - moveEvent.clientX))
          );
          onUpdateSettings({
            floatingWidth: nextW,
            floatingX: Math.round(rightEdge - nextW),
            floatingY: Math.round(startRect.top),
          });
        } else if (edge === 'bottom') {
          const nextH = Math.round(
            Math.max(120, Math.min(600, moveEvent.clientY - startRect.top))
          );
          onUpdateSettings({
            floatingHeight: nextH,
            floatingX: Math.round(startRect.left),
            floatingY: Math.round(startRect.top),
          });
        } else if (edge === 'top') {
          const bottomEdge = startRect.bottom;
          const nextH = Math.round(
            Math.max(120, Math.min(600, bottomEdge - moveEvent.clientY))
          );
          onUpdateSettings({
            floatingHeight: nextH,
            floatingX: Math.round(startRect.left),
            floatingY: Math.round(bottomEdge - nextH),
          });
        }
      } else if (isBottom) {
        const nextHeight = Math.round(
          Math.max(160, Math.min(460, window.innerHeight - moveEvent.clientY))
        );
        onUpdateSettings({ bottomPanelHeight: nextHeight });
      } else {
        const nextWidth = Math.round(
          Math.max(280, Math.min(640, window.innerWidth - moveEvent.clientX))
        );
        onUpdateSettings({ sidebarWidth: nextWidth });
      }
    };

    const onMouseUp = () => {
      setResizing(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const floatAlpha = Math.max(0, Math.min(0.95, settings.floatingOpacity ?? 0.45));
  const hasCustomFloatPos =
    isFloating && settings.floatingX !== null && settings.floatingY !== null;

  const asideClass = isBottom
    ? 'sphinx-sidebar sphinx-sidebar--bottom'
    : isFloating
    ? `sphinx-sidebar sphinx-sidebar--floating${
        hasCustomFloatPos ? '' : ' sphinx-sidebar--floating-default-pos'
      }`
    : 'sphinx-sidebar sphinx-sidebar--right';

  const asideStyle: Record<string, string> = {
    '--sphinx-width': `${settings.sidebarWidth}px`,
    '--sphinx-height': `${settings.bottomPanelHeight}px`,
    '--sphinx-float-w': `${settings.floatingWidth ?? 640}px`,
    '--sphinx-float-h': `${settings.floatingHeight ?? 240}px`,
    '--sphinx-float-alpha': String(floatAlpha),
  };

  if (hasCustomFloatPos) {
    // Clamp using the window's ACTUAL size (CSS caps it at viewport - 24px) so it can never leave the screen
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const boxW = Math.min(settings.floatingWidth ?? 640, vw - 24);
    const boxH = Math.min(settings.floatingHeight ?? 240, vh - 24);
    const maxLeft = Math.max(8, vw - boxW - 8);
    const maxTop = Math.max(8, vh - boxH - 8);
    asideStyle.left = `${Math.max(8, Math.min(maxLeft, settings.floatingX!))}px`;
    asideStyle.top = `${Math.max(8, Math.min(maxTop, settings.floatingY!))}px`;
  }

  const activeRowBg = isFloating
    ? floatAlpha <= 0.02
      ? 'transparent'
      : hexToRgba(settings.currentBgColor, Math.min(0.88, floatAlpha * 0.78))
    : settings.currentBgColor;

  return (
    <>
      <aside
        ref={asideRef}
        className={asideClass}
        style={asideStyle}
        onMouseDown={isFloating ? handleFloatingSurfaceMouseDown : undefined}
      >
        {/* Invisible Edge Drag-to-Resize Handles */}
        {isFloating ? (
          <>
            <div
              className={`sphinx-resize-handle sphinx-resize-handle--left${
                resizing ? ' sphinx-resize-handle--active' : ''
              }`}
              onMouseDown={(e) => handleResizeStart('left', e)}
            />
            <div
              className={`sphinx-resize-handle sphinx-resize-handle--right${
                resizing ? ' sphinx-resize-handle--active' : ''
              }`}
              onMouseDown={(e) => handleResizeStart('right', e)}
            />
            <div
              className={`sphinx-resize-handle sphinx-resize-handle--top${
                resizing ? ' sphinx-resize-handle--active' : ''
              }`}
              onMouseDown={(e) => handleResizeStart('top', e)}
            />
            <div
              className={`sphinx-resize-handle sphinx-resize-handle--bottom-left${
                resizing ? ' sphinx-resize-handle--active' : ''
              }`}
              onMouseDown={(e) => handleResizeStart('bottom', e)}
            />
          </>
        ) : (
          <div
            className={`sphinx-resize-handle ${
              isBottom
                ? 'sphinx-resize-handle--top'
                : 'sphinx-resize-handle--left'
            }${resizing ? ' sphinx-resize-handle--active' : ''}`}
            onMouseDown={(e) =>
              handleResizeStart(isBottom ? 'top' : 'left', e)
            }
            title={
              isBottom ? '上下拖曳調整字幕區高度' : '左右拖曳調整側邊欄寬度'
            }
          />
        )}

        {/* Top Header ONLY rendered in Right / Bottom docked modes —
            completely omitted in Floating Mode for distraction-free viewing! */}
        {!isFloating && (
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
                onClick={() => {
                  setSettingsOpen(false);
                  onUpdateSettings({ sidebarCollapsed: true });
                }}
                title="收合字幕視窗"
              >
                {isBottom ? '收合 ⇩' : '收合 ⇥'}
              </button>
            </div>
          </header>
        )}

        {/* Missing Sub-Subtitle Warning Strip */}
        {isSubMissing && cues.length > 0 && (
          <div className="sphinx-lang-warning" role="status">
            <div className="sphinx-lang-warning-text">
              <span className="sphinx-lang-warning-dot" />
              <span>
                {isSubInTrackList
                  ? `尚未載入「${getLanguageDisplayName(resolvedSubLang)}」副字幕`
                  : `目前影片無「${getLanguageDisplayName(resolvedSubLang)}」副字幕`}
              </span>
            </div>
            <div className="sphinx-quick-pills">
              {alternativeSubLangs.slice(0, 2).map((code) => (
                <button
                  key={code}
                  type="button"
                  className="sphinx-quick-pill"
                  onClick={() => onUpdateSettings({ subLanguage: code })}
                >
                  改用 {getLanguageDisplayName(code).split(' ')[0]}
                </button>
              ))}
              <button
                type="button"
                className="sphinx-quick-pill"
                onClick={() => onUpdateSettings({ subLanguage: 'none' })}
              >
                關閉副字幕
              </button>
            </div>
          </div>
        )}

        {/* Main Subtitle Teleprompter Area */}
        <div className="sphinx-stage">
          <div className="sphinx-slots-scroll">
            <div className="sphinx-slots-inner" ref={slotsContainerRef}>
              {cues.length === 0 ? (
                isMainMissing ? (
                  <div className="sphinx-empty-state" role="alert">
                    {!isFloating && (
                      <div className="sphinx-empty-tag sphinx-empty-tag--warn">
                        <span
                          className="sphinx-badge-dot"
                          style={{ background: '#FDE047' }}
                        />
                        SUBTITLE NOT AVAILABLE
                      </div>
                    )}
                    <h2 className="sphinx-empty-title">
                      {isMainInTrackList
                        ? `尚未載入「${getLanguageDisplayName(requestedMainLang)}」主字幕`
                        : `目前影片無「${getLanguageDisplayName(requestedMainLang)}」主字幕`}
                    </h2>
                    {!isFloating && (
                      <div className="sphinx-motif">
                        <span className="sphinx-motif-bar" />
                        <span className="sphinx-motif-square" />
                      </div>
                    )}
                    <p className="sphinx-empty-desc">
                      {isMainInTrackList
                        ? '請在串流播放器的字幕選單點選一次該語言以載入，或改選以下已就緒語言：'
                        : '此影片未提供您目前設定的主字幕語言，請切換至本片支援的字幕語言：'}
                    </p>
                    <div className="sphinx-quick-pills">
                      {allKnownLangs.map((code) => (
                        <button
                          key={code}
                          type="button"
                          className="sphinx-quick-pill"
                          onClick={() =>
                            onUpdateSettings({ mainLanguage: code })
                          }
                        >
                          切換為 {getLanguageDisplayName(code)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="sphinx-empty-state">
                    {!isFloating && (
                      <div className="sphinx-empty-tag">
                        <span className="sphinx-badge-dot" />
                        WAITING FOR SUBTITLES
                      </div>
                    )}
                    <h2 className="sphinx-empty-title">等待串流字幕載入中</h2>
                    {!isFloating && (
                      <div className="sphinx-motif">
                        <span className="sphinx-motif-bar" />
                        <span className="sphinx-motif-square" />
                      </div>
                    )}
                    <p className="sphinx-empty-desc">
                      請在 Netflix 或 HBO Max
                      播放器的字幕選單開啟日文或中文字幕軌道，Sphinx
                      將自動攔截雙語時間軸並標註漢字平假名。
                    </p>
                  </div>
                )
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

                  const { cue, isCurrent, cueIndex } = slot;
                  const animClass = settings.animationEnabled
                    ? ' sphinx-slot--animated'
                    : '';

                  return (
                    <div
                      key={`cue-${cueIndex}`}
                      data-cue-index={cueIndex}
                      ref={isCurrent ? currentSlotRef : undefined}
                      className={
                        (isCurrent
                          ? 'sphinx-slot sphinx-slot--current sphinx-slot--clickable'
                          : 'sphinx-slot sphinx-slot--other sphinx-slot--clickable') +
                        animClass
                      }
                      style={
                        isCurrent
                          ? { backgroundColor: activeRowBg }
                          : undefined
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressSeekClickRef.current) return;
                        onSeek(cue.startTime);
                      }}
                      title={
                        isFloating
                          ? undefined
                          : `點擊跳轉至 ${formatTimecode(cue.startTime)}`
                      }
                    >
                      {!isFloating && (
                        <span className="sphinx-time-pill">
                          {formatTimecode(cue.startTime)} ↵
                        </span>
                      )}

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
                            isCurrent
                              ? 'sphinx-sub-line'
                              : 'sphinx-other-sub-line'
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
            </div>
          </div>

          {/* Bottom-Right Footer:
              In Floating Mode, omits progress/dictionary meta and renders ONLY the semi-transparent Settings button */}
          <div className="sphinx-footer-bar">
            {!isFloating && (
              <span className="sphinx-progress-meta">
                {cues.length > 0
                  ? `${activeIndex + 1} / ${cues.length} · 辭典 ${
                      analyzer.getDictionarySize() > 0
                        ? `${(analyzer.getDictionarySize() / 1000).toFixed(1)}K`
                        : '載入中'
                    }`
                  : isMainMissing
                  ? 'NO TRACK'
                  : 'READY'}
              </span>
            )}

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

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          availableTracks={availableTracks}
          loadedLanguages={loadedLanguages}
          onChange={onUpdateSettings}
          onReset={onResetSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </>
  );
}
