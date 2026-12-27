import type { Language } from '@al7bayb/shared';

export function buildRoomInviteUrl(code: string): string {
  const base = new URL('./', window.location.href);
  base.search = `?room=${encodeURIComponent(code)}`;
  base.hash = '';
  return base.toString();
}

export function buildShortRoomMessage(code: string, url: string, lang: Language): string {
  if (lang === 'ar') {
    return `${code}\n${url}`;
  }
  return `${code}\n${url}`;
}

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function shareOrCopyText(text: string, title?: string): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      // If user cancelled the native share sheet, don't overwrite clipboard silently
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'copied';
  }
}
