import { useState, useEffect, useMemo } from 'react';
import {
  Printer,
  Download,
  Share2,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
} from 'lucide-react';
import { Dish, DishCategory } from '../types';
import { CATEGORIES } from '../data/initialDishes';
import PrintableDishSheet from './PrintableDishSheet';

type PrintScope = DishCategory | 'vista_actual' | 'plato_actual';

interface PrintMenuModalProps {
  isOpen: boolean;
  dishes: Dish[];
  currentCategory: DishCategory;
  filteredDishes: Dish[];
  focusedDish: Dish | null;
  isGeneratingPdf: boolean;
  pdfProgress: { current: number; total: number } | null;
  onClose: () => void;
  onSelectionSync: (selectedDishes: Dish[], includeRecipe: boolean) => void;
  onDownloadPdf: (selectedDishes: Dish[], includeRecipe: boolean) => Promise<void>;
  onSharePdf: (selectedDishes: Dish[], includeRecipe: boolean) => Promise<void>;
  onDirectPrint: () => void;
}

export default function PrintMenuModal({
  isOpen,
  dishes,
  currentCategory,
  filteredDishes,
  focusedDish,
  isGeneratingPdf,
  pdfProgress,
  onClose,
  onSelectionSync,
  onDownloadPdf,
  onSharePdf,
  onDirectPrint,
}: PrintMenuModalProps) {
  const [scopeCategory, setScopeCategory] = useState<PrintScope>('todos');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [includeRecipe, setIncludeRecipe] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);

  const canShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const scopeDishes = useMemo(() => {
    if (scopeCategory === 'plato_actual' && focusedDish) return [focusedDish];
    if (scopeCategory === 'vista_actual') return filteredDishes;
    if (scopeCategory === 'todos') return dishes;
    return dishes.filter((d) => d.category === scopeCategory);
  }, [scopeCategory, focusedDish, dishes, filteredDishes]);

  useEffect(() => {
    if (!isOpen) return;

    let defaultScope: PrintScope = currentCategory;
    let initialList: Dish[];

    if (focusedDish) {
      defaultScope = 'plato_actual';
      initialList = [focusedDish];
    } else if (filteredDishes.length > 0 && filteredDishes.length < dishes.length) {
      defaultScope = 'vista_actual';
      initialList = filteredDishes;
    } else {
      initialList =
        currentCategory === 'todos'
          ? dishes
          : dishes.filter((d) => d.category === currentCategory);
    }

    setScopeCategory(defaultScope);
    setSelectedIds(new Set(initialList.map((d) => d.id)));
    setPreviewIndex(0);
  }, [isOpen, focusedDish, currentCategory, dishes, filteredDishes]);

  const selectedDishes = useMemo(
    () => scopeDishes.filter((d) => selectedIds.has(d.id)),
    [scopeDishes, selectedIds]
  );

  // Keep print-only DOM synced so synchronous browser print works anytime
  useEffect(() => {
    if (!isOpen) return;
    onSelectionSync(selectedDishes, includeRecipe);
  }, [isOpen, selectedDishes, includeRecipe, onSelectionSync]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleScopeChange = (nextScope: PrintScope) => {
    setScopeCategory(nextScope);
    const list =
      nextScope === 'plato_actual' && focusedDish
        ? [focusedDish]
        : nextScope === 'vista_actual'
          ? filteredDishes
          : nextScope === 'todos'
            ? dishes
            : dishes.filter((d) => d.category === nextScope);
    setSelectedIds(new Set(list.map((d) => d.id)));
    setPreviewIndex(0);
  };

  useEffect(() => {
    if (previewIndex >= selectedDishes.length) {
      setPreviewIndex(Math.max(0, selectedDishes.length - 1));
    }
  }, [selectedDishes.length, previewIndex]);

  if (!isOpen) return null;

  const toggleDish = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = scopeDishes.length > 0 && selectedDishes.length === scopeDishes.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(scopeDishes.map((d) => d.id)));
    }
  };

  const previewDish = selectedDishes[previewIndex] || null;
  const progressText =
    isGeneratingPdf && pdfProgress && pdfProgress.total > 1
      ? `Creando PDF (${pdfProgress.current}/${pdfProgress.total})...`
      : isGeneratingPdf
        ? 'Creando PDF...'
        : 'Descargar PDF (A4)';

  return (
    <div
      id="print-modal-backdrop"
      className="fixed inset-0 z-60 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="print-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-modal-title"
        className="w-full sm:max-w-5xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#242422] border-t sm:border border-black/10 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden shrink-0" />

        {/* Modal Header */}
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-black/8 dark:border-white/8 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2a8549]/12 dark:bg-[#4cc376]/15 text-[#2a8549] dark:text-[#4cc376]">
              <Printer className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2
                id="print-modal-title"
                className="text-base font-bold text-[#1a1a18] dark:text-[#f0efe8] truncate"
              >
                Fichas de emplatado en PDF / A4
              </h2>
              <p className="text-xs text-[#6c6c66] dark:text-[#9a9991] truncate">
                Cada plato ocupa exactamente 1 folio A4 con foto y montaje
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#6c6c66] dark:text-[#9a9991] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Modal Body: Controls Left + Live A4 Preview Right */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-[340px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-black/8 dark:divide-white/8">
          {/* Left Selection Column */}
          <div className="p-4 sm:p-5 space-y-4 flex flex-col min-h-0">
            <div className="space-y-1.5">
              <label
                htmlFor="select-print-scope"
                className="block text-xs font-semibold text-[#6c6c66] dark:text-[#9a9991]"
              >
                Platos a incluir
              </label>
              <select
                id="select-print-scope"
                value={scopeCategory}
                onChange={(e) => handleScopeChange(e.target.value as PrintScope)}
                className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/12 bg-[#f5f4f0] dark:bg-[#1a1a18] px-3 text-xs font-medium text-[#1a1a18] dark:text-[#f0efe8] focus:border-[#2a8549] focus:outline-none"
              >
                {focusedDish && (
                  <option value="plato_actual">
                    Solo este plato ({focusedDish.name})
                  </option>
                )}
                {filteredDishes.length > 0 && filteredDishes.length < dishes.length && (
                  <option value="vista_actual">
                    Vista actual filtrada ({filteredDishes.length} platos)
                  </option>
                )}
                {CATEGORIES.map((cat) => {
                  const count =
                    cat.id === 'todos'
                      ? dishes.length
                      : dishes.filter((d) => d.category === cat.id).length;
                  return (
                    <option key={cat.id} value={cat.id}>
                      {cat.label} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-black/10 dark:border-white/10 bg-[#f5f4f0]/70 dark:bg-[#1a1a18]/70 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeRecipe}
                onChange={(e) => setIncludeRecipe(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#2a8549] cursor-pointer"
              />
              <div className="text-xs leading-snug">
                <span className="block font-semibold text-[#1a1a18] dark:text-[#f0efe8]">
                  Incluir ingredientes y elaboración
                </span>
                <span className="block mt-0.5 text-[11px] text-[#6c6c66] dark:text-[#9a9991]">
                  Desactivado prioriza foto grande y montaje de pase.
                </span>
              </div>
            </label>

            {/* Dish Checklist */}
            <div className="flex-1 min-h-[160px] max-h-[240px] lg:max-h-[340px] flex flex-col border border-black/10 dark:border-white/10 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-black/8 dark:border-white/8 bg-[#f5f4f0] dark:bg-[#1a1a18] text-xs">
                <span className="font-semibold text-[#1a1a18] dark:text-[#f0efe8] tabular-nums">
                  {selectedDishes.length} / {scopeDishes.length} folios A4
                </span>
                <button
                  type="button"
                  onClick={toggleAll}
                  className="text-xs font-semibold text-[#2a8549] dark:text-[#4cc376] hover:underline cursor-pointer"
                >
                  {allSelected ? 'Desmarcar todos' : 'Seleccionar todos'}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-black/6 dark:divide-white/6">
                {scopeDishes.map((dish) => {
                  const checked = selectedIds.has(dish.id);
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => toggleDish(dish.id)}
                      className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 hover:bg-black/3 dark:hover:bg-white/4 transition-colors cursor-pointer"
                    >
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors ${
                          checked
                            ? 'border-[#2a8549] bg-[#2a8549] dark:border-[#4cc376] dark:bg-[#4cc376] text-white dark:text-[#141413]'
                            : 'border-black/25 dark:border-white/25'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span className="text-xs font-medium text-[#1a1a18] dark:text-[#f0efe8] truncate">
                        {dish.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Live A4 Preview */}
          <div className="bg-[#eae8e1] dark:bg-[#141413] p-4 sm:p-5 flex flex-col items-center gap-3 overflow-hidden">
            <div className="w-full flex items-center justify-between text-xs text-[#5c5c56] dark:text-[#9a9991]">
              <span className="font-semibold">Vista previa de folio A4</span>
              {selectedDishes.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={previewIndex <= 0}
                    onClick={() => setPreviewIndex((i) => Math.max(0, i - 1))}
                    aria-label="Folio anterior"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#1e1e1c] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono-code text-xs tabular-nums px-1">
                    {previewIndex + 1} / {selectedDishes.length}
                  </span>
                  <button
                    type="button"
                    disabled={previewIndex >= selectedDishes.length - 1}
                    onClick={() =>
                      setPreviewIndex((i) => Math.min(selectedDishes.length - 1, i + 1))
                    }
                    aria-label="Folio siguiente"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#1e1e1c] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {previewDish ? (
              <div className="w-full flex-1 flex items-start justify-center overflow-auto py-1">
                <div className="origin-top scale-[0.43] sm:scale-[0.55] md:scale-[0.62] -mb-[158mm] sm:-mb-[125mm] md:-mb-[105mm]">
                  <PrintableDishSheet
                    dish={previewDish}
                    includeRecipe={includeRecipe}
                    isPreview
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-xs text-[#6c6c66] dark:text-[#9a9991] gap-2">
                <FileText className="h-8 w-8 opacity-50" />
                <span>Selecciona al menos un plato para previsualizar el folio A4.</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Action Bar */}
        <footer className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-t border-black/8 dark:border-white/8 bg-white dark:bg-[#242422] shrink-0">
          <span className="text-xs text-[#6c6c66] dark:text-[#9a9991] tabular-nums">
            Total: <strong className="text-[#1a1a18] dark:text-[#f0efe8]">{selectedDishes.length}</strong>{' '}
            {selectedDishes.length === 1 ? 'folio A4' : 'folios A4'}
          </span>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              id="btn-direct-print-a4"
              type="button"
              disabled={selectedDishes.length === 0 || isGeneratingPdf}
              onClick={onDirectPrint}
              title="Enviar directamente a impresora"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-black/12 dark:border-white/12 px-3.5 text-xs font-semibold text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>Imprimir</span>
            </button>

            {canShareFiles && (
              <button
                id="btn-share-pdf-a4"
                type="button"
                disabled={selectedDishes.length === 0 || isGeneratingPdf}
                onClick={() => void onSharePdf(selectedDishes, includeRecipe)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#2a8549]/30 dark:border-[#4cc376]/30 bg-[#2a8549]/10 dark:bg-[#4cc376]/12 px-3.5 text-xs font-semibold text-[#2a8549] dark:text-[#4cc376] hover:bg-[#2a8549]/15 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Share2 className="h-4 w-4" />
                <span>Compartir PDF</span>
              </button>
            )}

            <button
              id="btn-download-pdf-a4"
              type="button"
              disabled={selectedDishes.length === 0 || isGeneratingPdf}
              onClick={() => void onDownloadPdf(selectedDishes, includeRecipe)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2a8549] dark:bg-[#4cc376] px-4 text-xs font-semibold text-white dark:text-[#141413] hover:opacity-95 transition-opacity disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>{progressText}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
