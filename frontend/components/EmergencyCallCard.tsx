'use client';

import Link from 'next/link';

import { useCaregiverProfile } from '@/lib/useCaregiverProfile';
import { whatsappLink } from '@/lib/whatsapp';

import { Icon } from './Icon';

/** 119 plus the emergency contact saved in Profil, reached over WhatsApp. */
export function EmergencyCallCard() {
  const profile = useCaregiverProfile();
  const wearer = profile.wearerName ?? 'pemakai JagSi';
  const whatsapp = whatsappLink(profile.emergencyPhone,
    `[JagSi] Darurat: mohon segera cek keadaan ${wearer}.`);

  return (
    <section className="ungu-panel ungu-emergency-call">
      <h2>Panggilan darurat</h2>
      <p className="text-sm text-on-surface-variant">Hubungi pengasuh lewat WhatsApp atau layanan darurat lewat telepon.</p>
      {whatsapp ? (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="ungu-action ungu-whatsapp">
          <Icon name="chat" filled className="text-[20px]" /> WhatsApp {profile.emergencyName || 'pengasuh'}
        </a>
      ) : (
        <Link href="/profil" className="ungu-action">
          <Icon name="person_add" className="text-[20px]" /> Tambahkan nomor WhatsApp pengasuh
        </Link>
      )}
      <a href="tel:119" className="ungu-action text-error" aria-label="Panggil darurat">
        <Icon name="call" filled className="text-[20px]" /> Panggil 119
      </a>
    </section>
  );
}
