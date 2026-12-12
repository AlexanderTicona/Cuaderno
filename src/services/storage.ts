import { createStore, del, get, keys, set } from 'idb-keyval';
import type { BinaryFileData, BinaryFiles } from '@excalidraw/excalidraw/types';
import { restoreElements } from '@excalidraw/excalidraw';
import {
  createInitialNotebookScene,
  ensureTiqalFrameZOrder,
  extractPageFrames,
  getTemplateBinaryFilesForElements,
} from '../templates/tiqalTemplate';
import type {
  NotebookBackupPayload,
  NotebookCategory,
  NotebookFull,
  NotebookMeta,
  NotebookScene,
  PageDimensions,
  PageFormat,
  SheetTemplateStyle,
} from '../types/notebook';

// Dedicated IndexedDB databases so high-res images/screenshots have virtually
// unlimited storage (no 5 MB localStorage ceiling) and zero object-store conflicts.
const notebooksStore = createStore('cuaderno-tiqal-notebooks-db', 'notebooks');
const filesStore = createStore('cuaderno-tiqal-files-db', 'files');

const INDEX_KEY = 'notebooks:index';
const ACTIVE_ID_KEY = 'notebooks:activeId';
const DIRTY_IDS_KEY = 'notebooks:dirtyIds';

function sceneKey(id: string): string {
  return `scene:${id}`;
}

function snapshotsKey(id: string): string {
  return `snapshots:${id}`;
}

export interface NotebookSnapshot {
  savedAt: number;
  reason: string;
  pageCount: number;
  elementCount: number;
  notebook: NotebookFull;
}

export async function getDirtyNotebookIds(): Promise<string[]> {
  return (await get<string[]>(DIRTY_IDS_KEY, notebooksStore)) ?? [];
}

export async function markNotebookDirty(id: string): Promise<void> {
  const current = await getDirtyNotebookIds();
  if (!current.includes(id)) {
    await set(DIRTY_IDS_KEY, [...current, id], notebooksStore);
  }
}

export async function clearNotebookDirty(id: string): Promise<void> {
  const current = await getDirtyNotebookIds();
  if (current.includes(id)) {
    await set(
      DIRTY_IDS_KEY,
      current.filter((item) => item !== id),
      notebooksStore,
    );
  }
}

export async function saveSafetySnapshot(
  notebook: NotebookFull,
  reason: string,
): Promise<void> {
  const nonDeletedCount = notebook.elements.filter((e) => !e.isDeleted).length;
  const existing =
    (await get<NotebookSnapshot[]>(
      snapshotsKey(notebook.meta.id),
      notebooksStore,
    )) ?? [];

  const next: NotebookSnapshot = {
    savedAt: Date.now(),
    reason,
    pageCount: notebook.meta.pageCount,
    elementCount: nonDeletedCount,
    notebook,
  };

  // Keep the 5 most recent local safety snapshots per notebook
  await set(
    snapshotsKey(notebook.meta.id),
    [next, ...existing].slice(0, 5),
    notebooksStore,
  );
}

export async function listSafetySnapshots(
  notebookId: string,
): Promise<NotebookSnapshot[]> {
  return (
    (await get<NotebookSnapshot[]>(snapshotsKey(notebookId), notebooksStore)) ??
    []
  );
}

