import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  FileText,
  Monitor,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_SHEET_STYLE,
  PAPER_PATTERNS,
  SHEET_TEMPLATES,
} from '../templates/tiqalTemplate';
import {
  NOTEBOOK_CATEGORIES,
  type NotebookCategory,
  type NotebookMeta,
  type PageFormat,
  type PaperPattern,
  type SheetTemplateId,
  type SheetTemplateStyle,
} from '../types/notebook';

interface NotebookModalProps {
  isOpen: boolean;
  notebooks: NotebookMeta[];
  activeNotebookId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreate: (params: {
    title: string;
    category: NotebookCategory;
    pageFormat: PageFormat;
    defaultTemplateStyle?: SheetTemplateStyle;
  }) => Promise<void>;
  onRename: (
    id: string,
    title: string,
    category: NotebookCategory,
  ) => Promise<void>;
  onDuplicate: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function formatRelativeDate(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Hace un momento';
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} h`;
  return new Date(timestamp).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const NotebookModal: React.FC<NotebookModalProps> = ({
  isOpen,
  notebooks,
  activeNotebookId,
  onClose,
  onSelect,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todos');

  // Create form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<NotebookCategory>('Civil 3D');
  const [newFormat, setNewFormat] = useState<PageFormat>('A4');
  const [newTemplate, setNewTemplate] = useState<SheetTemplateId>('cornell');
  const [newPaper, setNewPaper] = useState<PaperPattern>('dots');
  const [isCreating, setIsCreating] = useState(false);

  // Rename state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<NotebookCategory>('Civil 3D');

  const filteredNotebooks = useMemo(() => {
    return notebooks.filter((nb) => {
      const matchesCat =
        categoryFilter === 'Todos' || nb.category === categoryFilter;
      const matchesQuery =
        !search.trim() ||
        nb.title.toLowerCase().includes(search.trim().toLowerCase()) ||
        nb.category.toLowerCase().includes(search.trim().toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [notebooks, categoryFilter, search]);

  if (!isOpen) return null;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isCreating) return;
    setIsCreating(true);
    try {
      await onCreate({
        title: newTitle.trim(),
        category: newCategory,
        pageFormat: newFormat,
        defaultTemplateStyle: {
          ...DEFAULT_SHEET_STYLE,
          template: newTemplate,
          paper: newPaper,
        },
      });
      setNewTitle('');
      setShowCreateForm(false);
      onClose();
    } finally {
      setIsCreating(false);
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!editTitle.trim()) return;
    await onRename(id, editTitle.trim(), editCategory);
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#078FF5] text-white shadow-sm shadow-[#078FF5]/30">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Gestor de Cuadernos TiQAL
              </h2>
              <p className="text-xs text-slate-500">
                Organiza tus láminas técnicas de Civil 3D, BIM y clases
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search + New Notebook Toggle */}
        <div className="border-b border-[#E2E8F0] bg-white px-5 py-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cuaderno por nombre o categoría..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#078FF5] focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#078FF5] px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-[#078FF5]/25 transition hover:bg-[#0572C4]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Nuevo Cuaderno</span>
            </button>
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['Todos', ...NOTEBOOK_CATEGORIES].map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#078FF5] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Expandable Create Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateSubmit}
            className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nombre del cuaderno
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ej: Civil 3D — Corredores Viales"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#078FF5]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Categoría
                </label>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as NotebookCategory)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#078FF5]"
                >
                  {NOTEBOOK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Visual Page Format Selector */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Formato de lámina (ajustable luego en la barra superior)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'A4', label: 'A4 Vertical', sub: '794 × 1123', landscape: false },
                    { id: 'A4-H', label: 'A4 Horizontal', sub: '1123 × 794', landscape: true },
                    { id: 'Letter', label: 'Carta', sub: '816 × 1056', landscape: false },
                    { id: 'A3', label: 'A3 Técnico', sub: '1123 × 1587', landscape: false },
                    { id: '16:9', label: '16:9 Panorámico', sub: '1280 × 720', landscape: true },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNewFormat(item.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                      newFormat === item.id
                        ? 'border-[#078FF5] bg-[#EBF6FF] ring-1 ring-[#078FF5]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    {item.landscape ? (
                      <Monitor
                        className={`h-5 w-5 shrink-0 ${
                          newFormat === item.id ? 'text-[#078FF5]' : 'text-slate-400'
                        }`}
                      />
                    ) : (
                      <FileText
                        className={`h-5 w-5 shrink-0 ${
                          newFormat === item.id ? 'text-[#078FF5]' : 'text-slate-400'
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-slate-500">{item.sub}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Initial Template & Paper Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Plantilla inicial
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {SHEET_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setNewTemplate(tpl.id)}
                      className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
                        newTemplate === tpl.id
                          ? 'border-[#078FF5] bg-[#EBF6FF] text-[#078FF5]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {tpl.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tipo de papel
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {PAPER_PATTERNS.map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => setNewPaper(pat.id)}
                      className={`rounded-lg border py-1.5 text-[10px] font-bold transition ${
                        newPaper === pat.id
                          ? 'border-[#078FF5] bg-[#078FF5] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isCreating || !newTitle.trim()}
                className="rounded-lg bg-[#078FF5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0572C4] disabled:opacity-60"
              >
                {isCreating ? 'Creando...' : 'Crear y Abrir'}
              </button>
            </div>
          </form>
        )}

        {/* Notebook List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5 custom-scrollbar">
          {filteredNotebooks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
              <p className="text-sm font-medium text-slate-500">
                No se encontraron cuadernos con ese filtro.
              </p>
            </div>
          ) : (
            filteredNotebooks.map((nb) => {
              const isActive = nb.id === activeNotebookId;
              const isEditing = editingId === nb.id;

              return (
                <div
                  key={nb.id}
                  onClick={() => {
                    if (!isEditing) {
                      onSelect(nb.id);
                      onClose();
                    }
                  }}
                  className={`group flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                    isActive
                      ? 'border-[#078FF5] bg-[#EBF6FF]/60 ring-1 ring-[#078FF5]/30'
                      : 'border-slate-200 bg-white hover:border-[#078FF5]/50 hover:bg-slate-50/70'
                  } ${isEditing ? '' : 'cursor-pointer'}`}
                >
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div
                        className="flex flex-wrap items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={editTitle}
                          autoFocus
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveRename(nb.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="min-w-[180px] flex-1 rounded-lg border border-[#078FF5] bg-white px-2.5 py-1 text-sm text-slate-900 outline-none"
                        />
                        <select
                          value={editCategory}
                          onChange={(e) =>
                            setEditCategory(e.target.value as NotebookCategory)
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                        >
                          {NOTEBOOK_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleSaveRename(nb.id)}
                          className="rounded-lg bg-[#078FF5] p-1.5 text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-slate-100 p-1.5 text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-900">
                            {nb.title}
                          </span>
                          {isActive && (
                            <span className="shrink-0 rounded-full bg-[#078FF5] px-2 py-0.5 text-[10px] font-bold text-white">
                              Activo
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                            {nb.category}
                          </span>
                          <span className="rounded bg-[#FFF5E6] px-1.5 py-0.5 font-semibold text-[#FF9800]">
                            {nb.pageFormat}
                          </span>
                          <span>
                            {nb.pageCount}{' '}
                            {nb.pageCount === 1 ? 'página' : 'páginas'}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span>{formatRelativeDate(nb.updatedAt)}</span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Actions */}
                  {!isEditing && (
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Renombrar"
                        onClick={() => {
                          setEditingId(nb.id);
                          setEditTitle(nb.title);
                          setEditCategory(nb.category);
                        }}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-[#078FF5]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Duplicar cuaderno"
                        onClick={() => void onDuplicate(nb.id)}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-[#078FF5]"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Eliminar cuaderno"
                        onClick={() => {
                          if (
                            window.confirm(
                              `¿Eliminar permanentemente "${nb.title}"?`,
                            )
                          ) {
                            void onDelete(nb.id);
                          }
                        }}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
