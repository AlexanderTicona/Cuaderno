import {
  FONT_FAMILY,
  getNonDeletedElements,
  restoreElements,
} from '@excalidraw/excalidraw';
import type {
  BinaryFileData,
  BinaryFiles,
  DataURL,
} from '@excalidraw/excalidraw/types';
import type {
  ExcalidrawElement,
  ExcalidrawFrameElement,
  FileId,
} from '@excalidraw/excalidraw/element/types';
import logoTiqalDataUrl from '../assets/logo-tiqal.png?inline';
import firmaAlexanderDataUrl from '../assets/firma-alexander.png?inline';
import type {
  GridSpacing,
  PageDimensions,
  PageFormat,
  PageFrameInfo,
  PaperPattern,
  PersistedAppState,
  SheetTemplateId,
  SheetTemplateStyle,
} from '../types/notebook';

export interface PageFormatConfig {
  id: PageFormat;
  label: string;
  shortLabel: string;
  description: string;
  width: number;
  height: number;
  gapY: number;
  headerHeight: number;
  footerHeight: number;
  pdfOrientation: 'portrait' | 'landscape';
}

export const PAGE_FORMATS: Record<PageFormat, PageFormatConfig> = {
  A4: {
    id: 'A4',
    label: 'A4 Vertical',
    shortLabel: 'A4 Vertical',
    description: '794 × 1123 px • Apuntes y memorias',
    width: 794,
    height: 1123,
    gapY: 88,
    headerHeight: 82,
    footerHeight: 46,
    pdfOrientation: 'portrait',
  },
  'A4-H': {
    id: 'A4-H',
    label: 'A4 Horizontal',
    shortLabel: 'A4 Horizontal',
    description: '1123 × 794 px • Planos y secciones',
    width: 1123,
    height: 794,
    gapY: 88,
    headerHeight: 78,
    footerHeight: 46,
    pdfOrientation: 'landscape',
  },
  Letter: {
    id: 'Letter',
    label: 'Carta (Letter)',
    shortLabel: 'Carta',
    description: '816 × 1056 px • Hoja estándar',
    width: 816,
    height: 1056,
    gapY: 88,
    headerHeight: 82,
    footerHeight: 46,
    pdfOrientation: 'portrait',
  },
  A3: {
    id: 'A3',
    label: 'A3 Técnico',
    shortLabel: 'A3 Técnico',
    description: '1123 × 1587 px • Lámina amplia Civil 3D',
    width: 1123,
    height: 1587,
    gapY: 96,
    headerHeight: 88,
    footerHeight: 50,
    pdfOrientation: 'portrait',
  },
  '16:9': {
    id: '16:9',
    label: '16:9 Panorámico',
    shortLabel: '16:9',
    description: '1280 × 720 px • Clases y presentaciones',
    width: 1280,
    height: 720,
    gapY: 88,
    headerHeight: 76,
    footerHeight: 44,
    pdfOrientation: 'landscape',
  },
  custom: {
    id: 'custom',
    label: 'Personalizado',
    shortLabel: 'Personalizado',
    description: 'Ancho y alto a medida',
    width: 900,
    height: 1200,
    gapY: 88,
    headerHeight: 82,
    footerHeight: 46,
    pdfOrientation: 'portrait',
  },
};

export const PRESET_PAGE_FORMATS: PageFormat[] = [
  'A4',
  'A4-H',
  'Letter',
  'A3',
  '16:9',
];

export const SHEET_TEMPLATES: Array<{
  id: SheetTemplateId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'cornell',
    label: 'Cornell Clases',
    shortLabel: 'Cornell',
    description: 'Columna izquierda de conceptos + zona de dibujo',
  },
  {
    id: 'minimal',
    label: 'Minimalista Editorial',
    shortLabel: 'Minimalista',
    description: 'Estilo Goodnotes Pro, máxima limpieza visual',
  },
  {
    id: 'classic',
    label: 'Clásica TiQAL',
    shortLabel: 'Clásica',
    description: 'Franja superior azul/naranja y marcas técnicas',
  },
];

export const PAPER_PATTERNS: Array<{
  id: PaperPattern;
  label: string;
}> = [
  { id: 'dots', label: 'Puntos' },
  { id: 'grid', label: 'Cuadriculado' },
  { id: 'lined', label: 'Rayado' },
  { id: 'blank', label: 'Blanco' },
];

export const GRID_SPACINGS: Array<{ value: GridSpacing; label: string }> = [
  { value: 16, label: 'Fino' },
  { value: 20, label: 'Medio' },
  { value: 28, label: 'Amplio' },
];

export const DEFAULT_SHEET_STYLE: SheetTemplateStyle = {
  template: 'cornell',
  paper: 'dots',
  spacing: 20,
  showHeader: true,
  showFooter: true,
  cornellTitle: 'CONCEPTOS / COMANDOS',
  cornellWidthPct: 24,
};

export const LEGACY_CLASSIC_STYLE: SheetTemplateStyle = {
  template: 'classic',
  paper: 'grid',
  spacing: 20,
  showHeader: true,
  showFooter: true,
  cornellTitle: 'CONCEPTOS / COMANDOS',
  cornellWidthPct: 24,
};

export const TIQAL_COLORS = {
  blue: '#078FF5',
  orange: '#FF9800',
  ink: '#0F172A',
  muted: '#64748B',
  border: '#CBD5E1',
  subtleBorder: '#E2E8F0',
  canvasBg: '#F1F5F9',
  white: '#FFFFFF',
} as const;

export const AUTHOR_BADGE_TEXT = 'Alexander Ticona Q. | Autodesk Expert Elite';

// Official brand asset IDs stored in Excalidraw BinaryFiles
const LOGO_FILE_ID = 'tiqal-brand-logo-v1' as FileId;
const FIRMA_FILE_ID = 'tiqal-firma-alexander-v1' as FileId;

// Exact aspect ratios of optimized official PNGs
const LOGO_ASPECT_RATIO = 544 / 140; // ~3.8857
const FIRMA_ASPECT_RATIO = 456 / 100; // 4.56

export function normalizeSheetStyle(
  style?: Partial<SheetTemplateStyle>,
): SheetTemplateStyle {
  return {
    template:
      style?.template === 'minimal' ||
      style?.template === 'classic' ||
      style?.template === 'cornell'
        ? style.template
        : DEFAULT_SHEET_STYLE.template,
    paper:
      style?.paper === 'grid' ||
      style?.paper === 'lined' ||
      style?.paper === 'blank' ||
      style?.paper === 'dots'
        ? style.paper
        : DEFAULT_SHEET_STYLE.paper,
    spacing:
      style?.spacing === 16 || style?.spacing === 20 || style?.spacing === 28
        ? style.spacing
        : 20,
    showHeader: style?.showHeader ?? true,
    showFooter: style?.showFooter ?? true,
    cornellTitle: (style?.cornellTitle ?? 'CONCEPTOS / COMANDOS').slice(0, 36),
    cornellWidthPct:
      typeof style?.cornellWidthPct === 'number'
        ? Math.min(34, Math.max(18, Math.round(style.cornellWidthPct)))
        : 24,
  };
}

