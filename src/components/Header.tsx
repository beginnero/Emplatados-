import { useState, useRef, useEffect } from 'react';
import {
  Plus,
  MoreHorizontal,
  Sun,
  Moon,
  Lock,
  Unlock,
  ShieldCheck,
  KeyRound,
  HardDrive,
  Smartphone,
  Printer,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNewDish: () => void;
  onLogoClick: () => void;
  hasPin: boolean;
  isUnlocked: boolean;
  onLockToggleClick: () => void;
  onOpenPinSetup: () => void;
  onOpenPinChange: () => void;
  onOpenPinDisable: () => void;
  onOpenBackup: () => void;
  onOpenPrintMenu: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallClick: () => void;
  onOpenInstallGuide: () => void;
}

export default function Header({
  theme,
  onToggleTheme,
  onNewDish,
  onLogoClick,
  hasPin,
  isUnlocked,
  onLockToggleClick,
  onOpenPinSetup,
  onOpenPinChange,
  onOpenPinDisable,
  onOpenBackup,
  onOpenPrintMenu,
  isInstallable,
  isInstalled,
  onInstallClick,
  onOpenInstallGuide,
}: HeaderProps) {
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showToolsMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowToolsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showToolsMenu]);

  const lockAriaLabel = !hasPin
    ? 'Proteger edición con PIN'
    : isUnlocked
      ? 'Edición desbloqueada (pulsar para bloquear)'
      : 'Edición bloqueada con PIN (pulsar para desbloquear)';

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-black/8 dark:border-white/8 bg-[#f5f4f0]/90 dark:bg-[#141413]/90 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Zone 1: Clean single-line brand wordmark */}
        <button
          type="button"
          onClick={onLogoClick}
          className="text-base sm:text-lg font-bold tracking-tight text-[#1a1a18] dark:text-[#f0efe8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Fichas de Cocina
        </button>

        {/* Zone 2: Minimal actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            onClick={onInstallClick}
          />

          <button
            id="btn-header-pin-status"
            type="button"
            onClick={onLockToggleClick}
            aria-label={lockAriaLabel}
            title={lockAriaLabel}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-medium transition-colors cursor-pointer ${
              hasPin && !isUnlocked
                ? 'border-amber-500/40 dark:border-amber-400/35 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                : hasPin && isUnlocked
                  ? 'border-[#2a8549]/35 dark:border-[#4cc376]/35 bg-[#2a8549]/10 dark:bg-[#4cc376]/12 text-[#2a8549] dark:text-[#4cc376]'
                  : 'border-black/10 dark:border-white/10 bg-white dark:bg-[#1e1e1c] text-[#6c6c66] dark:text-[#9a9991] hover:text-[#1a1a18] dark:hover:text-[#f0efe8]'
            }`}
          >
            {hasPin && !isUnlocked ? (
              <Lock className="h-4 w-4 shrink-0" />
            ) : hasPin && isUnlocked ? (
              <Unlock className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldCheck className="h-4 w-4 shrink-0" />
            )}
            <span className="hidden md:inline whitespace-nowrap">
              {!hasPin ? 'PIN' : isUnlocked ? 'Desbloqueado' : 'Bloqueado'}
            </span>
          </button>

          <button
            id="btn-toggle-theme"
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1e1e1c] text-[#6c6c66] dark:text-[#9a9991] hover:text-[#1a1a18] dark:hover:text-[#f0efe8] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            id="btn-header-new-dish"
            type="button"
            onClick={onNewDish}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1a1a18] dark:bg-[#f0efe8] px-3 sm:px-3.5 text-xs sm:text-sm font-medium text-white dark:text-[#1a1a18] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Añadir</span>
          </button>

          <div className="relative" ref={menuRef}>
            <button
              id="btn-header-menu-tools"
              type="button"
              onClick={() => setShowToolsMenu((prev) => !prev)}
              aria-label="Opciones de carta"
              title="Opciones de carta"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1e1e1c] text-[#6c6c66] dark:text-[#9a9991] hover:text-[#1a1a18] dark:hover:text-[#f0efe8] transition-colors cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {showToolsMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#242422] py-1.5 shadow-xl z-50 text-xs animate-fadeIn">
                <button
                  id="btn-menu-print-a4"
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    onOpenPrintMenu();
                  }}
                  className="w-full min-h-[42px] px-3.5 py-2 text-left text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 flex items-center gap-2.5 font-medium cursor-pointer"
                >
                  <Printer className="h-4 w-4 text-[#2a8549] dark:text-[#4cc376]" />
                  <span>Imprimir emplatados (A4)</span>
                </button>

                <button
                  id="btn-menu-backup"
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    onOpenBackup();
                  }}
                  className="w-full min-h-[42px] px-3.5 py-2 text-left text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 flex items-center gap-2.5 font-medium cursor-pointer"
                >
                  <HardDrive className="h-4 w-4 text-[#2a8549] dark:text-[#4cc376]" />
                  <span>Copias de seguridad</span>
                </button>

                {!isInstalled && (
                  <button
                    id="btn-menu-install-guide"
                    type="button"
                    onClick={() => {
                      setShowToolsMenu(false);
                      onOpenInstallGuide();
                    }}
                    className="w-full min-h-[42px] px-3.5 py-2 text-left text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 flex items-center gap-2.5 font-medium cursor-pointer"
                  >
                    <Smartphone className="h-4 w-4 text-[#6c6c66] dark:text-[#9a9991]" />
                    <span>Instalar app Android (offline)</span>
                  </button>
                )}

                <div className="my-1 border-t border-black/8 dark:border-white/8" />

                {!hasPin ? (
                  <button
                    id="btn-menu-pin-setup"
                    type="button"
                    onClick={() => {
                      setShowToolsMenu(false);
                      onOpenPinSetup();
                    }}
                    className="w-full min-h-[42px] px-3.5 py-2 text-left text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 flex items-center gap-2.5 font-medium cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#6c6c66] dark:text-[#9a9991]" />
                    <span>Proteger edición con PIN</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsMenu(false);
                        onLockToggleClick();
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 flex items-center gap-2.5 font-medium cursor-pointer"
                    >
                      {isUnlocked ? (
                        <Lock className="h-4 w-4 text-[#6c6c66] dark:text-[#9a9991]" />
                      ) : (
                        <Unlock className="h-4 w-4 text-[#2a8549] dark:text-[#4cc376]" />
                      )}
                      <span>
                        {isUnlocked ? 'Bloquear edición ahora' : 'Desbloquear edición (PIN)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsMenu(false);
                        onOpenPinChange();
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 flex items-center gap-2.5 font-medium cursor-pointer"
                    >
                      <KeyRound className="h-4 w-4 text-[#6c6c66] dark:text-[#9a9991]" />
                      <span>Cambiar PIN</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsMenu(false);
                        onOpenPinDisable();
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left hover:bg-red-50 dark:hover:bg-red-950/30 text-[#b91c1c] dark:text-red-400 flex items-center gap-2.5 font-medium cursor-pointer"
                    >
                      <Unlock className="h-4 w-4" />
                      <span>Quitar protección PIN</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
