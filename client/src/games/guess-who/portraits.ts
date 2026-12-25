/// <reference types="vite/client" />
const portraitModules = import.meta.glob('../../assets/guess-who/*.webp', {
  eager: true,
  query: '?inline',
  import: 'default',
}) as Record<string, string>;

const PORTRAIT_MAP = new Map<string, string>();
for (const [path, url] of Object.entries(portraitModules)) {
  const match = path.match(/\/([^/]+)\.webp$/);
  if (match) {
    PORTRAIT_MAP.set(match[1], url);
  }
}

export function getPortraitUrl(characterId: string, fallback: string): string {
  return PORTRAIT_MAP.get(characterId) ?? fallback;
}
