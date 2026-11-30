'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useLiveVitals } from '@/lib/useLiveVitals';
import { useEmergencyAlertContext } from '@/components/EmergencyAlertsProvider';
import { Icon } from '@/components/Icon';
import { McuResults } from '@/components/McuResults';
import { MedicationNotificationSettings } from '@/components/MedicationReminders';
import { TopAppBar } from '@/components/TopAppBar';
import { ProfileFields } from '@/components/ProfileFields';
import { profileText, readProfileFields, saveProfile, useProfileData } from '@/lib/profileStore';
import { medicationLines, medicationTime } from '@/lib/medicationSchedule';

const sensors = [
  { id: 'Sensor Detak Jantung', icon: 'favorite', metric: 'heart-rate' },
  { id: 'Sensor SpO₂', icon: 'water_drop', metric: 'spo2' },
  { id: 'Sensor Suhu Tubuh', icon: 'thermostat', metric: 'temperature' },
  { id: 'Akselerometer & Giroskop', icon: 'sensors' },
];

export default function ProfilPage() {
  const { data, editable, ready } = useProfileData();
  const telemetry = useLiveVitals();
  const alerts = useEmergencyAlertContext();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'saved' | 'error' | 'invalid-schedule' | null>(null);
  const text = (key: string) => profileText(data, key);
  const caregiver = text('caregiver_name') || text('full_name');
  const wearer = text('wearer_name');
  const relationship = text('wearer_relationship');

  async function persist(fields: Record<string, string>, close = false) {
    setStatus(null);
    setBusy(true);
    try {
      await saveProfile(fields);
      setStatus('saved');
      if (close) setEditing(false);
    } catch {
      setStatus('error');
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const caregiver_name = String(fields.get('caregiver_name') ?? '').trim();
    const wearer_name = String(fields.get('wearer_name') ?? '').trim();
    if (!caregiver_name || !wearer_name) {
      setStatus('error');
      return;
    }
    const updates = readProfileFields(fields);
    if (medicationLines(updates.medication_schedule).some(line => !medicationTime(line))) {
      setStatus('invalid-schedule');
      return;
    }
    void persist({ caregiver_name, wearer_name, ...updates }, true);
  }


  const schedules = medicationLines(text('medication_schedule'));
  const contactName = text('emergency_name');
  const contactPhone = text('emergency_phone');

  return <>
    <TopAppBar title={'Profil & perangkat'} subtitle={'Perangkat dan pengaturan perawatan'} wide />
    <div className="ungu-dashboard desktop-profile motion-panel">
        {/* Profile card */}
        <section className="ungu-panel wrist-guide">
          {!ready ? <p role="status">{'Memuat profil…'}</p> : editing && editable ? (
          <form className="profile-form" onSubmit={submit}>
            <fieldset disabled={busy}>
              <label>{'Nama pengasuh'}<input name="caregiver_name" defaultValue={caregiver} required maxLength={100} /></label>
              <label>{'Nama pemakai'}<input name="wearer_name" defaultValue={wearer} required maxLength={100} /></label>
              <ProfileFields data={data} />
            </fieldset>
            <div className="flex flex-wrap gap-3">
              <button className="ungu-action" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan profil'}</button>
              <button className="ungu-action" type="button" disabled={busy} onClick={() => {setEditing(false); setStatus(null);}}>{'Batal'}</button>
            </div>
          </form>
          ) : <>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <Icon name="person" className="text-[34px]" />
            </div>
            <div>
              <h2 className="jagsi-display text-3xl font-semibold">{wearer || 'Profil pemakai'}</h2>
              <p className="text-sm">
                {'Akun pendamping keluarga'}
              </p>
              {text('health_notes') && <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                {text('health_notes')}
              </span>}
            </div>
          </div>
          <dl className="mt-4 space-y-1.5 border-t border-surface-container-low pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#d8c7f5]">{'Alamat'}</dt>
              <dd >{text('wearer_address') || 'Belum diisi'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#d8c7f5]">{'Pengasuh utama'}</dt>
              <dd >{caregiver ? [caregiver, relationship].filter(Boolean).join(' · ') : 'Belum diisi'}</dd>
            </div>
          </dl>
          {editable ? <button className="ungu-action border-[#aa8bcf] text-white hover:text-[#211337]" type="button" onClick={() => { setStatus(null); setEditing(true); }}>{'Edit profil'}</button>
            : <Link className="ungu-action" href="/setup">{'Siapkan profil'}</Link>}
          </>}
          {status && <p role={status === 'saved' ? 'status' : 'alert'}>
            {status === 'invalid-schedule' ? 'Awali setiap jadwal obat dengan jam WIB, misalnya 07:00.'
              : status === 'error' ? 'Profil belum tersimpan. Periksa isian atau coba lagi.' : 'Perubahan tersimpan.'}
          </p>}
          {!editing && <img className="desktop-profile-art" src="/ungu/caregiver-family.svg" width={480} height={208} alt="" />}
        </section>

        <McuResults full />

      <div className="profile-care">
        {/* Sensor status */}
        <section className="ungu-panel ungu-list-panel">
          <h2 className="ungu-panel-title">{'Status Sensor Smartwear'}</h2>
          <div className="space-y-2">
            {sensors.map((s) => {
              const active = s.metric && telemetry.connection === 'live' && !telemetry.usingMockData &&
                telemetry.vitals.some(vital => vital.id === s.metric && vital.value !== null);
              return (
              <div
                key={s.id}
                className="ungu-profile-row"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container text-on-surface-variant">
                    <Icon name={s.icon} className="text-[18px]" />
                  </div>
                  <span className="text-sm text-on-surface">{s.id}</span>
                </div>
                <span className={`flex items-center gap-1 text-xs font-semibold ${active ? 'text-emerald-700' : 'text-on-surface-variant'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-on-surface-variant'}`} />
                  {active ? 'Aktif' : 'Belum terverifikasi'}
                </span>
              </div>
            ); })}
          </div>
        </section>


      <section className="ungu-panel ungu-list-panel">
        <h2 className="ungu-panel-title">{'Jadwal & Pengingat Obat'}</h2>
        <div className="space-y-2">
          {schedules.length ? schedules.map((line, index) => <div className="ungu-profile-row" key={index}>
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary-container"><Icon name="medication" className="text-[18px]" /></div>
              <div><p className="text-sm font-medium">{line.split(' · ')[0]}</p>{line.includes(' · ') && <p className="text-xs text-on-surface-variant">{line.split(' · ').slice(1).join(' · ')}</p>}</div>
            </div>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">{medicationTime(line) ? 'Terjadwal' : 'Jam belum diisi'}</span>
          </div>) : <div className="ungu-profile-row"><p className="flex items-center gap-2.5 text-sm"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary-container"><Icon name="medication" className="text-[18px]" /></span>{'Belum ada jadwal yang ditambahkan.'}</p></div>}
        </div>
        {schedules.some(line => medicationTime(line)) && <MedicationNotificationSettings />}
      </section>

      <section className="ungu-panel ungu-list-panel">
        <h2 className="ungu-panel-title">{'Kontak Darurat Terhubung'}</h2>
        {contactName || contactPhone ? <div className="ungu-profile-row">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-tertiary-container"><Icon name="call" className="text-[18px]" /></div>
            <div><p className="text-sm font-medium">{contactName || 'Kontak darurat'}</p><p className="text-xs text-on-surface-variant">{'Kontak tersimpan'}</p></div>
          </div>
          {contactPhone && <a className="inline-flex min-h-11 items-center text-sm font-medium text-primary" href={`tel:${contactPhone.replace(/[^+\d]/g, '')}`}>{contactPhone}</a>}
        </div> : <div className="ungu-profile-row"><p className="flex items-center gap-2.5 text-sm"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-tertiary-container"><Icon name="call" className="text-[18px]" /></span>{'Belum ada kontak yang ditambahkan.'}</p></div>}
      </section>

      <section className="ungu-panel ungu-list-panel">
        <h2 className="ungu-panel-title">{'Pengaturan & Asisten AI'}</h2>
        <div className="ungu-profile-list profile-settings-list">
          <div className="ungu-profile-row">
            <span className="flex items-center gap-2.5 text-sm"><Icon name="notifications_active" className="text-[18px]" />{'Notifikasi Darurat'}</span>
            <Link href="/darurat" className="text-sm text-on-surface-variant">{alerts?.notifications === 'granted' ? 'Aktif' : 'Belum aktif'}</Link>
          </div>
          <div className="ungu-profile-row">
            <span className="flex items-center gap-2.5 text-sm"><Icon name="auto_awesome" className="text-[18px]" />{'Asisten JagSi AI'}</span>
            <span className="text-sm text-on-surface-variant">Demo</span>
          </div>
        </div>
      </section>
      </div>
    </div>
  </>;
}
