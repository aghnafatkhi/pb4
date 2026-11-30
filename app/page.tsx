import type { Metadata } from 'next';
import Link from 'next/link';
import { Camera, Coffee } from 'lucide-react';
import { PRESET_OVERLAYS } from '@/lib/templates';
import { SAWERIA_URL } from '@/components/SupportCard';
import StripMark from '@/components/StripMark';
import LiveStamp from '@/components/LiveStamp';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Photobooth Online Gratis — Foto Solo atau Berdua',
  description:
    'Photoyook adalah photobooth online gratis di browser. Foto solo jadi kertas 2R atau 4R, atau photo booth berdua lewat kode room. Langsung unduh, tanpa akun.',
  alternates: { canonical: '/' },
};

const faqs = [
  {
    q: 'Apakah Photoyook gratis?',
    a: 'Ya. Semua mode, template, dan unduhan gratis, tanpa akun, tanpa watermark.',
  },
  {
    q: 'Apa bedanya solo dan berdua?',
    a: 'Solo memotret satu orang dan langsung memproses hasil di perangkat itu juga. Berdua menyatukan dua kamera lewat kode room yang diacak.',
  },
  {
    q: 'Apakah foto diunggah ke server?',
    a: 'Tidak untuk mode solo: foto diproses di browser dan tidak pernah dikirim. Mode berdua butuh server untuk menggabungkan dua kamera, jadi foto dikirim sementara dan dikosongkan saat sesi diulang atau ditutup. Rinciannya ada di halaman Privasi.',
  },
  {
    q: 'Ukuran hasilnya berapa?',
    a: 'Solo 2 pose keluar sebagai kertas 2R (750 × 1050 px), solo 4 pose sebagai 4R grid 2×2 (1125 × 750 px). Mode berdua menghasilkan strip 750 × 1050 px. Semua diunduh sebagai PNG.',
  },
];

function templateBackground(base: string, gradient?: { color2: string; direction: string }) {
  if (!gradient) return base;
  const dirMap: Record<string, string> = {
    'to-b': 'to bottom',
    'to-r': 'to right',
    'to-br': 'to bottom right',
    'to-tr': 'to top right',
  };
  return `linear-gradient(${dirMap[gradient.direction] ?? 'to bottom'}, ${base}, ${gradient.color2})`;
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: 'Photoyook',
      url: SITE_URL,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Web browser',
      inLanguage: 'id-ID',
      description:
        'Photobooth online gratis di browser untuk foto solo (cetak 2R atau 4R) maupun photo booth berdua lewat kode room, dengan template dan unduhan PNG tanpa watermark.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
      featureList: [
        'Photobooth online gratis',
        'Foto solo jadi kertas 2R atau 4R',
        'Photo booth berdua lewat kode room',
        'Template dan filter siap pakai',
        'Unduh PNG tanpa watermark',
      ],
      isFamilyFriendly: true,
    },
    {
      '@type': 'WebSite',
      name: 'Photoyook',
      url: SITE_URL,
      inLanguage: 'id-ID',
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ],
};

const PHOTO_WARM_1 =
  'radial-gradient(circle at 32% 28%, rgba(255,236,200,0.9), transparent 55%), linear-gradient(155deg, #d9a05b, #7a4a26)';
const PHOTO_WARM_2 =
  'radial-gradient(circle at 68% 30%, rgba(230,238,214,0.85), transparent 55%), linear-gradient(155deg, #9aa88a, #4f5c44)';
