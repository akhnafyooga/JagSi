const jakartaClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function medicationLines(schedule: string) {
  return schedule.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

export function medicationTime(line: string): string | null {
  const match = /^(\d{1,2})[:.](\d{2})(?=$|\s|[·(-])/.exec(line);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return match[1].padStart(2, '0') + ':' + match[2];
}

export function dueMedicationReminder(schedule: string, now: Date) {
  const parts = jakartaClock.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value;
  const time = `${get('hour')}:${get('minute')}`;
  if (!medicationLines(schedule).some(line => medicationTime(line) === time)) return null;
  return { day: `${get('year')}-${get('month')}-${get('day')}`, time };
}
