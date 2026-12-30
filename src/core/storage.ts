import { DEFAULT_SETTINGS, type SphinxSettings } from '../types';

const STORAGE_KEY = 'sphinx_settings_v2_dark';
const LEGACY_V1_KEY = 'sphinx_settings_v1';

const LEGACY_LIGHT_COLORS = new Set([
  '#0A0A0A',
  '#262626',
  '#404040',
  '#525252',
  '#FFE4F2',
  '#F4F4F5',
  '#FEF9C3',
  '#DCFCE7',
  '#E0F2FE',
]);

function migrateFromLegacyLightSettings(
  legacy: Partial<SphinxSettings>
): SphinxSettings {
  const merged: SphinxSettings = { ...DEFAULT_SETTINGS, ...legacy };

  if (!legacy.mainColor || LEGACY_LIGHT_COLORS.has(legacy.mainColor.toUpperCase())) {
    merged.mainColor = DEFAULT_SETTINGS.mainColor;
  }
  if (!legacy.subColor || LEGACY_LIGHT_COLORS.has(legacy.subColor.toUpperCase())) {
    merged.subColor = DEFAULT_SETTINGS.subColor;
  }
  if (!legacy.otherColor || LEGACY_LIGHT_COLORS.has(legacy.otherColor.toUpperCase())) {
    merged.otherColor = DEFAULT_SETTINGS.otherColor;
  }
  if (
    !legacy.currentBgColor ||
    LEGACY_LIGHT_COLORS.has(legacy.currentBgColor.toUpperCase())
  ) {
    merged.currentBgColor = DEFAULT_SETTINGS.currentBgColor;
  }

  return merged;
}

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
      chrome.storage.sync.get([STORAGE_KEY, LEGACY_V1_KEY], (result) => {
        const stored = result?.[STORAGE_KEY];
        if (stored && typeof stored === 'object') {
          resolve({ ...DEFAULT_SETTINGS, ...(stored as Partial<SphinxSettings>) });
          return;
        }
        const legacy = result?.[LEGACY_V1_KEY];
        if (legacy && typeof legacy === 'object') {
          const migrated = migrateFromLegacyLightSettings(
            legacy as Partial<SphinxSettings>
          );
          chrome.storage.sync.set({ [STORAGE_KEY]: migrated });
          resolve(migrated);
          return;
        }
        resolve({ ...DEFAULT_SETTINGS });
      });
    });
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<SphinxSettings>) };
    }
    const legacyRaw = localStorage.getItem(LEGACY_V1_KEY);
    if (legacyRaw) {
      const migrated = migrateFromLegacyLightSettings(
        JSON.parse(legacyRaw) as Partial<SphinxSettings>
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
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
