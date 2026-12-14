import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { numberToWords } from './helpers';
import logo from '../assets/logo.png';

// Use plain ASCII rupee format for jsPDF compatibility
const fmtPDF = (n) =>
  'Rs. ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function generatePDF(bill, settings = {}) {
  const doc    = new jsPDF({ unit: 'mm', format: 'a4' });
  const W      = 210;
  const margin = 15; // Slightly larger margin for a cleaner look
  let y        = 0;

  const shopLogo = settings.logo     || logo;
  const shopName = (settings.shopName || 'SHREE HANDICRAFTS').toUpperCase();
  const tagline  = settings.tagline  || 'BRINGS POSITIVE VIBES TO YOUR HOME';
  const address  = settings.address  || 'Mithilapuri, No 13, Venkateswara Nagar 4th Street, Kishkintha Main Rd, West Tambaram, Chennai 600045';
  const phone    = settings.phone    || '9884700608';
  const showGstinOnBill = bill.showGstin !== undefined ? bill.showGstin : (settings.showGstin !== false);
  const gstin    = (showGstinOnBill && settings.gstin) ? settings.gstin : '';

  const GOLD  = [160, 120, 30]; 
  const BLACK = [30, 30, 30];   
  const GREY  = [90, 90, 90];
  const LIGHT_GREY = [240, 240, 240];

  // White background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, W, 297, 'F');

  // ══════════════════════════════════════
  // HEADER Section
  // ══════════════════════════════════════
  y = 12;
  const logoSize = 30;
  const logoX    = margin;
  const textX    = logoX + logoSize + 8;
  
  // ── Logo ──
  try {
    doc.addImage(shopLogo, 'PNG', logoX, y, logoSize, logoSize);
    
    // Draw a premium gold border around the logo
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.5);
    doc.rect(logoX, y, logoSize, logoSize, 'S');
  } catch (_) {}

  // ── Shop Name (Aligned with top of logo) ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...GOLD);
  doc.text(shopName, textX, y + 10);

  // ── Tagline (Indented) ──
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text(tagline, textX, y + 16);

  // ── Address & Phone (Better Spacing) ──
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...BLACK);
  const addrLines = doc.splitTextToSize(address, W - textX - margin);
  doc.text(addrLines, textX, y + 23);
  
  doc.setFont('helvetica', 'bold');
  let headerText = 'Ph: ' + phone;
  if (gstin) headerText += '  |  GSTIN: ' + gstin;
  doc.text(headerText, textX, y + 31);

  y += logoSize + 10;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(margin, y, W - margin, y);
  y += 10;

  // ══════════════════════════════════════
  // BILL TO | INVOICE INFO (Same Baseline)
  // ══════════════════════════════════════
  const secY   = y;
  const rightX = W - margin;

  // Left: Bill To
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...GOLD);
  doc.text('BILL TO', margin, secY);

  doc.setFontSize(11);
  doc.setTextColor(...BLACK);
  doc.text((bill.customerName || 'Walk-in Customer').toUpperCase(), margin, secY + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  let curY = secY + 13;
  if (bill.customerPhone) {
    doc.text('Phone: ' + bill.customerPhone, margin, curY);
    curY += 5;
  }
  if (bill.customerAddress) {
    const aLines = doc.splitTextToSize('Address: ' + bill.customerAddress, 85);
    doc.text(aLines, margin, curY);
    curY += aLines.length * 4.5;
  }

  // Right: Invoice Info
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...GOLD);
  const docTitle = bill.isQuotation ? 'ESTIMATE / QUOTATION' : 'INVOICE';
  doc.text(docTitle, rightX, secY, { align: 'right' }); // Same Y as BILL TO

  doc.setFontSize(16);
  doc.setTextColor(...BLACK);
  doc.text(bill.invoiceNo, rightX, secY + 8, { align: 'right' });

  const billDate = bill.createdAt ? new Date(bill.createdAt) : new Date();
  const dtStr = isNaN(billDate.getTime()) 
    ? new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
    : billDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  const tmStr = isNaN(billDate.getTime())
    ? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    : billDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const summary = [
    ['Date:', dtStr],
    ['Time:', tmStr],
    ['Payment:', bill.paymentMethod],
  ];
  if (bill.biller) summary.push(['Biller:', bill.biller]);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  summary.forEach(([label, val], i) => {
    const rY = secY + 15 + i * 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 100, 100);
    doc.text(label, rightX - 25, rY, { align: 'left' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GREY);
    doc.text(val, rightX, rY, { align: 'right' });
  });

  y = Math.max(curY, secY + 15 + summary.length * 5.5) + 10;

  // ══════════════════════════════════════
  // BILL OF SUPPLY HEADING
  // ══════════════════════════════════════
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...GOLD);
  doc.text('BILL OF SUPPLY', W / 2, y, { align: 'center' });
  y += 10;

  // ══════════════════════════════════════
  // ITEMS TABLE (Fixed wrapping and alignment)
  // ══════════════════════════════════════
  autoTable(doc, {
    startY: y,
    head: [['S.No', 'Description', 'SKU', 'Qty', 'Unit Price', 'Total']],
    body: (bill.items || []).map((it, i) => [
      i + 1,
      it.name,
      it.sku || '-',
      it.qty,
      fmtPDF(it.unitPrice),
      fmtPDF(it.unitPrice * it.qty)
    ]),
    margin:      { left: margin, right: margin },
    theme:       'grid',
    styles: {
      font:      'helvetica',
      fontSize:  8.5,
      cellPadding: 4,
      textColor: [40, 40, 40],
      lineColor: [220, 220, 220],
      lineWidth: 0.1,
      valign:    'middle',
    },
    headStyles: {
      fillColor: LIGHT_GREY,
      textColor: GOLD,
      fontStyle: 'bold',
      halign:    'center',
    },
    alternateRowStyles: {
      fillColor: [254, 254, 254],
    },
    columnStyles: {
      0: { cellWidth: 15, halign: 'center' }, // S.No wider to prevent wrap
      1: { cellWidth: 'auto', halign: 'left' },
      2: { cellWidth: 25, halign: 'center' },
      3: { cellWidth: 15, halign: 'center' }, // Qty wider to prevent wrap
      4: { cellWidth: 32, halign: 'right' },
      5: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
    },
  });

  y = doc.lastAutoTable.finalY + 8;

  // ══════════════════════════════════════
  // GST COMPOSITION SCHEME DISCLAIMER
  // ══════════════════════════════════════
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...BLACK);
  const disclaimerText = 'Please note: We are registered under GST composition scheme & not eligible to collect tax on supplies';
  const disclaimerLines = doc.splitTextToSize(disclaimerText, W - (margin * 2));
  doc.text(disclaimerLines, margin, y);
  y += disclaimerLines.length * 4 + 4;

  // ══════════════════════════════════════
  // TOTALS SECTION
  // ══════════════════════════════════════
  const labelX = rightX - 32;
  const valX   = rightX;

  const drawRow = (label, val, isBold = false, color = BLACK) => {
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(isBold ? 11 : 9);
    doc.setTextColor(...(isBold && color === BLACK ? GOLD : color));
    doc.text(label, labelX, y, { align: 'right' });
    doc.text(val, valX, y, { align: 'right' });
    y += isBold ? 9 : 6;
  };

  drawRow('Subtotal', fmtPDF(bill.subtotal));
  
  // Render Individual Service Charges
  if (bill.serviceCharges && bill.serviceCharges.length > 0) {
    bill.serviceCharges.forEach(charge => {
      drawRow(charge.name, '+ ' + fmtPDF(charge.amount), false, [160, 120, 30]); // Use GOLD color for services
    });
  }

  if (bill.discount > 0) drawRow('Discount', '- ' + fmtPDF(bill.discount), false, [180, 0, 0]);
  if (bill.taxAmount > 0) drawRow(`Tax (${bill.tax}%)`, '+ ' + fmtPDF(bill.taxAmount));

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.line(labelX - 20, y - 4, valX, y - 4); // Wider line for Grand Total
  
  y += 2;
  drawRow('GRAND TOTAL', fmtPDF(bill.grandTotal), true);

  // Amount In Words (Right Aligned under Grand Total)
  y += 1;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(...GREY);
  const words = 'Rupees ' + numberToWords(bill.grandTotal) + ' Only';
  doc.text(words, valX, y, { align: 'right' });
  
  // ── UPI QR Code (Bottom Left) ──
  if (settings.upiQr) {
    try {
      const qrY = doc.lastAutoTable.finalY + 8;
      const qrSize = 35;
      doc.addImage(settings.upiQr, 'PNG', margin, qrY, qrSize, qrSize);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...GOLD);
      doc.text('SCAN TO PAY', margin + qrSize/2, qrY + qrSize + 5, { align: 'center' });
    } catch (_) {}
  }

  // ══════════════════════════════════════
  // FOOTER (Properly spaced)
  // ══════════════════════════════════════
  y = 265;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(margin, y, W - margin, y);
  
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...GOLD);
  doc.text(bill.isQuotation ? 'Thank you for your inquiry!' : 'Thank you for shopping!', W/2, y, { align: 'center' });

  y += 7;
  doc.setFontSize(9);
  doc.setTextColor(...BLACK);
  doc.text('SHREE HANDICRAFTS', W/2, y, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...GREY);
  const footerNote = bill.isQuotation 
    ? 'This is a price estimate. Prices and availability are subject to change.'
    : 'This is a computer generated invoice and does not require a physical signature.';
  doc.text(footerNote, W/2, 288, { align: 'center' });

  return doc.output('blob');
}
