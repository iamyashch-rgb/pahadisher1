export interface InvoiceOrderItem {
  name: string;
  variantName?: string;
  sku?: string;
  quantity: number;
  price: number;
}

export interface InvoiceData {
  orderNumber: string;
  date: string;
  customerName: string;
  email: string;
  phone: string;
  address: {
    street?: string;
    landmark?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  items: InvoiceOrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  pointsDiscount?: number;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: string;
  isCod: boolean;
  codAdvancePaid?: number;
  codBalanceDue?: number;
  paymentId?: string;
  trackingNumber?: string;
  isService?: boolean;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildInvoiceHtml(invoice: InvoiceData): string {
  const rows = invoice.items
    .map((item, idx) => {
      const lineTotal = item.price * item.quantity;
      return `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e5dfc9;color:#455248;">${idx + 1}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5dfc9;">
          <strong style="color:#1b3626;">${escapeHtml(item.name)}</strong>
          ${item.variantName ? `<br/><span style="font-size:11px;color:#664936;">Variant: ${escapeHtml(item.variantName)}</span>` : ''}
          ${item.sku ? `<span style="font-size:11px;color:#664936;"> • SKU: ${escapeHtml(item.sku)}</span>` : ''}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5dfc9;text-align:center;">${item.quantity}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5dfc9;text-align:right;">&#8377;${item.price.toFixed(2)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5dfc9;text-align:right;font-weight:700;color:#1b3626;">&#8377;${lineTotal.toFixed(2)}</td>
      </tr>`;
    })
    .join('');

  const fullAddress = [
    invoice.address?.street,
    invoice.address?.landmark,
    invoice.address?.city,
    invoice.address?.state,
    invoice.address?.pincode
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(', ');

  const paidOnline = invoice.isCod ? (invoice.codAdvancePaid ?? invoice.shippingFee) : invoice.totalAmount;
  const dueOnDelivery = invoice.isCod ? Math.max(0, invoice.codBalanceDue ?? (invoice.totalAmount - paidOnline)) : 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Tax Invoice - ${escapeHtml(invoice.orderNumber)} | The Pahadi Sher</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 24px; background: #f5f2ea; color: #1c241e; }
    .invoice { max-width: 780px; margin: 0 auto; background: #fff; border: 1px solid #d8ceb0; border-radius: 14px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1b3626; padding-bottom: 18px; margin-bottom: 20px; }
    .brand { font-size: 24px; font-weight: 800; color: #1b3626; margin: 0; }
    .sub { font-size: 11px; color: #664936; margin: 4px 0 0; }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: ${invoice.isCod ? '#fef3c7' : '#d1fae5'}; color: ${invoice.isCod ? '#92400e' : '#065f46'}; }
    .grid { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 22px; font-size: 12px; line-height: 1.6; }
    .box { flex: 1; background: #faf6f0; border: 1px solid #e5dfc9; border-radius: 10px; padding: 14px; }
    .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #664936; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 20px; }
    thead th { background: #1b3626; color: #faf6f0; padding: 10px 8px; text-align: left; font-size: 11px; text-transform: uppercase; }
    .summary { width: 320px; margin-left: auto; font-size: 13px; }
    .summary-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #eee7d6; }
    .summary-total { display: flex; justify-content: space-between; padding: 12px 0 8px; font-size: 17px; font-weight: 800; color: #1b3626; border-top: 2px solid #1b3626; margin-top: 6px; }
    .pay-box { margin-top: 22px; padding: 14px 16px; border-radius: 10px; border: 1.5px solid ${invoice.isCod ? '#d97706' : '#059669'}; background: ${invoice.isCod ? '#fffbeb' : '#ecfdf5'}; font-size: 13px; }
    .pay-row { display: flex; justify-content: space-between; padding: 4px 0; font-weight: 700; }
    .actions { text-align: center; margin-top: 24px; }
    .btn { background: #1b3626; color: #f5d380; border: none; padding: 10px 22px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .footer { margin-top: 24px; padding-top: 12px; border-top: 1px solid #e5dfc9; font-size: 11px; color: #664936; text-align: center; }
    @media print {
      body { background: #fff; padding: 0; }
      .invoice { border: none; padding: 12px; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="invoice">
    <div class="header">
      <div>
        <h1 class="brand">The Pahadi Sher</h1>
        <p class="sub">Pure Himalayan Wellness &bull; Pithoragarh, Uttarakhand - 262501<br/>thepahadisher.com &bull; Support: +91 9997408567</p>
      </div>
      <div style="text-align:right;">
        <strong style="font-size:16px;color:#1b3626;">TAX INVOICE</strong><br/>
        <span style="font-size:12px;color:#664936;">Order #: <strong>${escapeHtml(invoice.orderNumber)}</strong></span><br/>
        <span style="font-size:11px;color:#664936;">Date: ${escapeHtml(invoice.date)}</span><br/>
        <div style="margin-top:6px;"><span class="badge">${invoice.isCod ? 'Cash on Delivery (Advance Paid)' : 'Prepaid (Paid Online)'}</span></div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h4>Billed &amp; Shipped To</h4>
        <strong>${escapeHtml(invoice.customerName)}</strong><br/>
        ${fullAddress || '—'}<br/>
        Phone: ${escapeHtml(invoice.phone)}<br/>
        Email: ${escapeHtml(invoice.email)}
      </div>
      <div class="box">
        <h4>Order &amp; Payment Info</h4>
        Method: <strong>${escapeHtml(invoice.paymentMethod)}</strong><br/>
        ${invoice.paymentId ? `Razorpay Payment ID: <strong>${escapeHtml(invoice.paymentId)}</strong><br/>` : ''}
        ${invoice.trackingNumber ? `Tracking #: <strong>${escapeHtml(invoice.trackingNumber)}</strong><br/>` : ''}
        ${invoice.isService ? '<strong>Digital Service — No Physical Dispatch</strong>' : 'GST: 5% Organic Tax (Inclusive)'}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:40px;">#</th>
          <th>Product Description</th>
          <th style="width:60px;text-align:center;">Qty</th>
          <th style="width:100px;text-align:right;">Rate</th>
          <th style="width:110px;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="summary">
      <div class="summary-row"><span>Items Subtotal</span><span>&#8377;${invoice.subtotal.toFixed(2)}</span></div>
      ${invoice.discountAmount > 0 ? `<div class="summary-row" style="color:#047857;"><span>Coupon Discount ${invoice.couponCode ? `(${escapeHtml(invoice.couponCode)})` : ''}</span><span>-&#8377;${invoice.discountAmount.toFixed(2)}</span></div>` : ''}
      ${invoice.pointsDiscount && invoice.pointsDiscount > 0 ? `<div class="summary-row" style="color:#b45309;"><span>Credit Points Redeemed</span><span>-&#8377;${invoice.pointsDiscount.toFixed(2)}</span></div>` : ''}
      <div class="summary-row" style="color:#664936;font-size:11px;"><span>Included GST (5%)</span><span>&#8377;${invoice.taxAmount.toFixed(2)}</span></div>
      <div class="summary-row"><span>${invoice.isCod ? 'COD Shipping Advance' : 'Shipping Charge'}</span><span>${invoice.shippingFee === 0 ? '<strong style="color:#047857;">FREE</strong>' : `&#8377;${invoice.shippingFee.toFixed(2)}`}</span></div>
      <div class="summary-total"><span>Grand Total</span><span>&#8377;${invoice.totalAmount.toFixed(2)}</span></div>
    </div>

    <div class="pay-box">
      <div class="pay-row" style="color:#065f46;">
        <span>${invoice.isCod ? 'Advance Shipping Paid Online (Razorpay)' : 'Total Paid Online (Razorpay)'}</span>
        <span>&#8377;${paidOnline.toFixed(2)}</span>
      </div>
      <div class="pay-row" style="color:${dueOnDelivery > 0 ? '#92400e' : '#065f46'};border-top:1px dashed #d6c5a3;margin-top:6px;padding-top:8px;">
        <span>Balance Payable to Delivery Agent</span>
        <span>${dueOnDelivery > 0 ? `&#8377;${dueOnDelivery.toFixed(2)} (Cash / UPI on Delivery)` : '&#8377;0.00 (Fully Paid)'}</span>
      </div>
    </div>

    <div class="actions">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <div class="footer">
      This is a computer-generated tax invoice from The Pahadi Sher. No physical signature required.<br/>
      Thank you for supporting authentic Himalayan village artisans!
    </div>
  </div>
</body>
</html>`;
}

export function downloadInvoiceFile(invoice: InvoiceData): void {
  const html = buildInvoiceHtml(invoice);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ThePahadiSher-Invoice-${invoice.orderNumber}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openPrintableInvoice(invoice: InvoiceData): void {
  const html = buildInvoiceHtml(invoice);
  const win = window.open('', '_blank', 'width=860,height=900');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
  } else {
    // Fallback to direct file download if popups are blocked
    downloadInvoiceFile(invoice);
  }
}