export function resolvePageConfig(
  format: PageFormat,
  customDimensions?: PageDimensions,
): PageFormatConfig {
  const base = PAGE_FORMATS[format] ?? PAGE_FORMATS.A4;
  if (format === 'custom' && customDimensions) {
    const width = Math.max(420, Math.min(2800, Math.round(customDimensions.width)));
    const height = Math.max(420, Math.min(3600, Math.round(customDimensions.height)));
    return {
      ...base,
      width,
      height,
      shortLabel: `${width}×${height}`,
      pdfOrientation: width > height ? 'landscape' : 'portrait',
    };
  }
  return base;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function quickHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 6);
}

function getSheetFileId(
  width: number,
  height: number,
  style: SheetTemplateStyle,
): FileId {
  const s = normalizeSheetStyle(style);
  const titleTag =
    s.template === 'cornell'
      ? `-${s.cornellWidthPct}-${quickHash(s.cornellTitle)}`
      : '';
  return `tiqal-sheet-v3-${s.template}-${s.paper}-${s.spacing}-${width}x${height}-h${s.showHeader ? 1 : 0}-f${s.showFooter ? 1 : 0}${titleTag}` as FileId;
}

function svgToDataURL(svg: string): DataURL {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}` as DataURL;
}

function buildPaperPatternDefs(paper: PaperPattern, spacing: GridSpacing): {
  defs: string;
  fillUrl: string | null;
} {
  if (paper === 'blank') {
    return { defs: '', fillUrl: null };
  }

  if (paper === 'dots') {
    const cx = Math.round(spacing / 2);
    return {
      defs: `<pattern id="paperPat" width="${spacing}" height="${spacing}" patternUnits="userSpaceOnUse">
        <circle cx="${cx}" cy="${cx}" r="1.1" fill="#CBD5E1"/>
      </pattern>`,
      fillUrl: 'url(#paperPat)',
    };
  }

  if (paper === 'lined') {
    const lineStep = Math.max(22, Math.round(spacing * 1.4));
    return {
      defs: `<pattern id="paperPat" width="100" height="${lineStep}" patternUnits="userSpaceOnUse">
        <line x1="0" y1="${lineStep}" x2="100" y2="${lineStep}" stroke="#E2E8F0" stroke-width="0.95"/>
      </pattern>`,
      fillUrl: 'url(#paperPat)',
    };
  }

  // Default: engineering millimeter grid (minor + major 5x)
  const major = spacing * 5;
  return {
    defs: `<pattern id="minorGrid" width="${spacing}" height="${spacing}" patternUnits="userSpaceOnUse">
        <path d="M ${spacing} 0 L 0 0 0 ${spacing}" fill="none" stroke="#EDF2F7" stroke-width="0.85"/>
      </pattern>
      <pattern id="paperPat" width="${major}" height="${major}" patternUnits="userSpaceOnUse">
        <rect width="${major}" height="${major}" fill="url(#minorGrid)"/>
        <path d="M ${major} 0 L 0 0 0 ${major}" fill="none" stroke="#D8E5F2" stroke-width="1.15"/>
      </pattern>`,
    fillUrl: 'url(#paperPat)',
  };
}

/**
 * Generates crisp vector SVG background for any combination of:
 * - Template: 'cornell' (Propuesta C), 'minimal' (Propuesta A), 'classic' (TiQAL actual)
 * - Paper: 'dots', 'grid', 'lined', 'blank'
 * - Spacing: 16 | 20 | 28 px
 * - Header/Footer toggles + Cornell column heading & width
 */
function buildSheetSvg(
  width: number,
  height: number,
  style: SheetTemplateStyle,
): string {
  const s = normalizeSheetStyle(style);
  const { defs, fillUrl } = buildPaperPatternDefs(s.paper, s.spacing);

  const footerH = s.showFooter ? 48 : 16;
  const headerH = s.showHeader
    ? s.template === 'cornell'
      ? 96
      : s.template === 'minimal'
        ? 84
        : 78
    : 16;

  const bodyTop = headerH;
  const bodyBottom = height - footerH;
  const bodyHeight = Math.max(100, bodyBottom - bodyTop);

  let chromeSvg = '';

  if (s.template === 'cornell') {
    const padX = 22;
    const innerW = width - padX * 2;
    const colW = Math.round((innerW * s.cornellWidthPct) / 100);
    const colGap = 14;
    const rightX = padX + colW + colGap;
    const rightW = Math.max(180, width - padX - rightX);
    const safeCornellTitle = escapeXml(
      s.cornellTitle.trim() || 'CONCEPTOS / COMANDOS',
    );

    const paperArea = fillUrl
      ? `<rect x="${rightX}" y="${bodyTop + 6}" width="${rightW}" height="${Math.max(80, bodyHeight - 16)}" fill="${fillUrl}"/>`
      : '';

    const headerCard = s.showHeader
      ? `<g>
          <rect x="${padX}" y="18" width="${innerW}" height="66" rx="12" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.2"/>
          <!-- Pill accent (#078FF5 + #FF9800 tip) -->
          <rect x="${padX + 14}" y="28" width="84" height="18" rx="9" fill="#078FF5"/>
          <path d="M ${padX + 92} 28 L ${padX + 100} 28 A 9 9 0 0 1 ${padX + 100} 46 L ${padX + 92} 46 Z" fill="#FF9800"/>
        </g>`
      : '';

    const cornellCol = `<g>
        <rect x="${padX}" y="${bodyTop + 6}" width="${colW}" height="${Math.max(80, bodyHeight - 16)}" rx="8" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1"/>
        <text x="${padX + 14}" y="${bodyTop + 28}" font-family="Plus Jakarta Sans, Inter, Segoe UI, Arial, sans-serif" font-weight="700" font-size="10" letter-spacing="0.7" fill="#334155">${safeCornellTitle}</text>
        <line x1="${padX + 14}" y1="${bodyTop + 36}" x2="${padX + Math.min(colW - 14, 54)}" y2="${bodyTop + 36}" stroke="#078FF5" stroke-width="2" stroke-linecap="round"/>
        <line x1="${padX + colW + Math.round(colGap / 2)}" y1="${bodyTop + 6}" x2="${padX + colW + Math.round(colGap / 2)}" y2="${bodyBottom - 10}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3 4"/>
      </g>`;

    const footerLine = s.showFooter
      ? `<line x1="${padX}" y1="${bodyBottom}" x2="${width - padX}" y2="${bodyBottom}" stroke="#E2E8F0" stroke-width="1.1"/>`
      : '';

    chromeSvg = `${paperArea}${cornellCol}${headerCard}${footerLine}`;
  } else if (s.template === 'minimal') {
    const padX = 28;
    const paperArea = fillUrl
      ? `<rect x="${padX}" y="${bodyTop}" width="${width - padX * 2}" height="${bodyHeight}" fill="${fillUrl}"/>`
      : '';

    const headerAccent = s.showHeader
      ? `<g>
          <!-- Sleek vertical blue bar + orange square accent (Propuesta A) -->
          <rect x="${padX}" y="22" width="4.5" height="30" rx="2.25" fill="#078FF5"/>
          <rect x="${padX}" y="56" width="4.5" height="4.5" rx="1.2" fill="#FF9800"/>
        </g>`
      : '';

    const footerMinimal = s.showFooter
      ? `<g>
          <line x1="${padX}" y1="${bodyBottom}" x2="${width - padX}" y2="${bodyBottom}" stroke="#E2E8F0" stroke-width="1"/>
          <rect x="${width - padX - 42}" y="${bodyBottom + 13}" width="42" height="22" rx="11" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.1"/>
        </g>`
      : '';

    chromeSvg = `${paperArea}${headerAccent}${footerMinimal}`;
  } else {
    // Classic TiQAL template (preserved + supports all 4 paper patterns)
    const orangeBarWidth = Math.min(130, Math.round(width * 0.14));
    const paperArea = fillUrl
      ? `<rect x="0" y="${bodyTop}" width="${width}" height="${bodyHeight}" fill="${fillUrl}"/>`
      : '';

    const headerClassic = s.showHeader
      ? `<g>
          <rect x="0" y="0" width="${width}" height="${bodyTop}" fill="#FFFFFF"/>
          <rect x="0" y="0" width="${width}" height="5" fill="#078FF5"/>
          <rect x="${width - orangeBarWidth}" y="0" width="${orangeBarWidth}" height="5" fill="#FF9800"/>
          <line x1="20" y1="${bodyTop}" x2="${width - 20}" y2="${bodyTop}" stroke="#CBD5E1" stroke-width="1.2"/>
          <path d="M 20 ${bodyTop + 10} L 20 ${bodyTop} L 30 ${bodyTop}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
          <path d="M ${width - 30} ${bodyTop} L ${width - 20} ${bodyTop} L ${width - 20} ${bodyTop + 10}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
        </g>`
      : `<g>
          <rect x="0" y="0" width="${width}" height="4" fill="#078FF5"/>
          <rect x="${width - orangeBarWidth}" y="0" width="${orangeBarWidth}" height="4" fill="#FF9800"/>
        </g>`;

    const footerClassic = s.showFooter
      ? `<g>
          <rect x="0" y="${bodyBottom}" width="${width}" height="${footerH}" fill="#FFFFFF"/>
          <line x1="20" y1="${bodyBottom}" x2="${width - 20}" y2="${bodyBottom}" stroke="#E2E8F0" stroke-width="1.1"/>
          <path d="M 20 ${bodyBottom - 10} L 20 ${bodyBottom} L 30 ${bodyBottom}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
          <path d="M ${width - 30} ${bodyBottom} L ${width - 20} ${bodyBottom} L ${width - 20} ${bodyBottom - 10}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
        </g>`
      : '';

    chromeSvg = `${paperArea}${headerClassic}${footerClassic}`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>${defs}</defs>
  <rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF"/>
  ${chromeSvg}
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" fill="none" stroke="#CBD5E1" stroke-width="1.5"/>
</svg>`;
}

