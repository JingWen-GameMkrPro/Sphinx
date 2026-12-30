import {
  getLanguageDisplayName,
  normalizeLanguageCode,
  parseSubtitlePayload,
} from '../core/subtitle-parser';
import { mergeSubtitleTimeline } from '../core/subtitle-aligner';
import {
  type RegisteredTrackInfo,
  TrackLanguageRegistry,
} from '../core/track-resolver';
import type {
  BridgeToContentMessage,
  ContentToBridgeMessage,
  PlatformType,
  SubtitleCue,
} from '../types';

interface NetflixCadmiumTrack {
  trackId?: string;
  bcp47?: string;
  language?: string;
  displayName?: string;
  isNoneTrack?: boolean;
  isForcedNarrative?: boolean;
  trackType?: string;
  rawTrackType?: string;
}

interface NetflixCadmiumPlayer {
  seek?: (ms: number) => void;
  getTimedTextTrackList?: () => NetflixCadmiumTrack[];
  getTimedTextTrack?: () => NetflixCadmiumTrack | null;
  setTimedTextTrack?: (track: NetflixCadmiumTrack) => void;
}

/**
 * Runs in world: "MAIN" at document_start on Netflix & HBO Max.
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

  function extractWatchEpisodeKey(pathname: string): string | null {
    const nflxMatch = pathname.match(/^\/watch\/(\d+)/i);
    if (nflxMatch) return `netflix:${nflxMatch[1]}`;
    const hboMatch = pathname.match(/\/(?:watch|video\/watch|play)\/([^/?#]+)/i);
    if (hboMatch) return `hbo:${hboMatch[1]}`;
    return null;
  }

  const platform = detectPlatform();
  const trackRegistry = new TrackLanguageRegistry();
  const capturedPayloads = new Map<
    string,
    { language: string; label?: string; cues: SubtitleCue[] }
  >();
  const fetchedInternalUrls = new Set<string>();
  const desiredLanguages = new Set<string>(['ja', 'zh-Hant']);
  const attemptedCadmiumPreloads = new Set<string>();
  let cadmiumPreloadChain: Promise<void> = Promise.resolve();
  let activeEpisodeKey: string | null = extractWatchEpisodeKey(location.pathname);

  function emitToContent(msg: BridgeToContentMessage): void {
    window.postMessage(msg, '*');
  }

  function getNetflixCadmiumPlayer(): NetflixCadmiumPlayer | null {
    try {
      const nflx = (window as unknown as {
        netflix?: {
          appContext?: {
            state?: {
              playerApp?: {
                getAPI?: () => {
                  videoPlayer?: {
                    getAllPlayerSessionIds?: () => string[];
                    getVideoPlayerBySessionId?: (id: string) => NetflixCadmiumPlayer;
                  };
                };
              };
            };
          };
        };
      }).netflix;

      const videoPlayer = nflx?.appContext?.state?.playerApp?.getAPI?.()?.videoPlayer;
      const sessionIds = videoPlayer?.getAllPlayerSessionIds?.();
      if (!videoPlayer || !sessionIds || sessionIds.length === 0) return null;
      // Prefer active watch player session (Netflix occasionally keeps preview mini-player sessions)
      const watchSession =
        sessionIds.find((id) => id.includes('watch')) || sessionIds[sessionIds.length - 1];
      return videoPlayer.getVideoPlayerBySessionId?.(watchSession) || null;
    } catch {
      return null;
    }
  }

  function registerTracks(tracks: RegisteredTrackInfo[]): void {
    const changed = trackRegistry.registerTracks(tracks, location.href);
    if (changed) {
      emitToContent({
        source: 'SPHINX_PAGE_BRIDGE',
        type: 'TRACKS_DISCOVERED',
        platform,
        tracks: trackRegistry.getTracks(),
      });
    }
  }

  function recordCues(
    language: string,
    cues: SubtitleCue[],
    label?: string,
    url?: string
  ): void {
    if (!cues || cues.length === 0) return;
    const normLang = normalizeLanguageCode(language);
    if (!normLang || normLang === 'unknown' || normLang === 'none') return;

    const existing = capturedPayloads.get(normLang);
    // If a complete full-episode subtitle document (>80 cues) arrives, replace partial/stale cues cleanly;
    // otherwise incrementally merge & deduplicate segmented DASH/HLS chunks.
    const nextCues =
      !existing || cues.length >= 80
        ? cues
        : mergeSubtitleTimeline(existing.cues, cues).slice(-5000);

    capturedPayloads.set(normLang, {
      language: normLang,
      label,
      cues: nextCues,
    });

    if (!trackRegistry.getTrack(normLang)) {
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
      cues: nextCues,
    });
  }

  /**
   * Inspects parsed JSON objects for Netflix `timedtexttracks` manifest arrays.
   */
  function inspectJsonForNetflixTracks(data: unknown, depth = 0): void {
    if (!data || typeof data !== 'object' || depth > 6) return;

    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.timedtexttracks)) {
      const extracted: RegisteredTrackInfo[] = [];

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
        const isAudioDescription =
          tr.trackType === 'ASSISTIVE' ||
          /audio description|音声ガイド|口述影像/i.test(desc);

        let bestUrl: string | undefined;
        let bestFormat: RegisteredTrackInfo['format'] = 'ttml';
        const allUrls: string[] = [];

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

            const profileUrls: string[] = [];
            if (Array.isArray(entry.urls)) {
              for (const item of entry.urls) {
                const u = (item as Record<string, unknown>)?.url;
                if (typeof u === 'string' && u) profileUrls.push(u);
              }
            }
            if (entry.downloadUrls && typeof entry.downloadUrls === 'object') {
              for (const val of Object.values(
                entry.downloadUrls as Record<string, unknown>
              )) {
                if (typeof val === 'string' && val) profileUrls.push(val);
              }
            }

            for (const u of profileUrls) {
              allUrls.push(u);
              if (!bestUrl) {
                bestUrl = u;
                bestFormat = profile.includes('webvtt') ? 'vtt' : 'ttml';
              }
            }
          }
        }

        extracted.push({
          id: String(
            tr.new_track_id || `${bcp47}-${isForced ? 'forced' : 'main'}`
          ),
          language: normalizeLanguageCode(bcp47),
          label: desc,
          url: bestUrl,
          allUrls,
          format: bestFormat,
          isForced,
          isAudioDescription,
        });
      }

      if (extracted.length > 0) {
        registerTracks(extracted);
        // Proactively fetch desired languages in the background once manifest arrives
        for (const lang of desiredLanguages) {
          void fetchTrackByLanguage(lang);
        }
      }
      return;
    }

    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (val && typeof val === 'object') {
        if (Array.isArray(val)) {
          for (let i = 0; i < Math.min(val.length, 8); i++) {
            inspectJsonForNetflixTracks(val[i], depth + 1);
          }
        } else {
          inspectJsonForNetflixTracks(val, depth + 1);
        }
      }
    }
  }

  function looksLikeSubtitleUrl(url: string, contentType?: string | null): boolean {
    if (!url) return false;
    const lowerUrl = url.toLowerCase();
    const lowerCt = (contentType || '').toLowerCase();

    if (trackRegistry.hasKnownUrl(url, location.href)) {
      return true;
    }

    if (
      lowerUrl.includes('.vtt') ||
      lowerUrl.includes('.ttml') ||
      lowerUrl.includes('.dfxp') ||
      lowerUrl.includes('nflxvideo.net/?o=') ||
      (lowerUrl.includes('nflxvideo.net/') && lowerUrl.includes('o=')) ||
      lowerUrl.includes('/timedtext') ||
      lowerUrl.includes('/subtitles') ||
      lowerUrl.includes('/captions')
    ) {
      return true;
    }

    if (
      lowerCt.includes('text/vtt') ||
      lowerCt.includes('ttml+xml') ||
      lowerCt.includes('application/ttaf+xml') ||
      lowerCt.includes('application/xml') ||
      lowerCt.includes('text/xml')
    ) {
      return true;
    }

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
    payload: string | ArrayBuffer,
    explicitLangHint?: string
  ): Promise<void> {
    try {
      const cues = parseSubtitlePayload(payload);
      if (cues.length === 0) return;

      const headerSample =
        typeof payload === 'string'
          ? payload.slice(0, 2400)
          : new TextDecoder('utf-8').decode(
              new Uint8Array(payload, 0, Math.min(2400, payload.byteLength))
            );

      const resolved = trackRegistry.resolvePayloadLanguage(
        url,
        headerSample,
        cues,
        location.href
      );

      if (resolved.skipForced) {
        return;
      }

      const finalLang =
        resolved.language !== 'unknown'
          ? resolved.language
          : explicitLangHint
          ? normalizeLanguageCode(explicitLangHint)
          : 'unknown';

      if (finalLang === 'unknown') return;

      const trackMeta = trackRegistry.getTrack(finalLang);
      recordCues(finalLang, cues, trackMeta?.label, url);
    } catch {
      // Never throw into host page
    }
  }

  // 1a. Hook JSON.parse (Netflix MSL userland manifest decryption)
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

  // 1b. Hook Response.prototype.json (catches native Blink JSON responses bypassing JSON.parse)
  const origResponseJson = Response.prototype.json;
  Response.prototype.json = async function (): Promise<unknown> {
    const parsed = await origResponseJson.call(this);
    try {
      inspectJsonForNetflixTracks(parsed);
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
        const url =
          (this as XMLHttpRequest & { __sphinxUrl?: string }).__sphinxUrl || '';
        if (!url || fetchedInternalUrls.has(url)) return;

        if (this.responseType === 'json' && this.response) {
          inspectJsonForNetflixTracks(this.response);
          return;
        }

        const ct = this.getResponseHeader('content-type');
        if (!looksLikeSubtitleUrl(url, ct)) return;

        if (
          this.responseType === 'arraybuffer' &&
          this.response instanceof ArrayBuffer
        ) {
          void processInterceptedPayload(url, this.response);
        } else if (this.responseType === '' || this.responseType === 'text') {
          if (
            typeof this.responseText === 'string' &&
            this.responseText.length > 0
          ) {
            void processInterceptedPayload(url, this.responseText);
          }
        }
      } catch {
        // ignore
      }
    });
    return origXhrSend.call(this, body);
  };

  // 4. Synchronously monitor SPA History API navigation so we never wipe newly prefetched tracks
  function handleRouteTransition(): void {
    const nextEpisodeKey = extractWatchEpisodeKey(location.pathname);
    // Only clear subtitle buffers when switching from one watch episode ID to a DIFFERENT watch episode ID
    if (
      activeEpisodeKey !== null &&
      nextEpisodeKey !== activeEpisodeKey
    ) {
      trackRegistry.clear();
      capturedPayloads.clear();
      attemptedCadmiumPreloads.clear();
      emitToContent({
        source: 'SPHINX_PAGE_BRIDGE',
        type: 'ROUTE_CHANGED',
        href: location.href,
      });
    } else if (activeEpisodeKey === null && nextEpisodeKey !== null) {
      // Entered watch page from /browse: keep prefetched tracks & notify content script
      emitToContent({
        source: 'SPHINX_PAGE_BRIDGE',
        type: 'ROUTE_CHANGED',
        href: location.href,
      });
      if (trackRegistry.getTracks().length > 0) {
        emitToContent({
          source: 'SPHINX_PAGE_BRIDGE',
          type: 'TRACKS_DISCOVERED',
          platform,
          tracks: trackRegistry.getTracks(),
        });
      }
    }
    activeEpisodeKey = nextEpisodeKey;
  }

  const origPushState = history.pushState;
  history.pushState = function (...args) {
    const res = origPushState.apply(this, args);
    handleRouteTransition();
    return res;
  };
  const origReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    const res = origReplaceState.apply(this, args);
    handleRouteTransition();
    return res;
  };
  window.addEventListener('popstate', handleRouteTransition);

  // 5. Discover tracks from Netflix Cadmium Player API & preload secondary track if URL was not pre-exposed
  function discoverTracksFromCadmium(): void {
    if (platform !== 'netflix') return;
    const player = getNetflixCadmiumPlayer();
    const list = player?.getTimedTextTrackList?.();
    if (!Array.isArray(list) || list.length === 0) return;

    const mapped: RegisteredTrackInfo[] = [];
    for (const tr of list) {
      if (!tr || tr.isNoneTrack) continue;
      const rawLang = tr.bcp47 || tr.language;
      if (!rawLang) continue;
      const desc = tr.displayName || getLanguageDisplayName(rawLang);
      const isForced = Boolean(tr.isForcedNarrative);
      const isAudioDescription =
        tr.trackType === 'ASSISTIVE' ||
        /audio description|音声ガイド|口述影像/i.test(desc);

      mapped.push({
        id: String(tr.trackId || `${rawLang}-${isForced ? 'forced' : 'main'}`),
        language: normalizeLanguageCode(rawLang),
        label: desc,
        isForced,
        isAudioDescription,
      });
    }

    if (mapped.length > 0) {
      registerTracks(mapped);
    }
  }

  function preloadTrackViaCadmium(normLang: string): void {
    if (
      platform !== 'netflix' ||
      capturedPayloads.has(normLang) ||
      attemptedCadmiumPreloads.has(normLang)
    ) {
      return;
    }

    cadmiumPreloadChain = cadmiumPreloadChain.then(async () => {
      if (capturedPayloads.has(normLang) || attemptedCadmiumPreloads.has(normLang)) {
        return;
      }

      const player = getNetflixCadmiumPlayer();
      const list = player?.getTimedTextTrackList?.();
      if (
        !player ||
        !Array.isArray(list) ||
        typeof player.setTimedTextTrack !== 'function'
      ) {
        return;
      }

      // Find best non-forced matching track in Cadmium
      const candidates = list.filter((t) => {
        if (!t || t.isNoneTrack || t.isForcedNarrative) return false;
        return normalizeLanguageCode(t.bcp47 || t.language) === normLang;
      });
      if (candidates.length === 0) return;

      const target =
        candidates.find(
          (t) =>
            t.trackType !== 'ASSISTIVE' &&
            !/audio description|音声ガイド|口述影像/i.test(t.displayName || '')
        ) || candidates[0];

      attemptedCadmiumPreloads.add(normLang);
      const previousTrack = player.getTimedTextTrack?.() || null;
      const prevLang = previousTrack
        ? normalizeLanguageCode(previousTrack.bcp47 || previousTrack.language)
        : '';

      if (prevLang === normLang) return;

      try {
        player.setTimedTextTrack(target);
        // Wait up to 2400ms for Netflix MSL/CDN to fetch & our hook to capture the payload
        const started = Date.now();
        while (!capturedPayloads.has(normLang) && Date.now() - started < 2400) {
          await new Promise((r) => setTimeout(r, 120));
        }
      } catch {
        // ignore
      } finally {
        if (previousTrack && !previousTrack.isNoneTrack) {
          try {
            player.setTimedTextTrack(previousTrack);
          } catch {
            // ignore
          }
        }
      }
    });
  }

  // 6. HTML5 <video>.textTracks Harvester (HBO Max / Shaka / HLS dual-track capture)
  const observedVideos = new WeakSet<HTMLVideoElement>();

  function harvestVideoTextTracks(video: HTMLVideoElement): void {
    const textTracks = video.textTracks;
    if (!textTracks || textTracks.length === 0) return;

    const metaList: RegisteredTrackInfo[] = [];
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
    video.textTracks?.addEventListener('addtrack', () =>
      harvestVideoTextTracks(video)
    );
    video.textTracks?.addEventListener('change', () =>
      harvestVideoTextTracks(video)
    );
  }

  setInterval(() => {
    handleRouteTransition();
    discoverTracksFromCadmium();
    const videos = document.querySelectorAll('video');
    videos.forEach((v) => {
      bindVideoElement(v);
      harvestVideoTextTracks(v);
    });
  }, 1500);

  // 7. Fetch explicit track URL on demand (with Cadmium fallback if URL wasn't pre-exposed)
  async function fetchTrackByLanguage(language: string): Promise<void> {
    const norm = normalizeLanguageCode(language);
    if (!norm || norm === 'none' || norm === 'unknown') return;
    desiredLanguages.add(norm);

    document.querySelectorAll('video').forEach((v) => harvestVideoTextTracks(v));

    const existing = capturedPayloads.get(norm);
    if (existing && existing.cues.length >= 30) return;

    const meta = trackRegistry.getTrack(norm);
    if (meta?.url) {
      try {
        fetchedInternalUrls.add(meta.url);
        const res = await origFetch.call(window, meta.url);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          await processInterceptedPayload(meta.url, buf, norm);
          if (capturedPayloads.has(norm)) return;
        }
      } catch {
        // fall through to Cadmium preload
      } finally {
        fetchedInternalUrls.delete(meta.url);
      }
    }

    // Fallback: ask Netflix Cadmium player API to activate & fetch the track
    discoverTracksFromCadmium();
    preloadTrackViaCadmium(norm);
  }

  // 8. Crash-safe video seeking (Netflix Cadmium API + HTML5 fallback)
  function seekVideo(timeSeconds: number): void {
    const clamped = Math.max(0, timeSeconds);

    const cadmiumPlayer = getNetflixCadmiumPlayer();
    if (cadmiumPlayer && typeof cadmiumPlayer.seek === 'function') {
      try {
        cadmiumPlayer.seek(Math.round(clamped * 1000));
        emitToContent({
          source: 'SPHINX_PAGE_BRIDGE',
          type: 'SEEK_RESULT',
          timeSeconds: clamped,
          method: 'cadmium',
        });
        return;
      } catch {
        // fall back to HTML5 video
      }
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

  // 9. Listen for commands from ISOLATED content script
  window.addEventListener('message', (event: MessageEvent) => {
    if (
      event.source !== window ||
      !event.data ||
      typeof event.data !== 'object'
    ) {
      return;
    }
    const msg = event.data as ContentToBridgeMessage;
    if (msg.source !== 'SPHINX_CONTENT') return;

    if (msg.type === 'BRIDGE_HANDSHAKE') {
      discoverTracksFromCadmium();
      const tracks = trackRegistry.getTracks();
      if (tracks.length > 0) {
        emitToContent({
          source: 'SPHINX_PAGE_BRIDGE',
          type: 'TRACKS_DISCOVERED',
          platform,
          tracks,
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
