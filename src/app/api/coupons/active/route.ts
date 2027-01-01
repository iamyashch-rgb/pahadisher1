import { NextResponse } from 'next/server';
import { readDb } from '@/utils/serverDb';
import { Coupon } from '@/types';

/**
 * Public read-only endpoint returning ONLY active, non-expired coupons
 * created in the Admin Panel (safe public fields only — no usage stats leaked).
 */
export async function GET() {
  try {
    const db = readDb();
    const rawCoupons: Coupon[] = Array.isArray(db.coupons) ? db.coupons : [];
    const todayStr = new Date().toISOString().split('T')[0];

    const activeCoupons = rawCoupons
      .filter((c) => {
        if (!c || !c.code) return false;
        if (c.status !== 'Active') return false;
        if (c.startDate && todayStr < c.startDate) return false;
        if (c.expiryDate && todayStr > c.expiryDate) return false;
        if (c.usageLimit && (c.usageCount || 0) >= c.usageLimit) return false;
        return true;
      })
      .map((c) => ({
        id: c.id,
        code: c.code.toUpperCase(),
        discountType: c.discountType,
        discountValue: c.discountValue,
        discountPercent: c.discountPercent ?? (c.discountType === 'flat' || c.discountType === 'free_shipping' ? 0 : c.discountValue),
        minOrderAmount: c.minOrderAmount || 0,
        maxDiscount: c.maxDiscount,
        startDate: c.startDate,
        expiryDate: c.expiryDate,
        applicableProductIds: c.applicableProductIds,
        applicableCategories: c.applicableCategories,
        status: 'Active' as const,
        description: c.description || '',
        usageCount: 0,
        usageLimit: 0,
        perCustomerLimit: c.perCustomerLimit || 1
      }));

    return NextResponse.json(
      { success: true, coupons: activeCoupons },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ success: false, coupons: [] }, { status: 500 });
  }
}
