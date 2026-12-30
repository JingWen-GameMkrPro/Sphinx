import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadSettings, saveSettings } from '../core/storage';
import { DEFAULT_SETTINGS, type SphinxSettings } from '../types';

function PopupApp() {
  const [settings, setSettings] = useState<SphinxSettings>(DEFAULT_SETTINGS);
  const version =
    typeof chrome !== 'undefined' && chrome.runtime?.getManifest
      ? chrome.runtime.getManifest().version
      : '0.1.0';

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
    <div style={{ padding: '18px', borderTop: '3px solid #0A0A0A' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              width: '22px',
              height: '22px',
              border: '1.5px solid #0A0A0A',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '12px',
            }}
          >
            S
          </span>
          <span style={{ fontWeight: 800, fontSize: '14px', letterSpacing: '0.04em' }}>
            SPHINX
          </span>
        </div>
        <span
          style={{
            border: '1px solid #0A0A0A',
            padding: '2px 6px',
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.08em',
          }}
        >
          ▪ v{version}
        </span>
      </div>

      <h1
        style={{
          fontSize: '20px',
          fontWeight: 800,
          lineHeight: 1.2,
          letterSpacing: '-0.02em',
          margin: '0 0 10px 0',
        }}
      >
        串流影劇日文學習雙字幕助手
      </h1>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          marginBottom: '14px',
        }}
      >
        <span style={{ width: '40px', height: '2px', background: '#0A0A0A' }} />
        <span
          style={{
            width: '5px',
            height: '5px',
            border: '1px solid #0A0A0A',
          }}
        />
      </div>

      <p
        style={{
          fontSize: '12px',
          lineHeight: 1.6,
          color: '#525252',
          margin: '0 0 16px 0',
        }}
      >
        支援 <strong>Netflix</strong> 與 <strong>HBO Max</strong>。開啟影片播放頁後，右側將自動呈現雙語時間軸、漢字平假名與日中辭典。
      </p>

      <div
        style={{
          borderTop: '1px solid #E5E5E5',
          borderBottom: '1px solid #E5E5E5',
          padding: '12px 0',
          marginBottom: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '12.5px', fontWeight: 700 }}>啟用 Sphinx 側邊欄</span>
          <button
            type="button"
            onClick={() => update({ enabled: !settings.enabled })}
            style={{
              height: '26px',
              padding: '0 12px',
              border: '1px solid #0A0A0A',
              background: settings.enabled ? '#0A0A0A' : '#FFFFFF',
              color: settings.enabled ? '#FFFFFF' : '#0A0A0A',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {settings.enabled ? '啟用中 ON' : '已停用 OFF'}
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '12.5px', fontWeight: 700 }}>漢字平假名標註</span>
          <button
            type="button"
            onClick={() => update({ furiganaEnabled: !settings.furiganaEnabled })}
            style={{
              height: '26px',
              padding: '0 12px',
              border: '1px solid #0A0A0A',
              background: settings.furiganaEnabled ? '#0A0A0A' : '#FFFFFF',
              color: settings.furiganaEnabled ? '#FFFFFF' : '#0A0A0A',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {settings.furiganaEnabled ? '開啟 ON' : '關閉 OFF'}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={openDemoPreview}
        style={{
          width: '100%',
          height: '36px',
          background: '#0A0A0A',
          color: '#FFFFFF',
          border: '1px solid #0A0A0A',
          fontSize: '12px',
          fontWeight: 700,
          letterSpacing: '0.05em',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        <span>開啟互動式學習預覽室 →</span>
      </button>
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<PopupApp />, root);
}