const PHOTO_COOL = 'linear-gradient(155deg, #b8c4cb, #647482)';
const PHOTO_SAND = 'linear-gradient(155deg, #ddc4a4, #9a744c)';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2" aria-label="Photoyook, beranda">
            <StripMark className="h-6 w-6 text-ink" />
            <span className="font-display text-[19px] font-bold tracking-tight">Photoyook</span>
          </Link>
          <nav className="hidden items-center gap-6 text-[13px] font-medium text-muted sm:flex" aria-label="Navigasi utama">
            <a href="#ukuran" className="transition-colors hover:text-ink">Ukuran cetak</a>
            <a href="#template" className="transition-colors hover:text-ink">Template</a>
            <a href="#faq" className="transition-colors hover:text-ink">FAQ</a>
          </nav>
          <Link
            href="/studio?mode=solo"
            className="inline-flex h-9 items-center rounded-[10px] bg-ink px-4 text-[12px] font-bold text-paper transition-colors hover:bg-black"
          >
            Mulai foto
          </Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="border-b border-line">
          <div className="mx-auto grid max-w-5xl items-center gap-14 px-5 pb-14 pt-12 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pb-20 lg:pt-16">
            <div>
              <h1 className="font-display max-w-xl text-[38px] font-extrabold leading-[1.04] tracking-tight sm:text-[54px]">
                Photobooth online, hasilnya langsung jadi strip.
              </h1>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">
                Foto solo jadi kertas 2R atau 4R, atau ajak teman lewat satu kode room. Tanpa akun,
                tanpa watermark, tinggal unduh.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/studio?mode=solo"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-ink px-6 text-[13px] font-bold text-paper transition-colors hover:bg-black"
                >
                  <Camera className="h-4 w-4" />
                  Foto solo
                </Link>
                <Link
                  href="/studio?mode=duo"
                  className="inline-flex h-12 items-center justify-center rounded-[10px] border border-ink/25 px-6 text-[13px] font-bold text-ink transition-colors hover:border-ink"
                >
                  Foto berdua
                </Link>
              </div>
              <p className="mt-6 text-[12.5px] text-muted">Gratis, tanpa akun, tanpa watermark.</p>
            </div>

            {/* Strip cetak */}
            <div className="relative mx-auto w-full max-w-[300px] pb-2">
              <div
                aria-hidden="true"
                className="absolute -right-1 top-7 w-[45%] rotate-[5deg] rounded-md border border-line bg-white p-2 shadow-[7px_9px_0_-2px_rgba(28,25,19,0.10)]"
              >
                <div className="space-y-1.5">
                  <div className="aspect-square rounded-[2px]" style={{ background: PHOTO_COOL }} />
                  <div className="aspect-square rounded-[2px]" style={{ background: PHOTO_SAND }} />
                </div>
                <p className="mt-1.5 text-center font-mono text-[7px] font-bold tracking-[0.2em] text-muted">
                  PHOTOYOOK · 4 POSE
                </p>
              </div>

              <div className="relative w-[80%] rotate-[-2.5deg] rounded-lg border border-line bg-white p-3 shadow-[10px_12px_0_-3px_rgba(28,25,19,0.12)]">
                <div className="space-y-2" aria-hidden="true">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[3px]" style={{ background: PHOTO_WARM_1 }}>
                    <span className="absolute bottom-1.5 right-2 font-mono text-[8px] font-bold tracking-[0.12em] text-white">
                      <LiveStamp />
                    </span>
                  </div>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[3px]" style={{ background: PHOTO_WARM_2 }}>
                    <span className="absolute bottom-1.5 right-2 font-mono text-[8px] font-bold tracking-[0.12em] text-white">
                      <LiveStamp />
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between border-t border-line pt-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-ink">PHOTOYOOK</p>
                    <p className="font-mono text-[8px] tracking-[0.16em] text-muted">2 POSE</p>
                  </div>
                  <span className="font-mono text-[9px] font-bold tracking-[0.16em] text-accent">2R</span>
                </div>
              </div>

              <p className="mt-6 text-center text-[11.5px] leading-relaxed text-muted">
                Hasil 2R, 750 × 1050 px, siap cetak atau kirim ke chat.
              </p>
            </div>
          </div>
        </section>

        {/* Mode */}
        <section className="border-b border-line">
          <div className="mx-auto grid max-w-5xl gap-3 px-5 py-10 sm:px-8 md:grid-cols-[1.5fr_1fr]">
            <article className="flex items-center justify-between gap-4 rounded-lg border border-line bg-white p-5">
              <div>
                <h2 className="font-display text-[18px] font-bold tracking-tight">Solo</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  2 atau 4 pose, hasil kertas 2R atau 4R. Foto, atur, unduh, selesai.
                </p>
              </div>
              <Link
                href="/studio?mode=solo"
                className="inline-flex shrink-0 items-center rounded-[10px] bg-ink px-4 py-2.5 text-[12.5px] font-bold text-paper transition-colors hover:bg-black"
              >
                Mulai
              </Link>
            </article>
            <article className="flex items-center justify-between gap-4 rounded-lg border border-dashed border-ink/30 p-5">
              <div>
                <h2 className="font-display text-[18px] font-bold tracking-tight">Berdua</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  Dua kamera, satu kode room.
                </p>
              </div>
              <Link
                href="/studio?mode=duo"
                className="inline-flex shrink-0 items-center rounded-[10px] border border-ink/25 px-4 py-2.5 text-[12.5px] font-bold text-ink transition-colors hover:border-ink"
              >
                Mulai
              </Link>
            </article>
          </div>
        </section>

        {/* Ukuran cetak */}
        <section id="ukuran" className="border-b border-line">
          <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-[24px] font-bold tracking-tight">Pilih ukuran hasil</h2>
              <p className="text-[12px] text-muted">Semua diunduh sebagai PNG.</p>
            </div>
            <div className="mt-8 flex flex-wrap items-end gap-x-10 gap-y-8">
              <div>
                <div className="flex h-24 w-[68px] flex-col gap-1 rounded-[3px] border-2 border-ink bg-white p-1">
                  <div className="flex-1 rounded-[1px] border border-line" style={{ background: PHOTO_WARM_1 }} />
                  <div className="flex-1 rounded-[1px] border border-line" style={{ background: PHOTO_WARM_2 }} />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-[17px] font-bold">2R</span>
                  <span className="font-mono text-[10px] text-muted">2 pose · 2,5 × 3,5 in</span>
                </div>
                <p className="mt-1 max-w-[180px] text-[12.5px] leading-relaxed text-muted">
                  Satu foto vertikal, dua shot bertumpuk.
                </p>
              </div>
              <div>
                <div className="h-[76px] w-28 rounded-[3px] border-2 border-ink bg-white p-1">
                  <div className="grid h-full grid-cols-2 gap-1">
                    <div className="rounded-[1px] border border-line" style={{ background: PHOTO_COOL }} />
                    <div className="rounded-[1px] border border-line" style={{ background: PHOTO_SAND }} />
                    <div className="rounded-[1px] border border-line" style={{ background: PHOTO_WARM_2 }} />
                    <div className="rounded-[1px] border border-line" style={{ background: PHOTO_WARM_1 }} />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-[17px] font-bold">4R</span>
                  <span className="font-mono text-[10px] text-muted">4 foto · grid 2×2</span>
                </div>
                <p className="mt-1 max-w-[180px] text-[12.5px] leading-relaxed text-muted">
                  Empat shot di kertas 4 × 6 in.
                </p>
              </div>
              <div>
                <div className="flex h-24 w-[68px] gap-1 rounded-[3px] border-2 border-ink bg-white p-1">
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex-1 rounded-[1px] border border-line" style={{ background: PHOTO_WARM_1 }} />
                    <div className="flex-1 rounded-[1px] border border-line" style={{ background: PHOTO_WARM_2 }} />
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex-1 rounded-[1px] border border-line" style={{ background: PHOTO_SAND }} />
                    <div className="flex-1 rounded-[1px] border border-line" style={{ background: PHOTO_COOL }} />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-[17px] font-bold">Strip</span>
                  <span className="font-mono text-[10px] text-muted">2–4 pose · berdua</span>
                </div>
                <p className="mt-1 max-w-[180px] text-[12.5px] leading-relaxed text-muted">
                  Dua kolom, host dan guest.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Template */}
        <section id="template" className="border-b border-line">
          <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-[24px] font-bold tracking-tight">Template</h2>
              <p className="text-[12px] text-muted">Ganti filter dan nama sebelum unduh.</p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {PRESET_OVERLAYS.map((tpl) => {
                const sticker = tpl.layers.find((layer) => layer.type === 'image')?.src;
                return (
                  <div key={tpl.id} className="overflow-hidden rounded-md shadow-[4px_5px_0_-1px_rgba(28,25,19,0.08)]">
                    <div
                      className="relative flex aspect-[4/5] flex-col justify-end p-3"
                      style={{ background: templateBackground(tpl.baseColor, tpl.gradient) }}
                    >
                      {sticker ? (
                        <img
                          src={sticker}
                          alt=""
                          aria-hidden="true"
                          className="absolute right-2.5 top-2.5 h-8 w-8 rotate-6 opacity-90"
                        />
                      ) : null}
                      <span className="w-fit rounded-[3px] bg-paper/95 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-ink">
                        {tpl.name}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-b border-line">
          <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
            <h2 className="font-display text-[24px] font-bold tracking-tight">Sering ditanya</h2>
            <div className="mt-5 divide-y divide-line border-y border-line">
              {faqs.map((item) => (
                <details key={item.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[13.5px] font-bold text-ink marker:hidden">
                    {item.q}
                    <span className="mt-0.5 text-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-2 pr-8 text-[13px] leading-relaxed text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Dukungan */}
        <section className="border-b border-line">
          <div className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="max-w-md">
              <h2 className="font-display text-[14px] font-bold tracking-tight text-ink">
                Gratis, tanpa iklan di dalam studio
              </h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                Server dan pengembangan kami biayai sendiri. Kalau hasil fotonya berguna, traktir kopi
                mulai Rp 5.000 lewat Saweria, seikhlasnya dan tidak wajib.
              </p>
            </div>
            <a
              href={SAWERIA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-ink px-5 text-[12.5px] font-bold text-paper transition-colors hover:bg-black"
            >
              <Coffee className="h-4 w-4" />
              Traktir kopi
            </a>
          </div>
        </section>

        {/* Penutup */}
        <section className="bg-accent text-ink">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-5 px-5 py-12 sm:flex-row sm:items-center sm:px-8">
            <h2 className="font-display text-[26px] font-bold tracking-tight">Siap foto?</h2>
            <div className="flex gap-3">
              <Link
                href="/studio?mode=solo"
                className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-ink px-5 text-[12.5px] font-bold text-paper transition-colors hover:bg-black"
              >
                <Camera className="h-4 w-4" />
                Foto solo
              </Link>
              <Link
                href="/studio?mode=duo"
                className="inline-flex h-11 items-center rounded-[10px] border border-ink/40 px-5 text-[12.5px] font-bold text-ink transition-colors hover:border-ink"
              >
                Foto berdua
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-paper">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-7 text-[11.5px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2">
            <StripMark className="h-5 w-5 text-ink" />
            <span className="font-bold text-ink">Photoyook</span>
            <span>Photobooth online gratis.</span>
          </div>
          <nav className="flex gap-5" aria-label="Navigasi footer">
            <a href="#ukuran" className="transition-colors hover:text-ink">Ukuran</a>
            <a href="#template" className="transition-colors hover:text-ink">Template</a>
            <a href="#faq" className="transition-colors hover:text-ink">FAQ</a>
            <Link href="/studio" className="transition-colors hover:text-ink">Studio</Link>
            <Link href="/privasi" className="transition-colors hover:text-ink">Privasi</Link>
            <a href={SAWERIA_URL} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-ink">Dukung</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