function generateId(prefix = 'nb'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

export async function listNotebooks(): Promise<NotebookMeta[]> {
  const index = (await get<NotebookMeta[]>(INDEX_KEY, notebooksStore)) ?? [];
  return [...index].sort((a, b) => b.updatedAt - a.updatedAt);
}

async function saveIndex(list: NotebookMeta[]): Promise<void> {
  const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  await set(INDEX_KEY, sorted, notebooksStore);
}

export async function getActiveNotebookId(): Promise<string | null> {
  return (await get<string>(ACTIVE_ID_KEY, notebooksStore)) ?? null;
}

export async function setActiveNotebookId(id: string): Promise<void> {
  await set(ACTIVE_ID_KEY, id, notebooksStore);
}

export async function saveBinaryFiles(files: BinaryFiles): Promise<void> {
  const entries = Object.entries(files);
  if (entries.length === 0) return;
  await Promise.all(
    entries.map(([fileId, fileData]) => set(fileId, fileData, filesStore)),
  );
}

export async function loadBinaryFiles(fileIds: string[]): Promise<BinaryFiles> {
  const uniqueIds = Array.from(new Set(fileIds));
  const results = await Promise.all(
    uniqueIds.map(async (id) => {
      const data = await get<BinaryFileData>(id, filesStore);
      return [id, data] as const;
    }),
  );

  const files: BinaryFiles = {};
  for (const [id, data] of results) {
    if (data) {
      files[id] = data;
    }
  }
  return files;
}

export async function loadNotebook(id: string): Promise<NotebookFull | null> {
  const index = await listNotebooks();
  const meta = index.find((n) => n.id === id);
  if (!meta) return null;

  const scene = await get<NotebookScene>(sceneKey(id), notebooksStore);

  if (!scene) {
    const initial = createInitialNotebookScene(
      meta.title,
      meta.pageFormat,
      meta.customDimensions,
      meta.defaultTemplateStyle,
    );
    return {
      meta,
      elements: initial.elements,
      appState: initial.appState,
      files: initial.files,
    };
  }

  // Guarantee Frame z-order so drawings ALWAYS render on top of the engineering paper
  const fixedElements = ensureTiqalFrameZOrder(scene.elements);
  const templateFiles = getTemplateBinaryFilesForElements(
    fixedElements,
    meta.pageFormat,
    meta.customDimensions,
    meta.defaultTemplateStyle,
  );

  const storedFiles = await loadBinaryFiles(scene.fileIds ?? []);

  // Ensure elements always reference their fileIds and template assets stay up-to-date
  const referencedFileIds = new Set<string>();
  for (const el of fixedElements) {
    if (el.type === 'image' && el.fileId) {
      referencedFileIds.add(el.fileId);
    }
  }

  const missingFileIds = Array.from(referencedFileIds).filter(
    (fid) => !storedFiles[fid] && !templateFiles[fid],
  );
  const extraFiles =
    missingFileIds.length > 0 ? await loadBinaryFiles(missingFileIds) : {};

  return {
    meta,
    elements: fixedElements,
    appState: scene.appState ?? {},
    files: {
      ...storedFiles,
      ...extraFiles,
      // Always prefer latest official TiQAL brand & dynamic vector template assets
      ...templateFiles,
    },
  };
}

export async function saveNotebook(notebook: NotebookFull): Promise<NotebookMeta> {
  const pages = extractPageFrames(notebook.elements);
  const updatedAt = notebook.meta.updatedAt || Date.now();

  const updatedMeta: NotebookMeta = {
    ...notebook.meta,
    pageCount: Math.max(pages.length, 1),
    updatedAt,
  };

  // Collect all active fileIds referenced in the scene or present in files map
  const fileIdSet = new Set<string>(Object.keys(notebook.files));
  for (const el of notebook.elements) {
    if (el.type === 'image' && el.fileId) {
      fileIdSet.add(el.fileId);
    }
  }

  const scene: NotebookScene = {
    id: updatedMeta.id,
    elements: notebook.elements,
    appState: notebook.appState,
    fileIds: Array.from(fileIdSet),
    updatedAt,
  };

  await saveBinaryFiles(notebook.files);
  await set(sceneKey(updatedMeta.id), scene, notebooksStore);

  const index = await listNotebooks();
  const exists = index.some((n) => n.id === updatedMeta.id);
  const nextIndex = exists
    ? index.map((n) => (n.id === updatedMeta.id ? updatedMeta : n))
    : [updatedMeta, ...index];

  await saveIndex(nextIndex);
  return updatedMeta;
}

export const STARTER_NOTEBOOK_ID = 'nb-tiqal-starter';

export async function createNotebook(params: {
  title: string;
  category: NotebookCategory;
  pageFormat: PageFormat;
  customDimensions?: PageDimensions;
  defaultTemplateStyle?: SheetTemplateStyle;
  fixedId?: string;
}): Promise<NotebookFull> {
  const now = Date.now();
  const id = params.fixedId || generateId('nb');
  const title = params.title.trim() || 'Nuevo Cuaderno Técnico';
  const initial = createInitialNotebookScene(
    title,
    params.pageFormat,
    params.customDimensions,
    params.defaultTemplateStyle,
  );

  const notebook: NotebookFull = {
    meta: {
      id,
      title,
      category: params.category,
      pageFormat: params.pageFormat,
      customDimensions: params.customDimensions,
      defaultTemplateStyle: params.defaultTemplateStyle,
      pageCount: 1,
      createdAt: now,
      updatedAt: now,
    },
    elements: initial.elements,
    appState: initial.appState,
    files: initial.files,
  };

  await saveNotebook(notebook);
  await setActiveNotebookId(id);
  return notebook;
}

export async function renameNotebook(
  id: string,
  title: string,
  category?: NotebookCategory,
): Promise<NotebookMeta | null> {
  const index = await listNotebooks();
  const target = index.find((n) => n.id === id);
  if (!target) return null;

  const updated: NotebookMeta = {
    ...target,
    title: title.trim() || target.title,
    category: category ?? target.category,
    updatedAt: Date.now(),
  };

  await saveIndex(index.map((n) => (n.id === id ? updated : n)));
  return updated;
}

export async function duplicateNotebook(id: string): Promise<NotebookFull | null> {
  const original = await loadNotebook(id);
  if (!original) return null;

  const now = Date.now();
  const copyId = generateId('nb');
  const copy: NotebookFull = {
    meta: {
      ...original.meta,
      id: copyId,
      title: `${original.meta.title} (Copia)`,
      createdAt: now,
      updatedAt: now,
      syncedAt: undefined,
    },
    elements: original.elements,
    appState: original.appState,
    files: original.files,
  };

  await saveNotebook(copy);
  return copy;
}

export async function deleteNotebook(id: string): Promise<void> {
  const index = await listNotebooks();
  const nextIndex = index.filter((n) => n.id !== id);
  await del(sceneKey(id), notebooksStore);
  await saveIndex(nextIndex);

  const activeId = await getActiveNotebookId();
  if (activeId === id) {
    if (nextIndex.length > 0) {
      await setActiveNotebookId(nextIndex[0].id);
    } else {
      await del(ACTIVE_ID_KEY, notebooksStore);
    }
  }

  // Reclaim IndexedDB space from images no longer referenced by any notebook
  void cleanupOrphanedBinaryFiles();
}

/**
 * Garbage Collector for IndexedDB BinaryFiles:
 * Scans all stored notebooks and removes any image files no longer referenced
 * by any scene element, preventing Safari iPadOS storage bloat over time.
 */
export async function cleanupOrphanedBinaryFiles(): Promise<{
  removedCount: number;
  keptCount: number;
}> {
  const index = await listNotebooks();
  const activeFileIds = new Set<string>();

  await Promise.all(
    index.map(async (meta) => {
      const scene = await get<NotebookScene>(sceneKey(meta.id), notebooksStore);
      if (!scene) return;
      for (const el of scene.elements) {
        if (!el.isDeleted && el.type === 'image' && el.fileId) {
          activeFileIds.add(el.fileId);
        }
      }
    }),
  );

  const storedKeys = await keys<string>(filesStore);
  let removedCount = 0;

  await Promise.all(
    storedKeys.map(async (key) => {
      const keyStr = String(key);
      // Always keep template/brand files and actively referenced images
      if (keyStr.startsWith('tiqal-') || activeFileIds.has(keyStr)) {
        return;
      }
      await del(key, filesStore);
      removedCount += 1;
    }),
  );

  return {
    removedCount,
    keptCount: Math.max(0, storedKeys.length - removedCount),
  };
}

export interface LocalStorageStats {
  notebookCount: number;
  storedImageCount: number;
  usageMB: number | null;
  quotaMB: number | null;
}

export async function getLocalStorageStats(): Promise<LocalStorageStats> {
  const [index, storedKeys] = await Promise.all([
    listNotebooks(),
    keys<string>(filesStore),
  ]);
  const userImages = storedKeys.filter((k) => !String(k).startsWith('tiqal-'));

  let usageMB: number | null = null;
  let quotaMB: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') {
        usageMB = Number((est.usage / (1024 * 1024)).toFixed(2));
      }
      if (typeof est.quota === 'number') {
        quotaMB = Math.round(est.quota / (1024 * 1024));
      }
    } catch {
      // Ignore estimate errors in restricted contexts
    }
  }

  return {
    notebookCount: index.length,
    storedImageCount: userImages.length,
    usageMB,
    quotaMB,
  };
}

