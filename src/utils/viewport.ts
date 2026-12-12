import type {
  AppState,
  ExcalidrawImperativeAPI,
} from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

/**
 * Centers an Excalidraw Frame with Word-like crisp legibility (~95-100% zoom):
 * - Avoids shrinking A4 vertical pages down to 60% where text looks pixelated.
 * - Horizontally centers the paper between the left sidebar and right vertical toolbar.
 * - Vertically aligns near the top of the page (like Word) when taller than viewport,
 *   or centers vertically if the entire page fits comfortably at crisp scale.
 */
export function centerFrameReliably(
  api: ExcalidrawImperativeAPI,
  frameElement: ExcalidrawElement,
  _animate = false,
): void {
  const attempt = (retriesLeft: number) => {
    const state = api.getAppState();
    if ((state.width < 120 || state.height < 120) && retriesLeft > 0) {
      window.setTimeout(() => attempt(retriesLeft - 1), 60);
      return;
    }

    // Reserve breathing room for the right vertical toolbar (~68px) and side margins
    const rightToolbarReserve = state.width >= 768 ? 68 : 16;
    const usableWidth = Math.max(320, state.width - rightToolbarReserve);
    const fitWidthZoom = (usableWidth - 64) / frameElement.width;

    // Keep zoom crisp (100% when page width fits, down to 0.72 on narrow screens)
    const targetZoomValue = Math.min(
      1,
      Math.max(0.72, Math.round(fitWidthZoom * 20) / 20),
    );

    const scrollX =
      (usableWidth / targetZoomValue - frameElement.width) / 2 - frameElement.x;

    const scaledPageHeight = frameElement.height * targetZoomValue;
    const topMarginPx = 28;
    const scrollY =
      scaledPageHeight + topMarginPx * 2 <= state.height
        ? (state.height / targetZoomValue - frameElement.height) / 2 -
          frameElement.y
        : topMarginPx / targetZoomValue - frameElement.y;

    api.updateScene({
      appState: {
        scrollX,
        scrollY,
        zoom: {
          value: targetZoomValue as AppState['zoom']['value'],
        },
      },
    });
  };

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      attempt(8);
    });
  });
}
