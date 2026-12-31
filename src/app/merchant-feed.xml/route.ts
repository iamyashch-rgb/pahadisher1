import { NextResponse } from 'next/server';
import { products } from '@/data/products';
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from '@/utils/seoSchema';

function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const activeProducts = products.filter(
    (p) => p.id !== 'prod-razorpay-test-service-1rs' && p.publishStatus !== 'Draft'
  );

  const itemsXml = activeProducts
    .map((product) => {
      const link = `${SITE_URL}/products/${product.slug}`;
      const rawImage = product.images[0] || DEFAULT_OG_IMAGE;
      const imageUrl = rawImage.startsWith('http') ? rawImage : `${SITE_URL}${rawImage}`;
      const description = (product.description || product.subtitle || product.name)
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 4900);
      const availability = product.inStock !== false ? 'in_stock' : 'out_of_stock';

      return `    <item>
      <g:id>${escapeXml(product.sku || product.id)}</g:id>
      <g:title>${escapeXml(product.name)}</g:title>
      <g:description>${escapeXml(description)}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      <g:image_link>${escapeXml(imageUrl)}</g:image_link>
      <g:price>${product.price.toFixed(2)} INR</g:price>
      <g:availability>${availability}</g:availability>
      <g:condition>new</g:condition>
      <g:brand>${escapeXml(SITE_NAME)}</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${escapeXml(SITE_NAME)} — Product Feed</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>Official Google Merchant Center product feed for ${escapeXml(SITE_NAME)}</description>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
    }
  });
}
