import { useEffect } from 'react';
import { Smartphone, Download, X, CheckCircle2, Share, MoreVertical } from 'lucide-react';

interface PWAInstallButtonProps {
  isInstallable: boolean;
  isInstalled: boolean;
  onClick: () => void;
}

export function PWAInstallButton({
  isInstallable,
  isInstalled,
  onClick,
}: PWAInstallButtonProps) {
  if (isInstalled || !isInstallable) return null;

  return (
    <button
      id="btn-install-pwa"
      type="button"
      onClick={onClick}
      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2a8549]/30 dark:border-[#4cc376]/30 bg-[#2a8549]/10 dark:bg-[#4cc376]/12 px-3 text-xs font-semibold text-[#2a8549] dark:text-[#4cc376] hover:bg-[#2a8549]/15 dark:hover:bg-[#4cc376]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      title="Instalar aplicación sin conexión"
    >
      <Download className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Instalar App</span>
      <span className="sm:hidden">Instalar</span>
    </button>
  );
}

interface PWAInstallGuideModalProps {
  isOpen: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onTriggerInstall: () => void;
  onClose: () => void;
}

export function PWAInstallGuideModal({
  isOpen,
  isInstallable,
  isInstalled,
  isIOS,
  onTriggerInstall,
  onClose,
}: PWAInstallGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-60 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-guide-title"
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#242422] border-t sm:border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-black/8 dark:border-white/8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2a8549]/12 dark:bg-[#4cc376]/15 text-[#2a8549] dark:text-[#4cc376]">
              <Smartphone className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="pwa-guide-title"
                className="text-base font-bold text-[#1a1a18] dark:text-[#f0efe8]"
              >
                App para Android / Móvil
              </h2>
              <p className="text-xs text-[#6c6c66] dark:text-[#9a9991]">
                Funciona sin internet y sin servidor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6c6c66] dark:text-[#9a9991] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-[#1a1a18] dark:text-[#f0efe8]">
          {isInstalled ? (
            <div className="rounded-xl border border-emerald-300/70 dark:border-emerald-700/50 bg-emerald-50 dark:bg-emerald-950/30 p-4 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-[#2a8549] dark:text-[#4cc376] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                  La aplicación ya está instalada en este dispositivo
                </p>
                <p className="text-emerald-800 dark:text-emerald-300">
                  Todas las fichas, recetas y fotos de emplatado quedan guardadas en el teléfono o tablet para usarlas incluso en modo avión o sin cobertura en cocina.
                </p>
              </div>
            </div>
          ) : (
            <>
              <p className="text-xs text-[#6c6c66] dark:text-[#9a9991] leading-relaxed">
                Al instalar la aplicación en tu dispositivo Android, todas las fotos de emplatado, fichas técnicas y cambios locales quedan almacenados directamente en el teléfono, sin depender de ningún servidor ni conexión a internet.
              </p>

              {isInstallable && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerInstall();
                    onClose();
                  }}
                  className="w-full min-h-[46px] rounded-xl bg-[#2a8549] dark:bg-[#4cc376] text-white dark:text-[#141413] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Instalar ahora en este dispositivo</span>
                </button>
              )}

              <div className="rounded-xl bg-[#f5f4f0] dark:bg-[#1a1a18] p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6c6c66] dark:text-[#9a9991]">
                  {isIOS ? 'Pasos en iPhone / iPad (Safari)' : 'Pasos manuales en Android (Chrome)'}
                </h3>

                {isIOS ? (
                  <ol className="space-y-2 text-xs text-[#1a1a18] dark:text-[#f0efe8] leading-relaxed">
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono-code font-semibold text-[#2a8549] dark:text-[#4cc376]">1.</span>
                      <span>
                        Pulsa el botón <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Compartir</strong> en la barra inferior de Safari.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono-code font-semibold text-[#2a8549] dark:text-[#4cc376]">2.</span>
                      <span>Selecciona <strong>«Añadir a pantalla de inicio»</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono-code font-semibold text-[#2a8549] dark:text-[#4cc376]">3.</span>
                      <span>Pulsa <strong>Añadir</strong> arriba a la derecha.</span>
                    </li>
                  </ol>
                ) : (
                  <ol className="space-y-2 text-xs text-[#1a1a18] dark:text-[#f0efe8] leading-relaxed">
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono-code font-semibold text-[#2a8549] dark:text-[#4cc376]">1.</span>
                      <span>
                        Abre esta página en <strong>Google Chrome</strong> y pulsa el menú <strong className="inline-flex items-center"><MoreVertical className="h-3.5 w-3.5" /></strong> arriba a la derecha.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono-code font-semibold text-[#2a8549] dark:text-[#4cc376]">2.</span>
                      <span>Pulsa <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono-code font-semibold text-[#2a8549] dark:text-[#4cc376]">3.</span>
                      <span>Confirma en <strong>Instalar</strong>. Aparecerá el icono en tu cajón de apps Android.</span>
                    </li>
                  </ol>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl border border-black/10 dark:border-white/10 text-xs font-semibold text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
