import { DEFAULT_SETTINGS } from '../types';

const STORAGE_KEY = 'sphinx_settings_v2_dark';

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get([STORAGE_KEY], (res) => {
    if (!res?.[STORAGE_KEY]) {
      chrome.storage.sync.set({ [STORAGE_KEY]: DEFAULT_SETTINGS });
    }
  });
});
