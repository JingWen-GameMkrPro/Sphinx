import { describe, expect, it } from 'vitest';
import { loadSettings } from '../src/core/storage';
import {
  detectLanguageFromCues,
  TrackLanguageRegistry,
} from '../src/core/track-resolver';
import { DEFAULT_SETTINGS } from '../src/types';

describe('Netflix Dual-Track Language Resolution & Storage Migration Regressions', () => {
  it('never collides Netflix CDN root-path "/" URLs across zh-Hant and ja tracks', () => {
    const registry = new TrackLanguageRegistry();

    const zhUrl =
      'https://ipv4-c001-tpe001-ix.1.oca.nflxvideo.net/?o=1&v=3&e=1735500000&t=ZH_HANT_TOKEN_ABCDEF123456';
    const jaUrl =
      'https://ipv4-c001-tpe001-ix.1.oca.nflxvideo.net/?o=1&v=3&e=1735500000&t=JA_MAIN_TOKEN_9876543210ZYX';
    const jaForcedUrl =
      'https://ipv4-c001-tpe001-ix.1.oca.nflxvideo.net/?o=1&v=3&e=1735500000&t=JA_FORCED_TOKEN_111122223333';

    registry.registerTracks([
      {
        id: 'zh-1',
        language: 'zh-Hant',
        label: '繁體中文',
        url: zhUrl,
        allUrls: [zhUrl],
        isForced: false,
      },
      {
        id: 'ja-1',
        language: 'ja',
        label: '日文 [CC]',
        url: jaUrl,
        allUrls: [jaUrl],
        isForced: false,
      },
      {
        id: 'ja-forced',
        language: 'ja',
        label: '日文（強制敘事）',
        url: jaForcedUrl,
        allUrls: [jaForcedUrl],
        isForced: true,
      },
    ]);

    // Reproduce exact lines from image-2.png (including '・' U+30FB middle dot in foreign name)
    const zhCues = [
      { id: '1', startTime: 10, endTime: 13, text: '我的名字叫做田中亞希子' },
      {
        id: '2',
        startTime: 13,
        endTime: 17,
        text: '在家事幫手服務公司思・雷・納\n擔任清潔業務員',
      },
    ];

    const jaCues = [
      {
        id: '1',
        startTime: 10,
        endTime: 13,
        text: 'ふだんは家事代行サービス会社\n“スレーヌ”で',
      },
      { id: '2', startTime: 13, endTime: 17, text: '清掃業務を担当している' },
    ];

    expect(detectLanguageFromCues(zhCues)).toBe('zh-Hant');
    expect(detectLanguageFromCues(jaCues)).toBe('ja');

    const resolvedZh = registry.resolvePayloadLanguage(zhUrl, '<tt>', zhCues);
    expect(resolvedZh.skipForced).toBe(false);
    expect(resolvedZh.language).toBe('zh-Hant');

    const resolvedJa = registry.resolvePayloadLanguage(
      jaUrl,
      '<tt xml:lang="ja">',
      jaCues
    );
    expect(resolvedJa.skipForced).toBe(false);
    expect(resolvedJa.language).toBe('ja');

    // Forced narrative track should be skipped when full track is registered
    const resolvedForced = registry.resolvePayloadLanguage(
      jaForcedUrl,
      '<tt xml:lang="ja">',
      [{ id: 'f1', startTime: 50, endTime: 52, text: '東京駅' }]
    );
    expect(resolvedForced.skipForced).toBe(true);
  });

  it('migrates legacy v0.1.0 light-mode colors to Dark Mode defaults while preserving user counts', async () => {
    localStorage.clear();
    localStorage.setItem(
      'sphinx_settings_v1',
      JSON.stringify({
        mainColor: '#0A0A0A',
        subColor: '#262626',
        otherColor: '#404040',
        currentBgColor: '#FFE4F2',
        visibleSubtitleCount: 7,
      })
    );

    const migrated = await loadSettings();
    expect(migrated.visibleSubtitleCount).toBe(7);
    expect(migrated.mainColor).toBe(DEFAULT_SETTINGS.mainColor);
    expect(migrated.currentBgColor).toBe(DEFAULT_SETTINGS.currentBgColor);
    localStorage.clear();
  });
});
