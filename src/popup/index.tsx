import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadSettings, saveSettings } from '../core/storage';
import { DEFAULT_SETTINGS, type SphinxSettings } from '../types';

export function PopupApp() {
  const [settings, setSettings] = useState<SphinxSettings>(DEFAULT_SETTINGS);
  const version =
    typeof chrome !== 'undefined' && chrome.runtime?.getManifest
      ? chrome.runtime.getManifest().version
      : '0.3.0';

  useEffect(() => {
    void loadSettings().then(setSettings);
  }, []);

  const update = (patch: Partial<SphinxSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveSettings(next);
  };

  const openDemoPreview = () => {
    const url =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL('demo.html')
        : 'demo.html';
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      chrome.tabs.create({ url });
    } else {
      window.open(url, '_blank');
    }
  };

  return (
    <div
      style={{
        padding: '16px 18px',
        background: '#0A0A0A',
        color: '#FAFAFA',
        borderTop: '2px solid #FAFAFA',
      }}
    >
      {/* Minimal Brand Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '12px',
          borderBottom: '1px solid #27272A',
          marginBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              width: '22px',
              height: '22px',
              border: '1.5px solid #FAFAFA',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '12px',
              color: '#FAFAFA',
            }}
          >
            S
          </span>
          <span
            style={{
              fontWeight: 800,
              fontSize: '14px',
              letterSpacing: '0.05em',
            }}
          >
            SPHINX
          </span>
        </div>
        <span
          style={{
            border: '1px solid #3F3F46',
            background: '#121216',
            color: '#E4E4E7',
            padding: '2px 6px',
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.08em',
          }}
        >
          ▪ v{version}
        </span>
      </div>

      {/* 1. 啟用 Sphinx */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '14px',
        }}
      >
        <span style={{ fontSize: '13px', fontWeight: 700, color: '#FAFAFA' }}>
          啟用 Sphinx
        </span>
        <button
          type="button"
          aria-label="啟用 Sphinx"
          onClick={() => update({ enabled: !settings.enabled })}
          style={{
            height: '28px',
            padding: '0 14px',
            border: settings.enabled
              ? '1px solid #FAFAFA'
              : '1px solid #3F3F46',
            background: settings.enabled ? '#FAFAFA' : '#121216',
            color: settings.enabled ? '#0A0A0A' : '#A1A1AA',
            fontSize: '11px',
            fontWeight: 800,
            letterSpacing: '0.04em',
            cursor: 'pointer',
          }}
        >
          {settings.enabled ? '啟用中 ON' : '已停用 OFF'}
        </button>
      </div>

      {/* 2. 測試 */}
      <button
        type="button"
        className="sphinx-popup-test-btn"
        onClick={openDemoPreview}
        style={{
          width: '100%',
          height: '34px',
          background: '#121216',
          color: '#FAFAFA',
          border: '1px solid #52525B',
          fontSize: '12px',
          fontWeight: 800,
          letterSpacing: '0.06em',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
        }}
      >
        <span>測試</span>
      </button>
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<PopupApp />, root);
}
