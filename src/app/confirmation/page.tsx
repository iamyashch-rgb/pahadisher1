'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  CheckCircle2, Truck, ShieldCheck, ArrowRight, Download,
  Package, Clock, FileText, Printer, CreditCard
} from 'lucide-react';
import { CheckoutHeader } from '@/components/checkout/CheckoutHeader';
import { InvoiceData, downloadInvoiceFile, openPrintableInvoice } from '@/utils/invoiceGenerator';

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('orderNumber') || 'TPS-ORDER';
  const total = searchParams.get('total') || '0';
  const email = searchParams.get('email') || 'customer@example.com';
  const paymentId = searchParams.get('paymentId');
  const isService = searchParams.get('isService') === 'true';
  const isCodParam = searchParams.get('isCod') === 'true';
  const advanceParam = searchParams.get('advance');
  const balanceParam = searchParams.get('balance');
  const trackingCode =
    searchParams.get('trackingNumber') ||
    (isService ? 'NO-DISPATCH-SERVICE' : `TPS-EXP-${orderNumber.slice(-4)}`);

  const [invoiceData, setInvoiceData] = useState<InvoiceData | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('pahadi_last_invoice');
      if (saved) {
        const parsed = JSON.parse(saved) as InvoiceData;
        if (parsed.orderNumber === orderNumber) {
          setInvoiceData(parsed);
          return;
        }
      }
    } catch {
      // fall through to URL-based fallback invoice
    }

    // Build fallback invoice strictly from query params if localStorage wasn't found
    const totalNum = Number(total) || 0;
    const advanceNum = advanceParam ? Number(advanceParam) : isCodParam ? 0 : totalNum;
    const balanceNum = balanceParam ? Number(balanceParam) : isCodParam ? Math.max(0, totalNum - advanceNum) : 0;
    setInvoiceData({
      orderNumber,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      customerName: 'Valued Customer',
      email,
      phone: '—',
      address: {},
      items: [
        {
          name: `The Pahadi Sher Order (${orderNumber})`,
          quantity: 1,
          price: Math.max(0, totalNum - (isCodParam ? advanceNum : 0))
        }
      ],
      subtotal: Math.max(0, totalNum - (isCodParam ? advanceNum : 0)),
      discountAmount: 0,
      taxAmount: Math.round((totalNum * 0.05) / 1.05),
      shippingFee: isCodParam ? advanceNum : 0,
      totalAmount: totalNum,
      paymentMethod: isCodParam ? 'Cash on Delivery (Advance Paid)' : 'Razorpay Prepaid',
      isCod: isCodParam,
      codAdvancePaid: advanceNum,
      codBalanceDue: balanceNum,
      paymentId: paymentId || undefined,
      trackingNumber: trackingCode,
      isService
    });
  }, [orderNumber, total, email, paymentId, isService, isCodParam, advanceParam, balanceParam, trackingCode]);

  const handleDownloadBill = () => {
    if (!invoiceData) return;
    downloadInvoiceFile(invoiceData);
  };

  const handlePrintPdf = () => {
    if (!invoiceData) return;
    openPrintableInvoice(invoiceData);
  };

  const isCod = invoiceData?.isCod ?? isCodParam;
  const paidOnline = invoiceData
    ? isCod
      ? invoiceData.codAdvancePaid ?? invoiceData.shippingFee
      : invoiceData.totalAmount
    : Number(advanceParam ?? total) || 0;
  const balanceDue = invoiceData
    ? isCod
      ? invoiceData.codBalanceDue ?? 0
      : 0
    : Number(balanceParam ?? 0) || 0;

  return (
    <div className="min-h-screen bg-pahadi-offwhite flex flex-col justify-between font-poppins">
      <CheckoutHeader currentStep={6} />

      <main className="flex-1 py-12 flex items-center justify-center">
        <div className="max-w-2xl w-full mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="bg-pahadi-paper p-8 sm:p-12 rounded-3xl border-2 border-pahadi-gold/60 shadow-2xl text-center space-y-6 relative overflow-hidden"
          >
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-pahadi-gold/20 rounded-full blur-2xl pointer-events-none" />

            <div className="w-20 h-20 bg-pahadi-green text-pahadi-gold rounded-full flex items-center justify-center mx-auto shadow-lg ring-4 ring-pahadi-gold/30">
              <CheckCircle2 className="w-12 h-12 stroke-[2.2]" />
            </div>

            <div className="space-y-2">
              <span className="bg-emerald-100 text-emerald-900 text-xs font-sans font-bold uppercase tracking-widest px-3 py-1 rounded-full inline-block">
                Order Confirmed &amp; Received
              </span>
              <h1 className="font-playfair text-3xl sm:text-4xl font-bold text-pahadi-green">
                Thank You for Your Order!
              </h1>
              <p className="text-xs sm:text-sm text-pahadi-charcoal-muted font-sans max-w-lg mx-auto leading-relaxed">
                Your order <strong className="font-mono text-pahadi-green">{orderNumber}</strong> has been placed successfully. Download or print your official tax invoice below.
              </p>
            </div>

            {/* Receipt Summary Card */}
            <div className="bg-white p-6 rounded-2xl border border-pahadi-sand text-left text-xs space-y-3.5 shadow-xs">
              <div className="flex justify-between border-b border-pahadi-sand pb-2.5">
                <span className="text-pahadi-charcoal-muted flex items-center space-x-1.5">
                  <FileText className="w-3.5 h-3.5 text-pahadi-brown" />
                  <span>Order Reference:</span>
                </span>
                <strong className="font-mono text-pahadi-green text-sm">{orderNumber}</strong>
              </div>

              <div className="flex justify-between border-b border-pahadi-sand pb-2.5">
                <span className="text-pahadi-charcoal-muted flex items-center space-x-1.5">
                  <Package className="w-3.5 h-3.5 text-pahadi-brown" />
                  <span>Grand Total:</span>
                </span>
                <strong className="font-sans text-pahadi-green text-sm font-bold">₹{total}</strong>
              </div>

              <div className="flex justify-between border-b border-pahadi-sand pb-2.5">
                <span className="text-pahadi-charcoal-muted flex items-center space-x-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{isCod ? 'Advance Paid Online:' : 'Paid Online (Razorpay):'}</span>
                </span>
                <strong className="font-mono text-emerald-800 text-sm font-bold">₹{paidOnline}</strong>
              </div>

              {isCod && (
                <div className="flex justify-between border-b border-pahadi-sand pb-2.5">
                  <span className="text-amber-900 font-semibold flex items-center space-x-1.5">
                    <Truck className="w-3.5 h-3.5 text-amber-700" />
                    <span>Balance Due to Delivery Agent:</span>
                  </span>
                  <strong className="font-mono text-amber-900 text-sm font-extrabold">₹{balanceDue}</strong>
                </div>
              )}

              <div className="flex justify-between border-b border-pahadi-sand pb-2.5">
                <span className="text-pahadi-charcoal-muted flex items-center space-x-1.5">
                  <Truck className="w-3.5 h-3.5 text-pahadi-brown" />
                  <span>{isService ? 'Fulfillment:' : 'Estimated Delivery:'}</span>
                </span>
                <strong className={isService ? 'text-emerald-800 font-semibold' : 'text-pahadi-brown font-semibold'}>
                  {isService ? 'No Dispatch — Direct Online Payment Service' : '2 - 4 Business Days (Himalayan Express Air)'}
                </strong>
              </div>

              <div className="flex justify-between">
                <span className="text-pahadi-charcoal-muted flex items-center space-x-1.5">
                  <Clock className="w-3.5 h-3.5 text-pahadi-brown" />
                  <span>Live Tracking Number:</span>
                </span>
                <strong className="font-mono text-pahadi-green font-bold">{trackingCode}</strong>
              </div>

              {paymentId && (
                <div className="flex justify-between border-t border-pahadi-sand pt-2.5">
                  <span className="text-pahadi-charcoal-muted flex items-center space-x-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Razorpay Payment ID:</span>
                  </span>
                  <strong className="font-mono text-emerald-800 font-bold">{paymentId}</strong>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={handlePrintPdf}
                disabled={!invoiceData}
                className="bg-white border border-pahadi-border text-pahadi-green px-6 py-3.5 rounded-xl text-xs uppercase font-bold tracking-wider flex items-center justify-center space-x-2 hover:bg-pahadi-sand transition-all shadow-xs disabled:opacity-50"
              >
                <Printer className="w-4 h-4 text-pahadi-brown" />
                <span>Print / Save PDF Bill</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadBill}
                disabled={!invoiceData}
                className="bg-white border border-pahadi-green/30 text-pahadi-green px-6 py-3.5 rounded-xl text-xs uppercase font-bold tracking-wider flex items-center justify-center space-x-2 hover:bg-emerald-50 transition-all shadow-xs disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-emerald-700" />
                <span>Download Invoice</span>
              </button>

              <Link
                href="/products"
                className="bg-pahadi-green text-pahadi-gold px-8 py-3.5 rounded-xl text-xs uppercase font-bold tracking-wider flex items-center justify-center space-x-2 hover:bg-pahadi-green-light shadow-md transition-all"
              >
                <span>Continue Shopping</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="pt-3 border-t border-pahadi-sand/60 flex items-center justify-center space-x-2 text-[11px] text-pahadi-brown font-medium">
              <ShieldCheck className="w-4 h-4 text-pahadi-gold" />
              <span>100% Authentic Kumaon Village Harvest</span>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center font-playfair">Loading order confirmation receipt...</div>}>
      <ConfirmationContent />
    </Suspense>
  );
}
