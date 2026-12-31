import type { Metadata } from 'next';
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from '@/utils/seoSchema';

export const metadata: Metadata = {
  title: 'All Products — Pure Himalayan Shilajit, Honey, Ghee & Herbal Teas',
  description: `Shop the complete collection of pure high-altitude Himalayan products from ${SITE_NAME}. Lab-tested Shilajit resin, A2 Bilona Ghee, raw wildflower honey, pickles & herbal teas.`,
  alternates: {
    canonical: `${SITE_URL}/products`
  },
  openGraph: {
    title: `All Himalayan Products | ${SITE_NAME}`,
    description: 'Shop authentic Shilajit, raw honey, Bilona ghee, herbal teas, and Kumaon superfoods.',
    url: `${SITE_URL}/products`,
    siteName: SITE_NAME,
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME} Products` }],
    type: 'website'
  }
};

export default function ProductsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
