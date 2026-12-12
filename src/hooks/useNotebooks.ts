import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSceneVersion,
  reconcileElements,
} from '@excalidraw/excalidraw';
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';
import type {
  ExcalidrawElement,
  OrderedExcalidrawElement,
} from '@excalidraw/excalidraw/element/types';
import type { User } from '@supabase/supabase-js';
import {
  cleanupOrphanedBinaryFiles,
  clearNotebookDirty,
  createNotebook,
  deleteNotebook,
  downloadNotebookJson,
  duplicateNotebook,
  ensureInitialNotebook,
  getActiveNotebookId,
  getDirtyNotebookIds,
  importNotebookFromJson,
  listNotebooks,
  loadNotebook,
  markNotebookDirty,
  renameNotebook,
  saveNotebook,
  saveSafetySnapshot,
  setActiveNotebookId,
} from '../services/storage';
import {
  deleteNotebookFromCloud,
  fetchRemoteNotebookTimestamps,
  fetchSingleRemoteNotebook,
  getCurrentCloudUser,
  isSupabaseConfigured,
  pullNotebooksFromCloud,
  pushNotebookToCloud,
  signInCloudUser,
  signOutCloudUser,
  subscribeToCloudNotebooks,
} from '../services/supabase';
import {
  ensureTiqalFrameZOrder,
  extractPageFrames,
} from '../templates/tiqalTemplate';
import type {
  NotebookCategory,
  NotebookFull,
  NotebookMeta,
  OutlineItem,
  PageDimensions,
  PageFormat,
  PersistedAppState,
  SheetTemplateStyle,
  SyncStatus,
} from '../types/notebook';

function pickPersistedAppState(
  appState: AppState,
  existingOutline?: OutlineItem[],
): PersistedAppState {
  return {
    viewBackgroundColor: appState.viewBackgroundColor,
    zoom: appState.zoom,
    scrollX: appState.scrollX,
    scrollY: appState.scrollY,
    currentItemStrokeColor: appState.currentItemStrokeColor,
    currentItemBackgroundColor: appState.currentItemBackgroundColor,
    currentItemStrokeWidth: appState.currentItemStrokeWidth,
    currentItemRoughness: appState.currentItemRoughness,
    currentItemFontFamily: appState.currentItemFontFamily,
    gridModeEnabled: appState.gridModeEnabled,
    tiqalOutline: existingOutline,
  };
}

function hasUserDrawings(elements: readonly ExcalidrawElement[]): boolean {
  return elements.some(
    (el) =>
      !el.isDeleted &&
      el.type !== 'frame' &&
      !el.customData?.tiqalTemplate,
  );
}

function countVisibleUserElements(elements: readonly ExcalidrawElement[]): number {
  return elements.filter(
    (el) =>
      !el.isDeleted &&
      el.type !== 'frame' &&
      !el.customData?.tiqalTemplate,
  ).length;
}

/**
 * Reconciles two concurrent versions of the same notebook at the element level
 * using Excalidraw's own CRDT-style version/versionNonce reconciliation so work
 * drawn on PC and iPad merges cleanly instead of blindly overwriting.
 */
function mergeLocalAndRemoteNotebooks(
  localNb: NotebookFull,
  remoteNb: NotebookFull,
): NotebookFull {
  const mergedRaw = reconcileElements(
    localNb.elements as readonly OrderedExcalidrawElement[],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    remoteNb.elements as any,
    // Minimal AppState stub required by reconcileElements
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { editingElement: null, resizingElement: null, draggingElement: null } as any,
  );

  const ordered = ensureTiqalFrameZOrder(mergedRaw);
  const newestUpdatedAt = Math.max(
    localNb.meta.updatedAt,
    remoteNb.meta.updatedAt,
    Date.now(),
  );
  const newestMeta =
    remoteNb.meta.updatedAt >= localNb.meta.updatedAt
      ? remoteNb.meta
      : localNb.meta;

  return {
    meta: {
      ...newestMeta,
      pageCount: Math.max(extractPageFrames(ordered).length, 1),
      updatedAt: newestUpdatedAt,
      syncedAt: Date.now(),
    },
    elements: ordered,
    appState: {
      ...remoteNb.appState,
      ...localNb.appState,
      tiqalOutline:
        remoteNb.meta.updatedAt >= localNb.meta.updatedAt
          ? (remoteNb.appState.tiqalOutline ?? localNb.appState.tiqalOutline)
          : (localNb.appState.tiqalOutline ?? remoteNb.appState.tiqalOutline),
    },
    files: {
      ...remoteNb.files,
      ...localNb.files,
    },
  };
}

