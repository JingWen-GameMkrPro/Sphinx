import { render as domRender } from 'preact';
import { describe, expect, it } from 'vitest';
import { PopupApp } from '../src/popup/index';

describe('Popup UI Minimal Specification Compliance', () => {
  it('retains ONLY "啟用 Sphinx" and "測試", removing all other settings', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    domRender(<PopupApp />, container);

    await new Promise((r) => setTimeout(r, 20));

    const text = container.textContent || '';
    expect(text).toContain('啟用 Sphinx');
    expect(text).toContain('測試');

    // Removed items must NOT appear in Popup
    expect(text).not.toContain('開啟互動式學習預覽室');
    expect(text).not.toContain('漢字平假名標註');
    expect(text).not.toContain('字幕視窗位置');

    const buttons = container.querySelectorAll('button');
    expect(buttons).toHaveLength(2);

    domRender(null, container);
    container.remove();
  });
});
