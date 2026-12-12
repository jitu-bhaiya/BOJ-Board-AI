import { jsPDF } from 'jspdf';
import { BoardElement } from '../types/index';

export type ExportScale = 1 | 2 | 3;
export type ExportBackground = 'light' | 'dark' | 'transparent';
export type ExportScope = 'board' | 'viewport';

export interface ExportOptions {
  boardTitle: string;
  svgElement: SVGSVGElement;
  elements: BoardElement[];
  scale: ExportScale;
  background: ExportBackground;
  scope: ExportScope;
  pan: { x: number; y: number };
  zoom: number;
}

interface Bounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

const MAX_RASTER_DIMENSION = 6000;

function sanitizeFilename(title: string): string {
  return (title || 'BOJ-Whiteboard')
    .trim()
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .replace(/\s+/g, '-') || 'BOJ-Whiteboard';
}

export function computeBoardBounds(elements: BoardElement[], padding = 56): Bounds {
  if (!elements || elements.length === 0) {
    return { minX: 0, minY: 0, width: 1200, height: 800 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    let elMinX = el.x;
    let elMinY = el.y;
    let elMaxX = el.x + (el.width || 0);
    let elMaxY = el.y + (el.height || 0);

    if (el.points && el.points.length > 0) {
      for (const pt of el.points) {
        const px = el.x + pt.x;
        const py = el.y + pt.y;
        if (px < elMinX) elMinX = px;
        if (py < elMinY) elMinY = py;
        if (px > elMaxX) elMaxX = px;
        if (py > elMaxY) elMaxY = py;
      }
    }

    // Account slightly for rotation & action badges extending above elements
    const extraPad = el.rotation ? 24 : el.priority || el.assignee ? 20 : 8;
    minX = Math.min(minX, elMinX - extraPad);
    minY = Math.min(minY, elMinY - extraPad);
    maxX = Math.max(maxX, elMaxX + extraPad);
    maxY = Math.max(maxY, elMaxY + extraPad);
  }

  const rawWidth = Math.max(maxX - minX, 200);
  const rawHeight = Math.max(maxY - minY, 200);

  return {
    minX: Math.floor(minX - padding),
    minY: Math.floor(minY - padding),
    width: Math.ceil(rawWidth + padding * 2),
    height: Math.ceil(rawHeight + padding * 2)
  };
}

async function toDataUrl(url: string): Promise<string | null> {
  if (!url || url.startsWith('data:')) return url;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read image blob'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function inlineSvgImages(svgClone: SVGSVGElement): Promise<void> {
  const imageEls = Array.from(svgClone.querySelectorAll('image'));
  await Promise.all(
    imageEls.map(async (imgEl) => {
      const href = imgEl.getAttribute('href') || imgEl.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
      if (!href || href.startsWith('data:')) return;
      const inlined = await toDataUrl(href);
      if (inlined) {
        imgEl.setAttribute('href', inlined);
      } else {
        imgEl.removeAttribute('href');
      }
    })
  );
}

function injectStandaloneStyles(svgClone: SVGSVGElement): void {
  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  styleEl.textContent = `
    * { box-sizing: border-box; font-family: "DM Sans", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif; }
    .flex { display: flex; }
    .inline-flex { display: inline-flex; }
    .items-center { align-items: center; }
    .justify-center { justify-content: center; }
    .gap-1 { gap: 4px; }
    .px-2 { padding-left: 8px; padding-right: 8px; }
    .py-0\\.5 { padding-top: 2px; padding-bottom: 2px; }
    .rounded-full { border-radius: 9999px; }
    .whitespace-nowrap { white-space: nowrap; }
    .text-white { color: #ffffff; }
    .bg-red-600 { background-color: #dc2626; }
    .bg-amber-500 { background-color: #f59e0b; color: #020617; }
    .bg-emerald-600 { background-color: #059669; }
    .bg-slate-900 { background-color: #0f172a; }
    .bg-indigo-600 { background-color: #4f46e5; }
    .bg-white { background-color: #ffffff; color: #334155; }
    .border { border-width: 1px; border-style: solid; border-color: #e2e8f0; }
    .text-\\[9px\\] { font-size: 9px; line-height: 1.2; }
    .text-\\[10px\\] { font-size: 10px; line-height: 1.2; }
    .font-bold { font-weight: 700; }
    .font-extrabold { font-weight: 800; }
    .uppercase { text-transform: uppercase; }
    .tracking-wider { letter-spacing: 0.05em; }
  `;

  let defs = svgClone.querySelector('defs');
  if (!defs) {
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svgClone.insertBefore(defs, svgClone.firstChild);
  }
  defs.appendChild(styleEl);
}

async function prepareExportSVG(options: ExportOptions): Promise<{
  svgString: string;
  bounds: Bounds;
  bgColor: string | null;
}> {
  const { svgElement, elements, background, scope, pan, zoom } = options;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;

  // Strip UI overlays (grid background, comments, selection handles, live cursors)
  clone.querySelectorAll('[data-export-exclude="true"]').forEach((el) => el.remove());

  let bounds: Bounds;
  const worldGroup = clone.querySelector('[data-world-group="true"]');

  if (scope === 'viewport') {
    const rect = svgElement.getBoundingClientRect();
    const w = Math.max(Math.round(rect.width), 320);
    const h = Math.max(Math.round(rect.height), 240);
    bounds = { minX: 0, minY: 0, width: w, height: h };
    if (worldGroup) {
      worldGroup.setAttribute('transform', `translate(${pan.x}, ${pan.y}) scale(${zoom})`);
    }
  } else {
    bounds = computeBoardBounds(elements);
    if (worldGroup) {
      worldGroup.setAttribute('transform', 'translate(0, 0) scale(1)');
    }
  }

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('viewBox', `${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`);
  clone.setAttribute('width', String(bounds.width));
  clone.setAttribute('height', String(bounds.height));
  clone.removeAttribute('class');

  const bgColor =
    background === 'light' ? '#f8fafc' : background === 'dark' ? '#020617' : null;

  if (bgColor) {
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', String(bounds.minX));
    bgRect.setAttribute('y', String(bounds.minY));
    bgRect.setAttribute('width', String(bounds.width));
    bgRect.setAttribute('height', String(bounds.height));
    bgRect.setAttribute('fill', bgColor);
    const firstNonDefs = Array.from(clone.children).find((c) => c.tagName.toLowerCase() !== 'defs');
    if (firstNonDefs) {
      clone.insertBefore(bgRect, firstNonDefs);
    } else {
      clone.appendChild(bgRect);
    }
  }

  injectStandaloneStyles(clone);
  await inlineSvgImages(clone);

  const svgString = new XMLSerializer().serializeToString(clone);
  return { svgString, bounds, bgColor };
}

async function renderSvgToCanvas(
  svgString: string,
  bounds: Bounds,
  requestedScale: ExportScale,
  bgColor: string | null
): Promise<HTMLCanvasElement> {
  const maxDim = Math.max(bounds.width, bounds.height);
  const safeScale = Math.min(requestedScale, MAX_RASTER_DIMENSION / Math.max(maxDim, 1));
  const pixelWidth = Math.max(1, Math.round(bounds.width * safeScale));
  const pixelHeight = Math.max(1, Math.round(bounds.height * safeScale));

  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D export canvas');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, pixelWidth, pixelHeight);
  }

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to rasterize SVG board'));
      img.src = blobUrl;
    });
    ctx.drawImage(img, 0, 0, pixelWidth, pixelHeight);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }

  return canvas;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBoardAsPNG(options: ExportOptions): Promise<{ width: number; height: number }> {
  const { svgString, bounds, bgColor } = await prepareExportSVG(options);
  const canvas = await renderSvgToCanvas(svgString, bounds, options.scale, bgColor);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG'))),
      'image/png',
      1.0
    );
  });

  const suffix = options.scale > 1 ? `-${options.scale}x` : '';
  triggerDownload(blob, `${sanitizeFilename(options.boardTitle)}${suffix}.png`);

  return { width: canvas.width, height: canvas.height };
}

