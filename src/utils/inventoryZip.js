import JSZip from 'jszip';
import logoImg from '../assets/logo.png';

/**
 * Generates a ZIP file containing product images with data overlays.
 * @param {Array} products - List of products to process
 * @param {Object} settings - Shop settings (for logo)
 */
export async function generateInventoryZip(products, settings = {}) {
  const zip = new JSZip();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Load logo once
  const shopLogo = await loadImage(settings.logo || logoImg);

  // Filter products with images
  const productsWithImages = products.filter(p => p.image);

  if (productsWithImages.length === 0) {
    alert('No products with images found to export.');
    return;
  }

  let processed = 0;

  for (const p of productsWithImages) {
    try {
      const img = await loadImage(p.image);
      
      // Use ORIGINAL image dimensions for 100% quality preservation
      const W = img.width;
      const H = img.height;
      canvas.width = W;
      canvas.height = H;

      // Enable high-quality image smoothing
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // 1. Draw Original Image (No scaling = Original Quality)
      ctx.drawImage(img, 0, 0);

      // 2. Dynamic Scaling for Overlay (based on image width)
      const scaleFactor = W / 1200; // Base calculations on 1200px width

      // 3. Draw Info Bar (Bottom)
      const barH = 220 * scaleFactor;
      const gradient = ctx.createLinearGradient(0, H - barH, 0, H);
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(0.3, 'rgba(0,0,0,0.85)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.95)');
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, H - barH, W, barH);

      // 4. Draw Product Name (Gold)
      ctx.fillStyle = '#C9A84C'; 
      ctx.font = `bold ${Math.round(54 * scaleFactor)}px "Cinzel", serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = Math.round(8 * scaleFactor);
      ctx.fillText(p.name.toUpperCase(), 60 * scaleFactor, H - (110 * scaleFactor));
      ctx.shadowBlur = 0;

      // 5. Draw Details (White)
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `${Math.round(34 * scaleFactor)}px "Nunito Sans", sans-serif`;
      const details = [
        p.sku ? `SKU: ${p.sku}` : null,
        p.dimensions ? `Size: ${p.dimensions}` : null,
        p.weight ? `Weight: ${p.weight}` : null
      ].filter(Boolean).join('   |   ');
      
      ctx.fillText(details, 60 * scaleFactor, H - (50 * scaleFactor));

      // 6. Draw Logo (Circular Crop in Right Corner)
      const logoS = Math.round(150 * scaleFactor);
      const lx = W - logoS - (60 * scaleFactor);
      const ly = H - logoS - (50 * scaleFactor);

      ctx.save();
      ctx.beginPath();
      ctx.arc(lx + logoS / 2, ly + logoS / 2, logoS / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.drawImage(shopLogo, lx, ly, logoS, logoS);
      ctx.restore();

      // 7. Add border (Subtle Gold)
      ctx.strokeStyle = 'rgba(201, 168, 76, 0.4)';
      ctx.lineWidth = Math.round(20 * scaleFactor);
      ctx.strokeRect(10 * scaleFactor, 10 * scaleFactor, W - (20 * scaleFactor), H - (20 * scaleFactor));

      // Convert to PNG for 100% Lossless Quality
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      const safeName = p.name.replace(/[/\\?%*:|"<>]/g, '-').trim();
      const fileName = `${safeName}_${p.sku || 'item'}.jpg`;
      
      zip.file(fileName, blob);
      processed++;
    } catch (err) {
      console.error(`Failed to process image for ${p.name}:`, err);
    }
  }

  // Generate and trigger download
  if (processed > 0) {
    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Inventory_Export_${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } else {
    alert('No images could be processed.');
  }
}

/**
 * Utility to load image with CORS support
 */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // Important for Supabase images
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error('Image load failed'));
    img.src = src;
  });
}
