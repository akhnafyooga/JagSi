import { DEVICE_ID } from './api';

export const reviewedMcuKey = 'jagsi-reviewed-mcu:' + DEVICE_ID;

export type ReviewedMcuRow = {
  label: string;
  value: string;
  unit: string;
  flag: string;
  group?: string;
  range?: string;
};

export type ReviewedMcu = {
  lab_date: string | null;
  reviewed_rows: ReviewedMcuRow[];
};

export function readReviewedMcu(): ReviewedMcu | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(reviewedMcuKey) ?? 'null');
    if (!Array.isArray(saved?.reviewed_rows)) return null;
    const rows = saved.reviewed_rows.filter((row: unknown): row is ReviewedMcuRow => {
      if (!row || typeof row !== 'object') return false;
      const entry = row as Partial<ReviewedMcuRow>;
      return typeof entry.label === 'string' && !!entry.label.trim() &&
        typeof entry.value === 'string' && !!entry.value.trim() &&
        typeof entry.unit === 'string' && typeof entry.flag === 'string';
    });
    return rows.length ? { lab_date: typeof saved.lab_date === 'string' ? saved.lab_date : null, reviewed_rows: rows } : null;
  } catch {
    return null;
  }
}
