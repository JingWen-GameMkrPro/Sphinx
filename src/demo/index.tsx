import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  createBrowserGzipLoader,
  JapaneseAnalyzer,
} from '../core/japanese';
import { loadSettings, saveSettings } from '../core/storage';
import { alignDualSubtitles, findActiveCueIndex } from '../core/subtitle-aligner';
import {
  DEFAULT_SETTINGS,
  type SphinxSettings,
  type SubtitleCue,
  type SubtitleTrackMeta,
} from '../types';
import { Sidebar } from '../ui/Sidebar';
import { SIDEBAR_STYLES } from '../ui/styles';

const DEMO_TRACKS: SubtitleTrackMeta[] = [
  { id: 'ja', language: 'ja', label: '日本語 (Japanese)' },
  { id: 'zh-Hant', language: 'zh-Hant', label: '繁體中文 (Traditional Chinese)' },
  { id: 'en', language: 'en', label: 'English' },
];

const DEMO_CUES: Record<string, SubtitleCue[]> = {
  ja: [
    { id: '1', startTime: 0, endTime: 4, text: 'これは前に話した字幕です。' },
    { id: '2', startTime: 4, endTime: 8, text: '昨日の約束をまだ覚えていますか？' },
    { id: '3', startTime: 8, endTime: 13, text: 'これは今話している字幕です。漢字の上に平仮名が表示されます。' },
    { id: '4', startTime: 13, endTime: 17, text: '次は新しい世界へ一緒に行きましょう。' },
    { id: '5', startTime: 17, endTime: 21, text: '先輩、今日は本当にお疲れ様でした。' },
    { id: '6', startTime: 21, endTime: 25, text: '申し訳ありませんが、もう一度最初からお願いします。' },
    { id: '7', startTime: 25, endTime: 30, text: '大丈夫、焦らなくても時間はまだ十分ありますよ。' },
  ],
  'zh-Hant': [
    { id: 'z1', startTime: 0, endTime: 4, text: '這是之前說過的台詞。' },
    { id: 'z2', startTime: 4, endTime: 8, text: '你還記得昨天的約定嗎？' },
    { id: 'z3', startTime: 8, endTime: 13, text: '這是正在說的台詞，日文漢字上方會自動標註平假名。' },
    { id: 'z4', startTime: 13, endTime: 17, text: '接下來一起前往嶄新的世界吧。' },
    { id: 'z5', startTime: 17, endTime: 21, text: '前輩，今天真的辛苦你了。' },
    { id: 'z6', startTime: 21, endTime: 25, text: '非常抱歉，麻煩請再從最開始重來一次。' },
    { id: 'z7', startTime: 25, endTime: 30, text: '沒問題的，不用著急，時間還非常充裕喔。' },
  ],
  en: [
    { id: 'e1', startTime: 0, endTime: 4, text: 'This is a previously spoken subtitle line.' },
    { id: 'e2', startTime: 4, endTime: 8, text: 'Do you still remember yesterday’s promise?' },
    { id: 'e3', startTime: 8, endTime: 13, text: 'This is the currently active subtitle with automatic Furigana.' },
    { id: 'e4', startTime: 13, endTime: 17, text: 'Next, let us head to a brand-new world together.' },
    { id: 'e5', startTime: 17, endTime: 21, text: 'Senpai, thank you so much for your hard work today.' },
    { id: 'e6', startTime: 21, endTime: 25, text: 'I am terribly sorry, please start once more from the beginning.' },
    { id: 'e7', startTime: 25, endTime: 30, text: 'It is alright—no need to rush, we still have plenty of time.' },
  ],
};

const TOTAL_DURATION = 30;
const analyzer = new JapaneseAnalyzer();

