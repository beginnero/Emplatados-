import { jsPDF } from 'jspdf';
import { Dish } from '../types';
import { CATEGORIES, STATIONS } from '../data/initialDishes';
import { getImageUrl } from './imageUrl';
import { getPieceBadge } from './pieceBadge';
import { sortAllergens } from '../components/AllergenBadge';

export interface GeneratePdfOptions {
  includeRecipe?: boolean;
  fileName?: string;
  onProgress?: (current: number, total: number) => void;
}

interface LoadedPhoto {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Standard PDF Helvetica uses WinAnsiEncoding (Latin-1).
 * Normalize macron vowels, arrows, and typography marks cleanly so nothing garbles.
 */
function sanitizePdfText(text: string | undefined | null): string {
  if (!text) return '';
  return text
    .replace(/[\u016B\u016A]/g, (m) => (m === '\u016A' ? 'U' : 'u')) // ū / Ū
    .replace(/[\u014D\u014C]/g, (m) => (m === '\u014C' ? 'O' : 'o')) // ō / Ō
    .replace(/[\u0101\u0100]/g, (m) => (m === '\u0100' ? 'A' : 'a')) // ā / Ā
    .replace(/[\u012B\u012A]/g, (m) => (m === '\u012A' ? 'I' : 'i')) // ī / Ī
    .replace(/[\u0113\u0112]/g, (m) => (m === '\u0112' ? 'E' : 'e')) // ē / Ē
    .replace(/\u2192/g, '->')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u20AC/g, 'EUR')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '');
}

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const timeout = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timeout);
      resolve(null);
    };
    img.src = src;
  });
}

async function loadPhotoForPdf(photoUrl: string | undefined): Promise<LoadedPhoto | null> {
  if (!photoUrl) return null;
  const primarySrc = getImageUrl(photoUrl);
  let img = await loadImageElement(primarySrc);

  if (!img && primarySrc.includes('.webp')) {
    img = await loadImageElement(primarySrc.replace('.webp', '.jpg'));
  }
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;

  try {
    // Keep natural aspect ratio (no cropping/zooming), downscale gently for crisp lightweight PDFs
    const maxDim = 1000;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const canvasWidth = Math.max(1, Math.round(img.naturalWidth * scale));
    const canvasHeight = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);

    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.88),
      width: canvasWidth,
      height: canvasHeight,
    };
  } catch {
    return null;
  }
}

interface LayoutTier {
  photoHeightMm: number;
  bodyFontSize: number;
  lineHeightMm: number;
  stepGapMm: number;
  twoColSteps: boolean;
  recipeFontSize: number;
  recipeLineMm: number;
}

const LAYOUT_TIERS: LayoutTier[] = [
  {
    photoHeightMm: 66,
    bodyFontSize: 9.8,
    lineHeightMm: 4.3,
    stepGapMm: 1.4,
    twoColSteps: false,
    recipeFontSize: 8.4,
    recipeLineMm: 3.6,
  },
  {
    photoHeightMm: 56,
    bodyFontSize: 8.8,
    lineHeightMm: 3.85,
    stepGapMm: 1.0,
    twoColSteps: true,
    recipeFontSize: 7.8,
    recipeLineMm: 3.3,
  },
  {
    photoHeightMm: 46,
    bodyFontSize: 7.9,
    lineHeightMm: 3.45,
    stepGapMm: 0.75,
    twoColSteps: true,
    recipeFontSize: 7.2,
    recipeLineMm: 3.05,
  },
  {
    photoHeightMm: 40,
    bodyFontSize: 7.2,
    lineHeightMm: 3.15,
    stepGapMm: 0.55,
    twoColSteps: true,
    recipeFontSize: 6.8,
    recipeLineMm: 2.85,
  },
];

