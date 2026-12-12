import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';
import type {
  ExcalidrawElement,
  ExcalidrawFrameElement,
} from '@excalidraw/excalidraw/element/types';

export type PageFormat = 'A4' | 'A4-H' | 'Letter' | 'A3' | '16:9' | 'custom';

export type SheetTemplateId = 'cornell' | 'minimal' | 'classic';

export type PaperPattern = 'dots' | 'grid' | 'lined' | 'blank';

export type GridSpacing = 16 | 20 | 28;

export interface SheetTemplateStyle {
  template: SheetTemplateId;
  paper: PaperPattern;
  spacing: GridSpacing;
  showHeader: boolean;
  showFooter: boolean;
  showCornellColumn?: boolean;
  cornellTitle: string;
  cornellWidthPct: number; // e.g. 20, 24, 28
}

export interface OutlineItem {
  id: string;
  title: string;
  level: 0 | 1 | 2; // 0 => "1", 1 => "2.1", 2 => "A"
  frameId: string | null;
  viewport?: {
    scrollX: number;
    scrollY: number;
    zoom: number;
  };
  collapsed?: boolean;
}

export interface PageDimensions {
  width: number;
  height: number;
}

export type NotebookCategory =
  | 'Civil 3D'
  | 'Notas BIM'
  | 'Clases'
  | 'Estructuras'
  | 'General';

export const NOTEBOOK_CATEGORIES: NotebookCategory[] = [
  'Civil 3D',
  'Notas BIM',
  'Clases',
  'Estructuras',
  'General',
];

export interface NotebookMeta {
  id: string;
  title: string;
  category: NotebookCategory;
  pageFormat: PageFormat;
  customDimensions?: PageDimensions;
  defaultTemplateStyle?: SheetTemplateStyle;
  pageCount: number;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface PersistedAppState {
  viewBackgroundColor?: string;
  zoom?: AppState['zoom'];
  scrollX?: number;
  scrollY?: number;
  currentItemStrokeColor?: string;
  currentItemBackgroundColor?: string;
  currentItemStrokeWidth?: number;
  currentItemRoughness?: number;
  currentItemFontFamily?: AppState['currentItemFontFamily'];
  gridModeEnabled?: boolean;
  tiqalOutline?: OutlineItem[];
}

export interface NotebookScene {
  id: string;
  elements: readonly ExcalidrawElement[];
  appState: PersistedAppState;
  fileIds: string[];
  updatedAt: number;
}

export interface NotebookFull {
  meta: NotebookMeta;
  elements: readonly ExcalidrawElement[];
  appState: PersistedAppState;
  files: BinaryFiles;
}

export interface PageFrameInfo {
  id: string;
  pageNumber: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  frameElement: ExcalidrawFrameElement;
}

export type SyncStatus = 'local' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface NotebookBackupPayload {
  schema: 'cuaderno-tiqal-v1';
  exportedAt: string;
  notebook: {
    meta: NotebookMeta;
    elements: readonly ExcalidrawElement[];
    appState: PersistedAppState;
    files: BinaryFiles;
  };
}
