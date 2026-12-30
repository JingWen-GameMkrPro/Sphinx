import { DEFAULT_SETTINGS, type SphinxSettings } from '../types';

const STORAGE_KEY = 'sphinx_settings_v1';

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    Boolean(chrome.storage) &&
    Boolean(chrome.storage.sync)
  );
}

export async function loadSettings(): Promise<SphinxSettings> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.sync.get([STORAGE_KEY], (result) => {
        const stored = result?.[STORAGE_KEY];
        if (stored && typeof stored === 'object') {
          resolve({ ...DEFAULT_SETTINGS, ...(stored as Partial<SphinxSettings>) });
        } else {
          resolve({ ...DEFAULT_SETTINGS });
        }
      });
    });
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<SphinxSettings>) };
    }
  } catch {
    // ignore localStorage errors
  }

  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(next: SphinxSettings): Promise<void> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.sync.set({ [STORAGE_KEY]: next }, () => resolve());
    });
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(
      new CustomEvent('sphinx:local-settings-changed', { detail: next })
    );
  } catch {
    // ignore
  }
}

export function subscribeSettings(
  listener: (settings: SphinxSettings) => void
): () => void {
  if (hasChromeStorage()) {
    const handler = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName === 'sync' && changes[STORAGE_KEY]?.newValue) {
        listener({
          ...DEFAULT_SETTINGS,
          ...(changes[STORAGE_KEY].newValue as Partial<SphinxSettings>),
        });
      }
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }

  const localHandler = (e: Event) => {
    const detail = (e as CustomEvent<SphinxSettings>).detail;
    if (detail) listener({ ...DEFAULT_SETTINGS, ...detail });
  };
  window.addEventListener('sphinx:local-settings-changed', localHandler);
  return () => window.removeEventListener('sphinx:local-settings-changed', localHandler);
}