const sheetFileCache = new Map<string, BinaryFileData>();

function getOrCreateSheetBinaryFile(
  width: number,
  height: number,
  style: SheetTemplateStyle,
): BinaryFileData {
  const normalized = normalizeSheetStyle(style);
  const fileId = getSheetFileId(width, height, normalized);
  const cached = sheetFileCache.get(fileId);
  if (cached) return cached;

  const now = Date.now();
  const file: BinaryFileData = {
    id: fileId,
    mimeType: 'image/svg+xml',
    dataURL: svgToDataURL(buildSheetSvg(width, height, normalized)),
    created: now,
    lastRetrieved: now,
  };
  sheetFileCache.set(fileId, file);
  return file;
}

export function getBrandBinaryFiles(): BinaryFiles {
  const now = Date.now();
  return {
    [LOGO_FILE_ID]: {
      id: LOGO_FILE_ID,
      mimeType: 'image/png',
      dataURL: logoTiqalDataUrl as DataURL,
      created: now,
      lastRetrieved: now,
    },
    [FIRMA_FILE_ID]: {
      id: FIRMA_FILE_ID,
      mimeType: 'image/png',
      dataURL: firmaAlexanderDataUrl as DataURL,
      created: now,
      lastRetrieved: now,
    },
  };
}

export function getTemplateBinaryFiles(
  format: PageFormat,
  customDimensions?: PageDimensions,
  style?: SheetTemplateStyle,
): BinaryFiles {
  const cfg = resolvePageConfig(format, customDimensions);
  const resolvedStyle = normalizeSheetStyle(style ?? DEFAULT_SHEET_STYLE);
  const activeSheet = getOrCreateSheetBinaryFile(
    cfg.width,
    cfg.height,
    resolvedStyle,
  );
  const classicSheet = getOrCreateSheetBinaryFile(
    cfg.width,
    cfg.height,
    LEGACY_CLASSIC_STYLE,
  );

  // Maintain legacy v1/v2 IDs so previously saved notebooks keep rendering cleanly
  const legacyV1A4 = 'tiqal-eng-grid-a4-v1' as FileId;
  const legacyV116x9 = 'tiqal-eng-grid-16x9-v1' as FileId;
  const legacyV2 = `tiqal-eng-grid-${cfg.width}x${cfg.height}-v2` as FileId;

  return {
    ...getBrandBinaryFiles(),
    [activeSheet.id]: activeSheet,
    [classicSheet.id]: classicSheet,
    [legacyV2]: { ...classicSheet, id: legacyV2 },
    [legacyV1A4]: {
      ...getOrCreateSheetBinaryFile(
        PAGE_FORMATS.A4.width,
        PAGE_FORMATS.A4.height,
        LEGACY_CLASSIC_STYLE,
      ),
      id: legacyV1A4,
    },
    [legacyV116x9]: {
      ...getOrCreateSheetBinaryFile(
        PAGE_FORMATS['16:9'].width,
        PAGE_FORMATS['16:9'].height,
        LEGACY_CLASSIC_STYLE,
      ),
      id: legacyV116x9,
    },
  };
}

/**
 * Regenerates ALL vector template SVG files referenced by any page in `elements`.
 * Ensures multi-template notebooks (e.g. Page 1 Cornell + Page 2 Minimal) render
 * crisply after loading from IndexedDB or syncing across PC ↔ iPad via Supabase
 * without ever uploading template SVGs to cloud storage!
 */
