import {
  getLanguageDisplayName,
  normalizeLanguageCode,
  parseSubtitlePayload,
} from '../core/subtitle-parser';
import type {
  BridgeToContentMessage,
  ContentToBridgeMessage,
  PlatformType,
  SubtitleCue,
  SubtitleTrackMeta,
} from '../types';

/**
 * Runs in world: "MAIN" at document_start on Netflix & HBO Max.
 *
 * Responsibilities:
 * 1. Intercept Netflix player metadata (`timedtexttracks`) and subtitle payloads (TTML / WebVTT / fMP4).
 * 2. Harvest HTML5 `<video>.textTracks` cues on HBO Max / Shaka / HLS players by setting
 *    selected tracks to `mode = "hidden"` (loads cues without drawing duplicate native captions).
 * 3. Execute crash-safe seeking: uses Netflix Cadmium internal player API (`player.seek(ms)`)
 *    on Netflix to avoid DRM M7375 errors, and HTML5 `video.currentTime` on HBO Max.
 * 4. Buffer early events captured at `document_start` and replay them on handshake from
 *    the `ISOLATED` content script (`document_idle`).
 */
(function initSphinxPageBridge() {
  if ((window as unknown as Record<string, boolean>).__SPHINX_BRIDGE_INSTALLED__) {
    return;
  }
  (window as unknown as Record<string, boolean>).__SPHINX_BRIDGE_INSTALLED__ = true;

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

  const platform = detectPlatform();
  const discoveredTracks = new Map<string, SubtitleTrackMeta>();
  const capturedPayloads = new Map<string, { language: string; label?: string; cues: SubtitleCue[] }>();
  const urlToTrackLanguage = new Map<string, { language: string; label: string }>();
  const fetchedInternalUrls = new Set<string>();

  function emitToContent(msg: BridgeToContentMessage): void {
    window.postMessage(msg, '*');
  }

  function registerTracks(tracks: SubtitleTrackMeta[]): void {
    let changed = false;
    for (const t of tracks) {
      const lang = normalizeLanguageCode(t.language);
      if (!lang || lang === 'unknown') continue;
      const existing = discoveredTracks.get(lang);
      // Prefer full dialogue track over forced narrative track
      if (!existing || (existing.isForced && !t.isForced) || (!existing.url && t.url)) {
        discoveredTracks.set(lang, { ...t, language: lang });
        changed = true;
      }
      if (t.url) {
        urlToTrackLanguage.set(t.url, { language: lang, label: t.label });
        // Also index pathname without query parameters for CDN token variations
        try {
          const u = new URL(t.url, location.href);
          urlToTrackLanguage.set(u.pathname, { language: lang, label: t.label });
        } catch {
          // ignore malformed URL
        }
      }
    }
    if (changed) {
      emitToContent({
        source: 'SPHINX_PAGE_BRIDGE',
        type: 'TRACKS_DISCOVERED',
        platform,
        tracks: Array.from(discoveredTracks.values()),
      });
    }
  }

  function recordCues(language: string, cues: SubtitleCue[], label?: string, url?: string): void {
    if (!cues || cues.length === 0) return;
    const normLang = normalizeLanguageCode(language);
    const existing = capturedPayloads.get(normLang);
    const mergedCues = existing ? [...existing.cues, ...cues] : cues;
    capturedPayloads.set(normLang, {
      language: normLang,
      label,
      cues: mergedCues.slice(-5000),
    });

    if (!discoveredTracks.has(normLang)) {
      registerTracks([
        {
          id: `net-${normLang}`,
          language: normLang,
          label: getLanguageDisplayName(normLang, label),
          url,
        },
      ]);
    }

    emitToContent({
      source: 'SPHINX_PAGE_BRIDGE',
      type: 'SUBTITLE_PAYLOAD',
      platform,
      language: normLang,
      label,
      url,
      cues,
    });
  }

  function inferLanguageFromUrlOrContent(url: string, textSample?: string): string {
    if (urlToTrackLanguage.has(url)) {
      return urlToTrackLanguage.get(url)!.language;
    }
    try {
      const parsed = new URL(url, location.href);
      if (urlToTrackLanguage.has(parsed.pathname)) {
        return urlToTrackLanguage.get(parsed.pathname)!.language;
      }
      const langParam =
        parsed.searchParams.get('lang') ||
        parsed.searchParams.get('language') ||
        parsed.searchParams.get('locale');
      if (langParam) return normalizeLanguageCode(langParam);

      // Common HBO Max / DASH path patterns like .../sub/ja-JP/... or ..._zh-Hant.vtt
      const pathMatch = parsed.pathname.match(
        /(?:\/|_|-)(ja(?:-jp)?|jpn|zh-(?:hant|hans|tw|hk|cn)|en(?:-us|-gb)?|ko(?:-kr)?)(?:\/|_|-|\.)/i
      );
      if (pathMatch) return normalizeLanguageCode(pathMatch[1]);
    } catch {
      // ignore
    }

    // Check XML xml:lang="ja" attribute inside TTML header
    if (textSample) {
      const xmlLangMatch = textSample.match(/\bxml:lang\s*=\s*["']([^"']+)["']/i);
      if (xmlLangMatch && xmlLangMatch[1]) {
        return normalizeLanguageCode(xmlLangMatch[1]);
      }
      // Heuristic fallback based on character script distribution
      if (/[\u3040-\u309F\u30A0-\u30FF]/.test(textSample)) {
        return 'ja';
      }
      if (/[\u4E00-\u9FFF]/.test(textSample)) {
        return 'zh-Hant';
      }
    }

    return 'unknown';
  }

  /**
   * Inspects parsed JSON objects for Netflix `timedtexttracks` manifest arrays.
   */
  function inspectJsonForNetflixTracks(data: unknown, depth = 0): void {
    if (!data || typeof data !== 'object' || depth > 5) return;

    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.timedtexttracks)) {
      const extracted: SubtitleTrackMeta[] = [];
      for (const rawTrack of obj.timedtexttracks) {
        if (!rawTrack || typeof rawTrack !== 'object') continue;
        const tr = rawTrack as Record<string, unknown>;
        if (tr.isNoneTrack) continue;

        const bcp47 = typeof tr.language === 'string' ? tr.language : '';
        if (!bcp47) continue;

        const desc =
          typeof tr.languageDescription === 'string'
            ? tr.languageDescription
            : getLanguageDisplayName(bcp47);
        const isForced = Boolean(tr.isForcedNarrative);

        // Find downloadable URL from ttDownloadables (prefer imsc1.1 -> dfxp -> webvtt)
        let bestUrl: string | undefined;
        let bestFormat: SubtitleTrackMeta['format'] = 'ttml';
        const dl = tr.ttDownloadables as Record<string, unknown> | undefined;
        if (dl && typeof dl === 'object') {
          const preferredProfiles = [
            'imsc1.1',
            'dfxp-ls-sdh',
            'simplesdh',
            'nflx-cmisc',
            'webvtt-lssdh-ios8',
          ];
          const keys = [
            ...preferredProfiles.filter((k) => k in dl),
            ...Object.keys(dl).filter((k) => !preferredProfiles.includes(k)),
          ];

          for (const profile of keys) {
            const entry = dl[profile] as Record<string, unknown> | undefined;
            if (!entry || typeof entry !== 'object') continue;

            // Netflix uses either `urls: [{ url: "..." }]` or `downloadUrls: { id: "url" }`
            if (Array.isArray(entry.urls) && entry.urls.length > 0) {
              const u = (entry.urls[0] as Record<string, unknown>)?.url;
              if (typeof u === 'string') {
                bestUrl = u;
                bestFormat = profile.includes('webvtt') ? 'vtt' : 'ttml';
                break;
              }
            }
            if (entry.downloadUrls && typeof entry.downloadUrls === 'object') {
              const vals = Object.values(entry.downloadUrls as Record<string, unknown>);
              const firstUrl = vals.find((v) => typeof v === 'string') as string | undefined;
              if (firstUrl) {
                bestUrl = firstUrl;
                bestFormat = profile.includes('webvtt') ? 'vtt' : 'ttml';
                break;
              }
            }
          }
        }

        extracted.push({
          id: String(tr.new_track_id || `${bcp47}-${isForced ? 'forced' : 'main'}`),
          language: normalizeLanguageCode(bcp47),
          label: desc,
          url: bestUrl,
          format: bestFormat,
          isForced,
        });
      }

      if (extracted.length > 0) {
        registerTracks(extracted);
      }
      return;
    }

    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (val && typeof val === 'object') {
        if (Array.isArray(val)) {
          for (let i = 0; i < Math.min(val.length, 6); i++) {
            inspectJsonForNetflixTracks(val[i], depth + 1);
          }
        } else {
          inspectJsonForNetflixTracks(val, depth + 1);
        }
      }
    }
  }

  function looksLikeSubtitleUrl(url: string, contentType?: string | null): boolean {
    const lowerUrl = url.toLowerCase();
    const lowerCt = (contentType || '').toLowerCase();

    if (
      lowerUrl.includes('.vtt') ||
      lowerUrl.includes('.ttml') ||
      lowerUrl.includes('.dfxp') ||
      lowerUrl.includes('nflxvideo.net/?o=') ||
      lowerUrl.includes('/timedtext') ||
      lowerUrl.includes('/subtitles') ||
      lowerUrl.includes('/captions') ||
      urlToTrackLanguage.has(url)
    ) {
      return true;
    }

    if (
      lowerCt.includes('text/vtt') ||
      lowerCt.includes('ttml+xml') ||
      lowerCt.includes('application/xml') ||
      lowerCt.includes('text/xml')
    ) {
      return true;
    }

    // HBO Max fMP4 subtitle segments often include text/stpp/wvtt representations in URL path
    if (
      (lowerUrl.includes('.m4s') || lowerUrl.includes('.mp4')) &&
      (lowerUrl.includes('text') ||
        lowerUrl.includes('sub') ||
        lowerUrl.includes('stpp') ||
        lowerUrl.includes('wvtt'))
    ) {
      return true;
    }

    return false;
  }

  async function processInterceptedPayload(
    url: string,
    payload: string | ArrayBuffer
  ): Promise<void> {
    try {
      const cues = parseSubtitlePayload(payload);
      if (cues.length === 0) return;

      const textSample =
        typeof payload === 'string'
          ? payload.slice(0, 1200)
          : new TextDecoder('utf-8').decode(
              new Uint8Array(payload, 0, Math.min(1200, payload.byteLength))
            );
      const lang = inferLanguageFromUrlOrContent(url, textSample);
      const finalLang =
        lang !== 'unknown'
          ? lang
          : /[\u3040-\u309F\u30A0-\u30FF]/.test(cues.slice(0, 10).map((c) => c.text).join(''))
          ? 'ja'
          : 'zh-Hant';

      const trackMeta = discoveredTracks.get(finalLang);
      recordCues(finalLang, cues, trackMeta?.label, url);
    } catch {
      // Never throw into host page
    }
  }

  // 1. Hook JSON.parse to catch encrypted/MSE manifest parsing on Netflix
  const origJsonParse = JSON.parse;
  JSON.parse = function (
    text: string,
    reviver?: (this: unknown, key: string, value: unknown) => unknown
  ): unknown {
    const parsed = origJsonParse.call(this, text, reviver);
    try {
      if (typeof text === 'string' && text.includes('timedtexttracks')) {
        inspectJsonForNetflixTracks(parsed);
      }
    } catch {
      // ignore
    }
    return parsed;
  };

  // 2. Hook window.fetch
  const origFetch = window.fetch;
  window.fetch = async function (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
        ? input.href
        : input.url;

    const response = await origFetch.call(this, input, init);

    try {
      if (!fetchedInternalUrls.has(url)) {
        const ct = response.headers.get('content-type');
        if (looksLikeSubtitleUrl(url, ct)) {
          const clone = response.clone();
          clone
            .arrayBuffer()
            .then((buf) => processInterceptedPayload(url, buf))
            .catch(() => {});
        }
      }
    } catch {
      // ignore
    }

    return response;
  };

  // 3. Hook XMLHttpRequest
  const origXhrOpen = XMLHttpRequest.prototype.open;
  const origXhrSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    async: boolean = true,
    username?: string | null,
    password?: string | null
  ): void {
    (this as XMLHttpRequest & { __sphinxUrl?: string }).__sphinxUrl = String(url);
    return origXhrOpen.call(this, method, url, async, username, password);
  };

  XMLHttpRequest.prototype.send = function (
    body?: Document | XMLHttpRequestBodyInit | null
  ): void {
    this.addEventListener('load', () => {
      try {
        const url = (this as XMLHttpRequest & { __sphinxUrl?: string }).__sphinxUrl || '';
        if (!url || fetchedInternalUrls.has(url)) return;
        const ct = this.getResponseHeader('content-type');
        if (!looksLikeSubtitleUrl(url, ct)) return;

        if (this.responseType === 'arraybuffer' && this.response instanceof ArrayBuffer) {
          void processInterceptedPayload(url, this.response);
        } else if (this.responseType === '' || this.responseType === 'text') {
          if (typeof this.responseText === 'string' && this.responseText.length > 0) {
            void processInterceptedPayload(url, this.responseText);
          }
        }
      } catch {
        // ignore
      }
    });
    return origXhrSend.call(this, body);
  };

  // 4. HTML5 <video>.textTracks Harvester (crucial for HBO Max / Shaka / HLS dual-track capture)
  const observedVideos = new WeakSet<HTMLVideoElement>();
  const desiredLanguages = new Set<string>(['ja', 'zh-Hant']);

  function harvestVideoTextTracks(video: HTMLVideoElement): void {
    const textTracks = video.textTracks;
    if (!textTracks || textTracks.length === 0) return;

    const metaList: SubtitleTrackMeta[] = [];
    for (let i = 0; i < textTracks.length; i++) {
      const track = textTracks[i];
      if (track.kind !== 'subtitles' && track.kind !== 'captions') continue;
      const lang = normalizeLanguageCode(track.language || track.label);
      if (!lang || lang === 'unknown') continue;

      metaList.push({
        id: `html5-${i}-${lang}`,
        language: lang,
        label: getLanguageDisplayName(lang, track.label),
        format: 'native',
      });

      // Set desired tracks to 'hidden' so player streams cues without drawing native browser text
      if (desiredLanguages.has(lang) && track.mode === 'disabled') {
        try {
          track.mode = 'hidden';
        } catch {
          // ignore
        }
      }

      if (track.cues && track.cues.length > 0) {
        const extracted: SubtitleCue[] = [];
        for (let c = 0; c < track.cues.length; c++) {
          const cue = track.cues[c] as VTTCue;
          if (typeof cue.text === 'string' && cue.text.trim()) {
            extracted.push({
              id: cue.id || `native-${lang}-${c}-${cue.startTime}`,
              startTime: cue.startTime,
              endTime: cue.endTime,
              text: cue.text.replace(/<[^>]+>/g, '').trim(),
            });
          }
        }
        if (extracted.length > 0) {
          recordCues(lang, extracted, track.label);
        }
      }
    }

    if (metaList.length > 0) {
      registerTracks(metaList);
    }
  }

  function bindVideoElement(video: HTMLVideoElement): void {
    if (observedVideos.has(video)) return;
    observedVideos.add(video);

    harvestVideoTextTracks(video);
    video.textTracks?.addEventListener('addtrack', () => harvestVideoTextTracks(video));
    video.textTracks?.addEventListener('change', () => harvestVideoTextTracks(video));
  }

  let lastPathname = location.pathname;
  setInterval(() => {
    if (location.pathname !== lastPathname) {
      lastPathname = location.pathname;
      discoveredTracks.clear();
      capturedPayloads.clear();
      emitToContent({
        source: 'SPHINX_PAGE_BRIDGE',
        type: 'ROUTE_CHANGED',
        href: location.href,
      });
    }
    const videos = document.querySelectorAll('video');
    videos.forEach((v) => {
      bindVideoElement(v);
      harvestVideoTextTracks(v);
    });
  }, 1500);

  // 5. Fetch explicit track URL on demand (Netflix background secondary subtitle loading)
  async function fetchTrackByLanguage(language: string): Promise<void> {
    const norm = normalizeLanguageCode(language);
    if (norm === 'none') return;
    desiredLanguages.add(norm);

    // Trigger HTML5 textTracks harvesting if available
    document.querySelectorAll('video').forEach((v) => harvestVideoTextTracks(v));

    if (capturedPayloads.has(norm)) return;

    const meta = discoveredTracks.get(norm);
    if (!meta?.url) return;

    try {
      fetchedInternalUrls.add(meta.url);
      const res = await origFetch.call(window, meta.url);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const cues = parseSubtitlePayload(buf);
      if (cues.length > 0) {
        recordCues(norm, cues, meta.label, meta.url);
      }
    } catch {
      // ignore fetch errors
    } finally {
      fetchedInternalUrls.delete(meta.url);
    }
  }

  // 6. Crash-safe video seeking (Netflix Cadmium API + HTML5 fallback)
  function seekVideo(timeSeconds: number): void {
    const clamped = Math.max(0, timeSeconds);

    // Try Netflix Cadmium internal player API first (prevents M7375 DRM buffer crash)
    try {
      const nflx = (window as unknown as {
        netflix?: {
          appContext?: {
            state?: {
              playerApp?: {
                getAPI?: () => {
                  videoPlayer?: {
                    getAllPlayerSessionIds?: () => string[];
                    getVideoPlayerBySessionId?: (id: string) => {
                      seek?: (ms: number) => void;
                    };
                  };
                };
              };
            };
          };
        };
      }).netflix;

      const videoPlayer = nflx?.appContext?.state?.playerApp?.getAPI?.()?.videoPlayer;
      const sessionIds = videoPlayer?.getAllPlayerSessionIds?.();
      if (videoPlayer && sessionIds && sessionIds.length > 0) {
        const player = videoPlayer.getVideoPlayerBySessionId?.(sessionIds[0]);
        if (player && typeof player.seek === 'function') {
          player.seek(Math.round(clamped * 1000));
          emitToContent({
            source: 'SPHINX_PAGE_BRIDGE',
            type: 'SEEK_RESULT',
            timeSeconds: clamped,
            method: 'cadmium',
          });
          return;
        }
      }
    } catch {
      // Fall back to standard HTML5 video element
    }

    const video = document.querySelector('video');
    if (video) {
      video.currentTime = clamped;
      emitToContent({
        source: 'SPHINX_PAGE_BRIDGE',
        type: 'SEEK_RESULT',
        timeSeconds: clamped,
        method: 'html5',
      });
    }
  }

  // 7. Listen for commands from ISOLATED content script
  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window || !event.data || typeof event.data !== 'object') return;
    const msg = event.data as ContentToBridgeMessage;
    if (msg.source !== 'SPHINX_CONTENT') return;

    if (msg.type === 'BRIDGE_HANDSHAKE') {
      // Replay all buffered tracks & subtitle payloads captured since document_start
      if (discoveredTracks.size > 0) {
        emitToContent({
          source: 'SPHINX_PAGE_BRIDGE',
          type: 'TRACKS_DISCOVERED',
          platform,
          tracks: Array.from(discoveredTracks.values()),
        });
      }
      for (const item of capturedPayloads.values()) {
        emitToContent({
          source: 'SPHINX_PAGE_BRIDGE',
          type: 'SUBTITLE_PAYLOAD',
          platform,
          language: item.language,
          label: item.label,
          cues: item.cues,
        });
      }
    } else if (msg.type === 'SEEK_TO') {
      seekVideo(msg.timeSeconds);
    } else if (msg.type === 'REQUEST_TRACK_FETCH') {
      void fetchTrackByLanguage(msg.language);
    }
  });
})();
