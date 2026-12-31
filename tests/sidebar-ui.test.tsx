import { act } from 'preact/test-utils';
import { render as domRender } from 'preact';
import { describe, expect, it, vi } from 'vitest';
import { JapaneseAnalyzer } from '../src/core/japanese';
import { DEFAULT_SETTINGS, type AlignedSubtitleCue, type SphinxSettings } from '../src/types';
import { Sidebar } from '../src/ui/Sidebar';

const SAMPLE_CUES: AlignedSubtitleCue[] = [
  { id: '1', startTime: 0, endTime: 4, mainText: 'これは話した字幕。', subText: '這是之前說過的台詞。' },
  { id: '2', startTime: 4, endTime: 8, mainText: 'これは話した字幕 2。', subText: '這是之前說過的台詞 2。' },
  { id: '3', startTime: 8, endTime: 12, mainText: 'これは話している字幕。', subText: '這是正在說的台詞。' },
  { id: '4', startTime: 12, endTime: 16, mainText: 'これは次の字幕。', subText: '這是接下來的台詞。' },
  { id: '5', startTime: 16, endTime: 20, mainText: 'これは次の字幕 2。', subText: '這是接下來的台詞 2。' },
];

describe('Sidebar UI & Settings Specification Compliance', () => {
  it('applies main/sub styles strictly to current cue, unified styles to other cues, and seeks on click', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const analyzer = new JapaneseAnalyzer();
    analyzer.setDictionary({
      字幕: { r: 'じまく', m: '【名】字幕' },
      次: { r: 'つぎ', m: '【名】下一個' },
    });

    const onSeek = vi.fn();
    let currentSettings: SphinxSettings = {
      ...DEFAULT_SETTINGS,
      mainFontSize: 26,
      mainColor: '#112233',
      subFontSize: 16,
      subColor: '#445566',
      currentBgColor: '#FFE4F2',
      otherFontSize: 13,
      otherColor: '#777777',
      visibleSubtitleCount: 5,
    };

    const rerender = () => {
      domRender(
        <Sidebar
          platform="netflix"
          cues={SAMPLE_CUES}
          currentTime={9.0}
          availableTracks={[{ id: 'ja', language: 'ja', label: '日本語' }]}
          settings={currentSettings}
          analyzer={analyzer}
          analyzerVersion={1}
          onSeek={onSeek}
          onUpdateSettings={(patch) => {
            currentSettings = { ...currentSettings, ...patch };
            rerender();
          }}
          onResetSettings={() => {
            currentSettings = { ...DEFAULT_SETTINGS };
            rerender();
          }}
        />,
        container
      );
    };

    rerender();

    const slots = container.querySelectorAll('.sphinx-slot');
    expect(slots).toHaveLength(5);

    // Past cue (index 0) uses unified otherFontSize (13px)
    const pastMain = slots[0].querySelector('.sphinx-main-line') as HTMLElement;
    expect(pastMain.style.fontSize).toBe('13px');

    // Current cue (index 2, center) uses mainFontSize (26px) & subFontSize (16px)
    const currentSlot = slots[2] as HTMLElement;
    expect(currentSlot.classList.contains('sphinx-slot--current')).toBe(true);
    const currentMain = currentSlot.querySelector('.sphinx-main-line') as HTMLElement;
    const currentSub = currentSlot.querySelector('.sphinx-sub-line') as HTMLElement;
    expect(currentMain.style.fontSize).toBe('26px');
    expect(currentSub.style.fontSize).toBe('16px');

    // Future cue (index 4) uses unified otherFontSize (13px)
    const futureMain = slots[4].querySelector('.sphinx-main-line') as HTMLElement;
    expect(futureMain.style.fontSize).toBe('13px');

    // Ruby furigana rendered on Kanji
    const rubies = container.querySelectorAll('ruby.sphinx-ruby rt');
    expect(rubies.length).toBeGreaterThan(0);

    // Clicking upcoming subtitle jumps to its speaking timestamp (12s)
    (slots[3] as HTMLElement).click();
    expect(onSeek).toHaveBeenCalledWith(12);

    // Clicking bottom-right Settings button opens Settings Popover
    const settingsBtn = container.querySelector(
      '.sphinx-settings-trigger'
    ) as HTMLButtonElement;
    expect(settingsBtn).not.toBeNull();
    settingsBtn.click();

    // Allow Preact hook microtask flush
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        const aside = container.querySelector('aside.sphinx-sidebar') as HTMLElement;
        const dialog = container.querySelector('.sphinx-settings-popover') as HTMLElement;
        expect(aside).not.toBeNull();
        expect(dialog).not.toBeNull();

        // Settings panel must be rendered OUTSIDE <aside> so it never blocks live subtitle preview!
        expect(aside.contains(dialog)).toBe(false);
        expect(dialog.classList.contains('sphinx-settings-popover--for-right')).toBe(true);
        expect(dialog.textContent || '').not.toContain('側邊欄寬度');
        expect(aside.querySelector('.sphinx-header')?.textContent || '').not.toContain('⇄');

        // Switch dock position from right -> bottom inside Settings
        const bottomBtn = Array.from(
          dialog.querySelectorAll<HTMLButtonElement>('.sphinx-seg-btn')
        ).find((b) => b.textContent?.includes('下方顯示'));
        expect(bottomBtn).toBeDefined();
        bottomBtn!.click();

        setTimeout(() => {
          expect(currentSettings.dockPosition).toBe('bottom');
          const updatedAside = container.querySelector('aside.sphinx-sidebar') as HTMLElement;
          const updatedDialog = container.querySelector('.sphinx-settings-popover') as HTMLElement;
          expect(updatedAside.classList.contains('sphinx-sidebar--bottom')).toBe(true);
          expect(updatedDialog.classList.contains('sphinx-settings-popover--for-bottom')).toBe(true);

          // Verify "開啟動畫" toggle is present & enabled by default, and can be toggled off
          expect(currentSettings.animationEnabled).toBe(true);
          expect(
            container.querySelectorAll('.sphinx-slot--animated').length
          ).toBeGreaterThan(0);

          const animToggleBtn = updatedDialog.querySelector(
            'button[aria-label="開啟動畫"]'
          ) as HTMLButtonElement;
          expect(animToggleBtn).not.toBeNull();
          animToggleBtn.click();

          // Click '+' stepper to change visibleSubtitleCount from 5 -> 6 while previewing live
          const plusBtn = container.querySelector(
            'button[aria-label="增加字幕數量"]'
          ) as HTMLButtonElement;
          plusBtn.click();

          setTimeout(() => {
            expect(currentSettings.animationEnabled).toBe(false);
            expect(container.querySelectorAll('.sphinx-slot--animated')).toHaveLength(0);
            expect(currentSettings.visibleSubtitleCount).toBe(6);
            expect(container.querySelectorAll('.sphinx-slot')).toHaveLength(6);
            // Verify Chinese sub-lines NEVER get Japanese <ruby> furigana annotations
            const subLines = container.querySelectorAll('.sphinx-sub-line, .sphinx-other-sub-line');
            subLines.forEach((subEl) => {
              expect(subEl.querySelectorAll('ruby').length).toBe(0);
            });

            // Switch effectiveMainLanguage to zh-Hant and verify 0 <ruby> tags on Chinese main lines
            domRender(
              <Sidebar
                platform="netflix"
                cues={[
                  {
                    id: 'zh-only',
                    startTime: 8,
                    endTime: 12,
                    mainText: '我的名字叫做田中亞希子',
                    subText: '',
                  },
                ]}
                effectiveMainLanguage="zh-Hant"
                currentTime={9.0}
                availableTracks={[{ id: 'zh-Hant', language: 'zh-Hant', label: '繁體中文' }]}
                settings={currentSettings}
                analyzer={analyzer}
                analyzerVersion={1}
                onSeek={onSeek}
                onUpdateSettings={() => {}}
                onResetSettings={() => {}}
              />,
              container
            );
            expect(container.querySelectorAll('ruby').length).toBe(0);

            domRender(null, container);
            container.remove();
            resolve();
          }, 20);
        }, 20);
      }, 20);
    });
  });
});
