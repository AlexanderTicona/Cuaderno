import React, { useEffect, useRef, useState } from 'react';
import { StickyNote } from 'lucide-react';
import {
  STICKY_NOTE_PRESETS,
  type StickyNoteColorPreset,
} from '../templates/tiqalTemplate';

interface StickyNoteDockProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  onInsertSticky: (preset: StickyNoteColorPreset) => void;
}

/**
 * Renders a native-feeling Sticky Note button positioned cleanly directly below
 * Excalidraw's right-hand vertical toolbar using safe bounding-box measurement
 * (never mutating Excalidraw's internal React DOM tree).
 */
export const StickyNoteDock: React.FC<StickyNoteDockProps> = ({
  containerRef,
  onInsertSticky,
}) => {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [lastPreset, setLastPreset] = useState<StickyNoteColorPreset>(
    STICKY_NOTE_PRESETS[0],
  );
  const [dockPos, setDockPos] = useState<{
    top: number | null;
    right: number;
  }>({ top: null, right: 16 });

  const dockRef = useRef<HTMLDivElement | null>(null);

  // Safely measure Excalidraw's right toolbar bottom edge to dock right beneath it
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const measure = () => {
      const excal = root.querySelector('.excalidraw');
      const isMobile = excal?.classList.contains('excalidraw--mobile');
      if (isMobile) {
        setDockPos({ top: null, right: 16 });
        return;
      }

      const toolbar = root.querySelector<HTMLElement>('.App-toolbar');
      if (!toolbar) {
        setDockPos({ top: null, right: 16 });
        return;
      }

      const containerRect = root.getBoundingClientRect();
      const toolbarRect = toolbar.getBoundingClientRect();

      if (toolbarRect.height > 40 && containerRect.height > 100) {
        const nextTop = Math.round(toolbarRect.bottom - containerRect.top + 8);
        const nextRight = Math.max(
          12,
          Math.round(
            containerRect.right -
              toolbarRect.right +
              (toolbarRect.width - 44) / 2,
          ),
        );
        // Keep button inside visible canvas if screen is short
        const clampedTop = Math.min(nextTop, Math.max(64, containerRect.height - 62));
        setDockPos((prev) =>
          prev.top === clampedTop && prev.right === nextRight
            ? prev
            : { top: clampedTop, right: nextRight },
        );
      }
    };

    const t1 = window.setTimeout(measure, 180);
    const t2 = window.setTimeout(measure, 700);
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    window.addEventListener('resize', measure);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [containerRef]);

  // Close color palette when clicking outside
  useEffect(() => {
    if (!paletteOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setPaletteOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [paletteOpen]);

  const handleSelectColor = (preset: StickyNoteColorPreset) => {
    setLastPreset(preset);
    setPaletteOpen(false);
    onInsertSticky(preset);
  };

  const positionStyle: React.CSSProperties =
    dockPos.top !== null
      ? { top: `${dockPos.top}px`, right: `${dockPos.right}px` }
      : { bottom: '76px', right: `${dockPos.right}px` };

  return (
    <div
      ref={dockRef}
      style={positionStyle}
      className="tiqal-sticky-dock pointer-events-auto absolute z-20"
    >
      {/* Main Sticky Note Button aligned with right vertical toolbar */}
      <button
        type="button"
        onClick={() => setPaletteOpen((v) => !v)}
        title="Insertar nota adhesiva (Post-it)"
        className={`group relative flex h-11 w-11 items-center justify-center rounded-[14px] border bg-white shadow-[0_8px_24px_-6px_rgba(15,23,42,0.12)] transition active:scale-95 ${
          paletteOpen
            ? 'border-[#078FF5] bg-[#EBF6FF] text-[#078FF5]'
            : 'border-[#E2E8F0] text-slate-700 hover:border-[#078FF5]/50 hover:bg-[#F8FAFC] hover:text-[#078FF5]'
        }`}
      >
        <StickyNote className="h-[19px] w-[19px]" />
        <span
          style={{
            backgroundColor: lastPreset.swatch,
            borderColor: lastPreset.strokeColor,
          }}
          className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full border"
        />
      </button>

      {/* Slide-out Color Palette opening to the LEFT of the right toolbar */}
      {paletteOpen && (
        <div className="absolute right-[calc(100%+10px)] top-1/2 -translate-y-1/2 z-50 flex items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3 py-2 shadow-xl">
          <span className="whitespace-nowrap text-[11px] font-bold text-slate-600">
            Nota:
          </span>
          <div className="flex items-center gap-1.5">
            {STICKY_NOTE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={`Insertar nota ${preset.label}`}
                onClick={() => handleSelectColor(preset)}
                style={{
                  backgroundColor: preset.backgroundColor,
                  borderColor: preset.strokeColor,
                }}
                className="h-7 w-7 rounded-lg border-2 shadow-sm transition hover:scale-110 active:scale-95"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
