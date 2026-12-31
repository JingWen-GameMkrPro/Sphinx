/**
 * Scoped Shadow DOM stylesheet implementing:
 *  - Triple layout modes: Right Sidebar (`right`), Bottom Panel (`bottom`), & Translucent Floating Overlay (`floating`)
 *  - Non-occluding floating Settings Panel (positioned outside the subtitle panel + draggable)
 *  - Missing subtitle language warning banners & quick-switch pills
 *  - Dark Mode Swiss Editorial Monochrome design language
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

  /* === Main Subtitle Container === */
  .sphinx-sidebar {
    position: fixed;
    background: #0A0A0A;
    color: #FAFAFA;
    display: flex;
    flex-direction: column;
    z-index: 2147483640;
    user-select: none;
    overflow: hidden;
  }

  .sphinx-sidebar--right {
    top: 0;
    right: 0;
    bottom: 0;
    width: var(--sphinx-width, 380px);
    height: 100vh;
    border-left: 1px solid #27272A;
  }

  .sphinx-sidebar--bottom {
    left: 0;
    right: 0;
    bottom: 0;
    width: 100vw;
    height: var(--sphinx-height, 260px);
    border-top: 1px solid #27272A;
  }

  /* Translucent Floating Overlay Mode:
     Pure distraction-free cinema overlay — NO header, NO borders, NO frame lines,
     ONLY subtitles + semi-transparent settings button */
  .sphinx-sidebar--floating {
    width: var(--sphinx-float-w, 640px);
    height: var(--sphinx-float-h, 240px);
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    background: rgba(10, 10, 10, var(--sphinx-float-alpha, 0.45));
    border: none;
    box-shadow: none;
    cursor: grab;
  }

  .sphinx-sidebar--floating:active {
    cursor: grabbing;
  }

  .sphinx-sidebar--floating-default-pos {
    left: 50%;
    bottom: 72px;
    transform: translateX(-50%);
  }

  /* Edge Drag-to-Resize Handles */
  .sphinx-resize-handle {
    position: absolute;
    z-index: 35;
    background: transparent;
    transition: background-color 0.14s ease;
  }

  .sphinx-resize-handle:hover,
  .sphinx-resize-handle--active {
    background: rgba(250, 250, 250, 0.35);
  }

  .sphinx-resize-handle--left {
    top: 0;
    left: 0;
    bottom: 0;
    width: 5px;
    cursor: ew-resize;
  }

  .sphinx-resize-handle--right {
    top: 0;
    right: 0;
    bottom: 0;
    width: 5px;
    cursor: ew-resize;
  }

  .sphinx-resize-handle--top {
    top: 0;
    left: 0;
    right: 0;
    height: 5px;
    cursor: ns-resize;
  }

  .sphinx-resize-handle--bottom-left {
    left: 0;
    bottom: 0;
    right: 110px;
    height: 5px;
    cursor: ns-resize;
  }

  /* Collapsed Expand Tabs */
  .sphinx-collapsed-tab {
    position: fixed;
    z-index: 2147483640;
    background: #121216;
    color: #FAFAFA;
    border: 1px solid #52525B;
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

  .sphinx-collapsed-tab--right {
    right: 0;
    bottom: 24px;
    border-right: none;
  }

  .sphinx-collapsed-tab--right:hover {
    background: #FAFAFA;
    color: #0A0A0A;
    border-color: #FAFAFA;
    transform: translateX(-2px);
  }

  .sphinx-collapsed-tab--bottom {
    right: 24px;
    bottom: 0;
    border-bottom: none;
    box-shadow: 0px -4px 0px #000000;
  }

  .sphinx-collapsed-tab--bottom:hover {
    background: #FAFAFA;
    color: #0A0A0A;
    border-color: #FAFAFA;
    transform: translateY(-2px);
  }

  .sphinx-collapsed-tab--floating {
    right: 24px;
    bottom: 24px;
    box-shadow: 4px 4px 0px #000000;
  }

  .sphinx-collapsed-tab--floating:hover {
    background: #FAFAFA;
    color: #0A0A0A;
    border-color: #FAFAFA;
    transform: translateY(-2px);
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

  .sphinx-sidebar--bottom .sphinx-header {
    height: 36px;
    min-height: 36px;
    padding: 0 16px;
  }

  .sphinx-sidebar--floating .sphinx-header {
    height: 34px;
    min-height: 34px;
    padding: 0 14px;
    background: rgba(10, 10, 10, min(0.95, calc(var(--sphinx-float-alpha, 0.72) + 0.12)));
    border-bottom: 1px solid rgba(250, 250, 250, 0.14);
    cursor: grab;
  }

  .sphinx-sidebar--floating .sphinx-header:active {
    cursor: grabbing;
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

  .sphinx-sidebar--floating .sphinx-logo-box {
    width: 19px;
    height: 19px;
    font-size: 11px;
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

  /* Missing Sub-Language Warning Strip */
  .sphinx-lang-warning {
    padding: 8px 14px;
    background: rgba(24, 24, 29, 0.96);
    border-bottom: 1px solid #52525B;
    border-left: 3px solid #FDE047;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 11.5px;
    line-height: 1.45;
    color: #F4F4F5;
    z-index: 20;
  }

  .sphinx-sidebar--floating .sphinx-lang-warning {
    border: none;
    background: transparent;
    justify-content: center;
    padding: 6px 12px 0 12px;
  }

  .sphinx-sidebar--floating .sphinx-quick-pill {
    border: none;
    background: rgba(250, 250, 250, 0.14);
  }

  .sphinx-lang-warning-text {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
  }

  .sphinx-lang-warning-dot {
    width: 6px;
    height: 6px;
    background: #FDE047;
    display: inline-block;
    flex-shrink: 0;
  }

  .sphinx-quick-pills {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .sphinx-quick-pill {
    background: #121216;
    color: #FAFAFA;
    border: 1px solid #52525B;
    padding: 2px 8px;
    font-size: 10.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }

  .sphinx-quick-pill:hover {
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
    overflow: hidden;
  }

  .sphinx-slots-scroll {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    scrollbar-width: thin;
    scrollbar-color: #27272A transparent;
    padding: 12px 0 60px 0;
  }

  .sphinx-sidebar--bottom .sphinx-slots-scroll,
  .sphinx-sidebar--floating .sphinx-slots-scroll {
    padding: 6px 0 12px 0;
  }

  .sphinx-slots-scroll::-webkit-scrollbar {
    width: 5px;
  }

  .sphinx-slots-scroll::-webkit-scrollbar-track {
    background: transparent;
  }

  .sphinx-slots-scroll::-webkit-scrollbar-thumb {
    background: #3F3F46;
  }

  .sphinx-slots-inner {
    width: 100%;
    margin: auto 0;
    display: flex;
    flex-direction: column;
    align-items: stretch;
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
    will-change: transform, opacity;
    min-height: 76px;
  }

  .sphinx-slot--animated .sphinx-main-line,
  .sphinx-slot--animated .sphinx-sub-line,
  .sphinx-slot--animated .sphinx-other-sub-line {
    transition: color 0.26s ease;
  }

  .sphinx-sidebar--bottom .sphinx-slot {
    padding: 6px 128px;
    min-height: 44px;
  }

  .sphinx-sidebar--floating .sphinx-slot {
    padding: 6px 104px;
    min-height: 42px;
  }

  .sphinx-slot--clickable {
    cursor: pointer;
  }

  .sphinx-slot--other.sphinx-slot--clickable:hover {
    background: rgba(250, 250, 250, 0.05);
  }

  .sphinx-slot--current {
    border-top: 1px solid rgba(250, 250, 250, 0.14);
    border-bottom: 1px solid rgba(250, 250, 250, 0.14);
    box-shadow: inset 3px 0 0 #FAFAFA;
    padding: 18px 22px;
  }

  .sphinx-sidebar--bottom .sphinx-slot--current {
    padding: 10px 128px;
  }

  .sphinx-sidebar--floating .sphinx-slot--current {
    padding: 9px 84px;
    border-top: none;
    border-bottom: none;
    box-shadow: none;
  }

  .sphinx-sidebar--floating .sphinx-slot {
    padding: 5px 84px;
    min-height: 38px;
  }

  .sphinx-sidebar--floating .sphinx-time-pill {
    display: none;
  }

  .sphinx-slot--empty {
    pointer-events: none;
    opacity: 0;
  }

  .sphinx-sidebar--bottom .sphinx-slot--empty,
  .sphinx-sidebar--floating .sphinx-slot--empty {
    min-height: 18px;
    padding: 2px 0;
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

  .sphinx-sidebar--bottom .sphinx-main-line,
  .sphinx-sidebar--floating .sphinx-main-line {
    line-height: 1.85;
  }

  /* High-contrast text shadow in Floating Mode so subtitles stay legible even at low background opacity */
  .sphinx-sidebar--floating .sphinx-main-line,
  .sphinx-sidebar--floating .sphinx-sub-line,
  .sphinx-sidebar--floating .sphinx-other-sub-line {
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.92), 0 0 2px rgba(0, 0, 0, 0.8);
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

  /* Empty / Missing-Language Notice State */
  .sphinx-empty-state {
    padding: 28px 28px;
    text-align: left;
    max-width: 560px;
    margin: auto;
  }

  .sphinx-sidebar--bottom .sphinx-empty-state,
  .sphinx-sidebar--floating .sphinx-empty-state {
    padding: 14px 24px;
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
    margin-bottom: 10px;
  }

  .sphinx-empty-tag--warn {
    border-color: #FDE047;
    color: #FDE047;
  }

  .sphinx-empty-title {
    font-size: 19px;
    font-weight: 800;
    line-height: 1.25;
    letter-spacing: -0.02em;
    color: #FAFAFA;
    margin: 0 0 10px 0;
  }

  /* Signature motif from image-1.png inverted for Dark Mode */
  .sphinx-motif {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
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
    margin: 0 0 12px 0;
  }

  /* Bottom-Right Settings Trigger */
  .sphinx-footer-bar {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
    z-index: 25;
  }

  .sphinx-sidebar--floating .sphinx-footer-bar {
    left: auto;
    right: 10px;
    bottom: 10px;
    justify-content: flex-end;
  }

  /* Semi-transparent borderless Settings button in Floating Mode */
  .sphinx-sidebar--floating .sphinx-settings-trigger {
    height: 28px;
    padding: 0 10px;
    background: rgba(20, 20, 24, 0.42);
    color: rgba(250, 250, 250, 0.72);
    border: none;
    box-shadow: none;
    font-size: 11px;
    font-weight: 600;
    opacity: 0.72;
    transition: opacity 0.15s ease, background-color 0.15s ease, color 0.15s ease;
  }

  .sphinx-sidebar--floating .sphinx-settings-trigger:hover,
  .sphinx-sidebar--floating .sphinx-settings-trigger--active {
    opacity: 1;
    background: rgba(20, 20, 24, 0.82);
    color: #FAFAFA;
    border: none;
    box-shadow: none;
  }

  .sphinx-progress-meta {
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    color: #A1A1AA;
    font-variant-numeric: tabular-nums;
    background: rgba(10, 10, 10, 0.72);
    padding: 3px 6px;
  }

  .sphinx-settings-trigger {
    pointer-events: auto;
    height: 32px;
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

  /* === Non-Occluding Floating Settings Window === */
  .sphinx-settings-popover {
    position: fixed;
    width: 348px;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #3F3F46 #121216;
    background: #121216;
    color: #FAFAFA;
    border: 1px solid #52525B;
    box-shadow: 8px 8px 0px #000000;
    padding: 16px;
    z-index: 2147483645;
  }

  .sphinx-settings-popover--for-right {
    right: calc(var(--sphinx-width, 380px) + 16px);
    bottom: 16px;
    max-width: calc(100vw - var(--sphinx-width, 380px) - 32px);
    max-height: calc(100vh - 32px);
  }

  .sphinx-settings-popover--for-bottom {
    right: 16px;
    bottom: calc(var(--sphinx-height, 260px) + 16px);
    max-width: calc(100vw - 32px);
    max-height: calc(100vh - var(--sphinx-height, 260px) - 32px);
  }

  .sphinx-settings-popover--for-floating {
    top: 20px;
    right: 20px;
    max-width: calc(100vw - 40px);
    max-height: calc(100vh - 40px);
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
    cursor: grab;
    user-select: none;
  }

  .sphinx-settings-header:active {
    cursor: grabbing;
  }

  .sphinx-settings-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
  }

  .sphinx-settings-title {
    font-size: 15px;
    font-weight: 800;
    letter-spacing: -0.01em;
    color: #FAFAFA;
    margin: 0;
  }

  .sphinx-drag-hint {
    font-size: 10px;
    font-weight: 600;
    color: #71717A;
    letter-spacing: 0.04em;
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

  .sphinx-inline-alert {
    margin: -3px 0 9px 0;
    padding: 5px 8px;
    border: 1px solid rgba(253, 224, 71, 0.45);
    border-left: 2.5px solid #FDE047;
    background: rgba(253, 224, 71, 0.07);
    color: #FEF08A;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
  }

  .sphinx-label {
    font-size: 12px;
    font-weight: 600;
    color: #D4D4D8;
    white-space: nowrap;
  }

  .sphinx-segmented {
    display: inline-flex;
    border: 1px solid #3F3F46;
    background: #0A0A0A;
  }

  .sphinx-seg-btn {
    height: 26px;
    padding: 0 10px;
    border: none;
    background: #0A0A0A;
    color: #A1A1AA;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.12s ease, color 0.12s ease;
  }

  .sphinx-seg-btn + .sphinx-seg-btn {
    border-left: 1px solid #3F3F46;
  }

  .sphinx-seg-btn--active {
    background: #FAFAFA;
    color: #0A0A0A;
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
