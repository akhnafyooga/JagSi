'use client';

import { useEffect, useRef, useState } from 'react';
import { notificationState, requestNotificationPermission, showSystemNotification, type NotificationState } from '@/lib/alarm';
import { dueMedicationReminder } from '@/lib/medicationSchedule';
import { profileText, useProfileData } from '@/lib/profileStore';

const storageKey = 'jagsi-medication-reminders';

export function MedicationReminders() {
  const { data, ready } = useProfileData();
  const schedule = profileText(data, 'medication_schedule');
  const last = useRef('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!ready || !schedule) return;
    let active = true;

    function check() {
      const due = dueMedicationReminder(schedule, new Date());
      if (!due) return;
      const key = `${due.day}T${due.time}`;
      const deliver = () => {
        if (!active || last.current === key) return;
        last.current = key;
        try {
          const times = (localStorage.getItem(storageKey) ?? '').split(',').filter(time => time.startsWith(due.day));
          if (times.includes(key)) return;
          localStorage.setItem(storageKey, [...times, key].join(','));
        } catch {
          // The current tab still avoids duplicates when storage is unavailable.
        }
        const time = due.time.replace(':', '.');
        if (!showSystemNotification('Pengingat obat JagSi', `Jadwal obat pukul ${time} WIB.`, `medication-${key}`)) {
          setNotice(time);
        }
      };
      if (navigator.locks) void navigator.locks.request(storageKey, deliver).catch(deliver);
      else deliver();
    }

    check();
    const timer = window.setInterval(check, 1000 * 15);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [ready, schedule]);

  return notice && <aside className="fixed bottom-4 left-4 z-30 max-w-[calc(100%-2rem)] rounded-xl border border-outline-variant bg-surface p-4 text-on-surface shadow-lg">
    <p role="status">Jadwal obat pukul {notice} WIB.</p>
    <button type="button" className="ungu-action mt-2" onClick={() => setNotice('')}>Tutup</button>
  </aside>;
}

export function MedicationNotificationSettings() {
  const [permission, setPermission] = useState<NotificationState>();
  useEffect(() => {
    const update = () => setPermission(notificationState());
    update();
    window.addEventListener('focus', update);
    return () => window.removeEventListener('focus', update);
  }, []);

  return <div className="space-y-2 text-sm">
    <p>Pengingat mengikuti WIB selama JagSi terbuka.</p>
    {permission === 'default' && <button type="button" className="ungu-action" onClick={async () => setPermission(await requestNotificationPermission())}>Aktifkan notifikasi obat</button>}
    {permission === 'granted' && <p>Notifikasi browser aktif.</p>}
    {permission === 'denied' && <p>Izinkan notifikasi di pengaturan browser untuk menerima notifikasi sistem.</p>}
    {permission === 'unsupported' && <p>Pengingat tampil di halaman JagSi.</p>}
  </div>;
}
