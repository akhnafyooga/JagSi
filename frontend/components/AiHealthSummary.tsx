'use client';

import { useEffect, useId, useState } from 'react';
import { Icon } from './Icon';
import Link from 'next/link';

interface AiHealthSummaryProps {
  text: string;
  /** Where the text came from, e.g. "Gemini · gemini-3.8-flash" or "Data demo". */
  model: string;
  updatedAt: string;
  updateKey?: string;
  failed?: boolean;
  loading?: boolean;
  /** Shows a short note that some numbers behind the summary are simulated. */
  simulated?: boolean;
  onRefresh?: () => void;
}

const readingTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function readableTimes(body: string) {
  return body.replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})\b/g, value => {
    const time = Date.parse(value);
    return Number.isFinite(time) ? readingTime.format(time) : value;
  });
}

function latestSections(text: string) {
  const sections = new Map<string, { title: string; body: string }>();
  for (const line of text.trim().split(/\r?\n/).filter(Boolean)) {
    const match = /^- \*\*(.*?)\*\*\s*(.*)$/.exec(line);
    const title = match?.[1] ?? '';
    const normalized = title.trim().toLowerCase().replace(/[.!:]+$/, '');
    const key = /^(kabar |catatan harian )/.test(normalized) ? 'overview' : normalized || line.trim();
    sections.set(key, { title, body: readableTimes(match?.[2] ?? line) });
  }
  return Array.from(sections.values());
}

// Meal slot headings emitted by the planner. Splitting on them renders the
// three meals as a structured list instead of one running paragraph.
const MEAL_SLOTS = /(?=^|\s)(Sarapan:|Makan siang:|Makan malam:|Buah:|Minum:)/g;

function SummaryCopy({ body }: { body: string }) {
  const paragraphs = body.split(/(?<=\.)\s+(?=(?:Ada peringatan|Pembaruan jam|Simulasi jam|Catatan jam|Hasil MCU|Belum ada)\b)/);
  return <div className="summary-copy">{paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>;
}

function MealPlan({ body }: { body: string }) {
  const [intro, ...slots] = body.split(MEAL_SLOTS).filter(Boolean);
  const meals: Array<{ slot: string; text: string }> = [];
  for (let i = 0; i < slots.length; i += 2) {
    const slot = (slots[i] ?? '').replace(/:$/, '');
    const text = (slots[i + 1] ?? '').trim();
    if (slot && text) meals.push({ slot, text });
  }
  const notes = intro.trim();
  return <div className="summary-copy">
    {notes && <p>{notes}</p>}
    {meals.length > 0 && <ul>{meals.map(({ slot, text }) => <li key={slot}>
      <strong>{slot}:</strong> {text}
    </li>)}</ul>}
  </div>;
}

export function AiHealthSummary({
  text,
  model,
  updatedAt,
  failed,
  loading = false,
  simulated = false,
  onRefresh,
}: AiHealthSummaryProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const bullets = text.trimStart().startsWith('- **') ? latestSections(text) : null;
  const isRecommendation = (title: string) => /^(kebiasaan hari ini|pilihan makan)[.!:]?$/i.test(title.trim());
  const recommendations = (bullets?.filter(item => isRecommendation(item.title)) ?? [])
    .sort((a, b) => Number(/^pilihan makan/i.test(a.title)) - Number(/^pilihan makan/i.test(b.title)));
  const observations = bullets?.filter(item => !isRecommendation(item.title)) ?? [];
  const available = recommendations.length > 0;

  useEffect(() => {
    if (!available) setOpen(false);
  }, [available]);

  return (
    <section id="ringkasan-ai" className="ungu-panel ungu-insight scroll-mt-28" aria-busy={loading}>
      <header className="summary-header">
        <span className="summary-icon"><Icon name="auto_awesome" /></span>
        <div><h2>Ringkasan AI</h2>
          <small>{model}{simulated && ' · Simulasi'} {updatedAt}</small>
        </div>
      </header>
      {loading && !bullets ? (
        <ul className="summary-recommendations" aria-label="Memuat ringkasan">
          <li className="summary-loading-row" aria-hidden="true"><span /><div><span /><span /><span /></div></li>
        </ul>
      ) : bullets ? (
        observations.length > 0 && <ul className="summary-observations" aria-live="polite">
          {observations.map(({ title, body }, index) => <li key={title || index}>{title && <strong>{title}</strong>}<SummaryCopy body={body} /></li>)}
        </ul>
      ) : <p className="summary-observations" aria-live="polite">{text}</p>}
      {available && !loading && <>
        <button type="button" className="summary-disclosure"
          aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
          {open ? 'Sembunyikan rekomendasi' : 'Lihat rekomendasi'}
          <span aria-hidden="true">{open ? '↑' : '↓'}</span>
        </button>
        <div id={panelId} hidden={!open}>
          {open && <ul className="summary-recommendations">
            {recommendations.map(({ title, body }) => {
              const isMeal = /^pilihan makan/i.test(title);
              return <li key={title}>
                <div className="summary-recommendation-label"><Icon name={isMeal ? 'restaurant' : 'directions_walk'} /><strong>{title}</strong></div>
                {isMeal ? <MealPlan body={body} /> : <SummaryCopy body={body} />}
                <RecommendationSources meal={isMeal} body={body} />
              </li>;
            })}
          </ul>}
        </div>
      </>}
      {failed && <p role="status" className="text-sm">Ringkasan gagal diperbarui. Silakan coba lagi.</p>}
      <div className="summary-actions flex flex-wrap gap-3">
      {onRefresh && <button className="ungu-action" onClick={onRefresh} disabled={loading}>{loading ? "Memperbarui…" : failed ? "Coba lagi" : "Perbarui ringkasan"}</button>}
      <Link className="ungu-action" href="/riwayat">Lihat riwayat</Link>
      </div>
    </section>
  );
}

function RecommendationSources({ meal, body }: { meal: boolean; body: string }) {
  const has = (pattern: RegExp) => pattern.test(body);
  return <div className="summary-sources">
    <span>Rujukan umum</span>
    {meal ? <>
      <a href="https://www.who.int/news-room/fact-sheets/detail/healthy-diet">WHO · Pola makan sehat</a>
      {has(/lemak jenuh/i) && <a href="https://www.heart.org/en/healthy-living/healthy-eating/eat-smart/fats/saturated-fats">American Heart Association · Lemak jenuh</a>}
      {has(/karbohidrat porsi terukur|pola makan.*diabetes|gula darah/i) && <a href="https://www.who.int/news-room/fact-sheets/detail/diabetes">WHO · Diabetes dan pola makan</a>}
      {has(/garam|natrium|sodium/i) && <a href="https://www.who.int/news-room/fact-sheets/detail/salt-reduction">WHO · Kurangi garam</a>}
    </> : <>
      <a href="https://www.who.int/health-topics/ageing/physical-activity">WHO · Aktivitas fisik lansia</a>
      {has(/indeks UV|teduh|terik/i) && <a href="https://www.who.int/news-room/fact-sheets/detail/ultraviolet-radiation">WHO · Perlindungan dari UV</a>}
    </>}
  </div>;
}
