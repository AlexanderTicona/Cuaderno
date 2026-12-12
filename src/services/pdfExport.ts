import { exportToCanvas, getNonDeletedElements } from '@excalidraw/excalidraw';
import type { BinaryFiles } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { jsPDF as JsPdfType } from 'jspdf';
import {
  extractPageFrames,
  getElementsForPageExport,
  resolvePageConfig,
} from '../templates/tiqalTemplate';
import type { PageDimensions, PageFormat } from '../types/notebook';

export interface ExportPdfOptions {
  title: string;
  pageFormat: PageFormat;
  customDimensions?: PageDimensions;
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
  scale?: number;
  onProgress?: (currentPage: number, totalPages: number) => void;
}

/**
 * Exports all Frames in the notebook sequentially into a crisp, high-resolution
 * multi-page PDF matching each Frame's exact orientation (A4 Vertical, Horizontal, Carta, A3, 16:9, or Custom).
 * Uses dynamic import() for jsPDF to keep initial iPad/mobile startup fast.
 */
export async function exportNotebookToPdf({
  title,
  pageFormat,
  customDimensions,
  elements,
  files,
  scale = 2,
  onProgress,
}: ExportPdfOptions): Promise<void> {
  const nonDeleted = getNonDeletedElements(elements);
  const frames = extractPageFrames(nonDeleted);

  if (frames.length === 0) {
    throw new Error('El cuaderno no tiene páginas (Frames) para exportar.');
  }

  const { jsPDF } = await import('jspdf');
  const defaultCfg = resolvePageConfig(pageFormat, customDimensions);

  let pdf: JsPdfType | null = null;

  for (let i = 0; i < frames.length; i++) {
    const page = frames[i];
    onProgress?.(i + 1, frames.length);

    const isLandscape = page.width > page.height;
    const orientation: 'portrait' | 'landscape' = isLandscape
      ? 'landscape'
      : 'portrait';

    // Exact physical page dimensions in mm preserving frame aspect ratio
    const pageWidthMm = isLandscape ? 297 : 210;
    const pageHeightMm = Number(
      ((pageWidthMm * page.height) / page.width).toFixed(2),
    );

    const pageElements = getElementsForPageExport(nonDeleted, page.frameElement);
    const canvas = await exportToCanvas({
      elements: pageElements,
      files,
      exportingFrame: page.frameElement,
      exportPadding: 0,
      appState: {
        exportBackground: true,
        viewBackgroundColor: '#FFFFFF',
        theme: 'light',
        exportWithDarkMode: false,
      },
      getDimensions: (width: number, height: number) => ({
        width: Math.round(width * scale),
        height: Math.round(height * scale),
        scale,
      }),
    });

    const imgData = canvas.toDataURL('image/png', 1.0);

    if (!pdf) {
      pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: [pageWidthMm, pageHeightMm],
        compress: true,
      });
    } else {
      pdf.addPage([pageWidthMm, pageHeightMm], orientation);
    }

    pdf.addImage(imgData, 'PNG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  if (!pdf) {
    // Fallback if somehow loop didn't initialize
    pdf = new jsPDF({
      orientation: defaultCfg.pdfOrientation,
      unit: 'mm',
      format: defaultCfg.pdfOrientation === 'landscape' ? [297, 210] : [210, 297],
    });
  }

  const safeFileName = title
    .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\-_\s]/g, '')
    .trim()
    .replace(/\s+/g, '_');

  pdf.save(`${safeFileName || 'Cuaderno_TiQAL'}.pdf`);
}