function renderDishPage(
  doc: jsPDF,
  dish: Dish,
  photo: LoadedPhoto | null,
  includeRecipe: boolean
): void {
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 10;
  const contentWidth = pageWidth - margin * 2; // 190mm
  const maxBodyBottomY = pageHeight - 13; // Leave footer space cleanly at 284mm

  const stationInfo = STATIONS.find((s) => s.id === dish.station);
  const categoryInfo = CATEGORIES.find((c) => c.id === dish.category);
  const pieceBadge = getPieceBadge(dish);
  const sortedAllergens = sortAllergens(dish.allergens || []);

  const notesLower = (dish.chefNotes || '').toLowerCase();
  const isSinGluten =
    notesLower.includes('sin gluten') ||
    dish.platingDescription?.toLowerCase().includes('sin gluten') ||
    dish.finishingTouches?.toLowerCase().includes('sin gluten') ||
    dish.ingredients?.some((i) => i.notes?.toLowerCase().includes('sin gluten'));

  const isPlatoVegano =
    notesLower.includes('plato vegano') || notesLower.includes('100% vegano');
  const isOpcionVegana =
    !isPlatoVegano &&
    !notesLower.includes('no puede ser vegano') &&
    (notesLower.includes('versión vegana') || notesLower.includes('opción vegana'));

  const isNoSinPescado =
    notesLower.includes('no puede ser sin pescado') ||
    notesLower.includes('no pueden ser sin pescado');

  // Measure which layout tier fits cleanly on 1 single A4 page
  const measureHeightForTier = (tier: LayoutTier): number => {
    let y = margin;

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    const titleLines = doc.splitTextToSize(sanitizePdfText(dish.name), contentWidth - 42);
    y += 4 + titleLines.length * 6.2 + 3.5;

    // Photo + specs block
    y += tier.photoHeightMm + 4;

    // Dietary alerts
    if (isSinGluten) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const alertLines = doc.splitTextToSize(
        'Opción Sin Gluten (bajo petición): usar salsa tamari sin gluten y extremar limpieza de tabla, cuchillos y esterilla para evitar contaminación cruzada.',
        contentWidth - 6
      );
      y += alertLines.length * 3.5 + 4;
    }
    if (isNoSinPescado) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const alertLines = doc.splitTextToSize(
        'No puede ser sin pescado: la base contiene dashi de pescado aunque se omita el katsuobushi superior.',
        contentWidth - 6
      );
      y += alertLines.length * 3.5 + 4;
    }

    // Section heading: Montaje
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(tier.bodyFontSize);

    if (dish.platingDescription) {
      const lines = doc.splitTextToSize(sanitizePdfText(dish.platingDescription), contentWidth);
      y += lines.length * tier.lineHeightMm + 2.5;
    }

    const steps = dish.platingSteps || [];
    if (steps.length > 0) {
      if (tier.twoColSteps && steps.length >= 4) {
        const colW = (contentWidth - 6) / 2;
        let leftY = 0;
        let rightY = 0;
        const mid = Math.ceil(steps.length / 2);
        steps.forEach((step, idx) => {
          const lines = doc.splitTextToSize(`${idx + 1}. ${sanitizePdfText(step)}`, colW);
          const h = lines.length * tier.lineHeightMm + tier.stepGapMm;
          if (idx < mid) leftY += h;
          else rightY += h;
        });
        y += Math.max(leftY, rightY) + 2;
      } else {
        steps.forEach((step, idx) => {
          const lines = doc.splitTextToSize(`${idx + 1}. ${sanitizePdfText(step)}`, contentWidth);
          y += lines.length * tier.lineHeightMm + tier.stepGapMm;
        });
        y += 2;
      }
    }

    if (dish.finishingTouches) {
      const lines = doc.splitTextToSize(
        `Toque final: ${sanitizePdfText(dish.finishingTouches)}`,
        contentWidth
      );
      y += lines.length * tier.lineHeightMm + 2.5;
    }

    if (dish.chefNotes) {
      const lines = doc.splitTextToSize(
        `Nota de pase: ${sanitizePdfText(dish.chefNotes)}`,
        contentWidth - 6
      );
      y += lines.length * tier.lineHeightMm + 5;
    }

    if (includeRecipe) {
      y += 6; // Divider + headings
      doc.setFontSize(tier.recipeFontSize);
      const ingColW = contentWidth * 0.43;
      const recColW = contentWidth * 0.53;
      let ingH = 0;
      for (const ing of dish.ingredients || []) {
        const label = `${sanitizePdfText(ing.name)}${ing.notes ? ` (${sanitizePdfText(ing.notes)})` : ''} - ${ing.quantity} ${sanitizePdfText(ing.unit)}`;
        const lines = doc.splitTextToSize(label, ingColW);
        ingH += lines.length * tier.recipeLineMm + 0.6;
      }
      let recH = 0;
      (dish.recipeSteps || []).forEach((s, idx) => {
        const lines = doc.splitTextToSize(`${idx + 1}. ${sanitizePdfText(s)}`, recColW);
        recH += lines.length * tier.recipeLineMm + 0.8;
      });
      y += Math.max(ingH, recH, 8);
    }

    return y;
  };

  let chosenTier = LAYOUT_TIERS[LAYOUT_TIERS.length - 1];
  for (const tier of LAYOUT_TIERS) {
    if (measureHeightForTier(tier) <= maxBodyBottomY) {
      chosenTier = tier;
      break;
    }
  }

  // --- START DRAWING PAGE ---
  let y = margin;

  // 1. Header
  const kickerParts = [
    categoryInfo?.label,
    stationInfo?.label,
    pieceBadge?.text,
  ].filter(Boolean);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(95, 95, 89);
  doc.text(sanitizePdfText(kickerParts.join(' · ')), margin, y + 3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(26, 26, 24);
  doc.text('Fichas de Cocina', pageWidth - margin, y + 3, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(115, 115, 108);
  doc.text('Emplatado y pase · A4', pageWidth - margin, y + 6.8, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 20, 18);
  const titleLines = doc.splitTextToSize(sanitizePdfText(dish.name), contentWidth - 42);
  doc.text(titleLines, margin, y + 9.2);

  y += 4 + titleLines.length * 6.2 + 1.5;
  doc.setDrawColor(210, 208, 200);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);
  y += 3.5;

  // 2. Photo Left + Specs Right
  const photoW = 106;
  const gap = 4.5;
  const specsX = margin + photoW + gap;
  const specsW = contentWidth - photoW - gap; // 79.5mm
  const photoH = chosenTier.photoHeightMm;

  doc.setFillColor(246, 245, 241);
  doc.setDrawColor(220, 218, 210);
  doc.roundedRect(margin, y, photoW, photoH, 2.5, 2.5, 'FD');

  if (photo) {
    // Scale proportionally ("object-contain") inside frame with 1.5mm padding so 100% of plate is visible
    const innerPad = 1.5;
    const maxW = photoW - innerPad * 2;
    const maxH = photoH - innerPad * 2;
    const scale = Math.min(maxW / photo.width, maxH / photo.height);
    const drawW = photo.width * scale;
    const drawH = photo.height * scale;
    const drawX = margin + (photoW - drawW) / 2;
    const drawY = y + (photoH - drawH) / 2;

    doc.addImage(photo.dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 112);
    doc.text(sanitizePdfText(dish.name), margin + photoW / 2, y + photoH / 2, {
      align: 'center',
    });
  }

  // Specs box
  doc.setFillColor(249, 248, 245);
  doc.setDrawColor(220, 218, 210);
  doc.roundedRect(specsX, y, specsW, photoH, 2.5, 2.5, 'FD');

  let sy = y + 5;
  const innerSpecsW = specsW - 6;

  const drawSpecRow = (label: string, val: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(110, 110, 102);
    doc.text(label, specsX + 3, sy);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(26, 26, 24);
    const valLines = doc.splitTextToSize(sanitizePdfText(val), innerSpecsW - 22);
    doc.text(valLines, specsX + specsW - 3, sy, { align: 'right' });
    sy += Math.max(4.5, valLines.length * 3.6 + 1.2);

    doc.setDrawColor(232, 230, 224);
    doc.setLineWidth(0.2);
    doc.line(specsX + 3, sy - 1.2, specsX + specsW - 3, sy - 1.2);
    sy += 1.4;
  };

  drawSpecRow('Vajilla', dish.tableware || '-');
  drawSpecRow('Temperatura', dish.servingTemp || '-');
  drawSpecRow('Pase', `${dish.prepTimeMinutes} min`);
  if (pieceBadge) {
    drawSpecRow('Formato', pieceBadge.detailText);
  }

  if (isPlatoVegano || isOpcionVegana) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(32, 112, 62);
    doc.text(
      isPlatoVegano ? 'Plato 100% Vegano' : 'Opción vegana disponible',
      specsX + 3,
      sy + 1
    );
    sy += 4.6;
  }

  // Allergens inside bottom of specs box
  const allergenTitleY = Math.max(sy + 1, y + photoH - 13);
  if (allergenTitleY < y + photoH - 4) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(110, 110, 102);
    doc.text('ALÉRGENOS', specsX + 3, allergenTitleY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    if (sortedAllergens.length > 0) {
      doc.setTextColor(26, 26, 24);
      const aLines = doc.splitTextToSize(
        sanitizePdfText(sortedAllergens.join(' · ')),
        innerSpecsW
      );
      doc.text(aLines.slice(0, 3), specsX + 3, allergenTitleY + 3.6);
    } else {
      doc.setTextColor(32, 112, 62);
      doc.text('Sin alérgenos declarados', specsX + 3, allergenTitleY + 3.6);
    }
  }

  y += photoH + 4;

  // 3. Dietary Alerts
  if (isSinGluten) {
    const msg =
      'Opción Sin Gluten (bajo petición): usar salsa tamari sin gluten y extremar limpieza de tabla, cuchillos y esterilla para evitar contaminación cruzada.';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const lines = doc.splitTextToSize(sanitizePdfText(msg), contentWidth - 6);
    const boxH = lines.length * 3.4 + 3;
    doc.setFillColor(255, 250, 235);
    doc.setDrawColor(235, 195, 110);
    doc.roundedRect(margin, y, contentWidth, boxH, 1.8, 1.8, 'FD');
    doc.setTextColor(120, 75, 12);
    doc.text(lines, margin + 3, y + 3.8);
    y += boxH + 2.5;
  }

  if (isNoSinPescado) {
    const msg =
      'No puede ser sin pescado: la base contiene dashi de pescado aunque se omita el katsuobushi superior.';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const lines = doc.splitTextToSize(sanitizePdfText(msg), contentWidth - 6);
    const boxH = lines.length * 3.4 + 3;
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(147, 197, 253);
    doc.roundedRect(margin, y, contentWidth, boxH, 1.8, 1.8, 'FD');
    doc.setTextColor(30, 64, 130);
    doc.text(lines, margin + 3, y + 3.8);
    y += boxH + 2.5;
  }

  // 4. Montaje y descripción de emplatado
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(20, 20, 18);
  doc.text('MONTAJE Y DESCRIPCIÓN DE EMPLATADO', margin, y + 3.5);
  y += 4.8;
  doc.setDrawColor(215, 213, 205);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 3.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(chosenTier.bodyFontSize);
  doc.setTextColor(45, 45, 42);

  if (dish.platingDescription && y < maxBodyBottomY) {
    const descLines = doc.splitTextToSize(
      sanitizePdfText(dish.platingDescription),
      contentWidth
    );
    doc.text(descLines, margin, y);
    y += descLines.length * chosenTier.lineHeightMm + 2;
  }

  const steps = dish.platingSteps || [];
  if (steps.length > 0 && y < maxBodyBottomY) {
    doc.setTextColor(26, 26, 24);
    if (chosenTier.twoColSteps && steps.length >= 4) {
      const colW = (contentWidth - 6) / 2;
      const rightX = margin + colW + 6;
      const mid = Math.ceil(steps.length / 2);
      let leftY = y;
      let rightY = y;

      steps.forEach((step, idx) => {
        const text = `${idx + 1}. ${sanitizePdfText(step)}`;
        const lines = doc.splitTextToSize(text, colW);
        if (idx < mid) {
          if (leftY < maxBodyBottomY) {
            doc.text(lines, margin, leftY);
            leftY += lines.length * chosenTier.lineHeightMm + chosenTier.stepGapMm;
          }
        } else {
          if (rightY < maxBodyBottomY) {
            doc.text(lines, rightX, rightY);
            rightY += lines.length * chosenTier.lineHeightMm + chosenTier.stepGapMm;
          }
        }
      });
      y = Math.max(leftY, rightY) + 1.5;
    } else {
      steps.forEach((step, idx) => {
        if (y >= maxBodyBottomY) return;
        const lines = doc.splitTextToSize(
          `${idx + 1}. ${sanitizePdfText(step)}`,
          contentWidth
        );
        doc.text(lines, margin, y);
        y += lines.length * chosenTier.lineHeightMm + chosenTier.stepGapMm;
      });
      y += 1.5;
    }
  }

  if (dish.finishingTouches && y < maxBodyBottomY) {
    const fullText = `Toque final: ${sanitizePdfText(dish.finishingTouches)}`;
    const lines = doc.splitTextToSize(fullText, contentWidth);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(26, 26, 24);
    doc.text(lines, margin, y);
    doc.setFont('helvetica', 'normal');
    y += lines.length * chosenTier.lineHeightMm + 2;
  }

  if (dish.chefNotes && y < maxBodyBottomY - 4) {
    const noteText = `Nota de pase: ${sanitizePdfText(dish.chefNotes)}`;
    const lines = doc.splitTextToSize(noteText, contentWidth - 6);
    const boxH = Math.min(lines.length * chosenTier.lineHeightMm + 3.2, maxBodyBottomY - y);
    if (boxH > 4) {
      doc.setFillColor(246, 245, 240);
      doc.setDrawColor(225, 223, 215);
      doc.roundedRect(margin, y, contentWidth, boxH, 1.8, 1.8, 'FD');
      doc.setTextColor(40, 40, 36);
      doc.text(lines, margin + 3, y + 3.6);
      y += boxH + 2.5;
    }
  }

  // 5. Optional Ingredients & Recipe Steps
  if (includeRecipe && y < maxBodyBottomY - 12) {
    doc.setDrawColor(200, 198, 190);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 4;

    const ingColW = contentWidth * 0.43;
    const recColX = margin + ingColW + 6;
    const recColW = contentWidth - ingColW - 6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(26, 26, 24);
    doc.text('INGREDIENTES', margin, y);
    doc.text('ELABORACIÓN', recColX, y);
    y += 3.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(chosenTier.recipeFontSize);
    doc.setTextColor(45, 45, 42);

    let iy = y;
    for (const ing of dish.ingredients || []) {
      if (iy >= maxBodyBottomY) break;
      const lineText = `${sanitizePdfText(ing.name)}${ing.notes ? ` (${sanitizePdfText(ing.notes)})` : ''}: ${ing.quantity} ${sanitizePdfText(ing.unit)}`;
      const lines = doc.splitTextToSize(lineText, ingColW);
      doc.text(lines, margin, iy);
      iy += lines.length * chosenTier.recipeLineMm + 0.6;
    }

    let ry = y;
    (dish.recipeSteps || []).forEach((step, idx) => {
      if (ry >= maxBodyBottomY) return;
      const lines = doc.splitTextToSize(
        `${idx + 1}. ${sanitizePdfText(step)}`,
        recColW
      );
      doc.text(lines, recColX, ry);
      ry += lines.length * chosenTier.recipeLineMm + 0.8;
    });
  }

  // 6. Footer
  const footerY = pageHeight - 8;
  doc.setDrawColor(225, 223, 215);
  doc.setLineWidth(0.25);
  doc.line(margin, footerY - 3.5, pageWidth - margin, footerY - 3.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(125, 125, 118);
  doc.text(sanitizePdfText(dish.name), margin, footerY);
  doc.text(
    sanitizePdfText(`${categoryInfo?.label || ''} · ${dish.tableware || ''}`),
    pageWidth - margin,
    footerY,
    { align: 'right' }
  );
}

