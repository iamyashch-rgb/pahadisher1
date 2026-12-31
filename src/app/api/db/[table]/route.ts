import { NextResponse } from 'next/server';
import { readDb, saveItem, deleteItem, getCollection, DatabaseStore } from '@/utils/serverDb';
import { supabase } from '@/utils/supabaseClient';
import { getVerifiedAdminSession, verifyOrderVerificationToken } from '@/utils/adminAuth';

const ALLOWED_TABLES = new Set<keyof DatabaseStore>([
  'products',
  'orders',
  'reviews',
  'coupons',
  'blog_posts',
  'customers',
  'categories',
  'store_settings',
  'shipping_config',
  'homepage_config',
  'inventory_logs',
  'carts',
  'wishlists'
]);

const ADMIN_ONLY_READ_TABLES = new Set<keyof DatabaseStore>([
  'orders',
  'customers',
  'inventory_logs',
  'coupons',
  'carts',
  'wishlists'
]);

const ADMIN_ONLY_WRITE_TABLES = new Set<keyof DatabaseStore>([
  'products',
  'categories',
  'coupons',
  'blog_posts',
  'store_settings',
  'shipping_config',
  'homepage_config',
  'inventory_logs',
  'carts',
  'wishlists'
]);

function isValidTable(table: string): table is keyof DatabaseStore {
  return ALLOWED_TABLES.has(table as keyof DatabaseStore);
}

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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ table: string }> }
) {
  try {
    const resolvedParams = await params;
    const rawTable = resolvedParams.table;

    if (!isValidTable(rawTable)) {
      return NextResponse.json({ success: false, error: 'Invalid collection.' }, { status: 400 });
    }

    const adminSession = await getVerifiedAdminSession();
    const isAdmin = Boolean(adminSession);

    if (ADMIN_ONLY_READ_TABLES.has(rawTable) && !isAdmin) {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
    }

    let collection = getCollection(rawTable);

    // Optional Supabase fetch when configured
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const { data, error } = await supabase.from(rawTable).select('*');
        if (!error && data && data.length > 0) {
          collection = data;
        }
      } catch {
        // Graceful fallback to serverDb
      }
    }

    if (!isAdmin) {
      if (rawTable === 'reviews' && Array.isArray(collection)) {
        collection = collection.filter((r: any) => !r.status || r.status === 'Approved');
      } else if (rawTable === 'products' && Array.isArray(collection)) {
        collection = collection.filter((p: any) => p.publishStatus !== 'Draft');
      } else if (rawTable === 'store_settings') {
        collection = sanitizePublicSettings(collection);
      }
    }

    return NextResponse.json(
      { success: true, data: collection },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to read collection.' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ table: string }> }
) {
  try {
    const resolvedParams = await params;
    const rawTable = resolvedParams.table;

    if (!isValidTable(rawTable)) {
      return NextResponse.json({ success: false, error: 'Invalid collection.' }, { status: 400 });
    }

    const adminSession = await getVerifiedAdminSession();
    const isAdmin = Boolean(adminSession);

    if (ADMIN_ONLY_WRITE_TABLES.has(rawTable) && !isAdmin) {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
    }

    const contentLength = Number(request.headers.get('content-length') || '0');
    if (contentLength > 200_000) {
      return NextResponse.json({ success: false, error: 'Payload too large.' }, { status: 413 });
    }

    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid request payload.' }, { status: 400 });
    }

    let payloadToSave: any = body;

    if (!isAdmin) {
      if (rawTable === 'reviews') {
        // Force public reviews to Pending so attackers cannot auto-approve or spoof verified buyers
        payloadToSave = {
          id: typeof body.id === 'string' ? body.id.slice(0, 80) : `rev-${Date.now()}`,
          productId: String(body.productId || '').slice(0, 100),
          author: String(body.author || body.customerName || 'Customer').slice(0, 80),
          customerName: String(body.customerName || body.author || 'Customer').slice(0, 80),
          rating: Math.min(5, Math.max(1, Number(body.rating) || 5)),
          title: String(body.title || '').slice(0, 120),
          comment: String(body.comment || '').slice(0, 2000),
          date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
          verifiedBuyer: false,
          status: 'Pending'
        };
      } else if (rawTable === 'orders') {
        const db = readDb();
        const existingOrder = (db.orders || []).find(
          (o: any) => o.id === body.id || o.orderNumber === body.orderNumber
        );
        if (existingOrder) {
          // Public callers cannot overwrite or alter existing orders
          return NextResponse.json({ success: false, error: 'Forbidden.' }, { status: 403 });
        }

        const verificationToken =
          typeof body.orderVerificationToken === 'string' ? body.orderVerificationToken : '';
        const isRazorpayPrepaid =
          typeof body.paymentMethod === 'string' &&
          body.paymentMethod.toLowerCase().includes('razorpay');
        const claimsPaid = body.paymentStatus === 'Paid';

        if (isRazorpayPrepaid || claimsPaid) {
          const verified = verificationToken ? verifyOrderVerificationToken(verificationToken) : null;
          if (!verified || verified.orderNumber !== body.orderNumber) {
            return NextResponse.json(
              { success: false, error: 'Invalid or missing payment verification token.' },
              { status: 403 }
            );
          }
        }

        // Strip internal token before storing; force safe initial order status
        const { orderVerificationToken: _unused, ...cleanOrder } = body;
        payloadToSave = {
          ...cleanOrder,
          status: 'Processing'
        };
      } else if (rawTable === 'customers') {
        // Restrict public customer sync to non-privileged profile fields (never expose PII via GET)
        payloadToSave = {
          id: typeof body.id === 'string' ? body.id.slice(0, 80) : `cust-${Date.now()}`,
          name: String(body.name || '').slice(0, 100),
          email: String(body.email || '').slice(0, 150),
          phone: String(body.phone || '').slice(0, 30),
          joinedDate: String(body.joinedDate || '').slice(0, 40),
          membershipBadge: String(body.membershipBadge || 'Himalayan Explorer').slice(0, 60),
          addresses: Array.isArray(body.addresses) ? body.addresses.slice(0, 10) : [],
          rewardPoints: typeof body.rewardPoints === 'number' ? Math.max(0, body.rewardPoints) : 0,
          pointsHistory: Array.isArray(body.pointsHistory) ? body.pointsHistory.slice(0, 50) : []
        };
      }
    }

    const savedInServer = saveItem(rawTable, payloadToSave);

    let savedInSupabase = false;
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const { error } = await supabase.from(rawTable).upsert(payloadToSave);
        savedInSupabase = !error;
      } catch {
        // Ignore Supabase missing table error
      }
    }

    return NextResponse.json({
      success: true,
      savedInServer,
      savedInSupabase,
      data: payloadToSave
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to save item.' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ table: string }> }
) {
  try {
    const adminSession = await getVerifiedAdminSession();
    if (!adminSession) {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
    }

    const resolvedParams = await params;
    const rawTable = resolvedParams.table;

    if (!isValidTable(rawTable)) {
      return NextResponse.json({ success: false, error: 'Invalid collection.' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing id parameter' }, { status: 400 });
    }

    const deletedInServer = deleteItem(rawTable, id);

    let deletedInSupabase = false;
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const { error } = await supabase.from(rawTable).delete().eq('id', id);
        deletedInSupabase = !error;
      } catch {
        // Ignore
      }
    }

    return NextResponse.json({
      success: true,
      deletedInServer,
      deletedInSupabase
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to delete item.' }, { status: 500 });
  }
}
