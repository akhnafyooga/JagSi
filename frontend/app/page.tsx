import Link from 'next/link';
import { LandingSetupLink } from '@/components/LandingSetupLink';
import { LandingWatchReveal } from '@/components/LandingWatchReveal';
import { LandingStoryArtwork } from '@/components/LandingStoryArtwork';
import { MotionRegion } from '@/components/MotionMedia';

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

const stepArtwork = [
  <><rect x="14" y="2" width="20" height="44" rx="7"/><rect x="9" y="11" width="30" height="26" rx="7" fill="#211337"/><path d="M14 24h5l3-5 4 10 3-5h5" stroke="#d9c3ff"/></>,
  <><rect x="5" y="7" width="38" height="34" rx="7"/><path d="M12 14h12M12 34h24"/><path d="m12 28 7-6 6 3 11-8"/><circle cx="36" cy="17" r="2" fill="#693af5"/></>,
  <><path d="M13 31h22l-3-5v-7a8 8 0 0 0-16 0v7zM21 36a3 3 0 0 0 6 0"/><path d="M8 20a16 16 0 0 1 4-10m28 10a16 16 0 0 0-4-10"/></>,
];

export default function LandingPage() {
  return (
    <>
      <div data-setup-surface="dark" className="landing-night">
        <header className="landing-container landing-header">
          <Link className="ungu-brand" href="/"><img src="/ungu/brand.svg" alt="" />JagSi</Link>
          <div className="landing-header-links"><Link href="/faq">FAQ</Link><LandingSetupLink /></div>
        </header>
        <section className="landing-container landing-hero" aria-labelledby="landing-heading">
          <div className="hero-copy">
            <h1 id="landing-heading">Pantau orang <em>tersayang.</em></h1>
            <p>Tanda vital, tren, dan peringatan dalam satu tempat untuk keluarga yang menjaga dari jauh.</p>
            <Link className="landing-cta" href="/beranda">Buka dashboard <span className="motion-arrow" aria-hidden="true">→</span></Link>
          </div>
          <LandingWatchReveal />
        </section>
        <section className="landing-stories" aria-label="JagSi dalam keseharian">
          <div className="landing-container landing-story-grid">
            <article className="landing-story">
              <img src="/ungu/landing-walk.svg" width={600} height={440} alt="" />
              <LandingStoryArtwork scene="run" />
              <div><h2>Temani rutinitas sehari-hari</h2><p>Pantau pembacaan dari smartband JagSi.</p></div>
            </article>
            <article className="landing-story">
              <img src="/ungu/landing-caregiver.svg" width={600} height={440} alt="" />
              <LandingStoryArtwork scene="phone" />
              <div><h2>Tetap dekat dari jauh</h2><p>Lihat bacaan dan peringatan dalam satu tempat.</p></div>
            </article>
          </div>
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
            <ol>{steps.map(([title, detail], index) => <li key={title}>
              <div className="landing-step-art" aria-hidden="true">
                <svg viewBox="0 0 48 48">{stepArtwork[index]}</svg>
              </div>
              <h3>{title}</h3><p>{detail}</p>
            </li>)}</ol>
          </MotionRegion>
        </section>
      </div>
    </>
  );
}
