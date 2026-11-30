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
    a: 'Solo 2 pose keluar sebagai kertas 2R (750 × 1050 px), solo 4 pose sebagai 4R grid 2×2 (1125 × 750 px). Mode berdua menghasilkan strip 750 × 1050 px. Semua diunduh sebagai PNG.',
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

const FRAMES = [
  { bg: 'linear-gradient(155deg, #d8e3df, #a9c2bd)' },
  { bg: 'linear-gradient(155deg, #cfdcd6, #93aca6)' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="sticky top-0 z-40 border-b-[1.5px] border-ink bg-paper">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2" aria-label="Fotoyuk, beranda">
            <span className="inline-block -rotate-2 bg-ink px-2 py-0.5 text-[15px] font-black text-paper">
              F.
            </span>
            <span className="text-[18px] font-extrabold tracking-tight">Fotoyuk</span>
          </Link>
          <nav
            className="hidden items-center gap-7 text-[13px] font-medium text-muted sm:flex"
            aria-label="Navigasi utama"
          >
            <a href="#mode" className="transition-colors hover:text-accent">Mode</a>
            <a href="#ukuran" className="transition-colors hover:text-accent">Ukuran</a>
            <a href="#faq" className="transition-colors hover:text-accent">FAQ</a>
          </nav>
          <Link
            href="/studio?mode=solo"
            className="inline-block rounded-[3px] border-[1.5px] border-ink bg-accent px-4 py-2 text-[13px] font-bold text-white shadow-[3px_3px_0_#2e3440] transition-transform hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#2e3440]"
          >
            Mulai foto
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        {/* Hero */}
        <section className="grid items-center gap-14 pb-20 pt-14 lg:grid-cols-[1fr_400px] lg:pt-20">
          <div>
            <span
              className="fade-up inline-block -rotate-2 rounded-full border-[1.5px] border-ink bg-white px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em]"
              style={{ animationDelay: '0ms' }}
            >
              Gratis · tanpa akun
            </span>
            <h1
              className="fade-up mt-7 max-w-xl text-[42px] font-black leading-[1.04] tracking-[-0.04em] sm:text-[60px]"
              style={{ animationDelay: '90ms' }}
            >
              Fotonya seru,{' '}
              <span className="inline-block -rotate-1 bg-teal px-1 text-paper">hasilnya</span> rapi.
            </h1>
            <p
              className="fade-up mt-6 max-w-md text-[16px] leading-relaxed text-muted"
              style={{ animationDelay: '180ms' }}
            >
              Photobooth online di browser. Foto solo jadi kertas 2R atau 4R, atau berdua lewat satu
              kode room. Tanpa akun, tanpa watermark.
            </p>
            <div
              className="fade-up mt-9 flex flex-wrap items-center gap-x-6 gap-y-4"
              style={{ animationDelay: '270ms' }}
            >
              <Link
                href="/studio?mode=solo"
                className="inline-block rounded-[3px] border-[1.5px] border-ink bg-accent px-7 py-4 text-[15px] font-bold text-white shadow-[5px_5px_0_#2e3440] transition-transform hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[3px_3px_0_#2e3440]"
              >
                Mulai foto
              </Link>
              <Link
                href="/studio?mode=duo"
                className="text-[14px] font-semibold underline decoration-2 underline-offset-4 transition-colors hover:text-accent hover:decoration-[3px]"
              >
                atau ajak berdua →
              </Link>
            </div>
          </div>

          {/* Strip hasil cetak */}
          <div className="fade-up relative pb-14 pt-6" style={{ animationDelay: '200ms' }}>
            <span
              aria-hidden="true"
              className="font-hand absolute -right-2 top-0 rotate-[8deg] text-[19px] text-ink"
            >
              2 detik jadi →
            </span>
            <div className="relative mx-auto w-[270px] rotate-[2.5deg] rounded-[3px] border border-line bg-white p-3.5 shadow-[0_24px_50px_-24px_rgba(46,52,64,0.45)] transition-transform duration-500 hover:rotate-0">
              <span
                aria-hidden="true"
                className="absolute -top-4 left-1/2 h-8 w-[110px] -translate-x-1/2 -rotate-3 bg-[rgba(94,158,160,0.35)] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-3.5 -right-8 h-8 w-[90px] rotate-45 bg-[rgba(94,158,160,0.35)] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
              />
              <div className="space-y-2.5" aria-hidden="true">
                {FRAMES.map((frame, i) => (
                  <div
                    key={i}
                    className={`foto-sweep aspect-[4/3] rounded-[2px] ${i === 1 ? '[&::after]:[animation-delay:2s]' : ''}`}
                    style={{ background: frame.bg }}
                  />
                ))}
              </div>
              <div className="mt-3 flex items-end justify-between border-t border-line pt-2.5">
                <span className="font-mono text-[10px] font-medium tracking-[0.18em]">FOTOYUK</span>
                <span className="font-mono text-[10px] tracking-[0.14em] text-muted">2 POSE · 2R</span>
              </div>
            </div>
          </div>
        </section>

        <hr className="border-t border-dashed border-line" aria-hidden="true" />

        {/* Mode */}
        <section id="mode" className="scroll-mt-20 py-16">
          <Reveal>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Mode</p>
            <h2 className="mt-3 text-[28px] font-extrabold tracking-tight sm:text-[34px]">
              Sendiri atau berdua?
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            <Reveal delay={0}>
              <article className="rounded-[3px] border-[1.5px] border-ink bg-white p-7 shadow-[4px_4px_0_#2e3440] transition-all hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[6px_6px_0_#f04e23]">
                <h3 className="flex items-center gap-3 text-[20px] font-extrabold">
                  <span className="rounded-[2px] bg-ink px-2 py-0.5 font-mono text-[11px] font-medium text-paper">
                    01
                  </span>
                  Solo
                </h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  2 atau 4 pose, hasil kertas 2R atau 4R. Foto, atur, unduh, selesai.
                </p>
                <Link
                  href="/studio?mode=solo"
                  className="mt-5 inline-block text-[14px] font-bold underline decoration-2 underline-offset-4 transition-colors hover:text-accent hover:decoration-[3px]"
                >
                  Mulai foto sendiri →
                </Link>
              </article>
            </Reveal>
            <Reveal delay={120}>
              <article className="rounded-[3px] border-[1.5px] border-ink bg-white p-7 shadow-[4px_4px_0_#2e3440] transition-all hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[6px_6px_0_#f04e23]">
                <h3 className="flex items-center gap-3 text-[20px] font-extrabold">
                  <span className="rounded-[2px] bg-ink px-2 py-0.5 font-mono text-[11px] font-medium text-paper">
                    02
                  </span>
                  Berdua
                </h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  Dua kamera, satu kode room. Hasilnya strip yang sama di dua layar.
                </p>
                <Link
                  href="/studio?mode=duo"
                  className="mt-5 inline-block text-[14px] font-bold underline decoration-2 underline-offset-4 transition-colors hover:text-accent hover:decoration-[3px]"
                >
                  Buat kode room →
                </Link>
              </article>
            </Reveal>
          </div>
        </section>

        {/* Ukuran cetak */}
        <section id="ukuran" className="scroll-mt-20 border-t border-dashed border-line py-16">
          <Reveal>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Ukuran cetak</p>
            <h2 className="mt-3 text-[28px] font-extrabold tracking-tight sm:text-[34px]">
              Kertasnya pilih sendiri.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <div className="mt-10 flex flex-wrap items-end gap-x-14 gap-y-10">
              <div>
                <div className="flex h-[104px] w-[76px] flex-col gap-[5px] rounded-[2px] border-2 border-ink bg-white p-1.5 transition-transform hover:-translate-y-1 hover:-rotate-2">
                  <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#d8e3df,#a9c2bd)]" />
                  <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#cfdcd6,#93aca6)]" />
                </div>
                <h3 className="mt-4 text-[15px] font-extrabold">2R</h3>
                <span className="mt-1 block font-mono text-[10.5px] tracking-[0.1em] text-muted">
                  2 POSE · 750×1050
                </span>
              </div>
              <div>
                <div className="flex h-[86px] w-[128px] flex-row gap-[5px] rounded-[2px] border-2 border-ink bg-white p-1.5 transition-transform hover:-translate-y-1 hover:rotate-2">
                  <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#d8e3df,#a9c2bd)]" />
                  <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#cfdcd6,#93aca6)]" />
                </div>
                <h3 className="mt-4 text-[15px] font-extrabold">4R</h3>
                <span className="mt-1 block font-mono text-[10.5px] tracking-[0.1em] text-muted">
                  4 POSE · 1125×750
                </span>
              </div>
              <div>
                <div className="flex h-[104px] w-[76px] flex-row gap-[5px] rounded-[2px] border-2 border-ink bg-white p-1.5 transition-transform hover:-translate-y-1 hover:-rotate-2">
                  <div className="flex flex-1 flex-col gap-[5px]">
                    <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#d8e3df,#a9c2bd)]" />
                    <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#cfdcd6,#93aca6)]" />
                  </div>
                  <div className="flex flex-1 flex-col gap-[5px]">
                    <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#cfdcd6,#93aca6)]" />
                    <div className="flex-1 rounded-[1px] bg-[linear-gradient(155deg,#d8e3df,#a9c2bd)]" />
                  </div>
                </div>
                <h3 className="mt-4 text-[15px] font-extrabold">Strip</h3>
                <span className="mt-1 block font-mono text-[10.5px] tracking-[0.1em] text-muted">
                  BERDUA · 750×1050
                </span>
              </div>
              <p className="max-w-[200px] pb-1 text-[13px] leading-relaxed text-muted">
                Semua diunduh sebagai PNG, siap cetak atau langsung dikirim ke chat.
              </p>
            </div>
          </Reveal>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-dashed border-line py-16">
          <div className="max-w-2xl">
            <Reveal>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">FAQ</p>
              <h2 className="mt-3 text-[28px] font-extrabold tracking-tight sm:text-[34px]">
                Sering ditanya.
              </h2>
            </Reveal>
            <Reveal delay={100}>
              <div className="mt-7">
                {faqs.map((item) => (
                  <details key={item.q} className="group border-b border-line py-4 first:border-t">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[14.5px] font-bold transition-colors marker:hidden hover:text-accent">
                      {item.q}
                      <span
                        className="mt-0.5 text-muted transition-transform duration-200 group-open:rotate-45"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-2.5 pr-8 text-[13.5px] leading-relaxed text-muted">{item.a}</p>
                  </details>
                ))}
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t-[1.5px] border-ink">
        <div className="mx-auto flex max-w-5xl flex-col gap-5 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <span className="font-hand text-[21px]">Fotoyuk — photobooth online</span>
            <p className="mt-1.5 text-[12.5px] text-muted">
              Gratis selamanya. Kalau hasil fotonya berguna,{' '}
              <a
                href={SAWERIA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-ink underline decoration-2 underline-offset-4 transition-colors hover:text-accent hover:decoration-[3px]"
              >
                traktir kopi →
              </a>
            </p>
          </div>
          <nav className="flex gap-6 text-[13px] font-medium text-muted" aria-label="Navigasi footer">
            <a href="#mode" className="transition-colors hover:text-accent">Mode</a>
            <a href="#ukuran" className="transition-colors hover:text-accent">Ukuran</a>
            <a href="#faq" className="transition-colors hover:text-accent">FAQ</a>
            <Link href="/studio" className="transition-colors hover:text-accent">Studio</Link>
            <Link href="/privasi" className="transition-colors hover:text-accent">Privasi</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
