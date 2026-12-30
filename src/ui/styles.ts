/**
 * Scoped Shadow DOM stylesheet implementing:
 *  - Structural layout from SPEC image.png (right-docked centered subtitle teleprompter)
 *  - Visual design language from SPEC image-1.png (Swiss Editorial Monochrome:
 *    stark #0A0A0A ink on #FFFFFF canvas, crisp 1px rectangular borders, 0px radius,
 *    uppercase micro-badges with geometric square dots, solid black CTA controls)
 */
export const SIDEBAR_STYLES = `
  :host {
    all: initial;
    font-family: 'Inter', 'Noto Sans JP', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif;
    color: #0A0A0A;
    box-sizing: border-box;
    -webkit-font-smoothing: antialiased;
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  .sphinx-sidebar {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: var(--sphinx-width, 380px);
    height: 100vh;
    background: #FFFFFF;
    color: #0A0A0A;
    border-left: 2px solid #0A0A0A;
    display: flex;
    flex-direction: column;
    z-index: 2147483640;
    user-select: none;
    overflow: hidden;
  }

  .sphinx-collapsed-tab {
    position: fixed;
    right: 0;
    bottom: 24px;
    z-index: 2147483640;
    background: #0A0A0A;
    color: #FFFFFF;
    border: 1px solid #0A0A0A;
    border-right: none;
    padding: 10px 14px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    box-shadow: -3px 3px 0px rgba(10, 10, 10, 0.18);
    transition: transform 0.15s ease, background-color 0.15s ease;
  }

  .sphinx-collapsed-tab:hover {
    background: #262626;
    transform: translateX(-2px);
  }

  /* Editorial Header (inspired by image-1.png) */
  .sphinx-header {
    height: 46px;
    min-height: 46px;
    padding: 0 16px;
    border-bottom: 1px solid #0A0A0A;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #FFFFFF;
  }

  .sphinx-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .sphinx-logo-box {
    width: 22px;
    height: 22px;
    border: 1.5px solid #0A0A0A;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 800;
    line-height: 1;
    color: #0A0A0A;
    background: #FFFFFF;
  }

  .sphinx-brand-name {
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: #0A0A0A;
  }

  .sphinx-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 1px solid #0A0A0A;
    padding: 2px 7px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #0A0A0A;
    background: #FFFFFF;
  }

  .sphinx-badge-dot {
    width: 5px;
    height: 5px;
    background: #0A0A0A;
    display: inline-block;
  }

  .sphinx-header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .sphinx-icon-btn {
    background: #FFFFFF;
    color: #0A0A0A;
    border: 1px solid #0A0A0A;
    height: 26px;
    padding: 0 9px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    transition: background-color 0.12s ease, color 0.12s ease;
  }

  .sphinx-icon-btn:hover {
    background: #0A0A0A;
    color: #FFFFFF;
  }

  /* Centered Subtitle Stage (matches image.png vertical rhythm) */
  .sphinx-stage {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: stretch;
    overflow: hidden;
    padding: 16px 0 64px 0;
  }

  .sphinx-slot {
    width: 100%;
    padding: 14px 22px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    position: relative;
    transition: background-color 0.16s ease;
    min-height: 76px;
  }

  .sphinx-slot--clickable {
    cursor: pointer;
  }

  .sphinx-slot--other.sphinx-slot--clickable:hover {
    background: #FAFAFA;
  }

  .sphinx-slot--current {
    border-top: 1px solid rgba(10, 10, 10, 0.12);
    border-bottom: 1px solid rgba(10, 10, 10, 0.12);
    padding: 18px 22px;
  }

  .sphinx-slot--empty {
    pointer-events: none;
    opacity: 0;
  }

  .sphinx-time-pill {
    position: absolute;
    top: 6px;
    right: 12px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    font-variant-numeric: tabular-nums;
    padding: 1px 5px;
    border: 1px solid #0A0A0A;
    background: #FFFFFF;
    color: #0A0A0A;
    opacity: 0;
    transform: translateY(-2px);
    transition: opacity 0.12s ease, transform 0.12s ease;
    pointer-events: none;
  }

  .sphinx-slot--clickable:hover .sphinx-time-pill {
    opacity: 1;
    transform: translateY(0);
  }

  .sphinx-main-line {
    font-weight: 700;
    line-height: 2.05;
    letter-spacing: 0.02em;
    word-break: break-word;
    user-select: text;
  }

  .sphinx-sub-line {
    margin-top: 5px;
    font-weight: 400;
    line-height: 1.5;
    letter-spacing: 0.01em;
    word-break: break-word;
    user-select: text;
  }

  .sphinx-other-sub-line {
    margin-top: 4px;
    font-weight: 400;
    line-height: 1.45;
    opacity: 0.9;
    word-break: break-word;
    user-select: text;
  }

  /* Furigana Ruby Styling */
  .sphinx-token {
    display: inline;
    position: relative;
    padding: 0 1px;
    transition: background-color 0.1s ease;
  }

  .sphinx-token--lookupable:hover {
    background-color: rgba(10, 10, 10, 0.08);
    box-shadow: inset 0 -1.5px 0 currentColor;
  }

  ruby.sphinx-ruby {
    ruby-align: center;
    ruby-position: over;
  }

  ruby.sphinx-ruby rt {
    font-size: 0.52em;
    font-weight: 600;
    line-height: 1;
    letter-spacing: 0.01em;
    opacity: 0.88;
    user-select: none;
  }

  /* Dictionary Floating Card (Swiss Editorial Sharp Style) */
  .sphinx-dict-card {
    position: fixed;
    z-index: 2147483646;
    width: 268px;
    background: #FFFFFF;
    color: #0A0A0A;
    border: 1.5px solid #0A0A0A;
    box-shadow: 5px 5px 0px #0A0A0A;
    padding: 12px 14px;
    text-align: left;
    pointer-events: none;
  }

  .sphinx-dict-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    border-bottom: 1px solid #E5E5E5;
    padding-bottom: 6px;
    margin-bottom: 7px;
  }

  .sphinx-dict-word {
    font-size: 16px;
    font-weight: 800;
    color: #0A0A0A;
  }

  .sphinx-dict-reading {
    font-size: 12px;
    font-weight: 600;
    color: #525252;
    margin-left: 6px;
  }

  .sphinx-dict-pos {
    font-size: 10px;
    font-weight: 700;
    border: 1px solid #0A0A0A;
    padding: 1px 5px;
    white-space: nowrap;
  }

  .sphinx-dict-meaning {
    font-size: 12.5px;
    line-height: 1.55;
    color: #171717;
    font-weight: 500;
  }

  /* Empty / Waiting State */
  .sphinx-empty-state {
    padding: 32px 28px;
    text-align: left;
  }

  .sphinx-empty-tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 1px solid #0A0A0A;
    padding: 3px 8px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    margin-bottom: 14px;
  }

  .sphinx-empty-title {
    font-size: 22px;
    font-weight: 800;
    line-height: 1.2;
    letter-spacing: -0.02em;
    margin: 0 0 12px 0;
  }

  /* Signature motif from image-1.png: solid black bar + tiny hollow square */
  .sphinx-motif {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 14px;
  }

  .sphinx-motif-bar {
    width: 44px;
    height: 2px;
    background: #0A0A0A;
  }

  .sphinx-motif-square {
    width: 5px;
    height: 5px;
    border: 1px solid #0A0A0A;
    background: #FFFFFF;
  }

  .sphinx-empty-desc {
    font-size: 12.5px;
    line-height: 1.65;
    color: #525252;
    margin: 0;
  }

  /* Bottom-Right Settings Trigger (per SPEC: 會顯示在字幕區右下角，點擊後會開啟設定小視窗) */
  .sphinx-footer-bar {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
    z-index: 25;
  }

  .sphinx-progress-meta {
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    color: #737373;
    font-variant-numeric: tabular-nums;
    background: rgba(255, 255, 255, 0.9);
    padding: 3px 6px;
  }

  .sphinx-settings-trigger {
    pointer-events: auto;
    height: 34px;
    padding: 0 14px;
    background: #0A0A0A;
    color: #FFFFFF;
    border: 1px solid #0A0A0A;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.06em;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    transition: background-color 0.12s ease, color 0.12s ease, transform 0.1s ease;
  }

  .sphinx-settings-trigger:hover {
    background: #262626;
  }

  .sphinx-settings-trigger--active {
    background: #FFFFFF;
    color: #0A0A0A;
    box-shadow: 3px 3px 0px #0A0A0A;
  }

  /* Settings Popover Window */
  .sphinx-settings-popover {
    position: absolute;
    right: 16px;
    bottom: 58px;
    width: calc(100% - 32px);
    max-width: 348px;
    max-height: calc(100% - 116px);
    overflow-y: auto;
    background: #FFFFFF;
    color: #0A0A0A;
    border: 1.5px solid #0A0A0A;
    box-shadow: 6px 6px 0px #0A0A0A;
    padding: 16px;
    z-index: 40;
  }

  .sphinx-settings-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  .sphinx-settings-title {
    font-size: 15px;
    font-weight: 800;
    letter-spacing: -0.01em;
    margin: 0 0 6px 0;
  }

  .sphinx-section {
    border-top: 1px solid #E5E5E5;
    padding-top: 12px;
    margin-top: 12px;
  }

  .sphinx-section-title {
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #0A0A0A;
    margin: 0 0 10px 0;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .sphinx-section-title::before {
    content: '';
    width: 5px;
    height: 5px;
    background: #0A0A0A;
    display: inline-block;
  }

  .sphinx-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 9px;
  }

  .sphinx-field:last-child {
    margin-bottom: 0;
  }

  .sphinx-label {
    font-size: 12px;
    font-weight: 600;
    color: #262626;
    white-space: nowrap;
  }

  .sphinx-select {
    flex: 1;
    max-width: 195px;
    height: 28px;
    border: 1px solid #0A0A0A;
    background: #FFFFFF;
    color: #0A0A0A;
    font-size: 12px;
    font-weight: 600;
    padding: 0 8px;
    border-radius: 0;
    outline: none;
    cursor: pointer;
  }

  .sphinx-range-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    max-width: 195px;
  }

  .sphinx-range {
    flex: 1;
    accent-color: #0A0A0A;
    cursor: pointer;
    height: 4px;
  }

  .sphinx-value-box {
    min-width: 42px;
    text-align: right;
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: #0A0A0A;
  }

  .sphinx-color-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .sphinx-swatches {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .sphinx-swatch {
    width: 18px;
    height: 18px;
    border: 1px solid #0A0A0A;
    padding: 0;
    cursor: pointer;
    transition: transform 0.1s ease;
  }

  .sphinx-swatch:hover {
    transform: scale(1.12);
  }

  .sphinx-swatch--selected {
    outline: 2px solid #0A0A0A;
    outline-offset: 1px;
  }

  .sphinx-color-input {
    width: 26px;
    height: 24px;
    padding: 0;
    border: 1px solid #0A0A0A;
    background: #FFFFFF;
    cursor: pointer;
  }

  .sphinx-stepper {
    display: inline-flex;
    align-items: center;
    border: 1px solid #0A0A0A;
  }

  .sphinx-step-btn {
    width: 28px;
    height: 26px;
    border: none;
    background: #FFFFFF;
    color: #0A0A0A;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .sphinx-step-btn:hover {
    background: #0A0A0A;
    color: #FFFFFF;
  }

  .sphinx-step-val {
    min-width: 36px;
    text-align: center;
    font-size: 12px;
    font-weight: 800;
    border-left: 1px solid #0A0A0A;
    border-right: 1px solid #0A0A0A;
    line-height: 26px;
  }

  .sphinx-toggle-btn {
    height: 26px;
    padding: 0 10px;
    border: 1px solid #0A0A0A;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    background: #FFFFFF;
    color: #0A0A0A;
  }

  .sphinx-toggle-btn--on {
    background: #0A0A0A;
    color: #FFFFFF;
  }

  .sphinx-reset-btn {
    width: 100%;
    height: 30px;
    margin-top: 14px;
    background: #FFFFFF;
    color: #0A0A0A;
    border: 1px solid #0A0A0A;
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.05em;
    cursor: pointer;
    transition: background-color 0.12s ease, color 0.12s ease;
  }

  .sphinx-reset-btn:hover {
    background: #0A0A0A;
    color: #FFFFFF;
  }
`;
