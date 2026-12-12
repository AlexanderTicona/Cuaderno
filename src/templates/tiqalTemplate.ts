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
  PageDimensions,
  PageFormat,
  PageFrameInfo,
  PersistedAppState,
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
    headerHeight: 74,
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
    headerHeight: 72,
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
    headerHeight: 74,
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
    headerHeight: 80,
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
    headerHeight: 70,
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
    headerHeight: 74,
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

function getGridFileId(width: number, height: number): FileId {
  return `tiqal-eng-grid-${width}x${height}-v2` as FileId;
}

function svgToDataURL(svg: string): DataURL {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}` as DataURL;
}

/**
 * Generates crisp vector millimeter/engineering paper SVG for any page dimensions.
 * Clean white header & footer zones frame a subtle 20px / 100px technical grid.
 */
function buildEngineeringGridSvg(
  width: number,
  height: number,
  headerHeight: number,
  footerHeight: number,
): string {
  const gridTop = headerHeight;
  const gridHeight = Math.max(100, height - headerHeight - footerHeight);
  const orangeBarWidth = Math.min(130, Math.round(width * 0.14));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <pattern id="minorGrid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#EDF2F7" stroke-width="0.9"/>
    </pattern>
    <pattern id="majorGrid" width="100" height="100" patternUnits="userSpaceOnUse">
      <rect width="100" height="100" fill="url(#minorGrid)"/>
      <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#D8E5F2" stroke-width="1.15"/>
    </pattern>
  </defs>
  <!-- Pure white engineering sheet -->
  <rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF"/>
  <!-- Millimeter engineering grid area -->
  <rect x="0" y="${gridTop}" width="${width}" height="${gridHeight}" fill="url(#majorGrid)"/>
  <!-- Clean header & footer white strips -->
  <rect x="0" y="0" width="${width}" height="${headerHeight}" fill="#FFFFFF"/>
  <rect x="0" y="${height - footerHeight}" width="${width}" height="${footerHeight}" fill="#FFFFFF"/>
  <!-- Crisp outer sheet border -->
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" fill="none" stroke="#CBD5E1" stroke-width="1.5"/>
  <!-- Top TiQAL brand accent stripe (#078FF5 + #FF9800) -->
  <rect x="0" y="0" width="${width}" height="5" fill="#078FF5"/>
  <rect x="${width - orangeBarWidth}" y="0" width="${orangeBarWidth}" height="5" fill="#FF9800"/>
  <!-- Header and footer hairline dividers -->
  <line x1="20" y1="${headerHeight}" x2="${width - 20}" y2="${headerHeight}" stroke="#CBD5E1" stroke-width="1.2"/>
  <line x1="20" y1="${height - footerHeight}" x2="${width - 20}" y2="${height - footerHeight}" stroke="#E2E8F0" stroke-width="1.1"/>
  <!-- Subtle technical corner registration ticks -->
  <path d="M 20 ${gridTop + 10} L 20 ${gridTop} L 30 ${gridTop}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
  <path d="M ${width - 30} ${gridTop} L ${width - 20} ${gridTop} L ${width - 20} ${gridTop + 10}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
  <path d="M 20 ${height - footerHeight - 10} L 20 ${height - footerHeight} L 30 ${height - footerHeight}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
  <path d="M ${width - 30} ${height - footerHeight} L ${width - 20} ${height - footerHeight} L ${width - 20} ${height - footerHeight - 10}" fill="none" stroke="#078FF5" stroke-width="1.4" stroke-opacity="0.55"/>
</svg>`;
}

const gridFileCache = new Map<string, BinaryFileData>();

function getOrCreateGridBinaryFile(cfg: PageFormatConfig): BinaryFileData {
  const fileId = getGridFileId(cfg.width, cfg.height);
  const cached = gridFileCache.get(fileId);
  if (cached) return cached;

  const now = Date.now();
  const file: BinaryFileData = {
    id: fileId,
    mimeType: 'image/svg+xml',
    dataURL: svgToDataURL(
      buildEngineeringGridSvg(
        cfg.width,
        cfg.height,
        cfg.headerHeight,
        cfg.footerHeight,
      ),
    ),
    created: now,
    lastRetrieved: now,
  };
  gridFileCache.set(fileId, file);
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
): BinaryFiles {
  const cfg = resolvePageConfig(format, customDimensions);
  const gridFile = getOrCreateGridBinaryFile(cfg);

  // Also include legacy v1 grid IDs mapped to fresh grid if needed
  const legacyIdA4 = 'tiqal-eng-grid-a4-v1' as FileId;
  const legacyId16x9 = 'tiqal-eng-grid-16x9-v1' as FileId;

  return {
    ...getBrandBinaryFiles(),
    [gridFile.id]: gridFile,
    [legacyIdA4]: {
      ...getOrCreateGridBinaryFile(PAGE_FORMATS.A4),
      id: legacyIdA4,
    },
    [legacyId16x9]: {
      ...getOrCreateGridBinaryFile(PAGE_FORMATS['16:9']),
      id: legacyId16x9,
    },
  };
}