export function getTemplateBinaryFilesForElements(
  elements: readonly ExcalidrawElement[],
  fallbackFormat: PageFormat,
  fallbackCustomDims?: PageDimensions,
  fallbackStyle?: SheetTemplateStyle,
): BinaryFiles {
  const bundle: BinaryFiles = {
    ...getTemplateBinaryFiles(fallbackFormat, fallbackCustomDims, fallbackStyle),
  };

  for (const el of elements) {
    if (el.isDeleted || el.type !== 'image' || !el.fileId) continue;
    if (el.customData?.tiqalRole !== 'grid-paper') continue;

    const w = Math.round(el.width);
    const h = Math.round(el.height);
    const storedStyle = el.customData?.sheetStyle as
      | Partial<SheetTemplateStyle>
      | undefined;

    if (storedStyle) {
      const sheetFile = getOrCreateSheetBinaryFile(
        w,
        h,
        normalizeSheetStyle(storedStyle),
      );
      bundle[el.fileId] = { ...sheetFile, id: el.fileId };
    } else if (!bundle[el.fileId]) {
      const legacyFile = getOrCreateSheetBinaryFile(w, h, LEGACY_CLASSIC_STYLE);
      bundle[el.fileId] = { ...legacyFile, id: el.fileId };
    }
  }

  return bundle;
}

function makeUid(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}

/**
 * Computes exact layout positions for header, logo, title, and footer
 * tailored to each of the 3 templates ('cornell', 'minimal', 'classic').
 */
function computeTemplateLayout(
  width: number,
  height: number,
  offsetY: number,
  style: SheetTemplateStyle,
) {
  const s = normalizeSheetStyle(style);
  const footerH = 48;

  const logoHeight = s.template === 'cornell' ? 28 : 26;
  const logoWidth = Math.round(logoHeight * LOGO_ASPECT_RATIO);

  const firmaHeight = 26;
  const firmaWidth = Math.round(firmaHeight * FIRMA_ASPECT_RATIO);
  const firmaY =
    offsetY + height - footerH + Math.round((footerH - firmaHeight) / 2);

  if (s.template === 'cornell') {
    const padX = 22;
    return {
      logoX: width - padX - logoWidth - 16,
      logoY: offsetY + 37,
      logoWidth,
      logoHeight,
      pillVisible: false,
      pillX: padX + 14,
      pillY: offsetY + 28,
      labelX: padX + 24,
      labelY: offsetY + 30,
      labelColor: '#FFFFFF',
      labelPrefix: 'CLASE',
      titleX: padX + 14,
      titleY: offsetY + 51,
      titleFontSize: 18,
      titleMaxWidth: Math.max(200, width - logoWidth - padX * 2 - 48),
      firmaX: padX,
      firmaY,
      firmaWidth,
      firmaHeight,
      pageNumX: width - padX - 74,
      pageNumY: offsetY + height - footerH + 16,
      pageNumWidth: 74,
      pageNumAlign: 'right' as const,
      pageNumColor: TIQAL_COLORS.blue,
      pageNumFormat: (padded: string) => `Página ${padded}`,
    };
  }

  if (s.template === 'minimal') {
    const padX = 28;
    return {
      logoX: width - padX - logoWidth,
      logoY: offsetY + 28,
      logoWidth,
      logoHeight,
      pillVisible: false,
      pillX: padX + 14,
      pillY: offsetY + 50,
      labelX: padX + 14,
      labelY: offsetY + 49,
      labelColor: TIQAL_COLORS.muted,
      labelPrefix: 'LÁMINA',
      titleX: padX + 14,
      titleY: offsetY + 22,
      titleFontSize: 19,
      titleMaxWidth: Math.max(200, width - logoWidth - padX * 2 - 36),
      firmaX: padX,
      firmaY,
      firmaWidth,
      firmaHeight,
      pageNumX: width - padX - 42,
      pageNumY: offsetY + height - footerH + 16,
      pageNumWidth: 42,
      pageNumAlign: 'center' as const,
      pageNumColor: TIQAL_COLORS.ink,
      pageNumFormat: (padded: string) => padded,
    };
  }

  // Classic TiQAL layout
  return {
    logoX: width - logoWidth - 24,
    logoY: offsetY + 26,
    logoWidth,
    logoHeight,
    pillVisible: true,
    pillX: 24,
    pillY: offsetY + 16,
    labelX: 32,
    labelY: offsetY + 19,
    labelColor: TIQAL_COLORS.blue,
    labelPrefix: 'LÁMINA',
    titleX: 24,
    titleY: offsetY + 40,
    titleFontSize: 18,
    titleMaxWidth: Math.max(200, width - logoWidth - 76),
    firmaX: 24,
    firmaY,
    firmaWidth,
    firmaHeight,
    pageNumX: width - 96,
    pageNumY: offsetY + height - footerH + 16,
    pageNumWidth: 72,
    pageNumAlign: 'right' as const,
    pageNumColor: TIQAL_COLORS.blue,
    pageNumFormat: (padded: string) => `Página ${padded}`,
  };
}

