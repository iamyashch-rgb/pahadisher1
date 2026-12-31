import { NextResponse } from 'next/server';
import { readDb } from '@/utils/serverDb';
import { supabase } from '@/utils/supabaseClient';
import { getVerifiedAdminSession } from '@/utils/adminAuth';

function sanitizePublicSettings(settings: any) {
  if (!settings || typeof settings !== 'object') return {};
  return {
    storeName: settings.storeName,
    currencySymbol: settings.currencySymbol,
    taxRatePercent: settings.taxRatePercent,
    freeShippingThreshold: settings.freeShippingThreshold,
    announcementBarText: settings.announcementBarText,
    announcementActive: settings.announcementActive,
    heroHeading: settings.heroHeading,
    heroSubheading: settings.heroSubheading,
    bannerTagline: settings.bannerTagline
  };
}

export async function GET() {
  try {
    const adminSession = await getVerifiedAdminSession();
    const isAdmin = Boolean(adminSession);
    const dbData = readDb();

    // Optionally attempt Supabase sync if configured
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const queries: Promise<any>[] = [
          Promise.resolve(supabase.from('products').select('*')),
          Promise.resolve(supabase.from('reviews').select('*')),
          Promise.resolve(supabase.from('blog_posts').select('*'))
        ];
        if (isAdmin) {
          queries.push(
            Promise.resolve(supabase.from('orders').select('*')),
            Promise.resolve(supabase.from('coupons').select('*')),
            Promise.resolve(supabase.from('customers').select('*'))
          );
        }

        const results = await Promise.all(queries);
        const sProds = results[0]?.data;
        const sReviews = results[1]?.data;
        const sBlogs = results[2]?.data;

        if (sProds && sProds.length > 0) dbData.products = sProds;
        if (sReviews && sReviews.length > 0) dbData.reviews = sReviews;
        if (sBlogs && sBlogs.length > 0) dbData.blog_posts = sBlogs;

        if (isAdmin) {
          const sOrders = results[3]?.data;
          const sCoupons = results[4]?.data;
          const sCusts = results[5]?.data;
          if (sOrders && sOrders.length > 0) dbData.orders = sOrders;
          if (sCoupons && sCoupons.length > 0) dbData.coupons = sCoupons;
          if (sCusts && sCusts.length > 0) dbData.customers = sCusts;
        }
      } catch {
        // Supabase unconfigured or missing tables, fall back cleanly
      }
    }

    if (!isAdmin) {
      // Public visitors NEVER receive orders, customers, inventory logs, coupons, carts, or private settings
      const publicData = {
        products: (dbData.products || []).filter((p: any) => p.publishStatus !== 'Draft'),
        categories: dbData.categories || [],
        reviews: (dbData.reviews || []).filter((r: any) => !r.status || r.status === 'Approved'),
        blog_posts: dbData.blog_posts || [],
        store_settings: sanitizePublicSettings(dbData.store_settings),
        shipping_config: dbData.shipping_config,
        homepage_config: dbData.homepage_config
      };

      return NextResponse.json(
        { success: true, data: publicData },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { success: true, data: dbData },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to load store data.' },
      { status: 500 }
    );
  }
}
