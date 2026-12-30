import { getLanguageDisplayName, normalizeLanguageCode } from './subtitle-parser';
import type { SubtitleCue, SubtitleTrackMeta } from '../types';

// True Japanese Hiragana & Katakana letters (explicitly EXCLUDES '・' U+30FB and 'ー' U+30FC,
// because '・' is routinely used in Traditional Chinese subtitles for foreign names like "約翰・史密斯")
const TRUE_KANA_RE = /[\u3041-\u3096\u30A1-\u30FA]/g;
const CJK_HAN_RE = /[\u4E00-\u9FFF]/g;
const HANGUL_RE = /[\uAC00-\uD7AF]/g;
const LATIN_RE = /[A-Za-z]/g;

const TRADITIONAL_ONLY_MARKERS = /[們這說對會時裡後還發開關聽見體國學點實種現樣經題動務業]/g;
const SIMPLIFIED_ONLY_MARKERS = /[们这说对会时里后还发开关听见体国学点实种现样经题动务业]/g;

/**
 * Extracts collision-safe lookup keys for a subtitle URL.
 *
 * CRITICAL FIX for Netflix CDN (`https://...oca.nflxvideo.net/?o=...`):
 * All Netflix subtitle tracks on the same CDN node share `pathname === "/"` (or `"/range/..."`)
 * and sometimes small integer `o=1`. Indexing bare `pathname` caused every language track to
 * overwrite `"/"` and misclassify Chinese TTML files as Japanese!
 */
export function extractSafeUrlKeys(rawUrl: string, baseHref = 'https://www.netflix.com'): string[] {
  if (!rawUrl) return [];
  const keys = new Set<string>([rawUrl]);

  try {
    const u = new URL(rawUrl, baseHref);
    // Strip ephemeral byte-range path suffix on Netflix `/range/123-456?...` while keeping full query
    const cleanPath = u.pathname.replace(/\/range\/\d+-\d+\/?$/, '/');
    keys.add(`${u.origin}${cleanPath}${u.search}`);

    // Long opaque asset tokens in query parameters
    const oParam = u.searchParams.get('o');
    if (oParam && oParam.length >= 16) {
      keys.add(`token_o:${oParam}`);
    }
    const tParam = u.searchParams.get('t');
    if (tParam && tParam.length >= 16) {
      keys.add(`token_t:${tParam}`);
    }

    // Only index pathname alone when it ends with an explicit subtitle file extension
    if (
      u.pathname.length > 1 &&
      /\.(vtt|ttml|dfxp|xml)$/i.test(u.pathname)
    ) {
      keys.add(`path:${u.origin}${u.pathname}`);
    }
  } catch {
    // ignore malformed URLs
  }

  return Array.from(keys);
}

/**
 * Detects language directly from parsed subtitle cues using character script ratios.
 * Distinguishes Japanese (contains >=8% true Hiragana/Katakana letters) from
 * Traditional / Simplified Chinese (~0% Kana, high CJK Han ratio).
 */
export function detectLanguageFromCues(cues: SubtitleCue[]): string {
  if (!cues || cues.length === 0) return 'unknown';

  const sampleText = cues
    .slice(0, 80)
    .map((c) => c.text)
    .join(' ');

  const kanaCount = (sampleText.match(TRUE_KANA_RE) || []).length;
  const cjkCount = (sampleText.match(CJK_HAN_RE) || []).length;
  const hangulCount = (sampleText.match(HANGUL_RE) || []).length;
  const latinCount = (sampleText.match(LATIN_RE) || []).length;

  const eastAsianTotal = kanaCount + cjkCount;

  // True Japanese dialogue always contains Hiragana particles/inflections (~35%-70% Kana)
  if (
    (kanaCount >= 6 && eastAsianTotal > 0 && kanaCount / eastAsianTotal >= 0.08) ||
    (kanaCount >= 3 && cjkCount === 0)
  ) {
    return 'ja';
  }

  if (hangulCount >= 6 && hangulCount > cjkCount) {
    return 'ko';
  }

  // Pure CJK without Kana is Chinese (never Japanese)
  if (cjkCount >= 4 && (eastAsianTotal === 0 || kanaCount / eastAsianTotal < 0.04)) {
    const tradHits = (sampleText.match(TRADITIONAL_ONLY_MARKERS) || []).length;
    const simpHits = (sampleText.match(SIMPLIFIED_ONLY_MARKERS) || []).length;
    if (simpHits > tradHits * 1.5 && simpHits >= 2) {
      return 'zh-Hans';
    }
    return 'zh-Hant';
  }

  if (latinCount >= 10 && latinCount > eastAsianTotal * 2) {
    return 'en';
  }

  return 'unknown';
}

export interface RegisteredTrackInfo extends SubtitleTrackMeta {
  allUrls?: string[];
  isAudioDescription?: boolean;
}

export class TrackLanguageRegistry {
  private tracksByLang = new Map<string, RegisteredTrackInfo>();
  private urlToLang = new Map<string, { language: string; label: string }>();
  private forcedUrlKeys = new Set<string>();

  public clear(): void {
    this.tracksByLang.clear();
    this.urlToLang.clear();
    this.forcedUrlKeys.clear();
  }

  public getTracks(): SubtitleTrackMeta[] {
    return Array.from(this.tracksByLang.values()).map(
      ({ allUrls: _a, isAudioDescription: _d, ...meta }) => meta
    );
  }

  public getTrack(language: string): RegisteredTrackInfo | undefined {
    return this.tracksByLang.get(normalizeLanguageCode(language));
  }