export async function generateDishesPdfBlob(
  dishes: Dish[],
  options: GeneratePdfOptions = {}
): Promise<{ blob: Blob; fileName: string }> {
  const { includeRecipe = false, fileName, onProgress } = options;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Preload photos in small batches so memory stays safe on Android
  const photoMap = new Map<string, LoadedPhoto | null>();
  const uniqueUrls = Array.from(
    new Set(dishes.map((d) => d.photoUrl).filter((u): u is string => Boolean(u)))
  );

  for (let i = 0; i < uniqueUrls.length; i += 4) {
    const batch = uniqueUrls.slice(i, i + 4);
    const results = await Promise.all(batch.map((url) => loadPhotoForPdf(url)));
    batch.forEach((url, idx) => {
      photoMap.set(url, results[idx]);
    });
    onProgress?.(Math.min(i + batch.length, uniqueUrls.length), uniqueUrls.length);
  }

  dishes.forEach((dish, index) => {
    if (index > 0) {
      doc.addPage('a4', 'portrait');
    }
    const photo = dish.photoUrl ? photoMap.get(dish.photoUrl) ?? null : null;
    renderDishPage(doc, dish, photo, includeRecipe);
  });

  const safeSlug =
    dishes.length === 1
      ? dishes[0].name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '')
      : `emplatados_A4_${dishes.length}_platos`;

  const resolvedFileName =
    fileName || `ficha_${safeSlug}_${new Date().toISOString().slice(0, 10)}.pdf`;

  const blob = doc.output('blob');
  return { blob, fileName: resolvedFileName };
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 5000);
}