function makeUid(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}

export interface CreateTiqalPageOptions {
  pageNumber: number;
  format: PageFormat;
  customDimensions?: PageDimensions;
  offsetY?: number;
  title?: string;
}

export interface CreatedTiqalPage {
  frameId: string;
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
}

/**
 * Computes exact layout geometry for header logo, title, and footer signature
 * inside any sheet width & height.
 */
function computeTemplateLayout(cfg: PageFormatConfig, offsetY: number) {
  const { width, height, footerHeight } = cfg;
  const logoHeight = 28;
  const logoWidth = Math.round(logoHeight * LOGO_ASPECT_RATIO); // ~109px
  const logoX = width - logoWidth - 24;
  const logoY = offsetY + 26;

  const firmaHeight = 26;
  const firmaWidth = Math.round(firmaHeight * FIRMA_ASPECT_RATIO); // ~119px
  const firmaX = 24;
  const firmaY = offsetY + height - footerHeight + Math.round((footerHeight - firmaHeight) / 2);

  const pageNumY = offsetY + height - footerHeight + Math.round((footerHeight - 16) / 2);
  const titleMaxWidth = Math.max(220, width - logoWidth - 76);

  return {
    logoX,
    logoY,
    logoWidth,
    logoHeight,
    firmaX,
    firmaY,
    firmaWidth,
    firmaHeight,
    pageNumY,
    titleMaxWidth,
  };
}

/**
 * Creates a complete locked Excalidraw Frame representing one TiQAL technical page.
 *
 * CRITICAL Z-ORDER INVARIANT FOR EXCALIDRAW FRAMES:
 * Excalidraw's `Scene.insertElement` inserts new elements drawn inside a Frame at
 * `this.getElementIndex(frame.id)` (immediately BEFORE the Frame element in the array).
 * Therefore, ALL locked background/template elements MUST appear BEFORE the `frame`
 * element in the array so every user stroke/shape drawn on the paper renders ON TOP!
 */
