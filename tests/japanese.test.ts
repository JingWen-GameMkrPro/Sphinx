import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  alignFurigana,
  buildKuromojiTokenizer,
  JapaneseAnalyzer,
  katakanaToHiragana,
} from '../src/core/japanese';
import type { DictEntry } from '../src/types';

describe('Japanese Furigana & Built-in JP-ZH Dictionary Engine', () => {
  const analyzer = new JapaneseAnalyzer();

  beforeAll(async () => {
    const dictDir = path.resolve('node_modules/kuromoji/dict');
    const tokenizer = await buildKuromojiTokenizer(async (filename) => {
      const gz = fs.readFileSync(path.join(dictDir, filename));
      const unzipped = zlib.gunzipSync(gz);
      return unzipped.buffer.slice(
        unzipped.byteOffset,
        unzipped.byteOffset + unzipped.byteLength
      );
    });

    const jpZhDict = JSON.parse(
      fs.readFileSync(path.resolve('public/data/ja-zh-dict.json'), 'utf8')
    ) as Record<string, DictEntry>;

    analyzer.setDictionary(jpZhDict);
    analyzer.setTokenizer(tokenizer);
  });

  it('converts Katakana readings to Hiragana cleanly', () => {
    expect(katakanaToHiragana('ハナシテイル')).toBe('はなしている');
    expect(katakanaToHiragana('ジマク')).toBe('じまく');
  });

  it('separates Okurigana strictly from Kanji stems', () => {
    expect(alignFurigana('新しい', 'アタラシイ')).toEqual([
      { text: '新', ruby: 'あたら' },
      { text: 'しい' },
    ]);
    expect(alignFurigana('申し訳', 'モウシワケ')).toEqual([
      { text: '申', ruby: 'もう' },
      { text: 'し' },
      { text: '訳', ruby: 'わけ' },
    ]);
    expect(alignFurigana('お願い', 'オネガイ')).toEqual([
      { text: 'お' },
      { text: '願', ruby: 'ねが' },
      { text: 'い' },
    ]);
  });

  it('annotates real Japanese subtitle lines and matches inflected words to JP-ZH dictionary', () => {
    expect(analyzer.getDictionarySize()).toBeGreaterThan(10000);

    const tokens = analyzer.analyze('これは話している字幕。');
    const hanashi = tokens.find((t) => t.surface.startsWith('話'));
    expect(hanashi).toBeDefined();
    expect(hanashi?.baseForm).toBe('話す');
    expect(hanashi?.segments[0]).toEqual({ text: '話', ruby: 'はな' });
    expect(hanashi?.dictEntry?.m).toContain('說');

    const jimaku = tokens.find((t) => t.surface === '字幕');
    expect(jimaku?.segments).toEqual([{ text: '字幕', ruby: 'じまく' }]);
    expect(jimaku?.dictEntry?.m).toContain('字幕');
  });

  it('handles contextual Jukujikun compounds like 今日 (きょう)', () => {
    const tokens = analyzer.analyze('今日は先輩と約束があります。');
    const kyou = tokens.find((t) => t.surface === '今日');
    expect(kyou?.reading).toBe('きょう');
    expect(kyou?.segments).toEqual([{ text: '今日', ruby: 'きょう' }]);

    const senpai = tokens.find((t) => t.surface === '先輩');
    expect(senpai?.dictEntry?.m).toContain('前輩');
  });
});