/**
 * Ensures at least one starter TiQAL notebook exists on first launch.
 */
export async function ensureInitialNotebook(): Promise<{
  notebooks: NotebookMeta[];
  activeNotebook: NotebookFull;
}> {
  let notebooks = await listNotebooks();

  if (notebooks.length === 0) {
    const starter = await createNotebook({
      title: 'Civil 3D — Láminas Técnicas',
      category: 'Civil 3D',
      pageFormat: 'A4',
      fixedId: STARTER_NOTEBOOK_ID,
    });
    notebooks = await listNotebooks();
    return { notebooks, activeNotebook: starter };
  }

  const savedActiveId = await getActiveNotebookId();
  const targetId =
    savedActiveId && notebooks.some((n) => n.id === savedActiveId)
      ? savedActiveId
      : notebooks[0].id;

  const loaded = await loadNotebook(targetId);
  if (loaded) {
    await setActiveNotebookId(loaded.meta.id);
    return { notebooks, activeNotebook: loaded };
  }

  const fallback = await createNotebook({
    title: 'Civil 3D — Láminas Técnicas',
    category: 'Civil 3D',
    pageFormat: 'A4',
    fixedId: STARTER_NOTEBOOK_ID,
  });
  notebooks = await listNotebooks();
  return { notebooks, activeNotebook: fallback };
}

