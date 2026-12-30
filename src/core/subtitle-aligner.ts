import type { AlignedSubtitleCue, SubtitleCue } from '../types';

export interface CueWindowSlot {
  slotOffset: number; // e.g. -2, -1, 0, +1, +2
  isCurrent: boolean;
  cueIndex: number;
  cue: AlignedSubtitleCue | null;
}

/**
 * Incrementally merges newly intercepted segmented cues (e.g. HBO Max DASH chunks
 * or live TextTrack cues) into an ordered, deduplicated cue list.
 */
export function mergeSubtitleTimeline(
  existing: SubtitleCue[],
  incoming: SubtitleCue[]
): SubtitleCue[] {
  if (incoming.length === 0) return existing;
  if (existing.length === 0) {
    return [...incoming].sort((a, b) => a.startTime - b.startTime);
  }

  const combined = [...existing];
  for (const cue of incoming) {
    const duplicate = combined.find(
      (c) =>
        c.text === cue.text &&
        Math.abs(c.startTime - cue.startTime) < 0.15
    );
    if (duplicate) {
      duplicate.endTime = Math.max(duplicate.endTime, cue.endTime);
    } else {
      combined.push({ ...cue });
    }
  }

  combined.sort((a, b) => a.startTime - b.startTime || a.endTime - b.endTime);
  return combined;
}

/**
 * Aligns secondary subtitle cues (e.g. Traditional Chinese) onto primary subtitle cues (e.g. Japanese)
 * using temporal overlap ratio & midpoint proximity in O(N + M) time.
 *
 * Why overlap ratio instead of array index matching?
 * Different language tracks are translated and spotted independently: OP/ED lyrics,
 * background signs, or two short Chinese lines corresponding to one Japanese sentence
 * would immediately shift array indices out of sync.
 */
export function alignDualSubtitles(
  mainCues: SubtitleCue[],
  subCues: SubtitleCue[]
): AlignedSubtitleCue[] {
  if (mainCues.length === 0) return [];
  if (subCues.length === 0) {
    return mainCues.map((m) => ({
      id: m.id,
      startTime: m.startTime,
      endTime: m.endTime,
      mainText: m.text,
      subText: '',
    }));
  }

  const toleranceSec = 0.35;
  let subPtr = 0;

  return mainCues.map((main) => {
    // Advance pointer past secondary cues that clearly ended before main starts
    while (
      subPtr < subCues.length &&
      subCues[subPtr].endTime < main.startTime - toleranceSec
    ) {
      subPtr++;
    }

    const matchedTexts: string[] = [];
    const mainDur = Math.max(0.2, main.endTime - main.startTime);

    for (let j = subPtr; j < subCues.length; j++) {
      const sub = subCues[j];
      if (sub.startTime > main.endTime + toleranceSec) {
        break;
      }

      const overlapStart = Math.max(main.startTime, sub.startTime);
      const overlapEnd = Math.min(main.endTime, sub.endTime);
      const overlap = Math.max(0, overlapEnd - overlapStart);
      const subDur = Math.max(0.2, sub.endTime - sub.startTime);

      const subMid = (sub.startTime + sub.endTime) / 2;
      const midpointInsideMain =
        subMid >= main.startTime - 0.2 && subMid <= main.endTime + 0.2;

      const overlapRatio = Math.max(overlap / subDur, overlap / mainDur);

      if (overlapRatio >= 0.35 || (overlap > 0.15 && midpointInsideMain)) {
        if (!matchedTexts.includes(sub.text)) {
          matchedTexts.push(sub.text);
        }
      }
    }

    return {
      id: main.id,
      startTime: main.startTime,
      endTime: main.endTime,
      mainText: main.text,
      subText: matchedTexts.join(' '),
    };
  });
}

/**
 * O(log N) Binary Search to find the active subtitle cue at currentTimeSeconds.
 * Keeps the most recently spoken cue anchored in the center slot during brief
 * dialogue pauses so the learner has time to read Furigana and Chinese meaning.
 */
export function findActiveCueIndex(
  cues: AlignedSubtitleCue[],
  currentTimeSeconds: number
): { activeIndex: number; isSpeaking: boolean } {
  if (cues.length === 0) {
    return { activeIndex: -1, isSpeaking: false };
  }

  const lookaheadTime = currentTimeSeconds + 0.05;
  if (lookaheadTime < cues[0].startTime) {
    return { activeIndex: 0, isSpeaking: false };
  }

  let lo = 0;
  let hi = cues.length - 1;
  let best = 0;

  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (cues[mid].startTime <= lookaheadTime) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const activeCue = cues[best];
  const isSpeaking =
    currentTimeSeconds + 0.05 >= activeCue.startTime &&
    currentTimeSeconds <= activeCue.endTime + 0.15;

  return { activeIndex: best, isSpeaking };
}

/**
 * Builds a fixed-slot window of size `visibleCount` centered around `activeIndex`,
 * matching the teleprompter layout in SPEC.md (image.png):
 *  - Past cues above center
 *  - Current active cue always anchored at vertical center (slotOffset = 0)
 *  - Upcoming cues below center
 */
export function getVisibleCueWindow(
  cues: AlignedSubtitleCue[],
  activeIndex: number,
  visibleCount: number
): CueWindowSlot[] {
  const count = Math.max(1, Math.min(15, Math.round(visibleCount || 5)));
  const beforeCount = Math.floor((count - 1) / 2);
  const afterCount = count - 1 - beforeCount;

  const slots: CueWindowSlot[] = [];
  for (let offset = -beforeCount; offset <= afterCount; offset++) {
    const idx = activeIndex >= 0 ? activeIndex + offset : -1;
    const cue = idx >= 0 && idx < cues.length ? cues[idx] : null;
    slots.push({
      slotOffset: offset,
      isCurrent: offset === 0,
      cueIndex: cue ? idx : -1,
      cue,
    });
  }

  return slots;
}
