import { profileText } from '@/lib/profileStore';

export function ProfileFields({ data = {} }: { data?: Record<string, unknown> }) {
  return <>
    <label>Hubungan dengan pemakai
      <select name="wearer_relationship" defaultValue={profileText(data, 'wearer_relationship')} required>
        <option value="" disabled>Pilih hubungan</option>
        <option value="Orang tua">Orang tua</option>
        <option value="Kakek atau nenek">Kakek atau nenek</option>
        <option value="Lainnya">Lainnya</option>
      </select>
    </label>
    <label>Alamat (opsional)<input name="wearer_address" maxLength={240} defaultValue={profileText(data,'wearer_address')} /></label>
    <label>Catatan kesehatan (opsional)<textarea name="health_notes" rows={2} maxLength={400} defaultValue={profileText(data,'health_notes')} /></label>
    <label>Nama kontak darurat (opsional)<input name="emergency_name" maxLength={100} defaultValue={profileText(data,'emergency_name')} /></label>
    <label>Nomor WhatsApp kontak darurat (opsional)<input name="emergency_phone" type="tel" maxLength={35} defaultValue={profileText(data,'emergency_phone')} /></label>
    <label>Jadwal obat (opsional)
      <textarea name="medication_schedule" rows={3} maxLength={600}
        defaultValue={profileText(data,'medication_schedule')}
        aria-describedby="medication-schedule-format" placeholder={'07:00 · Obat pagi\n12:00 · Obat siang\n20:00 · Obat malam'} />
      <small id="medication-schedule-format">Satu baris per jadwal. Awali dengan jam WIB, misalnya 07:00.</small>
    </label>
  </>;
}
