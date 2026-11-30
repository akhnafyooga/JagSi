'use client';

import Link from 'next/link';

import { formatTimestamp, type ApiAlert } from '@/lib/api';
import { describeAlert } from '@/lib/realtime';
import { whatsappLink } from '@/lib/whatsapp';

import { Icon } from './Icon';

interface EmergencyAlertOverlayProps {
  alert: ApiAlert;
  /** How many other alerts are also waiting. */
  others: number;
  elderName: string;
  /** The emergency contact saved in Profil, reached over WhatsApp. */
  contact?: { name: string | null; phone: string | null };
  pending: boolean;
  ringing: boolean;
  failure?: boolean;
  onAcknowledge(alertId: string): void;
  onMute(): void;
}

const VITAL_LABELS: Array<[string, string, string]> = [
  ['heart_rate', 'Detak jantung', 'bpm'],
  ['spo2', 'SpO₂', '%'],
  ['body_temperature', 'Suhu', '°C'],
];

/**
 * Full-screen emergency screen (issue #13).
 *
 * It covers whatever page the caregiver is on and stays until someone presses
 * "Saya tangani". Muting stops the sound only; the screen itself cannot be
 * closed without an acknowledgement, because a dismissed fall alert that nobody
 * handled is the failure this whole feature exists to prevent.
 */
export function EmergencyAlertOverlay({
  alert,
  others,
  elderName,
  contact,
  pending,
  ringing,
  failure,
  onAcknowledge,
  onMute,
}: EmergencyAlertOverlayProps) {
  const copy = describeAlert(alert, elderName);
  const vitals = alert.vitals ?? {};
  const shownVitals = VITAL_LABELS.filter(([key]) => typeof vitals[key] === 'number');

  const sos = alert.alert_type === 'manual_sos';
  const word = sos ? 'SOS' : 'JATUH';
  const whatsapp = whatsappLink(contact?.phone,
    `[JagSi] ${copy.title} (${formatTimestamp(alert.received_at)}). Mohon segera cek keadaan ${elderName}.`);

  return (
    <div className="sos-screen">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="emergency-title"
        aria-describedby="emergency-body"
        className="sos-screen-inner"
      >
        <p className="sos-time"><Icon name="warning" filled /><time dateTime={alert.received_at}>{formatTimestamp(alert.received_at)}</time></p>
        <p className="sos-word" data-long={!sos} aria-hidden="true">{word}</p>
        <h2 id="emergency-title">{copy.title}</h2>
        <p id="emergency-body">{copy.body}</p>

        {shownVitals.length > 0 ? (
          <dl className="sos-vitals">
            {shownVitals.map(([key, label, unit]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{vitals[key]}<small>{unit}</small></dd>
              </div>
            ))}
          </dl>
        ) : null}

        {others > 0 ? <p className="text-sm font-semibold">+{others} peringatan lain menunggu</p> : null}
        {failure && <p role="status" className="text-sm font-semibold">Konfirmasi belum terkirim. Coba lagi.</p>}

        <div className="sos-actions">
          <button type="button" onClick={() => onAcknowledge(alert.alert_id)} disabled={pending}>
            <Icon name="check_circle" filled className="text-[24px]" />
            {pending ? 'Mengirim konfirmasi…' : 'Saya tangani'}
          </button>
          {whatsapp ? (
            <a className="sos-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">
              <Icon name="chat" filled className="text-[22px]" />
              WhatsApp {contact?.name || 'pengasuh'}
            </a>
          ) : (
            <Link className="sos-whatsapp" href="/profil">
              <Icon name="person_add" className="text-[22px]" />
              Tambahkan nomor WhatsApp pengasuh
            </Link>
          )}
          <div className="sos-actions-row">
            <a href="tel:119"><Icon name="call" className="text-[20px]" />Panggil 119</a>
            <button type="button" onClick={onMute} disabled={!ringing}>
              <Icon name={ringing ? 'volume_off' : 'notifications_off'} className="text-[20px]" />
              {ringing ? 'Matikan suara' : 'Suara mati'}
            </button>
          </div>
          <Link href="/darurat">Lihat semua peringatan</Link>
        </div>
      </div>
    </div>
  );
}
