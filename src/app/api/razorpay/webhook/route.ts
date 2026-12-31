import { NextResponse } from 'next/server';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      return NextResponse.json(
        { success: false, error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.' },
        { status: 500 }
      );
    }

    const signature = request.headers.get('x-razorpay-signature');
    if (!signature) {
      return NextResponse.json(
        { success: false, error: 'Missing x-razorpay-signature header.' },
        { status: 400 }
      );
    }

    // Must verify HMAC-SHA256 against the exact raw request body
    const rawBody = await request.text();
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'hex');
    const receivedBuf = Buffer.from(signature.trim(), 'hex');

    const isValid =
      expectedBuf.length > 0 &&
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isValid) {
      console.error('Invalid Razorpay webhook signature received.');
      return NextResponse.json(
        { success: false, error: 'Invalid webhook signature.' },
        { status: 400 }
      );
    }

    const event = JSON.parse(rawBody);
    const eventType = event?.event;
    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;

    console.info('Verified Razorpay webhook event:', {
      event: eventType,
      orderId: paymentEntity?.order_id || orderEntity?.id,
      paymentId: paymentEntity?.id,
      status: paymentEntity?.status || orderEntity?.status
    });

    // Return 200 promptly so Razorpay marks delivery as successful
    return NextResponse.json({
      success: true,
      received: true,
      event: eventType
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Webhook processing error' },
      { status: 500 }
    );
  }
}

