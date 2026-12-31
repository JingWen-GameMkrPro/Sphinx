import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  containsJapaneseKana,
  createBrowserGzipLoader,
  JapaneseAnalyzer,
} from '../core/japanese';
import { loadSettings, saveSettings, subscribeSettings } from '../core/storage';
import {
  alignDualSubtitles,
  findActiveCueIndex,
  mergeSubtitleTimeline,
} from '../core/subtitle-aligner';
import { normalizeLanguageCode } from '../core/subtitle-parser';
import {
  DEFAULT_SETTINGS,
  type BridgeToContentMessage,
  type ContentToBridgeMessage,
  type PlatformType,
  type SphinxSettings,
  type SubtitleCue,
  type SubtitleTrackMeta,
} from '../types';
import { Sidebar } from '../ui/Sidebar';
import { SIDEBAR_STYLES } from '../ui/styles';

const HOST_STYLE_ID = 'sphinx-host-dock-style';
const SHADOW_HOST_ID = 'sphinx-shadow-host';

const HOST_DOCK_CSS = `
  html.sphinx-docked-right,
  html.sphinx-docked-right body,
  html.sphinx-docked-bottom,
  html.sphinx-docked-bottom body {
    overflow: hidden !important;
    background: #000000 !important;
  }

  /* === Right Dock Mode === */
  html.sphinx-docked-right body {
    width: calc(100vw - var(--sphinx-dock-width, 380px)) !important;
    max-width: calc(100vw - var(--sphinx-dock-width, 380px)) !important;
  }

  html.sphinx-docked-right .watch-video,
  html.sphinx-docked-right .NFPlayer,
  html.sphinx-docked-right .watch-video--player-view,
  html.sphinx-docked-right [data-testid="player-ux-root"],
  html.sphinx-docked-right [data-testid="video-player-fullscreen-root"],
  html.sphinx-docked-right #player-container {
    width: calc(100vw - var(--sphinx-dock-width, 380px)) !important;
    max-width: calc(100vw - var(--sphinx-dock-width, 380px)) !important;
    right: var(--sphinx-dock-width, 380px) !important;
  }

  html.sphinx-docked-right :fullscreen video,
  html.sphinx-docked-right :-webkit-full-screen video {
    width: calc(100vw - var(--sphinx-dock-width, 380px)) !important;
    max-width: calc(100vw - var(--sphinx-dock-width, 380px)) !important;
    margin-right: var(--sphinx-dock-width, 380px) !important;
  }

  /* === Bottom Dock Mode === */
  html.sphinx-docked-bottom body {
    height: calc(100vh - var(--sphinx-dock-height, 260px)) !important;
    max-height: calc(100vh - var(--sphinx-dock-height, 260px)) !important;
  }

  html.sphinx-docked-bottom .watch-video,
  html.sphinx-docked-bottom .NFPlayer,
  html.sphinx-docked-bottom .watch-video--player-view,
  html.sphinx-docked-bottom [data-testid="player-ux-root"],
  html.sphinx-docked-bottom [data-testid="video-player-fullscreen-root"],
  html.sphinx-docked-bottom #player-container {
    height: calc(100vh - var(--sphinx-dock-height, 260px)) !important;
    max-height: calc(100vh - var(--sphinx-dock-height, 260px)) !important;
    bottom: var(--sphinx-dock-height, 260px) !important;
  }

  html.sphinx-docked-bottom :fullscreen video,
  html.sphinx-docked-bottom :-webkit-full-screen video {
    height: calc(100vh - var(--sphinx-dock-height, 260px)) !important;
    max-height: calc(100vh - var(--sphinx-dock-height, 260px)) !important;
    margin-bottom: var(--sphinx-dock-height, 260px) !important;
  }
`;

function detectPlatform(): PlatformType {
  const host = location.hostname.toLowerCase();
  if (host.includes('netflix.com')) return 'netflix';
  if (
    host.includes('max.com') ||
    host.includes('hbomax.com') ||
    host.includes('hbogoasia.com')
  ) {
    return 'hbo';
  }
  return 'unknown';
}

function checkIsWatchPage(platform: PlatformType): boolean {
  const path = location.pathname.toLowerCase();
  if (platform === 'netflix') {
    return path.startsWith('/watch');
  }
  if (platform === 'hbo') {
    if (
      path.includes('/watch') ||
      path.includes('/video/') ||
      path.includes('/play')
    ) {
      return true;
    }
    const video = document.querySelector('video');
    if (video && video.getBoundingClientRect().width >= 480) {
      return true;
    }
    return false;
  }
  return Boolean(document.querySelector('video'));
}

function postToBridge(msg: ContentToBridgeMessage): void {
  window.postMessage(msg, '*');
}

