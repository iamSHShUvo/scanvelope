export interface Recipient {
  name: string;
  email: string;
}

export interface Settings {
  recipients: Recipient[];
  docTypeId: string;
  pageSize: 'a4' | 'letter' | 'fit';
  senderName: string;
}

const KEY = 'scanvelope:settings:v1';

export const DEFAULT_SETTINGS: Settings = {
  recipients: [],
  docTypeId: 'recommendation',
  pageSize: 'a4',
  senderName: ''
};

/** Settings live only in this browser. Scans are never persisted. */
export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage may be unavailable (private mode); the app still works */
  }
}

export function upsertRecipient(list: Recipient[], r: Recipient): Recipient[] {
  const email = r.email.trim().toLowerCase();
  const rest = list.filter((x) => x.email.toLowerCase() !== email);
  return [{ name: r.name.trim(), email }, ...rest].slice(0, 20);
}
