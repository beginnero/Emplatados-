import { useState, useEffect, type ChangeEvent } from 'react';
import {
  X,
  Download,
  Upload,
  Share2,
  RotateCcw,
  CheckCircle2,
  HardDrive,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { Dish } from '../types';

export interface BackupFilePayload {
  app: string;
  version: number;
  exportedAt: string;
  totalDishes: number;
  dishes: Dish[];
}

interface BackupModalProps {
  isOpen: boolean;
  dishes: Dish[];
  lastBackupAt: string | null;
  hasPin: boolean;
  isUnlocked: boolean;
  onClose: () => void;
  onDownloadBackup: () => void;
  onShareBackup: () => Promise<void>;
  onRestoreBackup: (incomingDishes: Dish[], strategy: 'replace' | 'merge') => void;
  onResetOfficial: () => void;
}

interface ParsedPreview {
  fileName: string;
  exportedAt?: string;
  dishes: Dish[];
}

function formatBackupDate(isoString: string | null): string {
  if (!isoString) return 'Aún no has guardado ninguna copia en este dispositivo';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Fecha desconocida';
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return isoString;
  }
}

export default function BackupModal({
  isOpen,
  dishes,
  lastBackupAt,
  hasPin,
  isUnlocked,
  onClose,
  onDownloadBackup,
  onShareBackup,
  onRestoreBackup,
  onResetOfficial,
}: BackupModalProps) {
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const canShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!isOpen) return;
    setPreview(null);
    setParseError(null);
    setConfirmReset(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setParseError(null);
    setPreview(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = ev.target?.result as string;
        const parsed = JSON.parse(raw) as unknown;

        let extracted: unknown[] | null = null;
        let exportedAt: string | undefined;

        if (Array.isArray(parsed)) {
          extracted = parsed;
        } else if (
          parsed &&
          typeof parsed === 'object' &&
          'dishes' in parsed &&
          Array.isArray((parsed as BackupFilePayload).dishes)
        ) {
          extracted = (parsed as BackupFilePayload).dishes;
          if (typeof (parsed as BackupFilePayload).exportedAt === 'string') {
            exportedAt = (parsed as BackupFilePayload).exportedAt;
          }
        }

        if (!extracted || extracted.length === 0) {
          setParseError('El archivo no contiene platos válidos.');
          return;
        }

        const validDishes = extracted.filter(
          (item): item is Dish =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as Dish).id === 'string' &&
            typeof (item as Dish).name === 'string'
        );

        if (validDishes.length === 0) {
          setParseError('No se reconocen fichas válidas dentro del archivo.');
          return;
        }

        setPreview({
          fileName: file.name,
          exportedAt,
          dishes: validDishes,
        });
      } catch {
        setParseError('No se pudo leer el archivo JSON. Comprueba que sea una copia válida.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      id="backup-modal-backdrop"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="backup-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        className="w-full sm:max-w-lg max-h-[90vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#242422] border-t sm:border border-black/10 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden shrink-0" />

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-black/8 dark:border-white/8 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2a8549]/12 dark:bg-[#4cc376]/15 text-[#2a8549] dark:text-[#4cc376]">
              <HardDrive className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="backup-modal-title"
                className="text-base font-bold text-[#1a1a18] dark:text-[#f0efe8]"
              >
                Copias de seguridad
              </h2>
              <p className="text-xs text-[#6c6c66] dark:text-[#9a9991]">
                Exporta o restaura la carta sin depender de servidor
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

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          {/* Status Summary */}
          <div className="rounded-xl bg-[#f5f4f0] dark:bg-[#1a1a18] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6c6c66] dark:text-[#9a9991]">
                Platos guardados en el dispositivo
              </span>
              <span className="font-mono-code text-sm font-bold text-[#1a1a18] dark:text-[#f0efe8] tabular-nums">
                {dishes.length}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3 pt-1 border-t border-black/6 dark:border-white/6">
              <span className="text-xs text-[#6c6c66] dark:text-[#9a9991]">Última copia</span>
              <span className="text-xs font-medium text-right text-[#1a1a18] dark:text-[#f0efe8]">
                {formatBackupDate(lastBackupAt)}
              </span>
            </div>
          </div>

          {/* Export / Share Section */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6c6c66] dark:text-[#9a9991]">
              Crear copia de seguridad
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                id="btn-backup-download"
                type="button"
                onClick={onDownloadBackup}
                className="min-h-[46px] rounded-xl bg-[#1a1a18] dark:bg-[#f0efe8] text-white dark:text-[#1a1a18] px-4 text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Descargar archivo (.json)</span>
              </button>

              {canShareFiles && (
                <button
                  id="btn-backup-share"
                  type="button"
                  onClick={() => void onShareBackup()}
                  className="min-h-[46px] rounded-xl border border-[#2a8549]/30 dark:border-[#4cc376]/30 bg-[#2a8549]/10 dark:bg-[#4cc376]/12 text-[#2a8549] dark:text-[#4cc376] px-4 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#2a8549]/15 transition-colors cursor-pointer"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Compartir (Drive / WhatsApp)</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#6c6c66] dark:text-[#9a9991] leading-relaxed">
              Guarda este archivo en Google Drive, WhatsApp o en la carpeta Descargas de Android para recuperar tus cambios en cualquier otro móvil o tablet.
            </p>
          </section>

          {/* Restore Section */}
          <section className="pt-4 border-t border-black/8 dark:border-white/8 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6c6c66] dark:text-[#9a9991]">
                Restaurar desde copia
              </h3>
              {hasPin && !isUnlocked && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6c6c66] dark:text-[#9a9991]">
                  <Lock className="h-3 w-3" />
                  Requiere PIN
                </span>
              )}
            </div>

            {!preview ? (
              <label className="w-full min-h-[48px] rounded-xl border border-dashed border-black/20 dark:border-white/20 bg-[#f5f4f0]/60 dark:bg-[#1a1a18]/60 hover:bg-[#f5f4f0] dark:hover:bg-[#1a1a18] px-4 py-3 flex items-center justify-center gap-2 text-xs font-semibold text-[#1a1a18] dark:text-[#f0efe8] transition-colors cursor-pointer">
                <Upload className="h-4 w-4 text-[#2a8549] dark:text-[#4cc376]" />
                <span>Seleccionar archivo de copia (.json)</span>
                <input
                  id="input-backup-restore"
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="rounded-xl border border-[#2a8549]/35 dark:border-[#4cc376]/35 bg-[#2a8549]/6 dark:bg-[#4cc376]/8 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 text-[#2a8549] dark:text-[#4cc376] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 text-xs space-y-0.5">
                    <p className="font-semibold text-[#1a1a18] dark:text-[#f0efe8] truncate">
                      {preview.fileName}
                    </p>
                    <p className="text-[#6c6c66] dark:text-[#9a9991]">
                      Contiene <strong>{preview.dishes.length}</strong> platos
                      {preview.exportedAt ? ` · ${formatBackupDate(preview.exportedAt)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreBackup(preview.dishes, 'merge');
                      setPreview(null);
                    }}
                    className="min-h-[42px] rounded-xl border border-black/12 dark:border-white/12 bg-white dark:bg-[#1e1e1c] px-3 text-xs font-semibold text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
                  >
                    Añadir solo faltantes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreBackup(preview.dishes, 'replace');
                      setPreview(null);
                    }}
                    className="min-h-[42px] rounded-xl bg-[#2a8549] dark:bg-[#4cc376] px-3 text-xs font-semibold text-white dark:text-[#141413] hover:opacity-95 cursor-pointer"
                  >
                    Reemplazar toda la carta
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="w-full py-1 text-xs font-medium text-[#6c6c66] dark:text-[#9a9991] hover:underline cursor-pointer"
                >
                  Elegir otro archivo
                </button>
              </div>
            )}

            {parseError && (
              <p
                role="alert"
                className="rounded-xl border border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs font-medium text-[#b91c1c] dark:text-red-300"
              >
                {parseError}
              </p>
            )}
          </section>

          {/* Official Reset */}
          <section className="pt-4 border-t border-black/8 dark:border-white/8 space-y-2.5">
            {confirmReset ? (
              <div className="rounded-xl border border-red-300 dark:border-red-800/60 bg-red-50/70 dark:bg-red-950/25 p-3.5 space-y-3">
                <div className="flex items-start gap-2 text-xs text-[#b91c1c] dark:text-red-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Se restaurará la carta oficial original y se perderán las fichas personalizadas que no hayas exportado antes.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 min-h-[40px] rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1e1e1c] text-xs font-semibold text-[#6c6c66] dark:text-[#9a9991] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetOfficial();
                    }}
                    className="flex-1 min-h-[40px] rounded-xl bg-[#b91c1c] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirmar restauración
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[42px] rounded-xl border border-black/10 dark:border-white/10 px-3.5 text-xs font-semibold text-[#b91c1c] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/25 flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restaurar carta oficial original</span>
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
