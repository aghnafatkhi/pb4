import type { Metadata } from 'next';
import StudioApp from '@/components/StudioApp';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Fotoyuk — Photobooth online gratis',
  description:
    'Photobooth online gratis di browser. Foto solo jadi strip 2R atau 4R, atau berdua lewat kode room. Unduh PNG tanpa akun.',
  alternates: { canonical: '/' },
};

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
        'Photobooth online gratis di browser untuk foto solo (strip 2R atau 4R) maupun photo booth berdua lewat kode room, dengan unduhan PNG tanpa watermark.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
      isFamilyFriendly: true,
    },
    {
      '@type': 'WebSite',
      name: 'Fotoyuk',
      url: SITE_URL,
      inLanguage: 'id-ID',
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StudioApp />
    </>
  );
}
