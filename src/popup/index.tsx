import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadSettings, saveSettings } from '../core/storage';
import { DEFAULT_SETTINGS, type SphinxSettings } from '../types';

function PopupApp() {
  const [settings, setSettings] = useState<SphinxSettings>(DEFAULT_SETTINGS);
  const version =
    typeof chrome !== 'undefined' && chrome.runtime?.getManifest
      ? chrome.runtime.getManifest().version
      : '0.1.1';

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
        padding: '18px',
        background: '#0A0A0A',
        color: '#FAFAFA',
        borderTop: '2px solid #FAFAFA',
      }}
    >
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

      <h1
        style={{
          fontSize: '20px',
          fontWeight: 800,
          lineHeight: 1.2,
          letterSpacing: '-0.02em',
          margin: '0 0 10px 0',
          color: '#FAFAFA',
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
        <span style={{ width: '40px', height: '2px', background: '#FAFAFA' }} />
        <span
          style={{
            width: '5px',
            height: '5px',
            border: '1px solid #FAFAFA',
          }}
        />
      </div>

      <p
        style={{
          fontSize: '12px',
          lineHeight: 1.6,
          color: '#A1A1AA',
          margin: '0 0 16px 0',
        }}
      >
        支援 <strong style={{ color: '#FAFAFA' }}>Netflix</strong> 與{' '}
        <strong style={{ color: '#FAFAFA' }}>HBO Max</strong>
        。開啟影片播放頁後，右側將自動呈現深色雙語時間軸、漢字平假名與日中辭典。
      </p>

      <div
        style={{
          borderTop: '1px solid #27272A',
          borderBottom: '1px solid #27272A',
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
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#E4E4E7' }}>
            啟用 Sphinx 側邊欄
          </span>
          <button
            type="button"
            onClick={() => update({ enabled: !settings.enabled })}
            style={{
              height: '26px',
              padding: '0 12px',
              border: settings.enabled ? '1px solid #FAFAFA' : '1px solid #3F3F46',
              background: settings.enabled ? '#FAFAFA' : '#121216',
              color: settings.enabled ? '#0A0A0A' : '#A1A1AA',
              fontSize: '11px',
              fontWeight: 800,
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
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#E4E4E7' }}>
            字幕視窗位置
          </span>
          <div style={{ display: 'inline-flex', border: '1px solid #3F3F46' }}>
            <button
              type="button"
              onClick={() => update({ dockPosition: 'right' })}
              style={{
                height: '26px',
                padding: '0 10px',
                border: 'none',
                background:
                  settings.dockPosition !== 'bottom' ? '#FAFAFA' : '#121216',
                color:
                  settings.dockPosition !== 'bottom' ? '#0A0A0A' : '#A1A1AA',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              側邊
            </button>
            <button
              type="button"
              onClick={() => update({ dockPosition: 'bottom' })}
              style={{
                height: '26px',
                padding: '0 10px',
                border: 'none',
                borderLeft: '1px solid #3F3F46',
                background:
                  settings.dockPosition === 'bottom' ? '#FAFAFA' : '#121216',
                color:
                  settings.dockPosition === 'bottom' ? '#0A0A0A' : '#A1A1AA',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              下方
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#E4E4E7' }}>
            漢字平假名標註
          </span>
          <button
            type="button"
            onClick={() => update({ furiganaEnabled: !settings.furiganaEnabled })}
            style={{
              height: '26px',
              padding: '0 12px',
              border: settings.furiganaEnabled
                ? '1px solid #FAFAFA'
                : '1px solid #3F3F46',
              background: settings.furiganaEnabled ? '#FAFAFA' : '#121216',
              color: settings.furiganaEnabled ? '#0A0A0A' : '#A1A1AA',
              fontSize: '11px',
              fontWeight: 800,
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
          background: '#FAFAFA',
          color: '#0A0A0A',
          border: '1px solid #FAFAFA',
          fontSize: '12px',
          fontWeight: 800,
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
