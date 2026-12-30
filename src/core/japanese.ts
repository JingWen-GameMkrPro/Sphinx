// @ts-expect-error Kuromoji internal CommonJS module without sub-path types
import Tokenizer from 'kuromoji/src/Tokenizer.js';
// @ts-expect-error Kuromoji internal CommonJS module without sub-path types
import DynamicDictionaries from 'kuromoji/src/dict/DynamicDictionaries.js';
import type { IpadicFeatures, Tokenizer as KuromojiTokenizer } from 'kuromoji';
import type { AnalyzedToken, DictEntry, RubySegment } from '../types';

const KANJI_CHAR_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF々〆ヶヵ]/;
const KANJI_BLOCK_RE = /([\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF々〆ヶヵ]+)/g;

export function containsKanji(text: string): boolean {
  return KANJI_CHAR_RE.test(text);
}

/**
 * Checks whether text contains true Japanese Hiragana or Katakana letters
 * (excluding '・' U+30FB middle dot used in Chinese foreign name translations).
 */
export function containsJapaneseKana(text: string): boolean {
  return /[\u3041-\u3096\u30A1-\u30FA]/.test(text);
}

export function isJapaneseText(text: string): boolean {
  return /[\u3041-\u3096\u30A1-\u30FA\u4E00-\u9FFF]/.test(text);
}

export function katakanaToHiragana(input: string): string {
  return input
    .replace(/ヴ/g, 'ゔ')
    .replace(/[\u30A1-\u30F6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60)
    );
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Aligns Kanji and Okurigana (送り仮名分離) so furigana <rt> sits strictly
 * above the Kanji stems rather than stretching across trailing/leading kana.
 *
 * Examples:
 *  - alignFurigana("新しい", "あたらしい") -> [{ text: "新", ruby: "あたら" }, { text: "しい" }]
 *  - alignFurigana("申し訳", "もうしわけ") -> [{ text: "申", ruby: "もう" }, { text: "し" }, { text: "訳", ruby: "わけ" }]
 *  - alignFurigana("お願い", "おねがい")   -> [{ text: "お" }, { text: "願", ruby: "ねが" }, { text: "い" }]
 */
export function alignFurigana(surface: string, rawReading: string): RubySegment[] {
  if (!surface) return [];
  const reading = katakanaToHiragana(rawReading || '');
  if (!reading || !containsKanji(surface)) {
    return [{ text: surface }];
  }

  const normalizedSurface = katakanaToHiragana(surface);
  if (normalizedSurface === reading) {
    return [{ text: surface }];
  }

  // Split surface into alternating non-kanji and kanji parts
  const parts: Array<{ text: string; isKanji: boolean }> = [];
  let lastIndex = 0;
  KANJI_BLOCK_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = KANJI_BLOCK_RE.exec(surface)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: surface.slice(lastIndex, match.index), isKanji: false });
    }
    parts.push({ text: match[0], isKanji: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < surface.length) {
    parts.push({ text: surface.slice(lastIndex), isKanji: false });
  }

  if (parts.length === 1 && parts[0].isKanji) {
    return [{ text: surface, ruby: reading }];
  }

  // Build regex pattern using normalized Hiragana anchors for non-Kanji segments
  let pattern = '^';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.isKanji) {
      // Last kanji block can be greedy, earlier blocks non-greedy
      const isLastKanji = !parts.slice(i + 1).some((p) => p.isKanji);
      pattern += isLastKanji ? '(.+)' : '(.+?)';
    } else {
      pattern += escapeRegExp(katakanaToHiragana(part.text));
    }
  }
  pattern += '$';

  const regex = new RegExp(pattern);
  const aligned = regex.exec(reading);
  if (!aligned) {
    // Fallback for irregular/jukujikun compounds: annotate entire surface
    return [{ text: surface, ruby: reading }];
  }

  const result: RubySegment[] = [];
  let groupIdx = 1;
  for (const part of parts) {
    if (part.isKanji) {
      result.push({ text: part.text, ruby: aligned[groupIdx++] });
    } else {
      result.push({ text: part.text });
    }
  }
  return result;
}

const POS_LABELS: Record<string, string> = {
  名詞: '名詞',
  動詞: '動詞',
  形容詞: '形容詞',
  副詞: '副詞',
  連体詞: '連體詞',
  接続詞: '接續詞',
  感動詞: '感嘆詞',
  助詞: '助詞',
  助動詞: '助動詞',
  接頭詞: '接頭詞',
  記号: '符號',
};

