import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Excalidraw, THEME } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
} from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import {
  extractPageFrames,
  getDefaultAppState,
  TIQAL_COLORS,
} from '../templates/tiqalTemplate';
import type { NotebookFull } from '../types/notebook';
import { centerFrameReliably } from '../utils/viewport';

const EXCALIDRAW_UI_OPTIONS = {
  canvasActions: {
    changeViewBackgroundColor: true,
    clearCanvas: false,
    loadScene: false,
    saveAsImage: true,
    saveToActiveFile: false,
    toggleTheme: false,
    export: false,
  },
} as const;

interface CanvasWorkspaceProps {
  notebook: NotebookFull;
  remoteRevision: number;
  onApiReady: (api: ExcalidrawImperativeAPI) => void;
  onSceneChange: (
    elements: readonly ExcalidrawElement[],
    appState: AppState,
    files: BinaryFiles,
  ) => void;
  onVisiblePageChange: (frameId: string) => void;
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  notebook,
  remoteRevision,
  onApiReady,
  onSceneChange,
  onVisiblePageChange,
}) => {
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedNotebookIdRef = useRef<string | null>(null);
  const lastRemoteRevRef = useRef(remoteRevision);
  const pendingRemoteNotebookRef = useRef<NotebookFull | null>(null);

  // Prevent iPadOS Safari page bounce / accidental native zoom gestures
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const preventSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener('gesturestart', preventSafariGesture, { passive: false });
    el.addEventListener('gesturechange', preventSafariGesture, { passive: false });
    el.addEventListener('gestureend', preventSafariGesture, { passive: false });

    return () => {
      el.removeEventListener('gesturestart', preventSafariGesture);
      el.removeEventListener('gesturechange', preventSafariGesture);
      el.removeEventListener('gestureend', preventSafariGesture);
    };
  }, []);

  const applyNotebookToCanvas = useCallback((nb: NotebookFull) => {
    const api = apiRef.current;
    if (!api) return;

    const state = api.getAppState();
    const isBusy = Boolean(
      state.newElement ||
        state.multiElement ||
        state.selectedElementsAreBeingDragged ||
        state.resizingElement ||
        state.editingTextElement ||
        state.editingLinearElement,
    );

    if (isBusy) {
      pendingRemoteNotebookRef.current = nb;
      return;
    }

    pendingRemoteNotebookRef.current = null;
    const incomingFiles = Object.values(nb.files);
    if (incomingFiles.length > 0) {
      api.addFiles(incomingFiles);
    }
    api.updateScene({
      elements: nb.elements,
    });
    window.requestAnimationFrame(() => {
      api.refresh();
    });
  }, []);

  // Apply remote Supabase Realtime/Sync updates smoothly without interrupting drawing
  useEffect(() => {
    if (remoteRevision === lastRemoteRevRef.current) return;
    lastRemoteRevRef.current = remoteRevision;
    applyNotebookToCanvas(notebook);
  }, [remoteRevision, notebook, applyNotebookToCanvas]);

  // Flush any deferred remote update as soon as user finishes their active stroke
  const handleExcalidrawChange = useCallback(
    (
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles,
    ) => {
      onSceneChange(elements, appState, files);

      if (
        pendingRemoteNotebookRef.current &&
        !appState.newElement &&
        !appState.multiElement &&
        !appState.selectedElementsAreBeingDragged &&
        !appState.resizingElement &&
        !appState.editingTextElement &&
        !appState.editingLinearElement
      ) {
        const queued = pendingRemoteNotebookRef.current;
        pendingRemoteNotebookRef.current = null;
        window.setTimeout(() => {
          applyNotebookToCanvas(queued);
        }, 50);
      }
    },
    [onSceneChange, applyNotebookToCanvas],
  );

  const handleApiMount = useCallback(
    (api: ExcalidrawImperativeAPI) => {
      apiRef.current = api;
      onApiReady(api);

      // Hide Excalidraw's external gray "Página 1" frame label & duplicate outline
      // so each sheet looks like a pure crisp Goodnotes page
      api.updateFrameRendering({
        enabled: true,
        clip: true,
        name: false,
        outline: false,
      });

      // Register official TiQAL brand assets, millimeter grid & stored images immediately
      const filesList = Object.values(notebook.files);
      if (filesList.length > 0) {
        api.addFiles(filesList);
      }

      // Always center Page 1 cleanly inside the paper workspace upon opening a notebook
      if (lastFocusedNotebookIdRef.current !== notebook.meta.id) {
        lastFocusedNotebookIdRef.current = notebook.meta.id;
        const pages = extractPageFrames(notebook.elements);
        if (pages.length > 0) {
          onVisiblePageChange(pages[0].id);
          window.setTimeout(() => {
            centerFrameReliably(api, pages[0].frameElement, false);
          }, 90);
        }
      }
    },
    [notebook.meta.id, onApiReady, onVisiblePageChange],
  );

  // Detect which page Frame is closest to viewport center while scrolling/panning
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;

    const unsubscribe = api.onScrollChange((scrollX, scrollY, zoom) => {
      const appState = api.getAppState();
      const elements = api.getSceneElements();
      const pages = extractPageFrames(elements);
      if (pages.length === 0) return;

      const centerSceneY = -scrollY + appState.height / (2 * zoom.value);
      const centerSceneX = -scrollX + appState.width / (2 * zoom.value);

      let closest = pages[0];
      let minDist = Infinity;

      for (const page of pages) {
        const pageCenterY = page.y + page.height / 2;
        const pageCenterX = page.x + page.width / 2;
        const dist =
          Math.abs(pageCenterY - centerSceneY) +
          Math.abs(pageCenterX - centerSceneX) * 0.25;
        if (dist < minDist) {
          minDist = dist;
          closest = page;
        }
      }

      onVisiblePageChange(closest.id);
    });

    return () => {
      unsubscribe();
    };
  }, [onVisiblePageChange]);

  // Keep initialData referentially stable per notebook so Excalidraw never re-renders mid-stroke
  const stableInitialData = useMemo(() => {
    const initialDefaults = getDefaultAppState();
    return {
      elements: notebook.elements,
      appState: {
        ...initialDefaults,
        ...notebook.appState,
        theme: THEME.LIGHT,
        viewBackgroundColor:
          notebook.appState.viewBackgroundColor || TIQAL_COLORS.canvasBg,
        frameRendering: {
          enabled: true,
          clip: true,
          name: false,
          outline: false,
        },
      },
      files: notebook.files,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebook.meta.id]);

  return (
    <div
      ref={containerRef}
      className="tiqal-canvas-wrapper relative h-full w-full flex-1 overflow-hidden bg-[#F1F5F9] touch-none select-none overscroll-none"
    >
      <Excalidraw
        key={notebook.meta.id}
        excalidrawAPI={handleApiMount}
        theme={THEME.LIGHT}
        langCode="es-ES"
        name={notebook.meta.title}
        initialData={stableInitialData}
        onChange={handleExcalidrawChange}
        UIOptions={EXCALIDRAW_UI_OPTIONS}
      />
    </div>
  );
};
