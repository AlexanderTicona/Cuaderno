import React, { useCallback, useEffect, useRef } from 'react';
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
  type StickyNoteColorPreset,
} from '../templates/tiqalTemplate';
import type { NotebookFull } from '../types/notebook';
import { StickyNoteDock } from './StickyNoteDock';
import { centerFrameReliably } from '../utils/viewport';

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
  onInsertStickyNote: (preset: StickyNoteColorPreset) => void;
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  notebook,
  remoteRevision,
  onApiReady,
  onSceneChange,
  onVisiblePageChange,
  onInsertStickyNote,
}) => {
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedNotebookIdRef = useRef<string | null>(null);
  const lastRemoteRevRef = useRef(remoteRevision);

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

  // Apply remote Supabase Realtime updates smoothly without unmounting Excalidraw
  useEffect(() => {
    if (remoteRevision === lastRemoteRevRef.current) return;
    lastRemoteRevRef.current = remoteRevision;

    const api = apiRef.current;
    if (!api) return;

    api.addFiles(Object.values(notebook.files));
    api.updateScene({
      elements: notebook.elements,
    });
  }, [remoteRevision, notebook]);

  const handleApiMount = useCallback(
    (api: ExcalidrawImperativeAPI) => {
      apiRef.current = api;
      onApiReady(api);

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
          // Slight delay ensures Excalidraw finished reading initialData + container size
          window.setTimeout(() => {
            centerFrameReliably(api, pages[0].frameElement, false);
          }, 90);
        }
      }
    },
    [notebook.meta.id, notebook.elements, notebook.files, onApiReady, onVisiblePageChange],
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

  const initialDefaults = getDefaultAppState();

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
        initialData={{
          elements: notebook.elements,
          appState: {
            ...initialDefaults,
            ...notebook.appState,
            theme: THEME.LIGHT,
            viewBackgroundColor:
              notebook.appState.viewBackgroundColor || TIQAL_COLORS.canvasBg,
          },
          files: notebook.files,
        }}
        onChange={(elements, appState, files) => {
          onSceneChange(elements, appState, files);
        }}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: true,
            clearCanvas: false,
            loadScene: false,
            saveAsImage: true,
            saveToActiveFile: false,
            toggleTheme: false,
            export: false,
          },
        }}
      />

      <StickyNoteDock
        containerRef={containerRef}
        onInsertSticky={onInsertStickyNote}
      />
    </div>
  );
};
