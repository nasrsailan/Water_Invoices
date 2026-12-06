import { tafqeet } from './tafqeet';
import { toast } from '../components/ui/Toast';
// import React from 'react';
// import { Droplet, PhoneCall } from 'lucide-react';


export interface InvoicePrintData {
  id: number;
  invoice_number: string;
  customer_name?: string;
  customer_civil_id?: string;
  customer_phone?: string;
  customer_address?: string;
  customer_district?: string;
  meter_serial?: string;
  reading_meter?: string;
  current_reading?: number | string;
  previous_reading?: number | string;
  consumption?: number | string;
  reading_date?: string;
  issue_date?: string;
  due_date?: string;
  subtotal?: number | string;
  tax_amount?: number | string;
  total_amount: number | string;
  remaining_amount?: number | string;
  previous_arrears?: number | string;
  discount_amount?: number | string;
  discount_name?: string;
  created_at?: string;
  status: 'Paid' | 'Unpaid' | 'Partial' | string;
}

import type { SystemSetting } from '../types';

export function generateWaterBillHtml(invoices: InvoicePrintData[], settings?: Partial<SystemSetting> | null): string {
  const companyName = settings?.company_name ;
  const footerNote = settings?.invoice_footer || 'يرجى الالتزام بالسداد في الموعد المحدد - شاكرين لكم حسن تعاونكم في ترشيد استهلاك المياه';

  const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const ticketsHtml = invoices.map((inv, index) => {
    const currentReading = inv.current_reading ?? (inv.previous_reading != null && inv.consumption != null ? Number(inv.previous_reading) + Number(inv.consumption) : '-');
    const prevReading = inv.previous_reading ?? '-';
    const consumption = inv.consumption ?? 0;
    const totalAmount = Number(inv.total_amount || 0);
    const discountAmount = Number(inv.discount_amount || 0);
    const taxAmount = Number(inv.tax_amount || 0);
    const subtotal = Number(inv.subtotal != null ? inv.subtotal : (totalAmount + discountAmount - taxAmount));
    const meterNumber = inv.meter_serial || inv.reading_meter || 'MTR-000000';
    const previousArrears = Number(inv.previous_arrears || 0);
    const netTotalDue = totalAmount + previousArrears;
    const formattedAmountText = tafqeet(netTotalDue);

    const issueDateObj = inv.issue_date ? new Date(inv.issue_date) : new Date();
    const monthYear = `${monthNames[issueDateObj.getMonth()]} ${issueDateObj.getFullYear()}`;
    const statusText = inv.status === 'Paid' ? 'مسددة' : inv.status === 'Partial' ? 'سداد جزئي' : 'غير مسددة';
    const statusClass = inv.status === 'Paid' ? 'stamp-paid' : 'stamp-unpaid';

    const cutSeparator = index < invoices.length - 1 ? `
      <div class="cut-separator">
        <span class="scissor">✁</span>
        <span class="cut-dash"></span>
        <span class="cut-label">خط قص الفاتورة (قص هنا)</span>
        <span class="cut-dash"></span>
        <span class="scissor">✁</span>
      </div>
    ` : '';

    return `
      <div class="bill-ticket">
        <!-- Continuous punch holes -->
        <!-- <div class="sprocket-holes right-sprocket">
          ${'<span></span>'.repeat(8)}
        </div>
        <div class="sprocket-holes left-sprocket">
          ${'<span></span>'.repeat(8)}
        </div> -->

        <!-- Watermark -->
        <div class="watermark-overlay">
          <div class="watermark-drop">💧</div>
          <div class="watermark-text">فاتورة مياه</div>
        </div>

        <div class="bill-content">
          <!-- 1. Header -->
          <div class="bill-header">
            <!-- Right: Organization & Customer Info -->
            <div class="header-right">
              <div class="org-name">${companyName}</div>
              <div class="info-line highlight-name">
                <span class="info-label">المطلوب من:</span>
                <span class="info-val font-bold">${inv.customer_name || 'مشترك عام'}</span>
              </div>
              <div class="info-line">
                <span class="info-label">المنطقـــة:</span>
                <span class="info-val">${inv.customer_district || '-----'}</span>
              </div>
              <div class="info-line">
                <span class="info-label">العنـــوان:</span>
                <span class="info-val">${inv.customer_address || '-----'}</span>
              </div>
              <div class="info-line">
                <span class="info-label">هاتف :</span>
                <span class="info-val">${inv.customer_phone ||'-----'}</span>
              </div>
            </div>

            <!-- Center: Logo & Title -->
            <div class="header-center">
              <div class="bill-logo-box">
                <div class="drop-icon">💧</div>
                <div class="bill-title-ar">فاتورة مياه</div>
                <div class="bill-title-en">Bill Water</div>
              </div>
              <div class="status-stamp ${statusClass}">
                الحالة: ${statusText}
              </div>
            </div>

            <!-- Left: Numbers & Dates -->
            <div class="header-left">
              <div class="meta-row">
                <span class="meta-label">رقم الفاتـورة:</span>
                <span class="meta-val font-sans">${inv.invoice_number}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">رقـم العــداد:</span>
                <span class="meta-val font-sans">${meterNumber}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">الشهـــــــر:</span>
                <span class="meta-val font-sans">${monthYear}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">تاريخ القراءة:</span>
                <span class="meta-val font-sans">${inv.reading_date || '-'}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">تاريخ الإصدار:</span>
                <span class="meta-val font-sans">${inv.issue_date || '-'}</span>
              </div>
            </div>
          </div>

          <!-- 2. Main Table -->
          <div class="bill-table-wrapper">
            <table class="bill-main-table">
              <thead>
                <tr>
                  <th colspan="2" class="th-blue text-center">قراءة العداد</th>
                  <th rowspan="2" class="th-blue text-center w-col">الاستهلاك</th>
                  <th rowspan="2" class="th-blue text-center">قيمة المياه</th>
                  <th rowspan="2" class="th-blue text-center">ضريبة / خدمات</th>
                  <th rowspan="2" class="th-blue text-center">خصم</th>
                  <th rowspan="2" class="th-blue text-center">المتأخرات</th>
                </tr>
                <tr>
                  <th class="th-sub text-center w-read">الحالية</th>
                  <th class="th-sub text-center w-read">السابقة</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="td-cell font-sans text-center font-bold">${currentReading}</td>
                  <td class="td-cell font-sans text-center">${prevReading}</td>
                  <td class="td-cell font-sans text-center font-bold text-blue-800">${consumption}</td>

                  <td class="td-cell font-sans text-center font-bold">${subtotal.toFixed(2)}</td>
                  <td class="td-cell font-sans text-center">${taxAmount.toFixed(2)}</td>
                  <td class="td-cell font-sans text-center font-bold text-emerald-700">${discountAmount.toFixed(2)}</td>
                  <td rowSpan="2" class="td-cell font-sans text-center">${previousArrears.toFixed(2)}</td>
                  
                </tr>
                <tr>
                  <td colspan="3" class="td-cell bg-slate-50 text-center font-bold ">
                    إجمالي استهلاك الشهر (${consumption} م³)
                  </td>
                  <td colspan="3" class="td-cell bg-slate-50 text-center font-sans font-bold text-sm">
                    ${totalAmount.toFixed(2)} 
                  </td>
                </tr> 
              </tbody>
            </table>
          </div>

          <!-- 3. Summary & Tafqeet Bar -->
          <div class="bill-summary-bar">
            <div class="tafqeet-section">
              <span class="tafqeet-title">إجمالي المستحق: </span>
              <span class="tafqeet-text">${formattedAmountText}</span>
            </div>
            <div class="total-amount-box">
              <span class="total-amount-val font-sans">${netTotalDue.toFixed(2)}</span>
              <span class="total-amount-curr">ريال</span>
            </div>
          </div>

          <!-- 4. Footer -->
          <div class="bill-footer">
            <div class="footer-notice">${footerNote}</div>
            <div class="footer-contacts">
              <span class="hotline">طوارئ المياه والشكاوى: <strong>(777737765 967+)</strong></span>
            </div>
          </div>
        </div>
      </div>
      ${cutSeparator}
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="UTF-8">
      <title>طباعة فواتير المياه</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 5mm 6mm;
        }

        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        body {
          margin: 0;
          padding: 0;
          background: #ffffff;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          color: #0f172a;
          direction: rtl;
        }

        /* 
         * Exact 9cm (90mm) height per bill ticket!
         * 3 tickets = 270mm, fits smoothly on 297mm A4 page
         */

        /* Global & Screen styles */
        .bill-ticket {
          position: relative;
          background: #ffffff;
          border: 1.5px solid #1e3a8a;
          border-radius: 3px;
          margin: 0 auto 8px auto;
          box-shadow: 0 2px 6px rgba(0,0,0,0.05);
          overflow: hidden;
          page-break-inside: avoid;
          break-inside: avoid;
          /* Exact 9cm (90mm) height per bill ticket: 3 tickets fit per A4 page! */
          height: 88mm;
          max-height: 88mm;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }

        /* Continuous sprocket holes on sides */
        .sprocket-holes {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 12px;
          display: flex;
          flex-direction: column;
          justify-content: space-around;
          align-items: center;
          z-index: 2;
          pointer-events: none;
        }
        .right-sprocket { right: 2px; }
        .left-sprocket { left: 2px; }
        .sprocket-holes span {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #f1f5f9;
          border: 1px solid #cbd5e1;
          display: block;
        }

        /* Faint Watermark */
        .watermark-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          opacity: 0.04;
          pointer-events: none;
          z-index: 1;
        }
        .watermark-drop {
          font-size: 70px;
          line-height: 1;
        }
        .watermark-text {
          font-size: 24px;
          font-weight: 900;
          color: #1e40af;
          letter-spacing: 1px;
        }

        .bill-content {
          position: relative;
          z-index: 3;
          padding: 5px 14px 4px 14px;
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          gap: 2px;
          box-sizing: border-box;
        }

        /* Header (Clear and readable, no extra gap) */
        .bill-header {
          display: grid;
          grid-template-columns: 1fr 115px 1fr;
          gap: 4px;
          align-items: start;
          border-bottom: 1.5px solid #1e3a8a;
          padding-bottom: 2px;
          margin-bottom: 0px;
        }

        .header-right {
          font-size: 10px;
          line-height: 1.25;
        }
        .org-name {
          font-size: 14px;
          font-weight: bolder;
          margin-bottom: 1px;
          white-space: nowrap;
        }
        .info-line {
          display: flex;
          align-items: baseline;
          gap: 4px;
          margin-bottom: 0.5px;
          font-size: 12px;
        }
        .info-label {
          color: #000000;
          font-weight: bold;
          white-space: nowrap;
        }
        .info-val {
          color: #0f172a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 12px;
        }
        .highlight-name .info-val {
          font-weight: bold;
          font-size: 12px;
        } 
        .header-right .font-bold {
          font-size: 12px;
        }
        .badge-tag {
          font-size: 8.5px;
          color: #64748b;
        }

        .header-center {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }
        .bill-logo-box {
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .drop-icon {
          color: #0284c7;
          width: 18px;
          height: 18px;
          margin-bottom: -2px;
        }
        .bill-title-ar {
          font-size: 12.5px;
          font-weight: bold;
          color: #1e3a8a;
        }
        .bill-title-en {
          font-size: 8.5px;
          font-weight: 700;
          color: #0369a1;
          letter-spacing: 0.5px;
        }
        .status-stamp {
          margin-top: 1px;
          border: 1px dashed #64748b;
          padding: 0 5px;
          border-radius: 3px;
          font-size: 8.5px;
          font-weight: 700;
        }
        .stamp-paid {
          color: #047857;
          border-color: #059669;
          background: #ecfdf5;
        }
        .stamp-unpaid {
          color: #b91c1c;
          border-color: #dc2626;
          background: #fef2f2;
        }

        .header-left {
          font-size: 9.5px;
          line-height: 1.28;
          padding-right: 4px;
        }
        .meta-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.5px;
        }
        .meta-label {
          color: #000000;
          font-weight: bold;
          font-size: 12px;
        }
        .meta-val {
          color: #0f172a;
          font-size: 12px;
        }

        /* Main Table - Directly under Header without gap */
        .bill-table-wrapper {
          margin: 0;
          padding: 0;
          margin-top: 10px;
        }
        .bill-main-table {
          width: 100%;
          border-collapse: collapse;
          border: 1.2px solid #1e3a8a;
        }
        .th-blue {
          background-color: #1e3a8a !important;
          color: #ffffff !important;
          font-size: 11px;
          font-weight: bold;
          padding: 2.5px 2px;
          border: 1px solid #172554;
        }
        .th-sub {
          background-color: #2563eb !important;
          color: #ffffff !important;
          font-size: 10px;
          font-weight: bold;
          padding: 1.5px;
          border: 1px solid #1d4ed8;
        }
        .w-col { width: 55px; }
        .w-read { width: 50px; }
        .w-desc { width: 50px; }
        .w-amt { width: 55px; }

        .td-cell {
          border: 1px solid #94a3b8;
          padding: 2.5px 2px;
          font-size: 12px;
          height: 16px;
        }

        /* Summary Bar - Immediately under Table */
        .bill-summary-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border: 1.5px solid #1e3a8a;
          background: #f8fafc;
          padding: 3px 8px;
          border-radius: 3px;
          margin: 0;
          margin-top: 10px;
        }
        .tafqeet-section {
          flex: 1;
          font-size: 9.5px;
          line-height: 1.2;
        }
        .tafqeet-title {
          font-weight: bold;
          color: #0f172a;
          font-size: 12px;
        }
        .tafqeet-text {
          font-weight: 700;
          color: #1e3a8a;
          margin-right: 4px;
          font-size: 12px;
        }
        .total-amount-box {
          display: flex;
          align-items: baseline;
          gap: 4px;
          background: #ffffff;
          border: 1.5px solid #2563eb;
          padding: 2px 8px;
          border-radius: 3px;
        }
        .total-amount-val {
          font-size: 13px;
          font-weight: 900;
          color: #1e3a8a;
        }
        .total-amount-curr {
          font-size: 9.5px;
          font-weight: 700;
          color: #475569;
        }

        /* Footer - Immediately under Summary Bar */
        .bill-footer {
          border-top: 1px solid #cbd5e1;
          padding-top: 2px;
          margin-top: auto;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 8px;
          color: #475569;
        }
        .footer-notice {
          font-weight: 600;
          font-size: 8px;
        }
        .footer-contacts {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 8px;
        }
        .hotline strong {
          color: #b91c1c;
          font-size: 9px;
        }
        .divider { 
          color: #cbd5e1; 
        }

        /* Cut Separator */
        .cut-separator {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          margin: 1.5mm 0 1.5mm 0;
          color: #64748b;
          font-size: 8px;
          page-break-inside: avoid;
        }
        .cut-dash {
          flex: 1;
          border-bottom: 1px dashed #94a3b8;
          height: 1px;
        }
        .cut-label {
          font-weight: 600;
          font-size: 1.5px;
          color: #64748b;
        }
        .scissor { 
          font-size: 10px; 
        }

        .font-sans { font-family: sans, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
        .font-bold { font-weight: bold; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
      </style>
    </head>
    <body>
      ${ticketsHtml}
    </body>
    </html>
  `;
}

/**
 * Triggers printing using a hidden iframe.
 * Completely immune to modal overflow/blank page issues in Chrome/Edge!
 */
export function printWaterBillsViaIframe(invoices: InvoicePrintData[], settings?: Partial<SystemSetting> | null): void {
  if (!invoices || invoices.length === 0) return;

  const htmlContent = generateWaterBillHtml(invoices, settings);

  // Remove any previous print frame if left over
  const existingFrame = document.getElementById('water-invoice-print-frame');
  if (existingFrame) {
    existingFrame.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'water-invoice-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    toast.error('تعذر فتح محرك الطباعة في المتصفح');
    return;
  }

  doc.open();
  doc.write(htmlContent);
  doc.close();

  // Give the browser a brief moment to render fonts and layout, then trigger print
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();

    // Clean up iframe after print dialog closes
    setTimeout(() => {
      iframe.remove();
    }, 2000);
  }, 250);
}
