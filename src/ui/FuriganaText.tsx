import { useState } from 'preact/hooks';
import type { JapaneseAnalyzer } from '../core/japanese';
import { isJapaneseText } from '../core/japanese';
import type { AnalyzedToken } from '../types';

export interface FuriganaTextProps {
  text: string;
  analyzer: JapaneseAnalyzer;
  isJapaneseTrack: boolean;
  furiganaEnabled: boolean;
  analyzerVersion: number;
}

interface HoverCardState {
  token: AnalyzedToken;
  x: number;
  y: number;
}

export function FuriganaText({
  text,
  analyzer,
  isJapaneseTrack,
  furiganaEnabled,
}: FuriganaTextProps) {
  const [hoverCard, setHoverCard] = useState<HoverCardState | null>(null);

  if (!text) return null;

  // Never run Japanese morphological tokenization / Furigana on Chinese or English tracks!
  if (!isJapaneseTrack || !isJapaneseText(text)) {
    return <span>{text}</span>;
  }

  const lines = text.split('\n');

  const handleMouseEnter = (token: AnalyzedToken, e: MouseEvent) => {
    if (!token.dictEntry) return;
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const cardWidth = 272;
    const left = Math.max(
      12,
      Math.min(
        window.innerWidth - cardWidth - 12,
        rect.left + rect.width / 2 - cardWidth / 2
      )
    );
    const top = rect.top > 130 ? rect.top - 10 : rect.bottom + 10;
    setHoverCard({
      token,
      x: left,
      y: top,
    });
  };

  return (
    <>
      {lines.map((line, lineIdx) => {
        const tokens = analyzer.analyze(line);
        return (
          <span key={lineIdx}>
            {lineIdx > 0 && <br />}
            {tokens.map((tok, tokIdx) => {
              const hasLookup = Boolean(tok.dictEntry);
              const hasRuby =
                furiganaEnabled && tok.segments.some((s) => Boolean(s.ruby));

              return (
                <span
                  key={tokIdx}
                  className={
                    hasLookup
                      ? 'sphinx-token sphinx-token--lookupable'
                      : 'sphinx-token'
                  }
                  onMouseEnter={
                    hasLookup ? (e) => handleMouseEnter(tok, e) : undefined
                  }
                  onMouseLeave={
                    hasLookup ? () => setHoverCard(null) : undefined
                  }
                >
                  {hasRuby
                    ? tok.segments.map((seg, segIdx) =>
                        seg.ruby ? (
                          <ruby className="sphinx-ruby" key={segIdx}>
                            {seg.text}
                            <rt>{seg.ruby}</rt>
                          </ruby>
                        ) : (
                          <span key={segIdx}>{seg.text}</span>
                        )
                      )
                    : tok.surface}
                </span>
              );
            })}
          </span>
        );
      })}

      {hoverCard && hoverCard.token.dictEntry && (
        <div
          className="sphinx-dict-card"
          style={{
            left: `${hoverCard.x}px`,
            top: `${hoverCard.y}px`,
            transform: hoverCard.y < 130 ? 'none' : 'translateY(-100%)',
          }}
        >
          <div className="sphinx-dict-head">
            <div>
              <span className="sphinx-dict-word">
                {hoverCard.token.dictHeadword || hoverCard.token.baseForm}
              </span>
              {(hoverCard.token.dictEntry.r || hoverCard.token.reading) && (
                <span className="sphinx-dict-reading">
                  [{hoverCard.token.dictEntry.r || hoverCard.token.reading}]
                </span>
              )}
            </div>
            {hoverCard.token.pos && (
              <span className="sphinx-dict-pos">{hoverCard.token.pos}</span>
            )}
          </div>
          <div className="sphinx-dict-meaning">
            {hoverCard.token.dictEntry.m}
          </div>
        </div>
      )}
    </>
  );
}
