import type { Metadata } from 'next';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { AdminProvider } from '@/context/AdminContext';
import { CustomerAuthProvider } from '@/context/CustomerAuthContext';
import { CustomerLayoutWrapper } from '@/components/layout/CustomerLayoutWrapper';
import {
  generateOrganizationSchema,
  generateWebsiteSchema,
  generateProductItemListSchema,
  DEFAULT_OG_IMAGE,
  SITE_URL
} from '@/utils/seoSchema';
import { products } from '@/data/products';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'The Pahadi Sher',
  title: {
    default: 'The Pahadi Sher | Official Store — Pure Himalayan Shilajit, Cow Ghee & Honey',
    template: '%s | The Pahadi Sher'
  },
  description: 'Official store of The Pahadi Sher (thepahadisher.com). 100% pure high-altitude Himalayan Shilajit Resin, Pure Cow Bilona Ghee, Raw Buransh Honey, Kashmiri Kesar & Herbal Teas direct from Uttarakhand.',
  keywords: ['The Pahadi Sher', 'Pahadi Sher', 'thepahadisher.com', 'ThePahadiSher', 'Himalayan Shilajit', 'Pure Shilajit 18000 ft', 'Pure Cow Ghee', 'Bilona Ghee', 'Buransh Honey', 'Kumaon Organic', 'Himalayan Products'],
  authors: [{ name: 'The Pahadi Sher', url: SITE_URL }],
  creator: 'The Pahadi Sher',
  publisher: 'The Pahadi Sher',
  icons: {
    icon: [
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon-48x48.png',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    title: 'The Pahadi Sher | Official Store — Pure Himalayan Shilajit & Mountain Treasures',
    description: '100% Pure High-Altitude Himalayan Shilajit, Pure Cow Bilona Ghee, Raw Wildflower Honey & Herbal Teas direct from Pithoragarh, Uttarakhand.',
    url: SITE_URL,
    siteName: 'The Pahadi Sher',
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'The Pahadi Sher Himalayan Wellness',
      },
    ],
    locale: 'en_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The Pahadi Sher | Pure Himalayan Shilajit, Cow Ghee & Honey',
    description: 'Official store of The Pahadi Sher — pure Himalayan wellness harvested from high-altitude Uttarakhand.',
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1B3626',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const organizationSchema = generateOrganizationSchema();
  const websiteSchema = generateWebsiteSchema();
  const productListSchema = generateProductItemListSchema(products);

  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productListSchema) }}
        />
      </head>
      <body className="bg-pahadi-offwhite text-pahadi-charcoal font-sans min-h-screen flex flex-col antialiased">
        <CustomerAuthProvider>
          <AdminProvider>
            <CartProvider>
              <WishlistProvider>
                <CustomerLayoutWrapper>{children}</CustomerLayoutWrapper>
              </WishlistProvider>
            </CartProvider>
          </AdminProvider>
        </CustomerAuthProvider>
      </body>
    </html>
  );
}
