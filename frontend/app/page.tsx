import Link from 'next/link';
import { GuideVideo, MotionRegion } from '@/components/MotionMedia';

const features = [
  { title: 'Pemantauan vital', description: 'Detak, oksigen, dan suhu.', href: '/beranda#tanda-vital', trace: 'M5 13H19L24 5L32 20L39 10H62' },
  { title: 'Ringkasan AI', description: 'Tren dari pembacaan sensor.', href: '/beranda#ringkasan-ai', trace: 'M5 6H50M5 12H62M5 18H37' },
  { title: 'Peringatan keluarga', description: 'Tinjau kejadian SOS dan jatuh.', href: '/darurat', trace: 'M32 3A9 9 0 1 1 31.9 3M32 8A4 4 0 1 1 31.9 8' },
];

const steps = [
  ['Pantau pembacaan', 'Pantau pembacaan dari JagSi Watch.'],
  ['Pahami perubahan', 'Pahami perubahan dan waktu pengamatan.'],
  ['Tinjau kejadian', 'Tinjau sumber peringatan sebelum mengakuinya.'],
];

const guides = [
  { name: 'pairing', title: 'Pasangkan smartband', steps: ['Buka pengaturan JagSi dan masukkan kode pemasangan.', 'Pilih Hubungkan perangkat dan periksa statusnya.'] },
  { name: 'scan', title: 'Pindai laporan MCU', steps: ['Pilih laporan PDF, JPEG, atau PNG dan tekan Scan report.', 'Periksa hasil ekstraksi dan konfirmasi hasilnya.'] },
  { name: 'manual', title: 'Masukkan hasil manual', steps: ['Pilih Enter results manually.', 'Isi nama tes, nilai, dan satuan, lalu konfirmasi.'] },
  { name: 'monitor', title: 'Pantau pembacaan', steps: ['Buka Beranda dan lihat waktu pembacaan terakhir.', 'Periksa grafik detak jantung dan label status.'] },
  { name: 'summary', title: 'Baca Ringkasan AI', steps: ['Pilih Perbarui ringkasan di Beranda.', 'Baca temuan dan periksa sumber serta waktu pembaruan.'] },
  { name: 'alert', title: 'Tinjau peringatan', steps: ['Buka Darurat dan periksa sumber serta waktu kejadian.', 'Pilih Saya tangani setelah meninjau peringatan.'] },
];

export default function LandingPage() {
  return (
    <>
      <div className="landing-night landing-cover">
        <header className="landing-container landing-header">
          <Link className="ungu-brand" href="/"><img src="/ungu/brand.svg" alt="" />JagSi</Link>
          <Link href="/setup" className="landing-cta">Set up JagSi</Link>
        </header>
        <section className="landing-container landing-hero">
          <div className="hero-copy">
            <small>JagSi Watch · Data simulasi</small>
            <h1>Pantau orang <em>tersayang.</em></h1>
            <p>Tanda vital, tren, dan peringatan dalam satu tempat — untuk keluarga yang menjaga dari jauh.</p>
            <Link className="landing-cta" href="/beranda">Buka dashboard <span className="motion-arrow" aria-hidden="true">→</span></Link>
          </div>
          <MotionRegion>
            <div className="landing-watch" aria-label="Contoh pembacaan JagSi Watch">
              <div className="watch-strap" />
              <div className="watch-face"><small>Detak</small><strong>94 <span>bpm</span></strong>
                <div className="watch-pulse"><img src="/ungu/pulse.svg" alt="" /></div><small>09.42 · Simulasi</small>
              </div>
              <div className="watch-card watch-oxygen"><small>Oksigen darah</small><strong>98%</strong></div>
              <div className="watch-card watch-temp"><small>Suhu tubuh</small><strong>36,6 °C</strong></div>
              <div className="watch-card watch-alert"><small>Peringatan</small><strong>Belum ada SOS</strong><span>Aman</span></div>
            </div>
          </MotionRegion>
        </section>
      </div>
      <div className="landing-container landing-content">
        <section aria-labelledby="landing-features">
          <MotionRegion reveal>
            <h2 id="landing-features">Yang bisa Anda pantau</h2>
            <p>Tiga hal yang paling sering ditanyakan keluarga, dari satu jam tangan.</p>
            <div className="landing-features">
              {features.map(({title, description, href, trace}) => <article key={href}>
                <svg aria-hidden="true" viewBox="0 0 68 24" className="feature-trace"><path d={trace}/></svg>
                <h3>{title}</h3><p>{description}</p><Link href={href}>Lihat fitur <span className="motion-arrow" aria-hidden="true">→</span><span className="sr-only"> {title}</span></Link>
              </article>)}
            </div>
          </MotionRegion>
        </section>
        <section className="landing-steps" aria-labelledby="landing-steps">
          <MotionRegion reveal>
            <h2 id="landing-steps">Dari sensor ke tindakan</h2>
            <ol>{steps.map(([title, detail]) => <li key={title}><img src="/ungu/brand.svg" alt="" /><h3>{title}</h3><p>{detail}</p></li>)}</ol>
          </MotionRegion>
        </section>
        <section aria-labelledby="landing-guides">
          <h2 id="landing-guides">Panduan JagSi</h2>
          <div className="landing-guide-list">{guides.map(({ name, title, steps }) => <article className="landing-guide" key={name}>
            <div>
              <h3>{title}</h3>
              <ol className="list-decimal pl-5">{steps.map(step => <li key={step} className="mt-2 text-sm">{step}</li>)}</ol>
            </div>
            <GuideVideo name={name} title={title + ' · Rekaman demo'} />
          </article>)}</div>
        </section>
      </div>
      <footer className="landing-night"><div className="landing-container landing-header"><Link className="ungu-brand" href="/"><img src="/ungu/brand.svg" alt="" />JagSi</Link><span>Data simulasi · 2026</span></div></footer>
    </>
  );
}
