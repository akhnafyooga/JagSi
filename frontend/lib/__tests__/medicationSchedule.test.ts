import { describe, expect, it } from 'vitest';
import { dueMedicationReminder, medicationTime } from '../medicationSchedule';

describe('daily medication times', () => {
  it('accepts clock times in existing schedules and rejects invalid times', () => {
    expect(medicationTime('7.00 (setelah sarapan)')).toBe('07:00');
    expect(medicationTime('12:30 · Obat siang')).toBe('12:30');
    expect(medicationTime('24:00')).toBeNull();
    expect(medicationTime('07:000')).toBeNull();
    expect(medicationTime('Setelah makan')).toBeNull();
  });

  it('fires at the two or three saved times in Jakarta', () => {
    const day = ['00:00', '05:00', '13:00'].map(time => new Date(`2026-11-29T${time}:00Z`));
    expect(day.map(now => dueMedicationReminder('07:00\n12:00\n20:00', now)?.time)).toEqual(['07:00', '12:00', '20:00']);
    expect(day.map(now => dueMedicationReminder('07:00\n20:00', now)?.time)).toEqual(['07:00', undefined, '20:00']);
  });

  it('rolls over on Jakarta midnight and ignores other minutes', () => {
    expect(dueMedicationReminder('00:00', new Date('2026-11-29T17:00:00Z'))).toEqual({ day: '2026-11-30', time: '00:00' });
    expect(dueMedicationReminder('00:00', new Date('2026-11-29T17:01:00Z'))).toBeNull();
  });
});
