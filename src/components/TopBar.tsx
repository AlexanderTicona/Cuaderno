import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Crosshair,
  Download,
  FileDown,
  FolderOpen,
  HardDrive,
  LayoutTemplate,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Ruler,
  Upload,
} from 'lucide-react';
import logoTiqalUrl from '../assets/logo-tiqal.png?inline';
import {
  GRID_SPACINGS,
  PAGE_FORMATS,
  PAPER_PATTERNS,
  PRESET_PAGE_FORMATS,
  resolvePageConfig,
  SHEET_TEMPLATES,
} from '../templates/tiqalTemplate';
import type {
  NotebookMeta,
  PageDimensions,
  PageFormat,
  SheetTemplateStyle,
  SyncStatus,
} from '../types/notebook';

interface TopBarProps {
  activeNotebook: NotebookMeta;
  activePageNumber: number;
  totalPages: number;
  activePageStyle: SheetTemplateStyle;
  sidebarOpen: boolean;
  isSaving: boolean;
  isExportingPdf: boolean;
  pdfProgress: { current: number; total: number } | null;
  syncStatus: SyncStatus;
  onToggleSidebar: () => void;
  onOpenNotebooks: () => void;
  onChangePageFormat: (
    format: PageFormat,
    customDimensions?: PageDimensions,
  ) => void;
  onApplySheetStyle: (style: SheetTemplateStyle, scope: 'page' | 'all') => void;
  onCenterPage: () => void;
  onAddPage: () => void;
  onExportPdf: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenSync: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeNotebook,
  activePageNumber,
  totalPages,
  activePageStyle,
  sidebarOpen,
  isSaving,
  isExportingPdf,
  pdfProgress,
  syncStatus,
  onToggleSidebar,
  onOpenNotebooks,
  onChangePageFormat,
  onApplySheetStyle,
  onCenterPage,
  onAddPage,
  onExportPdf,
  onExportJson,
  onImportJson,
  onOpenSync,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sizeMenuRef = useRef<HTMLDivElement | null>(null);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);

  const currentCfg = resolvePageConfig(
    activeNotebook.pageFormat,
    activeNotebook.customDimensions,
  );

  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [draftStyle, setDraftStyle] = useState<SheetTemplateStyle>(activePageStyle);
  const [customWidth, setCustomWidth] = useState(String(currentCfg.width));
  const [customHeight, setCustomHeight] = useState(String(currentCfg.height));

  useEffect(() => {
    setCustomWidth(String(currentCfg.width));
    setCustomHeight(String(currentCfg.height));
  }, [currentCfg.width, currentCfg.height]);

  useEffect(() => {
    if (templateMenuOpen) {
      setDraftStyle(activePageStyle);
    }
  }, [templateMenuOpen, activePageStyle]);

  // Close popovers on outside click
  useEffect(() => {
    if (!sizeMenuOpen && !templateMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        sizeMenuOpen &&
        sizeMenuRef.current &&
        !sizeMenuRef.current.contains(e.target as Node)
      ) {
        setSizeMenuOpen(false);
      }
      if (
        templateMenuOpen &&
        templateMenuRef.current &&
        !templateMenuRef.current.contains(e.target as Node)
      ) {
        setTemplateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [sizeMenuOpen, templateMenuOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
    }
    e.target.value = '';
  };

  const handleApplyCustomSize = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(420, Math.min(2800, parseInt(customWidth, 10) || 794));
    const h = Math.max(420, Math.min(3600, parseInt(customHeight, 10) || 1123));
    onChangePageFormat('custom', { width: w, height: h });
    setSizeMenuOpen(false);
  };

  const handleSwapOrientation = () => {
    if (activeNotebook.pageFormat === 'A4') {
      onChangePageFormat('A4-H');
    } else if (activeNotebook.pageFormat === 'A4-H') {
      onChangePageFormat('A4');
    } else {
      onChangePageFormat('custom', {
        width: currentCfg.height,
        height: currentCfg.width,
      });
    }
    setSizeMenuOpen(false);
  };

  const activeTemplateMeta =
    SHEET_TEMPLATES.find((t) => t.id === activePageStyle.template) ??
    SHEET_TEMPLATES[0];

  const renderSyncBadge = () => {
    if (syncStatus === 'local') {
      return (
        <button
          type="button"
          onClick={onOpenSync}
          title="Almacenamiento local IndexedDB (clic para configurar Supabase)"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-[#078FF5]/40 hover:bg-[#EBF6FF] hover:text-[#078FF5]"
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#078FF5]" />
          ) : (
            <HardDrive className="h-3.5 w-3.5 text-[#078FF5]" />
          )}
          <span>{isSaving ? 'Guardando...' : 'Local'}</span>
        </button>
      );
    }

    if (syncStatus === 'syncing' || isSaving) {
      return (
        <button
          type="button"
          onClick={onOpenSync}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#078FF5]/30 bg-[#EBF6FF] px-2.5 py-1.5 text-xs font-medium text-[#078FF5]"
        >
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span className="hidden sm:inline">Sincronizando</span>
        </button>
      );
    }

    if (syncStatus === 'synced') {
      return (
        <button
          type="button"
          onClick={onOpenSync}
          title="Sincronizado con Supabase"
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
        >
          <Cloud className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">En la nube</span>
        </button>
      );
    }

    if (syncStatus === 'offline' || syncStatus === 'error') {
      return (
        <button
          type="button"
          onClick={onOpenSync}
          title="Sin conexión o error de sincronización"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF9800]/40 bg-[#FFF5E6] px-2.5 py-1.5 text-xs font-medium text-amber-800"
        >
          <CloudOff className="h-3.5 w-3.5 text-[#FF9800]" />
          <span className="hidden sm:inline">Offline</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={onOpenSync}
        title="Conectar cuenta privada de Supabase"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-[#078FF5]/40 hover:text-[#078FF5]"
      >
        <Cloud className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Conectar nube</span>
      </button>
    );
  };

  return (
    <header className="z-30 flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3 select-none">
      {/* Left: Sidebar Toggle + Official TiQAL Logo + Notebook Picker + Sheet Size + Template */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Ocultar panel de páginas' : 'Mostrar panel de páginas'}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#078FF5]/40 hover:bg-[#EBF6FF] hover:text-[#078FF5]"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-4 w-4" />
          ) : (
            <PanelLeftOpen className="h-4 w-4" />
          )}
        </button>

        {/* Official TiQAL Logo */}
        <div className="hidden md:flex items-center gap-2 pr-1">
          <img
            src={logoTiqalUrl}
            alt="TiQAL"
            draggable={false}
            className="h-6 w-auto object-contain"
          />
          <span className="rounded bg-[#FFF5E6] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FF9800]">
            Cuaderno
          </span>
        </div>

        <div className="hidden md:block h-5 w-px bg-slate-200" />

        {/* Active Notebook Picker */}
        <button
          type="button"
          onClick={onOpenNotebooks}
          className="group flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-left transition hover:border-[#078FF5] hover:bg-white"
        >
          <FolderOpen className="h-4 w-4 shrink-0 text-[#078FF5]" />
          <span className="truncate max-w-[110px] sm:max-w-[180px] text-xs sm:text-sm font-semibold text-slate-800 group-hover:text-[#078FF5]">
            {activeNotebook.title}
          </span>
        </button>

        {/* Word-style Page Size Selector */}
        <div ref={sizeMenuRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setSizeMenuOpen((v) => !v);
              setTemplateMenuOpen(false);
            }}
            title="Cambiar tamaño de hoja (estilo Word)"
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
              sizeMenuOpen
                ? 'border-[#078FF5] bg-[#EBF6FF] text-[#078FF5]'
                : 'border-slate-200 bg-white text-slate-700 hover:border-[#078FF5]/50 hover:bg-[#F8FAFC]'
            }`}
          >
            <Ruler className="h-3.5 w-3.5 text-[#FF9800]" />
            <span className="hidden sm:inline">{currentCfg.shortLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {sizeMenuOpen && (
            <div className="absolute left-0 top-11 z-50 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-bold text-slate-900">
                  Tamaño de Hoja
                </span>
                <button
                  type="button"
                  onClick={handleSwapOrientation}
                  className="inline-flex items-center gap-1 rounded-md bg-[#EBF6FF] px-2 py-1 text-[11px] font-semibold text-[#078FF5] transition hover:bg-[#078FF5] hover:text-white"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  <span>Rotar</span>
                </button>
              </div>

              <div className="space-y-1">
                {PRESET_PAGE_FORMATS.map((fmt) => {
                  const cfg = PAGE_FORMATS[fmt];
                  const selected = activeNotebook.pageFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        onChangePageFormat(fmt);
                        setSizeMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                        selected
                          ? 'bg-[#EBF6FF] text-[#078FF5] ring-1 ring-[#078FF5]/30'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{cfg.label}</div>
                        <div className="text-[10px] text-slate-500">
                          {cfg.description}
                        </div>
                      </div>
                      {selected && <Check className="h-4 w-4 text-[#078FF5]" />}
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={handleApplyCustomSize}
                className="mt-3 border-t border-slate-100 pt-2.5"
              >
                <div className="mb-1.5 text-[11px] font-bold text-slate-700">
                  Personalizado (px)
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={420}
                    max={2800}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(e.target.value)}
                    placeholder="Ancho"
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-[#078FF5]"
                  />
                  <span className="text-xs font-bold text-slate-400">×</span>
                  <input
                    type="number"
                    min={420}
                    max={3600}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(e.target.value)}
                    placeholder="Alto"
                    className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-[#078FF5]"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-lg bg-[#078FF5] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0572C4]"
                  >
                    OK
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Sheet Template & Paper Editor Popover */}
        <div ref={templateMenuRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setTemplateMenuOpen((v) => !v);
              setSizeMenuOpen(false);
            }}
            title="Plantilla de hoja y tipo de papel (Cornell, Minimalista, Clásica)"
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
              templateMenuOpen
                ? 'border-[#078FF5] bg-[#EBF6FF] text-[#078FF5]'
                : 'border-slate-200 bg-white text-slate-700 hover:border-[#078FF5]/50 hover:bg-[#F8FAFC]'
            }`}
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-[#078FF5]" />
            <span className="hidden md:inline">{activeTemplateMeta.shortLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {templateMenuOpen && (
            <div className="absolute left-0 top-11 z-50 w-80 max-w-[92vw] rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xl space-y-3.5">
              {/* 1. Template Layout Picker */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    Plantilla de Hoja
                  </span>
                  <span className="text-[10px] font-semibold text-[#078FF5]">
                    Logo TiQAL Oficial
                  </span>
                </div>
                <div className="space-y-1.5">
                  {SHEET_TEMPLATES.map((tpl) => {
                    const selected = draftStyle.template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          setDraftStyle((prev) => ({ ...prev, template: tpl.id }))
                        }
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                          selected
                            ? 'border-[#078FF5] bg-[#EBF6FF]/75 ring-1 ring-[#078FF5]/25'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-bold ${
                              selected ? 'text-[#078FF5]' : 'text-slate-800'
                            }`}
                          >
                            {tpl.label}
                          </div>
                          <div className="truncate text-[10px] text-slate-500">
                            {tpl.description}
                          </div>
                        </div>
                        {selected && (
                          <Check className="h-4 w-4 shrink-0 text-[#078FF5]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Paper Background Pattern */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold text-slate-700">
                  Tipo de Papel
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PAPER_PATTERNS.map((pat) => {
                    const selected = draftStyle.paper === pat.id;
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() =>
                          setDraftStyle((prev) => ({ ...prev, paper: pat.id }))
                        }
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                          selected
                            ? 'border-[#078FF5] bg-[#078FF5] text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        {pat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Spacing (when paper is not blank) */}
              {draftStyle.paper !== 'blank' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">
                    Espaciado
                  </span>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                    {GRID_SPACINGS.map((sp) => {
                      const active = draftStyle.spacing === sp.value;
                      return (
                        <button
                          key={sp.value}
                          type="button"
                          onClick={() =>
                            setDraftStyle((prev) => ({
                              ...prev,
                              spacing: sp.value,
                            }))
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'bg-white text-[#078FF5] shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {sp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4. Cornell Column Customization */}
              {draftStyle.template === 'cornell' && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 space-y-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Título columna izquierda
                    </label>
                    <input
                      type="text"
                      maxLength={36}
                      value={draftStyle.cornellTitle}
                      onChange={(e) =>
                        setDraftStyle((prev) => ({
                          ...prev,
                          cornellTitle: e.target.value,
                        }))
                      }
                      placeholder="CONCEPTOS / COMANDOS"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-[#078FF5]"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Ancho columna
                    </span>
                    <div className="flex items-center gap-1">
                      {[20, 24, 28].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            setDraftStyle((prev) => ({
                              ...prev,
                              cornellWidthPct: pct,
                            }))
                          }
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                            draftStyle.cornellWidthPct === pct
                              ? 'bg-[#078FF5] text-white'
                              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#078FF5]'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 5. Header / Footer toggles */}
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={draftStyle.showHeader}
                    onChange={(e) =>
                      setDraftStyle((prev) => ({
                        ...prev,
                        showHeader: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 rounded accent-[#078FF5]"
                  />
                  <span>Cabecera TiQAL</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={draftStyle.showFooter}
                    onChange={(e) =>
                      setDraftStyle((prev) => ({
                        ...prev,
                        showFooter: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 rounded accent-[#078FF5]"
                  />
                  <span>Pie / Firma</span>
                </label>
              </div>

              {/* 6. Apply Scope Actions */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onApplySheetStyle(draftStyle, 'page');
                    setTemplateMenuOpen(false);
                  }}
                  className="rounded-xl border border-[#078FF5]/40 bg-[#EBF6FF] py-2 text-xs font-bold text-[#078FF5] transition hover:bg-[#078FF5] hover:text-white"
                >
                  Solo esta hoja
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplySheetStyle(draftStyle, 'all');
                    setTemplateMenuOpen(false);
                  }}
                  className="rounded-xl bg-[#078FF5] py-2 text-xs font-bold text-white shadow-sm shadow-[#078FF5]/25 transition hover:bg-[#0572C4]"
                >
                  Todo el cuaderno
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Center Active Page Quick Action */}
        <button
          type="button"
          onClick={onCenterPage}
          title="Centrar hoja actual en pantalla"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:border-[#078FF5]/50 hover:bg-[#EBF6FF] hover:text-[#078FF5]"
        >
          <Crosshair className="h-3.5 w-3.5 text-[#078FF5]" />
          <span className="hidden xl:inline">Centrar</span>
        </button>

        {/* Page Indicator */}
        <div className="hidden lg:flex items-center gap-1.5 rounded-lg bg-slate-100/80 px-2.5 py-1 text-xs font-medium text-slate-600">
          <span>Pág.</span>
          <span className="font-bold text-[#078FF5]">{activePageNumber}</span>
          <span className="text-slate-400">/</span>
          <span>{totalPages}</span>
        </div>
      </div>

      {/* Right: Sync, Add Page shortcut, JSON Backup, Multi-page PDF Export */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {renderSyncBadge()}

        <button
          type="button"
          onClick={onAddPage}
          title="Agregar nueva página TiQAL"
          className="inline-flex sm:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#078FF5]/30 bg-[#EBF6FF] text-[#078FF5]"
        >
          <Plus className="h-4 w-4" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.excalidraw,application/json"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="hidden sm:flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importar respaldo .json"
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Importar</span>
          </button>
          <div className="h-4 w-px bg-slate-200" />
          <button
            type="button"
            onClick={onExportJson}
            title="Descargar respaldo .json"
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">.JSON</span>
          </button>
        </div>

        <button
          type="button"
          disabled={isExportingPdf}
          onClick={onExportPdf}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#078FF5] px-3 text-xs sm:text-sm font-semibold text-white shadow-sm shadow-[#078FF5]/25 transition hover:bg-[#0572C4] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isExportingPdf ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                {pdfProgress
                  ? `PDF ${pdfProgress.current}/${pdfProgress.total}`
                  : 'Generando...'}
              </span>
            </>
          ) : (
            <>
              <FileDown className="h-4 w-4" />
              <span className="hidden sm:inline">Exportar PDF</span>
              <span className="sm:hidden">PDF</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