export function useNotebooks() {
  const [notebooks, setNotebooks] = useState<NotebookMeta[]>([]);
  const [activeNotebook, setActiveNotebook] = useState<NotebookFull | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? 'idle' : 'local',
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [remoteRevision, setRemoteRevision] = useState(0);

  const activeNotebookRef = useRef<NotebookFull | null>(null);
  const lastSavedSceneVersionRef = useRef<string>('');
  const localSaveTimerRef = useRef<number | null>(null);
  const cloudPushTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<NotebookFull | null>(null);
  const cloudUserRef = useRef<User | null>(null);
  const isPushingCloudRef = useRef(false);

  // Prevents initial Excalidraw mount/hydration/centering from marking a stale notebook "edited"
  const hydrationGuardUntilRef = useRef<number>(Date.now() + 2000);

  const setHydrationGuard = (ms = 1400) => {
    hydrationGuardUntilRef.current = Date.now() + ms;
  };

  useEffect(() => {
    activeNotebookRef.current = activeNotebook;
  }, [activeNotebook]);

  useEffect(() => {
    cloudUserRef.current = cloudUser;
  }, [cloudUser]);

  const computeVersionSignature = (nb: {
    id: string;
    elements: readonly ExcalidrawElement[];
  }) => `${nb.id}:${getSceneVersion(nb.elements)}`;

  /**
   * Pulls latest notebooks from Supabase and reconciles cleanly with local IndexedDB.
   * CRITICAL SAFETY RULE:
   * - Never pushes an UNEDITED (non-dirty) local notebook over the cloud!
   * - If a notebook IS dirty locally AND also changed remotely, merges element-by-element
   *   via `reconcileElements` instead of wiping either device's drawings.
   */
  const pullAndReconcileCloud = useCallback(
    async (userId: string, allowAutoSwitchStarter: boolean) => {
      const remoteList = await pullNotebooksFromCloud(userId);
      const localList = await listNotebooks();
      const dirtySet = new Set(await getDirtyNotebookIds());
      const localMap = new Map(localList.map((n) => [n.id, n]));

      for (const remoteNb of remoteList) {
        const localMeta = localMap.get(remoteNb.meta.id);
        const isLocalDirty = dirtySet.has(remoteNb.meta.id);

        if (!localMeta) {
          // Brand new notebook from the other device -> save locally
          await saveNotebook(remoteNb);
          await clearNotebookDirty(remoteNb.meta.id);
          continue;
        }

        if (!isLocalDirty) {
          // Local device did NOT make unsynced edits -> trust cloud version if different/newer!
          if (remoteNb.meta.updatedAt !== localMeta.updatedAt) {
            const currentLocalFull = await loadNotebook(remoteNb.meta.id);
            if (
              currentLocalFull &&
              countVisibleUserElements(currentLocalFull.elements) >
                countVisibleUserElements(remoteNb.elements)
            ) {
              await saveSafetySnapshot(
                currentLocalFull,
                'Respaldo automático antes de sincronizar desde la nube',
              );
            }

            await saveNotebook(remoteNb);
            await clearNotebookDirty(remoteNb.meta.id);

            if (activeNotebookRef.current?.meta.id === remoteNb.meta.id) {
              lastSavedSceneVersionRef.current = computeVersionSignature({
                id: remoteNb.meta.id,
                elements: remoteNb.elements,
              });
              activeNotebookRef.current = remoteNb;
              setHydrationGuard(1000);
              setActiveNotebook(remoteNb);
              setLastSavedAt(remoteNb.meta.updatedAt);
              setRemoteRevision((v) => v + 1);
            }
          }
        } else {
          // BOTH devices edited this notebook -> element-level reconciliation (no data loss!)
          const localFull = await loadNotebook(remoteNb.meta.id);
          if (localFull) {
            await saveSafetySnapshot(
              localFull,
              'Respaldo automático antes de fusionar cambios PC ↔ iPad',
            );
            const merged = mergeLocalAndRemoteNotebooks(localFull, remoteNb);
            await saveNotebook(merged);
            await pushNotebookToCloud(merged, userId);
            await clearNotebookDirty(merged.meta.id);

            if (activeNotebookRef.current?.meta.id === merged.meta.id) {
              lastSavedSceneVersionRef.current = computeVersionSignature({
                id: merged.meta.id,
                elements: merged.elements,
              });
              activeNotebookRef.current = merged;
              setHydrationGuard(1000);
              setActiveNotebook(merged);
              setLastSavedAt(merged.meta.updatedAt);
              setRemoteRevision((v) => v + 1);
            }
          }
        }
      }

      // Only push local notebooks that were genuinely edited locally (dirty) or created offline with drawings
      const remoteIds = new Set(remoteList.map((r) => r.meta.id));
      const updatedDirtyIds = new Set(await getDirtyNotebookIds());
      const currentLocalList = await listNotebooks();

      for (const localMeta of currentLocalList) {
        const shouldPush =
          updatedDirtyIds.has(localMeta.id) || !remoteIds.has(localMeta.id);
        if (!shouldPush) continue;

        const full = await loadNotebook(localMeta.id);
        if (!full) continue;

        // Do NOT pollute cloud with an untouched empty starter notebook if cloud already has notebooks
        if (
          !remoteIds.has(localMeta.id) &&
          remoteList.length > 0 &&
          !hasUserDrawings(full.elements)
        ) {
          continue;
        }

        await pushNotebookToCloud(full, userId);
        await clearNotebookDirty(full.meta.id);
      }

      // If waking up on a fresh device with only an empty local starter while cloud has real notebooks,
      // switch automatically to the newest cloud notebook and clean up the empty starter.
      if (allowAutoSwitchStarter && remoteList.length > 0) {
        const currentActive = activeNotebookRef.current;
        if (
          currentActive &&
          !hasUserDrawings(currentActive.elements) &&
          !remoteIds.has(currentActive.meta.id)
        ) {
          const newestRemote = remoteList[0];
          await deleteNotebook(currentActive.meta.id);
          await setActiveNotebookId(newestRemote.meta.id);
          lastSavedSceneVersionRef.current = computeVersionSignature({
            id: newestRemote.meta.id,
            elements: newestRemote.elements,
          });
          activeNotebookRef.current = newestRemote;
          setHydrationGuard(1200);
          setActiveNotebook(newestRemote);
          setLastSavedAt(newestRemote.meta.updatedAt);
          setRemoteRevision((v) => v + 1);
        }
      }

      return remoteList;
    },
    [],
  );

  // CLOUD-FIRST BOOT: When authenticated & online, pull latest from Supabase BEFORE
  // mounting stale local IndexedDB so waking/refreshing an iPad NEVER overwrites PC work!
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        setHydrationGuard(2200);

        let user: User | null = null;
        if (isSupabaseConfigured) {
          user = await getCurrentCloudUser();
          if (!cancelled && user) {
            setCloudUser(user);
            cloudUserRef.current = user;
          }
        }

        // If user is authenticated and online, pull cloud state FIRST before choosing active notebook
        if (user && navigator.onLine) {
          try {
            setSyncStatus('syncing');
            await pullAndReconcileCloud(user.id, false);
            if (!cancelled) setSyncStatus('synced');
          } catch (err) {
            if (!cancelled) {
              setSyncStatus('error');
              setSyncError(
                err instanceof Error ? err.message : 'Error de sincronización inicial',
              );
            }
          }
        }

        // Now load the active notebook (already freshly updated from cloud!)
        const { notebooks: list, activeNotebook: active } =
          await ensureInitialNotebook();
        if (cancelled) return;

        // If savedActiveId pointed to an empty starter while cloud delivered real notebooks, open newest
        let chosen = active;
        if (
          user &&
          list.length > 1 &&
          !hasUserDrawings(active.elements)
        ) {
          const savedId = await getActiveNotebookId();
          const newestOther = list.find((n) => n.id !== savedId);
          if (newestOther) {
            const loadedOther = await loadNotebook(newestOther.id);
            if (loadedOther && hasUserDrawings(loadedOther.elements)) {
              chosen = loadedOther;
              await setActiveNotebookId(chosen.meta.id);
            }
          }
        }

        lastSavedSceneVersionRef.current = computeVersionSignature({
          id: chosen.meta.id,
          elements: chosen.elements,
        });
        activeNotebookRef.current = chosen;
        setHydrationGuard(1600);
        setNotebooks(list);
        setActiveNotebook(chosen);
        setLastSavedAt(chosen.meta.updatedAt);

        // Background cleanup of orphaned IndexedDB images after boot settles
        window.setTimeout(() => {
          void cleanupOrphanedBinaryFiles();
        }, 4000);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [pullAndReconcileCloud]);

  const applyRemoteNotebookUpdate = useCallback(async (remoteNb: NotebookFull) => {
    const localList = await listNotebooks();
    const existing = localList.find((item) => item.id === remoteNb.meta.id);
    const dirtyIds = await getDirtyNotebookIds();
    const isLocalDirty = dirtyIds.includes(remoteNb.meta.id);

    if (existing && existing.updatedAt >= remoteNb.meta.updatedAt && !isLocalDirty) {
      return;
    }

    let finalNb = remoteNb;
    const localFull = existing ? await loadNotebook(remoteNb.meta.id) : null;

    if (localFull && isLocalDirty) {
      // Reconcile concurrent edits instead of wiping either side
      await saveSafetySnapshot(
        localFull,
        'Respaldo automático antes de fusionar actualización en vivo',
      );
      finalNb = mergeLocalAndRemoteNotebooks(localFull, remoteNb);
    } else if (
      localFull &&
      countVisibleUserElements(localFull.elements) >
        countVisibleUserElements(remoteNb.elements)
    ) {
      await saveSafetySnapshot(
        localFull,
        'Respaldo automático antes de aplicar cambio remoto',
      );
    }

    await saveNotebook(finalNb);
    if (!isLocalDirty) {
      await clearNotebookDirty(finalNb.meta.id);
    }

    const updatedList = await listNotebooks();
    setNotebooks(updatedList);

    if (activeNotebookRef.current?.meta.id === finalNb.meta.id) {
      lastSavedSceneVersionRef.current = computeVersionSignature({
        id: finalNb.meta.id,
        elements: finalNb.elements,
      });
      activeNotebookRef.current = finalNb;
      setHydrationGuard(900);
      setActiveNotebook(finalNb);
      setLastSavedAt(finalNb.meta.updatedAt);
      setRemoteRevision((v) => v + 1);
    }
    setSyncStatus('synced');
  }, []);

  // Realtime cloud subscription + lightweight 3s fallback check (Safari iPadOS safe)
  useEffect(() => {
    if (!cloudUser) return;

    const unsubscribe = subscribeToCloudNotebooks(cloudUser.id, (remoteNb) => {
      void applyRemoteNotebookUpdate(remoteNb);
    });

    const checkRemoteTimestamps = async () => {
      if (
        document.visibilityState !== 'visible' ||
        !navigator.onLine ||
        isPushingCloudRef.current ||
        pendingDraftRef.current
      ) {
        return;
      }

      const remoteMetaList = await fetchRemoteNotebookTimestamps(cloudUser.id);
      if (remoteMetaList.length === 0) return;

      const localList = await listNotebooks();
      const localMap = new Map(localList.map((n) => [n.id, n]));

      for (const rm of remoteMetaList) {
        const localMeta = localMap.get(rm.id);
        if (!localMeta || rm.updatedAt > localMeta.updatedAt + 50) {
          const full = await fetchSingleRemoteNotebook(cloudUser.id, rm.id);
          if (full) {
            await applyRemoteNotebookUpdate(full);
          }
        }
      }
    };

    const intervalId = window.setInterval(() => {
      void checkRemoteTimestamps();
    }, 3000);

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteTimestamps();
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      unsubscribe?.();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [cloudUser, applyRemoteNotebookUpdate]);

  const pushToCloudIfConnected = useCallback(async (nb: NotebookFull) => {
    const user = cloudUserRef.current;
    if (!isSupabaseConfigured || !user) return;
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    isPushingCloudRef.current = true;
    try {
      setSyncStatus('syncing');
      setSyncError(null);
      await pushNotebookToCloud(nb, user.id);
      await clearNotebookDirty(nb.meta.id);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Error de sincronización');
    } finally {
      isPushingCloudRef.current = false;
    }
  }, []);

  const flushPendingSave = useCallback(async () => {
    if (localSaveTimerRef.current) {
      window.clearTimeout(localSaveTimerRef.current);
      localSaveTimerRef.current = null;
    }

    const draft = pendingDraftRef.current;
    if (!draft) return;

    pendingDraftRef.current = null;
    setIsSaving(true);
    try {
      await markNotebookDirty(draft.meta.id);
      const updatedMeta = await saveNotebook(draft);
      setLastSavedAt(updatedMeta.updatedAt);
      setNotebooks((prev) =>
        prev
          .map((item) => (item.id === updatedMeta.id ? updatedMeta : item))
          .sort((a, b) => b.updatedAt - a.updatedAt),
      );

      if (activeNotebookRef.current?.meta.id === draft.meta.id) {
        activeNotebookRef.current = { ...draft, meta: updatedMeta };
      }

      await pushToCloudIfConnected({ ...draft, meta: updatedMeta });
    } finally {
      setIsSaving(false);
    }
  }, [pushToCloudIfConnected]);

  // Flush genuine pending edits on tab hide/close
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSave();
      }
    };
    const handleBeforeUnload = () => {
      void flushPendingSave();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [flushPendingSave]);

  const scheduleSceneSave = useCallback(
    (
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles,
    ) => {
      const current = activeNotebookRef.current;
      if (!current) return;

      const versionSig = computeVersionSignature({
        id: current.meta.id,
        elements,
      });

      // Ignore mount/hydration/centering churn so an unedited device NEVER stamps Date.now()
      if (Date.now() < hydrationGuardUntilRef.current) {
        lastSavedSceneVersionRef.current = versionSig;
        return;
      }

      // Only save when actual Excalidraw element versions changed (not scroll/zoom/addFiles!)
      if (versionSig === lastSavedSceneVersionRef.current) {
        return;
      }

      lastSavedSceneVersionRef.current = versionSig;
      const now = Date.now();
      const pageCount = Math.max(extractPageFrames(elements).length, 1);

      const draft: NotebookFull = {
        meta: {
          ...current.meta,
          pageCount,
          updatedAt: now,
        },
        elements,
        appState: pickPersistedAppState(appState, current.appState.tiqalOutline),
        files,
      };

      pendingDraftRef.current = draft;
      activeNotebookRef.current = draft;

      if (localSaveTimerRef.current) {
        window.clearTimeout(localSaveTimerRef.current);
      }

      localSaveTimerRef.current = window.setTimeout(async () => {
        localSaveTimerRef.current = null;
        const toSave = pendingDraftRef.current;
        if (!toSave) return;
        pendingDraftRef.current = null;

        setIsSaving(true);
        try {
          await markNotebookDirty(toSave.meta.id);
          const savedMeta = await saveNotebook(toSave);
          setLastSavedAt(savedMeta.updatedAt);
          setNotebooks((prev) =>
            prev
              .map((item) => (item.id === savedMeta.id ? savedMeta : item))
              .sort((a, b) => b.updatedAt - a.updatedAt),
          );

          if (cloudUserRef.current && isSupabaseConfigured) {
            if (cloudPushTimerRef.current) {
              window.clearTimeout(cloudPushTimerRef.current);
            }
            cloudPushTimerRef.current = window.setTimeout(() => {
              void pushToCloudIfConnected({ ...toSave, meta: savedMeta });
            }, 650);
          }
        } finally {
          setIsSaving(false);
        }
      }, 500);
    },
    [pushToCloudIfConnected],
  );

  const selectNotebook = useCallback(
    async (id: string) => {
      if (activeNotebookRef.current?.meta.id === id) return;
      await flushPendingSave();
      const loaded = await loadNotebook(id);
      if (!loaded) return;

      await setActiveNotebookId(id);
      lastSavedSceneVersionRef.current = computeVersionSignature({
        id: loaded.meta.id,
        elements: loaded.elements,
      });
      setHydrationGuard(1400);
      setActiveNotebook(loaded);
      setLastSavedAt(loaded.meta.updatedAt);
    },
    [flushPendingSave],
  );

  const createNewNotebook = useCallback(
    async (params: {
      title: string;
      category: NotebookCategory;
      pageFormat: PageFormat;
      customDimensions?: PageDimensions;
      defaultTemplateStyle?: SheetTemplateStyle;
    }) => {
      await flushPendingSave();
      const created = await createNotebook(params);
      await markNotebookDirty(created.meta.id);
      const updatedList = await listNotebooks();
      setNotebooks(updatedList);
      lastSavedSceneVersionRef.current = computeVersionSignature({
        id: created.meta.id,
        elements: created.elements,
      });
      setHydrationGuard(1400);
      setActiveNotebook(created);
      setLastSavedAt(created.meta.updatedAt);
      void pushToCloudIfConnected(created);
      return created;
    },
    [flushPendingSave, pushToCloudIfConnected],
  );

  const updateActiveTemplateStyle = useCallback(
    async (
      style: SheetTemplateStyle,
      updateNotebookDefault: boolean,
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles,
    ) => {
      const current = activeNotebookRef.current;
      if (!current) return;

      const now = Date.now();
      const nextNotebook: NotebookFull = {
        meta: {
          ...current.meta,
          defaultTemplateStyle: updateNotebookDefault
            ? style
            : current.meta.defaultTemplateStyle,
          pageCount: Math.max(extractPageFrames(elements).length, 1),
          updatedAt: now,
        },
        elements,
        appState: pickPersistedAppState(appState, current.appState.tiqalOutline),
        files,
      };

      activeNotebookRef.current = nextNotebook;
      lastSavedSceneVersionRef.current = computeVersionSignature({
        id: nextNotebook.meta.id,
        elements,
      });
      setActiveNotebook((prev) =>
        prev && prev.meta.id === nextNotebook.meta.id
          ? { ...prev, meta: nextNotebook.meta, files }
          : prev,
      );

      setIsSaving(true);
      try {
        await markNotebookDirty(nextNotebook.meta.id);
        const savedMeta = await saveNotebook(nextNotebook);
        setLastSavedAt(savedMeta.updatedAt);
        setNotebooks((prev) =>
          prev
            .map((item) => (item.id === savedMeta.id ? savedMeta : item))
            .sort((a, b) => b.updatedAt - a.updatedAt),
        );
        void pushToCloudIfConnected({ ...nextNotebook, meta: savedMeta });
      } finally {
        setIsSaving(false);
      }
    },
    [pushToCloudIfConnected],
  );

  const updateActivePageFormat = useCallback(
    async (
      pageFormat: PageFormat,
      customDimensions: PageDimensions | undefined,
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles,
    ) => {
      const current = activeNotebookRef.current;
      if (!current) return;

      const now = Date.now();
      const nextNotebook: NotebookFull = {
        meta: {
          ...current.meta,
          pageFormat,
          customDimensions:
            pageFormat === 'custom' ? customDimensions : undefined,
          pageCount: Math.max(extractPageFrames(elements).length, 1),
          updatedAt: now,
        },
        elements,
        appState: pickPersistedAppState(appState, current.appState.tiqalOutline),
        files,
      };

      activeNotebookRef.current = nextNotebook;
      lastSavedSceneVersionRef.current = computeVersionSignature({
        id: nextNotebook.meta.id,
        elements,
      });
      setActiveNotebook((prev) =>
        prev && prev.meta.id === nextNotebook.meta.id
          ? { ...prev, meta: nextNotebook.meta, files }
          : prev,
      );

      setIsSaving(true);
      try {
        await markNotebookDirty(nextNotebook.meta.id);
        const savedMeta = await saveNotebook(nextNotebook);
        setLastSavedAt(savedMeta.updatedAt);
        setNotebooks((prev) =>
          prev
            .map((item) => (item.id === savedMeta.id ? savedMeta : item))
            .sort((a, b) => b.updatedAt - a.updatedAt),
        );
        void pushToCloudIfConnected({ ...nextNotebook, meta: savedMeta });
      } finally {
        setIsSaving(false);
      }
    },
    [pushToCloudIfConnected],
  );

  const updateActiveOutline = useCallback(
    async (outline: OutlineItem[]) => {
      const current = activeNotebookRef.current;
      if (!current) return;

      const now = Date.now();
      const nextNotebook: NotebookFull = {
        ...current,
        meta: {
          ...current.meta,
          updatedAt: now,
        },
        appState: {
          ...current.appState,
          tiqalOutline: outline,
        },
      };

      activeNotebookRef.current = nextNotebook;
      setActiveNotebook((prev) =>
        prev && prev.meta.id === nextNotebook.meta.id
          ? { ...prev, meta: nextNotebook.meta, appState: nextNotebook.appState }
          : prev,
      );

      setIsSaving(true);
      try {
        await markNotebookDirty(nextNotebook.meta.id);
        const savedMeta = await saveNotebook(nextNotebook);
        setLastSavedAt(savedMeta.updatedAt);
        setNotebooks((prev) =>
          prev
            .map((item) => (item.id === savedMeta.id ? savedMeta : item))
            .sort((a, b) => b.updatedAt - a.updatedAt),
        );
        void pushToCloudIfConnected({ ...nextNotebook, meta: savedMeta });
      } finally {
        setIsSaving(false);
      }
    },
    [pushToCloudIfConnected],
  );

  const renameExistingNotebook = useCallback(
    async (id: string, title: string, category?: NotebookCategory) => {
      const updatedMeta = await renameNotebook(id, title, category);
      if (!updatedMeta) return;

      await markNotebookDirty(id);
      setNotebooks((prev) =>
        prev
          .map((item) => (item.id === id ? updatedMeta : item))
          .sort((a, b) => b.updatedAt - a.updatedAt),
      );

      if (activeNotebookRef.current?.meta.id === id) {
        const updatedFull = { ...activeNotebookRef.current, meta: updatedMeta };
        activeNotebookRef.current = updatedFull;
        setActiveNotebook((prev) => (prev ? { ...prev, meta: updatedMeta } : prev));
        void pushToCloudIfConnected(updatedFull);
      }
    },
    [pushToCloudIfConnected],
  );

  const duplicateExistingNotebook = useCallback(
    async (id: string) => {
      await flushPendingSave();
      const copy = await duplicateNotebook(id);
      if (!copy) return null;

      await markNotebookDirty(copy.meta.id);
      const updatedList = await listNotebooks();
      setNotebooks(updatedList);
      void pushToCloudIfConnected(copy);
      return copy;
    },
    [flushPendingSave, pushToCloudIfConnected],
  );

  const deleteExistingNotebook = useCallback(
    async (id: string) => {
      await flushPendingSave();
      await deleteNotebook(id);
      await clearNotebookDirty(id);
      if (cloudUserRef.current) {
        void deleteNotebookFromCloud(id, cloudUserRef.current.id);
      }

      const { notebooks: list, activeNotebook: nextActive } =
        await ensureInitialNotebook();
      setNotebooks(list);

      if (activeNotebookRef.current?.meta.id === id) {
        lastSavedSceneVersionRef.current = computeVersionSignature({
          id: nextActive.meta.id,
          elements: nextActive.elements,
        });
        setHydrationGuard(1400);
        setActiveNotebook(nextActive);
        setLastSavedAt(nextActive.meta.updatedAt);
      }
    },
    [flushPendingSave],
  );

  const exportCurrentJson = useCallback(async () => {
    await flushPendingSave();
    const current = activeNotebookRef.current;
    if (!current) return;
    downloadNotebookJson(current);
  }, [flushPendingSave]);

  const importJsonFile = useCallback(
    async (file: File) => {
      await flushPendingSave();
      const text = await file.text();
      const imported = await importNotebookFromJson(text);
      await markNotebookDirty(imported.meta.id);
      const updatedList = await listNotebooks();
      setNotebooks(updatedList);
      lastSavedSceneVersionRef.current = computeVersionSignature({
        id: imported.meta.id,
        elements: imported.elements,
      });
      setHydrationGuard(1400);
      setActiveNotebook(imported);
      setLastSavedAt(imported.meta.updatedAt);
      void pushToCloudIfConnected(imported);
      return imported;
    },
    [flushPendingSave, pushToCloudIfConnected],
  );

  const restoreSnapshot = useCallback(
    async (snapshotNotebook: NotebookFull) => {
      const restored: NotebookFull = {
        ...snapshotNotebook,
        meta: {
          ...snapshotNotebook.meta,
          updatedAt: Date.now(),
        },
      };
      await markNotebookDirty(restored.meta.id);
      await saveNotebook(restored);
      setNotebooks(await listNotebooks());
      lastSavedSceneVersionRef.current = computeVersionSignature({
        id: restored.meta.id,
        elements: restored.elements,
      });
      activeNotebookRef.current = restored;
      setHydrationGuard(1000);
      setActiveNotebook(restored);
      setLastSavedAt(restored.meta.updatedAt);
      setRemoteRevision((v) => v + 1);
      await pushToCloudIfConnected(restored);
    },
    [pushToCloudIfConnected],
  );

  const syncNow = useCallback(async () => {
    const user = cloudUserRef.current;
    if (!isSupabaseConfigured || !user) return;
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('syncing');
    setSyncError(null);

    try {
      await flushPendingSave();
      await pullAndReconcileCloud(user.id, true);
      setNotebooks(await listNotebooks());
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Error de sincronización');
    }
  }, [flushPendingSave, pullAndReconcileCloud]);

  const signInCloud = useCallback(
    async (email: string, password: string) => {
      const { user, error } = await signInCloudUser(email, password);
      if (error || !user) {
        return { error: error || 'Credenciales inválidas' };
      }
      setCloudUser(user);
      cloudUserRef.current = user;
      await syncNow();
      return { error: null };
    },
    [syncNow],
  );

  const signOutCloud = useCallback(async () => {
    await signOutCloudUser();
    setCloudUser(null);
    cloudUserRef.current = null;
    setSyncStatus(isSupabaseConfigured ? 'idle' : 'local');
    setSyncError(null);
  }, []);

  return {
    notebooks,
    activeNotebook,
    isLoading,
    isSaving,
    lastSavedAt,
    cloudUser,
    syncStatus,
    syncError,
    remoteRevision,
    scheduleSceneSave,
    flushPendingSave,
    selectNotebook,
    createNewNotebook,
    updateActivePageFormat,
    updateActiveTemplateStyle,
    updateActiveOutline,
    renameExistingNotebook,
    duplicateExistingNotebook,
    deleteExistingNotebook,
    exportCurrentJson,
    importJsonFile,
    restoreSnapshot,
    signInCloud,
    signOutCloud,
    syncNow,
  };
}
