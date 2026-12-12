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
  HardDrive,
  LayoutTemplate,
  Loader2,
  Maximize2,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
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
  onEnterPresentation: () => void;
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
  onEnterPresentation,
  onAddPage,
  onExportPdf,
  onExportJson,
  onImportJson,
  onOpenSync,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sheetMenuRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const currentCfg = resolvePageConfig(
    activeNotebook.pageFormat,
    activeNotebook.customDimensions,
  );

  const [sheetMenuOpen, setSheetMenuOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<'template' | 'size'>('template');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [draftStyle, setDraftStyle] =
    useState<SheetTemplateStyle>(activePageStyle);
  const [customWidth, setCustomWidth] = useState(String(currentCfg.width));
  const [customHeight, setCustomHeight] = useState(String(currentCfg.height));

  useEffect(() => {
    setCustomWidth(String(currentCfg.width));
    setCustomHeight(String(currentCfg.height));
  }, [currentCfg.width, currentCfg.height]);

  useEffect(() => {
    if (sheetMenuOpen) {
      setDraftStyle(activePageStyle);
    }
  }, [sheetMenuOpen, activePageStyle]);

  useEffect(() => {
    if (!sheetMenuOpen && !moreMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        sheetMenuOpen &&
        sheetMenuRef.current &&
        !sheetMenuRef.current.contains(e.target as Node)
      ) {
        setSheetMenuOpen(false);
      }
      if (
        moreMenuOpen &&
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [sheetMenuOpen, moreMenuOpen]);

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
    setSheetMenuOpen(false);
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
    setSheetMenuOpen(false);
  };

  const activeTemplateMeta =
    SHEET_TEMPLATES.find((t) => t.id === activePageStyle.template) ??
    SHEET_TEMPLATES[0];

  const renderSyncIndicator = () => {
    if (syncStatus === 'syncing' || isSaving) {
      return (
        <button
          type="button"
          onClick={onOpenSync}
          title="Sincronizando cambios..."
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#078FF5] transition hover:bg-[#EBF6FF]"
        >
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span className="hidden lg:inline">Guardando</span>
        </button>
      );
    }

    if (syncStatus === 'synced') {
      return (
        <button
          type="button"
          onClick={onOpenSync}
          title="Sincronizado en la nube (Supabase)"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="hidden lg:inline">Nube</span>
        </button>
      );
    }

    if (syncStatus === 'offline' || syncStatus === 'error') {
      return (
        <button
          type="button"
          onClick={onOpenSync}
          title="Sin conexión o error de sincronización"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-amber-700 transition hover:bg-[#FFF5E6]"
        >
          <CloudOff className="h-3.5 w-3.5 text-[#FF9800]" />
          <span className="hidden lg:inline">Offline</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={onOpenSync}
        title="Almacenamiento local y nube"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-[#078FF5]"
      >
        {syncStatus === 'local' ? (
          <HardDrive className="h-3.5 w-3.5 text-[#078FF5]" />
        ) : (
          <Cloud className="h-3.5 w-3.5" />
        )}
        <span className="hidden lg:inline">
          {syncStatus === 'local' ? 'Local' : 'Conectar'}
        </span>
      </button>
    );
  };

  return (
    <header className="z-30 flex h-[48px] shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-2.5 sm:px-3.5 backdrop-blur select-none">
      {/* Left: Sidebar Toggle + Clean Official TiQAL Logo + Borderless Notebook Picker */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Ocultar páginas' : 'Mostrar páginas'}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-[18px] w-[18px]" />
          ) : (
            <PanelLeftOpen className="h-[18px] w-[18px]" />
          )}
        </button>

        <img
          src={logoTiqalUrl}
          alt="TiQAL"
          draggable={false}
          className="hidden sm:block h-5 w-auto object-contain"
        />

        <span className="hidden sm:inline text-slate-300 font-light">/</span>

        <button
          type="button"
          onClick={onOpenNotebooks}
          title="Cambiar o gestionar cuadernos"
          className="group flex min-w-0 items-center gap-1 rounded-lg px-2 py-1 text-left transition hover:bg-slate-100"
        >
          <span className="truncate max-w-[125px] sm:max-w-[210px] text-xs sm:text-[13px] font-semibold text-slate-800 group-hover:text-[#078FF5]">
            {activeNotebook.title}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[#078FF5]" />
        </button>
      </div>

      {/* Center: Unified Sheet Pill (Template + Paper + Size) + Center Icon + Page Count */}
      <div className="flex items-center gap-1">
        <div ref={sheetMenuRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setSheetMenuOpen((v) => !v);
              setMoreMenuOpen(false);
            }}
            title="Configurar plantilla, papel y tamaño de hoja"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition ${
              sheetMenuOpen
                ? 'bg-[#EBF6FF] text-[#078FF5]'
                : 'bg-slate-100/80 text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-[#078FF5]" />
            <span>{activeTemplateMeta.shortLabel}</span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="hidden sm:inline text-slate-500 font-medium">
              {currentCfg.shortLabel}
            </span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>

          {sheetMenuOpen && (
            <div className="absolute left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 top-10 z-50 w-80 max-w-[92vw] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl">
              {/* Two clean tabs: Plantilla & Papel | Tamaño */}
              <div className="mb-3 grid grid-cols-2 rounded-xl bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setSheetTab('template')}
                  className={`rounded-lg py-1.5 text-xs font-bold transition ${
                    sheetTab === 'template'
                      ? 'bg-white text-[#078FF5] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Plantilla y Papel
                </button>
                <button
                  type="button"
                  onClick={() => setSheetTab('size')}
                  className={`rounded-lg py-1.5 text-xs font-bold transition ${
                    sheetTab === 'size'
                      ? 'bg-white text-[#078FF5] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tamaño de Hoja
                </button>
              </div>

              {sheetTab === 'template' ? (
                <div className="space-y-3">
                  {/* Layout Picker */}
                  <div className="space-y-1.5">
                    {SHEET_TEMPLATES.map((tpl) => {
                      const selected = draftStyle.template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setDraftStyle((prev) => ({
                              ...prev,
                              template: tpl.id,
                            }))
                          }
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                            selected
                              ? 'border-[#078FF5] bg-[#EBF6FF]/70'
                              : 'border-slate-200/80 bg-white hover:bg-slate-50'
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

                  {/* Paper Pattern */}
                  <div>
                    <div className="mb-1.5 text-[11px] font-bold text-slate-600">
                      Fondo de papel
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {PAPER_PATTERNS.map((pat) => {
                        const selected = draftStyle.paper === pat.id;
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            onClick={() =>
                              setDraftStyle((prev) => ({
                                ...prev,
                                paper: pat.id,
                              }))
                            }
                            className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                              selected
                                ? 'bg-[#078FF5] text-white shadow-sm'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                            }`}
                          >
                            {pat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Grid Spacing */}
                  {draftStyle.paper !== 'blank' && (
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Espaciado
                      </span>
                      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                        {GRID_SPACINGS.map((sp) => (
                          <button
                            key={sp.value}
                            type="button"
                            onClick={() =>
                              setDraftStyle((prev) => ({
                                ...prev,
                                spacing: sp.value,
                              }))
                            }
                            className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                              draftStyle.spacing === sp.value
                                ? 'bg-white text-[#078FF5] shadow-sm'
                                : 'text-slate-600'
                            }`}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cornell Customization */}
                  {draftStyle.template === 'cornell' && (
                    <div className="rounded-xl bg-slate-50 p-2.5 space-y-2 border border-slate-200/70">
                      <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Columna izquierda</span>
                        <input
                          type="checkbox"
                          checked={draftStyle.showCornellColumn !== false}
                          onChange={(e) =>
                            setDraftStyle((prev) => ({
                              ...prev,
                              showCornellColumn: e.target.checked,
                            }))
                          }
                          className="h-3.5 w-3.5 rounded accent-[#078FF5]"
                        />
                      </label>
                      {draftStyle.showCornellColumn !== false && (
                        <>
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
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-500">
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
                                      : 'bg-white text-slate-600 ring-1 ring-slate-200'
                                  }`}
                                >
                                  {pct}%
                                </button>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Header / Footer Toggles */}
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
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

                  {/* Scope Apply Buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onApplySheetStyle(draftStyle, 'page');
                        setSheetMenuOpen(false);
                      }}
                      className="rounded-xl bg-[#EBF6FF] py-2 text-xs font-bold text-[#078FF5] transition hover:bg-[#078FF5] hover:text-white"
                    >
                      Solo esta hoja
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onApplySheetStyle(draftStyle, 'all');
                        setSheetMenuOpen(false);
                      }}
                      className="rounded-xl bg-[#078FF5] py-2 text-xs font-bold text-white transition hover:bg-[#0572C4]"
                    >
                      Todo el cuaderno
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Proporción de lámina
                    </span>
                    <button
                      type="button"
                      onClick={handleSwapOrientation}
                      className="inline-flex items-center gap-1 rounded-md bg-[#EBF6FF] px-2 py-1 text-[11px] font-semibold text-[#078FF5] hover:bg-[#078FF5] hover:text-white"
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
                            setSheetMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                            selected
                              ? 'bg-[#EBF6FF] text-[#078FF5]'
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
                    className="border-t border-slate-100 pt-2.5"
                  >
                    <div className="mb-1.5 text-[11px] font-bold text-slate-600">
                      Personalizado (px)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={420}
                        max={2800}
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-[#078FF5]"
                      />
                      <span className="text-xs text-slate-400">×</span>
                      <input
                        type="number"
                        min={420}
                        max={3600}
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-[#078FF5]"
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
          )}
        </div>

        <button
          type="button"
          onClick={onCenterPage}
          title="Centrar hoja actual"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-[#078FF5]"
        >
          <Crosshair className="h-4 w-4" />
        </button>

        <span className="hidden md:inline-block px-1.5 text-xs font-medium text-slate-400 tabular-nums">
          {activePageNumber} / {totalPages}
        </span>
      </div>

      {/* Right: Sync Dot + Presentation Mode + More Menu (.JSON) + Clean Primary PDF */}
      <div className="flex shrink-0 items-center gap-1">
        {renderSyncIndicator()}

        <button
          type="button"
          onClick={onAddPage}
          title="Nueva página"
          className="inline-flex sm:hidden h-8 w-8 items-center justify-center rounded-lg text-[#078FF5] hover:bg-[#EBF6FF]"
        >
          <Plus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onEnterPresentation}
          title="Modo Foco / Presentación (ocultar barras)"
          className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <Maximize2 className="h-4 w-4" />
        </button>

        {/* Compact More Menu holding .JSON import/export & Storage */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.excalidraw,application/json"
          className="hidden"
          onChange={handleFileChange}
        />

        <div ref={moreMenuRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setMoreMenuOpen((v) => !v);
              setSheetMenuOpen(false);
            }}
            title="Más opciones (respaldos JSON y almacenamiento)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {moreMenuOpen && (
            <div className="absolute right-0 top-10 z-50 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onExportJson();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-400" />
                <span>Guardar respaldo .JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5 text-slate-400" />
                <span>Importar archivo .JSON</span>
              </button>
              <div className="my-1 h-px bg-slate-100" />
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onEnterPresentation();
                }}
                className="flex sm:hidden w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
                <span>Modo Presentación</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenSync();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Cloud className="h-3.5 w-3.5 text-[#078FF5]" />
                <span>Nube y copias locales</span>
              </button>
            </div>
          )}
        </div>

        {/* Clean Primary PDF Button */}
        <button
          type="button"
          disabled={isExportingPdf}
          onClick={onExportPdf}
          className="ml-0.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#078FF5] px-2.5 sm:px-3 text-xs font-semibold text-white transition hover:bg-[#0572C4] active:scale-[0.98] disabled:opacity-70"
        >
          {isExportingPdf ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                {pdfProgress
                  ? `${pdfProgress.current}/${pdfProgress.total}`
                  : 'PDF...'}
              </span>
            </>
          ) : (
            <>
              <FileDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">PDF</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