function ensureHostDockStyles(): void {
  if (document.getElementById(HOST_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HOST_STYLE_ID;
  style.textContent = HOST_DOCK_CSS;
  (document.head || document.documentElement).appendChild(style);
}

function updateHostDockClass(
  active: boolean,
  settings: SphinxSettings
): void {
  ensureHostDockStyles();
  const root = document.documentElement;
  const isCollapsed =
    settings.sidebarCollapsed && settings.dockPosition === 'right';
  const shouldDock = active && settings.enabled && !isCollapsed;

  root.classList.remove('sphinx-docked-right', 'sphinx-docked-bottom');

  // Floating overlay sits directly above the streaming video without shrinking the host player
  if (shouldDock && settings.dockPosition !== 'floating') {
    if (settings.dockPosition === 'bottom') {
      root.style.setProperty(
        '--sphinx-dock-height',
        `${settings.bottomPanelHeight}px`
      );
      root.style.removeProperty('--sphinx-dock-width');
      root.classList.add('sphinx-docked-bottom');
    } else {
      root.style.setProperty('--sphinx-dock-width', `${settings.sidebarWidth}px`);
      root.style.removeProperty('--sphinx-dock-height');
      root.classList.add('sphinx-docked-right');
    }
  } else {
    root.style.removeProperty('--sphinx-dock-width');
    root.style.removeProperty('--sphinx-dock-height');
  }
}

const sharedAnalyzer = new JapaneseAnalyzer();

function ContentApp() {
  const platform = useMemo(() => detectPlatform(), []);
  const [isWatchActive, setIsWatchActive] = useState<boolean>(() =>
    checkIsWatchPage(platform)
  );
  const [settings, setSettings] = useState<SphinxSettings>(DEFAULT_SETTINGS);
  const [tracks, setTracks] = useState<SubtitleTrackMeta[]>([]);
  const [cuesByLang, setCuesByLang] = useState<Record<string, SubtitleCue[]>>(
    {}
  );
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [analyzerVersion, setAnalyzerVersion] = useState<number>(0);

  // Initialize settings & Japanese Analyzer (Kuromoji + 12,684-entry JP-ZH Dictionary)
  useEffect(() => {
    void loadSettings().then((loaded) => setSettings(loaded));
    const unsub = subscribeSettings((updated) => setSettings(updated));

    const dictUrl =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL('data/ja-zh-dict.json')
        : '/data/ja-zh-dict.json';
    const kuromojiDirUrl =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL('dict/')
        : '/dict/';

    void sharedAnalyzer.initialize({
      dictUrl,
      kuromojiLoader: createBrowserGzipLoader(kuromojiDirUrl),
      onReady: () => setAnalyzerVersion((v) => v + 1),
    });

    return unsub;
  }, []);

  // Bridge communication (MAIN <-> ISOLATED)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.source !== window ||
        !event.data ||
        typeof event.data !== 'object'
      ) {
        return;
      }
      const msg = event.data as BridgeToContentMessage;
      if (msg.source !== 'SPHINX_PAGE_BRIDGE') return;

      if (msg.type === 'TRACKS_DISCOVERED') {
        setTracks(msg.tracks);
      } else if (msg.type === 'SUBTITLE_PAYLOAD') {
        const lang = normalizeLanguageCode(msg.language);
        if (!lang || lang === 'unknown') return;
        setCuesByLang((prev) => {
          const existing = prev[lang] || [];
          // Replace cleanly if a full-episode payload (>=80 cues) arrives
          const updated =
            msg.cues.length >= 80
              ? msg.cues
              : mergeSubtitleTimeline(existing, msg.cues);
          return {
            ...prev,
            [lang]: updated,
          };
        });
      } else if (msg.type === 'ROUTE_CHANGED') {
        const activeNow = checkIsWatchPage(platform);
        setIsWatchActive(activeNow);
        if (!activeNow) {
          setTracks([]);
          setCuesByLang({});
        }
      }
    };

    window.addEventListener('message', onMessage);
    postToBridge({ source: 'SPHINX_CONTENT', type: 'BRIDGE_HANDSHAKE' });

    const routePoll = window.setInterval(() => {
      setIsWatchActive(checkIsWatchPage(platform));
    }, 1200);

    return () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(routePoll);
    };
  }, [platform]);

  // Automatically request main & sub subtitle tracks whenever tracks or language settings change
  useEffect(() => {
    if (!isWatchActive || !settings.enabled) return;
    if (settings.mainLanguage && settings.mainLanguage !== 'none') {
      postToBridge({
        source: 'SPHINX_CONTENT',
        type: 'REQUEST_TRACK_FETCH',
        language: settings.mainLanguage,
      });
    }
    if (settings.subLanguage && settings.subLanguage !== 'none') {
      postToBridge({
        source: 'SPHINX_CONTENT',
        type: 'REQUEST_TRACK_FETCH',
        language: settings.subLanguage,
      });
    }
  }, [
    isWatchActive,
    settings.enabled,
    settings.mainLanguage,
    settings.subLanguage,
    tracks.length,
  ]);

  // Sync host page split-screen CSS docking
  useEffect(() => {
    updateHostDockClass(isWatchActive, settings);
    return () => {
      document.documentElement.classList.remove(
        'sphinx-docked-right',
        'sphinx-docked-bottom'
      );
    };
  }, [isWatchActive, settings]);

  // Compute aligned dual subtitles & track loaded languages (no silent fallback when selected main language is missing!)
  const { effectiveMainLang, loadedLanguages, alignedCues } = useMemo(() => {
    const requestedMain = normalizeLanguageCode(settings.mainLanguage);
    const requestedSub = normalizeLanguageCode(settings.subLanguage);

    const loaded = Object.keys(cuesByLang).filter(
      (k) => (cuesByLang[k]?.length ?? 0) > 0
    );

    const mainList = cuesByLang[requestedMain] || [];
    const subList =
      requestedSub !== 'none' && requestedSub !== requestedMain
        ? cuesByLang[requestedSub] || []
        : [];

    return {
      effectiveMainLang: requestedMain,
      loadedLanguages: loaded,
      alignedCues: alignDualSubtitles(mainList, subList),
    };
  }, [cuesByLang, settings.mainLanguage, settings.subLanguage]);

  // Zero-waste active cue synchronization: only trigger Preact state updates when active cue index changes!
  const lastActiveIdxRef = useRef<number>(-2);
  useEffect(() => {
    if (!isWatchActive) return;

    const syncVideoTime = (forceUpdate = false) => {
      const video = document.querySelector('video');
      if (!video) return;
      const t = video.currentTime;
      const { activeIndex } = findActiveCueIndex(alignedCues, t);
      if (forceUpdate || activeIndex !== lastActiveIdxRef.current) {
        lastActiveIdxRef.current = activeIndex;
        setCurrentTime(t);
      }
    };

    syncVideoTime(true);

    const interval = window.setInterval(() => syncVideoTime(false), 120);
    const onSeeked = () => syncVideoTime(true);
    document.addEventListener('seeked', onSeeked, true);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('seeked', onSeeked, true);
    };
  }, [isWatchActive, alignedCues]);

  // Live DOM caption observer fallback (only activates if network interception has not received full tracks)
  useEffect(() => {
    if (!isWatchActive) return;
    let lastDomText = '';

    const observer = new MutationObserver(() => {
      if (Object.values(cuesByLang).some((arr) => arr.length > 5)) return;

      const captionContainer =
        document.querySelector('.player-timedtext') ||
        document.querySelector('[data-testid="player-ux-subtitles"]');
      if (!captionContainer) return;

      const rawText = (captionContainer.textContent || '').trim();
      if (!rawText || rawText === lastDomText) return;
      lastDomText = rawText;

      const video = document.querySelector('video');
      const now = video ? video.currentTime : 0;
      const guessedLang = containsJapaneseKana(rawText) ? 'ja' : 'zh-Hant';

      setCuesByLang((prev) => ({
        ...prev,
        [guessedLang]: mergeSubtitleTimeline(prev[guessedLang] || [], [
          {
            id: `dom-${now.toFixed(2)}`,
            startTime: now,
            endTime: now + 3.5,
            text: rawText,
          },
        ]),
      }));
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, [isWatchActive, cuesByLang]);

  if (!isWatchActive) {
    return null;
  }

  const handleUpdateSettings = (patch: Partial<SphinxSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  };

  const handleResetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    void saveSettings(DEFAULT_SETTINGS);
  };

  const handleSeek = (timeSeconds: number) => {
    setCurrentTime(timeSeconds);
    postToBridge({
      source: 'SPHINX_CONTENT',
      type: 'SEEK_TO',
      timeSeconds,
    });
  };

  return (
    <Sidebar
      platform={platform}
      cues={alignedCues}
      effectiveMainLanguage={effectiveMainLang}
      loadedLanguages={loadedLanguages}
      currentTime={currentTime}
      availableTracks={tracks}
      settings={settings}
      analyzer={sharedAnalyzer}
      analyzerVersion={analyzerVersion}
      onSeek={handleSeek}
      onUpdateSettings={handleUpdateSettings}
      onResetSettings={handleResetSettings}
    />
  );
}

function mountSphinxExtension(): void {
  if (document.getElementById(SHADOW_HOST_ID)) return;

  const host = document.createElement('div');
  host.id = SHADOW_HOST_ID;
  (
    document.fullscreenElement ||
    document.body ||
    document.documentElement
  ).appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const styleEl = document.createElement('style');
  styleEl.textContent = SIDEBAR_STYLES;
  shadow.appendChild(styleEl);

  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  document.addEventListener('fullscreenchange', () => {
    const targetParent = document.fullscreenElement || document.body;
    if (targetParent && host.parentElement !== targetParent) {
      targetParent.appendChild(host);
    }
  });

  render(<ContentApp />, mountPoint);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountSphinxExtension);
} else {
  mountSphinxExtension();
}
