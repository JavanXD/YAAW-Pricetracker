import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';

const EMAIL_KEY = 'yaaw_user_email';

export async function getStoredEmail(): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    const { value } = await Preferences.get({ key: EMAIL_KEY });
    return value && value.length > 0 ? value : null;
  }
  return localStorage.getItem(EMAIL_KEY);
}

export async function setStoredEmail(email: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.set({ key: EMAIL_KEY, value: email });
    return;
  }
  localStorage.setItem(EMAIL_KEY, email);
}

export async function clearStoredEmail(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.remove({ key: EMAIL_KEY });
    return;
  }
  localStorage.removeItem(EMAIL_KEY);
}