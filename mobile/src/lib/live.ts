// Directos desde la app: la web entrega a dónde emitir (Restream del corresponsal).
import { SITE } from '@/lib/api';
import { supabase } from '@/lib/auth';

export type Ingest = {
  perfil: string;
  nombre: string;
  cuenta: number;
  rtmpUrl: string;
  streamKey: string;
  pagina: string;
  chats: { label: string; url: string }[];
};

async function call<T>(method: 'GET' | 'POST', cuenta = 1): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Inicia sesión para emitir.');
  let res: Response;
  try {
    res = await fetch(`${SITE}/api/app/directo?cuenta=${cuenta}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
  } catch {
    throw new Error('Sin conexión con DelDeporte.');
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof j?.error === 'string' ? j.error : `Error ${res.status}`);
  return j as T;
}

export const getIngest = (cuenta = 1) => call<Ingest>('GET', cuenta);
export const checkLive = () => call<{ enDirecto: boolean; titulo: string | null }>('POST');
