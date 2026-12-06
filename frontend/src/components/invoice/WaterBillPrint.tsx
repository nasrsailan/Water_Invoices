import React from 'react';
import { Droplet, PhoneCall } from 'lucide-react';
import { tafqeet } from '../../utils/tafqeet';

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

interface WaterBillPrintProps {
  invoices: InvoicePrintData[];
  settings?: {
    company_name?: string;
    tax_number?: string;
    invoice_footer?: string;
  } | null;
}

export const WaterBillPrint: React.FC<WaterBillPrintProps> = ({ invoices, settings }) => {
  const companyName = settings?.company_name ;

  return (
    <div className="water-print-container" dir="rtl">
      {invoices.map((inv, index) => {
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

        // Date extraction
        const issueDateObj = inv.issue_date ? new Date(inv.issue_date) : new Date();
        const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const monthYear = `${monthNames[issueDateObj.getMonth()]} ${issueDateObj.getFullYear()}`;

        return (
          <React.Fragment key={inv.id || index}>
            <div className="bill-ticket">
              {/* Paper side punch hole decoration (mimics continuous form) */}
              {/* <div className="sprocket-holes right-sprocket">
                {[...Array(9)].map((_, i) => (
                  <span key={i} className="hole" />
                ))}
              </div>
              <div className="sprocket-holes left-sprocket">
                {[...Array(9)].map((_, i) => (
                  <span key={i} className="hole" />
                ))}
              </div> */}

              {/* Watermark in background */}
              <div className="watermark-overlay">
                <div className="watermark-drop">💧</div>
                <div className="watermark-text">فاتورة مياه</div>
              </div>

              {/* Bill Content Wrapper */}
              <div className="bill-content">
                {/* 1. Header Row */}
                <div className="bill-header">
                  {/* Right Header: Organization & Customer Info */}
                  <div className="header-right">
                    <div className="org-name">{companyName}</div>
                    <div className="info-line highlight-name">
                      <span className="info-label ">المطلوب من الأخ:</span>
                      <span className="info-val font-bold">{inv.customer_name || 'مشترك عام'}</span>
                      {/* <span className="badge-tag">(مشترك)</span> */}
                    </div>
                    <div className="info-line">
                      <span className="info-label">المنطقـــــة:</span>
                      <span className="info-val">{inv.customer_district || '-----'}</span>
                    </div>
                    <div className="info-line">
                      <span className="info-label">العنـــــوان:</span>
                      <span className="info-val">{inv.customer_address || '-----'}</span>
                    </div>
                    <div className="info-line">
                      <span className="info-label">الهاتف:</span>
                      <span className="info-val">
                        {inv.customer_phone || '-----'}
                      </span>
                    </div>
                  </div>

                  {/* Center Header: Logo & Title */}
                  <div className="header-center">
                    <div className="bill-logo-box">
                      <Droplet size={28} className="drop-icon" />
                      <div className="bill-title-ar">فاتورة مياه</div>
                      <div className="bill-title-en">Bill Water</div>
                    </div>
                    <div className={`status-stamp ${inv.status === 'Paid' ? 'stamp-paid' : 'stamp-unpaid'}`}>
                      الحالة: {inv.status === 'Paid' ? 'مسددة' : inv.status === 'Partial' ? 'سداد جزئي' : 'غير مسددة'}
                    </div>
                  </div>

                  {/* Left Header: Bill Numbers & Dates */}
                  <div className="header-left">
                    {/* <div className="meta-row">
                      <span className="meta-label">الرقم الجغرافي:</span>
                      <span className="meta-val font-sans">{inv.customer_civil_id || inv.id}</span>
                    </div> */}
                    <div className="meta-row">
                      <span className="meta-label">رقم الفاتـورة:</span>
                      <span className="meta-val font-sans ">{inv.invoice_number}</span>
                    </div>
                    <div className="meta-row">
                      <span className="meta-label">رقـم العــداد:</span>
                      <span className="meta-val font-sans">{meterNumber}</span>
                    </div>
                    <div className="meta-row">
                      <span className="meta-label">الشهـــــــــر:</span>
                      <span className="meta-val ">{monthYear}</span>
                    </div>
                    <div className="meta-row">
                      <span className="meta-label">تاريخ القراءة:</span>
                      <span className="meta-val font-sans">{inv.reading_date || '-'}</span>
                    </div>
                    <div className="meta-row">
                      <span className="meta-label">تاريخ الإصدار:</span>
                      <span className="meta-val font-sans">{inv.issue_date || '-'}</span>
                    </div>
                    {/* <div className="meta-row">
                      <span className="meta-label">عـدد الشقـق:</span>
                      <span className="meta-val font-bold">1</span>
                    </div> */}
                  </div>
                </div>

                {/* 2. Main Double Table (Matched to image) */}
                <div className="bill-table-wrapper">
                  <table className="bill-main-table">
                    <thead>
                      <tr>
                        {/* Right Section: Meter Reading */}
                        <th colSpan={2} className="th-blue text-center">قراءة العداد</th>
                        <th rowSpan={2} className="th-blue text-center w-14">الاستهلاك</th>
                        {/* Middle Section: Charges */}
                        <th rowSpan={2} className="th-blue text-center">قيمة المياه</th>
                        <th rowSpan={2} className="th-blue text-center">ضريبة / خدمات</th>
                        <th rowSpan={2} className="th-blue text-center">خصم</th>
                        <th rowSpan={2} className="th-blue text-center">المتأخرات</th>
                        {/* <th rowSpan={2} className="th-blue text-center">المدفوعات</th> */}
                        {/* Left Section: Details & Sub-items */}
                        {/* <th rowSpan={2} className="th-blue text-center w-28">البيان</th>
                        <th rowSpan={2} className="th-blue text-center w-20">المبلغ</th> */}
                      </tr>
                      <tr>
                        <th className="th-sub text-center w-14">الحالية</th>
                        <th className="th-sub text-center w-14">السابقة</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {/* Readings */}
                        <td className="td-cell font-sans text-center font-bold">{currentReading}</td>
                        <td className="td-cell font-sans text-center">{prevReading}</td>
                        <td className="td-cell font-sans text-center font-bold text-blue-800">{consumption}</td>
                        
                        {/* Water & Charges */}
                        <td className="td-cell font-sans text-center font-bold">{subtotal.toFixed(2)}</td>
                        <td className="td-cell font-sans text-center">{taxAmount.toFixed(2)}</td>
                        <td className="td-cell font-sans text-center font-bold text-emerald-700">{discountAmount.toFixed(2)}</td>
                        <td rowSpan={2} className="td-cell font-sans text-center">
                          {previousArrears.toFixed(2)}
                        </td>
                        {/* <td className="td-cell font-sans text-center">
                          {inv.status === 'Paid' ? totalAmount.toFixed(2) : '0.00'}
                        </td> */}

                        {/* Breakdown items (as seen on left side in photo) */}
                        {/* <td className="td-cell text-right text-xs pr-1">استهلاك شهري</td>
                        <td className="td-cell font-sans text-center">{subtotal.toFixed(2)}</td> */}
                      </tr>
                      <tr>
                        {/* Sub Row for Total Month Consumption */}
                        <td colSpan={3} className="td-cell bg-slate-50 text-center font-bold text-[11px]">
                          إجمالي استهلاك الشهر ({consumption} م³)
                        </td>
                        <td colSpan={3} className="td-cell bg-slate-50 text-center font-sans font-bold text-sm">
                          {totalAmount.toFixed(2)}
                        </td>
                        {/* <td className="td-cell text-right text-xs pr-1">رسوم وخدمات</td>
                        <td className="td-cell font-sans text-center">{taxAmount.toFixed(2)}</td> */}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 3. Summary & Tafqeet Bar */}
                <div className="bill-summary-bar">
                  <div className="tafqeet-section">
                    <span className="tafqeet-title">إجمالي المستحق: </span>
                    <span className="tafqeet-text">{formattedAmountText}</span>
                  </div>
                  <div className="total-amount-box">
                    <span className="total-amount-val font-sans">{netTotalDue.toFixed(2)}</span>
                    <span className="total-amount-curr">ريال</span>
                  </div>
                </div>

                {/* 4. Footer */}
                <div className="bill-footer">
                  <div className="footer-notice">
                    {settings?.invoice_footer || 'يرجى الالتزام بالسداد في الموعد المحدد - شاكرين لكم حسن تعاونكم في ترشيد المياه'}
                  </div>
                  <div className="footer-contacts">
                    <span className="hotline">
                      <PhoneCall size={11} className="inline ml-1" />
                      الطوارئ والشكاوى: <strong>( 777737765 967+ )</strong>
                    </span>
                    {/* <span className="divider">|</span>
                    <span className="email">swslc-complaints@swslc-yemen.com.ye</span> */}
                  </div>
                </div>
              </div>
            </div>

            {/* Cut line separator between tickets on the same page */}
            {index < invoices.length - 1 && (
              <div className="cut-separator">
                <span className="scissor">✁</span>
                <span className="cut-dash" />
                <span className="cut-label">خط قص الفاتورة (قص هنا)</span>
                <span className="cut-dash" />
                <span className="scissor">✁</span>
              </div>
            )}
          </React.Fragment>
        );
      })}

      <style>{`
        /* Global & Screen styles */
        .water-print-container {
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          color: #0f172a;
          line-height: 1.25;
          margin: 0 auto;
          max-width: 210mm;
          background: #f8fafc;
          padding: 8px;
        }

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
          height: 90mm;
          max-height: 90mm;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }

        /* Continuous Form Holes on Sides */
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

        /* Watermark */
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

        /* Header Layout */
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
          // font-weight: bold;
          font-size: 12px;
        }

        /* Main Table - Packed directly under Header */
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
        .td-cell {
          border: 1px solid #94a3b8;
          padding: 2.5px 2px;
          font-size: 12px;
          height: 16px;
        }

        /* Summary Bar - Directly under Table */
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

        /* Footer - Positioned cleanly under Summary */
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
          font-size: 7.5px;
          color: #64748b;
        }
        .scissor {
          font-size: 10px;
        }

        /* Print Specific Styles */
        @media print {
          @page {
            size: A4 portrait;
            margin: 5mm 6mm;
          }

          body {
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          .bill-ticket {
            margin: 0 0 2mm 0 !important;
            box-shadow: none !important;
            border: 1.5px solid #1e3a8a !important;
            /* Exactly 90mm ensures 3 tickets per 297mm A4 page */
            height: 90mm !important;
            max-height: 90mm !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          .cut-separator {
            margin: 1.5mm 0 1.5mm 0 !important;
          }

          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
};
