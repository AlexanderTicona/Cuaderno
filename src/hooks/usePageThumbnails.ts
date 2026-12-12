import { useEffect, useRef, useState } from 'react';
import { exportToCanvas, getNonDeletedElements } from '@excalidraw/excalidraw';
import type { BinaryFiles } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { PageFrameInfo } from '../types/notebook';

interface UsePageThumbnailsParams {
  notebookId: string | undefined;
  pages: PageFrameInfo[];
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
  sceneVersion: number;
  enabled: boolean;
}

/**
 * Generates crisp, cached thumbnail previews for each Excalidraw Frame.
 * Re-renders only frames whose child elements actually changed, avoiding
 * unnecessary main-thread work while drawing smoothly with Apple Pencil.
 */
export function usePageThumbnails({
  notebookId,
  pages,
  elements,
  files,
  sceneVersion,
  enabled,
}: UsePageThumbnailsParams): Record<string, string> {
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const signaturesRef = useRef<Record<string, string>>({});
  const notebookIdRef = useRef<string | undefined>(notebookId);

  // Reset cache when switching notebooks
  useEffect(() => {
    if (notebookIdRef.current !== notebookId) {
      notebookIdRef.current = notebookId;
      signaturesRef.current = {};
      setThumbnails({});
    }
  }, [notebookId]);

  useEffect(() => {
    if (!enabled || pages.length === 0) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const nonDeleted = getNonDeletedElements(elements);
      const fileKeysCount = Object.keys(files).length;

      // Compute lightweight per-frame change signature
      const frameVersionMap = new Map<string, number>();
      for (const el of nonDeleted) {
        if (el.frameId) {
          frameVersionMap.set(
            el.frameId,
            (frameVersionMap.get(el.frameId) ?? 0) + el.version + el.versionNonce,
          );
        }
      }

      const updates: Record<string, string> = {};

      for (const page of pages) {
        if (cancelled) return;
        const childSig = frameVersionMap.get(page.id) ?? 0;
        const sig = `${page.frameElement.version}:${page.frameElement.versionNonce}:${childSig}:${fileKeysCount}`;

        if (signaturesRef.current[page.id] === sig) {
          continue;
        }

        try {
          const canvas = await exportToCanvas({
            elements: nonDeleted,
            files,
            exportingFrame: page.frameElement,
            exportPadding: 0,
            maxWidthOrHeight: 280,
            appState: {
              exportBackground: true,
              viewBackgroundColor: '#FFFFFF',
              theme: 'light',
              exportWithDarkMode: false,
            },
          });

          if (cancelled) return;
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          signaturesRef.current[page.id] = sig;
          updates[page.id] = dataUrl;
        } catch {
          // Ignore transient render error if scene is actively mutating
        }
      }

      if (!cancelled && Object.keys(updates).length > 0) {
        setThumbnails((prev) => ({ ...prev, ...updates }));
      }
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, pages, elements, files, sceneVersion]);

  return thumbnails;
}
