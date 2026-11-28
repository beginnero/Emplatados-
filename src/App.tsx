import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Plus, Search, X, WifiOff, Printer } from 'lucide-react';
import { Dish, DishCategory } from './types';
import { INITIAL_DISHES, CATEGORIES } from './data/initialDishes';
import Header from './components/Header';
import DishCard from './components/DishCard';
import DishDetailModal from './components/DishDetailModal';
import DishFormModal from './components/DishFormModal';
import KitchenTimer from './components/KitchenTimer';
import PinModal, { PinModalMode } from './components/PinModal';
import BackupModal, { BackupFilePayload } from './components/BackupModal';
import PrintMenuModal from './components/PrintMenuModal';
import PrintableDishSheet from './components/PrintableDishSheet';
import { PWAInstallGuideModal } from './components/PWAInstallButton';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { hasPinConfigured } from './utils/pinLock';
import { generateDishesPdfBlob, triggerBlobDownload } from './utils/pdfGenerator';

const STORAGE_KEY = 'restaurant_kitchen_menu_v84';
const THEME_KEY = 'kitchen_manual_theme';
const LAST_BACKUP_KEY = 'kitchen_manual_last_backup';

export default function App() {
  // 1. Light / Dark Theme (Pedidosapp palette)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Ignore storage access errors
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // 2. Offline & PWA Installation Status
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isInstallGuideOpen, setIsInstallGuideOpen] = useState(false);

  // 3. Dish Catalog State with LocalStorage Persistence
  const [dishes, setDishes] = useState<Dish[]>(() => {
    let customFromPrev: Dish[] = [];
    const initialIds = new Set(INITIAL_DISHES.map((d) => d.id));

    try {
      const prevV83 = localStorage.getItem('restaurant_kitchen_menu_v83');
      if (prevV83 && !localStorage.getItem(STORAGE_KEY)) {
        const parsedPrev = JSON.parse(prevV83);
        if (Array.isArray(parsedPrev)) {
          customFromPrev = parsedPrev.filter((d: Dish) => !initialIds.has(d.id));
        }
      }
      for (let v = 55; v <= 83; v++) {
        localStorage.removeItem(`restaurant_kitchen_menu_v${v}`);
      }
    } catch {
      // Ignore
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const initialMap = new Map(INITIAL_DISHES.map((d) => [d.id, d]));
          const existingIds = new Set(parsed.map((d: Dish) => d.id));
          const missingInitial = INITIAL_DISHES.filter((d) => !existingIds.has(d.id));
          return [...parsed, ...missingInitial].map((d: Dish) => {
            const initial = initialMap.get(d.id);
            let cat = d.category;
            if (d.id.startsWith('dish-sando') || d.name.toLowerCase().includes('sando')) {
              cat = 'entrantes';
            } else if (d.id.includes('okonomiyaki') || d.name.toLowerCase().includes('okonomiyaki')) {
              cat = 'okonomiyaki';
            } else if (d.id.includes('kare') || d.name.toLowerCase().includes('kare') || d.name.toLowerCase().includes('curry')) {
              cat = 'curry';
            } else if ((cat as string) === 'principales' || d.id.includes('donburi') || d.name.toLowerCase().includes('-don')) {
              cat = 'donburi';
            } else if (d.id.includes('yakisoba') || d.name.toLowerCase().includes('yakisoba')) {
              cat = 'yakisoba';
            } else if (d.id.includes('yakiniku') || d.name.toLowerCase().includes('yakiniku')) {
              cat = 'yakiniku';
            } else if (!cat || (cat as string) === 'sushi') {
              if (d.id.includes('hosomaki') || d.name.toLowerCase().includes('hosomaki')) {
                cat = 'hosomaki';
              } else if (d.id.includes('uramaki') || d.name.toLowerCase().includes('uramaki')) {
                cat = 'uramaki';
              } else if (d.id.includes('usuzuk') || d.name.toLowerCase().includes('usuzuk')) {
                cat = 'usuzukiri';
              } else if (d.id.includes('surtido') || d.name.toLowerCase().includes('surtido')) {
                cat = 'surtidos';
              } else {
                cat = 'nigiri';
              }
            }
            return {
              ...d,
              ...(initial ? { photoUrl: initial.photoUrl } : {}),
              category: cat,
            };
          });
        }
      }
    } catch {
      console.warn('Could not load dishes from localStorage');
    }
    return [...customFromPrev, ...INITIAL_DISHES];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dishes));
    } catch {
      console.warn('Could not save dishes to localStorage');
    }
  }, [dishes]);

  // 4. PIN Protection State
  const [hasPin, setHasPin] = useState<boolean>(() => hasPinConfigured());
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [pinModal, setPinModal] = useState<{
    isOpen: boolean;
    mode: PinModalMode;
    actionDescription?: string;
  }>({ isOpen: false, mode: 'unlock' });
  const pendingProtectedActionRef = useRef<(() => void) | null>(null);

  // 5. Backup State
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_BACKUP_KEY);
    } catch {
      return null;
    }
  });

  // 6. Print & PDF State (A4 single dish per page)
  const [isPrintMenuOpen, setIsPrintMenuOpen] = useState(false);
  const [printFocusedDish, setPrintFocusedDish] = useState<Dish | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [printJob, setPrintJob] = useState<{
    dishes: Dish[];
    includeRecipe: boolean;
  } | null>(null);

  // 7. Filters, Modals & Toast
  const [selectedCategory, setSelectedCategory] = useState<DishCategory>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingDish, setViewingDish] = useState<Dish | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { todos: dishes.length };
    for (const d of dishes) {
      counts[d.category] = (counts[d.category] || 0) + 1;
    }
    return counts;
  }, [dishes]);

  const filteredDishes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return dishes.filter((dish) => {
      if (selectedCategory !== 'todos' && dish.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const matchName = dish.name.toLowerCase().includes(q);
        const matchTableware = dish.tableware.toLowerCase().includes(q);
        const matchPlating = dish.platingDescription.toLowerCase().includes(q);
        const matchAllergens = dish.allergens.some((a) => a.toLowerCase().includes(q));
        const matchIngredients = dish.ingredients?.some((ing) =>
          ing.name.toLowerCase().includes(q)
        );
        return matchName || matchTableware || matchPlating || matchAllergens || matchIngredients;
      }
      return true;
    });
  }, [dishes, selectedCategory, searchQuery]);

  // PIN Guard Helper
  const runProtectedAction = (description: string, action: () => void) => {
    if (!hasPin || isUnlocked) {
      action();
      return;
    }
    pendingProtectedActionRef.current = action;
    setPinModal({
      isOpen: true,
      mode: 'unlock',
      actionDescription: description,
    });
  };

  const handlePinModalSuccess = (mode: PinModalMode) => {
    const configured = hasPinConfigured();
    setHasPin(configured);
    setPinModal({ isOpen: false, mode: 'unlock' });

    if (mode === 'unlock') {
      setIsUnlocked(true);
      const pending = pendingProtectedActionRef.current;
      pendingProtectedActionRef.current = null;
      if (pending) {
        pending();
      } else {
        showToast('Edición desbloqueada');
      }
    } else if (mode === 'setup') {
      setIsUnlocked(true);
      showToast('PIN de protección activado');
    } else if (mode === 'change') {
      setIsUnlocked(true);
      showToast('PIN actualizado');
    } else if (mode === 'disable') {
      setIsUnlocked(false);
      showToast('Protección con PIN desactivada');
    }
  };

  const handlePinModalClose = () => {
    pendingProtectedActionRef.current = null;
    setPinModal((prev) => ({ ...prev, isOpen: false }));
  };

  const handleLockToggleClick = () => {
    if (!hasPin) {
      setPinModal({ isOpen: true, mode: 'setup' });
      return;
    }
    if (isUnlocked) {
      setIsUnlocked(false);
      showToast('Edición bloqueada');
    } else {
      pendingProtectedActionRef.current = null;
      setPinModal({
        isOpen: true,
        mode: 'unlock',
        actionDescription: 'Introduce el PIN para desbloquear la edición en esta sesión.',
      });
    }
  };

  // Protected Dish CRUD Handlers
  const handleStartNewDish = () => {
    runProtectedAction('Introduce el PIN para añadir un plato nuevo.', () => {
      setEditingDish(null);
      setIsFormOpen(true);
    });
  };

  const handleEditDish = (dish: Dish) => {
    runProtectedAction(`Introduce el PIN para editar «${dish.name}».`, () => {
      setViewingDish(null);
      setEditingDish(dish);
      setIsFormOpen(true);
    });
  };

  const handleDeleteDish = (dishId: string) => {
    runProtectedAction('Introduce el PIN para eliminar esta ficha.', () => {
      setDishes((prev) => prev.filter((d) => d.id !== dishId));
      if (viewingDish?.id === dishId) {
        setViewingDish(null);
      }
      showToast('Ficha eliminada');
    });
  };

  const handleSaveDish = (savedDish: Dish) => {
    setDishes((prev) => {
      const existsIndex = prev.findIndex((d) => d.id === savedDish.id);
      if (existsIndex >= 0) {
        const updated = [...prev];
        updated[existsIndex] = savedDish;
        return updated;
      }
      return [savedDish, ...prev];
    });
    setIsFormOpen(false);
    setEditingDish(null);
    setViewingDish(savedDish);
    showToast('Ficha guardada');
  };

  // Backup Handlers
  const buildBackupPayload = (): { json: string; fileName: string; exportedAt: string } => {
    const exportedAt = new Date().toISOString();
    const payload: BackupFilePayload = {
      app: 'Fichas de Cocina',
      version: 1,
      exportedAt,
      totalDishes: dishes.length,
      dishes,
    };
    return {
      json: JSON.stringify(payload, null, 2),
      fileName: `fichas_cocina_backup_${exportedAt.slice(0, 10)}.json`,
      exportedAt,
    };
  };

  const markBackupTimestamp = (iso: string) => {
    setLastBackupAt(iso);
    try {
      localStorage.setItem(LAST_BACKUP_KEY, iso);
    } catch {
      // Ignore
    }
  };

  const handleDownloadBackup = () => {
    const { json, fileName, exportedAt } = buildBackupPayload();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = url;
    downloadAnchor.download = fileName;
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
    markBackupTimestamp(exportedAt);
    showToast('Copia de seguridad descargada');
  };

  const handleShareBackup = async () => {
    const { json, fileName, exportedAt } = buildBackupPayload();
    const file = new File([json], fileName, { type: 'application/json' });

    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          title: 'Copia de seguridad - Fichas de Cocina',
          text: `Copia de seguridad con ${dishes.length} platos`,
          files: [file],
        });
        markBackupTimestamp(exportedAt);
        showToast('Copia compartida');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    handleDownloadBackup();
  };

  const handleRestoreBackup = (incomingDishes: Dish[], strategy: 'replace' | 'merge') => {
    runProtectedAction('Introduce el PIN para restaurar una copia de seguridad.', () => {
      if (strategy === 'replace') {
        setDishes(incomingDishes);
        setSelectedCategory('todos');
        setSearchQuery('');
        setIsBackupModalOpen(false);
        showToast(`Carta restaurada (${incomingDishes.length} platos)`);
      } else {
        let addedCount = 0;
        setDishes((prev) => {
          const existingIds = new Set(prev.map((d) => d.id));
          const toAdd = incomingDishes.filter((d) => !existingIds.has(d.id));
          addedCount = toAdd.length;
          return [...toAdd, ...prev];
        });
        setIsBackupModalOpen(false);
        showToast(
          addedCount > 0
            ? `Se añadieron ${addedCount} platos nuevos`
            : 'No había platos nuevos que añadir'
        );
      }
    });
  };

  const handleResetDefault = () => {
    runProtectedAction('Introduce el PIN para restaurar la carta oficial.', () => {
      setDishes(INITIAL_DISHES);
      setSelectedCategory('todos');
      setSearchQuery('');
      setIsBackupModalOpen(false);
      showToast('Carta oficial restaurada');
    });
  };

  const handleInstallClick = async () => {
    const result = await install();
    if (result === 'accepted') {
      showToast('Aplicación instalada en tu dispositivo');
    } else if (result === 'unavailable') {
      setIsInstallGuideOpen(true);
    }
  };

  const handleSelectionSync = useCallback((selectedDishes: Dish[], includeRecipe: boolean) => {
    setPrintJob({ dishes: selectedDishes, includeRecipe });
  }, []);

  const handleOpenBatchPrint = () => {
    setPrintFocusedDish(null);
    setIsPrintMenuOpen(true);
  };

  const handleOpenDishPrint = (dish: Dish) => {
    setPrintFocusedDish(dish);
    setIsPrintMenuOpen(true);
  };

  const handleDownloadPdf = async (selectedDishes: Dish[], includeRecipe: boolean) => {
    if (selectedDishes.length === 0 || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setPdfProgress({ current: 0, total: selectedDishes.length });
    try {
      const { blob, fileName } = await generateDishesPdfBlob(selectedDishes, {
        includeRecipe,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
      triggerBlobDownload(blob, fileName);
      showToast(
        selectedDishes.length === 1
          ? 'PDF A4 descargado'
          : `PDF A4 descargado (${selectedDishes.length} folios)`
      );
    } catch {
      showToast('No se pudo generar el PDF. Inténtalo de nuevo.');
    } finally {
      setIsGeneratingPdf(false);
      setPdfProgress(null);
    }
  };

  const handleSharePdf = async (selectedDishes: Dish[], includeRecipe: boolean) => {
    if (selectedDishes.length === 0 || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setPdfProgress({ current: 0, total: selectedDishes.length });
    try {
      const { blob, fileName } = await generateDishesPdfBlob(selectedDishes, {
        includeRecipe,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
      const pdfFile = new File([blob], fileName, { type: 'application/pdf' });

      if (
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [pdfFile] }))
      ) {
        try {
          await navigator.share({
            title:
              selectedDishes.length === 1
                ? `Emplatado - ${selectedDishes[0].name}`
                : `Emplatados A4 (${selectedDishes.length} platos)`,
            files: [pdfFile],
          });
          showToast('PDF compartido');
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
        }
      }

      triggerBlobDownload(blob, fileName);
      showToast('PDF A4 descargado');
    } catch {
      showToast('No se pudo generar el PDF');
    } finally {
      setIsGeneratingPdf(false);
      setPdfProgress(null);
    }
  };

  // Must remain 100% synchronous inside user click event so browsers allow print()
  const handleDirectPrint = () => {
    const isInsideIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    try {
      window.print();
      if (isInsideIframe) {
        showToast('Si la vista previa bloquea imprimir, usa «Descargar PDF (A4)»');
      }
    } catch {
      showToast('Usa «Descargar PDF (A4)» para guardar o imprimir los folios');
    }
  };

  const activePrintDishes = useMemo(() => {
    if (printJob) return printJob.dishes;
    if (viewingDish) return [viewingDish];
    return filteredDishes;
  }, [printJob, viewingDish, filteredDishes]);

  return (
    <>
      <div className="min-h-screen flex flex-col bg-[#f5f4f0] dark:bg-[#141413] text-[#1a1a18] dark:text-[#f0efe8] print:hidden">
        <Header
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onNewDish={handleStartNewDish}
          onLogoClick={() => {
            setSelectedCategory('todos');
            setSearchQuery('');
          }}
          hasPin={hasPin}
          isUnlocked={isUnlocked}
          onLockToggleClick={handleLockToggleClick}
          onOpenPinSetup={() => setPinModal({ isOpen: true, mode: 'setup' })}
          onOpenPinChange={() => setPinModal({ isOpen: true, mode: 'change' })}
          onOpenPinDisable={() => setPinModal({ isOpen: true, mode: 'disable' })}
          onOpenBackup={() => setIsBackupModalOpen(true)}
          onOpenPrintMenu={handleOpenBatchPrint}
          isInstallable={isInstallable}
          isInstalled={isInstalled}
          onInstallClick={() => void handleInstallClick()}
          onOpenInstallGuide={() => setIsInstallGuideOpen(true)}
        />

      {!isOnline && (
        <div
          role="status"
          className="border-b border-amber-300/60 dark:border-amber-700/40 bg-amber-50 dark:bg-amber-950/35 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Modo sin conexión · Funcionando desde la memoria del dispositivo</span>
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-4 sm:py-6 pb-20">
        {/* Clean Search Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a7a74] dark:text-[#8a8a82]" />
            <input
              id="search-dish-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar plato, ingrediente o alérgeno..."
              aria-label="Buscar plato, ingrediente o alérgeno"
              className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/12 bg-white dark:bg-[#1e1e1c] pl-10 pr-10 text-sm text-[#1a1a18] dark:text-[#f0efe8] placeholder:text-[#9c9b94] dark:placeholder:text-[#6a6a63] focus:border-[#2a8549] dark:focus:border-[#4cc376] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#7a7a74] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#6c6c66] dark:text-[#9a9991] tabular-nums">
            <span>
              {filteredDishes.length} {filteredDishes.length === 1 ? 'plato' : 'platos'}
            </span>
            {(selectedCategory !== 'todos' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('todos');
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-[#2a8549] dark:text-[#4cc376] hover:underline cursor-pointer"
              >
                Ver todos
              </button>
            )}
            <button
              id="btn-open-print-bar"
              type="button"
              onClick={handleOpenBatchPrint}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1e1e1c] px-3 text-xs font-medium text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#2a8549] dark:text-[#4cc376]" />
              <span>Imprimir / PDF A4</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Horizontal Category Strip */}
        <nav
          aria-label="Categorías de carta"
          className="mt-3 flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                id={`filter-category-mobile-${cat.id}`}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  isActive
                    ? 'bg-[#1a1a18] dark:bg-[#f0efe8] text-white dark:text-[#1a1a18]'
                    : 'bg-white dark:bg-[#1e1e1c] border border-black/10 dark:border-white/10 text-[#5c5c56] dark:text-[#a8a8a0]'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </nav>

        {/* Desktop Left Sidebar + Minimalist Photo Card Grid */}
        <div className="mt-4 lg:mt-6 lg:grid lg:grid-cols-[220px_1fr] lg:items-start lg:gap-6">
          {/* Desktop Sticky Category Directory */}
          <aside className="hidden lg:block sticky top-18 rounded-2xl border border-black/8 dark:border-white/8 bg-white dark:bg-[#1e1e1c] p-2">
            <div className="px-3 py-2 text-xs font-semibold text-[#7a7a74] dark:text-[#8a8a82]">
              Categorías
            </div>
            <nav aria-label="Categorías" className="space-y-0.5">
              {CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.id;
                const count = categoryCounts[cat.id] || 0;
                return (
                  <button
                    key={cat.id}
                    id={`filter-category-${cat.id}`}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#f5f4f0] dark:bg-[#2a2a27] font-semibold text-[#1a1a18] dark:text-[#f0efe8]'
                        : 'font-medium text-[#5c5c56] dark:text-[#a8a8a0] hover:bg-black/3 dark:hover:bg-white/4'
                    }`}
                  >
                    <span className="truncate">{cat.label}</span>
                    <span
                      className={`text-xs tabular-nums shrink-0 ${
                        isActive
                          ? 'text-[#2a8549] dark:text-[#4cc376] font-semibold'
                          : 'text-[#8a8a82]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Cards Grid */}
          <section>
            {filteredDishes.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                {filteredDishes.map((dish) => (
                  <DishCard
                    key={dish.id}
                    dish={dish}
                    onOpenDetail={setViewingDish}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-black/8 dark:border-white/8 bg-white dark:bg-[#1e1e1c] p-10 text-center max-w-md mx-auto my-8">
                <p className="text-sm font-semibold text-[#1a1a18] dark:text-[#f0efe8]">
                  No hay platos que coincidan
                </p>
                <p className="mt-1 text-xs text-[#6c6c66] dark:text-[#9a9991]">
                  Prueba otra búsqueda o cambia de categoría.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('todos');
                      setSearchQuery('');
                    }}
                    className="min-h-[40px] rounded-xl border border-black/10 dark:border-white/10 px-4 text-xs font-medium text-[#1a1a18] dark:text-[#f0efe8] cursor-pointer"
                  >
                    Ver toda la carta
                  </button>
                  <button
                    type="button"
                    onClick={handleStartNewDish}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1a1a18] dark:bg-[#f0efe8] px-4 text-xs font-medium text-white dark:text-[#1a1a18] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Añadir plato</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <KitchenTimer />

      <DishDetailModal
        dish={viewingDish}
        onClose={() => setViewingDish(null)}
        onEdit={handleEditDish}
        onDelete={handleDeleteDish}
        onPrint={handleOpenDishPrint}
      />

      {isFormOpen && (
        <DishFormModal
          initialDish={editingDish}
          onSave={handleSaveDish}
          onClose={() => {
            setIsFormOpen(false);
            setEditingDish(null);
          }}
        />
      )}

      <PrintMenuModal
        isOpen={isPrintMenuOpen}
        dishes={dishes}
        currentCategory={selectedCategory}
        filteredDishes={filteredDishes}
        focusedDish={printFocusedDish}
        isGeneratingPdf={isGeneratingPdf}
        pdfProgress={pdfProgress}
        onClose={() => {
          setIsPrintMenuOpen(false);
          setPrintFocusedDish(null);
        }}
        onSelectionSync={handleSelectionSync}
        onDownloadPdf={handleDownloadPdf}
        onSharePdf={handleSharePdf}
        onDirectPrint={handleDirectPrint}
      />

      <BackupModal
        isOpen={isBackupModalOpen}
        dishes={dishes}
        lastBackupAt={lastBackupAt}
        hasPin={hasPin}
        isUnlocked={isUnlocked}
        onClose={() => setIsBackupModalOpen(false)}
        onDownloadBackup={handleDownloadBackup}
        onShareBackup={handleShareBackup}
        onRestoreBackup={handleRestoreBackup}
        onResetOfficial={handleResetDefault}
      />

      <PWAInstallGuideModal
        isOpen={isInstallGuideOpen}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onTriggerInstall={() => void handleInstallClick()}
        onClose={() => setIsInstallGuideOpen(false)}
      />

      {/* Keep PinModal above DishDetailModal and BackupModal */}
      <div className="relative z-60">
        <PinModal
          isOpen={pinModal.isOpen}
          mode={pinModal.mode}
          actionDescription={pinModal.actionDescription}
          onClose={handlePinModalClose}
          onSuccess={handlePinModalSuccess}
        />
      </div>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-18 sm:bottom-6 left-1/2 -translate-x-1/2 z-70 rounded-xl bg-[#1a1a18] dark:bg-[#f0efe8] px-4 py-2.5 text-xs font-medium text-white dark:text-[#1a1a18] shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>

    {/* Dedicated Print-Only A4 Sheets Container (1 dish = 1 A4 page) */}
    <div id="print-sheets-root" className="hidden print:block bg-white text-[#1a1a18]">
      {activePrintDishes.map((dish) => (
        <PrintableDishSheet
          key={dish.id}
          dish={dish}
          includeRecipe={printJob?.includeRecipe ?? false}
        />
      ))}
    </div>
  </>
  );
}
