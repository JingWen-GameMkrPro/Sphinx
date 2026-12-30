/**
 * Scoped Shadow DOM stylesheet implementing:
 *  - Structural layout from SPEC image.png (right-docked centered subtitle teleprompter)
 *  - Dark Mode Swiss Editorial Monochrome design language (adapted from SPEC image-1.png:
 *    deep #0A0A0A obsidian canvas, #FAFAFA high-contrast ink, crisp 1px rectangular borders,
 *    0px border-radius, uppercase micro-badges with geometric square dots, inverted white CTAs)
 */
export const SIDEBAR_STYLES = `
  :host {
    all: initial;
    font-family: 'Inter', 'Noto Sans JP', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif;
    color: #FAFAFA;
    color-scheme: dark;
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
    background: #0A0A0A;
    color: #FAFAFA;
    border-left: 1px solid #27272A;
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
    background: #121216;
    color: #FAFAFA;
    border: 1px solid #52525B;
    border-right: none;
    padding: 10px 14px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    box-shadow: -4px 4px 0px #000000;
    transition: transform 0.15s ease, background-color 0.15s ease, color 0.15s ease;
  }

  .sphinx-collapsed-tab:hover {
    background: #FAFAFA;
    color: #0A0A0A;
    border-color: #FAFAFA;
    transform: translateX(-2px);
  }

  /* Editorial Dark Header */
  .sphinx-header {
    height: 46px;
    min-height: 46px;
    padding: 0 16px;
    border-bottom: 1px solid #27272A;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #0A0A0A;
  }

  .sphinx-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .sphinx-logo-box {
    width: 22px;
    height: 22px;
    border: 1.5px solid #FAFAFA;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 800;
    line-height: 1;
    color: #FAFAFA;
    background: #0A0A0A;
  }

  .sphinx-brand-name {
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.05em;
    color: #FAFAFA;
  }

  .sphinx-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 1px solid #3F3F46;
    padding: 2px 7px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #E4E4E7;
    background: #121216;
  }

  .sphinx-badge-dot {
    width: 5px;
    height: 5px;
    background: #FAFAFA;
    display: inline-block;
  }

  .sphinx-header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .sphinx-icon-btn {
    background: #121216;
    color: #E4E4E7;
    border: 1px solid #3F3F46;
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
    transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }

  .sphinx-icon-btn:hover {
    background: #FAFAFA;
    color: #0A0A0A;
    border-color: #FAFAFA;
  }

  /* Centered Subtitle Stage */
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
    background: #141418;
  }

  .sphinx-slot--current {
    border-top: 1px solid rgba(250, 250, 250, 0.14);
    border-bottom: 1px solid rgba(250, 250, 250, 0.14);
    box-shadow: inset 3px 0 0 #FAFAFA;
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
    padding: 1px 6px;
    border: 1px solid #52525B;
    background: #141418;
    color: #FAFAFA;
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
    opacity: 0.88;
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
    background-color: rgba(250, 250, 250, 0.14);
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

  /* Dictionary Floating Card (Dark Swiss Editorial Sharp Style) */
  .sphinx-dict-card {
    position: fixed;
    z-index: 2147483646;
    width: 272px;
    background: #121216;
    color: #FAFAFA;
    border: 1px solid #71717A;
    box-shadow: 6px 6px 0px #000000;
    padding: 12px 14px;
    text-align: left;
    pointer-events: none;
  }

  .sphinx-dict-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    border-bottom: 1px solid #27272A;
    padding-bottom: 6px;
    margin-bottom: 7px;
  }

  .sphinx-dict-word {
    font-size: 16px;
    font-weight: 800;
    color: #FAFAFA;
  }

  .sphinx-dict-reading {
    font-size: 12px;
    font-weight: 600;
    color: #A1A1AA;
    margin-left: 6px;
  }

  .sphinx-dict-pos {
    font-size: 10px;
    font-weight: 700;
    border: 1px solid #52525B;
    background: #18181D;
    color: #E4E4E7;
    padding: 1px 5px;
    white-space: nowrap;
  }

  .sphinx-dict-meaning {
    font-size: 12.5px;
    line-height: 1.55;
    color: #E4E4E7;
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
    border: 1px solid #3F3F46;
    background: #121216;
    color: #E4E4E7;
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
    color: #FAFAFA;
    margin: 0 0 12px 0;
  }

  /* Signature motif from image-1.png inverted for Dark Mode */
  .sphinx-motif {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 14px;
  }

  .sphinx-motif-bar {
    width: 44px;
    height: 2px;
    background: #FAFAFA;
  }

  .sphinx-motif-square {
    width: 5px;
    height: 5px;
    border: 1px solid #FAFAFA;
    background: transparent;
  }

  .sphinx-empty-desc {
    font-size: 12.5px;
    line-height: 1.65;
    color: #A1A1AA;
    margin: 0;
  }

  /* Bottom-Right Settings Trigger */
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
    color: #71717A;
    font-variant-numeric: tabular-nums;
    background: rgba(10, 10, 10, 0.9);
    padding: 3px 6px;
  }

  .sphinx-settings-trigger {
    pointer-events: auto;
    height: 34px;
    padding: 0 14px;
    background: #FAFAFA;
    color: #0A0A0A;
    border: 1px solid #FAFAFA;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }

  .sphinx-settings-trigger:hover {
    background: #E4E4E7;
    border-color: #E4E4E7;
  }

  .sphinx-settings-trigger--active {
    background: #141418;
    color: #FAFAFA;
    border: 1px solid #FAFAFA;
    box-shadow: 3px 3px 0px #000000;
  }

  /* Settings Popover Window (Dark Mode) */
  .sphinx-settings-popover {
    position: absolute;
    right: 16px;
    bottom: 58px;
    width: calc(100% - 32px);
    max-width: 348px;
    max-height: calc(100% - 116px);
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #3F3F46 #121216;
    background: #121216;
    color: #FAFAFA;
    border: 1px solid #52525B;
    box-shadow: 8px 8px 0px #000000;
    padding: 16px;
    z-index: 40;
  }

  .sphinx-settings-popover::-webkit-scrollbar {
    width: 6px;
  }

  .sphinx-settings-popover::-webkit-scrollbar-track {
    background: #121216;
  }

  .sphinx-settings-popover::-webkit-scrollbar-thumb {
    background: #3F3F46;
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
    color: #FAFAFA;
    margin: 0 0 6px 0;
  }

  .sphinx-section {
    border-top: 1px solid #27272A;
    padding-top: 12px;
    margin-top: 12px;
  }

  .sphinx-section-title {
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #E4E4E7;
    margin: 0 0 10px 0;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .sphinx-section-title::before {
    content: '';
    width: 5px;
    height: 5px;
    background: #FAFAFA;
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
    color: #D4D4D8;
    white-space: nowrap;
  }

  .sphinx-select {
    flex: 1;
    max-width: 195px;
    height: 28px;
    border: 1px solid #3F3F46;
    background: #0A0A0A;
    color: #FAFAFA;
    font-size: 12px;
    font-weight: 600;
    padding: 0 8px;
    border-radius: 0;
    outline: none;
    cursor: pointer;
  }

  .sphinx-select:focus {
    border-color: #FAFAFA;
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
    accent-color: #FAFAFA;
    cursor: pointer;
    height: 4px;
  }

  .sphinx-value-box {
    min-width: 42px;
    text-align: right;
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: #FAFAFA;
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
    border: 1px solid #52525B;
    padding: 0;
    cursor: pointer;
    transition: transform 0.1s ease;
  }

  .sphinx-swatch:hover {
    transform: scale(1.12);
  }

  .sphinx-swatch--selected {
    outline: 2px solid #FAFAFA;
    outline-offset: 1px;
  }

  .sphinx-color-input {
    width: 26px;
    height: 24px;
    padding: 0;
    border: 1px solid #52525B;
    background: #0A0A0A;
    cursor: pointer;
  }

  .sphinx-stepper {
    display: inline-flex;
    align-items: center;
    border: 1px solid #3F3F46;
    background: #0A0A0A;
  }

  .sphinx-step-btn {
    width: 28px;
    height: 26px;
    border: none;
    background: #0A0A0A;
    color: #FAFAFA;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .sphinx-step-btn:hover {
    background: #FAFAFA;
    color: #0A0A0A;
  }

  .sphinx-step-val {
    min-width: 36px;
    text-align: center;
    font-size: 12px;
    font-weight: 800;
    color: #FAFAFA;
    border-left: 1px solid #3F3F46;
    border-right: 1px solid #3F3F46;
    line-height: 26px;
  }

  .sphinx-toggle-btn {
    height: 26px;
    padding: 0 10px;
    border: 1px solid #3F3F46;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    background: #0A0A0A;
    color: #A1A1AA;
  }

  .sphinx-toggle-btn--on {
    background: #FAFAFA;
    color: #0A0A0A;
    border-color: #FAFAFA;
  }

  .sphinx-reset-btn {
    width: 100%;
    height: 30px;
    margin-top: 14px;
    background: #0A0A0A;
    color: #E4E4E7;
    border: 1px solid #3F3F46;
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.05em;
    cursor: pointer;
    transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }

  .sphinx-reset-btn:hover {
    background: #FAFAFA;
    color: #0A0A0A;
    border-color: #FAFAFA;
  }
`;
