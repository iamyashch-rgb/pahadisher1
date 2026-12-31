import React from 'react';
import type { Metadata } from 'next';
import { products } from '@/data/products';
import { reviews as allReviews } from '@/data/reviews';
import {
  SITE_URL,
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  generateProductSchema,
  generateBreadcrumbSchema,
  generateOrganizationSchema
} from '@/utils/seoSchema';
import ProductDetailClient from '@/components/product/ProductDetailClient';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return products
    .filter((p) => p.id !== 'prod-razorpay-test-service-1rs')
    .map((product) => ({
      slug: product.slug
    }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = products.find((p) => p.slug === slug);

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'Explore pure Himalayan wellness products at The Pahadi Sher.'
    };
  }

  const canonicalUrl = `${SITE_URL}/products/${product.slug}`;
  const rawImage = product.images[0] || DEFAULT_OG_IMAGE;
  const imageUrl = rawImage.startsWith('http') ? rawImage : `${SITE_URL}${rawImage}`;
  const cleanDescription = (
    product.subtitle ||
    product.shortDescription ||
    product.description ||
    `Buy ${product.name} online from ${SITE_NAME}. 100% pure Himalayan origin.`
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);

  return {
    title: `${product.name} — Buy Pure Himalayan Online`,
    description: `${cleanDescription} Price: ₹${product.price}.`,
    alternates: {
      canonical: canonicalUrl
    },
    openGraph: {
      title: `${product.name} | ${SITE_NAME}`,
      description: cleanDescription,
      url: canonicalUrl,
      siteName: SITE_NAME,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 1200,
          alt: product.name
        }
      ],
      type: 'website'
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.name} | ${SITE_NAME}`,
      description: cleanDescription,
      images: [imageUrl]
    }
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = products.find((p) => p.slug === slug);

  if (!product) {
    return <ProductDetailClient />;
  }

  const productReviews = allReviews.filter(
    (r) => r.productId === product.id && (!r.status || r.status === 'Approved')
  );
  const productSchema = generateProductSchema(product, productReviews);
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: 'Home', url: SITE_URL },
    { name: 'Products', url: `${SITE_URL}/products` },
    { name: product.name, url: `${SITE_URL}/products/${product.slug}` }
  ]);
  const organizationSchema = generateOrganizationSchema();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <ProductDetailClient />
    </>
  );
}
