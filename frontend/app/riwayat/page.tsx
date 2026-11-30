'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Icon } from '@/components/Icon';
import { CardScene } from '@/components/PageScene';
import { TopAppBar } from '@/components/TopAppBar';
import { DEVICE_ID, fetchAlerts, fetchHistory, toAlertItem, type ApiAlert, type HistoryPoint } from '@/lib/api';

const metrics = [
  { field: 'heart_rate', label: 'Detak jantung', unit: 'bpm' },
  { field: 'spo2', label: 'SpO₂', unit: '%' },
  { field: 'body_temperature', label: 'Suhu tubuh', unit: '°C' },
] as const;
const ranges = [15, 30, 60] as const;
const clock = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const day = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' });
const shortClock = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'medium' });
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

function valueLabel(value: number | null, unit: string) {
  return value === null ? 'Tidak tersedia' : `${number.format(value)} ${unit}`;
}

export default function RiwayatPage() {
  const [points, setPoints] = useState<HistoryPoint[]>();
  const [alerts, setAlerts] = useState<ApiAlert[]>();
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [range, setRange] = useState<(typeof ranges)[number]>(60);
  const [field, setField] = useState<(typeof metrics)[number]['field']>('heart_rate');
  const [selectedTime, setSelectedTime] = useState<number>();
  const [activeAlert, setActiveAlert] = useState<string>();

  useEffect(() => {
    const request = new AbortController();
    fetchHistory(request.signal).then(({ points }) => {
      if (!request.signal.aborted) setPoints([...points].filter(point => Number.isFinite(Date.parse(point.received_at)))
        .sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at)));
    }).catch(() => {
      if (!request.signal.aborted) setFailed(true);
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false);
    });
    fetchAlerts(200, request.signal, DEVICE_ID).then(({ alerts }) => {
      if (!request.signal.aborted) setAlerts(alerts);
    }).catch(() => {
      if (!request.signal.aborted) setAlerts(undefined);
    });
    return () => request.abort();
  }, [attempt]);

  const visible = points?.slice(-range) ?? [];
  const times = visible.map(point => Date.parse(point.received_at));
  const start = times[0] ?? 0;
  const end = times.at(-1) ?? 0;
  const metric = metrics.find(item => item.field === field) ?? metrics[0];
  const nearest = (time: number) => times.reduce((best, value, i) =>
    Math.abs(value - time) < Math.abs(times[best] - time) ? i : best, 0);
  const index = selectedTime === undefined ? visible.length - 1 : nearest(selectedTime);
  const selected = visible[index];
  const values = visible.flatMap(point => point[field] === null ? [] : [point[field]]);
  const rawMin = Math.min(...values), rawMax = Math.max(...values);
  const padding = Math.max((rawMax - rawMin) * .12, field === 'body_temperature' ? .1 : 1);
  const low = rawMin - padding, high = rawMax + padding;
  const x = (time: number) => end === start ? 180 : 8 + (time - start) / (end - start) * 344;
  const y = (value: number) => 114 - (value - low) / (high - low) * 106;
  const intervals = times.slice(1).map((time, i) => time - times[i]).filter(delta => delta > 0).sort((a, b) => a - b);
  const gap = Math.max(10_000, (intervals[Math.floor(intervals.length / 2)] ?? 0) * 3);
  let continues = false;
  const trace = visible.map((point, i) => {
    const value = point[field];
    if (value === null) {
      continues = false;
      return '';
    }
    const previous = continues && times[i] - times[i - 1] <= gap;
    continues = true;
    return `${previous ? 'L' : 'M'} ${x(times[i])} ${y(value)}`;
  }).join(' ');
  const peak = visible.reduce<HistoryPoint | null>((best, point) => {
    const value = point.heart_rate;
    return value !== null && (best?.heart_rate == null || value > best.heart_rate) ? point : best;
  }, null);
  const missingOxygen = visible.filter(point => point.spo2 === null).length;
  const events = alerts?.filter(alert => {
    const time = Date.parse(alert.received_at);
    return alert.device_id === DEVICE_ID && time >= start && time <= end;
  }) ?? [];
  const event = events.find(item => item.alert_id === activeAlert);
  const cursorTime = event ? Date.parse(event.received_at) : times[index];
  const simulated = visible.some(point => point.simulated === true);

  function select(time: number) {
    setActiveAlert(undefined);
    setSelectedTime(time);
  }

  function scrub(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = Math.max(0, Math.min(1, ((event.clientX - rect.left) / rect.width * 360 - 8) / 344));
    select(times[nearest(start + fraction * (end - start))]);
  }

  function refresh() {
    setFailed(false);
    setLoading(true);
    setAttempt(value => value + 1);
  }

  return (
    <>
      <TopAppBar title="Riwayat kesehatan" />
      <div className="history-layout motion-panel">
        <section className="ungu-panel history-range" aria-label="Rentang pembacaan">
          <div className="history-toolbar">
            <div>
              <h2>Rentang pembacaan</h2>
              <ReadingRange value={range} onChange={count => { setRange(count); setActiveAlert(undefined); }} />
            </div>
            <button type="button" className="history-refresh" disabled={loading} onClick={refresh}>
              <Icon name="refresh" className={loading ? 'history-refreshing' : ''} />
              {loading ? 'Memuat…' : failed ? 'Coba lagi' : 'Perbarui'}
            </button>
          </div>
          <p role="status" className="history-range-time">
            {failed && 'Gagal memperbarui riwayat. '}
            {visible.length > 0 ? `${day.format(start) === day.format(end) ? day.format(start) + ' · ' + shortClock.format(start) + '-' + shortClock.format(end) : date.format(start) + ' sampai ' + date.format(end)} · ${visible.length} bacaan${simulated ? ' · Simulasi' : ''}`
              : loading ? 'Memuat pembacaan…' : failed ? 'Riwayat tidak tersedia.' : 'Belum ada pembacaan.'}
          </p>
          <CardScene name="riwayat" />
        </section>

        {selected && <>
          <section className="ungu-panel history-changes">
            {peak && <button type="button" className="history-insight" onClick={() => { setField('heart_rate'); select(Date.parse(peak.received_at)); }}>
              <span className="history-icon"><Icon name="favorite" /></span>
              <span><span>Puncak detak jantung</span><strong>{valueLabel(peak.heart_rate, 'bpm')} <time dateTime={peak.received_at}>{clock.format(new Date(peak.received_at))}</time></strong></span>
              <Icon name="arrow_forward" />
            </button>}
            {missingOxygen > 0 && <button type="button" onClick={() => {
              setField('spo2');
              select(Date.parse(visible.find(point => point.spo2 === null)!.received_at));
            }}>{missingOxygen} pembacaan SpO₂ tidak tersedia →</button>}
            {!peak && missingOxygen === 0 && <p>Belum ada nilai detak jantung dalam rentang ini.</p>}
          </section>

          <section className="history-chart" aria-label="Grafik pembacaan">
            <div role="group" aria-label="Pilih ukuran" className="history-pills">
              {metrics.map(item => <button type="button" key={item.field} aria-pressed={field === item.field}
                onClick={() => setField(item.field)}>{item.label}</button>)}
            </div>
            <p className="history-value">{valueLabel(selected[field], metric.unit)}</p>
            <p className="history-chart-time">{clock.format(times[index])}{selected.simulated && ' · Simulasi'}</p>
            {values.length > 0 ? <div className="history-plot">
              <div aria-hidden="true" className="history-axis"><span>{number.format(high)}</span><span>{number.format(low)}</span></div>
              <svg viewBox="0 0 360 122" preserveAspectRatio="none" aria-hidden="true"
                onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); scrub(event); }}
                onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) scrub(event); }}>
                <path d="M8 8H352 M8 61H352 M8 114H352" className="history-grid" />
                <path key={`${field}-${range}`} d={trace} className="history-line" />
                <line x1={x(cursorTime)} x2={x(cursorTime)} y1="6" y2="116" className="history-marker" />
                {visible.map((point, position) => point[field] !== null && <path key={position} d={`M ${x(times[position])} ${y(point[field])} h .01`}
                  strokeWidth={position === index ? 9 : 4} className="history-dot" />)}
              </svg>
            </div> : <p className="history-no-values">Belum ada nilai {metric.label} dalam rentang ini.</p>}
            <label className="history-scrubber">
              <span>Pilih waktu pembacaan</span>
              <input type="range" min={0} max={Math.max(1, visible.length - 1)} step={1} value={index}
                disabled={visible.length < 2} onChange={event => select(times[Number(event.target.value)])}
                aria-valuetext={`${clock.format(times[index])}, ${valueLabel(selected[field], metric.unit)}`} />
            </label>
            <div className="history-ticks" aria-hidden="true"><span>{clock.format(start)}</span><span>{clock.format(end)}</span></div>
          </section>

          <aside className="history-side ungu-panel">
            <section>
              <h2>Pembacaan terpilih</h2>
              <p>{date.format(times[index])}{event && ' · Bacaan terdekat dengan kejadian'}</p>
              <dl className="history-values">{metrics.map(item => <div key={item.field}>
                <dt>{item.label}</dt><dd>{valueLabel(selected[item.field], item.unit)}</dd>
              </div>)}</dl>
            </section>
            <section>
              <h2>Kejadian dalam rentang ini</h2>
              {events.length > 0 ? <ul className="history-events">{events.map(item => <li key={item.alert_id}>
                <button type="button" aria-pressed={activeAlert === item.alert_id} onClick={() => {
                  setActiveAlert(item.alert_id);
                  setSelectedTime(Date.parse(item.received_at));
                }}>{clock.format(new Date(item.received_at))} · {toAlertItem(item).title}
                  {item.source === 'presentation_simulation' && ' · Simulasi'}
                </button>
              </li>)}</ul> : <p>{alerts ? 'Tidak ada kejadian dalam rentang ini.' : 'Data kejadian belum tersedia.'}</p>}
              <Link className="history-alert-link" href="/darurat#log-kejadian">Lihat di Darurat →</Link>
            </section>

          <details className="history-all">
            <summary>Lihat semua pembacaan <Icon name="expand_more" /></summary>
            <div className="history-mobile-rows">{visible.map((point, position) => <details key={position}>
              <summary>{date.format(times[position])}</summary>
              <dl>{metrics.map(item => <div key={item.field}><dt>{item.label}</dt><dd>{valueLabel(point[item.field], item.unit)}</dd></div>)}</dl>
            </details>)}</div>
            <table className="history-table"><thead><tr><th scope="col">Waktu</th>{metrics.map(item => <th scope="col" key={item.field}>{item.label}</th>)}</tr></thead>
            <tbody>{visible.map((point, position) => <tr key={position}><th scope="row">{date.format(times[position])}</th>
              {metrics.map(item => <td key={item.field}>{valueLabel(point[item.field], item.unit)}</td>)}</tr>)}</tbody></table>
          </details>
          </aside>
        </>}
      </div>
    </>
  );
}

type ReadingCount = (typeof ranges)[number];

function ReadingRange({ value, onChange }: { value: ReadingCount; onChange: (count: ReadingCount) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return <div className="history-range-picker" ref={box}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !open) return;
      setOpen(false);
      trigger.current?.focus();
    }}>
    <button type="button" ref={trigger} className="history-range-trigger" aria-label={`Rentang pembacaan, ${value} bacaan`}
      aria-expanded={open} onClick={() => setOpen(previous => !previous)}>
      {value} bacaan <Icon name="expand_more" />
    </button>
    {open && <div className="history-range-options" role="group" aria-label="Jumlah pembacaan">
      {ranges.map(count => <button type="button" key={count} aria-pressed={count === value} onClick={() => {
        onChange(count);
        setOpen(false);
        trigger.current?.focus();
      }}>{count} bacaan {count === value && <Icon name="check" />}</button>)}
    </div>}
  </div>;
}