export function createTiqalPage({
  pageNumber,
  format,
  customDimensions,
  offsetY = 0,
  title,
}: CreateTiqalPageOptions): CreatedTiqalPage {
  const cfg = resolvePageConfig(format, customDimensions);
  const { width, height } = cfg;
  const frameId = makeUid(`page-${pageNumber}`);
  const paddedNum = String(pageNumber).padStart(2, '0');
  const frameName = `Página ${pageNumber}`;
  const pageTitle = title?.trim() || `Lámina ${paddedNum} — Título técnico`;
  const gridFile = getOrCreateGridBinaryFile(cfg);
  const layout = computeTemplateLayout(cfg, offsetY);
  const now = Date.now();

  const rawElements: Record<string, unknown>[] = [
    // 1. Locked Engineering Millimeter Paper Background Image (BOTTOM LAYER)
    {
      id: makeUid('grid'),
      type: 'image',
      fileId: gridFile.id,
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
      },
    },

    // 2. Locked Header Sheet Pill Background
    {
      id: makeUid('pill'),
      type: 'rectangle',
      x: 24,
      y: offsetY + 16,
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
    },

    // 3. Locked Sheet Number Label ("LÁMINA 01")
    {
      id: makeUid('sheet-label'),
      type: 'text',
      x: 32,
      y: offsetY + 19,
      width: 78,
      height: 15,
      angle: 0,
      text: `LÁMINA ${paddedNum}`,
      originalText: `LÁMINA ${paddedNum}`,
      fontSize: 11,
      fontFamily: FONT_FAMILY.Helvetica,
      textAlign: 'left',
      verticalAlign: 'top',
      strokeColor: TIQAL_COLORS.blue,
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

    // 4. Editable Title Bar Text (double-click to edit)
    {
      id: makeUid('title'),
      type: 'text',
      x: 24,
      y: offsetY + 39,
      width: layout.titleMaxWidth,
      height: 25,
      angle: 0,
      text: pageTitle,
      originalText: pageTitle,
      fontSize: 18,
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

    // 5. Locked Official TiQAL Brand Logo (top-right)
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

    // 6. Locked Official Alexander Ticona Q. | Autodesk Expert Elite Signature (bottom-left)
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

    // 7. Locked Footer Page Counter (bottom-right)
    {
      id: makeUid('page-num'),
      type: 'text',
      x: width - 96,
      y: layout.pageNumY,
      width: 72,
      height: 16,
      angle: 0,
      text: `Página ${paddedNum}`,
      originalText: `Página ${paddedNum}`,
      fontSize: 12,
      fontFamily: FONT_FAMILY.Helvetica,
      textAlign: 'right',
      verticalAlign: 'top',
      strokeColor: TIQAL_COLORS.blue,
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

    // 8. Master Frame MUST BE LAST so Excalidraw inserts user drawings BEFORE it (ABOVE the paper!)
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
    files: getTemplateBinaryFiles(format, customDimensions),
  };
}

/**
 * Guarantees that every Frame appears AFTER its template background & user children
 * in the scene array (fixing legacy scenes where the Frame was placed before the paper).
 * Also updates legacy logo geometry to match the official TiQAL PNG aspect ratio.
 */
export function ensureTiqalFrameZOrder(
  elements: readonly ExcalidrawElement[],
): readonly ExcalidrawElement[] {
  const frames = elements.filter(
    (el): el is ExcalidrawFrameElement => !el.isDeleted && el.type === 'frame',
  );
  if (frames.length === 0) return elements;

  // Fast-path: if every frame already sits AFTER all its children and has no legacy logo mismatch,
  // return the exact array untouched so element indices & versions never churn unnecessarily.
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
    const otherTemplate = children
      .filter(
        (el) =>
          el.customData?.tiqalTemplate === true &&
          el.customData?.tiqalRole !== 'grid-paper',
      )
      .map((el) => {
        // Keep official TiQAL logo crisp and properly proportioned even in legacy notebooks
        if (el.customData?.tiqalRole === 'brand-logo' && el.type === 'image') {
          const logoHeight = 28;
          const logoWidth = Math.round(logoHeight * LOGO_ASPECT_RATIO);
          return {
            ...el,
            x: frame.x + frame.width - logoWidth - 24,
            y: frame.y + 26,
            width: logoWidth,
            height: logoHeight,
          };
        }
        return el;
      });
    const userDrawings = children.filter(
      (el) => !el.customData?.tiqalTemplate,
    );

    // Order: paper -> template chrome -> user drawings -> frame
    ordered.push(...gridBg, ...otherTemplate, ...userDrawings, frame);
  }

  // Keep any non-frame elements (drawn outside frames) at the end
  const outsideElements = elements.filter(
    (el) =>
      !el.isDeleted &&
      el.type !== 'frame' &&
      (!el.frameId || !frameIds.has(el.frameId)),
  );
  ordered.push(...outsideElements);

  // Preserve deleted tombstones so element-level cloud reconciliation respects deletions
  const deletedElements = elements.filter((el) => el.isDeleted);
  ordered.push(...deletedElements);

  // Re-assign clean fractional indices matching exact array order
  const strippedIndices = ordered.map((el) => ({ ...el, index: null }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return restoreElements(strippedIndices as any, null, {
    repairBindings: false,
  });
}

/**
 * Extracts all non-deleted TiQAL Page Frame elements sorted top-to-bottom as ordered pages.
 * User-created nested Frames (e.g. diagram callout frames drawn inside a page) are ignored
 * so they never appear as phantom duplicate pages in the sidebar or PDF export.
 */
export function extractPageFrames(
  elements: readonly ExcalidrawElement[],
): PageFrameInfo[] {
  const nonDeleted = getNonDeletedElements(elements);
  const allFrames = nonDeleted.filter(
    (el): el is ExcalidrawFrameElement => el.type === 'frame',
  );

  // Prefer explicit TiQAL master pages; fall back to all frames only for foreign imported scenes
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
 * Prepares a read-only element list for rendering a single TiQAL page thumbnail or PDF page.
 * Includes direct children of `pageFrame` PLUS any user-drawn nested Frames and their
 * children that overlap `pageFrame`, remapping their temporary export `frameId` to
 * `pageFrame.id` so Excalidraw's `exportToCanvas({ exportingFrame })` paints everything!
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

  // Identify user-created nested frames (non-TiQAL pages) visually sitting on this page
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

    // Direct child of this page
    if (el.frameId === pageFrame.id) {
      result.push(el);
      continue;
    }

    // User-created nested frame overlapping this page
    if (nestedFrameIds.has(el.id)) {
      result.push(el);
      continue;
    }

    // Element inside a nested user frame on this page -> temporarily associate with pageFrame for export
    if (el.frameId && nestedFrameIds.has(el.frameId)) {
      result.push({ ...el, frameId: pageFrame.id });
      continue;
    }

    // Unframed element overlapping this page
    if (!el.frameId && overlapsRect(el, pageFrame)) {
      result.push({ ...el, frameId: pageFrame.id });
    }
  }

  return result;
}

/**
 * Appends a new TiQAL Master Template page directly underneath the lowest existing Frame.
 */
export function appendNextTiqalPage(
  existingElements: readonly ExcalidrawElement[],
  format: PageFormat,
  customDimensions?: PageDimensions,
  title?: string,
): {
  newFrameId: string;
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
} {
  const pages = extractPageFrames(existingElements);
  const cfg = resolvePageConfig(format, customDimensions);
  const nextPageNumber = pages.length + 1;

  const nextOffsetY =
    pages.length === 0
      ? 0
      : Math.max(...pages.map((p) => p.y + p.height)) + cfg.gapY;

  const created = createTiqalPage({
    pageNumber: nextPageNumber,
    format,
    customDimensions,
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
 * (A4 Vertical, A4 Horizontal, Carta, A3, 16:9, or Custom) while preserving all user drawings!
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
  const gridFile = getOrCreateGridBinaryFile(cfg);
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

  // Compute new Y offset per page and delta from old position
  const pageTransforms = new Map<
    string,
    { newY: number; deltaX: number; deltaY: number; pageNumber: number }
  >();

  pages.forEach((page, index) => {
    const newY = index * (cfg.height + cfg.gapY);
    pageTransforms.set(page.id, {
      newY,
      deltaX: 0 - page.x,
      deltaY: newY - page.y,
      pageNumber: index + 1,
    });
  });

  const updated = existingElements.map((el) => {
    if (el.isDeleted) return el;

    // Update Frame itself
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
        },
      };
    }

    // Update children belonging to a resized page
    if (el.frameId && pageTransforms.has(el.frameId)) {
      const tr = pageTransforms.get(el.frameId)!;
      const layout = computeTemplateLayout(cfg, tr.newY);
      const role = el.customData?.tiqalRole;

      if (role === 'grid-paper' && el.type === 'image') {
        return {
          ...el,
          fileId: gridFile.id,
          x: 0,
          y: tr.newY,
          width: cfg.width,
          height: cfg.height,
          version: el.version + 1,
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

      if (role === 'footer-author') {
        return {
          ...el,
          x: 41,
          y: layout.pageNumY,
          version: el.version + 1,
        };
      }

      if (role === 'footer-accent') {
        return {
          ...el,
          x: 24,
          y: layout.pageNumY + 3,
          version: el.version + 1,
        };
      }

      if (role === 'footer-page-number') {
        return {
          ...el,
          x: cfg.width - 96,
          y: layout.pageNumY,
          version: el.version + 1,
        };
      }

      if (role === 'page-title') {
        return {
          ...el,
          x: 24,
          y: tr.newY + 39,
          width: Math.min(el.width, layout.titleMaxWidth),
          version: el.version + 1,
        };
      }

      if (role === 'sheet-pill') {
        return {
          ...el,
          x: 24,
          y: tr.newY + 16,
          version: el.version + 1,
        };
      }

      if (role === 'sheet-label') {
        return {
          ...el,
          x: 32,
          y: tr.newY + 19,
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
    files: getTemplateBinaryFiles(nextFormat, customDimensions),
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
): {
  elements: readonly ExcalidrawElement[];
  appState: PersistedAppState;
  files: BinaryFiles;
} {
  const page1 = createTiqalPage({
    pageNumber: 1,
    format,
    customDimensions,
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
  const { existingElements, frameId, x, y, preset, initialText = 'Escribe tu nota...' } =
    params;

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