export type BinaryDictFileLoader = (filename: string) => Promise<ArrayBuffer>;

/**
 * Default browser loader using fetch + native DecompressionStream('gzip').
 * Avoids Kuromoji's legacy XHR + path.join bug that breaks chrome-extension:// URLs.
 */
export function createBrowserGzipLoader(baseDirUrl: string): BinaryDictFileLoader {
  const normalizedBase = baseDirUrl.endsWith('/') ? baseDirUrl : `${baseDirUrl}/`;
  return async (filename: string): Promise<ArrayBuffer> => {
    const res = await fetch(`${normalizedBase}${filename}`);
    if (!res.ok) {
      throw new Error(`Failed to fetch ${filename}: HTTP ${res.status}`);
    }
    if (!res.body || typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream("gzip") is required to load dictionary');
    }
    const decompressedStream = res.body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(decompressedStream).arrayBuffer();
  };
}

export async function buildKuromojiTokenizer(
  loadFile: BinaryDictFileLoader
): Promise<KuromojiTokenizer<IpadicFeatures>> {
  const dic = new DynamicDictionaries();

  const [
    baseBuf,
    checkBuf,
    tidBuf,
    tidPosBuf,
    tidMapBuf,
    ccBuf,
    unkBuf,
    unkPosBuf,
    unkMapBuf,
    unkCharBuf,
    unkCompatBuf,
    unkInvokeBuf,
  ] = await Promise.all([
    loadFile('base.dat.gz'),
    loadFile('check.dat.gz'),
    loadFile('tid.dat.gz'),
    loadFile('tid_pos.dat.gz'),
    loadFile('tid_map.dat.gz'),
    loadFile('cc.dat.gz'),
    loadFile('unk.dat.gz'),
    loadFile('unk_pos.dat.gz'),
    loadFile('unk_map.dat.gz'),
    loadFile('unk_char.dat.gz'),
    loadFile('unk_compat.dat.gz'),
    loadFile('unk_invoke.dat.gz'),
  ]);

  dic.loadTrie(new Int32Array(baseBuf), new Int32Array(checkBuf));
  dic.loadTokenInfoDictionaries(
    new Uint8Array(tidBuf),
    new Uint8Array(tidPosBuf),
    new Uint8Array(tidMapBuf)
  );
  dic.loadConnectionCosts(new Int16Array(ccBuf));
  dic.loadUnknownDictionaries(
    new Uint8Array(unkBuf),
    new Uint8Array(unkPosBuf),
    new Uint8Array(unkMapBuf),
    new Uint8Array(unkCharBuf),
    new Uint32Array(unkCompatBuf),
    new Uint8Array(unkInvokeBuf)
  );

  return new Tokenizer(dic) as KuromojiTokenizer<IpadicFeatures>;
}

/**
 * Core Japanese Language Analyzer combining:
 * 1. Kuromoji IPADIC morphological tokenization & context-aware furigana
 * 2. Bundled 12,600+ entry JP-ZH Traditional Chinese Dictionary
 * 3. Instant dictionary longest-match fallback before Kuromoji finishes loading
 * 4. Bounded LRU cache so active video playback never re-tokenizes the same cue
 */
export class JapaneseAnalyzer {
  private tokenizer: KuromojiTokenizer<IpadicFeatures> | null = null;
  private dict: Record<string, DictEntry> = {};
  private cache = new Map<string, AnalyzedToken[]>();
  private readonly maxCacheEntries = 600;
  private initPromise: Promise<void> | null = null;

  public isTokenizerReady(): boolean {
    return this.tokenizer !== null;
  }

  public getDictionarySize(): number {
    return Object.keys(this.dict).length;
  }

  public setDictionary(dict: Record<string, DictEntry>): void {
    this.dict = dict;
    this.cache.clear();
  }

  public setTokenizer(tokenizer: KuromojiTokenizer<IpadicFeatures>): void {
    this.tokenizer = tokenizer;
    this.cache.clear();
  }

  public async initialize(options: {
    dictUrl?: string;
    kuromojiLoader?: BinaryDictFileLoader;
    onReady?: () => void;
  }): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const tasks: Promise<void>[] = [];

