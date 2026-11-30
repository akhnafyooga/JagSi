import type { Metadata } from 'next';
import Link from 'next/link';
import { HelpPage } from '@/components/HelpPage';

export const metadata: Metadata = { title: 'Pertanyaan umum | JagSi' };

const evidence = 'https://github.com/akhnafyooga/JagSi/blob/development';

const questions = [
  {
    title: 'Apa yang bisa saya pantau?',
    answer: 'Beranda menampilkan detak jantung, saturasi oksigen, suhu, dan status smartband yang tersedia. Riwayat menampilkan hingga 60 pembacaan terakhir. Pilih waktu pada grafik untuk melihat angka yang tercatat saat itu.',
  },
  {
    title: 'Bagaimana saya memasangkan smartband?',
    answer: 'Masuk melalui Siapkan JagSi, isi profil pengasuh dan pemakai, lalu masukkan kode pemasangan dari petunjuk perangkat atau pengelola akun Anda. Ikuti panduan pemakaian di pergelangan kiri dan pilih See Live untuk menunggu pembacaan pertama.',
  },
  {
    title: 'Apa yang terjadi saat ada peringatan?',
    answer: 'Buka Darurat untuk melihat waktu dan sumber peringatan. SOS dari tombol, deteksi jatuh, dan latihan dari panel demo memiliki sumber berbeda. Pilih Saya tangani setelah meninjau kejadian. Notifikasi dan suara bergantung pada koneksi dan izin browser.',
  },
  {
    title: 'Bagaimana laporan MCU diproses?',
    answer: 'Jika pemindaian tersedia, pilih PDF, JPEG, atau PNG hingga 15 MB. JagSi mencoba membaca teks dan menyusun hasil per tes. Cocokkan nama tes, nilai, satuan, dan tanggal dengan laporan sebelum mengonfirmasi. Anda juga bisa memasukkan hasil secara manual atau melanjutkan tanpa laporan.',
  },
  {
    title: 'Bagaimana Ringkasan AI dibuat?',
    answer: 'Ringkasan mengambil pembacaan jam, peringatan terkait, dan hasil MCU yang sudah Anda periksa. Tim menyesuaikan model dasar Qwen agar bisa memilih susunan ringkasan berbahasa Indonesia. JagSi memasukkan angka dan satuan dari sumbernya. Jika model tidak tersedia, kartu menampilkan Ringkasan otomatis yang dibuat dengan aturan bawaan.',
    link: { path: '/docs/local-llm-daily-brief.md', label: 'Catatan latihan ringkasan' },
  },
  {
    title: 'Bagaimana model JagSi dilatih dan diuji?',
    answer: 'Untuk ringkasan, tim membuat 16 skenario contoh, memakai 12 untuk latihan dan menyisakan 4 untuk pengecekan. Skenario itu berbagi format dan bukan rekam medis pasien. Model tren diuji pada sesi sensor buatan. Saat gangguan pada data dinaikkan, sebagian sesi stabil terbaca sebagai tren naik. Model jatuh diuji pada orang yang datanya disisihkan dari latihan, dan pada skenario demo yang masih bisa memicu peringatan keliru. Hasil ini membantu menemukan kelemahan sistem sebelum pengujian klinis.',
    link: { path: '/docs/ai-model-prd.md', label: 'Rencana dan catatan pengujian' },
  },
  {
    title: 'Bagaimana tim memeriksa hasil pemindaian MCU?',
    answer: 'Tim membandingkan hasil pemindaian dengan daftar jawaban yang ditulis terpisah. Yang diperiksa mencakup tes yang hilang atau berlebih, angka, tanda seperti kurang dari, satuan, rentang, dan tanggal. Format laporan yang berbeda masih bisa menghasilkan kesalahan.',
    link: { path: '/docs/mcu-manifest-benchmark.md', label: 'Cara tim memeriksa hasil pindai' },
  },
  {
    title: 'Apa arti Simulasi, Data Demo, atau Tertunda?',
    answer: 'Simulasi menandai data dari perangkat atau skenario simulasi. Data Demo adalah contoh yang tampil saat sambungan belum tersedia. Tertunda berarti pembacaan terakhir sudah lama. Lihat waktu pembaruan sebelum memakai informasi tersebut.',
  },
  {
    title: 'Siapa yang boleh melihat pembacaan anggota keluarga saya?',
    answer: 'Bagikan akses hanya kepada pengasuh yang disetujui pemakai. Jika seseorang tidak lagi memiliki izin, hentikan berbagi dan minta bantuan untuk meninjau akses. Gunakan data fiktif saat mencoba JagSi di lingkungan demo bersama.',
  },
  {
    title: 'Bagaimana jika saya ingin membatalkan paket atau mengembalikan smartband?',
    answer: 'Jika JagSi menawarkan paket berbayar, periksa harga, penagihan, perpanjangan, pembatalan, pengembalian, dan garansi di ketentuan penawaran sebelum membeli. Informasi paket resmi tersedia setelah penawaran diterbitkan.',
  },
  {
    title: 'Bagaimana jika pembacaan belum muncul?',
    answer: 'Periksa sambungan perangkat dan jaringan, lalu lihat waktu pembacaan terakhir. Gunakan Retry jika tersedia. Saat presentasi, pastikan aliran simulasi sedang berjalan. Asisten JagSi menampilkan jawaban contoh untuk pertanyaan yang tersedia.',
  },
];

export default function FaqPage() {
  return <HelpPage current="faq" title="Pertanyaan umum" introduction="Cara memakai JagSi, memahami hasilnya, dan melihat bagaimana tim mengujinya.">
    <div className="faq-list">{questions.map(({ title, answer, link }) => <details key={title}>
      <summary>{title}<span aria-hidden="true" /></summary>
      <div><p>{answer}</p>{link && <a href={evidence + link.path}>{link.label} <span aria-hidden="true">↗</span></a>}</div>
    </details>)}</div>
    <p className="help-related">Pelajari batas penggunaan JagSi di <Link href="/terms">Syarat dan ketentuan</Link>.</p>
  </HelpPage>;
}
