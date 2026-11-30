import type { Metadata } from 'next';
import Link from 'next/link';
import { HelpPage } from '@/components/HelpPage';

export const metadata: Metadata = { title: 'Syarat dan ketentuan | JagSi' };

const sections = [
  {
    title: 'Layanan JagSi',
    text: 'JagSi membantu keluarga melihat pembacaan smartband, meninjau peringatan, dan memahami ringkasan. Fitur yang tersedia bergantung pada perangkat, koneksi, dan layanan yang dipilih. Gunakan perangkat sesuai panduan pemasangan.',
  },
  {
    title: 'Akun, pemakai, dan akses pengasuh',
    text: 'Gunakan akun yang berhak Anda akses dan jaga keamanan akun serta kode pemasangan. Sebelum menambahkan pemakai atau pengasuh lain, jelaskan data yang akan diakses dan pastikan Anda memiliki izin yang diperlukan. Jika izin dicabut, hentikan pemantauan dan hubungi dukungan untuk meninjau akses.',
  },
  {
    title: 'Privasi dan data kesehatan',
    text: 'Masuk dengan Google menggunakan Supabase. Informasi yang dapat diproses mencakup profil, pembacaan smartband, peringatan, dan informasi MCU yang Anda berikan. Pemindaian MCU bersifat opsional. Sebelum layanan komersial dibuka, pemberitahuan privasi harus menjelaskan siapa yang bertanggung jawab atas data, tujuan pemrosesan, pihak yang menerima data, masa simpan, dan cara meminta akses, koreksi, atau penghapusan.',
  },
  {
    title: 'Pembacaan, ringkasan AI, dan keadaan darurat',
    text: 'Periksa waktu dan sumber sebelum mengandalkan pembacaan. Tinjau hasil pemindaian terhadap laporan asli. Ringkasan AI dapat melewatkan informasi atau membuat kesalahan dan tidak memberikan diagnosis. Deteksi jatuh dan pengiriman peringatan dapat terlambat atau gagal. Dalam keadaan darurat, hubungi layanan darurat yang tersedia tanpa menunggu peringatan dari JagSi.',
  },
  {
    title: 'Pembelian, biaya, dan perpanjangan',
    text: 'Jika perangkat atau paket berbayar ditawarkan, informasi sebelum pembelian harus menjelaskan harga total, fitur yang termasuk, periode penagihan, dan apakah paket diperpanjang otomatis. Simpan konfirmasi pesanan dan ketentuan paket untuk rujukan.',
  },
  {
    title: 'Pembatalan, pengembalian, dan garansi',
    text: 'Periksa cara pembatalan, waktu berakhirnya akses, serta ketentuan pengembalian dana atau perangkat sebelum membeli. Informasi garansi dan cara mengajukan keluhan harus tersedia sebelum transaksi. Ketentuan layanan tidak mengurangi hak konsumen yang berlaku.',
  },
  {
    title: 'Penggunaan yang diperbolehkan',
    text: 'Gunakan akun dan perangkat yang diizinkan untuk Anda. Jangan masuk ke akun orang lain, membagikan data kesehatan tanpa izin, mengganggu layanan, atau mengirimkan peringatan palsu sebagai kejadian nyata. Jalankan simulasi hanya dalam lingkungan latihan yang disepakati.',
  },
  {
    title: 'Dukungan, keluhan, dan perubahan layanan',
    text: 'Saat melaporkan masalah, sertakan nama fitur dan waktu kejadian. Hindari menyertakan kata sandi, kode pemasangan, atau laporan medis dalam laporan kendala. Saluran dukungan, identitas penyedia layanan, tanggal berlaku, dan cara menyampaikan keluhan akan dicantumkan pada versi resmi.',
  },
];

export default function TermsPage() {
  return <HelpPage current="terms" title="Syarat dan ketentuan" introduction="Draf ketentuan untuk layanan komersial JagSi. Versi ini sedang ditinjau dan belum berlaku.">
    <div className="terms-list">{sections.map(({ title, text }) => <section key={title}>
      <h2>{title}</h2>
      <p>{text}</p>
    </section>)}</div>
    <p className="help-related">Lihat <Link href="/faq">Pertanyaan umum</Link> untuk bantuan menggunakan JagSi.</p>
  </HelpPage>;
}
