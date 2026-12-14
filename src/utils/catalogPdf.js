import jsPDF from 'jspdf';
import logo from '../assets/logo.png';

/* const fmtPDF = (n) =>
  'Rs. ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); */

export function generateCatalogPDF(products, settings = {}, catalogTitle = 'Product Catalogue') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const margin = 15;
  let y = 0;

  const shopLogo = settings.logo || logo;
  const shopName = (settings.shopName || 'SHREE HANDICRAFTS').toUpperCase();
  const tagline = settings.tagline || 'BRINGS POSITIVE VIBES TO YOUR HOME';
  const address = settings.address || '';
  const phone = settings.phone || '';
  const gstin = settings.gstin || '';

  const GOLD = [160, 120, 30];
  const BLACK = [30, 30, 30];
  const GREY = [90, 90, 90];
  const LIGHT_GREY = [220, 220, 220];
  const SHADOW_GREY = [242, 242, 242];

  // ══════════════════════════════════════
  // HEADER Section (Improved)
  // ══════════════════════════════════════
  y = 12;
  const logoSize = 28;
  try {
    doc.addImage(shopLogo, 'PNG', margin, y, logoSize, logoSize);
  } catch (_) {}

  const textX = margin + logoSize + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...GOLD);
  doc.text(shopName, textX, y + 7);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text(tagline, textX, y + 12);

  // Address & Phone
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...BLACK);
  const addrLines = doc.splitTextToSize(address, W - textX - margin);
  doc.text(addrLines, textX, y + 18);
  
  doc.setFont('helvetica', 'bold');
  let contactText = 'Ph: ' + phone;
  if (gstin) contactText += '  |  GSTIN: ' + gstin;
  doc.text(contactText, textX, y + 26);

  y += logoSize + 12;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(margin, y, W - margin, y);
  y += 15;

  // Catalog Title (Main Header)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...GOLD);
  doc.text(catalogTitle.toUpperCase(), W / 2, y, { align: 'center' });
  y += 15;

  // Main Catalog Loop (Grid Layout)
  const gap = 10;
  const cols = 3;
  const cardW = (W - (margin * 2) - (gap * (cols - 1))) / cols;
  const cardH = 80; // More room for shadow and text
  const startY = y;
  
  let currentX = margin;
  let currentY = startY;
  const pageHeight = 297 - 25; // Bottom margin

  products.forEach((p, i) => {
    // Check for page overflow
    if (currentY + cardH > pageHeight) {
      doc.addPage();
      currentY = 20; // New page start Y
      currentX = margin;
    }

    // ── Draw Shadow ──
    doc.setFillColor(...SHADOW_GREY);
    doc.roundedRect(currentX + 1, currentY + 1, cardW, cardH, 2, 2, 'F');

    // ── Draw Card Box ──
    doc.setDrawColor(180, 180, 180); // Darker border
    doc.setLineWidth(0.2);
    doc.setFillColor(255, 255, 255); // Pure white
    doc.roundedRect(currentX, currentY, cardW, cardH, 2, 2, 'FD');

    // ── Draw Image ──
    if (p.image) {
      try {
        const imgSize = cardW - 12;
        const imgX = currentX + (cardW - imgSize) / 2;
        const imgY = currentY + 6;
        doc.addImage(p.image, 'PNG', imgX, imgY, imgSize, imgSize);
      } catch (e) {}
    } else {
      doc.setDrawColor(...LIGHT_GREY);
      doc.rect(currentX + 12, currentY + 6, cardW - 24, cardW - 24);
    }

    // ── Draw Product Name (Centered) ──
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...BLACK);
    const nameLines = doc.splitTextToSize(p.name, cardW - 8);
    doc.text(nameLines[0], currentX + cardW / 2, currentY + cardW + 8, { align: 'center' });

    // ── Draw SKU (Muted Gold) ──
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GOLD);
    doc.text(p.sku || '-', currentX + cardW / 2, currentY + cardW + 14, { align: 'center' });

    // ── Move Cursor ──
    if ((i + 1) % cols === 0) {
      currentX = margin;
      currentY += cardH + gap;
    } else {
      currentX += cardW + gap;
    }
  });

  const pdfBlob = doc.output('blob');
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${catalogTitle}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
