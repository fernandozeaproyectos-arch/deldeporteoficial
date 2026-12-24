// Interpreta enlaces de vídeo igual que la web (src/lib/dispatch-media.ts del portal):
// solo reproductores oficiales de YouTube y TikTok, o archivos propios de DelDeporte.
import { SITE } from './api';

export type VideoSource =
  | { kind: 'file'; uri: string }
  | { kind: 'embed'; name: 'YouTube' | 'TikTok'; uri: string; page: string; vertical: boolean }
  | { kind: 'external'; name: string; page: string };

export function videoSource(raw: string | null | undefined): VideoSource | null {
  if (!raw) return null;
  if (/^\/api\/public\/media\/[0-9a-f-]{36}$/.test(raw)) return { kind: 'file', uri: SITE + raw };
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^(www|m)\./, '');
  const path = url.pathname.replace(/\/$/, '');
  if (host === 'youtube.com' || host === 'youtu.be') {
    const id =
      host === 'youtu.be'
        ? path.slice(1)
        : path === '/watch'
          ? url.searchParams.get('v')
          : path.match(/^\/(?:shorts|live|embed)\/([\w-]+)$/)?.[1];
    if (!id || !/^[-\w]{11}$/.test(id)) return null;
    const vertical = path.startsWith('/shorts/');
    return {
      kind: 'embed',
      name: 'YouTube',
      vertical,
      page: 'https://www.youtube.com/' + (vertical ? 'shorts/' : 'watch?v=') + id,
      uri: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&autoplay=1&rel=0`,
    };
  }
  if (host === 'tiktok.com') {
    const m = path.match(/^\/@[\w.]+\/(?:video\/(\d+)|live)$/);
    if (!m) return null;
    if (!m[1]) return { kind: 'external', name: 'TikTok LIVE', page: 'https://www.tiktok.com' + path };
    return {
      kind: 'embed',
      name: 'TikTok',
      vertical: true,
      page: 'https://www.tiktok.com' + path,
      uri: `https://www.tiktok.com/player/v1/${m[1]}?autoplay=1&rel=0`,
    };
  }
  return null;
}
