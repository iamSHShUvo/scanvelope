import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../src/core/storage';

describe('settings storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores and loads settings with the ScanVelope key', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value)
    });

    const settings = { ...DEFAULT_SETTINGS, senderName: 'Ada' };
    saveSettings(settings);

    expect(values.get('scanvelope:settings:v1')).toBe(JSON.stringify(settings));
    expect(loadSettings()).toEqual(settings);
  });
});
