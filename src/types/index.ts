export type PlatformType = 'netflix' | 'hbo' | 'demo' | 'unknown';

export interface SubtitleCue {
  id: string;
  startTime: number; // seconds
  endTime: number;   // seconds
  text: string;
}

export interface AlignedSubtitleCue {
  id: string;
  startTime: number;
  endTime: number;
  mainText: string;
  subText: string;
}

export interface SubtitleTrackMeta {
  id: string;
  language: string;       // BCP-47 e.g. 'ja', 'zh-Hant', 'zh-Hans', 'en'
  label: string;          // Human-readable label e.g. '日本語', '繁體中文'
  url?: string;
  format?: 'ttml' | 'vtt' | 'fmp4' | 'dom' | 'native';
  isForced?: boolean;
}

export interface RubySegment {
  text: string;
  ruby?: string; // Hiragana reading if text contains Kanji
}

export interface DictEntry {
  r?: string; // Reading in Hiragana
  m: string;  // Traditional Chinese meaning
}

export interface AnalyzedToken {
  surface: string;
  baseForm: string;
  reading: string; // Hiragana
  pos: string;
  segments: RubySegment[];
  dictEntry?: DictEntry;
  dictHeadword?: string;
}

export type DockPosition = 'right' | 'bottom' | 'floating';

export interface SphinxSettings {
  enabled: boolean;
  sidebarCollapsed: boolean;
  dockPosition: DockPosition;
  sidebarWidth: number;
  bottomPanelHeight: number;
  floatingOpacity: number; // 0.10 ~ 0.95 background alpha
  floatingWidth: number;
  floatingHeight: number;
  floatingX: number | null;
  floatingY: number | null;
  animationEnabled: boolean;
  furiganaEnabled: boolean;

  // Main & Sub subtitle settings (Font size & Color apply ONLY to Current Subtitle per SPEC)
  mainLanguage: string;
  mainFontSize: number;
  mainColor: string;

  subLanguage: string;
  subFontSize: number;
  subColor: string;

  // Number of visible subtitles in the sidebar
  visibleSubtitleCount: number;

  // Current active subtitle row background color
  currentBgColor: string;

  // Unified font size & color for ALL non-current (past & upcoming) subtitles
  otherFontSize: number;
  otherColor: string;
}

export const DEFAULT_SETTINGS: SphinxSettings = {
  enabled: true,
  sidebarCollapsed: false,
  dockPosition: 'right',
  sidebarWidth: 380,
  bottomPanelHeight: 260,
  floatingOpacity: 0.72,
  floatingWidth: 640,
  floatingHeight: 250,
  floatingX: null,
  floatingY: null,
  animationEnabled: true,
  furiganaEnabled: true,

  mainLanguage: 'ja',
  mainFontSize: 22,
  mainColor: '#FAFAFA',

  subLanguage: 'zh-Hant',
  subFontSize: 15,
  subColor: '#D4D4D8',

  visibleSubtitleCount: 5,
  currentBgColor: '#202028',

  otherFontSize: 15,
  otherColor: '#71717A',
};

// Cross-world messaging protocol (MAIN <-> ISOLATED)
export type BridgeToContentMessage =
  | {
      source: 'SPHINX_PAGE_BRIDGE';
      type: 'TRACKS_DISCOVERED';
      platform: PlatformType;
      tracks: SubtitleTrackMeta[];
    }
  | {
      source: 'SPHINX_PAGE_BRIDGE';
      type: 'SUBTITLE_PAYLOAD';
      platform: PlatformType;
      language: string;
      label?: string;
      url?: string;
      cues: SubtitleCue[];
    }
  | {
      source: 'SPHINX_PAGE_BRIDGE';
      type: 'SEEK_RESULT';
      timeSeconds: number;
      method: 'cadmium' | 'html5';
    }
  | {
      source: 'SPHINX_PAGE_BRIDGE';
      type: 'ROUTE_CHANGED';
      href: string;
    };

export type ContentToBridgeMessage =
  | {
      source: 'SPHINX_CONTENT';
      type: 'BRIDGE_HANDSHAKE';
    }
  | {
      source: 'SPHINX_CONTENT';
      type: 'SEEK_TO';
      timeSeconds: number;
    }
  | {
      source: 'SPHINX_CONTENT';
      type: 'REQUEST_TRACK_FETCH';
      language: string;
    };
