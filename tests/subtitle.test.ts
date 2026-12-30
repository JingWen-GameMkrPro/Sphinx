import { describe, expect, it } from 'vitest';
import {
  alignDualSubtitles,
  findActiveCueIndex,
  getVisibleCueWindow,
} from '../src/core/subtitle-aligner';
import {
  normalizeLanguageCode,
  parseFMP4Subtitles,
  parseTTML,
  parseWebVTT,
} from '../src/core/subtitle-parser';

function makeBox(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.byteLength);
  const view = new DataView(out.buffer);
  view.setUint32(0, out.byteLength);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(payload, 8);
  return out;
}

describe('Multi-Format Subtitle Parsers & Dual-Track Aligner', () => {
  it('normalizes Netflix & HBO Max BCP-47 language codes', () => {
    expect(normalizeLanguageCode('ja-JP')).toBe('ja');
    expect(normalizeLanguageCode('zh-TW')).toBe('zh-Hant');
    expect(normalizeLanguageCode('zh-Hant-HK')).toBe('zh-Hant');
    expect(normalizeLanguageCode('zh-CN')).toBe('zh-Hans');
    expect(normalizeLanguageCode('en-US')).toBe('en');
  });

  it('parses Netflix IMSC1.1 tick-based TTML and strips duplicate native ruby text', () => {
    const ttml = `<?xml version="1.0" encoding="UTF-8"?>
      <tt ttp:tickRate="10000000" xml:lang="ja">
        <head>
          <styling>
            <style xml:id="rubyText" tts:ruby="text"/>
          </styling>
        </head>
        <body>
          <div>
            <p xml:id="s1" begin="15000000t" end="42000000t">
              これは<span tts:ruby="base">東京</span><span style="rubyText">とうきょう</span>の字幕です。
            </p>
          </div>
        </body>
      </tt>`;

    const cues = parseTTML(ttml);
    expect(cues).toHaveLength(1);
    expect(cues[0].startTime).toBeCloseTo(1.5);
    expect(cues[0].endTime).toBeCloseTo(4.2);
    expect(cues[0].text).toBe('これは東京の字幕です。');
  });

  it('parses WebVTT subtitles with cue settings and tags cleanly', () => {
    const vtt = `WEBVTT

NOTE HBO Max Segment

1
00:00:05.000 --> 00:00:08.500 line:85%
<c.japanese>これは話している字幕。</c>

2
00:00:09.000 --> 00:00:12.000
これは次の字幕。`;

    const cues = parseWebVTT(vtt);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toMatchObject({
      startTime: 5,
      endTime: 8.5,
      text: 'これは話している字幕。',
    });
    expect(cues[1].text).toBe('これは次の字幕。');
  });

  it('parses HBO Max ISO BMFF fMP4 wvtt subtitle segments', () => {
    const enc = new TextEncoder();
    const payl = makeBox('payl', enc.encode('次の世界へ行こう。'));
    const vttc = makeBox('vttc', payl);
    const mdat = makeBox('mdat', vttc);

    // tfdt v0: baseMediaDecodeTime = 10000 (10.0s at 1000 timescale)
    const tfdtPayload = new Uint8Array(8);
    new DataView(tfdtPayload.buffer).setUint32(4, 10000);
    const tfdt = makeBox('tfdt', tfdtPayload);

    // tfhd with default_sample_duration = 3000 (flags 0x000008)
    const tfhdPayload = new Uint8Array(12);
    const tfhdView = new DataView(tfhdPayload.buffer);
    tfhdView.setUint32(0, 0x000008);
    tfhdView.setUint32(4, 1);
    tfhdView.setUint32(8, 3000);
    const tfhd = makeBox('tfhd', tfhdPayload);

    const trafBuf = new Uint8Array(tfhd.byteLength + tfdt.byteLength);
    trafBuf.set(tfhd, 0);
    trafBuf.set(tfdt, tfhd.byteLength);
    const moof = makeBox('moof', makeBox('traf', trafBuf));

    const segment = new Uint8Array(moof.byteLength + mdat.byteLength);
    segment.set(moof, 0);
    segment.set(mdat, moof.byteLength);

    const cues = parseFMP4Subtitles(segment.buffer, 1000);
    expect(cues).toHaveLength(1);
    expect(cues[0].startTime).toBeCloseTo(10);
    expect(cues[0].endTime).toBeCloseTo(13);
    expect(cues[0].text).toBe('次の世界へ行こう。');
  });

  it('aligns dual-language subtitles by temporal overlap even when cue counts differ', () => {
    const ja = [
      { id: 'j1', startTime: 2.0, endTime: 4.0, text: 'オープニング曲' }, // untranslated OP lyric
      { id: 'j2', startTime: 10.0, endTime: 15.0, text: '昨日の約束をまだ覚えていますか？' },
    ];
    const zh = [
      { id: 'z1', startTime: 10.1, endTime: 12.4, text: '你還記得' },
      { id: 'z2', startTime: 12.5, endTime: 14.9, text: '昨天的約定嗎？' },
    ];

    const aligned = alignDualSubtitles(ja, zh);
    expect(aligned[0].subText).toBe('');
    expect(aligned[1].subText).toBe('你還記得 昨天的約定嗎？');
  });

  it('builds a fixed centered slot window matching SPEC image.png (2 past, 1 current, 2 future)', () => {
    const cues = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
      id: `c${i}`,
      startTime: i * 4,
      endTime: i * 4 + 3.5,
      mainText: `字幕 ${i}`,
      subText: `台詞 ${i}`,
    }));

    const { activeIndex, isSpeaking } = findActiveCueIndex(cues, 9.5);
    expect(activeIndex).toBe(2);
    expect(isSpeaking).toBe(true);

    const window5 = getVisibleCueWindow(cues, activeIndex, 5);
    expect(window5).toHaveLength(5);
    expect(window5.map((s) => s.cue?.id)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4']);
    expect(window5[2].isCurrent).toBe(true);
  });
});
