'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readReviewedMcu, type ReviewedMcu } from '@/lib/reviewedMcu';
import { Icon } from './Icon';

const formatDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' });

function flagLabel(flag: string) {
  if (/^(h|high|tinggi)$/i.test(flag.trim())) return 'Ditandai tinggi';
  if (/^(l|low|rendah)$/i.test(flag.trim())) return 'Ditandai rendah';
  return flag.trim();
}

export function McuResults({ full = false }: { full?: boolean }) {
  const [report, setReport] = useState<ReviewedMcu | null>();
  useEffect(() => {
    const update = () => setReport(readReviewedMcu());
    update();
    window.addEventListener('pageshow', update);
    return () => window.removeEventListener('pageshow', update);
  }, []);

  const date = new Date(report?.lab_date ? report.lab_date + 'T00:00:00Z' : NaN);
  const dateLabel = Number.isNaN(date.getTime()) ? 'Tanggal sampel belum dicatat' : 'Sampel ' + formatDate.format(date);
  const rows = report?.reviewed_rows ?? [];
  const shown = full ? rows : rows.slice(0, 3);

  return <section id={full ? 'hasil-mcu' : undefined} className="ungu-panel mcu-results scroll-mt-28">
    <header className="mcu-results-header">
      <span className="mcu-results-icon"><Icon name="lab_profile" /></span>
      <div><h2>Hasil MCU</h2>{report && <p>{dateLabel} · {rows.length} hasil</p>}</div>
    </header>
    {report === undefined ? <p role="status">Memuat hasil MCU…</p> : !report ? <p>Belum ada hasil MCU yang dikonfirmasi.</p> : <>
      <table className="mcu-result-table">
        <thead><tr><th scope="col">Pemeriksaan</th><th scope="col">Hasil</th></tr></thead>
        <tbody>{shown.map((row, index) => <tr key={index}>
          <th scope="row">{row.label}{full && typeof row.group === 'string' && row.group && <small>{row.group}</small>}</th>
          <td><strong>{row.value}</strong>{row.unit && <span className="mcu-unit"> {row.unit}</span>}
            {row.flag.trim() && <small className="mcu-lab-flag">{flagLabel(row.flag)}</small>}
            {full && typeof row.range === 'string' && row.range && <small>Acuan lab: {row.range}</small>}
          </td>
        </tr>)}</tbody>
      </table>
      {full && <p className="mcu-results-note">Menampilkan hasil yang Anda konfirmasi di tab ini, termasuk nilai dan penanda dari laporan.</p>}
    </>}
    {report !== undefined && <Link className="mcu-results-link" href={report && !full ? '/profil#hasil-mcu' : '/mcu?from=profile'}>
      {report && !full ? 'Lihat hasil lengkap' : report ? 'Tambahkan laporan baru' : 'Tambahkan hasil MCU'} <Icon name="arrow_forward" />
    </Link>}
  </section>;
}
