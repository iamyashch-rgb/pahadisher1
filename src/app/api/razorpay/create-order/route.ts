import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      amount,
      currency = 'INR',
      receipt,
      customerName,
      customerEmail,
      customerPhone,
      isCodAdvance = false,
      notes = {}
    } = body;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 1_000_000) {
      return NextResponse.json(
        { success: false, error: 'Invalid order amount' },
        { status: 400 }
      );
    }

    const normalizedCurrency = String(currency || 'INR').toUpperCase();
    if (normalizedCurrency !== 'INR') {
      return NextResponse.json(
        { success: false, error: 'Unsupported currency.' },
        { status: 400 }
      );
    }

    // Convert amount in Rupees to Paise (e.g. ₹1,499 -> 149900 paise)
    const amountInPaise = Math.round(numericAmount * 100);
    if (amountInPaise < 100) {
      return NextResponse.json(
        { success: false, error: 'Minimum payable amount for Razorpay is ₹1.00 (100 paise).' },
        { status: 400 }
      );
    }

    // Read Key & Secret strictly from server environment variables
    const keyId = (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

    if (!keyId || !keySecret) {
      console.error('Razorpay credentials missing in server environment.');
      return NextResponse.json(
        {
          success: false,
          error: 'Razorpay is not configured on the server. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
        },
        { status: 500 }
      );
    }

    // Razorpay receipt max length is 40 characters
    const razorpayOrderReceipt = String(receipt || `rcpt_${Date.now()}`).slice(0, 40);

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${auth}`
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: normalizedCurrency,
        receipt: razorpayOrderReceipt,
        notes: {
          ...notes,
          customer_name: String(customerName || 'Guest').slice(0, 250),
          customer_email: String(customerEmail || '').slice(0, 250),
          customer_phone: String(customerPhone || '').slice(0, 50),
          is_cod_advance: isCodAdvance ? 'true' : 'false',
          store: 'The Pahadi Sher'
        }
      }),
      cache: 'no-store'
    });

    const data = await res.json();

    if (!res.ok || !data?.id) {
      const errorDescription =
        data?.error?.description ||
        data?.error?.reason ||
        `Razorpay order API failed with status ${res.status}`;
      console.error('Razorpay create-order error:', res.status, data);
      return NextResponse.json(
        { success: false, error: errorDescription },
        { status: res.status >= 400 && res.status < 600 ? res.status : 502 }
      );
    }

    return NextResponse.json({
      success: true,
      orderId: data.id,
      amount: data.amount,
      amountRupees: numericAmount,
      currency: data.currency,
      keyId,
      receipt: data.receipt
    });
  } catch (error: any) {
    console.error('Error creating Razorpay order:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create payment order' },
      { status: 500 }
    );
  }
}
