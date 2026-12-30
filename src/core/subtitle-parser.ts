import type { SubtitleCue } from '../types';

const LANGUAGE_LABELS: Record<string, string> = {
  ja: '日本語 (Japanese)',
  'zh-Hant': '繁體中文 (Traditional Chinese)',
  'zh-Hans': '簡體中文 (Simplified Chinese)',
  en: 'English',
  ko: '한국어 (Korean)',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  none: '關閉副字幕 (None)',
};

/**
 * Normalizes platform-specific BCP-47 tags (Netflix / HBO Max / Shaka / HLS)
 * into consistent canonical language codes.
 */
export function normalizeLanguageCode(rawCode?: string | null): string {
  if (!rawCode) return 'unknown';
  const code = rawCode.trim().toLowerCase().replace(/_/g, '-');
  if (code === 'none' || code === 'off') return 'none';

  if (code === 'ja' || code.startsWith('ja-') || code === 'jpn') {
    return 'ja';
  }
  if (
    code === 'zh-hant' ||
    code.startsWith('zh-hant-') ||
    code === 'zh-tw' ||
    code === 'zh-hk' ||
    code === 'zh-mo' ||
    code.includes('hant')
  ) {
    return 'zh-Hant';
  }
  if (
    code === 'zh-hans' ||
    code.startsWith('zh-hans-') ||
    code === 'zh-cn' ||
    code === 'zh-sg' ||
    code.includes('hans') ||
    code === 'zh' ||
    code === 'chi' ||
    code === 'zho'
  ) {
    return 'zh-Hans';
  }
  if (code === 'en' || code.startsWith('en-') || code === 'eng') {
    return 'en';
  }
  if (code === 'ko' || code.startsWith('ko-') || code === 'kor') {
    return 'ko';
  }

  return rawCode.trim();
}

export function getLanguageDisplayName(code: string, rawLabel?: string): string {
  const norm = normalizeLanguageCode(code);
  if (rawLabel && rawLabel.trim() && !LANGUAGE_LABELS[norm]) {
    return rawLabel.trim();
  }
  return LANGUAGE_LABELS[norm] || rawLabel || code;
}

/**
 * Parses TTML / DFXP / WebVTT timestamp expressions into seconds:
 *  - "124500000t" (with tickRate, default 10,000,000 on Netflix)
 *  - "00:01:23.450" or "01:23.450" or "00:01:23,450"
 *  - "00:01:23:12" (SMPTE frames, default 24fps)
 *  - "12.5s" / "12500ms"
 */
export function parseTimestampToSeconds(
  expr: string,
  tickRate = 10_000_000,
  frameRate = 24
): number {
  const raw = expr.trim();
  if (!raw) return NaN;

  // Netflix tick format: e.g. "124500000t"
  if (raw.endsWith('t')) {
    const ticks = Number(raw.slice(0, -1));
    return Number.isFinite(ticks) ? ticks / tickRate : NaN;
  }

  if (raw.endsWith('ms')) {
    const ms = Number(raw.slice(0, -2));
    return Number.isFinite(ms) ? ms / 1000 : NaN;
  }

  if (raw.endsWith('s')) {
    const sec = Number(raw.slice(0, -1));
    return Number.isFinite(sec) ? sec : NaN;
  }

  // HH:MM:SS.mmm, MM:SS.mmm, or HH:MM:SS:FF
  const normalized = raw.replace(',', '.');
  const parts = normalized.split(':');

  if (parts.length === 4) {
    // SMPTE HH:MM:SS:FF
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    const f = Number(parts[3]);
    return h * 3600 + m * 60 + s + f / frameRate;
  }

  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    return h * 3600 + m * 60 + s;
  }

  if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    return m * 60 + s;
  }

  const direct = Number(normalized);
  return Number.isFinite(direct) ? direct : NaN;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function cleanCueText(rawHtml: string): string {
  // Remove embedded TTML/HTML ruby reading spans (<rt>, <rp>, or Netflix tts:ruby="text")
  // so native furigana does not duplicate into "東京とうきょう" before Kuromoji annotates it.
  const withoutRubyReading = rawHtml
    .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, '')
    .replace(/<rp\b[^>]*>[\s\S]*?<\/rp>/gi, '')
    .replace(
      /<span\b[^>]*\btts:ruby\s*=\s*["'](?:text|delimiter)["'][^>]*>[\s\S]*?<\/span>/gi,
      ''
    );

  const withLineBreaks = withoutRubyReading.replace(/<br\s*\/?>/gi, '\n');
  const strippedTags = withLineBreaks.replace(/<[^>]+>/g, '');
  const decoded = decodeHtmlEntities(strippedTags);

  return decoded
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200F\uFEFF]/g, '') // zero-width / directional marks
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Parses TTML / DFXP / IMSC1.1 XML subtitle documents (Netflix & HBO Max).
 * Works in both Browser (DOMParser) and Node/Vitest without external XML deps.
 */
