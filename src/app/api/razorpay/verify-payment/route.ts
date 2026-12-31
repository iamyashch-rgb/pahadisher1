import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { signOrderVerificationToken } from '@/utils/adminAuth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature
    } = body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: 'Missing required Razorpay payment response parameters'
        },
        { status: 400 }
      );
    }

    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      console.error('RAZORPAY_KEY_SECRET is missing in server environment.');
      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: 'Payment verification is not configured on the server.'
        },
        { status: 500 }
      );
    }

    // Server-Side HMAC-SHA256 Signature Calculation
    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(payload)
      .digest('hex');

    // Constant-time comparison to prevent timing attacks
    const expectedBuf = Buffer.from(expectedSignature, 'hex');
    const receivedBuf = Buffer.from(String(razorpay_signature).trim(), 'hex');

    const isSignatureValid =
      expectedBuf.length > 0 &&
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isSignatureValid) {
      console.error('Razorpay signature mismatch for order:', razorpay_order_id);
      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: 'Razorpay HMAC-SHA256 signature verification failed. Order will NOT be fulfilled.'
        },
        { status: 400 }
      );
    }

    // Signature is valid! Generate official Order Reference & Tracking ID
    const orderNumber = `TPS-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`;
    const trackingNumber = `TPS-EXP-${crypto.randomInt(100000, 1000000)}`;
    const orderVerificationToken = signOrderVerificationToken({
      orderNumber,
      paymentId: String(razorpay_payment_id),
      orderId: String(razorpay_order_id)
    });

    return NextResponse.json({
      success: true,
      verified: true,
      orderNumber,
      trackingNumber,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      orderVerificationToken,
      timestamp: new Date().toISOString()
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        verified: false,
        error: 'Server error during payment verification.'
      },
      { status: 500 }
    );
  }
}
