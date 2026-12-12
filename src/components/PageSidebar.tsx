import React, { useState } from 'react';
import {
  Check,
  FileText,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { resolvePageConfig } from '../templates/tiqalTemplate';
import type {
  PageDimensions,
  PageFormat,
  PageFrameInfo,
} from '../types/notebook';

interface PageSidebarProps {
  isOpen: boolean;
  pages: PageFrameInfo[];
  activePageId: string | null;
  pageFormat: PageFormat;
  customDimensions?: PageDimensions;
  thumbnails: Record<string, string>;
  onSelectPage: (frameId: string) => void;
  onAddPage: () => void;
  onRenamePage: (frameId: string, newTitle: string) => void;
  onDeletePage: (frameId: string) => void;
}

export const PageSidebar: React.FC<PageSidebarProps> = ({
  isOpen,
  pages,
  activePageId,
  pageFormat,
  customDimensions,
  thumbnails,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDeletePage,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  if (!isOpen) return null;

  const formatCfg = resolvePageConfig(pageFormat, customDimensions);

  const startRename = (page: PageFrameInfo, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(page.id);
    setDraftName(page.name);
  };

  const commitRename = (frameId: string) => {
    if (draftName.trim()) {
      onRenamePage(frameId, draftName.trim());
    }
    setEditingId(null);
  };

  return (
    <aside className="z-20 flex h-full w-[228px] shrink-0 flex-col border-r border-[#E2E8F0] bg-[#F8FAFC] select-none">
      {/* Header + Primary "+ Nueva Página" button */}
      <div className="border-b border-[#E2E8F0] bg-white p-3">
        <button
          type="button"
          onClick={onAddPage}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#078FF5] px-3 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#078FF5]/25 transition hover:bg-[#0572C4] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Nueva Página</span>
        </button>

        <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
          <span>
            {pages.length} {pages.length === 1 ? 'lámina' : 'láminas'}
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">
            {formatCfg.shortLabel}
          </span>
        </div>
      </div>

      {/* Scrollable Page Thumbnail List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 custom-scrollbar">
        {pages.map((page) => {
          const isActive = page.id === activePageId;
          const thumbSrc = thumbnails[page.id];
          const isEditing = editingId === page.id;

          return (
            <div
              key={page.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectPage(page.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPage(page.id);
                }
              }}
              className={`group relative rounded-xl border p-2 transition cursor-pointer ${
                isActive
                  ? 'border-[#078FF5] bg-white shadow-md shadow-[#078FF5]/10 ring-2 ring-[#078FF5]/20'
                  : 'border-slate-200 bg-white/85 hover:border-[#078FF5]/50 hover:bg-white hover:shadow-sm'
              }`}
            >
              {/* Thumbnail Canvas Preview matching exact page aspect ratio */}
              <div
                style={{
                  aspectRatio: `${page.width} / ${page.height}`,
                }}
                className="relative w-full overflow-hidden rounded-lg border border-slate-200/80 bg-white"
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={page.name}
                    draggable={false}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-slate-50 text-slate-400">
                    <FileText className="h-5 w-5 text-slate-300" />
                    <span className="text-[10px] font-medium">
                      Renderizando...
                    </span>
                  </div>
                )}

                {/* Floating Page Number Badge */}
                <span
                  className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold shadow-sm ${
                    isActive
                      ? 'bg-[#078FF5] text-white'
                      : 'bg-slate-900/75 text-white'
                  }`}
                >
                  {String(page.pageNumber).padStart(2, '0')}
                </span>

                {/* Quick Hover Actions */}
                {!isEditing && (
                  <div className="absolute right-1.5 top-1.5 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => startRename(page, e)}
                      title="Renombrar lámina"
                      className="flex h-6 w-6 items-center justify-center rounded-md bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-[#078FF5]"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (
                            window.confirm(
                              `¿Eliminar "${page.name}" y todos sus trazos?`,
                            )
                          ) {
                            onDeletePage(page.id);
                          }
                        }}
                        title="Eliminar página"
                        className="flex h-6 w-6 items-center justify-center rounded-md bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Page Footer Title / Inline Rename */}
              <div className="mt-2 px-0.5">
                {isEditing ? (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={draftName}
                      autoFocus
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(page.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="w-full rounded border border-[#078FF5] bg-white px-1.5 py-0.5 text-xs text-slate-800 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(page.id)}
                      className="rounded bg-[#078FF5] p-1 text-white"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded bg-slate-100 p-1 text-slate-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`truncate text-xs font-semibold ${
                        isActive ? 'text-[#078FF5]' : 'text-slate-700'
                      }`}
                    >
                      {page.name}
                    </span>
                    {isActive && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF9800]" />
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Subtle Engineering Footer */}
      <div className="border-t border-[#E2E8F0] bg-white px-3 py-2 text-[10px] text-slate-400">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-600">Plantilla TiQAL</span>
          <span className="font-mono">
            {formatCfg.width}×{formatCfg.height}
          </span>
        </div>
        <p className="mt-0.5 truncate text-[10px] text-slate-400">
          Frames bloqueados • Apple Pencil
        </p>
      </div>
    </aside>
  );
};