  public hasKnownUrl(url: string, baseHref?: string): boolean {
    const keys = extractSafeUrlKeys(url, baseHref);
    return keys.some((k) => this.urlToLang.has(k) || this.forcedUrlKeys.has(k));
  }

  public isForcedNarrativeUrl(url: string, baseHref?: string): boolean {
    const keys = extractSafeUrlKeys(url, baseHref);
    return keys.some((k) => this.forcedUrlKeys.has(k));
  }

  private scoreTrack(t: RegisteredTrackInfo): number {
    let score = 100;
    if (t.isForced) score -= 80;
    if (t.isAudioDescription) score -= 45;
    if (t.url) score += 10;
    return score;
  }

  public registerTracks(tracks: RegisteredTrackInfo[], baseHref?: string): boolean {
    let changed = false;

    for (const raw of tracks) {
      const lang = normalizeLanguageCode(raw.language);
      if (!lang || lang === 'unknown') continue;

      const candidate: RegisteredTrackInfo = {
        ...raw,
        language: lang,
        label: getLanguageDisplayName(lang, raw.label),
      };

      const urls = new Set<string>();
      if (candidate.url) urls.add(candidate.url);
      if (candidate.allUrls) {
        for (const u of candidate.allUrls) {
          if (u) urls.add(u);
        }
      }

      if (candidate.isForced) {
        for (const u of urls) {
          for (const key of extractSafeUrlKeys(u, baseHref)) {
            this.forcedUrlKeys.add(key);
          }
        }
      } else {
        for (const u of urls) {
          for (const key of extractSafeUrlKeys(u, baseHref)) {
            this.urlToLang.set(key, { language: lang, label: candidate.label });
          }
        }
      }

      const existing = this.tracksByLang.get(lang);
      if (!existing || this.scoreTrack(candidate) > this.scoreTrack(existing)) {
        this.tracksByLang.set(lang, candidate);
        changed = true;
      } else if (!existing.url && candidate.url && !candidate.isForced) {
        this.tracksByLang.set(lang, { ...existing, url: candidate.url });
        changed = true;
      }
    }

    return changed;
  }

  /**
   * Resolves the authoritative language of an intercepted subtitle payload.
   * Cross-verifies URL registry, TTML `xml:lang`, and actual cue character script ratios
   * so Chinese and Japanese tracks can NEVER be misclassified or merged together.
   */
  public resolvePayloadLanguage(
    url: string,
    headerTextSample: string,
    cues: SubtitleCue[],
    baseHref?: string
  ): { language: string; skipForced: boolean } {
    // 1. Skip forced-narrative sign-only tracks when we have or expect full tracks
    if (this.isForcedNarrativeUrl(url, baseHref)) {
      const existing = Array.from(this.tracksByLang.values()).some(
        (t) => !t.isForced
      );
      if (existing || cues.length < 40) {
        return { language: 'unknown', skipForced: true };
      }
    }

    // Check TTML forced metadata marker inside XML header if present
    if (
      /\bforcedNarrative\s*=\s*["']true["']/i.test(headerTextSample) &&
      cues.length < 60
    ) {
      return { language: 'unknown', skipForced: true };
    }

    const scriptLang = detectLanguageFromCues(cues);

    // 2. Check TTML root `xml:lang="..."` attribute (authoritative inside XML document)
    let xmlLang = 'unknown';
    const xmlLangMatch = headerTextSample.match(/\bxml:lang\s*=\s*["']([^"']+)["']/i);
    if (xmlLangMatch && xmlLangMatch[1]) {
      xmlLang = normalizeLanguageCode(xmlLangMatch[1]);
    }

    // 3. Check collision-safe URL registry
    let urlLang = 'unknown';
    for (const key of extractSafeUrlKeys(url, baseHref)) {
      const hit = this.urlToLang.get(key);
      if (hit) {
        urlLang = hit.language;
        break;
      }
    }

    // 4. Check explicit URL query/path language patterns (HBO Max / DASH / HLS)
    if (urlLang === 'unknown' && url) {
      try {
        const parsed = new URL(url, baseHref || 'https://www.netflix.com');
        const langParam =
          parsed.searchParams.get('lang') ||
          parsed.searchParams.get('language') ||
          parsed.searchParams.get('locale');
        if (langParam) {
          urlLang = normalizeLanguageCode(langParam);
        } else {
          const pathMatch = parsed.pathname.match(
            /(?:\/|_|-)(ja(?:-jp)?|jpn|zh-(?:hant|hans|tw|hk|cn)|en(?:-us|-gb)?|ko(?:-kr)?)(?:\/|_|-|\.)/i
          );
          if (pathMatch) {
            urlLang = normalizeLanguageCode(pathMatch[1]);
          }
        }
      } catch {
        // ignore
      }
    }

    let candidate = xmlLang !== 'unknown' ? xmlLang : urlLang;

    // 5. Script-ratio safety guard: prevent ANY mismatch between Japanese and Chinese!
    if (scriptLang === 'ja' && candidate !== 'ja') {
      candidate = 'ja';
    } else if (
      (scriptLang === 'zh-Hant' || scriptLang === 'zh-Hans') &&
      (candidate === 'ja' || candidate === 'unknown')
    ) {
      // Preserve specific zh-Hant / zh-Hans if xmlLang/urlLang specified one; otherwise use scriptLang
      candidate =
        xmlLang === 'zh-Hant' || xmlLang === 'zh-Hans'
          ? xmlLang
          : urlLang === 'zh-Hant' || urlLang === 'zh-Hans'
          ? urlLang
          : scriptLang;
    } else if (candidate === 'unknown') {
      candidate = scriptLang;
    }

    return { language: candidate, skipForced: false };
  }
}
