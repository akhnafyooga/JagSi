'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { medicationLines, medicationTime } from './medicationSchedule';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const auth = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }).auth : null;
export const preview = process.env.NEXT_PUBLIC_JAGSI_PAIRING_PREVIEW === '1';
const storageKey = 'jagsi-preview-profile';
const changed = 'jagsi-profile-updated';
export const profileFields = ['wearer_relationship', 'wearer_address', 'health_notes', 'emergency_name', 'emergency_phone', 'medication_schedule'] as const;

export async function saveProfile(data: Record<string, string | boolean>) {
  if (typeof data.medication_schedule === 'string' && medicationLines(data.medication_schedule).some(line => !medicationTime(line))) {
    throw new Error('Awali setiap jadwal obat dengan jam WIB, misalnya 07:00.');
  }
  const session = auth ? await auth.getSession() : null;
  if (session?.error) throw session.error;
  if (auth && session?.data.session) {
    const result = await auth.updateUser({ data });
    if (result.error) throw result.error;
  } else if (preview) {
    localStorage.setItem(storageKey, JSON.stringify({ ...readPreview(), ...data }));
    window.dispatchEvent(new Event(changed));
  } else {
    throw new Error('Sign in to save your profile.');
  }
}

function readPreview(): Record<string, unknown> {
  if (!preview) return {};
  try { return JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {}; }
  catch { return {}; }
}

export function useProfileData() {
  const [state, setState] = useState<{ data: Record<string, unknown>; editable: boolean; ready: boolean }>({ data: {}, editable: false, ready: false });
  useEffect(() => {
    const local = () => ({ data: readPreview(), editable: preview, ready: true });
    const apply = (session: { user: { user_metadata: Record<string, unknown> } } | null) => {
      setState(session ? { data: session.user.user_metadata, editable: true, ready: true } : local());
    };
    const refresh = () => { if (auth) void auth.getSession().then(({ data }) => apply(data.session)); else apply(null); };
    const subscription = auth?.onAuthStateChange((_event, session) => apply(session)).data.subscription;
    if (!auth) apply(null);
    window.addEventListener(changed, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      subscription?.unsubscribe();
      window.removeEventListener(changed, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return state;
}

export function profileText(data: Record<string, unknown>, field: string) {
  return typeof data[field] === 'string' ? data[field].trim() : '';
}

export function readProfileFields(form: FormData) {
  return Object.fromEntries(profileFields.map(field => [field, String(form.get(field) ?? '').trim()]));
}