function buildTemplateChromeElements(params: {
  frameId: string;
  pageNumber: number;
  width: number;
  height: number;
  offsetY: number;
  pageTitle: string;
  style: SheetTemplateStyle;
}): {
  elements: Record<string, unknown>[];
  sheetFile: BinaryFileData;
} {
  const { frameId, pageNumber, width, height, offsetY, pageTitle } = params;
  const s = normalizeSheetStyle(params.style);
  const paddedNum = String(pageNumber).padStart(2, '0');
  const sheetFile = getOrCreateSheetBinaryFile(width, height, s);
  const layout = computeTemplateLayout(width, height, offsetY, s);
  const now = Date.now();

  const items: Record<string, unknown>[] = [
    // 1. Locked Sheet Background SVG (BOTTOM LAYER)
    {
      id: makeUid('grid'),
      type: 'image',
      fileId: sheetFile.id,
      status: 'saved',
      scale: [1, 1],
      crop: null,
      x: 0,
      y: offsetY,
      width,
      height,
      angle: 0,
      strokeColor: 'transparent',
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 0,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      locked: true,
      frameId,
      groupIds: [],
      roundness: null,
      updated: now,
      customData: {
        tiqalTemplate: true,
        tiqalRole: 'grid-paper',
        sheetStyle: s,
      },
    },
  ];

  if (s.showHeader) {
    if (layout.pillVisible) {
      items.push({
        id: makeUid('pill'),
        type: 'rectangle',
        x: layout.pillX,
        y: layout.pillY,
        width: 92,
        height: 20,
        angle: 0,
        strokeColor: 'transparent',
        backgroundColor: '#EBF6FF',
        fillStyle: 'solid',
        strokeWidth: 0,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        locked: true,
        frameId,
        groupIds: [],
        roundness: { type: 3, value: 4 },
        updated: now,
        customData: {
          tiqalTemplate: true,
          tiqalRole: 'sheet-pill',
        },
      });
    }

    const labelText =
      s.template === 'minimal'
        ? `LÁMINA ${paddedNum}  •  CIVIL 3D & BIM`
        : `${layout.labelPrefix} ${paddedNum}`;

    items.push(
      {
        id: makeUid('sheet-label'),
        type: 'text',
        x: layout.labelX,
        y: layout.labelY,
        width: s.template === 'minimal' ? 210 : 80,
        height: 15,
        angle: 0,
        text: labelText,
        originalText: labelText,
        fontSize: 11,
        fontFamily: FONT_FAMILY.Helvetica,
        textAlign: 'left',
        verticalAlign: 'top',
        strokeColor: layout.labelColor,
        backgroundColor: 'transparent',
        fillStyle: 'solid',
        strokeWidth: 1,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        locked: true,
        frameId,
        groupIds: [],
        roundness: null,
        autoResize: true,
        lineHeight: 1.25,
        containerId: null,
        updated: now,
        customData: {
          tiqalTemplate: true,
          tiqalRole: 'sheet-label',
          pageFrameId: frameId,
        },
      },
      {
        id: makeUid('title'),
        type: 'text',
        x: layout.titleX,
        y: layout.titleY,
        width: layout.titleMaxWidth,
        height: 25,
        angle: 0,
        text: pageTitle,
        originalText: pageTitle,
        fontSize: layout.titleFontSize,
        fontFamily: FONT_FAMILY.Helvetica,
        textAlign: 'left',
        verticalAlign: 'top',
        strokeColor: TIQAL_COLORS.ink,
        backgroundColor: 'transparent',
        fillStyle: 'solid',
        strokeWidth: 1,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        locked: false,
        frameId,
        groupIds: [],
        roundness: null,
        autoResize: true,
        lineHeight: 1.25,
        containerId: null,
        updated: now,
        customData: {
          tiqalTemplate: true,
          tiqalRole: 'page-title',
          pageFrameId: frameId,
        },
      },
      {
        id: makeUid('logo'),
        type: 'image',
        fileId: LOGO_FILE_ID,
        status: 'saved',
        scale: [1, 1],
        crop: null,
        x: layout.logoX,
        y: layout.logoY,
        width: layout.logoWidth,
        height: layout.logoHeight,
        angle: 0,
        strokeColor: 'transparent',
        backgroundColor: 'transparent',
        fillStyle: 'solid',
        strokeWidth: 0,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        locked: true,
        frameId,
        groupIds: [],
        roundness: null,
        updated: now,
        customData: {
          tiqalTemplate: true,
          tiqalRole: 'brand-logo',
        },
      },
    );
  }

  if (s.showFooter) {
    const pageNumText = layout.pageNumFormat(paddedNum);
    items.push(
      {
        id: makeUid('firma'),
        type: 'image',
        fileId: FIRMA_FILE_ID,
        status: 'saved',
        scale: [1, 1],
        crop: null,
        x: layout.firmaX,
        y: layout.firmaY,
        width: layout.firmaWidth,
        height: layout.firmaHeight,
        angle: 0,
        strokeColor: 'transparent',
        backgroundColor: 'transparent',
        fillStyle: 'solid',
        strokeWidth: 0,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        locked: true,
        frameId,
        groupIds: [],
        roundness: null,
        updated: now,
        customData: {
          tiqalTemplate: true,
          tiqalRole: 'footer-firma',
        },
      },
      {
        id: makeUid('page-num'),
        type: 'text',
        x: layout.pageNumX,
        y: layout.pageNumY,
        width: layout.pageNumWidth,
        height: 16,
        angle: 0,
        text: pageNumText,
        originalText: pageNumText,
        fontSize: 12,
        fontFamily: FONT_FAMILY.Helvetica,
        textAlign: layout.pageNumAlign,
        verticalAlign: 'top',
        strokeColor: layout.pageNumColor,
        backgroundColor: 'transparent',
        fillStyle: 'solid',
        strokeWidth: 1,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        locked: true,
        frameId,
        groupIds: [],
        roundness: null,
        autoResize: true,
        lineHeight: 1.25,
        containerId: null,
        updated: now,
        customData: {
          tiqalTemplate: true,
          tiqalRole: 'footer-page-number',
          pageFrameId: frameId,
        },
      },
    );
  }

  return { elements: items, sheetFile };
}

export interface CreateTiqalPageOptions {
  pageNumber: number;
  format: PageFormat;
  customDimensions?: PageDimensions;
  style?: SheetTemplateStyle;
  offsetY?: number;
  title?: string;
}

export interface CreatedTiqalPage {
  frameId: string;
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
}

/**
 * Creates a complete locked Excalidraw Frame representing one TiQAL technical page.
 * Master Frame is always placed LAST so Excalidraw inserts user drawings ABOVE the paper.
 */
