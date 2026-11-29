import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer data-setup-surface="dark" className="site-footer">
      <div className="site-footer-inner">
        <div>
          <Link href="/" className="ungu-brand"><img src="/ungu/brand.svg" alt="" width={28} height={28} />JagSi</Link>
          <p>Pendamping keluarga untuk memantau pembacaan smartband dan meninjau peringatan.</p>
        </div>
        <nav aria-label="Gunakan JagSi">
          <h2>Gunakan JagSi</h2>
          <Link href="/setup">Siapkan JagSi</Link>
          <Link href="/beranda">Beranda</Link>
          <Link href="/riwayat">Riwayat</Link>
          <Link href="/darurat">Darurat</Link>
        </nav>
        <nav aria-label="Bantuan JagSi">
          <h2>Bantuan</h2>
          <Link href="/faq">Pertanyaan umum</Link>
          <Link href="/terms">Syarat dan ketentuan</Link>
        </nav>
        <p className="site-footer-note">Prototipe JagSi · Penggunaan demo</p>
      </div>
    </footer>
  );
}