export async function exportBoardAsPDF(options: ExportOptions): Promise<{ width: number; height: number }> {
  // PDF never uses transparent background — fall back to light if transparent was selected
  const effectiveBg: ExportBackground = options.background === 'transparent' ? 'light' : options.background;
  const { svgString, bounds, bgColor } = await prepareExportSVG({
    ...options,
    background: effectiveBg
  });

  const rasterScale: ExportScale = options.scale === 1 ? 2 : options.scale;
  const canvas = await renderSvgToCanvas(svgString, bounds, rasterScale, bgColor || '#f8fafc');
  const imgData = canvas.toDataURL('image/png', 1.0);

  // Convert pixel bounds to PDF points (72pt = 96px -> 0.75pt/px) with gentle bounds for comfortable PDF viewing
  const rawPtW = bounds.width * 0.75;
  const rawPtH = bounds.height * 0.75;
  const headerH = 28;
  const margin = 18;

  const pageW = Math.max(rawPtW + margin * 2, 420);
  const pageH = Math.max(rawPtH + margin * 2 + headerH, 300);
  const orientation = pageW >= pageH ? 'landscape' : 'portrait';

  const pdf = new jsPDF({
    orientation,
    unit: 'pt',
    format: [pageW, pageH],
    compress: true
  });

  // Page background matching chosen theme
  if (effectiveBg === 'dark') {
    pdf.setFillColor(2, 6, 23);
  } else {
    pdf.setFillColor(248, 250, 252);
  }
  pdf.rect(0, 0, pageW, pageH, 'F');

  // Subtle header label with title & export date
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  if (effectiveBg === 'dark') {
    pdf.setTextColor(226, 232, 240);
  } else {
    pdf.setTextColor(15, 23, 42);
  }
  pdf.text(options.boardTitle || 'BOJ Board AI Whiteboard', margin, margin + 10);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
  pdf.text(`BOJ Board AI · ${dateStr}`, pageW - margin, margin + 10, { align: 'right' });

  // Draw rasterized high-res board centered below header
  const drawW = pageW - margin * 2;
  const drawH = (bounds.height / bounds.width) * drawW;
  const maxAvailH = pageH - margin * 2 - headerH;
  const finalH = Math.min(drawH, maxAvailH);
  const finalW = (bounds.width / bounds.height) * finalH;
  const offsetX = (pageW - finalW) / 2;
  const offsetY = margin + headerH;

  pdf.addImage(imgData, 'PNG', offsetX, offsetY, finalW, finalH, undefined, 'FAST');
  pdf.save(`${sanitizeFilename(options.boardTitle)}.pdf`);

  return { width: canvas.width, height: canvas.height };
}

export async function exportBoardAsSVG(options: ExportOptions): Promise<void> {
  const { svgString } = await prepareExportSVG(options);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(options.boardTitle)}.svg`);
}