function DemoPlayerApp() {
  const [settings, setSettings] = useState<SphinxSettings>(DEFAULT_SETTINGS);
  const [currentTime, setCurrentTime] = useState<number>(9.2);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [analyzerVersion, setAnalyzerVersion] = useState<number>(0);

  useEffect(() => {
    void loadSettings().then(setSettings);

    const dictUrl =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL('data/ja-zh-dict.json')
        : './data/ja-zh-dict.json';
    const kuromojiDir =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL('dict/')
        : './dict/';

    void analyzer.initialize({
      dictUrl,
      kuromojiLoader: createBrowserGzipLoader(kuromojiDir),
      onReady: () => setAnalyzerVersion((v) => v + 1),
    });
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentTime((t) =>
        t + 0.1 >= TOTAL_DURATION ? 0 : Number((t + 0.1).toFixed(2))
      );
    }, 100);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const effectiveMainLang = DEMO_CUES[settings.mainLanguage]
    ? settings.mainLanguage
    : 'ja';

  const alignedCues = useMemo(() => {
    const mainCues = DEMO_CUES[effectiveMainLang] || DEMO_CUES.ja;
    const subCues =
      settings.subLanguage !== 'none' &&
      settings.subLanguage !== effectiveMainLang
        ? DEMO_CUES[settings.subLanguage] || []
        : [];
    return alignDualSubtitles(mainCues, subCues);
  }, [effectiveMainLang, settings.subLanguage]);

  const { activeIndex } = findActiveCueIndex(alignedCues, currentTime);
  const activeCue = activeIndex >= 0 ? alignedCues[activeIndex] : null;

  const isDockVisible = settings.enabled && !settings.sidebarCollapsed;
  const isBottom = settings.dockPosition === 'bottom';
  const sidebarOffset = isDockVisible && !isBottom ? settings.sidebarWidth : 0;
  const bottomOffset =
    isDockVisible && isBottom ? settings.bottomPanelHeight : 0;

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', background: '#050507' }}>
      <style>{SIDEBAR_STYLES}</style>

      {/* Left/Top Pane: Dark Mode Swiss Editorial Simulated Streaming Screen */}
      <main
        style={{
          width: `calc(100vw - ${sidebarOffset}px)`,
          height: `calc(100vh - ${bottomOffset}px)`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#050507',
          color: '#FAFAFA',
          padding: '24px 40px',
          transition: 'width 0.16s ease, height 0.16s ease',
          overflow: 'hidden',
        }}
      >
        {/* Top Navigation Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #27272A',
            paddingBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                width: '24px',
                height: '24px',
                border: '1.5px solid #FAFAFA',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '12px',
              }}
            >
              S
            </span>
            <span style={{ fontWeight: 800, fontSize: '14px', letterSpacing: '0.04em' }}>
              Sphinx Stream Lab
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              gap: '20px',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: '#A1A1AA',
            }}
          >
            <span>NETFLIX READY</span>
            <span>HBO MAX READY</span>
            <span>KUROMOJI {analyzer.isTokenizerReady() ? 'ACTIVE' : 'LOADING'}</span>
          </div>
        </div>

        {/* Center Editorial Stage */}
        <div style={{ maxWidth: '620px', margin: '0 auto 0 0' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: '1px solid #3F3F46',
              background: '#121216',
              color: '#E4E4E7',
              padding: '4px 10px',
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.1em',
              marginBottom: '18px',
            }}
          >
            <span
              style={{
                width: '5px',
                height: '5px',
                background: '#FAFAFA',
                display: 'inline-block',
              }}
            />
            DARK EDITORIAL STREAMING PREVIEW
          </div>

          <h1
            style={{
              fontSize: '42px',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.03em',
              margin: '0 0 18px 0',
              color: '#FAFAFA',
            }}
          >
            串流畫面模擬器
            <br />
            深色劇院級雙語字幕與辭典
          </h1>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              marginBottom: '18px',
            }}
          >
            <span style={{ width: '56px', height: '2.5px', background: '#FAFAFA' }} />
            <span
              style={{
                width: '6px',
                height: '6px',
                border: '1.2px solid #FAFAFA',
              }}
            />
          </div>

          <p
            style={{
              fontSize: '14px',
              lineHeight: 1.7,
              color: '#A1A1AA',
              margin: '0 0 24px 0',
            }}
          >
            1. <strong style={{ color: '#FAFAFA' }}>點擊右側任一字幕</strong>：立即跳轉至該句台詞的說話時間點。<br />
            2. <strong style={{ color: '#FAFAFA' }}>游標移至日文單字</strong>：即時彈出內建 12,684 詞條繁體中文日中辭典。<br />
            3. <strong style={{ color: '#FAFAFA' }}>點擊右下角「⚙ 設定」</strong>：自訂主副字幕語言、字級、顏色、顯示句數與深色高亮背景色。
          </p>

          {activeCue && (
            <div
              style={{
                border: '1px solid #3F3F46',
                padding: '12px 16px',
                background: '#121216',
                color: '#E4E4E7',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              正在播放 ({currentTime.toFixed(1)}s)：{activeCue.mainText}
            </div>
          )}
        </div>

        {/* Bottom Video Scrubber Bar */}
        <div
          style={{
            borderTop: '1px solid #27272A',
            paddingTop: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            style={{
              height: '34px',
              padding: '0 18px',
              background: '#FAFAFA',
              color: '#0A0A0A',
              border: '1px solid #FAFAFA',
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.06em',
              cursor: 'pointer',
            }}
          >
            {isPlaying ? '暫停 PAUSE' : '播放 PLAY →'}
          </button>

          <input
            type="range"
            min={0}
            max={TOTAL_DURATION}
            step={0.1}
            value={currentTime}
            onInput={(e) =>
              setCurrentTime(Number((e.target as HTMLInputElement).value))
            }
            style={{ flex: 1, accentColor: '#FAFAFA', cursor: 'pointer' }}
          />

          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              minWidth: '92px',
              textAlign: 'right',
              color: '#E4E4E7',
            }}
          >
            {currentTime.toFixed(1)}s / {TOTAL_DURATION}.0s
          </span>
        </div>
      </main>

      {/* Right Pane: Actual Sphinx Dual-Subtitle Sidebar Component */}
      <Sidebar
        platform="demo"
        cues={alignedCues}
        effectiveMainLanguage={effectiveMainLang}
        currentTime={currentTime}
        availableTracks={DEMO_TRACKS}
        settings={settings}
        analyzer={analyzer}
        analyzerVersion={analyzerVersion}
        onSeek={(t) => setCurrentTime(t)}
        onUpdateSettings={(patch) => {
          const next = { ...settings, ...patch };
          setSettings(next);
          void saveSettings(next);
        }}
        onResetSettings={() => {
          setSettings(DEFAULT_SETTINGS);
          void saveSettings(DEFAULT_SETTINGS);
        }}
      />
    </div>
  );
}

const mount = document.getElementById('demo-root');
if (mount) {
  render(<DemoPlayerApp />, mount);
}
