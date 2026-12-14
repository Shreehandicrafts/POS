// ── Currency Formatter ──
export const fmt = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── Date Helpers ──
export const today = () => new Date().toISOString().split('T')[0];

export const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

// ── Number to Words (Indian system) ──
export function numberToWords(n) {
  n = Math.round(n);
  if (n === 0) return 'Zero';
  const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten',
    'Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];

  function below100(n) {
    if (n < 20) return ones[n];
    return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
  }
  function below1000(n) {
    if (n < 100) return below100(n);
    return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + below100(n % 100) : '');
  }

  let result = '';
  if (n >= 10000000) { result += below1000(Math.floor(n / 10000000)) + ' Crore '; n %= 10000000; }
  if (n >= 100000)   { result += below1000(Math.floor(n / 100000))   + ' Lakh ';  n %= 100000;   }
  if (n >= 1000)     { result += below1000(Math.floor(n / 1000))     + ' Thousand '; n %= 1000;   }
  if (n > 0)           result += below1000(n);

  return 'Rupees ' + result.trim() + ' Only';
}

// ── Crop image to 1:1 square ──
export function cropImageToSquare(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 400;
        const ctx = canvas.getContext('2d');
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 400, 400);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ── Generate next invoice number ──
export function getNextInvoiceNo(bills) {
  if (!bills.length) return 'SH-00001';
  const nums = bills.map((b) => parseInt(b.invoiceNo?.replace('SH-', '') || '0'));
  const max = Math.max(...nums);
  return 'SH-' + String(max + 1).padStart(5, '0');
}
