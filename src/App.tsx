import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSceneVersion } from '@excalidraw/excalidraw';
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
} from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { Crosshair, Loader2, Minimize2, Plus } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { centerFrameReliably } from './utils/viewport';
import { NotebookModal } from './components/NotebookModal';
import { PageSidebar } from './components/PageSidebar';
import { SyncModal } from './components/SyncModal';
import { TopBar } from './components/TopBar';
import { useNotebooks } from './hooks/useNotebooks';
import { usePageThumbnails } from './hooks/usePageThumbnails';
import { exportNotebookToPdf } from './services/pdfExport';
import { isPrivateAuthRequired } from './services/supabase';
import {
  appendNextTiqalPage,
  applySheetStyleToPages,
  extractPageFrames,
  extractPageSheetStyle,
  removePageFrame,
  renamePageFrame,
  resizeNotebookPages,
  resolvePageConfig,
  SHEET_TEMPLATES,
} from './templates/tiqalTemplate';
import type {
  OutlineItem,
  PageDimensions,
  PageFormat,
  SheetTemplateStyle,
} from './types/notebook';

export const App: React.FC = () => {
  const {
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
  } = useNotebooks();

  const excalidrawApiRef = useRef<ExcalidrawImperativeAPI | null>(null);

  // Live scene mirror for instant sidebar page listing and thumbnail rendering
  const [liveElements, setLiveElements] = useState<readonly ExcalidrawElement[]>([]);
  const [liveFiles, setLiveFiles] = useState<BinaryFiles>({});
  const [sceneVersion, setSceneVersion] = useState(0);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [presentationMode, setPresentationMode] = useState(false);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [notebookModalOpen, setNotebookModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Synchronize live mirror whenever active notebook changes or remote revision arrives
  useEffect(() => {
    if (!activeNotebook) return;
    setLiveElements(activeNotebook.elements);
    setLiveFiles(activeNotebook.files);
    setSceneVersion(getSceneVersion(activeNotebook.elements));
    const initialPages = extractPageFrames(activeNotebook.elements);
    setActivePageId(initialPages[0]?.id ?? null);
  }, [activeNotebook?.meta.id, remoteRevision]);

  const pages = useMemo(() => extractPageFrames(liveElements), [liveElements]);

  const activePageNumber = useMemo(() => {
    const idx = pages.findIndex((p) => p.id === activePageId);
    return idx >= 0 ? idx + 1 : 1;
  }, [pages, activePageId]);

  const activePageStyle = useMemo(
    () =>
      extractPageSheetStyle(
        liveElements,
        activePageId ?? pages[0]?.id ?? null,
        activeNotebook?.meta.defaultTemplateStyle,
      ),
    [liveElements, activePageId, pages, activeNotebook?.meta.defaultTemplateStyle],
  );

  const thumbnails = usePageThumbnails({
    notebookId: activeNotebook?.meta.id,
    pages,
    elements: liveElements,
    files: liveFiles,
    sceneVersion,
    enabled: sidebarOpen,
  });

  const handleApiReady = useCallback((api: ExcalidrawImperativeAPI) => {
    excalidrawApiRef.current = api;
  }, []);

  const handleSceneChange = useCallback(
    (
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles,
    ) => {
      // Never interrupt in-progress strokes, multi-point curved arrows, drags, or text editing
      const isInteracting = Boolean(
        appState.newElement ||
          appState.multiElement ||
          appState.selectedElementsAreBeingDragged ||
          appState.resizingElement ||
          appState.editingTextElement ||
          appState.editingLinearElement,
      );
      if (isInteracting) {
        return;
      }

      const nextVersion = getSceneVersion(elements);
      if (nextVersion !== sceneVersion) {
        setLiveElements(elements);
        setLiveFiles(files);
        setSceneVersion(nextVersion);
      }
      scheduleSceneSave(elements, appState, files);
    },
    [sceneVersion, scheduleSceneSave],
  );

  const handleSelectPage = useCallback((frameId: string) => {
    const api = excalidrawApiRef.current;
    if (!api) return;

    const frameEl = api
      .getSceneElements()
      .find((el) => el.id === frameId && el.type === 'frame');

    if (frameEl) {
      setActivePageId(frameId);
      centerFrameReliably(api, frameEl, true);

      if (window.innerWidth < 768) {
        setSidebarOpen(false);
      }
    }
  }, []);

  const handleCenterCurrentPage = useCallback(() => {
    const api = excalidrawApiRef.current;
    if (!api) return;

    const currentPages = extractPageFrames(api.getSceneElements());
    if (currentPages.length === 0) return;

    const target =
      currentPages.find((p) => p.id === activePageId) ?? currentPages[0];
    setActivePageId(target.id);
    centerFrameReliably(api, target.frameElement, true);
  }, [activePageId]);

  const handleCaptureCurrentView = useCallback(() => {
    const api = excalidrawApiRef.current;
    if (!api) {
      return { frameId: activePageId ?? pages[0]?.id ?? null };
    }
    const state = api.getAppState();
    return {
      frameId: activePageId ?? pages[0]?.id ?? null,
      viewport: {
        scrollX: state.scrollX,
        scrollY: state.scrollY,
        zoom: state.zoom.value,
      },
    };
  }, [activePageId, pages]);

  const handleSelectOutlineItem = useCallback(
    (item: OutlineItem) => {
      const api = excalidrawApiRef.current;
      if (!api) return;

      if (item.viewport) {
        api.updateScene({
          appState: {
            scrollX: item.viewport.scrollX,
            scrollY: item.viewport.scrollY,
            zoom: {
              value: item.viewport.zoom as AppState['zoom']['value'],
            },
          },
        });
        if (item.frameId) setActivePageId(item.frameId);
      } else if (item.frameId) {
        handleSelectPage(item.frameId);
      }

      if (window.innerWidth < 768) {
        setSidebarOpen(false);
      }
    },
    [handleSelectPage],
  );

  const handleToggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
    // Gently re-center active page once canvas width updates
    window.setTimeout(() => {
      const api = excalidrawApiRef.current;
      if (!api) return;
      const currentPages = extractPageFrames(api.getSceneElements());
      const target =
        currentPages.find((p) => p.id === activePageId) ?? currentPages[0];
      if (target) {
        centerFrameReliably(api, target.frameElement, true);
      }
    }, 120);
  }, [activePageId]);

  const handleTogglePresentation = useCallback(
    (next: boolean) => {
      setPresentationMode(next);
      window.setTimeout(() => {
        const api = excalidrawApiRef.current;
        if (!api) return;
        const currentPages = extractPageFrames(api.getSceneElements());
        const target =
          currentPages.find((p) => p.id === activePageId) ?? currentPages[0];
        if (target) {
          centerFrameReliably(api, target.frameElement, true);
        }
      }, 120);
    },
    [activePageId],
  );

  const handleChangePageFormat = useCallback(
    async (nextFormat: PageFormat, customDimensions?: PageDimensions) => {
      if (!activeNotebook) return;
      const api = excalidrawApiRef.current;
      if (!api) return;

      const currentElements = api.getSceneElements();
      const { elements: resizedElements, files: newTemplateFiles } =
        resizeNotebookPages(currentElements, nextFormat, customDimensions);

      api.addFiles(Object.values(newTemplateFiles));
      api.updateScene({ elements: resizedElements });

      const mergedFiles: BinaryFiles = {
        ...api.getFiles(),
        ...newTemplateFiles,
      };

      setLiveElements(resizedElements);
      setLiveFiles(mergedFiles);
      setSceneVersion(getSceneVersion(resizedElements));

      await updateActivePageFormat(
        nextFormat,
        customDimensions,
        resizedElements,
        api.getAppState(),
        mergedFiles,
      );

      // Re-center the currently active page with the new dimensions
      window.setTimeout(() => {
        const updatedPages = extractPageFrames(api.getSceneElements());
        const target =
          updatedPages.find((p) => p.id === activePageId) ?? updatedPages[0];
        if (target) {
          centerFrameReliably(api, target.frameElement, true);
        }
      }, 80);

      const cfg = resolvePageConfig(nextFormat, customDimensions);
      showToast(`Hoja actualizada a ${cfg.label} (${cfg.width}×${cfg.height} px)`);
    },
    [activeNotebook, activePageId, showToast, updateActivePageFormat],
  );

  const handleApplySheetStyle = useCallback(
    async (style: SheetTemplateStyle, scope: 'page' | 'all') => {
      if (!activeNotebook) return;
      const api = excalidrawApiRef.current;
      if (!api) return;

      const currentElements = api.getSceneElementsIncludingDeleted();
      const { elements: styledElements, files: newTemplateFiles } =
        applySheetStyleToPages({
          existingElements: currentElements,
          style,
          scope,
          targetFrameId: activePageId ?? pages[0]?.id ?? null,
        });

      api.addFiles(Object.values(newTemplateFiles));
      api.updateScene({ elements: styledElements });
      window.requestAnimationFrame(() => api.refresh());

      const mergedFiles: BinaryFiles = {
        ...api.getFiles(),
        ...newTemplateFiles,
      };

      setLiveElements(styledElements);
      setLiveFiles(mergedFiles);
      setSceneVersion(getSceneVersion(styledElements));

      await updateActiveTemplateStyle(
        style,
        scope === 'all',
        styledElements,
        api.getAppState(),
        mergedFiles,
      );

      const tplLabel =
        SHEET_TEMPLATES.find((t) => t.id === style.template)?.label ??
        style.template;
      showToast(
        scope === 'all'
          ? `Plantilla "${tplLabel}" aplicada a todo el cuaderno`
          : `Plantilla "${tplLabel}" aplicada a la hoja actual`,
      );
    },
    [
      activeNotebook,
      activePageId,
      pages,
      showToast,
      updateActiveTemplateStyle,
    ],
  );

  const handleAddPage = useCallback(() => {
    if (!activeNotebook) return;
    const api = excalidrawApiRef.current;
    if (!api) return;

    const currentElements = api.getSceneElements();
    const { newFrameId, elements: nextElements, files: templateFiles } =
      appendNextTiqalPage(
        currentElements,
        activeNotebook.meta.pageFormat,
        activeNotebook.meta.customDimensions,
        activePageStyle,
      );

    api.addFiles(Object.values(templateFiles));
    api.updateScene({ elements: nextElements });

    const mergedFiles: BinaryFiles = {
      ...api.getFiles(),
      ...templateFiles,
    };

    setLiveElements(nextElements);
    setLiveFiles(mergedFiles);
    setSceneVersion(getSceneVersion(nextElements));
    setActivePageId(newFrameId);
    scheduleSceneSave(nextElements, api.getAppState(), mergedFiles);

    // Smooth camera focus onto the newly created TiQAL page Frame
    window.requestAnimationFrame(() => {
      const createdFrame = api
        .getSceneElements()
        .find((el) => el.id === newFrameId);
      if (createdFrame) {
        centerFrameReliably(api, createdFrame, true);
      }
    });

    showToast(`Página ${pages.length + 1} creada con plantilla TiQAL`);
  }, [activeNotebook, activePageStyle, pages.length, scheduleSceneSave, showToast]);

  const handleRenamePage = useCallback(
    (frameId: string, newTitle: string) => {
      const api = excalidrawApiRef.current;
      if (!api) return;

      const updatedElements = renamePageFrame(
        api.getSceneElements(),
        frameId,
        newTitle,
      );
      api.updateScene({ elements: updatedElements });
      const files = api.getFiles();
      setLiveElements(updatedElements);
      setSceneVersion(getSceneVersion(updatedElements));
      scheduleSceneSave(updatedElements, api.getAppState(), files);
    },
    [scheduleSceneSave],
  );

  const handleDeletePage = useCallback(
    (frameId: string) => {
      const api = excalidrawApiRef.current;
      if (!api) return;

      const updatedElements = removePageFrame(api.getSceneElements(), frameId);
      api.updateScene({ elements: updatedElements });
      const files = api.getFiles();
      setLiveElements(updatedElements);
      setSceneVersion(getSceneVersion(updatedElements));
      scheduleSceneSave(updatedElements, api.getAppState(), files);

      const remaining = extractPageFrames(updatedElements);
      if (remaining.length > 0) {
        setActivePageId(remaining[0].id);
        centerFrameReliably(api, remaining[0].frameElement, true);
      }
      showToast('Página eliminada');
    },
    [scheduleSceneSave, showToast],
  );

  const handleExportPdf = useCallback(async () => {
    if (!activeNotebook || isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfProgress(null);

    try {
      const api = excalidrawApiRef.current;
      const elementsToExport = api ? api.getSceneElements() : liveElements;
      const filesToExport: BinaryFiles = {
        ...activeNotebook.files,
        ...(api ? api.getFiles() : liveFiles),
      };

      await exportNotebookToPdf({
        title: activeNotebook.meta.title,
        pageFormat: activeNotebook.meta.pageFormat,
        customDimensions: activeNotebook.meta.customDimensions,
        elements: elementsToExport,
        files: filesToExport,
        scale: 2,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });

      showToast('PDF multipágina exportado con éxito');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Error al exportar PDF multipágina',
      );
    } finally {
      setIsExportingPdf(false);
      setPdfProgress(null);
    }
  }, [activeNotebook, isExportingPdf, liveElements, liveFiles, showToast]);

  const handleImportJson = useCallback(
    async (file: File) => {
      try {
        const imported = await importJsonFile(file);
        showToast(`Cuaderno "${imported.meta.title}" importado`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Archivo JSON no reconocido',
        );
      }
    },
    [importJsonFile, showToast],
  );

  if (isLoading || !activeNotebook) {
    return (
      <div className="flex h-dvh w-screen flex-col items-center justify-center gap-3 bg-white text-slate-700">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#078FF5] text-white shadow-lg shadow-[#078FF5]/25">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <div className="text-center">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900">
            Cuaderno <span className="text-[#078FF5]">TiQAL</span>
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Cargando láminas técnicas desde IndexedDB...
          </p>
        </div>
      </div>
    );
  }

  // Optional Private Auth Gate when deployed publicly with VITE_REQUIRE_AUTH=true
  if (isPrivateAuthRequired && !cloudUser) {
    return <AuthGate onSignIn={signInCloud} />;
  }

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-white text-slate-900">
      {!presentationMode && (
        <TopBar
          activeNotebook={activeNotebook.meta}
          activePageNumber={activePageNumber}
          totalPages={Math.max(pages.length, 1)}
          activePageStyle={activePageStyle}
          sidebarOpen={sidebarOpen}
          isSaving={isSaving}
          isExportingPdf={isExportingPdf}
          pdfProgress={pdfProgress}
          syncStatus={syncStatus}
          onToggleSidebar={handleToggleSidebar}
          onOpenNotebooks={() => setNotebookModalOpen(true)}
          onChangePageFormat={(fmt, dims) => void handleChangePageFormat(fmt, dims)}
          onApplySheetStyle={(style, scope) =>
            void handleApplySheetStyle(style, scope)
          }
          onCenterPage={handleCenterCurrentPage}
          onEnterPresentation={() => handleTogglePresentation(true)}
          onAddPage={handleAddPage}
          onExportPdf={() => void handleExportPdf()}
          onExportJson={() => void exportCurrentJson()}
          onImportJson={(file) => void handleImportJson(file)}
          onOpenSync={() => setSyncModalOpen(true)}
        />
      )}

      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <PageSidebar
          isOpen={sidebarOpen && !presentationMode}
          pages={pages}
          activePageId={activePageId}
          pageFormat={activeNotebook.meta.pageFormat}
          customDimensions={activeNotebook.meta.customDimensions}
          thumbnails={thumbnails}
          outline={activeNotebook.appState.tiqalOutline ?? []}
          onSelectPage={handleSelectPage}
          onAddPage={handleAddPage}
          onRenamePage={handleRenamePage}
          onDeletePage={handleDeletePage}
          onUpdateOutline={(nextOutline) => void updateActiveOutline(nextOutline)}
          onSelectOutlineItem={handleSelectOutlineItem}
          onCaptureCurrentView={handleCaptureCurrentView}
        />

        <CanvasWorkspace
          notebook={activeNotebook}
          remoteRevision={remoteRevision}
          onApiReady={handleApiReady}
          onSceneChange={handleSceneChange}
          onVisiblePageChange={setActivePageId}
        />

        {/* Minimal Floating Exit Pill in Presentation / Focus Mode */}
        {presentationMode && (
          <div className="fixed left-16 top-3 z-40 flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 px-2 py-1 shadow-md backdrop-blur select-none">
            <button
              type="button"
              onClick={() => handleTogglePresentation(false)}
              title="Salir del modo presentación"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-[#078FF5]"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
            <div className="h-4 w-px bg-slate-200" />
            <span className="px-1.5 text-xs font-medium text-slate-500 tabular-nums">
              {activePageNumber} / {Math.max(pages.length, 1)}
            </span>
            <button
              type="button"
              onClick={handleCenterCurrentPage}
              title="Centrar hoja"
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-[#078FF5]"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleAddPage}
              title="Nueva página"
              className="rounded-lg p-1 text-[#078FF5] hover:bg-[#EBF6FF]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </main>

      {/* Modals */}
      <NotebookModal
        isOpen={notebookModalOpen}
        notebooks={notebooks}
        activeNotebookId={activeNotebook.meta.id}
        onClose={() => setNotebookModalOpen(false)}
        onSelect={(id) => void selectNotebook(id)}
        onCreate={async (params) => {
          await createNewNotebook(params);
          showToast(`Cuaderno "${params.title}" creado`);
        }}
        onRename={async (id, title, category) => {
          await renameExistingNotebook(id, title, category);
          showToast('Cuaderno actualizado');
        }}
        onDuplicate={async (id) => {
          const copy = await duplicateExistingNotebook(id);
          if (copy) showToast(`Duplicado como "${copy.meta.title}"`);
        }}
        onDelete={async (id) => {
          await deleteExistingNotebook(id);
          showToast('Cuaderno eliminado');
        }}
      />

      <SyncModal
        isOpen={syncModalOpen}
        activeNotebookId={activeNotebook.meta.id}
        cloudUser={cloudUser}
        syncStatus={syncStatus}
        syncError={syncError}
        lastSavedAt={lastSavedAt}
        onClose={() => setSyncModalOpen(false)}
        onSignIn={signInCloud}
        onSignOut={signOutCloud}
        onSyncNow={syncNow}
        onRestoreSnapshot={async (nb) => {
          await restoreSnapshot(nb);
          showToast('Copia de seguridad local restaurada');
        }}
      />

      {/* Minimalist Floating Notification Pill */}
      {toastMessage && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-[#FF9800]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default App;