export function parseTTML(xmlText: string, baseOffsetSec = 0): SubtitleCue[] {
  if (!xmlText || !xmlText.includes('<')) return [];

  const tickRateMatch = xmlText.match(/\b(?:ttp:)?tickRate\s*=\s*["'](\d+)["']/i);
  const tickRate = tickRateMatch ? Number(tickRateMatch[1]) : 10_000_000;

  const frameRateMatch = xmlText.match(/\b(?:ttp:)?frameRate\s*=\s*["'](\d+(?:\.\d+)?)["']/i);
  const frameRate = frameRateMatch ? Number(frameRateMatch[1]) : 24;

  // Map style IDs that represent ruby text in Netflix IMSC1.1 (e.g. style="s2" where s2 has tts:ruby="text")
  const rubyTextStyleIds = new Set<string>();
  const styleTagRe = /<style\b([^>]*)\/?>/gi;
  let styleMatch: RegExpExecArray | null;
  while ((styleMatch = styleTagRe.exec(xmlText)) !== null) {
    const attrs = styleMatch[1];
    if (/\btts:ruby\s*=\s*["'](?:text|delimiter)["']/i.test(attrs)) {
      const idMatch = attrs.match(/\b(?:xml:)?id\s*=\s*["']([^"']+)["']/i);
      if (idMatch) rubyTextStyleIds.add(idMatch[1]);
    }
  }

  const cues: SubtitleCue[] = [];
  const pTagRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let pMatch: RegExpExecArray | null;
  let idx = 0;

  while ((pMatch = pTagRe.exec(xmlText)) !== null) {
    const attrs = pMatch[1];
    let inner = pMatch[2];

    const beginMatch = attrs.match(/\bbegin\s*=\s*["']([^"']+)["']/i);
    if (!beginMatch) continue;

    const endMatch = attrs.match(/\bend\s*=\s*["']([^"']+)["']/i);
    const durMatch = attrs.match(/\bdur\s*=\s*["']([^"']+)["']/i);

    const start = parseTimestampToSeconds(beginMatch[1], tickRate, frameRate) + baseOffsetSec;
    let end = NaN;
    if (endMatch) {
      end = parseTimestampToSeconds(endMatch[1], tickRate, frameRate) + baseOffsetSec;
    } else if (durMatch) {
      end = start + parseTimestampToSeconds(durMatch[1], tickRate, frameRate);
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;

    // Strip Netflix indirect style-referenced ruby reading spans
    if (rubyTextStyleIds.size > 0) {
      inner = inner.replace(
        /<span\b([^>]*)>[\s\S]*?<\/span>/gi,
        (fullSpan, spanAttrs: string) => {
          const stMatch = spanAttrs.match(/\bstyle\s*=\s*["']([^"']+)["']/i);
          if (stMatch && rubyTextStyleIds.has(stMatch[1])) {
            return '';
          }
          return fullSpan;
        }
      );
    }

    const text = cleanCueText(inner);
    if (!text) continue;

    const idMatch = attrs.match(/\b(?:xml:)?id\s*=\s*["']([^"']+)["']/i);
    cues.push({
      id: idMatch ? idMatch[1] : `ttml-${idx}`,
      startTime: start,
      endTime: end,
      text,
    });
    idx++;
  }

  return mergeAdjacentIdenticalCues(cues);
}

/**
 * Parses WebVTT (.vtt) subtitle payloads (Netflix WebVTT & HBO Max HLS/DASH segments).
 */
export function parseWebVTT(vttText: string, baseOffsetSec = 0): SubtitleCue[] {
  if (!vttText) return [];
  const normalized = vttText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  let idx = 0;

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length === 0) continue;

    const first = lines[0].trim();
    if (
      first.startsWith('WEBVTT') ||
      first.startsWith('NOTE') ||
      first.startsWith('STYLE') ||
      first.startsWith('REGION')
    ) {
      continue;
    }

    let timingLineIdx = -1;
    for (let i = 0; i < Math.min(3, lines.length); i++) {
      if (lines[i].includes('-->')) {
        timingLineIdx = i;
        break;
      }
    }
    if (timingLineIdx === -1) continue;

    const timingLine = lines[timingLineIdx];
    const arrowParts = timingLine.split('-->');
    if (arrowParts.length < 2) continue;

    const startRaw = arrowParts[0].trim().split(/\s+/)[0];
    const endRaw = arrowParts[1].trim().split(/\s+/)[0];

    const start = parseTimestampToSeconds(startRaw) + baseOffsetSec;
    const end = parseTimestampToSeconds(endRaw) + baseOffsetSec;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;

    const payloadHtml = lines.slice(timingLineIdx + 1).join('\n');
    const text = cleanCueText(payloadHtml);
    if (!text) continue;

    const cueId = timingLineIdx > 0 ? lines[0].trim() : `vtt-${idx}`;
    cues.push({
      id: cueId || `vtt-${idx}`,
      startTime: start,
      endTime: end,
      text,
    });
    idx++;
  }

  return mergeAdjacentIdenticalCues(cues);
}

/**
 * Extracts TTML (stpp) or WebVTT (wvtt) cues from ISO BMFF Fragmented MP4 (.m4s / .mp4)
 * subtitle segments commonly used by HBO Max DASH streams.
 */
export function parseFMP4Subtitles(
  buffer: ArrayBuffer,
  timescaleFallback = 1000
): SubtitleCue[] {
  if (!buffer || buffer.byteLength < 16) return [];
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8');

  let baseDecodeTime = 0;
  const sampleDurations: number[] = [];
  const sampleSizes: number[] = [];
  let defaultSampleDuration = 0;
  let defaultSampleSize = 0;
  let mdatOffset = -1;
  let mdatLength = 0;

  function readBoxType(offset: number): string {
    return String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
  }

  function walkBoxes(start: number, end: number): void {
    let pos = start;
    while (pos + 8 <= end) {
      let size = view.getUint32(pos);
      const type = readBoxType(pos + 4);
      let headerSize = 8;
      if (size === 1) {
        if (pos + 16 > end) break;
        const hi = view.getUint32(pos + 8);
        const lo = view.getUint32(pos + 12);
        size = hi * 4294967296 + lo;
        headerSize = 16;
      } else if (size === 0) {
        size = end - pos;
      }
      if (size < headerSize || pos + size > end) break;

      const contentStart = pos + headerSize;
      const boxEnd = pos + size;

      if (type === 'moof' || type === 'traf') {
        walkBoxes(contentStart, boxEnd);
      } else if (type === 'tfhd' && contentStart + 8 <= boxEnd) {
        const flags = view.getUint32(contentStart) & 0x00ffffff;
        let p = contentStart + 8; // version+flags (4) + track_ID (4)
        if (flags & 0x000001) p += 8; // base_data_offset
        if (flags & 0x000002) p += 4; // sample_description_index
        if (flags & 0x000008 && p + 4 <= boxEnd) {
          defaultSampleDuration = view.getUint32(p);
          p += 4;
        }
        if (flags & 0x000010 && p + 4 <= boxEnd) {
          defaultSampleSize = view.getUint32(p);
        }
      } else if (type === 'tfdt' && contentStart + 8 <= boxEnd) {
        const version = bytes[contentStart];
        if (version === 1 && contentStart + 12 <= boxEnd) {
          const hi = view.getUint32(contentStart + 4);
          const lo = view.getUint32(contentStart + 8);
          baseDecodeTime = hi * 4294967296 + lo;
        } else {
          baseDecodeTime = view.getUint32(contentStart + 4);
        }
      } else if (type === 'trun' && contentStart + 8 <= boxEnd) {
        const flags = view.getUint32(contentStart) & 0x00ffffff;
        const sampleCount = view.getUint32(contentStart + 4);
        let p = contentStart + 8;
        if (flags & 0x000001) p += 4; // data_offset
        if (flags & 0x000004) p += 4; // first_sample_flags
        for (let i = 0; i < sampleCount && p <= boxEnd; i++) {
          let dur = defaultSampleDuration;
          let sz = defaultSampleSize;
          if (flags & 0x000100 && p + 4 <= boxEnd) {
            dur = view.getUint32(p);
            p += 4;
          }
          if (flags & 0x000200 && p + 4 <= boxEnd) {
            sz = view.getUint32(p);
            p += 4;
          }
          if (flags & 0x000400) p += 4;
          if (flags & 0x000800) p += 4;
          sampleDurations.push(dur);
          sampleSizes.push(sz);
        }
      } else if (type === 'mdat') {
        mdatOffset = contentStart;
        mdatLength = boxEnd - contentStart;
      }

      pos = boxEnd;
    }
  }

  walkBoxes(0, buffer.byteLength);
  if (mdatOffset < 0 || mdatLength <= 0) return [];

  const mdatBytes = bytes.subarray(mdatOffset, mdatOffset + mdatLength);
  const mdatText = decoder.decode(mdatBytes);

  // Case 1: stpp (TTML XML inside mdat)
  if (mdatText.includes('<tt') || mdatText.includes('<?xml')) {
    const xmlStart = mdatText.indexOf('<');
    return parseTTML(mdatText.slice(xmlStart));
  }

  // Case 2: wvtt (vttc WebVTT cue boxes inside mdat)
  const cues: SubtitleCue[] = [];
  let cursor = mdatOffset;
  const mdatEnd = mdatOffset + mdatLength;
  let currentDecodeTime = baseDecodeTime;
  let sampleIdx = 0;

  while (cursor + 8 <= mdatEnd) {
    const candidateSize = sampleSizes[sampleIdx] || defaultSampleSize;
    const sampleSize =
      candidateSize && cursor + candidateSize <= mdatEnd
        ? candidateSize
        : mdatEnd - cursor;
    const sampleDur =
      sampleDurations[sampleIdx] || defaultSampleDuration || timescaleFallback * 2;
    const sampleEnd = cursor + sampleSize;

    let subPos = cursor;
    while (subPos + 8 <= sampleEnd) {
      const boxSize = view.getUint32(subPos);
      const boxType = readBoxType(subPos + 4);
      if (boxSize < 8 || subPos + boxSize > sampleEnd) break;

      if (boxType === 'vttc') {
        let inner = subPos + 8;
        const vttcEnd = subPos + boxSize;
        let payload = '';
        while (inner + 8 <= vttcEnd) {
          const innerSize = view.getUint32(inner);
          const innerType = readBoxType(inner + 4);
          if (innerSize < 8 || inner + innerSize > vttcEnd) break;
          if (innerType === 'payl') {
            payload = decoder.decode(bytes.subarray(inner + 8, inner + innerSize));
          }
          inner += innerSize;
        }
        const cleaned = cleanCueText(payload);
        if (cleaned) {
          const startSec = currentDecodeTime / timescaleFallback;
          const endSec = (currentDecodeTime + sampleDur) / timescaleFallback;
          cues.push({
            id: `wvtt-${cues.length}`,
            startTime: startSec,
            endTime: Math.max(startSec + 0.5, endSec),
            text: cleaned,
          });
        }
      }
      subPos += boxSize;
    }

    currentDecodeTime += sampleDur;
    cursor = sampleEnd;
    sampleIdx++;
  }

  return mergeAdjacentIdenticalCues(cues);
}

/**
 * Auto-detects and parses TTML, WebVTT, or ISO BMFF fMP4 subtitle payloads.
 */
export function parseSubtitlePayload(
  payload: string | ArrayBuffer
): SubtitleCue[] {
  if (payload instanceof ArrayBuffer) {
    // First check if the ArrayBuffer is actually plain text UTF-8 XML or WebVTT
    const head = new TextDecoder('utf-8').decode(
      new Uint8Array(payload, 0, Math.min(256, payload.byteLength))
    );
    const trimmedHead = head.replace(/^\uFEFF/, '').trimStart();
    if (trimmedHead.startsWith('WEBVTT')) {
      return parseWebVTT(new TextDecoder('utf-8').decode(payload));
    }
    if (trimmedHead.startsWith('<?xml') || trimmedHead.startsWith('<tt')) {
      return parseTTML(new TextDecoder('utf-8').decode(payload));
    }
    return parseFMP4Subtitles(payload);
  }

  const trimmed = payload.replace(/^\uFEFF/, '').trimStart();
  if (trimmed.startsWith('WEBVTT')) {
    return parseWebVTT(payload);
  }
  if (trimmed.startsWith('<?xml') || trimmed.startsWith('<tt') || trimmed.includes('<p ')) {
    return parseTTML(payload);
  }
  return [];
}

/**
 * Merges consecutive split fragments that have identical text and touch/overlap in time
 * (common in TTML region animations & segmented DASH VTT chunks).
 */
export function mergeAdjacentIdenticalCues(cues: SubtitleCue[]): SubtitleCue[] {
  if (cues.length <= 1) return cues;
  const sorted = [...cues].sort((a, b) => a.startTime - b.startTime || a.endTime - b.endTime);
  const merged: SubtitleCue[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (prev.text === curr.text && curr.startTime <= prev.endTime + 0.08) {
      prev.endTime = Math.max(prev.endTime, curr.endTime);
    } else if (
      Math.abs(prev.startTime - curr.startTime) < 0.05 &&
      Math.abs(prev.endTime - curr.endTime) < 0.05 &&
      !prev.text.includes(curr.text)
    ) {
      // Simultaneous top/bottom speaker lines at exact same timestamp
      prev.text = `${prev.text}\n${curr.text}`;
    } else {
      merged.push({ ...curr });
    }
  }

  return merged;
}
