import type { Metadata } from 'next';
import Link from 'next/link';
import { SAWERIA_URL } from '@/components/SupportCard';
import Reveal from '@/components/Reveal';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Photobooth Online Gratis — Foto Solo atau Berdua',
  description:
    'Fotoyuk adalah photobooth online gratis di browser. Foto solo jadi kertas 2R atau 4R, atau photo booth berdua lewat kode room. Langsung unduh, tanpa akun.',
  alternates: { canonical: '/' },
};

const faqs = [
  {
    q: 'Apakah Fotoyuk gratis?',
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
    a: 'Solo keluar sebagai strip 2R 600 × 1800 px berisi empat foto, atau 4R 1800 × 1200 px berisi empat foto grid 2×2. Mode berdua menghasilkan 750 × 1050 px. Semua diunduh sebagai PNG.',
  },
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: 'Fotoyuk',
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
      name: 'Fotoyuk',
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

/* Gradasi kertas foto: hangat dan hijau lembut, tanpa warna menyala */
const FRAMES = [
  'linear-gradient(165deg, #e8dfca, #c3b494)',
  'linear-gradient(165deg, #dbe0cf, #9fb098)',
  'linear-gradient(165deg, #e5dccb, #b9a98c)',
  'linear-gradient(165deg, #dbe0cf, #9fb098)',
];

function Sprockets() {
  return (
    <div className="flex w-[9px] shrink-0 flex-col justify-between py-0.5" aria-hidden="true">
      {Array.from({ length: 9 }).map((_, i) => (
        <span key={i} className="h-[7px] w-[9px] rounded-[1px] bg-paper/80" />
      ))}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-[2px]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Fotoyuk, beranda">
            <span className="grid h-7 w-7 place-items-center bg-ink font-display text-[14px] font-bold text-paper">
              F
            </span>
            <span className="font-display text-[17px] font-bold tracking-tight">Fotoyuk</span>
          </Link>
          <nav
            className="hidden items-center gap-8 font-mono text-[11px] uppercase tracking-[0.16em] text-muted sm:flex"
            aria-label="Navigasi utama"
          >
            <a href="#mode" className="transition-colors hover:text-ink">Mode</a>
            <a href="#ukuran" className="transition-colors hover:text-ink">Ukuran</a>
            <a href="#faq" className="transition-colors hover:text-ink">FAQ</a>
          </nav>
          <Link
            href="/studio?mode=solo"
            className="inline-block bg-accent px-4 py-2 text-[13px] font-semibold text-white shadow-[3px_3px_0_#2a251f] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#2a251f]"
          >
            Mulai foto
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        {/* Hero */}
        <section className="grid items-center gap-16 pb-20 pt-12 lg:grid-cols-[1fr_290px] lg:gap-20 lg:pt-16">
          <div>
            <p
              className="fade-up flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
              style={{ animationDelay: '0ms' }}
            >
              <span className="h-px w-7 bg-ink/30" aria-hidden="true" />
              Photobooth · foto instan
            </p>

            <h1
              className="fade-up mt-6 max-w-[15ch] font-display text-[46px] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-[68px]"
              style={{ animationDelay: '80ms' }}
            >
              Fotonya seru,{' '}
              <span className="relative inline-block">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-3px] bottom-[6px] top-[46%] -rotate-[0.6deg] bg-sage/70"
                />
                <span className="relative">hasilnya</span>
              </span>{' '}
              rapi.
            </h1>

            <p
              className="fade-up mt-7 max-w-[46ch] text-[15.5px] leading-[1.65] text-muted"
              style={{ animationDelay: '160ms' }}
            >
              Photobooth online di browser. Foto solo jadi kertas 2R atau 4R, atau berdua lewat satu
              kode room.
            </p>

            <div
              className="fade-up mt-9 flex flex-wrap items-center gap-x-7 gap-y-4"
              style={{ animationDelay: '240ms' }}
            >
              <Link
                href="/studio?mode=solo"
                className="inline-block bg-accent px-6 py-3.5 text-[14.5px] font-semibold text-white shadow-[4px_4px_0_#2a251f] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#2a251f]"
              >
                Mulai foto
              </Link>
              <Link
                href="/studio?mode=duo"
                className="text-[14px] font-medium underline decoration-1 underline-offset-[5px] transition-colors hover:text-accent"
              >
                atau ajak berdua
              </Link>
            </div>

            <p
              className="fade-up mt-10 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted"
              style={{ animationDelay: '320ms' }}
            >
              Gratis · tanpa akun · tanpa watermark
            </p>
          </div>

          {/* Strip hasil cetak, lengkap dengan perforasi film */}
          <div className="fade-up relative flex justify-center lg:justify-end" style={{ animationDelay: '200ms' }}>
            <span
              aria-hidden="true"
              className="font-hand absolute -top-7 left-0 rotate-[-4deg] text-[18px] text-ink/80 lg:left-[-14px]"
            >
              langsung jadi
            </span>
            <div className="w-[228px] rotate-[2deg] bg-ink p-2.5 shadow-[0_30px_55px_-30px_rgba(42,37,31,0.6)] transition-transform duration-500 hover:rotate-0">
              <div className="flex gap-2">
                <Sprockets />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between pb-0.5 font-mono text-[8px] uppercase tracking-[0.24em] text-paper/60">
                    <span>Fotoyuk</span>
                    <span>400</span>
                  </div>
                  {FRAMES.map((bg, i) => (
                    <div
                      key={i}
                      className={`foto-sweep aspect-[29/20] ${i === 1 ? '[&::after]:[animation-delay:2s]' : ''} ${i === 2 ? '[&::after]:[animation-delay:4s]' : ''} ${i === 3 ? '[&::after]:[animation-delay:6s]' : ''}`}
                      style={{ background: bg }}
                    />
                  ))}
                  <div className="flex items-center justify-between pt-0.5 font-mono text-[8px] uppercase tracking-[0.2em] text-paper/60">
                    <span>4 pose</span>
                    <span>2R</span>
                  </div>
                </div>
                <Sprockets />
              </div>
            </div>
          </div>
        </section>

        <hr className="border-t border-line" aria-hidden="true" />

        {/* Mode */}
        <section id="mode" className="scroll-mt-20 py-16">
          <Reveal>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">Mode</p>
            <h2 className="mt-3 font-display text-[30px] font-bold tracking-[-0.02em] sm:text-[36px]">
              Sendiri atau berdua?
            </h2>
          </Reveal>
          <div className="mt-9 grid gap-px border border-ink/15 bg-ink/15 sm:grid-cols-2">
            <Reveal className="bg-paper">
              <article className="h-full bg-paper p-7 transition-colors hover:bg-white">
                <span className="font-mono text-[11px] tracking-[0.2em] text-muted">01</span>
                <h3 className="mt-3 font-display text-[21px] font-bold tracking-tight">Solo</h3>
                <p className="mt-2.5 text-[14px] leading-relaxed text-muted">
                  Empat pose per kertas: strip 2R atau 4R. Foto, atur, unduh, selesai.
                </p>
                <Link
                  href="/studio?mode=solo"
                  className="mt-6 inline-block text-[14px] font-semibold underline decoration-1 underline-offset-[5px] transition-colors hover:text-accent"
                >
                  Mulai foto sendiri
                </Link>
              </article>
            </Reveal>
            <Reveal className="bg-paper" delay={100}>
              <article className="h-full bg-paper p-7 transition-colors hover:bg-white">
                <span className="font-mono text-[11px] tracking-[0.2em] text-muted">02</span>
                <h3 className="mt-3 font-display text-[21px] font-bold tracking-tight">Berdua</h3>
                <p className="mt-2.5 text-[14px] leading-relaxed text-muted">
                  Dua kamera, satu kode room. Hasilnya strip yang sama di dua layar.
                </p>
                <Link
                  href="/studio?mode=duo"
                  className="mt-6 inline-block text-[14px] font-semibold underline decoration-1 underline-offset-[5px] transition-colors hover:text-accent"
                >
                  Buat kode room
                </Link>
              </article>
            </Reveal>
          </div>
        </section>

        {/* Ukuran cetak */}
        <section id="ukuran" className="scroll-mt-20 border-t border-line py-16">
          <Reveal>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">Ukuran cetak</p>
            <h2 className="mt-3 font-display text-[30px] font-bold tracking-[-0.02em] sm:text-[36px]">
              Kertasnya pilih sendiri.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <div className="mt-11 flex flex-wrap items-end gap-x-16 gap-y-11">
              <div>
                <div className="flex h-[162px] w-[54px] flex-col gap-[4px] border border-ink/30 bg-white p-[5px] transition-transform duration-300 hover:-translate-y-1">
                  <div className="flex-1 bg-[linear-gradient(165deg,#e8dfca,#c3b494)]" />
                  <div className="flex-1 bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                  <div className="flex-1 bg-[linear-gradient(165deg,#d9d2c4,#a8a08e)]" />
                  <div className="flex-1 bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                </div>
                <h3 className="mt-4 font-display text-[15px] font-bold">Strip 2R</h3>
                <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  4 pose · 600×1800
                </span>
              </div>
              <div>
                <div className="grid h-[99px] w-[132px] grid-cols-2 grid-rows-2 gap-[4px] border border-ink/30 bg-white p-[5px] transition-transform duration-300 hover:-translate-y-1">
                  <div className="bg-[linear-gradient(165deg,#e8dfca,#c3b494)]" />
                  <div className="bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                  <div className="bg-[linear-gradient(165deg,#d9d2c4,#a8a08e)]" />
                  <div className="bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                </div>
                <h3 className="mt-4 font-display text-[15px] font-bold">4R</h3>
                <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  4 pose · 1800×1200
                </span>
              </div>
              <div>
                <div className="flex h-[106px] w-[78px] gap-[5px] border border-ink/30 bg-white p-[6px] transition-transform duration-300 hover:-translate-y-1">
                  <div className="flex flex-1 flex-col gap-[5px]">
                    <div className="flex-1 bg-[linear-gradient(165deg,#e8dfca,#c3b494)]" />
                    <div className="flex-1 bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                  </div>
                  <div className="flex flex-1 flex-col gap-[5px]">
                    <div className="flex-1 bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                    <div className="flex-1 bg-[linear-gradient(165deg,#e8dfca,#c3b494)]" />
                  </div>
                </div>
                <h3 className="mt-4 font-display text-[15px] font-bold">Strip</h3>
                <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  Berdua · 750×1050
                </span>
              </div>
              <p className="max-w-[210px] pb-1 text-[13px] leading-relaxed text-muted">
                Semua diunduh sebagai PNG, siap cetak atau langsung dikirim ke chat.
              </p>
            </div>
          </Reveal>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-line py-16">
          <div className="max-w-2xl">
            <Reveal>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">FAQ</p>
              <h2 className="mt-3 font-display text-[30px] font-bold tracking-[-0.02em] sm:text-[36px]">
                Sering ditanya.
              </h2>
            </Reveal>
            <Reveal delay={100}>
              <div className="mt-8">
                {faqs.map((item) => (
                  <details key={item.q} className="group border-b border-line py-4 first:border-t">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[14.5px] font-semibold transition-colors marker:hidden hover:text-accent">
                      {item.q}
                      <span
                        className="mt-0.5 font-mono text-[15px] text-muted transition-transform duration-200 group-open:rotate-45"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-2.5 max-w-[62ch] pr-8 text-[13.5px] leading-relaxed text-muted">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-8">
          <div>
            <span className="font-hand text-[20px]">Fotoyuk — photobooth online</span>
            <p className="mt-2 text-[12.5px] text-muted">
              Gratis selamanya. Kalau hasil fotonya berguna,{' '}
              <a
                href={SAWERIA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-ink underline decoration-1 underline-offset-[5px] transition-colors hover:text-accent"
              >
                traktir kopi
              </a>
              .
            </p>
          </div>
          <nav
            className="flex flex-wrap gap-6 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted"
            aria-label="Navigasi footer"
          >
            <a href="#mode" className="transition-colors hover:text-ink">Mode</a>
            <a href="#ukuran" className="transition-colors hover:text-ink">Ukuran</a>
            <a href="#faq" className="transition-colors hover:text-ink">FAQ</a>
            <Link href="/studio" className="transition-colors hover:text-ink">Studio</Link>
            <Link href="/privasi" className="transition-colors hover:text-ink">Privasi</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
