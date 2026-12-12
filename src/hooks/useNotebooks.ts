import { useCallback, useEffect, useRef, useState } from 'react';
import { getSceneVersion } from '@excalidraw/excalidraw';
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { User } from '@supabase/supabase-js';
import {
  cleanupOrphanedBinaryFiles,
  createNotebook,
  deleteNotebook,
  downloadNotebookJson,
  duplicateNotebook,
  ensureInitialNotebook,
  importNotebookFromJson,
  listNotebooks,
  loadNotebook,
  renameNotebook,
  saveNotebook,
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
import { extractPageFrames } from '../templates/tiqalTemplate';
import type {
  NotebookCategory,
  NotebookFull,
  NotebookMeta,
  PageDimensions,
  PageFormat,
  PersistedAppState,
  SyncStatus,
} from '../types/notebook';

function pickPersistedAppState(appState: AppState): PersistedAppState {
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
  const lastSavedSignatureRef = useRef<string>('');
  const localSaveTimerRef = useRef<number | null>(null);
  const cloudPushTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<NotebookFull | null>(null);
  const cloudUserRef = useRef<User | null>(null);
  const isPushingCloudRef = useRef(false);

  useEffect(() => {
    activeNotebookRef.current = activeNotebook;
  }, [activeNotebook]);

  useEffect(() => {
    cloudUserRef.current = cloudUser;
  }, [cloudUser]);

  // Initial boot: load local IndexedDB immediately (zero cloud requirement)
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const { notebooks: list, activeNotebook: active } =
          await ensureInitialNotebook();
        if (cancelled) return;

        setNotebooks(list);
        setActiveNotebook(active);
        setLastSavedAt(active.meta.updatedAt);
        lastSavedSignatureRef.current = `${active.meta.id}:${getSceneVersion(active.elements)}:${Object.keys(active.files).length}`;

        if (isSupabaseConfigured) {
          const user = await getCurrentCloudUser();
          if (!cancelled && user) {
            setCloudUser(user);
            setSyncStatus('synced');
          }
        }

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
  }, []);

  const applyRemoteNotebookUpdate = useCallback(async (remoteNb: NotebookFull) => {
    const localList = await listNotebooks();
    const existing = localList.find((item) => item.id === remoteNb.meta.id);
    if (existing && existing.updatedAt >= remoteNb.meta.updatedAt) {
      return;
    }

    await saveNotebook(remoteNb);
    const updatedList = await listNotebooks();
    setNotebooks(updatedList);

    if (activeNotebookRef.current?.meta.id === remoteNb.meta.id) {
      // Prevent echo-loop when Excalidraw fires onChange after applying remote elements
      lastSavedSignatureRef.current = `${remoteNb.meta.id}:${getSceneVersion(remoteNb.elements)}:${Object.keys(remoteNb.files).length}`;
      activeNotebookRef.current = remoteNb;
      setActiveNotebook(remoteNb);
      setLastSavedAt(remoteNb.meta.updatedAt);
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
        // Only download notebooks that are genuinely newer on the server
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

      void pushToCloudIfConnected({ ...draft, meta: updatedMeta });
    } finally {
      setIsSaving(false);
    }
  }, [pushToCloudIfConnected]);

  // Ensure pending edits flush on tab close/backgrounding (crucial on iPadOS Safari)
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

      const sceneVer = getSceneVersion(elements);
      const fileCount = Object.keys(files).length;
      const signature = `${current.meta.id}:${sceneVer}:${fileCount}`;

      if (signature === lastSavedSignatureRef.current) {
        return;
      }

      lastSavedSignatureRef.current = signature;
      const now = Date.now();
      const pageCount = Math.max(extractPageFrames(elements).length, 1);

      const draft: NotebookFull = {
        meta: {
          ...current.meta,
          pageCount,
          updatedAt: now,
        },
        elements,
        appState: pickPersistedAppState(appState),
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
      lastSavedSignatureRef.current = `${loaded.meta.id}:${getSceneVersion(loaded.elements)}:${Object.keys(loaded.files).length}`;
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
    }) => {
      await flushPendingSave();
      const created = await createNotebook(params);
      const updatedList = await listNotebooks();
      setNotebooks(updatedList);
      lastSavedSignatureRef.current = `${created.meta.id}:${getSceneVersion(created.elements)}:${Object.keys(created.files).length}`;
      setActiveNotebook(created);
      setLastSavedAt(created.meta.updatedAt);
      void pushToCloudIfConnected(created);
      return created;
    },
    [flushPendingSave, pushToCloudIfConnected],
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
        appState: pickPersistedAppState(appState),
        files,
      };

      activeNotebookRef.current = nextNotebook;
      lastSavedSignatureRef.current = `${nextNotebook.meta.id}:${getSceneVersion(elements)}:${Object.keys(files).length}`;
      setActiveNotebook((prev) =>
        prev && prev.meta.id === nextNotebook.meta.id
          ? { ...prev, meta: nextNotebook.meta, files }
          : prev,
      );

      setIsSaving(true);
      try {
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
      if (cloudUserRef.current) {
        void deleteNotebookFromCloud(id, cloudUserRef.current.id);
      }

      const { notebooks: list, activeNotebook: nextActive } =
        await ensureInitialNotebook();
      setNotebooks(list);

      if (activeNotebookRef.current?.meta.id === id) {
        lastSavedSignatureRef.current = `${nextActive.meta.id}:${getSceneVersion(nextActive.elements)}:${Object.keys(nextActive.files).length}`;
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
      const updatedList = await listNotebooks();
      setNotebooks(updatedList);
      lastSavedSignatureRef.current = `${imported.meta.id}:${getSceneVersion(imported.elements)}:${Object.keys(imported.files).length}`;
      setActiveNotebook(imported);
      setLastSavedAt(imported.meta.updatedAt);
      void pushToCloudIfConnected(imported);
      return imported;
    },
    [flushPendingSave, pushToCloudIfConnected],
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

      // 1. Pull remote notebooks and merge newest changes locally
      const remoteList = await pullNotebooksFromCloud(user.id);
      const localList = await listNotebooks();
      const localMap = new Map(localList.map((n) => [n.id, n]));

      for (const remoteNb of remoteList) {
        const localMeta = localMap.get(remoteNb.meta.id);
        if (!localMeta || remoteNb.meta.updatedAt > localMeta.updatedAt) {
          await saveNotebook(remoteNb);
          if (activeNotebookRef.current?.meta.id === remoteNb.meta.id) {
            lastSavedSignatureRef.current = `${remoteNb.meta.id}:${getSceneVersion(remoteNb.elements)}:${Object.keys(remoteNb.files).length}`;
            activeNotebookRef.current = remoteNb;
            setActiveNotebook(remoteNb);
            setLastSavedAt(remoteNb.meta.updatedAt);
            setRemoteRevision((v) => v + 1);
          }
        }
      }

      // If this device only has an untouched empty starter notebook while the cloud
      // already has notebooks, automatically switch to the newest cloud notebook
      // instead of creating duplicate empty copies on new devices.
      const currentActive = activeNotebookRef.current;
      if (
        remoteList.length > 0 &&
        currentActive &&
        !hasUserDrawings(currentActive.elements) &&
        !remoteList.some((r) => r.meta.id === currentActive.meta.id)
      ) {
        const newestRemote = remoteList[0];
        await deleteNotebook(currentActive.meta.id);
        await setActiveNotebookId(newestRemote.meta.id);
        lastSavedSignatureRef.current = `${newestRemote.meta.id}:${getSceneVersion(newestRemote.elements)}:${Object.keys(newestRemote.files).length}`;
        activeNotebookRef.current = newestRemote;
        setActiveNotebook(newestRemote);
        setLastSavedAt(newestRemote.meta.updatedAt);
        setRemoteRevision((v) => v + 1);
      }

      // 2. Push local notebooks that are newer than cloud
      const remoteMap = new Map(remoteList.map((n) => [n.meta.id, n.meta]));
      const mergedLocalList = await listNotebooks();
      for (const localMeta of mergedLocalList) {
        const remoteMeta = remoteMap.get(localMeta.id);
        if (!remoteMeta || localMeta.updatedAt > remoteMeta.updatedAt) {
          const full = await loadNotebook(localMeta.id);
          if (full) {
            await pushNotebookToCloud(full, user.id);
          }
        }
      }

      setNotebooks(await listNotebooks());
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Error de sincronización');
    }
  }, [flushPendingSave]);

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

  // Auto-pull latest notebooks whenever an authenticated cloud session boots
  const hasAutoSyncedRef = useRef(false);
  useEffect(() => {
    if (!cloudUser || hasAutoSyncedRef.current) return;
    hasAutoSyncedRef.current = true;
    void syncNow();
  }, [cloudUser, syncNow]);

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
    renameExistingNotebook,
    duplicateExistingNotebook,
    deleteExistingNotebook,
    exportCurrentJson,
    importJsonFile,
    signInCloud,
    signOutCloud,
    syncNow,
  };
}