export function createTiqalPage({
  pageNumber,
  format,
  customDimensions,
  style,
  offsetY = 0,
  title,
}: CreateTiqalPageOptions): CreatedTiqalPage {
  const cfg = resolvePageConfig(format, customDimensions);
  const resolvedStyle = normalizeSheetStyle(style ?? DEFAULT_SHEET_STYLE);
  const { width, height } = cfg;
  const frameId = makeUid(`page-${pageNumber}`);
  const paddedNum = String(pageNumber).padStart(2, '0');
  const frameName = `Página ${pageNumber}`;
  const pageTitle = title?.trim() || `Lámina ${paddedNum} — Título técnico`;
  const now = Date.now();

  const { elements: chromeRaw, sheetFile } = buildTemplateChromeElements({
    frameId,
    pageNumber,
    width,
    height,
    offsetY,
    pageTitle,
    style: resolvedStyle,
  });

  const rawElements: Record<string, unknown>[] = [
    ...chromeRaw,
    {
      id: frameId,
      type: 'frame',
      name: frameName,
      x: 0,
      y: offsetY,
      width,
      height,
      angle: 0,
      strokeColor: '#CBD5E1',
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      locked: true,
      frameId: null,
      groupIds: [],
      roundness: null,
      updated: now,
      customData: {
        tiqalPage: true,
        pageFormat: format,
        pageNumber,
        sheetStyle: resolvedStyle,
      },
    },
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const normalized = restoreElements(rawElements as any, null, {
    repairBindings: false,
  });

  return {
    frameId,
    elements: normalized,
    files: {
      ...getBrandBinaryFiles(),
      [sheetFile.id]: sheetFile,
    },
  };
}

/**
 * Reads the active SheetTemplateStyle of a specific page Frame from its elements.
 */
export function extractPageSheetStyle(
  elements: readonly ExcalidrawElement[],
  frameId: string | null,
  fallbackStyle?: SheetTemplateStyle,
): SheetTemplateStyle {
  if (frameId) {
    const gridEl = elements.find(
      (el) =>
        !el.isDeleted &&
        el.frameId === frameId &&
        el.customData?.tiqalRole === 'grid-paper',
    );
    if (gridEl?.customData?.sheetStyle) {
      return normalizeSheetStyle(gridEl.customData.sheetStyle);
    }
    const frameEl = elements.find(
      (el) => !el.isDeleted && el.id === frameId && el.type === 'frame',
    );
    if (frameEl?.customData?.sheetStyle) {
      return normalizeSheetStyle(frameEl.customData.sheetStyle);
    }
    // Older pre-v3 pages without sheetStyle metadata were Classic TiQAL + Grid
    if (gridEl) {
      return { ...LEGACY_CLASSIC_STYLE };
    }
  }
  return normalizeSheetStyle(fallbackStyle ?? DEFAULT_SHEET_STYLE);
}

/**
 * Restyles either a single target page OR all pages in a notebook to a new
 * SheetTemplateStyle (Cornell / Minimalista / Clásica + Dots / Grid / Lined / Blank)
 * while preserving 100% of the user's drawings, sticky notes, titles, and nested frames!
 */
export function applySheetStyleToPages(params: {
  existingElements: readonly ExcalidrawElement[];
  style: SheetTemplateStyle;
  scope: 'page' | 'all';
  targetFrameId?: string | null;
}): {
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
} {
  const { existingElements, scope, targetFrameId } = params;
  const resolvedStyle = normalizeSheetStyle(params.style);
  const pages = extractPageFrames(existingElements);

  const targetIds = new Set<string>(
    scope === 'all'
      ? pages.map((p) => p.id)
      : targetFrameId
        ? [targetFrameId]
        : pages[0]
          ? [pages[0].id]
          : [],
  );

  if (targetIds.size === 0) {
    return {
      elements: existingElements,
      files: getBrandBinaryFiles(),
    };
  }

  // Capture each targeted page's current editable title before rebuilding its template chrome
  const titleByFrameId = new Map<string, string>();
  const pageNumberByFrameId = new Map<string, number>();
  pages.forEach((p) => {
    pageNumberByFrameId.set(p.id, p.pageNumber);
    const titleEl = existingElements.find(
      (el) =>
        !el.isDeleted &&
        el.type === 'text' &&
        el.frameId === p.id &&
        el.customData?.tiqalRole === 'page-title',
    );
    const padded = String(p.pageNumber).padStart(2, '0');
    const existingText =
      titleEl && titleEl.type === 'text'
        ? titleEl.text.trim()
        : `Lámina ${padded} — Título técnico`;
    titleByFrameId.set(p.id, existingText);
  });

  // Remove old template chrome elements ONLY for targeted pages (keep all user drawings & deleted tombstones!)
  const preserved: ExcalidrawElement[] = [];
  for (const el of existingElements) {
    if (
      !el.isDeleted &&
      el.frameId &&
      targetIds.has(el.frameId) &&
      el.customData?.tiqalTemplate === true
    ) {
      continue;
    }

    if (!el.isDeleted && el.type === 'frame' && targetIds.has(el.id)) {
      preserved.push({
        ...el,
        version: el.version + 1,
        customData: {
          ...(el.customData ?? {}),
          tiqalPage: true,
          sheetStyle: resolvedStyle,
        },
      });
      continue;
    }

    preserved.push(el);
  }

  const newChromeRaw: Record<string, unknown>[] = [];
  const generatedFiles: BinaryFiles = { ...getBrandBinaryFiles() };

  for (const page of pages) {
    if (!targetIds.has(page.id)) continue;
    const { elements: chromeItems, sheetFile } = buildTemplateChromeElements({
      frameId: page.id,
      pageNumber: pageNumberByFrameId.get(page.id) ?? page.pageNumber,
      width: Math.round(page.width),
      height: Math.round(page.height),
      offsetY: page.y,
      pageTitle:
        titleByFrameId.get(page.id) ??
        `Lámina ${String(page.pageNumber).padStart(2, '0')} — Título técnico`,
      style: resolvedStyle,
    });
    newChromeRaw.push(...chromeItems);
    generatedFiles[sheetFile.id] = sheetFile;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const restoredChrome = restoreElements(newChromeRaw as any, null, {
    repairBindings: false,
  });

  const reordered = ensureTiqalFrameZOrder([...restoredChrome, ...preserved]);
  return {
    elements: reordered,
    files: generatedFiles,
  };
}

/**
 * Guarantees that every Frame appears AFTER its template background & user children
 * in the scene array. Fast-paths without touching elements if order is already valid.
 */
export function ensureTiqalFrameZOrder(
  elements: readonly ExcalidrawElement[],
): readonly ExcalidrawElement[] {
  const frames = elements.filter(
    (el): el is ExcalidrawFrameElement => !el.isDeleted && el.type === 'frame',
  );
  if (frames.length === 0) return elements;

  const indexById = new Map<string, number>();
  elements.forEach((el, idx) => indexById.set(el.id, idx));

  const alreadyValid = frames.every((frame) => {
    const frameIdx = indexById.get(frame.id) ?? -1;
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (!el.isDeleted && el.frameId === frame.id && i > frameIdx) {
        return false;
      }
    }
    return true;
  });

  if (alreadyValid) {
    return elements;
  }

  const frameIds = new Set(frames.map((f) => f.id));
  const ordered: ExcalidrawElement[] = [];

  for (const frame of frames) {
    const children = elements.filter(
      (el) => !el.isDeleted && el.frameId === frame.id,
    );

    const gridBg = children.filter(
      (el) => el.customData?.tiqalRole === 'grid-paper',
    );
    const otherTemplate = children.filter(
      (el) =>
        el.customData?.tiqalTemplate === true &&
        el.customData?.tiqalRole !== 'grid-paper',
    );
    const userDrawings = children.filter(
      (el) => !el.customData?.tiqalTemplate,
    );

    ordered.push(...gridBg, ...otherTemplate, ...userDrawings, frame);
  }

  const outsideElements = elements.filter(
    (el) =>
      !el.isDeleted &&
      el.type !== 'frame' &&
      (!el.frameId || !frameIds.has(el.frameId)),
  );
  ordered.push(...outsideElements);

  const deletedElements = elements.filter((el) => el.isDeleted);
  ordered.push(...deletedElements);

  const strippedIndices = ordered.map((el) => ({ ...el, index: null }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return restoreElements(strippedIndices as any, null, {
    repairBindings: false,
  });
}

/**
 * Extracts all non-deleted TiQAL Page Frame elements sorted top-to-bottom as ordered pages.
 */
export function extractPageFrames(
  elements: readonly ExcalidrawElement[],
): PageFrameInfo[] {
  const nonDeleted = getNonDeletedElements(elements);
  const allFrames = nonDeleted.filter(
    (el): el is ExcalidrawFrameElement => el.type === 'frame',
  );

  const tiqalFrames = allFrames.filter(
    (f) => f.customData?.tiqalPage === true,
  );
  const pageFrames = (tiqalFrames.length > 0 ? tiqalFrames : allFrames).sort(
    (a, b) => (Math.abs(a.y - b.y) > 20 ? a.y - b.y : a.x - b.x),
  );

  return pageFrames.map((frame, index) => ({
    id: frame.id,
    pageNumber: index + 1,
    name: frame.name?.trim() || `Página ${index + 1}`,
    x: frame.x,
    y: frame.y,
    width: frame.width,
    height: frame.height,
    frameElement: frame,
  }));
}

function overlapsRect(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  const ax1 = Math.min(a.x, a.x + a.width);
  const ax2 = Math.max(a.x, a.x + a.width);
  const ay1 = Math.min(a.y, a.y + a.height);
  const ay2 = Math.max(a.y, a.y + a.height);

  const bx1 = Math.min(b.x, b.x + b.width);
  const bx2 = Math.max(b.x, b.x + b.width);
  const by1 = Math.min(b.y, b.y + b.height);
  const by2 = Math.max(b.y, b.y + b.height);

  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
}

/**
 * Prepares a read-only element list for rendering a single TiQAL page thumbnail or PDF page,
 * including any user-drawn nested Frames and overlapping drawings.
 */
export function getElementsForPageExport(
  nonDeletedElements: readonly ExcalidrawElement[],
  pageFrame: ExcalidrawFrameElement,
): ExcalidrawElement[] {
  const otherTiqalPageIds = new Set(
    nonDeletedElements
      .filter(
        (el) =>
          el.type === 'frame' &&
          el.id !== pageFrame.id &&
          el.customData?.tiqalPage === true,
      )
      .map((el) => el.id),
  );

  const nestedFrameIds = new Set<string>();
  for (const el of nonDeletedElements) {
    if (
      el.type === 'frame' &&
      el.id !== pageFrame.id &&
      !otherTiqalPageIds.has(el.id) &&
      overlapsRect(el, pageFrame)
    ) {
      nestedFrameIds.add(el.id);
    }
  }

  const result: ExcalidrawElement[] = [];
  for (const el of nonDeletedElements) {
    if (el.id === pageFrame.id) {
      result.push(el);
      continue;
    }
    if (otherTiqalPageIds.has(el.id)) continue;
    if (el.frameId && otherTiqalPageIds.has(el.frameId)) continue;

    if (el.frameId === pageFrame.id) {
      result.push(el);
      continue;
    }

    if (nestedFrameIds.has(el.id)) {
      result.push(el);
      continue;
    }

    if (el.frameId && nestedFrameIds.has(el.frameId)) {
      result.push({ ...el, frameId: pageFrame.id });
      continue;
    }

    if (!el.frameId && overlapsRect(el, pageFrame)) {
      result.push({ ...el, frameId: pageFrame.id });
    }
  }

  return result;
}

/**
 * Appends a new TiQAL Master Template page directly underneath the lowest existing Frame,
 * inheriting the active page's style (or the notebook's default style).
 */
export function appendNextTiqalPage(
  existingElements: readonly ExcalidrawElement[],
  format: PageFormat,
  customDimensions?: PageDimensions,
  style?: SheetTemplateStyle,
  title?: string,
): {
  newFrameId: string;
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
} {
  const pages = extractPageFrames(existingElements);
  const cfg = resolvePageConfig(format, customDimensions);
  const nextPageNumber = pages.length + 1;

  const inheritedStyle =
    style ??
    (pages.length > 0
      ? extractPageSheetStyle(existingElements, pages[pages.length - 1].id)
      : DEFAULT_SHEET_STYLE);

  const nextOffsetY =
    pages.length === 0
      ? 0
      : Math.max(...pages.map((p) => p.y + p.height)) + cfg.gapY;

  const created = createTiqalPage({
    pageNumber: nextPageNumber,
    format,
    customDimensions,
    style: inheritedStyle,
    offsetY: nextOffsetY,
    title,
  });

  const combined = ensureTiqalFrameZOrder([
    ...existingElements,
    ...created.elements,
  ]);

  return {
    newFrameId: created.frameId,
    elements: combined,
    files: created.files,
  };
}

/**
 * Resizes all pages in the current notebook to a new Word-like sheet size
 * while preserving each page's own template style & all user drawings!
 */
export function resizeNotebookPages(
  existingElements: readonly ExcalidrawElement[],
  nextFormat: PageFormat,
  customDimensions?: PageDimensions,
): {
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
} {
  const cfg = resolvePageConfig(nextFormat, customDimensions);
  const pages = extractPageFrames(existingElements);
  if (pages.length === 0) {
    const initial = createTiqalPage({
      pageNumber: 1,
      format: nextFormat,
      customDimensions,
      offsetY: 0,
    });
    return { elements: initial.elements, files: initial.files };
  }

  const pageTransforms = new Map<
    string,
    {
      newY: number;
      deltaX: number;
      deltaY: number;
      pageNumber: number;
      style: SheetTemplateStyle;
      sheetFile: BinaryFileData;
    }
  >();

  const filesBundle: BinaryFiles = { ...getBrandBinaryFiles() };

  pages.forEach((page, index) => {
    const newY = index * (cfg.height + cfg.gapY);
    const pageStyle = extractPageSheetStyle(existingElements, page.id);
    const sheetFile = getOrCreateSheetBinaryFile(
      cfg.width,
      cfg.height,
      pageStyle,
    );
    filesBundle[sheetFile.id] = sheetFile;

    pageTransforms.set(page.id, {
      newY,
      deltaX: 0 - page.x,
      deltaY: newY - page.y,
      pageNumber: index + 1,
      style: pageStyle,
      sheetFile,
    });
  });

  const updated = existingElements.map((el) => {
    if (el.isDeleted) return el;

    if (el.type === 'frame' && pageTransforms.has(el.id)) {
      const tr = pageTransforms.get(el.id)!;
      return {
        ...el,
        x: 0,
        y: tr.newY,
        width: cfg.width,
        height: cfg.height,
        version: el.version + 1,
        customData: {
          ...(el.customData ?? {}),
          tiqalPage: true,
          pageFormat: nextFormat,
          pageNumber: tr.pageNumber,
          sheetStyle: tr.style,
        },
      };
    }

    if (el.frameId && pageTransforms.has(el.frameId)) {
      const tr = pageTransforms.get(el.frameId)!;
      const layout = computeTemplateLayout(
        cfg.width,
        cfg.height,
        tr.newY,
        tr.style,
      );
      const role = el.customData?.tiqalRole;

      if (role === 'grid-paper' && el.type === 'image') {
        return {
          ...el,
          fileId: tr.sheetFile.id,
          x: 0,
          y: tr.newY,
          width: cfg.width,
          height: cfg.height,
          version: el.version + 1,
          customData: {
            ...(el.customData ?? {}),
            sheetStyle: tr.style,
          },
        };
      }

      if (role === 'brand-logo' && el.type === 'image') {
        return {
          ...el,
          x: layout.logoX,
          y: layout.logoY,
          width: layout.logoWidth,
          height: layout.logoHeight,
          version: el.version + 1,
        };
      }

      if (role === 'footer-firma' && el.type === 'image') {
        return {
          ...el,
          x: layout.firmaX,
          y: layout.firmaY,
          width: layout.firmaWidth,
          height: layout.firmaHeight,
          version: el.version + 1,
        };
      }

      if (role === 'footer-page-number') {
        return {
          ...el,
          x: layout.pageNumX,
          y: layout.pageNumY,
          width: layout.pageNumWidth,
          version: el.version + 1,
        };
      }

      if (role === 'page-title') {
        return {
          ...el,
          x: layout.titleX,
          y: layout.titleY,
          width: Math.min(el.width, layout.titleMaxWidth),
          version: el.version + 1,
        };
      }

      if (role === 'sheet-pill') {
        return {
          ...el,
          x: layout.pillX,
          y: layout.pillY,
          version: el.version + 1,
        };
      }

      if (role === 'sheet-label') {
        return {
          ...el,
          x: layout.labelX,
          y: layout.labelY,
          version: el.version + 1,
        };
      }

      // User drawings inside the frame: shift seamlessly with the page
      return {
        ...el,
        x: el.x + tr.deltaX,
        y: el.y + tr.deltaY,
        version: el.version + 1,
      };
    }

    return el;
  });

  return {
    elements: ensureTiqalFrameZOrder(updated),
    files: filesBundle,
  };
}

/**
 * Removes a page Frame and all elements belonging to it.
 */
export function removePageFrame(
  existingElements: readonly ExcalidrawElement[],
  frameId: string,
): readonly ExcalidrawElement[] {
  const filtered = existingElements.filter(
    (el) => el.id !== frameId && el.frameId !== frameId,
  );
  return ensureTiqalFrameZOrder(filtered);
}

/**
 * Updates the visible name of a page Frame and its editable title text element.
 */
export function renamePageFrame(
  existingElements: readonly ExcalidrawElement[],
  frameId: string,
  newTitle: string,
): readonly ExcalidrawElement[] {
  const trimmed = newTitle.trim();
  if (!trimmed) return existingElements;

  const updated = existingElements.map((el) => {
    if (el.id === frameId && el.type === 'frame') {
      return { ...el, name: trimmed, version: el.version + 1 };
    }
    if (
      el.type === 'text' &&
      el.frameId === frameId &&
      el.customData?.tiqalRole === 'page-title'
    ) {
      return {
        ...el,
        text: trimmed,
        originalText: trimmed,
        version: el.version + 1,
      };
    }
    return el;
  });

  return ensureTiqalFrameZOrder(updated);
}

/**
 * Default Excalidraw AppState tuned for Light Mode, TiQAL colors, and clean technical drawings.
 */
export function getDefaultAppState(): PersistedAppState {
  return {
    viewBackgroundColor: TIQAL_COLORS.canvasBg,
    currentItemStrokeColor: TIQAL_COLORS.ink,
    currentItemBackgroundColor: 'transparent',
    currentItemStrokeWidth: 2,
    currentItemRoughness: 0,
    currentItemFontFamily: FONT_FAMILY.Helvetica,
    gridModeEnabled: false,
  };
}

/**
 * Builds the starter Page 1 scene for a newly created notebook.
 */
export function createInitialNotebookScene(
  notebookTitle: string,
  format: PageFormat,
  customDimensions?: PageDimensions,
  style?: SheetTemplateStyle,
): {
  elements: readonly ExcalidrawElement[];
  appState: PersistedAppState;
  files: BinaryFiles;
} {
  const page1 = createTiqalPage({
    pageNumber: 1,
    format,
    customDimensions,
    style: style ?? DEFAULT_SHEET_STYLE,
    offsetY: 0,
    title: `${notebookTitle} — Lámina 01`,
  });

  return {
    elements: page1.elements,
    appState: getDefaultAppState(),
    files: page1.files,
  };
}

export interface StickyNoteColorPreset {
  id: string;
  label: string;
  backgroundColor: string;
  strokeColor: string;
  textColor: string;
  swatch: string;
}

export const STICKY_NOTE_PRESETS: StickyNoteColorPreset[] = [
  {
    id: 'yellow',
    label: 'Amarillo',
    backgroundColor: '#FEF08A',
    strokeColor: '#EAB308',
    textColor: '#1E293B',
    swatch: '#FDE047',
  },
  {
    id: 'tiqal-blue',
    label: 'Azul TiQAL',
    backgroundColor: '#DBEAFE',
    strokeColor: '#078FF5',
    textColor: '#0F172A',
    swatch: '#078FF5',
  },
  {
    id: 'tiqal-orange',
    label: 'Naranja TiQAL',
    backgroundColor: '#FFEDD5',
    strokeColor: '#FF9800',
    textColor: '#0F172A',
    swatch: '#FF9800',
  },
  {
    id: 'mint',
    label: 'Verde Menta',
    backgroundColor: '#DCFCE7',
    strokeColor: '#22C55E',
    textColor: '#0F172A',
    swatch: '#4ADE80',
  },
  {
    id: 'pink',
    label: 'Rosa',
    backgroundColor: '#FCE7F3',
    strokeColor: '#EC4899',
    textColor: '#0F172A',
    swatch: '#F472B6',
  },
];

/**
 * Inserts a native Excalidraw Sticky Note (rounded pastel card + bound editable text)
 * onto the target page Frame, guaranteed to render ABOVE the engineering paper.
 */
export function insertStickyNoteInScene(params: {
  existingElements: readonly ExcalidrawElement[];
  frameId: string | null;
  x: number;
  y: number;
  preset: StickyNoteColorPreset;
  initialText?: string;
}): {
  stickyRectId: string;
  elements: readonly ExcalidrawElement[];
} {
  const {
    existingElements,
    frameId,
    x,
    y,
    preset,
    initialText = 'Escribe tu nota...',
  } = params;

  const rectId = makeUid('sticky');
  const textId = makeUid('sticky-txt');
  const width = 216;
  const height = 168;
  const now = Date.now();

  const rawSticky: Record<string, unknown>[] = [
    {
      id: rectId,
      type: 'rectangle',
      x: Math.round(x),
      y: Math.round(y),
      width,
      height,
      angle: 0,
      strokeColor: preset.strokeColor,
      backgroundColor: preset.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      locked: false,
      frameId,
      groupIds: [],
      roundness: { type: 3, value: 12 },
      boundElements: [{ id: textId, type: 'text' }],
      updated: now,
      customData: {
        tiqalStickyNote: true,
        presetId: preset.id,
      },
    },
    {
      id: textId,
      type: 'text',
      x: Math.round(x + 16),
      y: Math.round(y + height / 2 - 11),
      width: width - 32,
      height: 22,
      angle: 0,
      text: initialText,
      originalText: initialText,
      fontSize: 16,
      fontFamily: FONT_FAMILY.Helvetica,
      textAlign: 'center',
      verticalAlign: 'middle',
      strokeColor: preset.textColor,
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      locked: false,
      frameId,
      groupIds: [],
      roundness: null,
      autoResize: true,
      lineHeight: 1.25,
      containerId: rectId,
      boundElements: null,
      updated: now,
      customData: {
        tiqalStickyText: true,
      },
    },
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const restoredSticky = restoreElements(rawSticky as any, null, {
    repairBindings: false,
  });

  const combined = ensureTiqalFrameZOrder([
    ...existingElements,
    ...restoredSticky,
  ]);

  return {
    stickyRectId: rectId,
    elements: combined,
  };
}