      if (options.dictUrl && Object.keys(this.dict).length === 0) {
        tasks.push(
          fetch(options.dictUrl)
            .then((r) => (r.ok ? r.json() : {}))
            .then((json: Record<string, DictEntry>) => {
              this.dict = json;
              this.cache.clear();
              options.onReady?.();
            })
            .catch((err) => {
              console.warn('[Sphinx] Failed to load JP-ZH dictionary:', err);
            })
        );
      }

      if (options.kuromojiLoader && !this.tokenizer) {
        tasks.push(
          buildKuromojiTokenizer(options.kuromojiLoader)
            .then((tok) => {
              this.tokenizer = tok;
              this.cache.clear();
              options.onReady?.();
            })
            .catch((err) => {
              console.warn('[Sphinx] Failed to load Kuromoji tokenizer:', err);
            })
        );
      }

      await Promise.all(tasks);
    })();

    return this.initPromise;
  }

  public lookupDictionary(
    surface: string,
    baseForm?: string,
    readingHiragana?: string
  ): { entry: DictEntry; headword: string } | undefined {
    if (this.dict[surface]) {
      return { entry: this.dict[surface], headword: surface };
    }
    if (baseForm && baseForm !== '*' && this.dict[baseForm]) {
      return { entry: this.dict[baseForm], headword: baseForm };
    }
    if (readingHiragana && this.dict[readingHiragana]) {
      return { entry: this.dict[readingHiragana], headword: readingHiragana };
    }
    return undefined;
  }

  public analyze(text: string): AnalyzedToken[] {
    if (!text) return [];

    const cacheKey = `${this.tokenizer ? 'K' : 'F'}:${text}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const tokens = this.tokenizer
      ? this.analyzeWithKuromoji(text, this.tokenizer)
      : this.analyzeWithDictionaryFallback(text);

    if (this.cache.size >= this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) this.cache.delete(oldestKey);
    }
    this.cache.set(cacheKey, tokens);
    return tokens;
  }

  private analyzeWithKuromoji(
    text: string,
    tokenizer: KuromojiTokenizer<IpadicFeatures>
  ): AnalyzedToken[] {
    const rawTokens = tokenizer.tokenize(text);
    const results: AnalyzedToken[] = [];

    for (const tok of rawTokens) {
      const surface = tok.surface_form;
      const baseForm =
        tok.basic_form && tok.basic_form !== '*' ? tok.basic_form : surface;
      const hit = this.lookupDictionary(
        surface,
        baseForm,
        tok.reading ? katakanaToHiragana(tok.reading) : undefined
      );

      // Prefer Kuromoji contextual reading; fall back to JP-ZH dictionary reading for unknown words
      let reading = tok.reading ? katakanaToHiragana(tok.reading) : '';
      if (!reading && hit?.entry.r && surface === hit.headword) {
        reading = hit.entry.r;
      }

      const segments =
        containsKanji(surface) && reading
          ? alignFurigana(surface, reading)
          : [{ text: surface }];

      results.push({
        surface,
        baseForm,
        reading,
        pos: POS_LABELS[tok.pos] || tok.pos || '',
        segments,
        dictEntry: hit?.entry,
        dictHeadword: hit?.headword,
      });
    }

    return results;
  }

  /**
   * Greedy longest-prefix dictionary tokenizer used during the ~300ms window
   * before Kuromoji finishes loading or in minimal environments.
   */
  private analyzeWithDictionaryFallback(text: string): AnalyzedToken[] {
    const results: AnalyzedToken[] = [];
    const maxLen = 10;
    let i = 0;

    while (i < text.length) {
      let matched = false;
      const limit = Math.min(maxLen, text.length - i);
      for (let len = limit; len >= 1; len--) {
        const candidate = text.slice(i, i + len);
        const entry = this.dict[candidate];
        if (entry && (len > 1 || containsKanji(candidate))) {
          const reading = entry.r || '';
          results.push({
            surface: candidate,
            baseForm: candidate,
            reading,
            pos: '',
            segments:
              containsKanji(candidate) && reading
                ? alignFurigana(candidate, reading)
                : [{ text: candidate }],
            dictEntry: entry,
            dictHeadword: candidate,
          });
          i += len;
          matched = true;
          break;
        }
      }
      if (!matched) {
        const ch = text[i];
        results.push({
          surface: ch,
          baseForm: ch,
          reading: '',
          pos: '',
          segments: [{ text: ch }],
        });
        i += 1;
      }
    }

    return results;
  }
}
