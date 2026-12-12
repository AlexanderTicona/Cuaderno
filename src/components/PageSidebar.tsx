import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  ListTree,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { resolvePageConfig } from '../templates/tiqalTemplate';
import type {
  OutlineItem,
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
  outline: OutlineItem[];
  onSelectPage: (frameId: string) => void;
  onAddPage: () => void;
  onRenamePage: (frameId: string, newTitle: string) => void;
  onDeletePage: (frameId: string) => void;
  onUpdateOutline: (nextOutline: OutlineItem[]) => void;
  onSelectOutlineItem: (item: OutlineItem) => void;
  onCaptureCurrentView: () => {
    frameId: string | null;
    viewport?: { scrollX: number; scrollY: number; zoom: number };
  };
}

function makeOutlineId(): string {
  return `out-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Computes hierarchical numbering matching:
 * Level 0 -> "1", "2", "3"
 * Level 1 -> "2.1", "2.2"
 * Level 2 -> "A", "B", "C"
 */
function computeOutlineRows(items: OutlineItem[]) {
  let l0 = 0;
  let l1 = 0;
  let l2 = 0;
  let collapsedAtLevel: number | null = null;

  return items.map((item, index) => {
    if (item.level === 0) {
      l0 += 1;
      l1 = 0;
      l2 = 0;
    } else if (item.level === 1) {
      if (l0 === 0) l0 = 1;
      l1 += 1;
      l2 = 0;
    } else {
      l2 += 1;
    }

    const label =
      item.level === 0
        ? `${l0}`
        : item.level === 1
          ? `${l0}.${l1}`
          : String.fromCharCode(64 + ((l2 - 1) % 26) + 1);

    const hasChildren =
      index + 1 < items.length && items[index + 1].level > item.level;

    // Visibility check against any collapsed ancestor
    let hidden = false;
    if (collapsedAtLevel !== null) {
      if (item.level > collapsedAtLevel) {
        hidden = true;
      } else {
        collapsedAtLevel = null;
      }
    }
    if (!hidden && hasChildren && item.collapsed) {
      collapsedAtLevel = item.level;
    }

    return {
      item,
      index,
      label,
      hasChildren,
      hidden,
    };
  });
}

export const PageSidebar: React.FC<PageSidebarProps> = ({
  isOpen,
  pages,
  activePageId,
  pageFormat,
  customDimensions,
  thumbnails,
  outline,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDeletePage,
  onUpdateOutline,
  onSelectOutlineItem,
  onCaptureCurrentView,
}) => {
  const [activeTab, setActiveTab] = useState<'pages' | 'outline'>('pages');

  // Page rename state
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draftPageName, setDraftPageName] = useState('');

  // Outline state
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [editingOutlineId, setEditingOutlineId] = useState<string | null>(null);
  const [draftOutlineTitle, setDraftOutlineTitle] = useState('');
  const [activeOutlineId, setActiveOutlineId] = useState<string | null>(null);

  const computedOutline = useMemo(() => computeOutlineRows(outline), [outline]);

  if (!isOpen) return null;

  const formatCfg = resolvePageConfig(pageFormat, customDimensions);

  const startRenamePage = (page: PageFrameInfo, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPageId(page.id);
    setDraftPageName(page.name);
  };

  const commitRenamePage = (frameId: string) => {
    if (draftPageName.trim()) {
      onRenamePage(frameId, draftPageName.trim());
    }
    setEditingPageId(null);
  };

  // --- Outline Actions ---
  const handleAddRootTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTopicTitle.trim() || `Parte ${outline.filter((i) => i.level === 0).length + 1}`;
    const view = onCaptureCurrentView();
    const created: OutlineItem = {
      id: makeOutlineId(),
      title,
      level: 0,
      frameId: view.frameId,
      viewport: view.viewport,
    };
    onUpdateOutline([...outline, created]);
    setNewTopicTitle('');
    setActiveOutlineId(created.id);
  };

  const handleAddChildItem = (parentIndex: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const parent = outline[parentIndex];
    if (!parent) return;
    const childLevel = Math.min(2, parent.level + 1) as 0 | 1 | 2;
    const view = onCaptureCurrentView();

    // Insert right after parent's existing descendants
    let insertAt = parentIndex + 1;
    while (insertAt < outline.length && outline[insertAt].level > parent.level) {
      insertAt += 1;
    }

    const newItem: OutlineItem = {
      id: makeOutlineId(),
      title: childLevel === 1 ? 'Subtema' : 'Detalle',
      level: childLevel,
      frameId: view.frameId,
      viewport: view.viewport,
    };

    const next = [...outline];
    // Expand parent if collapsed
    if (next[parentIndex].collapsed) {
      next[parentIndex] = { ...next[parentIndex], collapsed: false };
    }
    next.splice(insertAt, 0, newItem);
    onUpdateOutline(next);
    setActiveOutlineId(newItem.id);
    setEditingOutlineId(newItem.id);
    setDraftOutlineTitle(newItem.title);
  };

  const handleShiftLevel = (index: number, delta: -1 | 1, e: React.MouseEvent) => {
    e.stopPropagation();
    const item = outline[index];
    if (!item) return;
    const nextLevel = Math.max(0, Math.min(2, item.level + delta)) as 0 | 1 | 2;
    if (nextLevel === item.level) return;
    const next = outline.map((it, i) =>
      i === index ? { ...it, level: nextLevel } : it,
    );
    onUpdateOutline(next);
  };

  const handleMoveItem = (index: number, delta: -1 | 1, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = index + delta;
    if (target < 0 || target >= outline.length) return;
    const next = [...outline];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onUpdateOutline(next);
  };

  const handleToggleCollapse = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = outline.map((it, i) =>
      i === index ? { ...it, collapsed: !it.collapsed } : it,
    );
    onUpdateOutline(next);
  };

  const handleRelinkToCurrentView = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const view = onCaptureCurrentView();
    const next = outline.map((it, i) =>
      i === index
        ? { ...it, frameId: view.frameId, viewport: view.viewport }
        : it,
    );
    onUpdateOutline(next);
  };

  const handleCommitOutlineRename = (id: string) => {
    const trimmed = draftOutlineTitle.trim();
    if (trimmed) {
      onUpdateOutline(
        outline.map((it) => (it.id === id ? { ...it, title: trimmed } : it)),
      );
    }
    setEditingOutlineId(null);
  };

  const handleDeleteOutlineItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateOutline(outline.filter((it) => it.id !== id));
    if (activeOutlineId === id) setActiveOutlineId(null);
  };

  return (
    <aside className="z-20 flex h-full w-[212px] shrink-0 flex-col border-r border-slate-200/80 bg-[#F8FAFC] select-none">
      {/* Sleek 2-Tab Switcher: Páginas | Índice */}
      <div className="p-2.5 pb-2 space-y-2 border-b border-slate-200/70 bg-white">
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('pages')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
              activeTab === 'pages'
                ? 'bg-white text-[#078FF5] shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="h-3 w-3" />
            <span>Páginas</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('outline')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
              activeTab === 'outline'
                ? 'bg-white text-[#078FF5] shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <ListTree className="h-3 w-3" />
            <span>Índice</span>
            {outline.length > 0 && (
              <span className="rounded-full bg-[#EBF6FF] px-1.5 text-[9px] text-[#078FF5]">
                {outline.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'pages' ? (
          <button
            type="button"
            onClick={onAddPage}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#078FF5] px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-[#078FF5]/20 transition hover:bg-[#0572C4] active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Nueva Página</span>
          </button>
        ) : (
          <form onSubmit={handleAddRootTopic} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder="Nuevo tema..."
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-[#078FF5] focus:bg-white"
            />
            <button
              type="submit"
              title="Agregar tema vinculado a tu vista actual"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#078FF5] text-white transition hover:bg-[#0572C4]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
            </button>
          </form>
        )}
      </div>

      {/* Body Content */}
      {activeTab === 'pages' ? (
        <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5 custom-scrollbar">
          {pages.map((page) => {
            const isActive = page.id === activePageId;
            const thumbSrc = thumbnails[page.id];
            const isEditing = editingPageId === page.id;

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
                className={`group relative rounded-xl p-1.5 transition cursor-pointer ${
                  isActive
                    ? 'bg-white shadow-sm ring-2 ring-[#078FF5]'
                    : 'bg-white/60 hover:bg-white ring-1 ring-slate-200/80 hover:ring-slate-300'
                }`}
              >
                <div
                  style={{
                    aspectRatio: `${page.width} / ${page.height}`,
                  }}
                  className="relative w-full overflow-hidden rounded-lg bg-white"
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={page.name}
                      draggable={false}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-50 text-slate-300">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}

                  <span
                    className={`absolute left-1 top-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      isActive
                        ? 'bg-[#078FF5] text-white'
                        : 'bg-slate-800/65 text-white'
                    }`}
                  >
                    {String(page.pageNumber).padStart(2, '0')}
                  </span>

                  {!isEditing && (
                    <div className="absolute right-1 top-1 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => startRenamePage(page, e)}
                        title="Renombrar lámina"
                        className="flex h-5 w-5 items-center justify-center rounded bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-[#078FF5]"
                      >
                        <Pencil className="h-2.5 w-2.5" />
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
                          className="flex h-5 w-5 items-center justify-center rounded bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-red-600"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-1.5 px-0.5">
                  {isEditing ? (
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={draftPageName}
                        autoFocus
                        onChange={(e) => setDraftPageName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRenamePage(page.id);
                          if (e.key === 'Escape') setEditingPageId(null);
                        }}
                        className="w-full rounded border border-[#078FF5] bg-white px-1.5 py-0.5 text-[11px] text-slate-800 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRenamePage(page.id)}
                        className="rounded bg-[#078FF5] p-0.5 text-white"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPageId(null)}
                        className="rounded bg-slate-100 p-0.5 text-slate-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`truncate text-[11px] font-medium ${
                          isActive
                            ? 'font-semibold text-[#078FF5]'
                            : 'text-slate-600'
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
      ) : (
        /* Hierarchical Outline (Índice: 1 -> 2.1 -> A) */
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1 custom-scrollbar">
          {computedOutline.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300/90 bg-white/80 p-3.5 text-center space-y-1.5">
              <ListTree className="mx-auto h-5 w-5 text-[#078FF5]/70" />
              <p className="text-[11px] font-semibold text-slate-700">
                Índice sin páginas
              </p>
              <p className="text-[10px] leading-relaxed text-slate-500">
                Crea temas (<b>1</b>), subtemas (<b>2.1</b>) y apartados (<b>A</b>).
                Cada ítem guarda tu vista actual para saltar al instante.
              </p>
            </div>
          ) : (
            computedOutline
              .filter((row) => !row.hidden)
              .map(({ item, index, label, hasChildren }) => {
                const isEditing = editingOutlineId === item.id;
                const isSelected = activeOutlineId === item.id;
                const indentClass =
                  item.level === 0
                    ? 'pl-1.5'
                    : item.level === 1
                      ? 'pl-4'
                      : 'pl-7';

                const badgeClass =
                  item.level === 0
                    ? 'text-[#078FF5] font-extrabold'
                    : item.level === 1
                      ? 'text-slate-700 font-bold'
                      : 'text-[#FF9800] font-bold';

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!isEditing) {
                        setActiveOutlineId(item.id);
                        onSelectOutlineItem(item);
                      }
                    }}
                    className={`group rounded-lg py-1.5 pr-1.5 transition cursor-pointer ${indentClass} ${
                      isSelected
                        ? 'bg-[#EBF6FF] ring-1 ring-[#078FF5]/30'
                        : 'hover:bg-white'
                    }`}
                  >
                    {isEditing ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className={`text-[11px] ${badgeClass}`}>
                          {label}
                        </span>
                        <input
                          type="text"
                          value={draftOutlineTitle}
                          autoFocus
                          onChange={(e) => setDraftOutlineTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter')
                              handleCommitOutlineRename(item.id);
                            if (e.key === 'Escape') setEditingOutlineId(null);
                          }}
                          className="min-w-0 flex-1 rounded border border-[#078FF5] bg-white px-1.5 py-0.5 text-[11px] text-slate-800 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCommitOutlineRename(item.id)}
                          className="rounded bg-[#078FF5] p-0.5 text-white"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start gap-1">
                          {hasChildren ? (
                            <button
                              type="button"
                              onClick={(e) => handleToggleCollapse(index, e)}
                              className="mt-0.5 shrink-0 text-slate-400 hover:text-slate-700"
                            >
                              {item.collapsed ? (
                                <ChevronRight className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          ) : (
                            <span className="w-3 shrink-0" />
                          )}

                          <span
                            className={`shrink-0 text-[11px] leading-snug ${badgeClass}`}
                          >
                            {label}
                          </span>
                          <span
                            className={`min-w-0 flex-1 break-words text-[11px] leading-snug ${
                              item.level === 0
                                ? 'font-semibold text-slate-800'
                                : 'font-medium text-slate-600'
                            }`}
                          >
                            {item.title}
                          </span>
                        </div>

                        {/* Compact Hover Controls */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-1 hidden items-center justify-end gap-0.5 group-hover:flex"
                        >
                          {item.level < 2 && (
                            <button
                              type="button"
                              onClick={(e) => handleAddChildItem(index, e)}
                              title="Agregar subtema debajo"
                              className="rounded p-0.5 text-[#078FF5] hover:bg-[#EBF6FF]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          )}
                          {item.level > 0 && (
                            <button
                              type="button"
                              onClick={(e) => handleShiftLevel(index, -1, e)}
                              title="Subir nivel (sacar sangría)"
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
                            >
                              <ChevronLeft className="h-3 w-3" />
                            </button>
                          )}
                          {item.level < 2 && (
                            <button
                              type="button"
                              onClick={(e) => handleShiftLevel(index, 1, e)}
                              title="Bajar nivel (indentar)"
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
                            >
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          )}
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={(e) => handleMoveItem(index, -1, e)}
                              title="Mover arriba"
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                          )}
                          {index < outline.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => handleMoveItem(index, 1, e)}
                              title="Mover abajo"
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleRelinkToCurrentView(index, e)}
                            title="Fijar a la vista actual del lienzo"
                            className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-[#FF9800]"
                          >
                            <MapPin className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOutlineId(item.id);
                              setDraftOutlineTitle(item.title);
                            }}
                            title="Renombrar"
                            className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-[#078FF5]"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteOutlineItem(item.id, e)}
                            title="Eliminar del índice"
                            className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* Whisper-quiet Footer */}
      <div className="border-t border-slate-200/70 px-3 py-2 text-[10px] text-slate-400 flex items-center justify-between">
        <span>
          {activeTab === 'pages'
            ? `${pages.length} ${pages.length === 1 ? 'hoja' : 'hojas'}`
            : `${outline.length} ${outline.length === 1 ? 'tema' : 'temas'}`}
        </span>
        <span className="font-mono">{formatCfg.shortLabel}</span>
      </div>
    </aside>
  );
};