/**
 * Triggers a clean browser download of a single notebook backup in `.json`.
 */
export function downloadNotebookJson(notebook: NotebookFull): void {
  const payload: NotebookBackupPayload = {
    schema: 'cuaderno-tiqal-v1',
    exportedAt: new Date().toISOString(),
    notebook: {
      meta: notebook.meta,
      elements: notebook.elements,
      appState: notebook.appState,
      files: notebook.files,
    },
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const safeName = notebook.meta.title
    .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\-_\s]/g, '')
    .trim()
    .replace(/\s+/g, '_');

  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName || 'cuaderno-tiqal'}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Imports a `.json` backup (supports Cuaderno TiQAL v1 format and raw `.excalidraw` JSON).
 */
export async function importNotebookFromJson(
  rawText: string,
): Promise<NotebookFull> {
  const parsed = JSON.parse(rawText);
  const now = Date.now();

  if (parsed?.schema === 'cuaderno-tiqal-v1' && parsed?.notebook) {
    const src = parsed.notebook;
    const format: PageFormat = (src.meta?.pageFormat as PageFormat) || 'A4';
    const customDimensions = src.meta?.customDimensions as
      | PageDimensions
      | undefined;
    const elements = ensureTiqalFrameZOrder(
      restoreElements(src.elements ?? [], null, {
        repairBindings: false,
      }),
    );
    const pages = extractPageFrames(elements);

    const imported: NotebookFull = {
      meta: {
        id: generateId('nb'),
        title: `${src.meta?.title || 'Cuaderno Importado'}`,
        category: src.meta?.category || 'Civil 3D',
        pageFormat: format,
        customDimensions,
        pageCount: Math.max(pages.length, 1),
        createdAt: src.meta?.createdAt || now,
        updatedAt: now,
      },
      elements,
      appState: src.appState ?? {},
      files: {
        ...(src.files ?? {}),
        ...getTemplateBinaryFilesForElements(
          elements,
          format,
          customDimensions,
          src.meta?.defaultTemplateStyle,
        ),
      },
    };

    await saveNotebook(imported);
    await setActiveNotebookId(imported.meta.id);
    return imported;
  }

  // Fallback: standard Excalidraw `.excalidraw` JSON file
  if (Array.isArray(parsed?.elements)) {
    const elements = restoreElements(parsed.elements, null, {
      repairBindings: false,
    });
    const imported: NotebookFull = {
      meta: {
        id: generateId('nb'),
        title: 'Escena Excalidraw Importada',
        category: 'General',
        pageFormat: 'A4',
        pageCount: Math.max(extractPageFrames(elements).length, 1),
        createdAt: now,
        updatedAt: now,
      },
      elements,
      appState: parsed.appState ?? {},
      files: {
        ...getTemplateBinaryFilesForElements(elements, 'A4'),
        ...(parsed.files ?? {}),
      },
    };
    await saveNotebook(imported);
    await setActiveNotebookId(imported.meta.id);
    return imported;
  }

  throw new Error('El archivo JSON no tiene un formato válido de Cuaderno TiQAL.');
}
