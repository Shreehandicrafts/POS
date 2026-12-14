import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ── COLOR TOKENS (RGB) ──
const GOLD         = [201, 168, 76];  // #C9A84C
const GOLD_DARK    = [139, 105, 20];  // #8B6914
const DARK_BG      = [26, 20, 8];     // #1A1408
const SUCCESS      = [82, 201, 138];  // #52C98A
const DANGER       = [224, 82, 82];   // #E05252
const TEXT_MUTED   = [107, 85, 48];   // #6B5530
const CARD_BG      = [255, 252, 244];

function fmtR(n) { 
  return 'Rs. ' + (parseFloat(n)||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}); 
}

export function generateReportPDF(bills, expenses, monthYear, settings, returnBase64 = false) {
  const doc = new jsPDF({ unit:'mm', format:'a4' });
  const W   = doc.internal.pageSize.getWidth();
  const M   = 15; // Margin
  let y     = 0;

  const setColor      = (rgb) => { doc.setTextColor(rgb[0],rgb[1],rgb[2]); };
  const setFillColor  = (rgb) => { doc.setFillColor(rgb[0],rgb[1],rgb[2]); };
  const setDrawColor  = (rgb) => { doc.setDrawColor(rgb[0],rgb[1],rgb[2]); };

  // ── Header Background ──
  setFillColor(DARK_BG);
  doc.rect(0, 0, W, 50, 'F');

  // ── Header Content ──
  y = 15;
  setColor(GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(settings?.shopName?.toUpperCase() || 'SHREE HANDICRAFTS', W/2, y, { align: 'center' });
  
  y += 7;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text((settings?.tagline || 'BRINGS POSITIVE VIBES TO YOUR HOME').toUpperCase(), W/2, y, { align: 'center', charSpace: 1 });

  y += 12;
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`Monthly Report — ${monthYear}`, W/2, y, { align: 'center' });

  y += 6;
  setColor(GOLD_DARK);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.text(`Generated on ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}`, W/2, y, { align: 'center' });

  // ── Data Processing ──
  // Note: Filtering logic should stay consistent with the application's reporting period
  const totalSales    = bills.reduce((s, b) => s + (b.grandTotal || 0), 0);
  const totalCost     = bills.reduce((s, b) => s + (b.items || []).reduce((x, i) => x + (i.costPrice || 0) * i.qty, 0), 0);
  const grossProfit   = totalSales - totalCost;
  const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const netProfit     = grossProfit - totalExpenses;
  const margin        = totalSales > 0 ? (netProfit / totalSales * 100).toFixed(1) : '0.0';

  // ── Summary Cards ──
  y = 60;
  const cardW = (W - (M * 2) - 9) / 4; // 3 gaps of 3mm
  const cardH = 22;

  const drawCard = (label, value, sub, x, color) => {
    setDrawColor(color);
    setFillColor(CARD_BG);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, cardW, cardH, 2, 2, 'FD');

    // Label
    setColor(TEXT_MUTED);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text(label.toUpperCase(), x + (cardW / 2), y + 6, { align: 'center' });

    // Value
    setColor(color);
    doc.setFontSize(10.5);
    doc.text(fmtR(value), x + (cardW / 2), y + 13, { align: 'center' });

    // Sub
    setColor(TEXT_MUTED);
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.text(sub, x + (cardW / 2), y + 18, { align: 'center' });
  };

  drawCard('Total Sales',  totalSales,  `${bills.length} bills`, M, GOLD);
  drawCard('Gross Profit', grossProfit, 'Sale \u2212 Cost',      M + cardW + 3, SUCCESS);
  drawCard('Expenses',     totalExpenses, `${expenses.length} entries`, M + (cardW + 3) * 2, DANGER);
  drawCard('Net Profit',   netProfit,   `Margin: ${margin}%`,    M + (cardW + 3) * 3, SUCCESS);

  y += cardH + 12;

  // ── Sales Table ──
  setColor(GOLD_DARK);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('I. SALES THIS MONTH (' + bills.length + ' bills)', M, y);
  
  y += 2;
  setDrawColor(GOLD);
  doc.setLineWidth(0.5);
  doc.line(M, y, M + 60, y);
  
  y += 4;
  autoTable(doc, {
    startY: y,
    head: [['Invoice', 'Date', 'Customer', 'Payment', 'Amount']],
    body: [
      ...bills.map(b => [
        b.invoiceNo,
        (b.createdAt || '').split('T')[0],
        b.customerName || 'Walk-in',
        b.paymentMethod || '—',
        { content: fmtR(b.grandTotal), styles: { fontStyle: 'bold', textColor: GOLD_DARK } }
      ]),
      [{ content: 'Total', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } }, { content: fmtR(totalSales), styles: { fontStyle: 'bold', textColor: GOLD_DARK } }]
    ],
    margin: { left: M, right: M },
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: DARK_BG, textColor: GOLD, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [252, 250, 245] },
    columnStyles: { 4: { halign: 'right' } }
  });

  y = doc.lastAutoTable.finalY + 12;

  // ── Expenses Table ──
  if (y > 240) { doc.addPage(); y = 20; }
  setColor([180, 50, 50]);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('II. EXPENSES THIS MONTH (' + expenses.length + ' entries)', M, y);
  
  y += 2;
  setDrawColor(DANGER);
  doc.line(M, y, M + 70, y);
  
  y += 6;
  if (expenses.length === 0) {
    setColor(TEXT_MUTED);
    doc.setFont('helvetica', 'normal');
    doc.text('No expenses this month.', M, y);
    y += 10;
  } else {
    autoTable(doc, {
      startY: y,
      head: [['Date', 'Description', 'Amount']],
      body: [
        ...expenses.map(e => [
          e.date || (e.createdAt || '').split('T')[0],
          e.description || '—',
          { content: fmtR(e.amount), styles: { fontStyle: 'bold', textColor: DANGER } }
        ]),
        [{ content: 'Total', colSpan: 2, styles: { halign: 'right', fontStyle: 'bold' } }, { content: fmtR(totalExpenses), styles: { fontStyle: 'bold', textColor: DANGER } }]
      ],
      margin: { left: M, right: M },
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [40, 20, 20], textColor: [255, 150, 150], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 240, 240] },
      columnStyles: { 2: { halign: 'right' } }
    });
    y = doc.lastAutoTable.finalY + 12;
  }

  // ── Profit & Loss Summary ──
  if (y > 220) { doc.addPage(); y = 20; }
  setColor(GOLD_DARK);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('III. PROFIT & LOSS SUMMARY', M, y);
  
  y += 2;
  setDrawColor(GOLD);
  doc.line(M, y, M + 60, y);
  
  y += 8;
  const plX = M + 5;
  const plW = W - (M * 2) - 10;
  
  const drawPLRow = (label, value, isBold = false, isNegative = false, highlightColor = null) => {
    if (highlightColor) {
      setFillColor(highlightColor);
      doc.rect(plX - 2, y - 5, plW + 4, 8, 'F');
    }
    
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(9);
    setColor([30, 30, 30]);
    doc.text(label, plX, y);
    
    if (isNegative) setColor(DANGER);
    else if (highlightColor) setColor([0, 100, 0]);
    else if (label === 'Gross Profit') setColor(SUCCESS);
    
    doc.text(isNegative ? '- ' + fmtR(value) : fmtR(value), W - M - 5, y, { align: 'right' });
    y += 8;
  };

  drawPLRow('Total Revenue', totalSales);
  drawPLRow('Less: Cost of Goods', totalCost, false, true);
  
  setDrawColor([220, 220, 220]);
  doc.line(plX, y - 5, W - M - 5, y - 5);
  
  drawPLRow('Gross Profit', grossProfit, true);
  drawPLRow('Less: Operating Expenses', totalExpenses, false, true);
  
  y += 2;
  drawPLRow('NET PROFIT / LOSS', netProfit, true, netProfit < 0, [230, 245, 235]);

  // ── Footer ──
  y = 285;
  setFillColor(DARK_BG);
  doc.rect(0, y, W, 12, 'F');
  
  setColor(GOLD);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`This is an automated report from SHREE HANDICRAFTS POS`, W/2, y + 7.5, { align: 'center' });

  if (returnBase64) {
    return doc.output('datauristring').split(',')[1];
  } else {
    const filename = `Shree Handicrafts ${monthYear} Report.pdf`;
    const pdfBlob = doc.output('blob');
    const pdfUrl  = URL.createObjectURL(pdfBlob);

    // Force the download with the custom name
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(pdfUrl), 5000);
    
    return null;
  }
}
